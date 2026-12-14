from app.core.clients import client

from app.core.config import (
    EMBEDDING_MODEL,
    EMBEDDING_DIMENSIONS
)


async def generate_embeddings(
    texts: list[str]
) -> list[list[float]]:

    response = await client.embeddings.create(
        model=EMBEDDING_MODEL,
        input=texts,
        dimensions=EMBEDDING_DIMENSIONS
    )

    return [
        item.embedding
        for item in response.data
    ]