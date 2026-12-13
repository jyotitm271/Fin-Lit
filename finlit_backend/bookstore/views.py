from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from core.errors import not_found
from core.fields import check_param, validated
from core.permissions import IsAdmin

from . import services
from .filters import BookFilter
from .models import Book
from .serializers import BookSerializer, book_data

OBJ = OpenApiTypes.OBJECT


def book_id_param(value):
    return check_param(value, r"[A-Za-z0-9_-]{1,20}", "Invalid book id.", "id")


class PublicReadAdminWrite(APIView):
    """GET is public (a stale token must not break browsing); writes need an admin."""

    def get_authenticators(self):
        if self.request is not None and self.request.method in ("GET", "HEAD", "OPTIONS"):
            return []
        return super().get_authenticators()

    def get_permissions(self):
        return [AllowAny()] if self.request.method in ("GET", "HEAD", "OPTIONS") else [IsAdmin()]


class BookList(PublicReadAdminWrite):
    @extend_schema(parameters=[OpenApiParameter("search", str), OpenApiParameter("category", str)], responses=OBJ)
    def get(self, request):
        books = BookFilter(request.query_params, queryset=Book.objects.order_by("id"))
        if not books.is_valid():
            return Response({"message": "Invalid search."}, status=400)
        return Response({"books": [book_data(b) for b in books.qs]})

    @extend_schema(request=BookSerializer, responses=OBJ)
    def post(self, request):
        book = services.create_book(validated(BookSerializer, request.data))
        return Response({"message": "Book added.", "book": book_data(book)}, status=201)


class Categories(PublicReadAdminWrite):
    http_method_names = ["get", "head", "options"]

    @extend_schema(responses=OBJ)
    def get(self, request):
        genres = set(Book.objects.exclude(genre="").values_list("genre", flat=True))
        return Response({"categories": sorted(genres, key=lambda g: (g.lower(), g))})


class BookDetail(PublicReadAdminWrite):
    @extend_schema(responses=OBJ)
    def get(self, request, book_id):
        book = Book.objects.filter(pk=book_id_param(book_id)).first()
        if not book:
            raise not_found("Book not found.")
        return Response({"book": book_data(book)})

    @extend_schema(request=BookSerializer, responses=OBJ)
    def put(self, request, book_id):
        book_id_param(book_id)
        book = services.update_book(book_id, validated(BookSerializer, request.data))
        return Response({"message": "Book updated.", "book": book_data(book)})

    @extend_schema(responses=OBJ)
    def delete(self, request, book_id):
        services.delete_book(book_id_param(book_id))
        return Response({"message": "Book deleted."})
