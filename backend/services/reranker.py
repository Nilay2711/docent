# The CrossEncoder reranker (torch) is optional. When available it sharply reorders
# retrieved chunks; when not installed (lightweight deploys) we fall back to the
# vector-store similarity order. Source gating uses the appropriate score scale.

try:
    from sentence_transformers import CrossEncoder

    _reranker = CrossEncoder("cross-encoder/ms-marco-MiniLM-L-6-v2")
    RERANKER_AVAILABLE = True
    # CrossEncoder relevance logits: irrelevant pairs score below 0.
    SOURCE_SCORE_THRESHOLD = 0.0
except Exception:
    _reranker = None
    RERANKER_AVAILABLE = False
    # Pinecone cosine similarity (0..1); relevant chunks clear this, greetings don't.
    SOURCE_SCORE_THRESHOLD = 0.28


def rerank_chunks(query, matches, top_k=5):
    if not matches:
        return []

    if not RERANKER_AVAILABLE:
        # Keep vector similarity order; use the Pinecone score as the gate.
        ranked = sorted(matches, key=lambda m: m.get("score", 0.0), reverse=True)
        return [(m, float(m.get("score", 0.0))) for m in ranked[:top_k]]

    pairs = [(query, match["metadata"]["text"]) for match in matches]

    scores = _reranker.predict(pairs)

    ranked = sorted(zip(matches, scores), key=lambda x: x[1], reverse=True)

    return [
        (match, float(score))
        for match, score in ranked[:top_k]
    ]
