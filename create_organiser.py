
from werkzeug.security import generate_password_hash
from backend.database import get_connection

username = input("Enter your original email address: ").strip()
password = input("Create a password for the organiser portal: ")

if not username or not password:
    print("Email and password are required.")
    raise SystemExit

connection = None
cursor = None

try:
    connection = get_connection()
    cursor = connection.cursor()

    cursor.execute(
        "SELECT id FROM organizers WHERE username = %s",
        (username,)
    )

    existing = cursor.fetchone()
    password_hash = generate_password_hash(password)

    if existing:
        cursor.execute(
            "UPDATE organizers SET password_hash = %s WHERE username = %s",
            (password_hash, username)
        )
        print("Organiser password updated successfully.")
    else:
        cursor.execute(
            "INSERT INTO organizers (username, password_hash) VALUES (%s, %s)",
            (username, password_hash)
        )
        print("Organiser account created successfully.")

    connection.commit()

except Exception as error:
    if connection:
        connection.rollback()
    print("Error:", error)

finally:
    if cursor:
        cursor.close()
    if connection and connection.is_connected():
        connection.close()
