from django.urls import path

from . import views

urlpatterns = [
    path("admin/dashboard", views.Dashboard.as_view()),
    path("admin/customers", views.Customers.as_view()),
]
