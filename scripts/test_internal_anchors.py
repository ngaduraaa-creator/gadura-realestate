#!/usr/bin/env python3
"""Every link to a #section on this site must land on a section that exists.

Also rejects glossary links placed inside a word ("f<a>arm</a>ers"), which an
old bulk linker left on live pages. Read-only; exits 1 and lists each failure.

Skips fragments a page script handles itself: links that carry data-region or
data-filter. v2/ is governed separately and is not scanned.
"""
import re
import sys
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://gadurarealestate.com"
SKIP_TOP = {"v2", "_includes", "node_modules", ".git", ".claude", "idx-broker-customization"}
STRIP = re.compile(r"<!--.*?-->|<script\b.*?</script>|<style\b.*?</style>", re.S | re.I)
ANCHOR = re.compile(r"<a\b([^>]*)>", re.I)
HREF = re.compile(r"""\bhref\s*=\s*["']([^"']*)["']""", re.I)
TARGET_ID = re.compile(r"""\b(?:id|name)\s*=\s*["']([^"']+)["']""", re.I)
GLOSSARY_LINK = re.compile(r'(.)<a\b[^>]*class="glossary-link"[^>]*>([^<]*)</a>(\w*)', re.S)
PLURALS = {"", "s", "es"}


def pages():
    for path in sorted(ROOT.rglob("*.html")):
        if path.relative_to(ROOT).parts[0] not in SKIP_TOP:
            yield path


def target_file(source, href):
    """Return (file, fragment) for an internal #fragment link, else None."""
    if href.startswith(SITE):
        href = href[len(SITE):] or "/"
    parts = urlsplit(href)
    if parts.scheme or parts.netloc or not parts.fragment:
        return None
    if not parts.path:
        target = source
    else:
        base = ROOT if parts.path.startswith("/") else source.parent
        target = (base / unquote(parts.path).lstrip("/")).resolve()
        if target.is_dir():
            target = target / "index.html"
    return target, unquote(parts.fragment)


def split_word_links(text):
    for before, word, after in GLOSSARY_LINK.findall(text):
        if before.isalnum() or after not in PLURALS:
            yield f"{before if before.isalnum() else ''}[{word}]{after}"


def main():
    ids, failures = {}, []
    for page in pages():
        text = STRIP.sub("", page.read_text(encoding="utf-8", errors="replace"))
        name = page.relative_to(ROOT)
        failures += [f"{name}: link inside a word: {w}" for w in split_word_links(text)]
        for attrs in ANCHOR.findall(text):
            href = HREF.search(attrs)
            if not href or "data-region" in attrs or "data-filter" in attrs:
                continue
            found = target_file(page, href.group(1))
            if not found or found[1] == "top":
                continue
            target, fragment = found
            if not target.is_file():
                continue  # missing pages are the link checker's job
            if target not in ids:
                ids[target] = set(TARGET_ID.findall(target.read_text(encoding="utf-8", errors="replace")))
            if fragment not in ids[target]:
                failures.append(f"{name}: {href.group(1)} has no matching section")
    for line in failures:
        print("FAIL", line)
    print(f"{len(failures)} failure(s)")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
