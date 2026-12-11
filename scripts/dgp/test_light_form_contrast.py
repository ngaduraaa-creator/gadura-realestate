#!/usr/bin/env python3
"""Guard: form fields inside light cards must not inherit the dark-box white text.

css/style.css styles .form-group fields for the dark .val-form-box (white text on a
dark background). Pages that place .form-group fields inside a light card rendered the
typed text white-on-white. This test fails when:
  1. a page puts .form-group fields inside a light container that has no readable-field
     override in css/style.css, or
  2. the override for a known light container is missing or sets a light text colour, or
  3. a light-container rule sets border-color on a field without :not(:focus); with the same
     specificity as the base `.form-group input:focus` rule and later in the file, it would
     hide the focus border (outline is none) for keyboard users.
Static check only; the rendered contrast was measured separately with headless Chrome.
"""
import pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
CSS = (ROOT / "css" / "style.css").read_text(encoding="utf-8")
LIGHT_CONTAINERS = {".lead-card": r'class="[^"]*\blead-card\b', ".ref-form": r'class="[^"]*\bref-form\b', "#valuation-form-es": r'id="valuation-form-es"', "#mortgage-calc": r'id="mortgage-calc"'}
DARK_TEXT = re.compile(r"color:\s*#(1a2744|4a5568)\b", re.I)

def rule_for(sel: str) -> str:
    m = re.search(re.escape(sel) + r" \.form-group input[^{]*\{([^}]*)\}", CSS)
    return m.group(1) if m else ""

def main() -> int:
    errors = []
    for sel in LIGHT_CONTAINERS:
        body = rule_for(sel)
        if not body or not DARK_TEXT.search(body) or "#fff" not in body.replace("#ffffff", "#fff") and "background" not in body:
            errors.append(f"css/style.css: readable-field override missing or light for {sel}")
    for sel in LIGHT_CONTAINERS:
        for m in re.finditer(r"([^{}]*)\{([^}]*)\}", CSS):
            selectors, body = m.group(1), m.group(2)
            if "border-color" not in body:
                continue
            for part in selectors.split(","):
                part = part.strip()
                if part.startswith(sel + " .form-group") and re.search(r"\b(input|select|textarea)\b", part) \
                        and ":not(:focus)" not in part and ":focus" not in part:
                    errors.append(f"css/style.css: '{part}' sets border-color without :not(:focus) (hides the focus border)")
    uses = 0
    for page in ROOT.rglob("*.html"):
        rel = page.relative_to(ROOT).as_posix()
        if rel.startswith(("homes/", "node_modules/", ".git/")):
            continue
        html = page.read_text(encoding="utf-8", errors="ignore")
        if 'class="form-group' not in html or "css/style.css" not in html:
            continue
        for sel, pat in LIGHT_CONTAINERS.items():
            if re.search(pat, html):
                uses += 1
    if uses == 0:
        errors.append("no page uses a known light form container; update LIGHT_CONTAINERS")
    for e in errors:
        print("FAIL", e)
    print(f"light-container form pages checked: {uses}; failures: {len(errors)}")
    return 1 if errors else 0

if __name__ == "__main__":
    sys.exit(main())
