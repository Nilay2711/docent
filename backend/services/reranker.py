from sentence_transformers import CrossEncoder

reranker = CrossEncoder(
    "cross-encoder/ms-marco-MiniLM-L-6-v2"
)

def rerank_chunks(query,matches,top_k=5):
    if not matches:
        return []

    pairs = [
        (
            query,
            match["metadata"]["text"]
        )
        for match in matches
    ]

    scores = reranker.predict(pairs)

    ranked = sorted(
        zip(matches,scores),
        key =lambda x: x[1],
        reverse=True
    )

    return [
        (match, float(score))
        for match, score in ranked[:top_k]
    ]