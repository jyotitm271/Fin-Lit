from django.db import transaction
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework.response import Response

from cart.views import CustomerView
from core.errors import bad_request, not_found
from core.fields import check_param, validated
from core.utils import public_id
from orders.models import Order
from orders.services import _create_unique
from orders.views import AdminView, WriteLimited

from .filters import AdminGrievanceFilter
from .models import Grievance
from .serializers import CreateGrievanceSerializer, RespondSerializer, grievance_data

OBJ = OpenApiTypes.OBJECT


def _id_param(value):
    return check_param(value, r"GRV-[0-9]{8}-[A-Z0-9]{5}", "Invalid grievance id.", "grievanceId")


def _all():
    return Grievance.objects.select_related("user", "order").order_by("-created_at", "-id")


class MyGrievances(WriteLimited, CustomerView):
    @extend_schema(responses=OBJ)
    def get(self, request):
        return Response({"grievances": [grievance_data(g) for g in _all().filter(user=request.user)[:200]]})

    @extend_schema(request=CreateGrievanceSerializer, responses=OBJ)
    def post(self, request):
        data = validated(CreateGrievanceSerializer, request.data)
        order = None
        if data["orderId"]:  # only the customer's own order
            order = Order.objects.filter(order_id=data["orderId"], user=request.user).first()
            if not order:
                raise bad_request("The selected order was not found in your account.")
        grievance = _create_unique(
            Grievance, "grievance_id", lambda: public_id("GRV"), user=request.user, order=order,
            category=data["category"], subject=data["subject"], message=data["message"])
        return Response({"message": "Your complaint has been submitted.", "grievance": grievance_data(grievance)}, status=201)


class MyGrievance(CustomerView):
    @extend_schema(responses=OBJ)
    def get(self, request, grievance_id):
        g = _all().filter(grievance_id=_id_param(grievance_id), user=request.user).first()
        if not g:
            raise not_found("Complaint not found.")
        return Response({"grievance": grievance_data(g)})


class AdminGrievances(AdminView):
    @extend_schema(parameters=[OpenApiParameter("search", str), OpenApiParameter("status", str)], responses=OBJ)
    def get(self, request):
        found = AdminGrievanceFilter(request.query_params, queryset=_all())
        if not found.is_valid():
            return Response({"message": "Invalid filter."}, status=400)
        return Response({"grievances": [grievance_data(g) for g in found.qs[:1000]]})


class Respond(AdminView):
    @extend_schema(request=RespondSerializer, responses=OBJ)
    def patch(self, request, grievance_id):
        _id_param(grievance_id)
        data = validated(RespondSerializer, request.data)
        with transaction.atomic():
            g = Grievance.objects.select_for_update().filter(grievance_id=grievance_id).first()
            if not g:
                raise not_found("Complaint not found.")
            g.status, g.updated_at = data["status"], timezone.now()
            if data["response"]:  # a status-only update never erases an earlier response
                g.admin_response, g.responded_by, g.responded_at = data["response"], request.user, g.updated_at
            g.save()
        return Response({"message": "Complaint updated.", "grievance": grievance_data(_all().get(pk=g.pk))})
