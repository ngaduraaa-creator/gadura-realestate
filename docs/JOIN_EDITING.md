# Editing the /join/ recruiting pages

**This file is public.** `gadurarealestate.com/docs/JOIN_EDITING.md` is a live URL,
like every other tracked file in this repository. Keep it to engineering rules
that are safe to publish. Capability gaps, unverified claims, consent status and
approval state are **not** safe to publish and must not be restated here — an
earlier revision of the page headers leaked exactly that in an HTML comment.

## Rules

Every factual statement about Gadura on a `/join/` page must trace to a fact
already published and reviewed elsewhere on this site, or to a cited third-party
source carrying its publisher, date, population and sample size.

Do not add, without a written owner release:

- compensation terms of any kind
- roster or agent-count claims
- agent photographs, names as endorsement, or testimonials
- training, mentorship or coaching programme claims
- lead provision, in any volume
- production figures, sales volume, awards or rankings
- language-capability claims
- response-time promises
- promises about who answers the phone, how fast, or in confidence
- best / top / #1 / expert / leading / trusted — NY advertising substantiation

## Phone

- Every phone link on these pages dials the office line and shows the number it
  dials: `href="tel:+17188500010"` with visible text `(718) 850-0010`.
  `scripts/dgp/test_phone_consistency.py` enforces this. Do not add any other
  number.
- Each page has a call block near the top of the main content (`.jn-call`) and
  a call bar fixed to the bottom of small screens (`.jn-callbar`, shown at
  760px wide and below). The Career Explorer ends each of its four paths with a
  call block (`.jn-call-path`), and the commission calculator and the
  first-year planner show one more call button with their results. Their CSS
  is the last `<style>` block in each page's `<head>`; keep the ten copies
  identical.
- The call bar must stay a plain bar: no close button, no animation, no
  overlay. The page CSS pads the bottom of the page so the bar never covers the
  footer, and hides the bar while a form field has focus or the menu is open.
  Field focus is detected twice: CSS `:has()`, and a `jn-field-focus` class on
  `<html>` that `js/recruiting-analytics.js` sets for browsers without `:has()`.
- Reduced motion: under `prefers-reduced-motion: reduce` nothing on these pages
  moves on hover or focus and nothing scrolls smoothly. That block lives in the
  same shared CSS; keep it there.
- Give every recruiting `tel:` link a `data-rec-call` attribute naming where it
  sits (values below). The shared legal footer's link is left unmarked and is
  reported as `legal-footer`.

## Measurement

`js/recruiting-analytics.js` sends the GA4 events below; `js/career-explorer.js`
sends the Explorer's. **No event may carry a name, email address, phone number,
typed text or form field value**, in a parameter, a URL or the dataLayer.
Parameters are hand-written labels or values read from the URL path.

| Event | Sent when | Parameters |
|---|---|---|
| `recruitment_page_view` | a `/join/` page loads | `page_type`: `hub`, `explorer`, `new-agents`, `experienced-agents`, `switch-brokerages`, `faq`, `commission-calculator`, `questions-to-ask-a-brokerage`, `first-90-days`, `contact` |
| `recruitment_resource_view` | a guide, tool or checklist loads: `explorer`, `new-agents`, `experienced-agents`, `switch-brokerages`, `faq`, `commission-calculator`, `questions-to-ask-a-brokerage`, `first-90-days` | `resource`: the same slug |
| `recruitment_phone_click` | a `tel:` link is tapped | `cta_location`, `page_type` |
| `recruitment_callback_request` | the `/join/contact/` form passes validation and submits | `page_type` |
| `recruiting_page_view` | a `/join/` page loads | `recruiting_segment` |
| `recruiting_cta_click`, `recruiting_segment_selected`, `resource_to_recruiting_click` | a link with `data-rec-cta` is clicked | `recruiting_segment`, `cta` |
| `recruiting_form_start`, `recruiting_form_error`, `recruiting_form_submit` | the `/join/contact/` form is used | `recruiting_segment`; on error also `invalid_count` and `invalid_fields` (field names, never values) |
| `recruiting_explorer_ready`, `recruiting_segment_selected`, `recruiting_explorer_refined`, `recruiting_cta_click` | the Career Explorer is used | `recruiting_segment`, `cta`; refinements add `path` and `question` (fixed identifiers). The option chosen is never sent. |

`page_type` and `resource` are the slug in the page's URL path
(`/join/<slug>/`): lower-case letters, digits and hyphens. Anything else is
reported as `other`. A new page sends `recruitment_resource_view` only once its
slug is in the `RESOURCES` map in `js/recruiting-analytics.js`; add it there
and to the table above in the same commit.

`cta_location` values: `top`, `sticky-bar`, `page-end`, `tool-result`,
`explorer-path-new`, `explorer-path-experienced`, `explorer-path-switching`,
`explorer-path-team`, `faq-answer`, `form-error`, `form-after`, `join-invite`,
`legal-footer`.

A `data-rec-cta` label decides the event name: a label starting `segment-` is
sent as `recruiting_segment_selected`, one starting `resource-` or containing
`-to-` as `resource_to_recruiting_click`, and any other as
`recruiting_cta_click`. Most labels contain `-to-`, including links from one
guide or tool to another, so read reports by the `cta` parameter, not by the
event name.

What the counts mean:

- A phone click means the dialler was offered. It is not a connected call, and
  a call is not a conversation. Calls are counted by people, not by this code.
- A callback request means a submit passed validation. The form posts natively,
  so the page cannot know whether the message was delivered.
- `recruiting_form_submit` and `recruitment_callback_request` mark the same
  submit. Count one of them, never both.

Where events run:

- GA4 is **not** loaded on `/join/contact/`, because that page collects a name,
  email address and phone number. Every event above is therefore inert on that
  page, and a zero for its form events or phone taps in a report means "not
  measured", not "no enquiries". If GA4 is ever added there, revisit the page's
  privacy wording in the same commit.
- The Career Explorer page tells visitors what it sends to analytics. If
  `career-explorer.js` changes what it sends, change that sentence in the same
  commit.
- `about-us/index.html` already loads GA4, so a small inline script beside its
  recruiting block sends `recruitment_phone_click` with `page_type: about-us`.
  `about.html` and `meet-the-agents.html` load GA4 (`G-9TM4LDZ7DD`) through
  `js/main.js`, which sends a generic `click` event with category "Phone Call"
  on any `tel:` tap; `about.html` also loads `js/enhanced-tracking.js`, which
  sends a `cta_click` event with category "Phone Click" on the same taps.
  Neither is `recruitment_phone_click`, so the
  recruiting call count does not include them. Do not add an analytics tag to
  a page just for this.

## Tools

The commission calculator (`/join/commission-calculator/`) and the first-year
planner (on `/join/new-agents/`) run entirely in the browser. Their arithmetic
is in `js/join-tools.js`. After any change to a tool, its page or a fee, run
`node scripts/test_join_tools.js`; it needs no dependencies.

- Tools on `/join/` must not make network requests, use storage, write values
  into the URL or send typed values to analytics.
- The tools send no analytics event of their own: no tool-use event, and
  nothing anyone types or chooses in them. The page events above still run on
  their pages.
- Tool fields have no `name` attribute and sit in a form with no `action`, so
  nothing is submitted. Do not add a field that asks for a name, email address,
  phone number or licence number: a page that collects personal details does
  not load GA4. `scripts/test_join_tools.js` fails if a page carrying the GA4
  block gains an email, phone or password input, a field with a `name`
  attribute or a personal `autocomplete` value, a form with an `action`, or a
  label that asks for personal details. Label a free-text field for what it
  describes (for example "Label for this arrangement"), never just "Name".
- Calculator and planner presets must never contain any brokerage's real
  terms, including Gadura's. Example values must be labelled as invented.
- Every published fee is stored once, as `data-*` attributes on its visible
  table row or cell: `data-fee` and `data-cents`, with `data-source`,
  `data-checked` and, when the publisher's schedule has an end date,
  `data-valid-to` (plus `data-captured` when the source was read through an
  archive copy). Do not copy fee values into scripts.
- When a fee is re-checked, change the visible amount and its `data-*`
  attributes together, and set `data-checked` to the date a person read the
  source. The page's "Figures checked on" date is the oldest `data-checked`.
  The test fails once any `data-valid-to` date has passed or any
  `data-checked` date is more than 120 days old.
- On any `/join/` page, a "Figures checked on" stamp must not be newer than a
  check date stated anywhere on the page ("checked", "read" or "retrieved").
  When sources were checked on different dates, write "Figures checked between
  <month year> and <date>" instead. The test enforces both.

## Approval state

Approval state is not recorded in this repository.

## Build

The ten pages are `/join/` and, under it, `explorer/`, `new-agents/`,
`experienced-agents/`, `switch-brokerages/`, `faq/`, `contact/`,
`commission-calculator/`, `questions-to-ask-a-brokerage/` and `first-90-days/`.
They share chrome first assembled from `thank-you.html` (PR #110). Edit the HTML
directly; there is no build step. Keep the shared header and the legal footer
byte-identical across all ten, and the GA4 block byte-identical on the nine
pages that carry it (every page except `/join/contact/`).

The legal footer is a copy of the site's current footer: the block from
`<!-- GRE_LEGAL_FOOTER_START -->` to `<!-- GRE_LEGAL_FOOTER_END -->` in
`thank-you.html`, markers included. Do not edit it here. Whenever the site's
footer changes, these ten pages change with it, byte for byte, in the same
commit; the markers are there so a footer sweep finds them.
