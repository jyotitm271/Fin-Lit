"""Rebuilds a throw-away PostgreSQL database for the UI test (npm run test:ui). Never touches DB_NAME of .env."""
import os
import subprocess
import sys

import psycopg

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
name = os.environ["E2E_DB_NAME"]
if name in ("", "finlit_db", "postgres"):
    sys.exit("Refusing to rebuild " + name)
os.environ["DB_NAME"] = name
sys.path.insert(0, HERE)
from config import settings  # noqa: E402

db = settings.DATABASES["default"]
with psycopg.connect(host=db["HOST"], port=db["PORT"], user=db["USER"], password=db["PASSWORD"],
                     dbname="postgres", autocommit=True) as conn:
    conn.execute(f'DROP DATABASE IF EXISTS "{name}" WITH (FORCE)')
    conn.execute(f'CREATE DATABASE "{name}"')
for command in (["migrate", "-v", "0"], ["import_catalogue"], ["create_admin"], ["seed_books"]):
    subprocess.run([sys.executable, os.path.join(HERE, "manage.py"), *command], check=True, cwd=HERE,
                   stdout=subprocess.DEVNULL)
