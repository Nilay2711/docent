from dotenv import load_dotenv
from openai import OpenAI
import os
from config.settings import settings

load_dotenv()

client = OpenAI(
    api_key=settings.OPENAI_API_KEY
)

def generate_embedding(text):
    # Accept a single string or a list of strings. Batch to stay under
    # OpenAI's per-request limits (max inputs + token cap) for large documents.
    inputs = [text] if isinstance(text, str) else text

    embeddings = []
    BATCH_SIZE = 100

    for i in range(0, len(inputs), BATCH_SIZE):
        batch = inputs[i:i + BATCH_SIZE]
        response = client.embeddings.create(
            model=settings.EMBEDDING_MODEL,
            input=batch
        )
        embeddings.extend(item.embedding for item in response.data)

    return embeddings


