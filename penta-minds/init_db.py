"""Create the database and tables from database/schema.sql (no sample data)."""
import os
import mysql.connector

cfg = dict(
    host=os.environ.get("DB_HOST", "127.0.0.1"),
    port=int(os.environ.get("DB_PORT", "3306")),
    user=os.environ.get("DB_USER", "root"),
    password=os.environ.get("DB_PASSWORD", ""),
)
raw = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "database", "schema.sql"), encoding="utf-8").read()
# remove "-- comment" text (to end of line) before splitting into statements
no_comments = "\n".join(line.split("--")[0] for line in raw.splitlines())
conn = mysql.connector.connect(**cfg)
cur = conn.cursor()
for stmt in (s.strip() for s in no_comments.split(";")):
    if stmt:
        cur.execute(stmt)
conn.commit()
conn.close()
print("Database ready.")
