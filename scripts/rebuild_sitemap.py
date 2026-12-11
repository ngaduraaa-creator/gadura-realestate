#!/usr/bin/env python3
"""
rebuild_sitemap.py — Rebuild sitemap.xml from every HTML file on disk.

A page is listed only if it passes the shared eligibility policy in
scripts/dgp/sitemap_eligibility.py (no noindex, no redirect stub, has a
canonical) and its canonical URL is the page's own URL.

No <lastmod> is written. File modification times and commit dates record
checkouts and sitewide template edits, not content changes, so they are not
an accurate last-modified date for a page.
"""
from __future__ import annotations
import sys
from pathlib import Path
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parent.parent
DOMAIN = "https://gadurarealestate.com"

sys.path.insert(0, str(ROOT / "scripts" / "dgp"))
try:
    import sitemap_eligibility as eligibility  # noqa: E402
except ImportError as exc:  # fail closed: never write a sitemap without the policy
    print(f"ERROR: cannot import sitemap eligibility policy: {exc}", file=sys.stderr)
    sys.exit(1)

EXCLUDE_DIRS = {
    ".git", ".github", ".netlify", ".claude",
    "_includes", "scripts", "admin", "data", "research",
    "v2", "docs", "ai-citations", "ai-monitoring",
    # P6-LST guard: /homes/ URLs travel ONLY via sitemap-listings.xml, which
    # build-property-pages.js writes behind the DGP eligibility gate (real photos
    # + MLS number). Including them here would bypass the broker-approved
    # placeholder denylist (scripts/dgp/placeholder_sitemap_denylist.txt).
    "homes",
}
EXCLUDE_FILES = {
    "404.html",
    "indexnow-submit.html",
    "idx-wrapper.html",
    "idx-policy.html",
    "ozone-park-homes.html",
    "portal.html",
    "map-sold.html",
}

NOINDEX_PATHS = {
    "neighborhoods/brooklyn/index.html",
    "portfolio/index.html",
    "privacy.html",
    "sell/index.html",
}


def url_for(p: Path) -> str:
    rel = p.relative_to(ROOT).as_posix()
    if rel == "index.html":
        return f"{DOMAIN}/"
    if rel.endswith("/index.html"):
        rel = rel[: -len("index.html")]
    return f"{DOMAIN}/{rel}"


def priority_for(rel: str) -> tuple[float, str]:
    """Returns (priority, changefreq)."""
    if rel == "index.html":
        return 1.0, "daily"
    if rel.startswith("nitin-gadura/"):
        return 0.95, "weekly"
    if rel in {"buy.html", "sell.html", "neighborhoods.html", "agents.html",
               "meet-the-agents.html", "contact.html", "about.html", "reviews.html"}:
        return 0.9, "weekly"
    if rel.startswith("neighborhoods/") or rel.startswith("long-island/"):
        return 0.8, "weekly"
    if rel.startswith("zip/"):
        return 0.7, "monthly"
    if rel.startswith("community/"):
        return 0.85, "weekly"
    if rel.startswith("market-reports/"):
        return 0.7, "weekly"
    if rel.startswith("rentals/"):
        return 0.8, "weekly"
    if rel.startswith("blog/"):
        return 0.6, "weekly"
    if rel.startswith("services/") or rel.startswith("home-value/"):
        return 0.7, "monthly"
    if rel.startswith(("agents/",)):
        return 0.7, "monthly"
    return 0.5, "monthly"


def canonical_is_self(html: str, loc: str) -> bool:
    """True when the page's canonical, made absolute, is the page's own URL."""
    m = eligibility.CANON_RE.search(html)
    if not m:
        return False
    canon = m.group(1).strip()
    if canon.startswith("/"):
        canon = DOMAIN + canon
    return canon.rstrip("/") == loc.rstrip("/")


def collect(skipped: dict[str, list[str]] | None = None) -> list[Path]:
    disallows = eligibility.robots_disallows()
    out = []
    for p in ROOT.rglob("*.html"):
        rel = p.relative_to(ROOT)
        if any(part in EXCLUDE_DIRS for part in rel.parts):
            continue
        if rel.name in EXCLUDE_FILES:
            continue
        if rel.as_posix() in NOINDEX_PATHS:
            continue
        loc = url_for(p)
        html = p.read_text(encoding="utf-8", errors="ignore")
        ok, reason = eligibility.check(loc, html=html, robots_disallows=disallows)
        if ok and not reason.startswith("EXCEPTION:") and not canonical_is_self(html, loc):
            ok, reason = False, "CANONICAL_NOT_SELF"
        if not ok:
            if skipped is not None:
                skipped.setdefault(reason, []).append(rel.as_posix())
            continue
        out.append(p)
    return sorted(out, key=url_for)


def main() -> int:
    skipped: dict[str, list[str]] = {}
    pages = collect(skipped)
    print(f"Total pages: {len(pages)}")
    for reason, rels in sorted(skipped.items()):
        print(f"Skipped {len(rels)} ({reason}): {', '.join(sorted(rels))}")

    lines = ['<?xml version="1.0" encoding="UTF-8"?>',
             '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for p in pages:
        rel = p.relative_to(ROOT).as_posix()
        loc = url_for(p)
        prio, cf = priority_for(rel)
        lines.append("  <url>")
        lines.append(f"    <loc>{escape(loc)}</loc>")
        lines.append(f"    <changefreq>{cf}</changefreq>")
        lines.append(f"    <priority>{prio:.2f}</priority>")
        lines.append("  </url>")
    lines.append("</urlset>")
    out = "\n".join(lines) + "\n"
    (ROOT / "sitemap.xml").write_text(out, encoding="utf-8")
    print(f"Wrote sitemap.xml ({len(pages)} URLs)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
