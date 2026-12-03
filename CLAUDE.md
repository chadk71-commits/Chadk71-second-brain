# Second Brain — Vault Rules

Persistent knowledge base following Karpathy's LLM-wiki pattern: humans curate **sources**, the LLM maintains the **wiki**.

## Layout
- `raw/` — read-only source material (articles, transcripts, PDFs, notes). **Never edit, rename, or delete.** Enforced in `.claude/settings.json`.
- `wiki/` — LLM-maintained linked Markdown. One topic per file.
- `hot.md` — current context: active projects, open questions, recent changes. Read this first every session; update it last.
- `wiki/index.md` — catalog of all wiki pages (one line each). `wiki/log.md` — append-only changelog.
- `projects/<name>/CLAUDE.md` — project-specific rules that point back to this vault.
- `templates/` — page templates. `brain.py` — linter.

## Naming
- Wiki files: lowercase-hyphenated, descriptive (`retrieval-augmented-generation.md`, not `rag-notes2.md`).
- Link with Obsidian wikilinks: `[[page-name]]`. Every page must be linked from at least one other page (no orphans).
- Frontmatter on every wiki page:
  ```yaml
  ---
  title: Human Readable Title
  type: concept | entity | project | source-summary | decision
  sources: [raw/path/file.md]
  updated: YYYY-MM-DD
  ---
  ```

## Operations

### Ingest (source -> wiki)
1. Read the new file in `raw/`. Summarize key points to the user and confirm emphasis if ambiguous.
2. Create `wiki/<source-slug>.md` (type `source-summary`).
3. Update or create concept/entity pages touched by the source; add backlinks both ways.
4. Flag contradictions with existing pages explicitly (`> [!warning] Contradiction`), never silently overwrite.
5. Update `wiki/index.md`, append to `wiki/log.md`, refresh `hot.md`.

### Query (answer + update)
1. Read `hot.md` and `wiki/index.md`, then only the relevant pages. Do not read all of `raw/`.
2. Answer with `[[wikilinks]]` citations. If the answer is a valuable synthesis, file it back as a new wiki page.
3. Log it in `wiki/log.md`.

### Lint (health check)
Run `python brain.py`, then review: contradictions, orphan pages, stale claims (`updated` > 180 days), missing sources, concepts mentioned but lacking a page. Fix or list findings; log the pass.

## Quoting & provenance
- Every direct quote is a blockquote followed by a source path: `> "text" — raw/path/file.md`.
- Every factual claim traces to a `sources:` entry. Unsourced claims are marked `(unverified)`.
- Never invent quotes or sources.

## Cost controls
- Read `hot.md` + `index.md` before anything else; open the minimum pages needed.
- Prefer targeted Grep over reading whole directories. Don't re-read unchanged files.
- Batch ingests; one summary per source, not per question.
- Keep pages under ~500 lines; split by topic instead.
- Use a cheaper model for lint/formatting passes, a stronger one for synthesis.

## Setup
If this vault is new, follow `SETUP.md` (interview the user, then customize this file and seed `hot.md`).
