from django.urls import path

from . import views

urlpatterns = [
    path("knowledge/pillars", views.Pillars.as_view()),
    path("knowledge/topics", views.Topics.as_view()),
    path("knowledge/problems", views.Problems.as_view()),
    path("knowledge/books", views.Books.as_view()),
    path("knowledge/books/<str:knowledge_id>", views.BookById.as_view()),
    path("knowledge/match-problem", views.MatchProblem.as_view()),
    path("knowledge/problems/<str:problem_id>/books", views.ProblemBooks.as_view()),
    path("knowledge/recommendations", views.Recommendations.as_view()),
]
