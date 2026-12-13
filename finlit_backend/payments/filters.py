import django_filters
from django.db.models import Q

from .models import Payment


class AdminPaymentFilter(django_filters.FilterSet):
    search = django_filters.CharFilter(method="by_text", max_length=100)
    status = django_filters.CharFilter(field_name="status", max_length=30)

    class Meta:
        model = Payment
        fields = []

    def by_text(self, queryset, name, value):
        return queryset.filter(Q(reference__icontains=value) | Q(order__order_id__icontains=value)
                               | Q(order__customer_name__icontains=value) | Q(order__customer_email__icontains=value)
                               | Q(transaction_id__icontains=value))
