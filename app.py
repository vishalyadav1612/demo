import os
import sqlite3
from flask import Flask, request, jsonify, render_template
from db_setup import get_db_path, init_db

app = Flask(__name__, template_folder='templates', static_folder='static')

# Determine database path (dynamic for Vercel vs Local)
DB_NAME = get_db_path()

# Auto-initialize the database if it doesn't exist
# This is crucial for Vercel where the database needs to be created in '/tmp/app.db' at startup
if not os.path.exists(DB_NAME):
    init_db(DB_NAME)

def get_connection():
    conn = sqlite3.connect(DB_NAME)
    conn.row_factory = sqlite3.Row  # Returns dictionaries instead of tuples
    return conn

# Server web dashboard UI
@app.route('/')
def home():
    return render_template('index.html')

# REST API Endpoint: Get all users & Search
@app.route('/api/users', methods=['GET'])
def get_users():
    search_query = request.args.get('q', '').strip()
    conn = get_connection()
    cursor = conn.cursor()
    
    if search_query:
        cursor.execute(
            "SELECT * FROM users WHERE name LIKE ? OR email LIKE ? ORDER BY id DESC", 
            (f"%{search_query}%", f"%{search_query}%")
        )
    else:
        cursor.execute("SELECT * FROM users ORDER BY id DESC")
        
    users = [dict(row) for row in cursor.fetchall()]
    conn.close()
    return jsonify(users)

# REST API Endpoint: Create a new user
@app.route('/api/users', methods=['POST'])
def create_user():
    data = request.get_json()
    if not data or not data.get('name') or not data.get('email'):
        return jsonify({"error": "Name and email are required fields."}), 400
        
    name = data.get('name').strip()
    email = data.get('email').strip()
    age = data.get('age')
    
    # Simple validation
    if age is not None:
        try:
            age = int(age)
            if age < 0 or age > 150:
                return jsonify({"error": "Age must be between 0 and 150."}), 400
        except ValueError:
            return jsonify({"error": "Age must be an integer."}), 400

    conn = get_connection()
    cursor = conn.cursor()
    try:
        cursor.execute(
            "INSERT INTO users (name, email, age) VALUES (?, ?, ?)",
            (name, email, age)
        )
        conn.commit()
        user_id = cursor.lastrowid
        cursor.execute("SELECT * FROM users WHERE id = ?", (user_id,))
        new_user = dict(cursor.fetchone())
        return jsonify(new_user), 201
    except sqlite3.IntegrityError:
        return jsonify({"error": f"A user with email '{email}' already exists."}), 409
    finally:
        conn.close()

# REST API Endpoint: Update user
@app.route('/api/users/<int:user_id>', methods=['PUT'])
def update_user(user_id):
    data = request.get_json()
    if not data or not data.get('name') or not data.get('email'):
        return jsonify({"error": "Name and email are required fields."}), 400
        
    name = data.get('name').strip()
    email = data.get('email').strip()
    age = data.get('age')

    if age is not None:
        try:
            age = int(age)
            if age < 0 or age > 150:
                return jsonify({"error": "Age must be between 0 and 150."}), 400
        except ValueError:
            return jsonify({"error": "Age must be an integer."}), 400

    conn = get_connection()
    cursor = conn.cursor()
    try:
        # Check if email is already taken by someone else
        cursor.execute("SELECT id FROM users WHERE email = ? AND id != ?", (email, user_id))
        if cursor.fetchone():
            return jsonify({"error": f"A user with email '{email}' already exists."}), 409

        cursor.execute(
            "UPDATE users SET name = ?, email = ?, age = ? WHERE id = ?",
            (name, email, age, user_id)
        )
        conn.commit()
        if cursor.rowcount == 0:
            return jsonify({"error": "User not found."}), 404
            
        cursor.execute("SELECT * FROM users WHERE id = ?", (user_id,))
        updated_user = dict(cursor.fetchone())
        return jsonify(updated_user)
    except Exception as e:
        return jsonify({"error": str(e)}), 500
    finally:
        conn.close()

# REST API Endpoint: Delete user
@app.route('/api/users/<int:user_id>', methods=['DELETE'])
def delete_user(user_id):
    conn = get_connection()
    cursor = conn.cursor()
    try:
        cursor.execute("DELETE FROM users WHERE id = ?", (user_id,))
        conn.commit()
        if cursor.rowcount == 0:
            return jsonify({"error": "User not found."}), 404
        return jsonify({"message": f"User {user_id} deleted successfully."})
    except Exception as e:
        return jsonify({"error": str(e)}), 500
    finally:
        conn.close()

if __name__ == "__main__":
    app.run(debug=True, port=5000)
