from django.urls import path

from . import views

urlpatterns = [
    path("orders", views.Orders.as_view()),
    path("orders/<str:order_id>", views.OrderDetail.as_view()),
    path("orders/<str:order_id>/cancel", views.Cancel.as_view()),
    path("orders/<str:order_id>/receipt", views.Receipt.as_view()),
    path("admin/orders", views.AdminOrders.as_view()),
    path("admin/orders/<str:order_id>", views.AdminOrderDetail.as_view()),
    path("admin/orders/<str:order_id>/status", views.AdminOrderStatus.as_view()),
]
