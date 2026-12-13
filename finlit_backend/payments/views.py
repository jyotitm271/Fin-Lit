from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework.response import Response

from cart.views import CustomerView
from core.fields import check_param, validated
from orders.views import AdminView, WriteLimited, order_id_param

from . import services
from .filters import AdminPaymentFilter
from .models import Payment
from .serializers import RejectPaymentSerializer, SubmitPaymentSerializer, VerifyPaymentSerializer, payment_data

OBJ = OpenApiTypes.OBJECT


def reference_param(value):
    return check_param(value, r"PAY-[0-9]{8}-[A-Z0-9]{8}", "Invalid payment reference.", "reference")


class OrderPayment(WriteLimited, CustomerView):
    @extend_schema(responses=OBJ)
    def get(self, request, order_id):
        return Response(services.customer_payment(request.user, order_id_param(order_id)))

    @extend_schema(request=SubmitPaymentSerializer, responses=OBJ)
    def post(self, request, order_id):
        order_id_param(order_id)
        data = validated(SubmitPaymentSerializer, request.data)
        result = services.submit_payment(request.user, order_id, data["transactionId"], data["note"])
        message = "Thank you. Your payment details were sent. The store will verify the payment shortly."
        return Response({"message": message, **result})


class AdminPayments(AdminView):
    @extend_schema(parameters=[OpenApiParameter("search", str), OpenApiParameter("status", str)], responses=OBJ)
    def get(self, request):
        base = Payment.objects.select_related("order").order_by("-created_at", "-id")
        found = AdminPaymentFilter(request.query_params, queryset=base)
        if not found.is_valid():
            return Response({"message": "Invalid filter."}, status=400)
        return Response({"payments": [payment_data(p) for p in found.qs[:1000]]})


class Verify(AdminView):
    @extend_schema(request=VerifyPaymentSerializer, responses=OBJ)
    def post(self, request, reference):
        reference_param(reference)
        data = validated(VerifyPaymentSerializer, request.data)
        payment = services.verify_payment(request.user, reference, data["transactionId"], data["amountReceived"], data["note"])
        return Response({"message": "Payment verified and receipt issued.", "payment": payment})


class Reject(AdminView):
    @extend_schema(request=RejectPaymentSerializer, responses=OBJ)
    def post(self, request, reference):
        reference_param(reference)
        data = validated(RejectPaymentSerializer, request.data)
        payment = services.reject_payment(request.user, reference, data["note"])
        return Response({"message": "Payment rejected. The order was cancelled and stock restored.", "payment": payment})
