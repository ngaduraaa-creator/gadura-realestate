#!/usr/bin/env python3
"""Phone-number consistency gate.

WHY THIS EXISTS
---------------
A phone link has two numbers: the one it SHOWS (visible text, aria-label,
title) and the one it DIALS (the href). On a phone the tap is the whole
interaction, so if the two differ the visitor reaches a line they did not
choose. This gate requires them to agree, and it rejects numbers known to be
typos. check_schema_policy.py validates schema shape and
test_compliance_gates.py checks claim language; neither compares what a phone
link says against what it does.

THE TWO CHECKS
--------------
TRANSPOSED (hard failure, never baselineable)
    Any occurrence of a known-wrong number, in any tracked text file --
    HTML, generator, sitemap, llms.txt, JSON. These are not judgement calls:
    (718) 750-0010 is not a number this business has ever owned. There is no
    baseline escape hatch, because the only correct count is zero, and because
    a stale branch reintroducing it is exactly how it would come back.

MISMATCH (baselined; baseline now EMPTY)
    A tel:, sms: or WhatsApp anchor whose visible text, aria-label or title
    contains a phone number different from the one the link dials. Every
    number in the label is checked, not just the first.

    The gate does not pick a winner between two business lines; it only
    requires each link to state the number it dials. When a routing change is
    made, apply it to the href and the label together.
    It records any known count per file in BASELINE and fails on:
      - a mismatch in a file not in BASELINE      (a NEW regression)
      - MORE mismatches in a baselined file       (an existing file getting worse)
    It passes, while printing the outstanding debt, when findings are exactly
    what BASELINE records.

Shrink BASELINE toward {} as files are corrected. Do not add entries to
silence a new problem -- that is what the transposition check exists to
prevent, and adding a baseline for a real regression defeats the gate.

WHY THE BASELINE WILL NOT SILENTLY ROT
--------------------------------------
Entries that stop firing are reported as CLEARED so the baseline gets trimmed
rather than quietly outliving the problem it described.

WHY THE GATE CHECKS ITSELF
--------------------------
A pattern that silently stops matching reports a clean site. Before scanning,
the gate runs its detector over CANARIES -- one known-bad snippet per link
type and label surface, plus markup shapes that blinded earlier versions
(whatsapp:// links, a '>' inside an attribute value before href, an unquoted
href) -- and fails if any of them is not caught.

Run:  python3 scripts/dgp/test_phone_consistency.py      (exit 0 pass / 1 fail)
      python3 scripts/dgp/test_phone_consistency.py --emit-baseline
      python3 scripts/dgp/test_phone_consistency.py --list   (full finding list)

Reads the working tree and writes nothing.
"""
from __future__ import annotations

import html
import pathlib
import re
import sys
from collections import Counter, defaultdict

ROOT = pathlib.Path(__file__).resolve().parents[2]

# Directories that are not part of the published site or are machine-generated.
SKIP_DIRS = {".git", "node_modules", "audit_exports", ".claude", "ai-monitoring"}

# Text surfaces the transposition check sweeps. HTML alone is not enough: the
# number reached production through hand-edited pages, and a generator holding
# it would re-emit it on the next build.
TEXT_SUFFIXES = {".html", ".htm", ".js", ".py", ".json", ".txt", ".xml", ".md"}

# Numbers this business has never owned, as bare digits (no country code).
# Keep the reason attached -- a bare number list rots into folklore.
KNOWN_WRONG: dict[str, str] = {
    "7187500010": "digit transposition of the office line (718) 850-0010",
}

# Generators must read data/business-contact.json, not carry their own copy of
# the number. A literal here is how 16 copies accumulated across two languages
# and how a corrected number could be reverted by the next build.
# Every script under scripts/ except the gates themselves (scripts/dgp/), which
# legitimately name the numbers they hunt for. Discovered, not listed: the first
# version of this check kept an allowlist of two files and reported "ok" while a
# third generator, build_specialty_feeds.py, still hardcoded the number.
def generators() -> list[str]:
    out = []
    for p in sorted((ROOT / "scripts").rglob("*")):
        if p.suffix not in {".py", ".js"} or not p.is_file():
            continue
        rel = p.relative_to(ROOT)
        if rel.parts[:2] == ("scripts", "dgp"):
            continue
        out.append(str(rel))
    return out
PHONE_LITERAL = re.compile(
    r"\(\d{3}\)\s*\d{3}-\d{4}"   # (917) 705-0132
    r"|\+1\d{10}"                  # +19177050132
)

# Phone-like links: tel:, sms:/smsto:, and WhatsApp (wa.me, api.whatsapp.com,
# whatsapp://). The opening tag is captured whole so aria-label and title can be
# checked as well as the visible text -- a screen reader announces the
# aria-label, not the text. Attribute values are consumed as quoted strings, so
# a '>' inside one (onclick="if(a>b)...") cannot end the tag early and hide the
# link; which anchors are phone links is decided from the href afterwards.
ANCHOR = re.compile(r'<a\b((?:[^>"\']|"[^"]*"|\'[^\']*\')*)>(.*?)</a>', re.I | re.S)
HREF = re.compile(
    r'(?<![\w:-])href\s*=\s*(?:"([^"]*)"|\'([^\']*)\'|([^\s"\'>]+))', re.I)
PHONE_SCHEME = re.compile(
    r'\s*(?:tel:|sms:|smsto:|whatsapp:|https?://(?:wa\.me|api\.whatsapp\.com)/)', re.I)
LABEL_ATTR = re.compile(r'\b(aria-label|title)\s*=\s*(["\'])(.*?)\2', re.I | re.S)
TAG = re.compile(r"<[^>]+>")
PHONE_IN_TEXT = re.compile(
    r"(?<!\d)(?:\+?1[\s.\-]?)?\(?(\d{3})\)?[\s.\-]?(\d{3})[\s.\-]?(\d{4})(?!\d)"
)

# Known mismatch counts per file. Keep it empty.
BASELINE: dict[str, int] = {}

# One known-bad snippet per link type and label surface. If the detector stops
# catching any of these, the gate is blind and must not report a clean site.
CANARIES: list[tuple[str, str]] = [
    ('<a href="tel:+19177050132">Call (718) 850-0010</a>', "tel text"),
    ('<a class="x" href="tel:7188500010"><span>Office</span> 917-705-0132</a>', "tel nested text"),
    ('<a href="tel:+19177050132">Cell (917) 705-0132 | Office (718) 850-0010</a>', "tel second number"),
    ('<a href="tel:+19177050132" aria-label="Call (718) 850-0010">Call</a>', "tel aria-label"),
    ('<a href="sms:+19177050132">Text (718) 850-0010</a>', "sms text"),
    ('<a href="https://wa.me/19177050132?text=hi">WhatsApp (718) 850-0010</a>', "whatsapp text"),
    ('<a href="tel:+19177050132" title="Call (718) 850-0010">Call</a>', "tel title"),
    ('<a href="whatsapp://send?phone=19177050132">WhatsApp (718) 850-0010</a>', "whatsapp app scheme"),
    ('<a onclick="if(a>b){x()}" href="tel:+19177050132">Call (718) 850-0010</a>',
     "'>' inside an earlier attribute"),
    ("<a href=tel:+19177050132>Call (718) 850-0010</a>", "unquoted href"),
]


def digits(raw: str) -> str:
    """Bare 10-digit form, dropping a leading US country code."""
    d = re.sub(r"\D", "", raw)
    if len(d) == 11 and d.startswith("1"):
        return d[1:]
    return d


def pretty(d: str) -> str:
    return f"({d[0:3]}) {d[3:6]}-{d[6:10]}" if len(d) == 10 else d or "(empty)"


def walk() -> list[pathlib.Path]:
    out = []
    for p in ROOT.rglob("*"):
        if not p.is_file() or p.suffix.lower() not in TEXT_SUFFIXES:
            continue
        if any(part in SKIP_DIRS for part in p.relative_to(ROOT).parts):
            continue
        out.append(p)
    return out


def dial_target(href: str) -> tuple[str, str]:
    """(scheme, bare dialled number) for a phone-like href."""
    h = html.unescape(href).strip()
    low = h.lower()
    if low.startswith("tel:"):
        return "tel", digits(re.split(r"[?;]", h[4:])[0])
    if low.startswith(("sms:", "smsto:")):
        return "sms", digits(re.split(r"[?&;]", h.split(":", 1)[1])[0])
    m = re.search(r"wa\.me/\+?(\d+)|[?&]phone=\+?(\d+)", h)
    return "whatsapp", (digits(m.group(1) or m.group(2)) if m else "")


Finding = tuple[str, str, str, str]  # (scheme, surface, displayed, dialed)


def phone_href(attrs: str) -> str | None:
    """The href of a phone-like link, or None for any other anchor."""
    m = HREF.search(attrs)
    if not m:
        return None
    href = next(g for g in m.groups() if g is not None)
    return href if PHONE_SCHEME.match(href) else None


def inspect_anchor(href: str, attrs: str, inner: str) -> tuple[str, str, list[Finding]]:
    """Every number the link SAYS (text, aria-label, title) vs the one it DOES."""
    scheme, dialed = dial_target(href)
    if not dialed:
        # wa.me/?text= share links name no number; nothing can contradict.
        return scheme, dialed, []
    surfaces = [("text", TAG.sub(" ", inner))]
    surfaces += [(name.lower(), value) for name, _, value in LABEL_ATTR.findall(attrs)]
    found: list[Finding] = []
    for surface, label in surfaces:
        # A "Call Now" button with no number in the label cannot contradict
        # itself; only labels that state a number are compared.
        for shown in PHONE_IN_TEXT.finditer(html.unescape(label)):
            displayed = digits("".join(shown.groups()))
            if displayed != dialed:
                found.append((scheme, surface, displayed, dialed))
    return scheme, dialed, found


def check_canaries() -> list[str]:
    """Labels of canaries the detector failed to flag (empty means it can see)."""
    blind = []
    for snippet, label in CANARIES:
        hits = [f for attrs, inner in ANCHOR.findall(snippet)
                if (href := phone_href(attrs)) is not None
                for f in inspect_anchor(href, attrs, inner)[2]]
        if not hits:
            blind.append(label)
    return blind


def scan() -> tuple[dict[str, list[str]], dict[str, list[Finding]], Counter, Counter]:
    """Return (transposed, mismatches, tel_href_distribution, scheme_counts)."""
    transposed: dict[str, list[str]] = defaultdict(list)
    mismatches: dict[str, list[Finding]] = defaultdict(list)
    href_dist: Counter = Counter()
    scheme_counts: Counter = Counter()

    for path in walk():
        rel = str(path.relative_to(ROOT))
        try:
            text = path.read_text(encoding="utf-8", errors="replace")
        except OSError:
            continue

        # This file is the registry of wrong numbers; it names them on purpose.
        if rel != str(pathlib.Path(__file__).relative_to(ROOT)):
            bare = re.sub(r"\D", "", text)
            for wrong in KNOWN_WRONG:
                if wrong in bare:
                    transposed[rel].append(wrong)

        if path.suffix.lower() not in {".html", ".htm"}:
            continue

        for attrs, inner in ANCHOR.findall(text):
            href = phone_href(attrs)
            if href is None:
                continue
            scheme, dialed, found = inspect_anchor(href, attrs, inner)
            scheme_counts[scheme] += 1
            if scheme == "tel":
                href_dist[dialed] += 1
            mismatches[rel].extend(found)

    mismatches = {rel: found for rel, found in mismatches.items() if found}
    return dict(transposed), mismatches, href_dist, scheme_counts


def main() -> int:
    emit = "--emit-baseline" in sys.argv
    verbose = "--list" in sys.argv

    blind = check_canaries()
    if blind:
        print("FAIL: detector missed known-bad canaries: " + ", ".join(blind))
        print("  The gate cannot see this kind of mismatch; a clean result would be false.")
        return 1

    transposed, mismatches, href_dist, scheme_counts = scan()

    if emit:
        print("BASELINE: dict[str, int] = {")
        for rel in sorted(mismatches):
            print(f'    {rel!r}: {len(mismatches[rel])},')
        print("}")
        return 0

    print("=== phone consistency gate ===")
    print(f"ok  detector catches all {len(CANARIES)} known-bad canaries")
    print(f"tel: anchors scanned : {sum(href_dist.values())}"
          f"   (sms: {scheme_counts['sms']}, WhatsApp: {scheme_counts['whatsapp']})")
    print("dialed number distribution (tel:):")
    for num, count in href_dist.most_common(6):
        print(f"    {pretty(num):<18} {count}")

    failures: list[str] = []

    # --- check 1: known-wrong numbers, no baseline escape ------------------
    if transposed:
        total = sum(len(v) for v in transposed.values())
        print(f"\nFAIL: known-wrong number present in {len(transposed)} file(s)")
        for rel in sorted(transposed):
            for wrong in sorted(set(transposed[rel])):
                print(f"    {pretty(wrong)}  {rel}")
                print(f"        why wrong: {KNOWN_WRONG[wrong]}")
        failures.append(f"{total} known-wrong number occurrence(s)")
    else:
        print(f"\nok  no known-wrong numbers ({len(KNOWN_WRONG)} pattern(s) checked)")

    # --- check 2: generators must not hardcode a number ---------------------
    hardcoded: list[tuple[str, str]] = []
    gens = generators()
    for rel in gens:
        f = ROOT / rel
        for lineno, line in enumerate(f.read_text(encoding="utf-8",
                                                  errors="replace").splitlines(), 1):
            for hit in PHONE_LITERAL.findall(line):
                hardcoded.append((f"{rel}:{lineno}", hit))

    if hardcoded:
        print(f"\nFAIL: {len(hardcoded)} hardcoded phone literal(s) in generator(s)")
        for where, hit in hardcoded[:15]:
            print(f"    {hit}  {where}")
        print("    Generators must read data/business-contact.json instead.")
        failures.append(f"{len(hardcoded)} hardcoded generator literal(s)")
    else:
        print(f"ok  no phone literals in {len(gens)} script(s) under scripts/ "
              f"(they read data/business-contact.json)")

    # --- check 3: display/dial mismatches, baselined ------------------------
    new_files: list[str] = []
    worsened: list[tuple[str, int, int]] = []
    outstanding = 0

    for rel in sorted(mismatches):
        found = len(mismatches[rel])
        allowed = BASELINE.get(rel)
        if allowed is None:
            new_files.append(rel)
        elif found > allowed:
            worsened.append((rel, allowed, found))
        else:
            outstanding += found

    cleared = [rel for rel in BASELINE if rel not in mismatches]

    if new_files:
        shown_files = new_files if verbose else new_files[:20]
        print(f"\nFAIL: display/dial mismatch in {len(new_files)} un-baselined file(s), "
              f"{sum(len(mismatches[r]) for r in new_files)} finding(s)")
        for rel in shown_files:
            for scheme, surface, displayed, dialed in mismatches[rel][: None if verbose else 3]:
                print(f"    {scheme} {surface} shows {pretty(displayed)}  "
                      f"dials {pretty(dialed)}  {rel}")
        if len(new_files) > len(shown_files):
            print(f"    ... and {len(new_files) - 20} more (--list for all)")
        print("    Make the label state the number the link dials. Do not change the")
        print("    dialled number to fix a label -- which line a page uses is a separate decision.")
        failures.append(f"{len(new_files)} file(s) with new mismatches")

    if worsened:
        print(f"\nFAIL: {len(worsened)} baselined file(s) got worse")
        for rel, allowed, found in worsened:
            print(f"    {rel}: baseline {allowed} -> {found}")
        failures.append(f"{len(worsened)} file(s) regressed past baseline")

    if outstanding:
        direction: Counter = Counter()
        for rel in mismatches:
            if rel in BASELINE:
                for _scheme, _surface, displayed, dialed in mismatches[rel]:
                    direction[(displayed, dialed)] += 1
        print(f"\nOUTSTANDING (baselined — AWAITING BROKER DECISION ON PUBLIC LINE):")
        print(f"    {outstanding} mismatch(es) across "
              f"{len([r for r in mismatches if r in BASELINE])} file(s)")
        for (displayed, dialed), count in direction.most_common():
            print(f"    shows {pretty(displayed)} -> dials {pretty(dialed)}   x{count}")
        if verbose:
            for rel in sorted(r for r in mismatches if r in BASELINE):
                print(f"      {len(mismatches[rel]):>3}  {rel}")

    if cleared:
        print(f"\nCLEARED — remove these from BASELINE ({len(cleared)}):")
        for rel in sorted(cleared)[:20]:
            print(f"    {rel}")

    if failures:
        print("\nFAILED: " + "; ".join(failures))
        print("  Do NOT add these to BASELINE to make the gate pass.")
        return 1

    print(f"\nPASS — no new phone inconsistencies. "
          f"{outstanding} baselined mismatch(es) still outstanding.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
