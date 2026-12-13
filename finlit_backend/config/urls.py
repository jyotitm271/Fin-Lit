from django.urls import include, path, re_path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from django.contrib import admin
from django.urls import path, include

from core import views as core

public = {"authentication_classes": [], "permission_classes": []}

urlpatterns = [
    path('admin/', admin.site.urls),
    path("api/health", core.health),
    path("api/schema", SpectacularAPIView.as_view(**public), name="schema"),
    path("api/docs", SpectacularSwaggerView.as_view(url_name="schema", **public)),
    path("api/", include("accounts.urls")),
    path("api/", include("bookstore.urls")),
    path("api/", include("cart.urls")),
    path("api/", include("orders.urls")),
    path("api/", include("payments.urls")),
    path("api/", include("financial_knowledge.urls")),
    path("api/", include("grievances.urls")),
    path("api/", include("dashboard.urls")),
    path("api/", include("reports.urls")),
    # uploaded covers; in production a web server may serve MEDIA_ROOT instead
    re_path(r"^media/(?P<path>.*)$", core.media),
    re_path(r"^.*$", core.not_found),
]
handler500 = "core.views.server_error"
