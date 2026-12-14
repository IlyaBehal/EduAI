from pathlib import Path

from app.services.document_parser import extract_text


file_path = Path("lecture.pdf")

text = extract_text(file_path)

print(text[:2000])

print("Кількість символів:", len(text))