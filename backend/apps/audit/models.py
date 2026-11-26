"""The audit log: who changed what, and when (docs/database.md, "audit").

Rows are only ever added. Nothing in the app updates or deletes them.
"""

from django.conf import settings
from django.db import models

from apps.core.models import UUIDModel


class AuditLog(UUIDModel):
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    # Copied at the time of the action, so the log stays true if the role changes later.
    actor_role = models.CharField(max_length=20, blank=True)
    action = models.CharField(max_length=60)  # e.g. "report.transition", "alert.hide"
    entity_type = models.CharField(max_length=60)
    entity_id = models.CharField(max_length=64)
    changes = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "audit_log"
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["entity_type", "entity_id"], name="audit_entity_idx")]

    def __str__(self):
        return f"{self.created_at:%Y-%m-%d %H:%M} {self.action} {self.entity_type}:{self.entity_id}"
