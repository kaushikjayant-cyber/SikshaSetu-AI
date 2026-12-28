"""Fill a new Supabase database with the chapters, questions and synthetic demo classes. Run once, from backend/:

    .venv/Scripts/python -m scripts.setup_hosted

It asks for the Supabase address and a password for the demo accounts. Nothing typed here is saved or sent anywhere else.
"""
import os
import secrets
import subprocess
import sys
from getpass import getpass

import psycopg


def main():
    print("Supabase > Connect > Transaction pooler: copy the address and put your database password in it.")
    url = getpass("Paste the address (it stays hidden), then press Enter: ").strip()
    if not url.startswith(("postgres://", "postgresql://")) or "[YOUR-PASSWORD]" in url:
        raise SystemExit("That is not a complete address. It starts with postgresql:// and contains your real password.")
    try:
        with psycopg.connect(url, connect_timeout=15, prepare_threshold=None) as conn:
            if conn.execute("select to_regclass('public.users')").fetchone()[0]:
                print("This database already has ShikshaSetu tables. Only missing rows will be added.")
    except psycopg.Error as e:
        raise SystemExit(f"Could not connect: {type(e).__name__}. Check the password (special characters such as @ # / "
                         "must be URL-encoded) and that the project is not paused.")
    password = getpass("Choose a password for the demo accounts (10+ characters, hidden): ").strip()
    if len(password) < 10 or password == "demo1234" or password != getpass("Type it again: ").strip():
        raise SystemExit("The passwords do not match, or the password is too short. Nothing was changed.")

    env = {**os.environ, "DATABASE_URL": url, "DEMO_PASSWORD": password, "PYTHONUTF8": "1"}
    for step in ("scripts.seed_demo", "scripts.seed_synthetic"):
        print(f"\nRunning {step}. This can take a few minutes over the internet...")
        if subprocess.run([sys.executable, "-m", step], env=env).returncode:
            raise SystemExit(f"{step} failed. It is safe to run this script again.")
    print("\nThe database is ready. In Vercel, set JWT_SECRET to this new random value (do not share it):")
    print(secrets.token_urlsafe(48))


if __name__ == "__main__":
    main()
