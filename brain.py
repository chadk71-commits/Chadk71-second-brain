#!/usr/bin/env python3
"""Lint the second-brain vault: frontmatter, naming, broken links, orphans, stale pages, unsourced quotes."""
import re, sys, datetime
from pathlib import Path

ROOT = Path(__file__).parent
WIKI = ROOT / "wiki"
STALE_DAYS = 180
NAME_RE = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*\.md$")
LINK_RE = re.compile(r"\[\[([^\]|#]+)(?:[|#][^\]]*)?\]\]")
FM_RE = re.compile(r"\A---\n(.*?)\n---\n", re.S)
REQUIRED = ("title", "type", "sources", "updated")

def main():
    pages = {p.stem: p for p in WIKI.glob("**/*.md")}
    inbound = {name: 0 for name in pages}
    issues = []
    today = datetime.date.today()
    for name, p in pages.items():
        rel = p.relative_to(ROOT)
        text = p.read_text(encoding="utf-8")
        if not NAME_RE.match(p.name):
            issues.append(f"{rel}: filename not lowercase-hyphenated")
        m = FM_RE.match(text)
        if not m:
            issues.append(f"{rel}: missing frontmatter")
        else:
            fm = m.group(1)
            for k in REQUIRED:
                if not re.search(rf"^{k}:", fm, re.M):
                    issues.append(f"{rel}: frontmatter missing '{k}'")
            u = re.search(r"^updated:\s*(\d{4}-\d{2}-\d{2})", fm, re.M)
            if u and (today - datetime.date.fromisoformat(u.group(1))).days > STALE_DAYS:
                issues.append(f"{rel}: stale (updated {u.group(1)})")
            for s in re.findall(r"raw/[^\s,\]\"']+", fm):
                if not (ROOT / s).exists():
                    issues.append(f"{rel}: source not found: {s}")
        for target in LINK_RE.findall(text):
            t = target.strip()
            if t in pages:
                if t != name:
                    inbound[t] += 1
            else:
                issues.append(f"{rel}: broken link [[{t}]]")
        lines = text.splitlines()
        for i, line in enumerate(lines):
            if line.startswith("> ") and not line.startswith("> [!"):
                block_end = i
                while block_end + 1 < len(lines) and lines[block_end + 1].startswith(">"):
                    block_end += 1
                if "raw/" not in " ".join(lines[i:block_end + 1]) and name not in ("wiki-page",):
                    issues.append(f"{rel}:{i+1}: quote without raw/ source path")
    for name, n in inbound.items():
        if n == 0 and name not in ("index",):
            issues.append(f"wiki/{name}.md: orphan (no inbound links)")
    print(f"{len(pages)} pages checked, {len(issues)} issue(s)")
    for i in sorted(set(issues)):
        print(" -", i)
    sys.exit(1 if issues else 0)

if __name__ == "__main__":
    main()
