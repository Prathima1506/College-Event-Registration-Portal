
from flask import Flask, request, jsonify, session, send_from_directory
from werkzeug.security import check_password_hash
from mysql.connector import IntegrityError
from backend.database import get_connection
from datetime import date, time
import os
import re

from dotenv import load_dotenv

load_dotenv()

app = Flask(__name__)
app.secret_key = os.environ.get("SECRET_KEY")

if not app.secret_key:
    raise RuntimeError("SECRET_KEY is missing from .env")
app.config["SESSION_COOKIE_HTTPONLY"] = True
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"

BASE_DIR = os.path.dirname(os.path.abspath(__file__))


@app.route("/")
def home():
    return send_from_directory(BASE_DIR, "index.html")


@app.route("/style.css")
def stylesheet():
    return send_from_directory(BASE_DIR, "style.css")


@app.route("/script.js")
def javascript():
    return send_from_directory(BASE_DIR, "script.js")


def current_user():
    return session.get("user")


def require_login(role=None):
    user = current_user()

    if not user:
        return jsonify({"error": "Please log in first."}), 401

    if role and user.get("role") != role:
        return jsonify({"error": "Access denied."}), 403

    return None


def format_event(row):
    registered = int(row.get("registered_count", 0) or 0)

    return {
        "id": row["id"],
        "name": row["title"],
        "category": row["category"],
        "date": str(row["event_date"]) if row["event_date"] else "",
        "time": str(row["event_time"]) if row["event_time"] else "",
        "venue": row["venue"] or "",
        "seats": row["total_seats"],
        "image": row["image_url"] or "",
        "description": row["description"] or "",
        "registeredCount": registered,
        "availableSeats": max(0, row["total_seats"] - registered)
    }


@app.route("/api/login", methods=["POST"])
def login():
    data = request.get_json(silent=True) or {}

    name = str(data.get("name", "")).strip()
    email = str(data.get("email", "")).strip().lower()
    role = str(data.get("role", "")).lower()
    password = data.get("password", "")

    if not name or not email:
        return jsonify({"error": "Name and email are required."}), 400

    if role not in ("student", "organiser"):
        return jsonify({"error": "Invalid account type."}), 400

    if role == "student":
        session.clear()
        session["user"] = {
            "name": name,
            "email": email,
            "role": "student"
        }
        return jsonify({
            "message": "Student login successful.",
            "user": session["user"]
        })

    if not password:
        return jsonify({"error": "Password is required."}), 400

    connection = get_connection()
    cursor = connection.cursor(dictionary=True)

    try:
        cursor.execute(
            "SELECT username, password_hash FROM organizers WHERE username = %s",
            (email,)
        )
        organizer = cursor.fetchone()

        if not organizer or not check_password_hash(
            organizer["password_hash"], password
        ):
            return jsonify({
                "error": "Invalid organiser email or password."
            }), 401

        session.clear()
        session["user"] = {
            "name": name,
            "email": email,
            "role": "organiser"
        }

        return jsonify({
            "message": "Organiser login successful.",
            "user": session["user"]
        })

    finally:
        cursor.close()
        connection.close()


@app.route("/api/me")
def me():
    return jsonify({"user": current_user()})


@app.route("/api/logout", methods=["POST"])
def logout():
    session.clear()
    return jsonify({"message": "Logged out successfully."})


@app.route("/api/events", methods=["GET"])
def get_events():
    connection = get_connection()
    cursor = connection.cursor(dictionary=True)

    try:
        cursor.execute("""
            SELECT e.*, COUNT(r.id) AS registered_count
            FROM events e
            LEFT JOIN registrations r ON e.id = r.event_id
            GROUP BY e.id
            ORDER BY e.event_date ASC, e.id DESC
        """)
        return jsonify([format_event(row) for row in cursor.fetchall()])

    finally:
        cursor.close()
        connection.close()


@app.route("/api/events", methods=["POST"])
def create_event():
    error = require_login("organiser")
    if error:
        return error

    data = request.get_json(silent=True) or {}

    name = str(data.get("name", "")).strip()
    category = str(data.get("category", "Other")).strip()
    event_date = data.get("date")
    event_time = data.get("time")
    venue = str(data.get("venue", "")).strip()
    description = str(data.get("description", "")).strip()
    image = str(data.get("image", "")).strip()
    seats = data.get("seats")

    if not all([name, category, event_date, event_time, venue, description, seats]):
        return jsonify({"error": "Please fill all required event fields."}), 400

    try:
        seats = int(seats)
        if seats < 1:
            raise ValueError()
        date.fromisoformat(event_date)
        time.fromisoformat(event_time)
    except (ValueError, TypeError):
        return jsonify({"error": "Enter a valid date, time and seat count."}), 400

    connection = get_connection()
    cursor = connection.cursor()

    try:
        cursor.execute("""
            INSERT INTO events
            (title, description, event_date, venue, total_seats,
             category, event_time, image_url)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
        """, (
            name, description, event_date, venue, seats,
            category, event_time, image or None
        ))

        connection.commit()
        return jsonify({
            "message": "Event created successfully.",
            "eventId": cursor.lastrowid
        }), 201

    except Exception:
        connection.rollback()
        raise

    finally:
        cursor.close()
        connection.close()

       
@app.route("/api/events/<int:event_id>", methods=["DELETE"])
def delete_event(event_id):  

    error = require_login("organiser")
    if error:
        return error

    connection = get_connection()
    cursor = connection.cursor()

    try:
        connection.start_transaction()

        cursor.execute(
            "SELECT id FROM events WHERE id = %s FOR UPDATE",
            (event_id,)
        )

        event = cursor.fetchone()

        if not event:
            connection.rollback()
            return jsonify({"error": "Event not found."}), 404

        cursor.execute(
            "DELETE FROM registrations WHERE event_id = %s",
            (event_id,)
        )

        cursor.execute(
            "DELETE FROM events WHERE id = %s",
            (event_id,)
        )

        connection.commit()

        return jsonify({
            "message": "Event and its registrations deleted successfully."
        }), 200

    except Exception:
        connection.rollback()
        raise

    finally:
        cursor.close()
        connection.close()



@app.route("/api/events/<int:event_id>/seats")
def get_seats(event_id):
    connection = get_connection()
    cursor = connection.cursor(dictionary=True)

    try:
        cursor.execute(
            "SELECT total_seats FROM events WHERE id = %s",
            (event_id,)
        )
        event = cursor.fetchone()

        if not event:
            return jsonify({"error": "Event not found."}), 404

        cursor.execute("""
            SELECT seat_number FROM registrations
            WHERE event_id = %s
        """, (event_id,))

        occupied = ["A" + str(row["seat_number"]) for row in cursor.fetchall()]

        return jsonify({
            "totalSeats": event["total_seats"],
            "occupiedSeats": occupied
        })

    finally:
        cursor.close()
        connection.close()


@app.route("/api/events/<int:event_id>/register", methods=["POST"])
def register_student(event_id):
    error = require_login("student")
    if error:
        return error

    data = request.get_json(silent=True) or {}
    seat = str(data.get("seat", ""))
    phone = str(data.get("phone", "")).strip() or None

    match = re.fullmatch(r"A([1-9][0-9]*)", seat)
    if not match:
        return jsonify({"error": "Invalid seat selection."}), 400

    seat_number = int(match.group(1))
    user = current_user()

    connection = get_connection()
    cursor = connection.cursor(dictionary=True)

    try:
        connection.start_transaction()

        cursor.execute("""
            SELECT total_seats FROM events
            WHERE id = %s FOR UPDATE
        """, (event_id,))
        event = cursor.fetchone()

        if not event:
            connection.rollback()
            return jsonify({"error": "Event not found."}), 404

        if seat_number > event["total_seats"]:
            connection.rollback()
            return jsonify({"error": "Invalid seat number."}), 400

        cursor.execute("""
            SELECT id FROM registrations
            WHERE event_id = %s AND email = %s
        """, (event_id, user["email"]))

        if cursor.fetchone():
            connection.rollback()
            return jsonify({"error": "You are already registered."}), 409

        cursor.execute("""
            INSERT INTO registrations
            (event_id, student_name, email, phone, seat_number)
            VALUES (%s, %s, %s, %s, %s)
        """, (
            event_id, user["name"], user["email"],
            phone, seat_number
        ))

        registration_id = cursor.lastrowid
        connection.commit()

        return jsonify({
            "message": "Registration successful.",
            "registrationId": registration_id,
            "seat": seat
        }), 201

    except IntegrityError:
        connection.rollback()
        return jsonify({
            "error": "This seat may already be booked. Please select another."
        }), 409

    except Exception:
        connection.rollback()
        raise

    finally:
        cursor.close()
        connection.close()


@app.route("/api/my-registrations")
def my_registrations():
    error = require_login("student")
    if error:
        return error

    user = current_user()
    connection = get_connection()
    cursor = connection.cursor(dictionary=True)

    try:
        cursor.execute("""
            SELECT e.*, r.seat_number, r.registered_at
            FROM registrations r
            JOIN events e ON e.id = r.event_id
            WHERE r.email = %s
            ORDER BY r.registered_at DESC
        """, (user["email"],))

        result = []

        for row in cursor.fetchall():
            event = format_event({**row, "registered_count": 0})
            event["seat"] = "A" + str(row["seat_number"])
            event["registeredAt"] = str(row["registered_at"])
            result.append(event)

        return jsonify(result)

    finally:
        cursor.close()
        connection.close()


@app.route("/api/events/<int:event_id>/registrations")
def event_participants(event_id):
    error = require_login("organiser")
    if error:
        return error

    connection = get_connection()
    cursor = connection.cursor(dictionary=True)

    try:
        cursor.execute(
            "SELECT title FROM events WHERE id = %s",
            (event_id,)
        )
        event = cursor.fetchone()

        if not event:
            return jsonify({"error": "Event not found."}), 404

        cursor.execute("""
            SELECT student_name, email, phone, seat_number, registered_at
            FROM registrations
            WHERE event_id = %s
            ORDER BY seat_number
        """, (event_id,))

        participants = [{
            "name": row["student_name"],
            "email": row["email"],
            "phone": row["phone"],
            "seat": "A" + str(row["seat_number"]),
            "registeredAt": str(row["registered_at"])
        } for row in cursor.fetchall()]

        return jsonify({
            "eventName": event["title"],
            "participants": participants
        })

    finally:
        cursor.close()
        connection.close()


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)
