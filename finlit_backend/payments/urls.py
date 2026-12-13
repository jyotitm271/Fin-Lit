from django.urls import path

from . import views

urlpatterns = [
    path("orders/<str:order_id>/payment", views.OrderPayment.as_view()),
    path("admin/payments", views.AdminPayments.as_view()),
    path("admin/payments/<str:reference>/verify", views.Verify.as_view()),
    path("admin/payments/<str:reference>/reject", views.Reject.as_view()),
]
