from django.urls import path

from . import views

urlpatterns = [
    path("grievances", views.MyGrievances.as_view()),
    path("grievances/<str:grievance_id>", views.MyGrievance.as_view()),
    path("admin/grievances", views.AdminGrievances.as_view()),
    path("admin/grievances/<str:grievance_id>", views.Respond.as_view()),
]
