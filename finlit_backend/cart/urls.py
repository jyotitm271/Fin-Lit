from django.urls import path

from . import views

urlpatterns = [
    path("cart", views.Cart.as_view()),
    path("cart/items", views.Items.as_view()),
    path("cart/items/<str:book_id>", views.Item.as_view()),
    path("cart/buy-now", views.BuyNow.as_view()),
    path("cart/validate", views.Validate.as_view()),
]
