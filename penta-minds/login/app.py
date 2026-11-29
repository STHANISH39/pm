
import os
from flask import Flask, render_template, request, redirect, url_for, session, flash
import mysql.connector
from werkzeug.security import generate_password_hash, check_password_hash

app = Flask(__name__)
app.secret_key = os.environ.get("FLASK_SECRET_KEY", "change-this-for-local-testing")


# MySQL Connection
def get_db_connection():
    return mysql.connector.connect(
        host="localhost",
        user="root",
        password=os.environ.get("MYSQL_PASSWORD", "thanish"),
        database="login_db"
    )


# Register
@app.route("/register", methods=["GET", "POST"])
def register():

    if request.method == "POST":

        email = request.form.get("email", "").strip().lower()
        password = request.form.get("password", "")

        if not email or not password:
            flash("Please fill in all fields.")
            return redirect(url_for("register"))

        if len(password) < 8:
            flash("Password must be at least 8 characters.")
            return redirect(url_for("register"))

        db = None
        cursor = None

        try:
            db = get_db_connection()
            cursor = db.cursor()

            password_hash = generate_password_hash(password)

            cursor.execute(
                "INSERT INTO users (email, password_hash) VALUES (%s, %s)",
                (email, password_hash)
            )

            db.commit()

            # flash("Registration successful! Please log in.")
            return redirect(url_for("login"))

        except mysql.connector.IntegrityError:
            flash("This email is already registered.")

        except mysql.connector.Error as error:
            app.logger.exception("Database error during registration")
            flash(f"Database error: {error}")

        finally:
            if cursor:
                cursor.close()

            if db and db.is_connected():
                db.close()

    return render_template("register.html")


# Login
@app.route("/", methods=["GET", "POST"])
@app.route("/login", methods=["GET", "POST"])
def login():

    if request.method == "POST":

        identifier = request.form.get("identifier", "").strip()
        password = request.form.get("password", "")

        if not identifier or not password:
            flash("Please enter email and password!")
            return redirect(url_for("login"))

        db = None
        cursor = None

        try:
            db = get_db_connection()
            cursor = db.cursor(dictionary=True)

            query = """
                SELECT * FROM users
                WHERE email = %s
            """

            cursor.execute(query, (identifier,))
            user = cursor.fetchone()

            if user and check_password_hash(user["password_hash"], password):

                session["user_id"] = user["id"]
                session["username"] = user["email"]

                return redirect(url_for("dashboard"))

            flash("Invalid email or password!")

        except mysql.connector.Error as error:
            app.logger.exception("Database error during login")
            flash(f"Database error: {error}")

        finally:
            if cursor:
                cursor.close()

            if db and db.is_connected():
                db.close()

        return redirect(url_for("login"))

    return render_template("login.html")


# Dashboard
@app.route("/dashboard")
def dashboard():

    if "user_id" not in session:
        return redirect(url_for("login"))

    return render_template(
        "dashboard.html",
        username=session["username"]
    )


# Logout
@app.route("/logout", methods=["POST"])
def logout():
    session.clear()
    return redirect(url_for("login"))


if __name__ == "__main__":
    app.run(debug=True, port=5001)
