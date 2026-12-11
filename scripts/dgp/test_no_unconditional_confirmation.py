#!/usr/bin/env python3
"""No-unconditional-confirmation gate.

WHY THIS EXISTS
---------------
A static landing page cannot know whether its visitor sent anything. The
form service redirects real submitters to it, but the same URL is also
reached from a bookmark, the back button, a shared link, browser history or
a crawler. /thank-you.html (the _next landing page of 29 forms) carried the
H1 "Thank you. Your request was submitted." and the title "Request
Submitted", so it told every visitor that a request had been submitted,
whether or not one had been.

A landing page may thank the visitor and may say what happens IF a form was
sent. It may not state, as fact, that a request was submitted, sent,
received or delivered.

TARGETS
-------
Every same-site page that a form names as its _next landing page (query and
fragment dropped), plus REQUIRED_TARGETS, which must exist (fail closed).

THE CHECKS (exit 1 if any fails; no baseline)
---------------------------------------------
C0 TARGET EXISTS
   A same-site _next that resolves to no file sends the visitor to a 404
   after they submit.
C1 HEADLINE SURFACES -- no hedge allowed
   <title>, meta description, og:/twitter: title and description, h1, h2,
   and JSON-LD text. A heading or snippet is read on its own, without the
   paragraph that qualifies it, so any CLAIM fails here.
C2 BODY SENTENCES -- conditional statements pass
   Visible text (scripts, styles, templates and comments removed; <noscript>
   kept because it shows with JavaScript off), split into sentences. A CLAIM
   fails unless a CONDITION marker ("if", "whether", "cannot", "does not",
   ...) comes BEFORE it in the same sentence: "If you sent one of our forms,
   your request was submitted" passes; "Your request was submitted, so if you
   have questions call us" fails.

NOT COVERED
-----------
Outcome copy that js/main.js inserts after the form service answers
success:true. That copy is conditional on a response the page actually
received. Fake success scripts are the lead-path gate's job.

Run:  python3 scripts/dgp/test_no_unconditional_confirmation.py          (exit 0 / 1)
      python3 scripts/dgp/test_no_unconditional_confirmation.py --list   (every target)
      python3 scripts/dgp/test_no_unconditional_confirmation.py --root DIR
Reads the working tree (or --root DIR) and writes nothing. Built-in fixtures
run first on every invocation; a detector that stops detecting fails the gate.
"""
from __future__ import annotations

import json
import pathlib
import re
import sys
from collections import defaultdict
from html.parser import HTMLParser
from urllib.parse import urlsplit

HERE = pathlib.Path(__file__).resolve().parent
DEFAULT_ROOT = HERE.parents[1]

SITE_HOSTS = {"gadurarealestate.com", "www.gadurarealestate.com"}
SKIP_DIRS = {".git", "node_modules", "audit_exports", ".claude", "ai-monitoring"}
REQUIRED_TARGETS = ("thank-you.html",)

# ---------------------------------------------------------------- patterns
_SUBJ = (r"(?:request|message|inquiry|enquiry|submission|form|information|"
         r"details|application)s?")
_VERB = r"(?:submitted|received|sent|delivered|recorded|confirmed)"
CLAIMS: list[tuple[str, re.Pattern[str]]] = [
    ("was-submitted", re.compile(
        rf"\b{_SUBJ}\s+(?:was|were|has|have|is|are|got)\s+(?:been\s+)?"
        rf"(?:successfully\s+|safely\s+|now\s+)?{_VERB}\b", re.I)),
    ("label", re.compile(
        rf"\b{_SUBJ}\s+(?:successfully\s+)?{_VERB}(?=\s*(?:$|[.!|:–—-]))", re.I)),
    ("we-received", re.compile(
        r"\bwe(?:['’]ve|\s+have|\s+just|\s+already)*\s+(?:received|got|gotten)\s+your\b", re.I)),
    ("successfully", re.compile(r"\bsuccessfully\s+(?:submitted|sent|received|delivered)\b", re.I)),
    ("thanks-for-submission", re.compile(
        r"\bthank(?:s| you)\s+for\s+(?:your\s+)?(?:submission|submitting|request|inquiry|enquiry|message)\b", re.I)),
    ("reached", re.compile(
        rf"\b{_SUBJ}\s+(?:has\s+|have\s+)?(?:reached|arrived at|landed in|went through|gone through)\b", re.I)),
    ("es-recibido", re.compile(
        r"\b(?:hemos|he)\s+recibido\b|"
        r"\b(?:solicitud|mensaje|formulario|informaci[oó]n)\s+(?:fue|ha\s+sido|se\s+ha)\s+(?:enviad|recibid)[oa]\b|"
        r"\benviad[oa]\s+con\s+[eé]xito\b", re.I)),
]
CONDITION = re.compile(
    r"\b(?:if|whether|unless|cannot|can\s+not|can['’]t|could\s+not|couldn['’]t|"
    r"does\s+not|doesn['’]t|did\s+not|didn['’]t|not\s+yet|si|no\s+podemos)\b", re.I)

BLOCK_TAGS = {"p", "div", "li", "ul", "ol", "h1", "h2", "h3", "h4", "h5", "h6", "br",
              "section", "article", "header", "footer", "main", "nav", "aside", "td",
              "th", "tr", "table", "form", "label", "button", "option", "dt", "dd",
              "blockquote", "figcaption", "summary", "details", "address", "hr"}
HIDDEN_TEXT_TAGS = {"style", "template", "title"}
HEAD_META = {"description", "og:title", "og:description", "twitter:title", "twitter:description"}


class Page(HTMLParser):
    """Collects headline surfaces, visible text blocks and _next values."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.title: list[str] = []
        self.meta: list[tuple[str, str]] = []
        self.headings: list[tuple[str, str]] = []
        self.jsonld: list[str] = []
        self.nexts: list[str] = []
        self._blocks: list[str] = [""]
        self._skip: list[str] = []
        self._in_title = False
        self._head: tuple[str, list[str]] | None = None
        self._ld: list[str] | None = None

    def handle_starttag(self, tag, attrs):
        a = {k.lower(): (v or "") for k, v in attrs}
        if tag == "script":
            if a.get("type", "").lower() == "application/ld+json":
                self._ld = []
            self._skip.append(tag)
            return
        if tag in HIDDEN_TEXT_TAGS:
            self._skip.append(tag)
            self._in_title = self._in_title or tag == "title"
            return
        if tag == "meta":
            key = (a.get("name") or a.get("property") or "").lower()
            if key in HEAD_META:
                self.meta.append((key, a.get("content", "")))
        if tag == "input" and a.get("name") == "_next":
            self.nexts.append(a.get("value", ""))
        if tag in ("h1", "h2"):
            self._head = (tag, [])
        if tag in BLOCK_TAGS:
            self._blocks.append("")

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag in self._skip[-1:]:
            self._skip.pop()

    def handle_endtag(self, tag):
        if self._skip and tag == self._skip[-1]:
            self._skip.pop()
            if tag == "title":
                self._in_title = False
            if tag == "script" and self._ld is not None:
                self.jsonld.append("".join(self._ld))
                self._ld = None
            return
        if self._head and tag == self._head[0]:
            self.headings.append((tag, " ".join("".join(self._head[1]).split())))
            self._head = None
        if tag in BLOCK_TAGS:
            self._blocks.append("")

    def handle_data(self, data):
        if self._skip:
            if self._in_title and self._skip[-1] == "title":
                self.title.append(data)
            elif self._ld is not None and self._skip[-1] == "script":
                self._ld.append(data)
            return
        self._blocks[-1] += data
        if self._head:
            self._head[1].append(data)

    def sentences(self) -> list[str]:
        out = []
        for block in self._blocks:
            text = " ".join(block.split())
            out.extend(s for s in re.split(r"(?<=[.!?])\s+", text) if s)
        return out


def parse(html: str) -> Page:
    p = Page()
    p.feed(html)
    p.close()
    return p


def _strings(node) -> list[str]:
    if isinstance(node, str):
        return [node]
    if isinstance(node, dict):
        return [s for v in node.values() for s in _strings(v)]
    if isinstance(node, list):
        return [s for v in node for s in _strings(v)]
    return []


def claims_in(text: str) -> list[tuple[str, re.Match[str]]]:
    return [(name, m) for name, rx in CLAIMS for m in rx.finditer(text)]


def headline_findings(page: Page) -> list[str]:
    surfaces = [("title", " ".join("".join(page.title).split()))]
    surfaces += [(f"meta {k}", v) for k, v in page.meta]
    surfaces += page.headings
    for raw in page.jsonld:
        try:
            surfaces += [("json-ld", s) for s in _strings(json.loads(raw))]
        except ValueError:
            surfaces.append(("json-ld (unparsed)", raw))
    return [f"C1 {where}: '{m.group(0)}' ({name}) in '{text[:90]}'"
            for where, text in surfaces for name, m in claims_in(text)]


def body_findings(page: Page) -> list[str]:
    out = []
    for sentence in page.sentences():
        for name, m in claims_in(sentence):
            cond = CONDITION.search(sentence, 0, m.start())
            if not cond:
                out.append(f"C2 body: '{m.group(0)}' ({name}) in '{sentence[:120]}'")
    return out


def check_html(html: str) -> list[str]:
    page = parse(html)
    return headline_findings(page) + body_findings(page)


def target_file(value: str) -> str | None:
    """Map a _next value to a repo-relative file path; None if not same-site."""
    parts = urlsplit(value.strip())
    if parts.netloc and parts.netloc.lower() not in SITE_HOSTS:
        return None
    if not parts.netloc and not parts.path.startswith("/"):
        return None
    path = parts.path.lstrip("/")
    if path == "" or path.endswith("/"):
        return path + "index.html"
    return path


def resolve(root: pathlib.Path, rel: str) -> str | None:
    for cand in (rel, rel + ".html", rel + "/index.html"):
        if (root / cand).is_file():
            return cand
    return None


def html_files(root: pathlib.Path):
    for path in sorted(root.rglob("*.html")):
        rel = path.relative_to(root)
        if any(part in SKIP_DIRS for part in rel.parts):
            continue
        yield rel.as_posix(), path


def collect_targets(root: pathlib.Path) -> tuple[dict[str, list[str]], list[str]]:
    targets: dict[str, list[str]] = defaultdict(list)
    for rel, path in html_files(root):
        for value in parse(path.read_text(encoding="utf-8", errors="replace")).nexts:
            t = target_file(value)
            if t is not None:
                targets[t].append(rel)
    return targets, list(REQUIRED_TARGETS)


# ---------------------------------------------------------------- fixtures
def _doc(head: str = "", body: str = "") -> str:
    return f"<!doctype html><html><head>{head}</head><body>{body}</body></html>"


FIXTURES: list[tuple[str, str, bool]] = [
    ("old page H1", _doc(body="<h1>Thank you. Your request was submitted.</h1>"), True),
    ("old page title", _doc("<title>Request Submitted | Gadura Real Estate</title>"), True),
    ("old page meta", _doc('<meta name="description" content="Your request reached the '
                        'Gadura Real Estate form service.">'), True),
    ("og:title", _doc('<meta property="og:title" content="Message sent!">'), True),
    ("h2 thanks for submission", _doc(body="<h2>Thanks for your submission!</h2>"), True),
    ("body we received", _doc(body="<p>We have received your message.</p>"), True),
    ("body label", _doc(body="<p>Message sent!</p>"), True),
    ("noscript claim", _doc(body="<noscript><p>Your request has been received.</p></noscript>"), True),
    ("json-ld claim", _doc('<script type="application/ld+json">{"name":"Request received"}</script>'), True),
    ("condition after claim", _doc(body="<p>Your request was submitted, so if you have "
                                        "questions call us.</p>"), True),
    ("spanish", _doc(body="<p>Hemos recibido su solicitud.</p>"), True),
    ("conditional body", _doc(body="<p>If you arrived here after sending one of our forms, "
                                   "your request was submitted to our form service.</p>"), False),
    ("cannot confirm", _doc(body="<p>This page cannot confirm that your request has reached "
                                 "our office.</p>"), False),
    ("candidate page", _doc("<title>Thank You | Gadura Real Estate</title>"
                            '<meta name="description" content="How to reach the office directly '
                            'after using one of our forms.">',
                            "<h1>Thank you</h1><p>If you arrived here after sending one of our "
                            "forms, your request was submitted to our form service. This page "
                            "cannot confirm that it has reached our office.</p>"), False),
    ("script only", _doc(body="<script>el.textContent='Your request was submitted.'</script>"), False),
    ("unrelated", _doc(body="<p>Information is deemed reliable but not guaranteed.</p>"), False),
]
NEXT_FIXTURES = [
    ("https://gadurarealestate.com/thank-you.html?x=1#y", "thank-you.html"),
    ("https://gadurarealestate.com/es/?sent=true", "es/index.html"),
    ("/contact.html", "contact.html"),
    ("https://gadurarealestate.com/", "index.html"),
    ("https://nitingadura.com/thank-you.html", None),
    ("thank-you.html", None),
]


def run_fixtures() -> list[str]:
    bad = []
    for name, html, should_fail in FIXTURES:
        if bool(check_html(html)) != should_fail:
            bad.append(f"fixture '{name}': expected {'FAIL' if should_fail else 'PASS'}, "
                       f"got {check_html(html) or 'PASS'}")
    for value, want in NEXT_FIXTURES:
        if target_file(value) != want:
            bad.append(f"_next fixture {value!r}: expected {want!r}, got {target_file(value)!r}")
    return bad


# ---------------------------------------------------------------- main
def main(argv: list[str]) -> int:
    root = DEFAULT_ROOT
    if "--root" in argv:
        root = pathlib.Path(argv[argv.index("--root") + 1]).resolve()
    bad = run_fixtures()
    print(f"FIXTURES: {len(FIXTURES) + len(NEXT_FIXTURES) - len(bad)}/"
          f"{len(FIXTURES) + len(NEXT_FIXTURES)} pass")
    for line in bad:
        print(f"  FIXTURE FAILED: {line}")
    if bad:
        return 1
    targets, required = collect_targets(root)
    if not targets:
        print("FAIL: no _next landing pages found -- detector or --root is wrong")
        return 1
    failures: dict[str, list[str]] = defaultdict(list)
    checked = {}
    for rel in sorted(set(targets) | set(required)):
        real = resolve(root, rel)
        if real is None:
            failures[rel].append(f"C0 missing: _next of {len(targets.get(rel, []))} form(s) "
                                 f"resolves to no file (visitor lands on a 404)")
            continue
        checked[real] = len(targets.get(rel, []))
        failures[real].extend(check_html((root / real).read_text(encoding="utf-8", errors="replace")))
    print(f"TARGETS: {len(checked)} landing page(s) checked, "
          f"{sum(len(v) for v in targets.values())} form _next references")
    if "--list" in argv:
        for real, n in sorted(checked.items()):
            print(f"  {real}  (_next of {n} form(s))")
    failed = {k: v for k, v in failures.items() if v}
    for rel, lines in sorted(failed.items()):
        print(f"FAIL {rel}")
        for line in lines:
            print(f"  {line}")
    print("RESULT:", "FAIL" if failed else "PASS")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
