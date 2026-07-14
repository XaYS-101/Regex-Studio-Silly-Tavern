[English](README.md) | [Русский](README_ru.md)

---

# Regex Studio

A SillyTavern extension that turns regex scripts into a comfortable, fullscreen workshop. It manages scripts across **all three scopes** — global, character card and preset — and adds what the native Regex UI lacks: a searchable **catalog of ready-made template packs**, a **constructor** that builds visual and cleanup regexes without any regex knowledge, and a **live tester** powered by ST's own engine.

**Your data stays ST's data.** Regex Studio edits the same scripts the built-in Regex extension uses, through ST's own APIs — everything you create here is visible and editable in the native UI, and vice versa. Exports are byte-compatible with native regex JSON. Remove the extension and every script stays exactly where it was.

**Heads up:** this is under active development. If something breaks, open the browser console, look for `[RS]` errors, and file an issue with the details.

---

## What it does

### Scripts manager
Three scope sections in one view:

- **Global** — always available.
- **Character** — scripts stored in the current character's card (visible in the card export). Shows an **Allow scripts** toggle (mirroring ST's per-character opt-in) and warns when scripts are stored but inactive. Requires a single open character; group chats are read-only.
- **Preset** — scripts stored in the active preset of the current API, with its own allow toggle. The header always shows which `api / preset` you are editing.

Per script: enable/disable, reorder with arrows (**order = execution order**), full field editor (find/replace/trim, placements, flags, macro substitution, min/max depth) with a validity indicator, duplicate, per-script export, delete with confirmation. Per scope: new script, import JSON (native Regex exports — single or bulk — import cleanly), export all. The live tester and a regex cheatsheet sit right under the editor.

### Catalog
**48 ready-made templates in 5 bundled packs**, searchable in both English and Russian:

- *Core cleanup* (17) — OOC comments, HTML, `<think>` blocks, blank lines, curly quotes, double spaces, asterisks, markdown headers/links, code fences, ellipses, emoji, zero-width characters, non-breaking spaces, repeated punctuation, trailing whitespace;
- *Formatting* (3) — cut a `{{char}}:` name prefix (with macro substitution), «guillemets» for dialogue, em dash from `--`;
- *RPG visuals* (10, display only) — HP / level / currency pills, dice-roll badges, damage in red / healing in green, framed inventory and quests, a ` ```status ` panel, a `[System]` terminal box;
- *Immersive visuals* (14, display only) — framed weather / location / time / scene lines, mood pills, 🎵 music lines, ` ```sms ` phone bubbles, ` ```letter ` note sheets, `%%thoughts%%`, `((whispers))`, `@@narrator asides@@`, `||spoilers||`, scene dividers, chapter headers;
- *Token saving* (4, `promptOnly`) — emoji, old ` ```status ` / ` ```sms ` / ` ```letter ` blocks and `<think>` reasoning stay visible in chat but never reach the prompt.

Each template adds into a scope of your choice in one click (with bulk "add checked"), or into **My templates** — your personal collection stored in the extension's settings, exportable and importable. There's also an **online catalog**: extra packs are fetched from this repository on demand — nothing is downloaded at boot, and pack bodies are never persisted.

### Constructor
Build a regex without writing one:

- **Visuals** — pick a trigger (a `Word:` line prefix, a fenced ` ```block `, or an inline wrapper like `||…||`), an emoji/label and a style (frame, pill, terminal box, letter, phone bubble, faded italic, spoiler, or custom CSS). The preview renders the actual themed box; generated scripts are `markdownOnly`, so chat text and the prompt are never modified.
- **Cleanup** — pick what to match (literal text, whole word — Cyrillic-safe, line prefix, between two markers, or raw regex) and what to do (remove, replace, keep the inner part), plus case/multiline/dotall flags, `promptOnly` and user-input options.

Both modes show the generated find/replace live with a before→after test run through ST's real engine, and save either as a script (any scope) or into My templates.

### Odds and ends
- English and Russian interface (Russian by default; Auto follows ST's language).
- All frames are styled with ST theme variables and match any theme.
- Export and import of the extension's own data (My templates, settings) as JSON.
- A **Clear all data** button that resets only the extension's own data — ST's scripts, characters and presets are never touched.

---

## Installation

In SillyTavern, go to **Extensions ➜ Install extension** and paste this repository URL:

```
https://github.com/XaYS-101/Regex-Studio-Silly-Tavern
```

No server plugin, no `config.yaml` edits — the extension runs entirely in the browser. Open it from **Extensions ➜ Regex Studio ➜ Open Regex Studio**.

Built and tested on SillyTavern 1.17.0.

## Notes

- Character-scope scripts require a single open character (that's where the card lives). Preset-scope scripts follow the currently selected preset of the active API.
- "Allow scripts" mirrors ST's own safety gate: scripts stored in a card or preset only run when that character/preset is explicitly allowed. By default Regex Studio allows them automatically when you save (can be turned off in settings).
- Visual templates never modify stored chat text — they restyle the rendered message only.

## License

MIT
