from pathlib import Path

from app.services.document_parser import extract_text
from app.services.chunking import split_text


text = extract_text(Path("lecture.pdf"))

chunks = split_text(text)

print("Символів у документі:", len(text))
print("Кількість фрагментів:", len(chunks))

for i, chunk in enumerate(chunks[:3]):

    print(f"\n--- CHUNK {i + 1} ---")
    print("Довжина:", len(chunk))
    print(chunk)