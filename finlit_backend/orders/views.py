from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework.response import Response
from rest_framework.views import APIView

from cart.views import CustomerView
from core.fields import check_param, validated
from core.permissions import IsAdmin
from core.throttles import ApiThrottle, WriteThrottle

from . import services
from .filters import AdminOrderFilter
from .serializers import PlaceOrderSerializer, StatusSerializer, order_data

OBJ = OpenApiTypes.OBJECT


def order_id_param(value):
    return check_param(value, r"FL-[0-9]{8}-[A-Z0-9]{5}", "Invalid order id.", "orderId")


class WriteLimited:
    def get_throttles(self):
        return [ApiThrottle(), WriteThrottle()] if self.request.method == "POST" else [ApiThrottle()]


class Orders(WriteLimited, CustomerView):
    @extend_schema(responses=OBJ)
    def get(self, request):
        orders = services.orders_queryset().filter(user=request.user).order_by("-created_at", "-id")[:200]
        return Response({"orders": [order_data(o) for o in orders]})

    @extend_schema(request=PlaceOrderSerializer, responses=OBJ)
    def post(self, request):
        data = validated(PlaceOrderSerializer, request.data)
        order = services.place_order(request.user, data["delivery"])
        return Response({"message": "Order placed. Please complete the payment.", "order": order}, status=201)


class OrderDetail(CustomerView):
    @extend_schema(responses=OBJ)
    def get(self, request, order_id):
        return Response({"order": services.order_detail(order_id_param(order_id), request.user)})


class Cancel(WriteLimited, CustomerView):
    @extend_schema(request=None, responses=OBJ)
    def post(self, request, order_id):
        order = services.cancel_order(request.user, order_id_param(order_id))
        return Response({"message": "Order cancelled.", "order": order})


class Receipt(CustomerView):
    @extend_schema(responses=OBJ)
    def get(self, request, order_id):
        return Response({"receipt": services.build_receipt(request.user, order_id_param(order_id))})


class AdminView(APIView):
    permission_classes = [IsAdmin]


class AdminOrders(AdminView):
    @extend_schema(parameters=[OpenApiParameter(n, str) for n in ("search", "status", "paymentStatus")], responses=OBJ)
    def get(self, request):
        base = services.orders_queryset().order_by("-created_at", "-id")
        found = AdminOrderFilter(request.query_params, queryset=base)
        if not found.is_valid():
            return Response({"message": "Invalid filter."}, status=400)
        # the list view of the previous API did not include order lines
        return Response({"orders": [order_data(o, with_items=False) for o in found.qs[:1000]]})


class AdminOrderDetail(AdminView):
    @extend_schema(responses=OBJ)
    def get(self, request, order_id):
        return Response({"order": services.order_detail(order_id_param(order_id))})


class AdminOrderStatus(AdminView):
    @extend_schema(request=StatusSerializer, responses=OBJ)
    def patch(self, request, order_id):
        order_id_param(order_id)
        data = validated(StatusSerializer, request.data)
        order = services.update_delivery_status(request.user, order_id, data["status"], data["note"])
        return Response({"message": f"Order marked as {data['status']}.", "order": order})
