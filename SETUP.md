# Setup Prompt

Paste into Claude Code from the vault root:

> You are building a persistent second brain. Interview me about my main projects, goals, workflows, and knowledge domains. Then create or update CLAUDE.md with custom rules, naming conventions, ingest/query/lint workflows, and cost controls. Create initial wiki structure, hot.md, and sample pages from any sources I provide in raw/. Follow Karpathy's pattern exactly while adapting to my needs.

## Initialization checklist
1. Open this folder as an Obsidian vault.
2. (Optional) Install kepano's Obsidian skills in Claude Code:
   `/plugin marketplace add kepano/obsidian-skills` then `/plugin install obsidian@obsidian-skills`
3. Drop sources into `raw/`.
4. Start Claude Code here and run the setup prompt above.
5. Periodically: `python brain.py` (lint).
