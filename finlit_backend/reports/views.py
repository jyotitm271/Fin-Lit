import re

from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema

from rest_framework.response import Response

from core.errors import bad_request
from core.utils import iso
from orders.views import AdminView

from . import services


class Report(AdminView):
    @extend_schema(parameters=[OpenApiParameter("from", str), OpenApiParameter("to", str)], responses=OpenApiTypes.OBJECT)
    def get(self, request, report_type):
        builder = services.BUILDERS.get(report_type)
        if not builder:
            message = f"Report type must be one of: {', '.join(services.BUILDERS)}."
            raise bad_request(message, errors=[{"field": "type", "message": message}])
        start, end = request.query_params.get("from"), request.query_params.get("to")
        message = "Dates must look like 2026-11-22."
        invalid = bad_request(message, errors=[{"field": "from", "message": message}])
        if any(v is not None and not re.fullmatch(r"\d{4}-\d{2}-\d{2}", v) for v in (start, end)):
            raise invalid
        try:
            bounds = services.date_range(start, end)
        except (ValueError, OverflowError):
            raise invalid
        return Response({"type": report_type, "generatedAt": iso(timezone.now()), "from": start, "to": end,
                         **builder(bounds)})
