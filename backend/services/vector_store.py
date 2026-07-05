import os
import uuid
from pinecone import Pinecone
from dotenv import load_dotenv
from services.embeddings import generate_embedding
from config.settings import settings

load_dotenv()

pc = Pinecone(
    api_key = settings.PINECONE_API_KEY)

index = pc.Index(settings.PINECONE_INDEX)

def create_vector(chunks,bot_id,file_id,file_name):
    vectors = []

    text = [
        chunk.page_content
        for chunk in chunks
    ]
    embedding = generate_embedding(text)

    for i,chunk in enumerate(chunks):
        vector_id = str(uuid.uuid4())
        vectors.append({
            "id":vector_id,
            "values" : embedding[i],
            "metadata" : {
                "bot_id" : bot_id,
                "file_id" : file_id,
                "source" : file_name,
                "text" : chunk.page_content
            }
        })

    # Batch upserts to stay under Pinecone's 4MB per-request limit.
    BATCH_SIZE = 100
    for i in range(0, len(vectors), BATCH_SIZE):
        index.upsert(vectors=vectors[i:i + BATCH_SIZE])

    return True

def delete_vector_by_file_id(file_id):
    index.delete(
        filter = {
            "file_id" : {
                "$eq" : file_id
            }
        }
    )

    return True

def delete_vectors_by_bot_id(bot_id):
    index.delete(
        filter = {
            "bot_id" : {
                "$eq" : bot_id
            }
        }
    )

    return True