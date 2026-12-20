# AGENTS.md – ha-mitsubishi-climate-card

Sister project of ha-house-alarm-card; same working agreement, card rules and release flow (see its AGENTS.md): feature branch, commit locally, never push without request, syntax ≤ ES2019, no build step.

- `dist/mitsubishi-climate-card.js` is the whole card. Tests: `node --test tests/*.mjs`. Demo: `docs/demo.html` (launch entry mitsubishi-climate-preview, port 8793), README images: `sh docs/render-previews.sh`.
- The look follows mitsubishi-climate-display (local folder klima-display, `ui/ui.yaml`): same colours, positions and texts, in units of `--u` (1/480 of the width). Change them together. Left out on purpose: the header (clock, Wi-Fi, compressor icon, outdoor temperature) and the setup.
- Every command takes the air conditioner's write lock (other clients are refused for a while): taps are staged for 1 s and the service calls fired in the same moment, because the integration merges calls within 500 ms. Never call a service on a timer.
- Setpoint 18–30 °C only: below and above is the unit's Home Leave mode.
- The corners (`heating`, `co2`) exist only in the card, not on the display. They only show and open more-info; they never call a service. The embedded font has no "₂": it is a `<sub>`.
- Colours are `--mc-*` variables in STYLE, one set for black and one for `background: theme` (with darker ones for light mode, from `hass.themes.darkMode`). Never put a fixed colour elsewhere, and transparent ones as `rgba()`: the wall displays drop the alpha of 8-digit hex.
- Sibling entities are found by device and `translation_key` in `hass.entities`, never by entity id.
- The DOM is built once and painted in place: replacing a pressed key would swallow the tap.
- Fonts: `tools/embed-fonts.py` writes the subsets; a new character in a text needs a new run.
- Never put entity IDs, addresses or module ids of the household into this repo.
- Test commands on a real unit only with the user's OK.
