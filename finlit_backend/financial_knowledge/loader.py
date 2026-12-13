"""Loads the supplied PostgreSQL catalogue file without ever dropping existing data."""
import re
from pathlib import Path

from django.conf import settings
from django.db import connection, transaction

SQL_FILE = Path(settings.BASE_DIR) / "data" / "financial_knowledge_catalogue.sql"
EXPECTED = {"pillar": 4, "topic": 13, "user_problem": 40, "book": 1000}
TABLE = "financial_knowledge_catalogue"


class CatalogueError(Exception):
    pass


def table_exists():
    with connection.cursor() as cursor:
        cursor.execute("SELECT to_regclass(%s)", [TABLE])
        return cursor.fetchone()[0] is not None


def counts():
    with connection.cursor() as cursor:
        cursor.execute(f"SELECT knowladge_catalogue->>'record_type', count(*) FROM {TABLE} GROUP BY 1")
        return dict(cursor.fetchall())


def script():
    """The file as supplied, minus its own BEGIN/COMMIT and the DROP TABLE line."""
    sql = SQL_FILE.read_text(encoding="utf-8")
    for line in (r"^BEGIN;\s*$", r"^COMMIT;\s*$", rf"^DROP TABLE IF EXISTS {TABLE} CASCADE;\s*$"):
        sql, found = re.subn(line, "", sql, count=1, flags=re.M)
        if found != 1:
            raise CatalogueError(f"Unexpected catalogue file: could not find {line!r}")
    return sql


def load():
    """Returns True if imported, False if an identical-sized catalogue was already there."""
    with transaction.atomic():
        if table_exists():
            if counts() != EXPECTED:
                raise CatalogueError(
                    f"{TABLE} already exists with different content {counts()}. Nothing was changed. "
                    "Use a clean database, or back up and remove that table yourself.")
            return False
        with connection.cursor() as cursor:
            cursor.execute(script())
        if counts() != EXPECTED:
            raise CatalogueError(f"Import verification failed: {counts()}")
    return True


def verify():
    """Integrity checks; returns a list of problems (empty = good)."""
    problems = []
    if counts() != EXPECTED:
        problems.append(f"record counts are {counts()}, expected {EXPECTED}")
    with connection.cursor() as cursor:
        cursor.execute(f"SELECT count(DISTINCT knowladge_catalogue->>'knowledge_id'), count(*) FROM {TABLE}")
        distinct, total = cursor.fetchone()
        if distinct != total:
            problems.append("knowledge ids are not unique")
        cursor.execute(f"""
            SELECT count(*) FROM {TABLE} p
            CROSS JOIN LATERAL jsonb_array_elements(p.knowladge_details->'recommended_books') r
            WHERE NOT EXISTS (SELECT 1 FROM {TABLE} b
                              WHERE b.knowladge_catalogue->>'knowledge_id' = r->>'knowledge_id')""")
        if cursor.fetchone()[0]:
            problems.append("some recommended books do not exist")
        cursor.execute(f"""
            SELECT count(*) FROM {TABLE} t
            WHERE t.knowladge_catalogue->'hierarchy'->>'parent_id' IS NOT NULL
              AND NOT EXISTS (SELECT 1 FROM {TABLE} p WHERE p.knowladge_catalogue->>'knowledge_id'
                              = t.knowladge_catalogue->'hierarchy'->>'parent_id')""")
        orphans = cursor.fetchone()[0]
        if orphans:
            problems.append(f"{orphans} records point to a missing parent")
    return problems
