# 16 — AI assistant ("Ask RankUp")

## What it does
A chat window on every page (the **Ask RankUp** button). People ask in their own words, for example *"Where can I catch a taxi to Rosebank?"*, and get a short answer in simple English, with tappable links to the ranks and stations it mentions.

Suggested questions: *Where can I catch a taxi to Rosebank?* · *Which taxi ranks are near me?* · *How do taxi ranks work?*

## Two modes
| Mode | When | How it answers | Privacy |
|---|---|---|---|
| **No-AI ("basic")** *(current, 2026-11-03)* | No `ANTHROPIC_API_KEY` set | Pattern matching in `backend/apps/assistant/basic.py`: taxi to a destination, transport near me, where is a place, and common questions (fares, paying, timetables, hand signals, how ranks work, which taxi, danger). Anything else: a list of questions it can answer | Messages never leave RankUp; nothing stored |
| **AI** | `ANTHROPIC_API_KEY` set | Claude, with the tools below | Messages go to Anthropic |

Both modes use the **same read-only database lookups** and the same rules: reliability labels, "confirm with the driver", no fares/timetables/hand signals/emergency numbers, danger → emergency guidance first. `GET /assistant/status` returns `{mode: "basic"|"ai"}`; the chat shows the matching privacy note ("Your messages stay on RankUp" vs "sent to Anthropic's Claude"). The no-AI mode allows **30 questions/min** per IP (no cost); AI mode **10/min**.

Example (no-AI mode, real data): *"Where can I catch a taxi to Rosebank?"* → "Taxis to Rosebank leave from: Bree Street Taxi Rank (Bree Street, Johannesburg CBD): reported to us, not confirmed yet; MTN Taxi Rank (Johannesburg CBD): reported to us, not confirmed yet … Always confirm the destination with the driver or a rank marshal before you get in." with links to both ranks. "Rosebank Mall" also finds Rosebank routes (it retries with single words).

## How answers stay honest (AI mode)
The assistant is Claude (Anthropic), but it does **not** answer transport questions from its own general knowledge. It can only look things up in RankUp's database through three read-only tools:

| Tool | Looks up |
|---|---|
| `find_taxi_routes(destination)` | Ranks with taxis to a destination (`taxi_routes`), verified routes first |
| `search_places(query)` | Ranks and stations by name or area |
| `nearby_transport(category)` | Transport within 5 km of the starting point the user chose (only if they chose one) |

Every result carries its **reliability label** ("Verified by RankUp", "Reported by the community – not confirmed", …) and source. The system prompt (`backend/apps/assistant/service.py`) requires the assistant to:
- ground every transport fact in a tool result, and say "RankUp doesn't have that yet" otherwise;
- say plainly when information isn't confirmed;
- remind people to confirm the destination with the driver or a rank marshal;
- give **no** fares, timetables, hand-signal meanings or emergency numbers (none are verified yet);
- tell anyone in danger to contact the police or emergency services straight away.

**Rosebank today:** two routes reported by the project owner (decision **D20**): **Bree Street Taxi Rank → Rosebank** and **MTN Taxi Rank → Rosebank** (MTN is a different rank from Noord; corrected 2026-11-29), stored in `taxi_routes` with the label *"Reported by the community – not confirmed"* (`backend/apps/taxi_routes/data/routes.json`, loaded with `python manage.py import_routes`). Once someone checks them at the rank, staff mark them verified and the assistant says so.

## Privacy
- Messages are sent to **Anthropic's Claude API** to produce the answer (decision D20). The chat says so, and asks people not to share personal details.
- **Nothing is stored by RankUp.** The conversation lives in the page's memory and is sent with each question (last 12 messages); message text is never logged.
- The user's starting point, if they chose one, is used **only inside our own tools**: the model receives distances, never coordinates.

## Technical
| Item | Value |
|---|---|
| Endpoint | `POST /assistant/chat` `{messages: [{role, content}], origin?: {lat, lng}}` → `{reply, places: [{id, name}]}` |
| Limits | ≤ 12 messages, ≤ 1000 characters each, must start and end with the user; unknown fields rejected; **10 requests/min** per IP |
| Model | `claude-opus-5-5` (setting `ASSISTANT_MODEL`), effort `low`, strict tool schemas, server-side refusal fallback (`fallbacks: "default"`), prompt caching on the fixed system prompt + tools |
| Loop | At most 4 tool rounds per question |
| Switch | AI mode only when `ANTHROPIC_API_KEY` is set (`.env` locally, Render dashboard in production); otherwise the no-AI mode answers |
| SDK | `anthropic==1.17.0` (2.x was released < 2 weeks ago; adopt later, D17) |
| Code | Backend `apps/assistant/` (`service.py`, `tools.py`, `views.py`), `apps/taxi_routes/` (first slice of feature 04). Frontend `src/features/assistant/AssistantChat.tsx` |

Replies are shown as **plain text** (never HTML), so a reply can't inject markup.

## Costs
Each question is 1–3 model calls. At effort `low` with caching, a typical question costs a fraction of a US cent on Claude Opus 5.5; the rate limit caps abuse. Watch usage in the Anthropic Console; `ASSISTANT_MODEL` can be changed without code changes.

## Tests
- Backend (`apps/assistant/tests/test_assistant.py`, Claude mocked): Rosebank answered from the database with the "not confirmed" label and source passed to the model; unknown destination → no routes, not a guess; the model never receives coordinates; nearby without a starting point asks for one; bad input rejected without calling Claude (empty, assistant-first, too long, too many, `system` role, unknown fields, outside SA); switched off → 503; API failure → 503; refusal → polite reply; tool-round cap; rate limit; `import_routes` never undoes staff verification.
- Frontend: chat opens with the warning, a suggested question returns a reply with links to the ranks, the request body holds only the conversation; "not switched on" message shown.
- No-AI mode (`apps/assistant/tests/test_basic_mode.py`): four phrasings of the Rosebank question; verified routes not called unconfirmed; unknown destination is honest; near me without/with a starting point (closest first, right kind only); where-is and bare place names; fares, cash, timetables, ranks, hand signals, greetings, thanks, nonsense; danger answered first even inside a route question; status endpoint; 30/min limit; without a key Claude is never called.
- Checked by hand (2026-11-03) in the browser, no-AI mode, real data.
- AI mode not yet tested against the live Claude API (no API key).

## Status
✅ No-AI mode live · ✅ AI mode built and tested with a simulated Claude (switches on with `ANTHROPIC_API_KEY`).
