"""One helper that every staff action calls: record_action(...).

Staff actions (moderating a report, hiding an alert, publishing a notice) must
write an audit row (AGENTS.md). Calling this inside the same database
transaction as the change means both are saved, or neither is.
"""

from apps.audit.models import AuditLog

# Never store these in the log, even if a caller passes them by mistake.
_SECRET_KEYS = {"password", "token", "secret", "mfa_secret"}


def record_action(*, actor, action, entity, changes=None):
    clean = {k: v for k, v in (changes or {}).items() if k not in _SECRET_KEYS}
    return AuditLog.objects.create(
        actor=actor if getattr(actor, "is_authenticated", False) else None,
        actor_role=getattr(actor, "role", "") or "",
        action=action,
        entity_type=entity._meta.label_lower,
        entity_id=str(entity.pk),
        changes=clean,
    )
