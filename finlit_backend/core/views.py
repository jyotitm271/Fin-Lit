from django.conf import settings
from django.http import JsonResponse
from django.views.static import serve
from django.utils import timezone

from core.utils import iso


def health(request):
    return JsonResponse({"status": "ok", "time": iso(timezone.now())})


def not_found(request, *args, **kwargs):
    return JsonResponse({"message": f"Route not found: {request.method} {request.path}"}, status=404)


def server_error(request):
    return JsonResponse({"message": "Something went wrong on the server. Please try again."}, status=500)


def media(request, path):
    """Uploaded book covers (read at request time so the location follows settings)."""
    return serve(request, path, document_root=settings.MEDIA_ROOT)
