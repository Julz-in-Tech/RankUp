# Rules for AI Agents (Codex, Claude, others)

This project is built by more than one AI agent. Follow these rules so that the work stays consistent.

## Read first
1. `docs/architecture.md` — stack and folder layout
2. `docs/api-contracts.md` — **the only source of truth for endpoints and fields**
3. `docs/database.md` — tables and enums
4. `docs/decisions.md` — approved decisions (✅) are binding
5. `docs/features/<the feature you are working on>.md`

## Hard rules
- Backend code goes only in `backend/`, frontend code only in `frontend/`.
- Do not add an endpoint, field, table or dependency that is not in the docs. Update the docs **in the same change** and say so.
- Do not invent transport data: no real-sounding routes, hand-signal meanings, restrictions or coordinates. Use labelled dev fixtures (`is_dev_fixture = true`, "(TEST DATA)").
- Never hard-code transport data in the frontend.
- Enforce permissions in the backend. Never rely on the frontend for security.
- Input and output serializers are separate. Reject unknown fields.
- No raw SQL string building. No `dangerouslySetInnerHTML`. No secrets in code. No tokens in localStorage.
- Every staff action that changes data writes to the audit log (through `services.py`).
- Write tests with each feature. Report the **actual** test output. Never claim tests passed without running them.
- Update the feature's **Status** in `docs/features/` when you finish work on it.
- Explain complex code in beginner-friendly comments or in the feature doc.
