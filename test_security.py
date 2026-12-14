from app.core.security import (
    hash_password,
    verify_password
)


password = "Student123"

hashed = hash_password(password)

print("Password:", password)
print("Hash:", hashed)

print(verify_password("Student123", hashed))
print(verify_password("WrongPassword", hashed))