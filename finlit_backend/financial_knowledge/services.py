"""Catalogue queries. Matching and scoring use the SQL functions shipped in the catalogue file."""
from django.db import connection
from django.db.models import Q
from django.db.models.expressions import RawSQL
from django.db.models.fields.json import KeyTextTransform

from .models import CatalogueRecord
from .serializers import public_record


def of_type(record_type):
    return CatalogueRecord.objects.filter(knowladge_catalogue__contains={"record_type": record_type})


def listing(record_type, parent_id=None):
    query = of_type(record_type)
    if parent_id:
        query = query.filter(knowladge_catalogue__hierarchy__parent_id=parent_id)
    return [public_record(r) for r in query.order_by("knowladge_catalogue_id")]


def by_ids(record_type, ids):
    query = of_type(record_type).annotate(kid=KeyTextTransform("knowledge_id", "knowladge_catalogue")).filter(kid__in=ids)
    return {r.kid: public_record(r) for r in query}


def search_books(q, topic, level, page, limit):
    query = of_type("book").exclude(knowladge_details__status="archived")
    if q:
        like = "%" + q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"
        keyword_hits = RawSQL(
            "SELECT k.knowladge_catalogue_id FROM financial_knowledge_catalogue k WHERE EXISTS ("
            "SELECT 1 FROM jsonb_array_elements_text(k.knowladge_details->'seo'->'keywords') w WHERE w ILIKE %s)",
            [like])
        query = query.filter(Q(knowladge_details__title__icontains=q) | Q(knowladge_details__description__icontains=q)
                             | Q(knowladge_catalogue_id__in=keyword_hits))
    if topic:
        query = query.filter(knowladge_catalogue__classification__topics__contains=[topic])
    if level:
        query = query.filter(knowladge_catalogue__learning__level=level)
    total = query.count()
    offset = (page - 1) * limit
    rows = query.order_by(KeyTextTransform("title", "knowladge_details"), "knowladge_catalogue_id")[offset:offset + limit]
    return {"books": [public_record(r) for r in rows],
            "pagination": {"page": page, "limit": limit, "total": total, "pages": -(-total // limit)}}


def match_problems(text):
    with connection.cursor() as cursor:
        cursor.execute("SELECT problem_id, hits FROM fn_match_problem(%s)", [text])
        hits = [(pid, n) for pid, n in cursor.fetchall() if n > 0]
    records = by_ids("user_problem", [pid for pid, _ in hits])
    return [{**records[pid], "hits": n} for pid, n in hits]


def recommend(concepts, level, limit):
    with connection.cursor() as cursor:
        cursor.execute("SELECT knowledge_id, matched_concepts, score FROM fn_recommend_books(%s::text[], %s, %s)",
                       [concepts, level, limit])
        rows = cursor.fetchall()
    records = by_ids("book", [r[0] for r in rows])
    result = []
    for knowledge_id, matched, score in rows:
        record = records[knowledge_id]
        topics = record["catalogue"].get("classification", {}).get("topics", [])
        result.append({**record, "matchedConcepts": [t for t in topics if t in matched], "score": float(score)})
    return result
