import asyncio

from app.services.embeddings import generate_embeddings


async def main():

    texts = [
        "Що таке SQL?",
        "Мова структурованих запитів до баз даних",
        "Як приготувати піцу?"
    ]

    embeddings = await generate_embeddings(texts)

    for text, vector in zip(texts, embeddings):

        print("\nТекст:", text)

        print("Розмір вектора:", len(vector))

        print("Перші 5 чисел:", vector[:5])


asyncio.run(main())