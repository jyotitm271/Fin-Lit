from django.urls import path

from . import views

urlpatterns = [path("admin/reports/<str:report_type>", views.Report.as_view())]
