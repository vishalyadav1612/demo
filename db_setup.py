import os
import sqlite3

def get_db_path():
    # Vercel's environment has 'VERCEL' set to '1' or 'VERCEL_ENV' set.
    # In Vercel serverless functions, the root directory is read-only.
    # We must write the SQLite database to '/tmp' which is writable.
    if os.environ.get('VERCEL') == '1' or os.environ.get('VERCEL_ENV'):
        return '/tmp/app.db'
    return 'app.db'

def init_db(db_path=None):
    if db_path is None:
        db_path = get_db_path()
        
    print(f"Initializing database at: {db_path}...")
    
    # Connect to SQLite database
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()

    # Create users table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            age INTEGER
        )
    ''')

    # Add mock data if empty
    cursor.execute("SELECT COUNT(*) FROM users")
    count = cursor.fetchone()[0]
    
    if count == 0:
        print("Inserting mock data...")
        mock_users = [
            ("Clara Oswald", "clara@tardis.org", 26),
            ("David Tennant", "david@doctor.who", 51),
            ("Rose Tyler", "rose@badwolf.com", 23),
            ("Amy Pond", "amy@tardis.org", 28),
            ("Rory Williams", "rory@tardis.org", 29),
        ]
        cursor.executemany("INSERT INTO users (name, email, age) VALUES (?, ?, ?)", mock_users)
        print(f"Inserted {len(mock_users)} mock users.")

    conn.commit()
    conn.close()
    print("Database initialized successfully.")

if __name__ == "__main__":
    init_db()
