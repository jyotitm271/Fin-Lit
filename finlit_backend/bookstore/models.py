from django.db import models
from django.utils import timezone


class Book(models.Model):
    id = models.CharField(primary_key=True, max_length=20)  # BOOK001
    name = models.CharField(max_length=200, db_index=True)
    author = models.CharField(max_length=120)
    genre = models.CharField(max_length=60, db_index=True)  # category
    price = models.DecimalField(max_digits=10, decimal_places=2)
    stock = models.PositiveIntegerField(default=0)
    pages = models.PositiveIntegerField(null=True, blank=True)
    language = models.CharField(max_length=40, default="English")
    publication_year = models.PositiveSmallIntegerField(null=True, blank=True)
    description = models.TextField(null=True, blank=True)
    image = models.TextField(null=True, blank=True)  # URL or /media/... path
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = "books"
        constraints = [models.CheckConstraint(condition=models.Q(price__gte=0), name="chk_books_price")]
