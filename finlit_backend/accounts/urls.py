from django.urls import path

from . import views

urlpatterns = [
    path("auth/register", views.register),
    path("auth/login", views.login),
    path("auth/admin/login", views.admin_login),
    path("auth/refresh", views.refresh),
    path("auth/logout", views.logout),
    path("auth/me", views.me),
]
