#!/usr/bin/env python3
"""Fail if a page or script links to the home search in a form the search tool ignores.

Checked in Chrome 2026-12-15: /idx/map/mapsearch ignores every area or price in its address and always
opens on Richmond Hill. /idx/results/listings follows them, but only as zipcode[]=11416 (one per ZIP)
and as numeric city[] / county[] codes.
"""
import html
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
URL = re.compile(r"https://homes\.gadurarealestate\.com/(?:idx/|\?cityID)[^\"'<>\s\\`]*")


def problem(raw):
    url = html.unescape(raw).replace("%5B", "[").replace("%5D", "]")
    if "/?cityID" in url:
        return "opens a blank search form; use /idx/results/listings"
    path, _, query = url.partition("/idx/")[2].replace("&", "?", 1).partition("?")
    if path == "map/mapsearch" and query:
        return "the map ignores filters; use /idx/results/listings"
    if path in ("search/map", "results/soldpending"):
        return "page does not exist or is empty; use /idx/results/listings or /idx/soldpending"
    if path == "results/listings":
        if re.search(r"(?:^|[?&])(?:zipcode|zipcodes|city|county)=", query):
            return "needs zipcode[], city[] or county[]"
        if re.search(r"(?:city|county)\[\]=(?!\d+(?:&|$))", query):
            return "city and county need the numeric code"
        if re.search(r"zipcode\[\]=(?!\d{5}(?:&|$)|$)", query):
            return "one zipcode[] per ZIP"
    return None


def main():
    files = [p for p in ROOT.rglob("*") if p.suffix in (".html", ".js") and ".git" not in p.parts and "node_modules" not in p.parts]
    bad = []
    for path in files:
        for match in URL.finditer(path.read_text(encoding="utf-8", errors="ignore")):
            why = problem(match.group(0))
            if why:
                bad.append(f"{path.relative_to(ROOT)}: {why}\n    {match.group(0)[:160]}")
    for probe in ("map/mapsearch&ccz=zipcode&zipcode=11423", "results/listings?ccz=zipcode&zipcode=11416,11417",
                  "results/listings?ccz=city&city[]=Ozone+Park", "search/map?idxID=a001", "/?cityID=11418"):
        assert problem("https://homes.gadurarealestate.com" + (probe if probe[0] == "/" else "/idx/" + probe)), f"guard misses {probe}"
    print("\n".join(bad[:40]))
    print(f"{'FAIL' if bad else 'PASS'}: {len(files)} files, {len(bad)} bad home-search links")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
