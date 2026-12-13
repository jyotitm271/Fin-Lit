import django_filters
from django.db.models import Q

from .models import Order


class AdminOrderFilter(django_filters.FilterSet):
    search = django_filters.CharFilter(method="by_text", max_length=100)
    status = django_filters.CharFilter(field_name="order_status", max_length=30)
    paymentStatus = django_filters.CharFilter(field_name="payment__status", max_length=30)

    class Meta:
        model = Order
        fields = []

    def by_text(self, queryset, name, value):
        return queryset.filter(Q(order_id__icontains=value) | Q(customer_name__icontains=value)
                               | Q(customer_email__icontains=value) | Q(payment__reference__icontains=value))
