from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from core.errors import bad_request, not_found

from . import services
from .serializers import MatchSerializer, RecommendSerializer

OBJ = OpenApiTypes.OBJECT


def _int(value, default, low, high):
    try:
        number = int(value)
    except (TypeError, ValueError, OverflowError):
        number = 0
    return min(high, max(low, number or default))


def _text(value, length):
    return str(value or "").replace("\x00", "").strip()[:length]


class Public(APIView):
    """General financial education; no customer data."""

    authentication_classes = []
    permission_classes = [AllowAny]

    def body(self):
        return self.request.data if isinstance(self.request.data, dict) else {}


class Pillars(Public):
    @extend_schema(responses=OBJ)
    def get(self, request):
        return Response({"pillars": services.listing("pillar")})


class Topics(Public):
    @extend_schema(parameters=[OpenApiParameter("pillarId", str)], responses=OBJ)
    def get(self, request):
        return Response({"topics": services.listing("topic", _text(request.query_params.get("pillarId"), 20))})


class Problems(Public):
    @extend_schema(responses=OBJ)
    def get(self, request):
        return Response({"problems": services.listing("user_problem")})


class Books(Public):
    @extend_schema(parameters=[OpenApiParameter(n, str) for n in ("q", "topic", "level", "page", "limit")], responses=OBJ)
    def get(self, request):
        p = request.query_params
        return Response(services.search_books(
            _text(p.get("q"), 120), _text(p.get("topic"), 100), _text(p.get("level"), 30).lower(),
            _int(p.get("page"), 1, 1, 1_000_000), _int(p.get("limit"), 20, 1, 50)))


class BookById(Public):
    @extend_schema(responses=OBJ)
    def get(self, request, knowledge_id):
        book = services.by_ids("book", [_text(knowledge_id, 100)]).get(knowledge_id)
        if not book:
            raise not_found("Catalogue book not found.")
        return Response({"book": book})


class MatchProblem(Public):
    @extend_schema(request=MatchSerializer, responses=OBJ)
    def post(self, request):
        text = _text(self.body().get("text"), 1000)
        if not text:
            raise bad_request("Please describe your financial question or problem.")
        matches = services.match_problems(text)
        message = ("Related financial topics were found." if matches
                   else "No exact keyword match was found. Try describing the topic using different words.")
        return Response({"matches": matches, "message": message})


class ProblemBooks(Public):
    @extend_schema(responses=OBJ)
    def get(self, request, problem_id):
        problem = services.by_ids("user_problem", [_text(problem_id, 100)]).get(problem_id)
        if not problem:
            raise not_found("Financial problem not found.")
        recommended = problem["details"].get("recommended_books") or []
        books = services.by_ids("book", [r["knowledge_id"] for r in recommended if r.get("knowledge_id")])
        return Response({"problem": problem,
                         "recommendations": [{**r, "book": books.get(r.get("knowledge_id"))} for r in recommended]})


class Recommendations(Public):
    @extend_schema(request=RecommendSerializer, responses=OBJ)
    def post(self, request):
        body = self.body()
        raw = body.get("concepts")
        concepts = list(dict.fromkeys(c for c in (_text(x, 100) for x in raw) if c))[:30] if isinstance(raw, list) else []
        if not concepts:
            raise bad_request("Select at least one financial topic.")
        level = _text(body.get("userLevel"), 30).lower() or "unknown"
        return Response({"recommendations": services.recommend(concepts, level, _int(body.get("limit"), 5, 1, 20))})
