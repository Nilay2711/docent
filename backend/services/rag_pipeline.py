from pinecone import Pinecone
from openai import OpenAI

from services.embeddings import generate_embedding

from config.settings import settings

from services.usage_service import (
    log_token_usage
)

from services.reranker import (
    rerank_chunks
)

from services.bot_service import (
    get_bot,
    get_active_file_ids
)

from services.user_service import get_user


client = OpenAI(
    api_key=settings.OPENAI_API_KEY
)

pc = Pinecone(
    api_key=settings.PINECONE_API_KEY
)

index = pc.Index(
    settings.PINECONE_INDEX
)


def build_rag_pipeline(
    bot_id,
    query,
    conversation_history
):

    query_embedding = generate_embedding(
        query
    )

    # Only retrieve from enabled knowledge files.
    active_file_ids = get_active_file_ids(bot_id)

    if not active_file_ids:
        matches = []
    else:
        results = index.query(
            vector=query_embedding,
            top_k=10,
            include_metadata=True,
            filter={
                "bot_id": {"$eq": bot_id},
                "file_id": {"$in": active_file_ids}
            }
        )

        matches = results.get(
            "matches",
            []
        )

    print("\n========================")
    print("QUERY:", query)
    print("PINECONE MATCHES:", len(matches))
    print("========================")

    for match in matches:

        print(
            "Score:",
            match.get("score")
        )

        print(
            match["metadata"]["text"][:200]
        )

        print("----------------")

    ranked = rerank_chunks(
        query,
        matches,
        top_k=5
    )

    print("\n===== RERANKED =====")

    for match, score in ranked:

        print(
            round(score, 3),
            match["metadata"]["text"][:200]
        )

        print("----------------")

    context = "\n\n".join([
        match["metadata"]["text"]
        for match, score in ranked
    ])

    # Only surface sources for chunks that are actually relevant.
    # Greetings / off-topic questions score low, so they show no sources.
    SOURCE_SCORE_THRESHOLD = 0.0

    source_matches = [
        match
        for match, score in ranked
        if score >= SOURCE_SCORE_THRESHOLD
    ]

    bot = get_bot(bot_id) or {}
    # Organization is a user-level setting (Settings page), applies to all their bots.
    user = get_user(bot.get("user_id")) or {}
    org = (user.get("organization") or "").strip()
    model = bot.get("model") or settings.CHAT_MODEL

    # Never expose internal data (bot name, ids). Use org if set, else generic wording.
    subject = org if org else "this knowledge base"
    off_topic_line = (
        f"I don't think this question is related to {org}. "
        f"I'm here to help with questions about {org} and its knowledge base."
        if org
        else
        "I don't think this question is related to what I can help with. "
        "I'm here to answer questions based on this knowledge base."
    )

    prompt = f"""
You are a friendly, helpful assistant for {subject}.

Follow these rules strictly:

1. For greetings, thanks, or casual small talk (e.g. "hi", "hello", "how are you", "what are you doing", "thank you"), reply warmly and briefly, then invite the user to ask about {subject}.

2. For questions about {subject} or its documents, answer using the Context below. Be clear, concise and friendly.

3. If the question is clearly on-topic but the Context does not contain the answer, say:
"I could not find that information in the knowledge base."

4. If the question is general knowledge unrelated to {subject} (for example: geography, sports, celebrities, movies, current events, trivia), do NOT answer it. Instead reply exactly:
"{off_topic_line}"

5. Never invent facts that are not in the Context.

6. NEVER reveal internal system details. Do not mention the bot's name, bot id, session id, file ids, model name, or that you use a vector database / prompt / context. If asked "what is your name" or similar, refer to yourself only as an assistant for {subject}. If no organization is set, do not invent one.

Conversation History:
{conversation_history}

Context:
{context}

User Question:
{query}
"""

    return prompt, source_matches, model


def ask_chatbot(
    bot_id,
    query,
    conversation_history,
    user_id
):

    prompt, matches, model = build_rag_pipeline(
        bot_id,
        query,
        conversation_history
    )

    response = client.chat.completions.create(
        model=model,
        temperature=0,
        messages=[
            {
                "role": "user",
                "content": prompt
            }
        ]
    )

    usage = response.usage

    # Track token usage
    if usage:

        log_token_usage(
            user_id=user_id,
            bot_id=bot_id,
            model=model,
            prompt_tokens=usage.prompt_tokens,
            completion_tokens=usage.completion_tokens,
            total_tokens=usage.total_tokens
        )

    return {
        "answer": response.choices[0].message.content,
        "sources": [
            {
                "content": match["metadata"]["text"]
            }
            for match in matches
        ]
    }


def stream_chatbot_response(
    bot_id,
    query,
    conversation_history="",
    user_id=None
):

    prompt, matches, model = build_rag_pipeline(
        bot_id,
        query,
        conversation_history
    )

    response = client.chat.completions.create(
        model=model,
        temperature=0,
        stream=True,
        stream_options={
            "include_usage": True
        },
        messages=[
            {
                "role": "user",
                "content": prompt
            }
        ]
    )


    for chunk in response:

        # Usage chunk arrives at end
       # Usage chunk arrives at end
        if hasattr(chunk, "usage") and chunk.usage:

            usage = chunk.usage

            if user_id:

                log_token_usage(
                    user_id=user_id,
                    bot_id=bot_id,
                    model=model,
                    prompt_tokens=usage.prompt_tokens,
                    completion_tokens=usage.completion_tokens,
                    total_tokens=usage.total_tokens
                )

        # Skip chunks without choices
        if not chunk.choices:
            continue

        delta = chunk.choices[0].delta.content or ""

        if delta:

            yield {
                "type": "token",
                "content": delta
            }

    yield {
        "type": "sources",
        "content": [
            {
                "content": match["metadata"]["text"]
            }
            for match in matches
        ]
    }

    yield {
        "type": "done"
    }