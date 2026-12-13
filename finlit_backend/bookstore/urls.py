from django.urls import path

from . import views

urlpatterns = [
    path("books", views.BookList.as_view()),
    path("books/categories", views.Categories.as_view()),
    path("books/<str:book_id>", views.BookDetail.as_view()),
]
