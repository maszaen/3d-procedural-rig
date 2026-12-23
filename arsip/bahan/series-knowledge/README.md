# Rigmo Max — Persistent Series Knowledge Store (`series-knowledge/`)

This directory stores persistent multi-episode Series Canon JSON files validated by [seriesCanon.ts](../src/studio/filmmaking/seriesCanon.ts).

## Epistemic Status Rules
Every canonical record carries a mandatory `status` field:
1. `established_canon` — Already aired or locked on screen. Later episodes MUST NOT contradict without an authorized retcon.
2. `planned_event` — Approved in the Season/Episode Plan; editable until locked into production.
3. `unresolved_question` — Deliberately open dramatic question tracked for future payoff.
4. `speculative_idea` — Brainstorming/writers'-room candidate; NEVER cited as established canon.
5. `retconned` — Superseded history preserved in `retconLog` with authorization and rationale.

## Active Canon Files
- `blackwater-chronicles.canon.json` — Seeded 3-season Neo-Western mystery series (*THE IRON LEDGER*) mapped directly to Frontier Town 1899 districts and Rigmo Max cast IDs.
