from django.db import models


class CatalogueRecord(models.Model):
    """The table created by data/financial_knowledge_catalogue.sql (original names kept).

    managed = False: Django never creates, alters or drops it.
    """

    knowladge_catalogue_id = models.BigIntegerField(primary_key=True)
    knowladge_catalogue = models.JSONField()
    knowladge_details = models.JSONField()
    timestamp = models.DateTimeField()
    remarks = models.TextField(null=True, blank=True)
    reserved = models.JSONField(null=True, blank=True)

    class Meta:
        managed = False
        db_table = "financial_knowledge_catalogue"
