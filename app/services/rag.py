from sqlalchemy.ext.asyncio import AsyncSession

from app.models.material import Material
from app.models.material_chunk import MaterialChunk

from app.services.chunking import split_text
from app.services.embeddings import generate_embeddings
import math

from sqlalchemy import select

async def index_material(
    material: Material,
    db: AsyncSession
):

    chunks = split_text(material.extracted_text)

    for start in range(0, len(chunks), 100):

        batch = chunks[start:start + 100]

        embeddings = await generate_embeddings(batch)

        for i, (chunk, embedding) in enumerate(
            zip(batch, embeddings, strict=True)
        ):

            db.add(
                MaterialChunk(
                    material_id=material.id,
                    chunk_index=start + i,
                    content=chunk,
                    embedding=embedding
                )
            )


def cosine_similarity(
    a: list[float],
    b: list[float]
) -> float:

    dot_product = sum(x * y for x, y in zip(a, b, strict=True))

    norm_a = math.sqrt(sum(x ** 2 for x in a))
    norm_b = math.sqrt(sum(y ** 2 for y in b))

    if norm_a == 0 or norm_b == 0:
        return 0.0

    return dot_product / (norm_a * norm_b)


async def search_chunks(
    question: str,
    discipline_id: int,
    db: AsyncSession,
    top_k: int = 5
):

    query = (
        select(MaterialChunk, Material.title)
        .join(
            Material,
            MaterialChunk.material_id == Material.id
        )
        .where(
            Material.discipline_id == discipline_id
        )
    )

    result = await db.execute(query)

    rows = result.all()

    if not rows:
        return []

    embeddings = await generate_embeddings([question])

    question_embedding = embeddings[0]

    scored_chunks = []

    for chunk, title in rows:

        score = cosine_similarity(
            question_embedding,
            chunk.embedding
        )

        scored_chunks.append({
            "material_id": chunk.material_id,
            "title": title,
            "content": chunk.content,
            "score": score
        })

    scored_chunks.sort(
        key=lambda item: item["score"],
        reverse=True
    )

    return scored_chunks[:top_k]


async def build_context(
    question: str,
    discipline_id: int,
    db: AsyncSession
) -> str:

    chunks = await search_chunks(
        question,
        discipline_id,
        db
    )

    return "\n\n".join(
        f"Джерело: {chunk['title']}\n"
        f"{chunk['content']}"
        for chunk in chunks
    )