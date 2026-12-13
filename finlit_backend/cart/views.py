from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework.response import Response
from rest_framework.views import APIView

from bookstore.views import book_id_param
from core.fields import validated
from core.permissions import IsCustomer

from . import services
from .serializers import CartAddSerializer, CartQuantitySerializer

OBJ = OpenApiTypes.OBJECT


class CustomerView(APIView):
    permission_classes = [IsCustomer]


class Cart(CustomerView):
    @extend_schema(responses=OBJ)
    def get(self, request):
        return Response({"cart": services.get_cart(request.user)})

    @extend_schema(responses=OBJ)
    def delete(self, request):
        return Response({"cart": services.clear_cart(request.user)})


class Items(CustomerView):
    @extend_schema(request=CartAddSerializer, responses=OBJ)
    def post(self, request):
        data = validated(CartAddSerializer, request.data)
        return Response({"cart": services.add_item(request.user, data["bookId"], data["quantity"])}, status=201)


class Item(CustomerView):
    @extend_schema(request=CartQuantitySerializer, responses=OBJ)
    def put(self, request, book_id):
        book_id_param(book_id)
        data = validated(CartQuantitySerializer, request.data)
        cart, notice = services.set_quantity(request.user, book_id, data["quantity"])
        return Response({"cart": cart, "notice": notice})

    @extend_schema(responses=OBJ)
    def delete(self, request, book_id):
        return Response({"cart": services.remove_item(request.user, book_id_param(book_id))})


class BuyNow(CustomerView):
    @extend_schema(request=CartAddSerializer, responses=OBJ)
    def post(self, request):
        data = validated(CartAddSerializer, request.data)
        return Response({"cart": services.buy_now(request.user, data["bookId"], data["quantity"])}, status=201)


class Validate(CustomerView):
    @extend_schema(request=None, responses=OBJ)
    def post(self, request):
        return Response(services.validate_cart(request.user))
