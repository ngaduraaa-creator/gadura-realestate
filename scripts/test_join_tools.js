#!/usr/bin/env node
/* Tests for js/join-tools.js and the /join/ tool pages. Plain Node, no dependencies.
   Run: node scripts/test_join_tools.js        (exit 1 on any mismatch)

   1. Calculator: every case in scripts/fixtures/join_tools_calc.json must match
      calculate() field by field; validation and status copy as specified.
   2. Planner: every case in scripts/fixtures/join_tools_planner.json must match plan().
   3. Privacy: the tool scripts make no network requests, use no storage,
      write nothing into the URL and never use innerHTML.
   4. Freshness: on every /join/ page, no data-valid-to is before the build
      date and no data-checked is in the future or more than 120 days old.
      JOIN_TOOLS_BUILD_DATE=YYYY-MM-DD sets the build date (default: today, UTC).
   When a fee schedule changes, update the page's data-* attributes, then the
   planner fixture and REFERENCE_SCHEDULE below, from the publisher's figures. */
'use strict';

var fs = require('fs');
var path = require('path');

var ROOT = path.resolve(__dirname, '..');
var T = require(path.join(ROOT, 'js', 'join-tools.js'));
var MAX_CHECK_AGE_DAYS = 120;

var passed = 0;
var failed = 0;

function canon(v) {
  if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
  if (v && typeof v === 'object') {
    return '{' + Object.keys(v).sort().map(function (k) { return JSON.stringify(k) + ':' + canon(v[k]); }).join(',') + '}';
  }
  return JSON.stringify(v);
}
function check(name, ok, detail) {
  if (ok) { passed += 1; return; }
  failed += 1;
  console.log('FAIL ' + name + (detail ? '\n     ' + detail : ''));
}
function same(name, got, want) {
  check(name, canon(got) === canon(want), 'got  ' + canon(got) + '\n     want ' + canon(want));
}
function read(rel) { return fs.readFileSync(path.join(ROOT, rel), 'utf8'); }
function exists(rel) { return fs.existsSync(path.join(ROOT, rel)); }
function fixture(name) {
  var d = JSON.parse(read(path.join('scripts', 'fixtures', name)));
  check(name + ' says it is synthetic data, not any brokerage\'s terms', typeof d._note === 'string' &&
    d._note.indexOf('Not the terms of Gadura Real Estate or any brokerage.') !== -1, String(d._note));
  return Array.isArray(d.cases) ? d.cases : [];
}

/* ------------------------------------------------------------ calculator */

var calcCases = fixture('join_tools_calc.json');
check('calculator fixture has 35 cases', calcCases.length === 35, 'found ' + calcCases.length);
calcCases.forEach(function (c) { same('calc ' + c.case.id, T.calculate(c.case), c.expected); });

var V_MESSAGES = {
  V01: 'Enter your expected gross commission income for the year.',
  V02: 'Enter only the share you would keep, for example 70 (not 70/30).',
  V03: 'Your share must be between 0 and 100.',
  V04: 'Enter a whole number of transactions, for example 8.',
  V05: 'Enter 0 or more.',
  V06: 'Enter how many transactions you expect. Arrangement 2 charges a fee per transaction.',
  V07: 'Too many decimal places. Enter it like 85000.50 or 92.5k.',
  V08: 'Enter a number, for example 85000 or 85k.',
  V09: 'Enter an amount up to $100,000,000.',
  V10: 'Enter the share of each commission you would keep, for example 70.',
  V11: 'Use a dot for cents, for example 85000.50.',
  V12: 'Too many decimal places. Enter it like 85000.50 or 92.5k.',
  V13: 'Enter a number, for example 85000 or 85k.',
  V14: 'Enter a number, for example 85000 or 85k.',
  V15: 'Enter a number, for example 85000 or 85k.'
};
calcCases.filter(function (c) { return c.case.id.charAt(0) === 'V'; }).forEach(function (c) {
  var errors = T.calculate(c.case).errors || [];
  check('message ' + c.case.id + ' has one error', errors.length === 1, JSON.stringify(errors));
  if (errors.length) same('message ' + c.case.id, T.errorMessage(errors[0], T.feeArrangementName(c.case)), V_MESSAGES[c.case.id]);
});

// Every validation message, by field and error code.
[
  ['arr1.share:negative', 'Enter 0 or more.'],
  ['arr1.share:decimals', 'Use no more than 2 decimal places, for example 72.5.'],
  ['arr1.share:not_a_number', 'Enter a percentage, for example 70 or 72.5.'],
  ['count:negative', 'Enter 0 or more.'],
  ['count:not_a_number', 'Enter a whole number, for example 8.'],
  ['count:too_large', 'Enter 1,000 transactions or fewer.'],
  ['arr2.cap:too_large', 'Enter an amount up to $100,000,000.'],
  ['arr3.fee:too_large', 'Enter an amount up to $1,000,000.'],
  ['arr1.monthly:too_large', 'Enter an amount up to $1,000,000.'],
  ['arr1.annual:too_large', 'Enter an amount up to $10,000,000.'],
  ['shared4:too_large', 'Enter an amount up to $10,000,000.'],
  ['shared1:comma_decimal', 'Use a dot for cents, for example 85000.50.'],
  ['arr2.monthly:not_a_number', 'Enter a number, for example 85000 or 85k.']
].forEach(function (p) { same('message ' + p[0], T.errorMessage(p[0], 'X'), p[1]); });

function byId(id) { return calcCases.filter(function (c) { return c.case.id === id; })[0].case; }

same('status TC20', T.statusText(T.calculate(byId('TC20'))),
  'Example A: you would keep about $63,000 of $90,000 after brokerage costs (70.0%). ' +
  'Example B: you would keep about $72,000 of $90,000 after brokerage costs (80.0%). That is about $9,000 more than Example A. ' +
  'Example C: you would keep about $83,100 of $90,000 after brokerage costs (92.3%). That is about $20,100 more than Example A.');
same('status TC07', T.statusText(T.calculate(byId('TC07'))),
  'Arrangement 1: brokerage costs would be about $4,200 more than your commission income.');
same('status less than', T.statusText(T.calculate({ gci: '100000', count: '1', arrangements: [{ share: '80' }, { share: '70' }] })),
  'Arrangement 1: you would keep about $80,000 of $100,000 after brokerage costs (80.0%). ' +
  'Arrangement 2: you would keep about $70,000 of $100,000 after brokerage costs (70.0%). That is about $10,000 less than Arrangement 1.');
same('status same', T.statusText(T.calculate({ gci: '100000', count: '1', arrangements: [{ share: '80' }, { share: '80' }] })),
  'Arrangement 1: you would keep about $80,000 of $100,000 after brokerage costs (80.0%). ' +
  'Arrangement 2: you would keep about $80,000 of $100,000 after brokerage costs (80.0%). That is the same as Arrangement 1.');

// Cap status texts.
function capOf(id, i) { return T.capText(T.calculate(byId(id)).results[i || 0]); }
same('cap reached TC03', capOf('TC03'), 'Cap reached at about $80,000 of commission income.');
same('cap not reached TC04', capOf('TC04'), 'Cap not reached. You would reach it at about $80,000 of commission income.');
same('cap none TC01', capOf('TC01'), 'No cap entered');
same('cap zero TC11', capOf('TC11'), 'Cap of $0: no split paid');
same('cap 100% TC05', capOf('TC05'), 'Not applicable: you keep 100%');
same('cap reached exactly TC10 A2', capOf('TC10', 1), 'Cap reached at about $120,000 of commission income.');
same('notice zero cap', T.noticeText('arr1:zero_cap'), 'A cap of $0 means you pay no split at all. If there is no cap, leave the cap blank.');
same('notice cap at 100%', T.noticeText('arr1:cap_ignored_at_100'), 'A cap has no effect when you keep 100%.');

// Zero transactions, notices and edge cases.
var zero = T.calculate({ gci: '50000', count: '0', arrangements: [{ share: '70', fee: '300' }] });
same('zero transactions with a fee: notice', zero.notices, ['gci_with_zero_transactions']);
same('zero transactions with a fee: no fees', zero.results[0].cents.transaction_fees, 0);
same('zero transactions notice text', T.noticeText('gci_with_zero_transactions'),
  'You entered commission income but 0 transactions, so no per-transaction fees are counted.');
same('no notice without a fee', T.calculate({ gci: '50000', count: '0', arrangements: [{ share: '70' }] }).notices, []);

var even = T.calculate({ gci: '1000', count: '', arrangements: [{ share: '100', annual: '1000' }] });
same('kept exactly $0', even.results[0].cents.kept_after_brokerage, 0);
same('kept exactly $0: status', T.statusText(even), 'Arrangement 1: brokerage costs would equal your commission income.');
same('no income and no costs: status', T.statusText(T.calculate({ gci: '0', count: '0', arrangements: [{ share: '70', fee: '100' }] })),
  'Enter commission income above $0 to see a comparison.');
same('no income, costs in one arrangement: status',
  T.statusText(T.calculate({ gci: '0', count: '0', arrangements: [{ share: '70' }, { share: '70', monthly: '150' }] })),
  'Arrangement 1: $0 of commission income and no brokerage costs. ' +
  'Arrangement 2: brokerage costs would be about $1,800 more than your commission income. That is about $1,800 less than Arrangement 1.');

var gap = { gci: '90000', count: '5', arrangements: [{ share: '70' }, { name: 'Offer B' }, { share: '80' }] };
same('empty added arrangement left out', T.calculate(gap).results.map(function (r) { return r.arrangement; }), [1, 3]);
same('empty added arrangement listed', T.skippedArrangements(gap), [2]);
same('empty arrangement notice', T.emptyText(2), 'Arrangement 2 is empty and was left out.');
same('first arrangement is always in use', T.calculate({ gci: '1', count: '', arrangements: [{}] }).errors, ['arr1.share:required']);

var evil = '<img src=x onerror=alert(1)>';
var shown = T.calculate({ gci: '90000', count: '1', arrangements: [{ name: evil, share: '70' }] });
same('name kept as typed (rendered with textContent)', shown.results[0].name, evil);
check('name appears literally in the status sentence', T.statusText(shown).indexOf(evil + ': you would keep') === 0);

var twins = T.calculate({ gci: '90000', count: '1', arrangements: [{ name: 'Offer', share: '70' }, { name: 'Offer', share: '80' }] });
same('repeated names are numbered', T.labels(twins.results), ['Arrangement 1 (Offer)', 'Arrangement 2 (Offer)']);
same('blank name falls back', T.calculate({ gci: '1', count: '', arrangements: [{ name: '   ', share: '1' }] }).results[0].name, 'Arrangement 1');

// Input parsing examples.
['85000', '85,000', '$85,000.50', '8,50,000', '150k', '92.5k', '1.25 million', '85000 USD', '85000 dollars',
  'USD 85000', '$85,000 USD', '85 000', '1,000,000', '12,34,567', '150 k'].forEach(function (s) {
  check('money accepts ' + s, T.parseMoney(s, T.LIMITS.gci).state === 'ok', JSON.stringify(T.parseMoney(s, T.LIMITS.gci)));
});
[['-5000', 'negative'], ['85,50', 'comma_decimal'], ['85000.505', 'decimals'], ['92.5555k', 'decimals'],
  ['1e5', 'not_a_number'], ['+500', 'not_a_number'], ['(500)', 'not_a_number'], ['.5', 'not_a_number'],
  ['1234567890', 'too_large'], ['\u22125', 'negative'], ['-$5000', 'negative'],
  // Nothing typed among the digits is dropped silently: each of these is an error, not a different amount.
  ['1usd5', 'not_a_number'], ['8$5,000', 'not_a_number'], ['85$000', 'not_a_number'], ['8 5', 'not_a_number'],
  ['8 5,000', 'not_a_number'], ['1,000,', 'not_a_number'], ['1,,000', 'not_a_number'], [',1000', 'not_a_number'],
  ['1,2345', 'not_a_number'], ['1,5k', 'not_a_number'], ['1.5,000', 'not_a_number']].forEach(function (p) {
  same('money rejects ' + p[0], T.parseMoney(p[0], T.LIMITS.gci).code, p[1]);
});
same('money 92.5k in cents', T.parseMoney('92.5k', T.LIMITS.gci).value, 9250000);
same('money 1.25 million in cents', T.parseMoney('1.25 million', T.LIMITS.gci).value, 125000000);
same('money $85,000.50 in cents', T.parseMoney('$85,000.50', T.LIMITS.gci).value, 8500050);
same('money 0.5k in cents', T.parseMoney('0.5k', T.LIMITS.fee).value, 50000);
same('money 85 000 in cents', T.parseMoney('85 000', T.LIMITS.gci).value, 8500000);
same('money 12,34,567 in cents', T.parseMoney('12,34,567', T.LIMITS.gci).value, 123456700);
['70', '72.5', '75%', '75 %', '80 percent', '0', '100'].forEach(function (s) {
  check('percent accepts ' + s, T.parsePercent(s).state === 'ok', JSON.stringify(T.parsePercent(s)));
});
same('percent 72.5 in basis points', T.parsePercent('72.5').value, 7250);
[['70/30', 'split_format'], ['101', 'over_100'], ['72.555', 'decimals'], ['-5', 'negative'],
  ['7%0', 'not_a_number'], ['7 0', 'not_a_number'], ['%70', 'not_a_number']].forEach(function (p) {
  same('percent rejects ' + p[0], T.parsePercent(p[0]).code, p[1]);
});
same('money symbol alone is not blank', T.parseMoney('$', T.LIMITS.gci).code, 'not_a_number');
same('count comma alone is not blank', T.parseCount(',').code, 'not_a_number');
same('count leading zeros (digits only, at most 1,000)', T.parseCount('00001').value, 1);
same('count 1,000', T.parseCount('1,000').value, 1000);
same('count 1 000', T.parseCount('1 000').value, 1000);
same('count 8', T.parseCount('8').value, 8);
[['2.5', 'not_whole'], ['-1', 'negative'], ['ten', 'not_a_number'], ['1001', 'too_large'],
  ['1,0', 'not_a_number'], ['1 2', 'not_a_number'], ['1,00', 'not_a_number']].forEach(function (p) {
  same('count rejects ' + p[0], T.parseCount(p[0]).code, p[1]);
});

// Display rules.
same('round half up at the cent', T.roundDiv(10001 * 5000, 10000), 5001);
same('round half away from zero', [T.roundDiv(123450, 100), T.roundDiv(-123450, 100)], [1235, -1235]);
same('negative dollars use U+2212', T.formatDollars(-123450), '\u2212$1,235');
same('differences', [T.formatDiff(2040000), T.formatDiff(-300000), T.formatDiff(0)], ['+$20,400', '\u2212$3,000', '$0']);
same('percent tenths', [T.formatPercentTenths(948), T.formatPercentTenths(-420), T.formatPercentTenths(null)], ['94.8%', '\u221242.0%', '\u2014']);
same('cents to the cent', [T.formatCents(96750), T.formatCents(5), T.formatCents(129675000)], ['$967.50', '$0.05', '$1,296,750.00']);

/* --------------------------------------------------------------- planner */

/* The published figures the planner fixture was computed from (fetched
   2026-12-14). The page carries the same figures as data-* attributes. */
var REFERENCE_SCHEDULE = {
  exam: 1500,
  application: 6500,
  libor: {
    '2026-10': 74500, '2026-11': 69917, '2026-12': 65333, '2027-01': 56250, '2027-02': 51667, '2027-03': 47083,
    '2027-04': 42500, '2027-05': 37917, '2027-06': 33333, '2027-07': 28750, '2027-08': 24167, '2027-09': 19583
  },
  onekeySub: { '2027-01': 12500, '2027-02': 10416, '2027-03': 8232, '2027-04': 6248, '2027-05': 4164, '2027-06': 2080 },
  onekeyStartup: {
    '2026-12': 20000, '2027-01': 20000, '2027-02': 20000, '2027-03': 20000, '2027-04': 20000, '2027-05': 20000, '2027-06': 20000
  }
};
var LINE_LABELS = {
  application: 'NYS application', libor: 'LIBOR total fees owed',
  'onekey-startup': 'OneKey start-up', 'onekey-sub': 'OneKey subscriber fee (prorated)'
};
var FLAG_LABELS = {
  'libor-paid': 'LIBOR: paid by brokerage (confirm in writing)',
  'libor-unpublished': 'LIBOR: month not in published schedule -> enter yourself',
  'onekey-paid': 'OneKey: paid by brokerage (confirm in writing)',
  'onekey-startup-unpublished': 'OneKey start-up: month outside current schedule -> enter yourself',
  'onekey-sub-unpublished': 'OneKey subscriber fee: month not in published schedule -> enter yourself'
};

function asFixture(out) {
  return {
    lines: out.lines.map(function (l) {
      return [l.key === 'exam' ? 'NYS exam x' + l.attempts : LINE_LABELS[l.key], l.cents];
    }),
    flags: out.flags.map(function (f) { return FLAG_LABELS[f] || f; }),
    published: out.published, entered: out.entered, business_total: out.business_total,
    runway: out.runway, with_runway: out.with_runway
  };
}

var plannerCases = fixture('join_tools_planner.json');
check('planner fixture has 7 cases', plannerCases.length === 7, 'found ' + plannerCases.length);
function runPlanner(label, schedule) {
  plannerCases.forEach(function (c) { same(label + ' ' + c.id, asFixture(T.plan(c.input, schedule)), c.expected); });
}
runPlanner('planner (reference schedule)', REFERENCE_SCHEDULE);

var withPaidDues = T.plan({ month: '2027-01', licensing: false, libor: true, libor_paid_by_brokerage: true, onekey: false,
  one_time: [], monthly: [], annual: [] }, REFERENCE_SCHEDULE);
same('planner: dues paid by brokerage are excluded', [withPaidDues.published, withPaidDues.flags], [0, ['libor-paid']]);

var rows = [
  { fee: 'dos-exam', cents: '1500' },
  { fee: 'libor', month: '2027-01', cents: '56250', validTo: '2027-09-30' },
  { fee: 'onekey-sub', month: '2027-01', cents: '12500', validTo: '2027-06-30' },
  { fee: 'onekey-sub', cents: '12500', validTo: '2027-06-30' }
];
same('schedule keeps rows still valid', T.scheduleFrom(rows, '2027-06-30').onekeySub, { '2027-01': 12500 });
same('schedule drops rows past data-valid-to', T.scheduleFrom(rows, '2027-07-01').onekeySub, {});
same('schedule keeps rows with no end date', T.scheduleFrom(rows, '2030-01-01').exam, 1500);
same('planner months start this month', T.plannerMonths(REFERENCE_SCHEDULE, '2027-05'), ['2027-05', '2027-06', '2027-07', '2027-08', '2027-09']);

same('planner message: attempts', T.plannerMessage('attempts', 'required'),
  "Enter how many times you expect to sit the exam (1 or more), or tick 'I am already licensed'.");
same('planner message: attempts zero', T.plannerMessage('attempts', 'zero'),
  "Enter how many times you expect to sit the exam (1 or more), or tick 'I am already licensed'.");
same('planner message: monthly amount too large', T.plannerMessage('amount', 'too_large', T.PLANNER_LIMITS.monthly),
  'Enter an amount up to $1,000,000.');

/* ------------------------------------------------------- privacy */

var SCRIPTS = ['js/join-tools.js', 'js/commission-calculator.js', 'js/first-year-planner.js'];
var BANNED = [
  ['fetch(', /\bfetch\s*\(/], ['XMLHttpRequest', /XMLHttpRequest/], ['sendBeacon', /sendBeacon/],
  ['WebSocket', /WebSocket/], ['EventSource', /EventSource/], ['localStorage', /localStorage/],
  ['sessionStorage', /sessionStorage/], ['indexedDB', /indexedDB/], ['document.cookie', /document\.cookie/],
  ['caches', /\bcaches\./], ['history.pushState/replaceState', /history\.(?:push|replace)State/],
  ['location writes', /location(?:\.(?:search|hash|href|pathname))?\s*=(?!=)|location\.(?:assign|replace|reload)\s*\(/],
  ['innerHTML', /innerHTML/], ['outerHTML', /outerHTML/], ['insertAdjacentHTML', /insertAdjacentHTML/],
  ['document.write', /document\.write/], ['eval', /\beval\s*\(|new Function/], ['script or image injection', /createElement\(\s*['"](?:script|img|iframe|link)/],
  ['analytics', /gtag|dataLayer/], ['console', /console\./]
];
SCRIPTS.forEach(function (rel) {
  if (!exists(rel)) return;
  var code = read(rel);
  var hits = BANNED.filter(function (b) { return b[1].test(code); }).map(function (b) { return b[0]; });
  check('privacy ' + rel, hits.length === 0, 'found: ' + hits.join(', '));
});
check('privacy: js/join-tools.js present', exists('js/join-tools.js'));

/* ----------------------------------------------------- freshness */

var BUILD_DATE = process.env.JOIN_TOOLS_BUILD_DATE || new Date().toISOString().slice(0, 10);
function isoDay(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  var t = Date.UTC(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10)));
  return new Date(t).toISOString().slice(0, 10) === s ? t / 86400000 : null;
}
check('freshness: build date is a date', isoDay(BUILD_DATE) !== null, BUILD_DATE);

function htmlFiles(dir) {
  var out = [];
  fs.readdirSync(path.join(ROOT, dir)).forEach(function (name) {
    var rel = path.join(dir, name);
    if (fs.statSync(path.join(ROOT, rel)).isDirectory()) out = out.concat(htmlFiles(rel));
    else if (/\.html$/.test(name)) out.push(rel);
  });
  return out;
}
function attrs(tag) {
  var out = {};
  tag.replace(/\s(data-[a-z-]+)="([^"]*)"/g, function (m, k, v) { out[k] = v; return m; });
  return out;
}
function dataTags(html) {
  var out = [];
  html.replace(/<[a-z]+\b[^>]*\sdata-(?:checked|valid-to|cents)="[^"]*"[^>]*>/g, function (tag) { out.push(attrs(tag)); return tag; });
  return out;
}

var today = isoDay(BUILD_DATE);
var pagesWithFigures = [];
htmlFiles('join').forEach(function (rel) {
  var tags = dataTags(read(rel));
  if (!tags.length) return;
  pagesWithFigures.push(rel);
  tags.forEach(function (a, i) {
    var where = rel + ' figure ' + (i + 1) + ' (' + (a['data-fee'] || '?') + ' ' + (a['data-month'] || '') + ')';
    var checked = isoDay(a['data-checked'] || '');
    check('freshness ' + where + ': data-checked is a date', checked !== null, String(a['data-checked']));
    if (checked !== null && today !== null) {
      check('freshness ' + where + ': checked date not in the future', checked <= today, a['data-checked'] + ' > ' + BUILD_DATE);
      check('freshness ' + where + ': checked within ' + MAX_CHECK_AGE_DAYS + ' days', today - checked <= MAX_CHECK_AGE_DAYS,
        a['data-checked'] + ' is ' + (today - checked) + ' days before ' + BUILD_DATE + '; re-check the source and update data-checked');
    }
    if (a['data-valid-to'] !== undefined) {
      var until = isoDay(a['data-valid-to']);
      check('freshness ' + where + ': data-valid-to is a date', until !== null, a['data-valid-to']);
      check('freshness ' + where + ': data-valid-to not before the build date', until === null || today === null || until >= today,
        a['data-valid-to'] + ' < ' + BUILD_DATE + '; replace the expired schedule with the current one');
    }
    if (a['data-cents'] !== undefined) {
      check('freshness ' + where + ': amount is whole cents', /^\d+$/.test(a['data-cents']), a['data-cents']);
      check('freshness ' + where + ': source is an https link', /^https:\/\/\S+$/.test(a['data-source'] || ''), String(a['data-source']));
    }
  });
});

/* ---------------------------------------------------- tool pages */

var MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September',
  'October', 'November', 'December'];
function longDate(iso) { return Number(iso.slice(8, 10)) + ' ' + MONTH_NAMES[Number(iso.slice(5, 7)) - 1] + ' ' + iso.slice(0, 4); }

// Every element carrying data-fee, with the text that follows its opening tag.
function feeRows(html) {
  var out = [];
  html.replace(/<[a-z]+\b([^>]*\sdata-fee="[^"]*"[^>]*)>([^<]*)/g, function (m, attrText, text) {
    var a = attrs(' ' + attrText);
    out.push({
      fee: a['data-fee'], month: a['data-month'] || '', cents: a['data-cents'], validTo: a['data-valid-to'] || '',
      checked: a['data-checked'], captured: a['data-captured'], text: text
    });
    return m;
  });
  return out;
}

function toolPage(rel, html, o) {
  check(rel + ': tool section is hidden until its script runs', html.indexOf('<div class="jt-tool" id="' + o.tool + '" hidden>') !== -1);
  var form = new RegExp('<form id="' + o.form + '"([^>]*)>').exec(html);
  check(rel + ': tool form present', !!form);
  if (form) check(rel + ': tool form has no action or method', !/\s(?:action|method)=/.test(form[1]), form[1]);
  var region = html.slice(html.indexOf('id="' + o.tool + '"'), html.indexOf('</form>', html.indexOf('id="' + o.form + '"')));
  check(rel + ': no tool field has a name attribute', !/<(?:input|select|button)\b[^>]*\sname=/.test(region));
  check(rel + ': no text areas', !/<textarea/i.test(html));
  check(rel + ': no number inputs', !/type="number"/.test(region));
  check(rel + ': exactly one role="status"', (html.match(/role="status"/g) || []).length === 1);
  check(rel + ': no FAQPage, HowTo or JobPosting markup', !/"@type"\s*:\s*"(?:FAQPage|HowTo|JobPosting)"/.test(html));
  var ids = {};
  read(o.script).replace(/(?:\bel|getElementById)\('([A-Za-z0-9_-]+)'\)/g, function (m, id) { ids[id] = 1; return m; });
  Object.keys(ids).forEach(function (id) {
    check(rel + ': has #' + id + ', which ' + o.script + ' uses', html.indexOf('id="' + id + '"') !== -1);
  });
  var lib = html.indexOf('<script src="/js/join-tools.js" defer></script>');
  var own = html.indexOf('<script src="/' + o.script + '" defer></script>');
  check(rel + ': loads js/join-tools.js before ' + o.script, lib !== -1 && own > lib);
  check(rel + ': one inline call block after the results', (html.match(/data-rec-call="tool-result"/g) || []).length === 1);
  // Same number on every tel: link, shown as dialled. (No number is written here:
  // scripts/dgp/test_phone_consistency.py keeps phone literals out of scripts/.)
  var dialled = {};
  html.replace(/<a\b[^>]*href="tel:([^"]*)"[^>]*>([\s\S]*?)<\/a>/g, function (m, num, text) {
    var d = /^\+1(\d{10})$/.exec(num);
    var shown = d ? '(' + d[1].slice(0, 3) + ') ' + d[1].slice(3, 6) + '-' + d[1].slice(6) : '?';
    dialled[num] = 1;
    check(rel + ': tel link shows the number it dials', text.replace(/<[^>]+>/g, '').indexOf(shown) !== -1, num + ' ' + text);
    return m;
  });
  check(rel + ': every tel link dials the same number', Object.keys(dialled).length === 1, Object.keys(dialled).join(', '));
  o.ctas.forEach(function (label) {
    check(rel + ': link data-rec-cta="' + label + '"', html.indexOf('data-rec-cta="' + label + '"') !== -1);
  });
}

var NEW_AGENTS = 'join/new-agents/index.html';
var naHtml = read(NEW_AGENTS);
var naRows = feeRows(naHtml);
var pageSchedule = T.scheduleFrom(naRows, null);
same('planner: page data equals the published schedule', pageSchedule, REFERENCE_SCHEDULE);
runPlanner('planner (page data)', pageSchedule);
naRows.forEach(function (r) {
  var c = Number(r.cents);
  if (r.month) {
    check('month table shows its data: ' + r.fee + ' ' + r.month,
      r.text === T.formatCents(c) || (c % 100 === 0 && r.text === T.formatDollars(c)), r.text + ' vs ' + T.formatCents(c));
  }
  if (r.captured) {
    check('archive capture date before the check date: ' + r.fee, isoDay(r.captured) !== null && r.captured <= r.checked,
      r.captured + ' / ' + r.checked);
  }
});
var naChecked = naRows.map(function (r) { return r.checked; }).sort();
var naStated = /id="fees-checked">Figures checked on <time datetime="([^"]+)">([^<]+)<\/time>/.exec(naHtml);
check(NEW_AGENTS + ': states when its figures were checked', !!naStated);
if (naStated) {
  same(NEW_AGENTS + ': "Figures checked on" is the oldest data-checked', naStated[1], naChecked[0]);
  same(NEW_AGENTS + ': "Figures checked on" text matches its datetime', naStated[2], longDate(naStated[1]));
}
check(NEW_AGENTS + ': planner heading', naHtml.indexOf('<h2 id="first-year-planner">Plan your own first year</h2>') !== -1);
check('join/questions-to-ask-a-brokerage/index.html exists', exists('join/questions-to-ask-a-brokerage/index.html'));
check(NEW_AGENTS + ': planner result links to the questions page',
  naHtml.indexOf('<a href="/join/questions-to-ask-a-brokerage/" data-rec-cta="planner-to-questions">') !== -1);
check(NEW_AGENTS + ': keeps its #questions-to-ask section', naHtml.indexOf('id="questions-to-ask"') !== -1);
check(NEW_AGENTS + ': the fixed $1,136 floor is gone', !/\$1,136|\$1,111|\$225\b/.test(naHtml));
check(NEW_AGENTS + ': worked examples match the planner', naHtml.indexOf('<strong>$967.50</strong>') !== -1 &&
  naHtml.indexOf('<strong>$933.33</strong>') !== -1);
naHtml.replace(/<input\b[^>]*\sdata-freq="([^"]*)"[^>]*>/g, function (tag, freq) {
  check(NEW_AGENTS + ': amount field frequency ' + freq, /^(?:once|month|year)$/.test(freq), tag);
  check(NEW_AGENTS + ': amount field has a list name', /\sdata-item="[^"]+"/.test(tag), tag);
  return tag;
});
toolPage(NEW_AGENTS, naHtml, {
  tool: 'fyp-tool', form: 'fyp-form', script: 'js/first-year-planner.js', ctas: ['planner-to-contact', 'planner-to-questions']
});

/* ----------------------------------------------- calculator page */

var CALC = 'join/commission-calculator/index.html';
var calcHtml = read(CALC);
toolPage(CALC, calcHtml, {
  tool: 'calc-tool', form: 'calc-form', script: 'js/commission-calculator.js',
  ctas: ['calc-to-contact', 'calc-to-questions', 'calc-to-planner']
});
check(CALC + ': links to the questions page',
  calcHtml.indexOf('<a href="/join/questions-to-ask-a-brokerage/" data-rec-cta="calc-to-questions">') !== -1);
function headStyles(html) { return html.split('</head>')[0].match(/<style>[\s\S]*?<\/style>/g) || []; }
same(CALC + ': tool CSS is the same block as on ' + NEW_AGENTS, headStyles(calcHtml)[1], headStyles(naHtml)[1]);
[1, 2, 3].forEach(function (k) {
  ['legend', 'label', 'share', 'cap', 'fee', 'monthly', 'annual'].forEach(function (f) {
    check(CALC + ': has #calc-a' + k + '-' + f, calcHtml.indexOf(' id="calc-a' + k + '-' + f + '"') !== -1);
  });
  check(CALC + ': arrangement ' + k + (k === 1 ? ' shown' : ' hidden until added'),
    calcHtml.indexOf('<fieldset class="jt-set" id="calc-a' + k + '"' + (k === 1 ? '>' : ' hidden>')) !== -1);
  if (k > 1) check(CALC + ': remove button ' + k, calcHtml.indexOf('data-remove="' + k + '">Remove arrangement ' + k + '<') !== -1);
});
for (var own = 1; own <= 6; own++) {
  check(CALC + ': own cost line ' + own, calcHtml.indexOf(' id="calc-own-label-' + own + '"') !== -1 &&
    calcHtml.indexOf(' id="calc-own-amount-' + own + '"') !== -1);
}
// Exact copy: disclaimers D1-D5, the privacy note, the footnote, the call-to-action lead-in and the closing line.
var CALC_COPY = {
  D1: 'This calculator does arithmetic on numbers you type. It is not an offer, it does not describe Gadura Real Estate&rsquo;s ' +
    'terms or any other brokerage&rsquo;s terms, and it does not predict what you will earn.',
  D2: 'These are estimates before taxes and before any costs you did not enter. Real agreements can include terms this ' +
    'calculator does not model. Read the agreement and ask the brokerage to confirm every figure in writing.',
  D3: 'Nothing here is a promise or guarantee of income, transactions, leads or results, at Gadura Real Estate or anywhere else.',
  D4: 'Gadura Real Estate does not publish commission terms on this website. If you want ours, ask us directly.',
  D5: 'Example only. These numbers are invented to show how the arithmetic works. They are not typical, they are not Gadura ' +
    'Real Estate&rsquo;s terms, and they are not any real brokerage&rsquo;s terms.',
  privacy: 'What you type stays in this browser tab. Nothing is sent to us or anyone else, and nothing is saved.',
  footnote: 'Amounts are rounded to the nearest dollar and percentages to one decimal place, each on its own, so rows may not add up exactly.',
  lead: 'Comparing arrangements is easier with real numbers. We do not publish our terms on this page; ask us directly.',
  closing: 'Questions about this guide, or about joining Gadura?'
};
Object.keys(CALC_COPY).forEach(function (k) {
  check(CALC + ': copy ' + k + ' appears once', calcHtml.split(CALC_COPY[k]).length === 2);
});
var limits = calcHtml.indexOf('<div class="jn-note jt-stack" id="calc-limits">');
check(CALC + ': D2-D4 sit in the always-visible limits note', limits !== -1 && ['D2', 'D3', 'D4'].every(function (k) {
  var at = calcHtml.indexOf(CALC_COPY[k]);
  return at > limits && at < calcHtml.indexOf('id="calc-cta"');
}));
check(CALC + ': D1 sits before the tool', calcHtml.indexOf(CALC_COPY.D1) < calcHtml.indexOf('id="calc-tool"'));
check(CALC + ': example banner hidden until the example is shown', calcHtml.indexOf('<p class="jt-banner" id="calc-banner" hidden>' + CALC_COPY.D5) !== -1);
var calcText = calcHtml.split('</head>')[1]
  .replace(/<!-- GRE_LEGAL_FOOTER_START -->[\s\S]*?<!-- GRE_LEGAL_FOOTER_END -->/, ' ')
  .replace(/<script\b[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ');
check(CALC + ': no "best", "#1", "top" or "recommended"', !/\bbest\b|#1|\btop\b|recommended/i.test(calcText), calcText.match(/\bbest\b|#1|\btop\b|recommended/gi));
check(CALC + ': "guarantee" only in D3', (calcText.match(/guarantee/gi) || []).length === 1);
// The example lives only in the script, and it is the TC20 set the fixture checks.
var exampleSrc = /var EXAMPLE = (\{[\s\S]*?\});/.exec(read('js/commission-calculator.js'));
check('calculator example defined in the script', !!exampleSrc);
if (exampleSrc) {
  var EX = JSON.parse(exampleSrc[1].replace(/'/g, '"'));
  var tc20 = byId('TC20');
  same('calculator example is the TC20 set', {
    gci: EX['calc-gci'], count: EX['calc-count'], shared: [EX['calc-own-amount-1']],
    arrangements: [1, 2, 3].map(function (k) {
      var a = {};
      ['label', 'share', 'cap', 'fee', 'monthly', 'annual'].forEach(function (f) {
        var v = EX['calc-a' + k + '-' + f];
        if (v !== undefined) a[f === 'label' ? 'name' : f] = v;
      });
      return a;
    })
  }, { gci: tc20.gci, count: tc20.count, shared: tc20.shared, arrangements: tc20.arrangements });
  check('calculator example labels its own cost as an example', /\(example\)$/.test(EX['calc-own-label-1']));
  Object.keys(EX).forEach(function (id) {
    check(CALC + ': example field #' + id + ' exists', calcHtml.indexOf(' id="' + id + '"') !== -1);
  });
  ['Example A', 'Example B', 'Example C', 'Marketing (example)'].forEach(function (v) {
    check(CALC + ': example value only in the script: ' + v, calcHtml.indexOf(v) === -1);
  });
}

/* -------------------------------------------- check-date stamps on every page */

// A "Figures checked on <date>" stamp must not be newer than any check date the page
// states, and a "Figures checked between <month> and <date>" stamp must span them all.
function textOf(html) {
  return (html.split('</head>')[1] || '')
    .replace(/<!-- GRE_LEGAL_FOOTER_START -->[\s\S]*?<!-- GRE_LEGAL_FOOTER_END -->/, ' ')
    .replace(/<script\b[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
}
function checkMentions(text) {
  var out = [];
  var re = new RegExp('\\b(?:[Cc]hecked|[Rr]etrieved|[Rr]ead)(?: on| in)? (?:(\\d{1,2}) )?(' + MONTH_NAMES.join('|') + ') (\\d{4})', 'g');
  text.replace(re, function (m, d, mon, y) {
    var month = y + '-' + String(101 + MONTH_NAMES.indexOf(mon)).slice(1);
    out.push({ text: m, month: month, day: d ? month + '-' + String(100 + Number(d)).slice(1) : null });
    return m;
  });
  return out;
}
var stampedPages = 0;
htmlFiles('join').forEach(function (rel) {
  var html = read(rel);
  var on = /Figures checked on <time datetime="(\d{4}-\d{2}-\d{2})">/.exec(html);
  var between = new RegExp('Figures checked between (' + MONTH_NAMES.join('|') + ') (\\d{4}) and <time datetime="(\\d{4}-\\d{2}-\\d{2})">').exec(html);
  if (!on && !between) return;
  stampedPages += 1;
  var mentions = checkMentions(textOf(html));
  var from = on ? on[1].slice(0, 7) : between[2] + '-' + String(101 + MONTH_NAMES.indexOf(between[1])).slice(1);
  var to = on ? on[1] : between[3];
  check(rel + ': states at least one check date', mentions.length > 0);
  mentions.forEach(function (x) {
    var older = on ? (x.day ? x.day < on[1] : x.month < from) : x.month < from;
    check(rel + ': "' + x.text + '" is not older than the page stamp', !older, 'stamp ' + (on ? on[1] : from + ' to ' + to));
    check(rel + ': "' + x.text + '" is not after the stamp', (x.day || x.month) <= to, 'stamp ends ' + to);
  });
  if (between) {
    check(rel + ': the stamp starts at the oldest stated check', mentions.some(function (x) { return x.month === from; }), from);
  }
});
check('pages with a "Figures checked" stamp', stampedPages === 4, 'found ' + stampedPages);

/* ------------------------------------------- no personal details on GA4 pages */

// A /join/ page that loads GA4 must not ask for personal details (docs/JOIN_EDITING.md,
// Tools): no email, phone or password inputs, no field that can be submitted or
// autofilled with personal details, and no label that asks for them.
var PERSONAL_LABEL = /^name\b|\b(?:your|full|first|last|legal) name\b|e-?mail|\b(?:phone|telephone|mobile|cell) number\b|licen[cs]e number|date of birth|\b(?:home|street|mailing) address\b/i;
var ga4Pages = 0;
htmlFiles('join').forEach(function (rel) {
  var html = read(rel);
  if (html.indexOf('<!-- GRE_GA4_START -->') === -1) return;
  ga4Pages += 1;
  var body = html.split('</head>')[1] || '';
  (body.match(/<(?:input|select|textarea)\b[^>]*>/g) || []).forEach(function (tag) {
    check(rel + ': no email, phone or password input on a GA4 page', !/\stype="(?:email|tel|password)"/i.test(tag), tag);
    check(rel + ': no field with a name attribute on a GA4 page', !/\sname=/i.test(tag), tag);
    check(rel + ': no personal autocomplete on a GA4 page',
      !/\sautocomplete="[^"]*\b(?:name|given-name|family-name|email|tel|street-address|address-line\d|postal-code|bday)\b/i.test(tag), tag);
  });
  (body.match(/<form\b[^>]*>/g) || []).forEach(function (tag) {
    check(rel + ': no form on a GA4 page submits anywhere', !/\saction=/i.test(tag), tag);
  });
  (body.match(/<label\b[^>]*>[\s\S]*?<\/label>/g) || []).forEach(function (tag) {
    var text = tag.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    check(rel + ': no label asks for personal details on a GA4 page: ' + text, !PERSONAL_LABEL.test(text), text);
  });
});
check('GA4 pages found under join/', ga4Pages === 9, 'found ' + ga4Pages);
check('the check would catch a name field', PERSONAL_LABEL.test('Name (optional)') && PERSONAL_LABEL.test('Your email address'));

console.log((failed ? 'FAIL' : 'PASS') + ': ' + passed + ' checks passed, ' + failed + ' failed' +
  ' (calculator cases ' + calcCases.length + ', planner cases ' + plannerCases.length +
  ', pages with dated figures ' + pagesWithFigures.length + ', build date ' + BUILD_DATE + ')');
process.exit(failed ? 1 : 0);
