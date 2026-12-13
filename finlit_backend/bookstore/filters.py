import django_filters
from django.db.models import Q

from .models import Book


class BookFilter(django_filters.FilterSet):
    search = django_filters.CharFilter(method="by_text", max_length=100)
    category = django_filters.CharFilter(method="by_category", max_length=60)

    class Meta:
        model = Book
        fields = []

    def by_text(self, queryset, name, value):
        return queryset.filter(Q(name__icontains=value) | Q(author__icontains=value) | Q(genre__icontains=value))

    def by_category(self, queryset, name, value):
        return queryset if value == "All" else queryset.filter(genre__iexact=value)
