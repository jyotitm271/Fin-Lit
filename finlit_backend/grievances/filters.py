import django_filters
from django.db.models import Q

from .models import Grievance


class AdminGrievanceFilter(django_filters.FilterSet):
    search = django_filters.CharFilter(method="by_text", max_length=100)
    status = django_filters.CharFilter(field_name="status", max_length=30)

    class Meta:
        model = Grievance
        fields = []

    def by_text(self, queryset, name, value):
        return queryset.filter(Q(grievance_id__icontains=value) | Q(subject__icontains=value)
                               | Q(message__icontains=value) | Q(user__name__icontains=value)
                               | Q(user__email__icontains=value))
