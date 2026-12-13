from rest_framework import serializers


class MatchSerializer(serializers.Serializer):  # documentation only; parsing is lenient as before
    text = serializers.CharField(max_length=1000)


class RecommendSerializer(serializers.Serializer):  # documentation only
    concepts = serializers.ListField(child=serializers.CharField())
    userLevel = serializers.CharField(required=False)
    limit = serializers.IntegerField(required=False)


def public_record(r):
    return {
        "id": r.knowladge_catalogue_id,
        "knowledgeId": r.knowladge_catalogue.get("knowledge_id"),
        "recordType": r.knowladge_catalogue.get("record_type"),
        "catalogue": r.knowladge_catalogue,
        "details": r.knowladge_details,
    }
