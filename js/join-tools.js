/* Arithmetic for the /join/ commission calculator and first-year planner.
   Pure functions: no DOM, network or storage. Money is integer cents, shares
   are basis points (1% = 100); roundDiv is the only rounding step.
   Tested by scripts/test_join_tools.js. */
(function (root) {
  'use strict';

  var LIMITS = { gci: 1e10, cap: 1e10, fee: 1e8, monthly: 1e8, annual: 1e9, shared: 1e9, count: 1000 };
  var PLANNER_LIMITS = { oneTime: 1e9, monthly: 1e8, annual: 1e9, months: 120, attempts: 10 };
  var MONEY = ['cap', 'fee', 'monthly', 'annual'];
  var SHOWN = ['split_paid', 'transaction_fees', 'monthly_fees_x12', 'other_brokerage_charges',
    'brokerage_total', 'kept_after_brokerage', 'kept_after_all'];
  var MINUS = '\u2212';
  var DASH = '\u2014';
  var EMPTY = { state: 'empty' };
  var SCALE = { 2: [100, 1], 3: [1e5, 100], 6: [1e8, 100] }; // cents per unit, per padded decimal
  var NF = typeof Intl === 'object' ? new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }) : null;
  var MSG = {
    'gci:required': 'Enter your expected gross commission income for the year.',
    'share:required': 'Enter the share of each commission you would keep, for example 70.',
    'share:decimals': 'Use no more than 2 decimal places, for example 72.5.',
    'share:not_a_number': 'Enter a percentage, for example 70 or 72.5.',
    'share:split_format': 'Enter only the share you would keep, for example 70 (not 70/30).',
    'share:over_100': 'Your share must be between 0 and 100.',
    'count:not_a_number': 'Enter a whole number, for example 8.',
    'count:not_whole': 'Enter a whole number of transactions, for example 8.',
    'count:too_large': 'Enter 1,000 transactions or fewer.',
    negative: 'Enter 0 or more.',
    comma_decimal: 'Use a dot for cents, for example 85000.50.',
    decimals: 'Too many decimal places. Enter it like 85000.50 or 92.5k.',
    not_a_number: 'Enter a number, for example 85000 or 85k.'
  };

  function err(code) { return { state: 'error', code: code }; }
  function ok(value) { return { state: 'ok', value: value }; }
  function str(raw) { return String(raw == null ? '' : raw).trim(); }
  function safe(n) { return Math.floor(n) === n && Math.abs(n) <= 9007199254740991; }
  function val(p) { return p.state === 'ok' ? p.value : 0; }
  function sum(list) { var t = 0; (list || []).forEach(function (x) { t += x; }); return t; }
  function has(map, key) { return Object.prototype.hasOwnProperty.call(map, key); }

  // Nearest integer, halves away from zero; b > 0.
  function roundDiv(a, b) {
    var q = Math.floor((2 * Math.abs(a) + b) / (2 * b));
    return a < 0 ? -q : q;
  }

  // Digit grouping: a space between two digits counts as a comma, and commas must
  // form thousands groups (85,000) or lakh-style groups (8,50,000). Returns the
  // string with the grouping removed, or null when the grouping is not valid.
  function ungroup(raw, groups) {
    var s = raw.replace(/(\d)\s+(?=\d)/g, '$1,').replace(/\s/g, '');
    var whole = s.replace(/[^\d,].*$/, '');
    if (whole.indexOf(',') !== -1 && !groups.test(whole)) return null;
    return whole.replace(/,/g, '') + s.slice(whole.length);
  }
  var GROUPS = /^\d{1,3}(,\d{3})+$|^\d{1,2}(,\d{2})*,\d{3}$/;
  var THOUSANDS = /^\d{1,3}(,\d{3})+$/;

  function parseMoney(raw, max) {
    var t = str(raw).toLowerCase();
    if (t === '') return EMPTY;
    // A currency sign or code may only come first, and a currency word only last.
    // Anything else among the digits is an error, never silently dropped.
    var s = t.replace(/^(\$|usd)/, '').replace(/(\$|usd|dollars?)$/, '').trim();
    if (/^[-\u2212]/.test(s)) return err('negative');
    if (/,\d{1,2}$/.test(s.replace(/\s/g, ''))) return err('comma_decimal');
    var plain = ungroup(s, GROUPS);
    var m = plain === null ? null : /^(\d+)(?:\.(\d+))?(k|thousand|m|mil|million)?$/.exec(plain);
    if (!m) return err('not_a_number');
    var frac = m[2] || '';
    var dp = !m[3] ? 2 : m[3] === 'k' || m[3] === 'thousand' ? 3 : 6;
    var whole = m[1].replace(/^0+(?=\d)/, '');
    if (frac.length > dp) return err('decimals');
    if (whole.length > 9) return err('too_large');
    var cents = Number(whole) * SCALE[dp][0] + Number((frac + '00000').slice(0, dp)) * SCALE[dp][1];
    return !safe(cents) || cents > max ? err('too_large') : ok(cents);
  }

  function parsePercent(raw) {
    var t = str(raw);
    if (t === '') return EMPTY;
    if (t.indexOf('/') !== -1) return err('split_format');
    // The percent sign or word may only come last; a space between digits is an error.
    var s = t.toLowerCase().replace(/(%|percent)$/, '').trim();
    if (/\d\s+\d/.test(s)) return err('not_a_number');
    s = s.replace(/\s/g, '');
    if (/^[-\u2212]/.test(s)) return err('negative');
    if (/^\d+\.\d{3,}$/.test(s)) return err('decimals');
    if (!/^\d{1,3}(\.\d{1,2})?$/.test(s)) return err('not_a_number');
    var p = s.split('.');
    var bp = Number(p[0]) * 100 + Number(((p[1] || '') + '00').slice(0, 2));
    return bp > 10000 ? err('over_100') : ok(bp);
  }

  function parseCount(raw, max) {
    var t = str(raw);
    if (t === '') return EMPTY;
    var s = ungroup(t, THOUSANDS);
    if (s === null) return err('not_a_number');
    if (/^\d+\.\d*$/.test(s)) return err('not_whole');
    if (/^[-\u2212]/.test(s)) return err('negative');
    if (!/^\d+$/.test(s)) return err('not_a_number');
    return Number(s) > (max || LIMITS.count) ? err('too_large') : ok(Number(s));
  }

  function group(n) { return NF ? NF.format(n) : String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function formatDollars(cents) {
    var d = roundDiv(cents, 100);
    return (d < 0 ? MINUS : '') + '$' + group(Math.abs(d));
  }
  function formatCents(cents) {
    var a = Math.abs(cents);
    return (cents < 0 ? MINUS : '') + '$' + group(Math.floor(a / 100)) + '.' + String(100 + a % 100).slice(1);
  }
  function formatPercentTenths(t) {
    if (t === null || t === undefined) return DASH;
    var a = Math.abs(t);
    return (t < 0 ? MINUS : '') + Math.floor(a / 10) + '.' + (a % 10) + '%';
  }
  function formatDiff(c) { return c > 0 ? '+' + formatDollars(c) : c < 0 ? formatDollars(c) : '$0'; }

  /* ------------------------------------------------ commission calculator */

  function inUse(a, k) {
    return k === 0 || ['share'].concat(MONEY).some(function (f) { return str(a[f]) !== ''; });
  }
  function nameOf(a, k) { return str(a.name) || 'Arrangement ' + (k + 1); }

  // Arrangements 2 and 3 that are shown but blank (numbered from 1); they are left out.
  function skippedArrangements(input) {
    var out = [];
    (input.arrangements || []).forEach(function (a, k) { if (!inUse(a, k)) out.push(k + 1); });
    return out;
  }

  // The arrangement named in the "required_for_fee" message: the first with a fee above $0.
  function feeArrangementName(input) {
    var arr = input.arrangements || [];
    for (var k = 0; k < arr.length; k++) {
      if (inUse(arr[k], k) && val(parseMoney(arr[k].fee, LIMITS.fee)) > 0) return nameOf(arr[k], k);
    }
    return 'An arrangement';
  }

  // input: {gci, count, shared: [], arrangements: [{name, share, cap, fee, monthly, annual}]}, all as typed.
  function calculate(input) {
    var errors = [];
    var used = [];
    var shared = 0;
    var anyFee = false;
    var g = parseMoney(input.gci, LIMITS.gci);
    var n = parseCount(input.count);
    if (g.state !== 'ok') errors.push('gci:' + (g.code || 'required'));
    if (n.state === 'error') errors.push('count:' + n.code);
    (input.shared || []).forEach(function (line, i) {
      var p = parseMoney(line, LIMITS.shared);
      if (p.state === 'error') errors.push('shared' + (i + 1) + ':' + p.code);
      shared += val(p);
    });
    (input.arrangements || []).forEach(function (a, k) {
      if (!inUse(a, k)) return;
      var label = 'arr' + (k + 1);
      var share = parsePercent(a.share);
      var f = {};
      if (share.state !== 'ok') errors.push(label + '.share:' + (share.code || 'required'));
      MONEY.forEach(function (key) {
        f[key] = parseMoney(a[key], LIMITS[key]);
        if (f[key].state === 'error') errors.push(label + '.' + key + ':' + f[key].code);
      });
      if (val(f.fee) > 0) anyFee = true;
      used.push({ k: k + 1, name: nameOf(a, k), s: share.value, f: f });
    });
    if (anyFee && n.state === 'empty') errors.push('count:required_for_fee');
    if (errors.length) return { errors: errors };

    var G = g.value;
    var N = val(n);
    var notices = G > 0 && N === 0 && anyFee ? ['gci_with_zero_transactions'] : [];
    var base = null;
    var results = [];
    for (var i = 0; i < used.length; i++) {
      var u = used[i];
      var s = u.s;
      var cap = u.f.cap.state === 'ok' ? u.f.cap.value : null;
      var bRaw = roundDiv(G * (10000 - s), 10000);
      var status = s === 10000 ? 'not_applicable' : cap === null ? 'none' : cap === 0 ? 'zero_cap'
        : bRaw >= cap ? 'reached' : 'not_reached';
      var B = status === 'reached' ? cap : status === 'none' || status === 'not_reached' ? bRaw : 0;
      if (status === 'not_applicable' && cap !== null) notices.push('arr' + u.k + ':cap_ignored_at_100');
      if (status === 'zero_cap') notices.push('arr' + u.k + ':zero_cap');
      var threshold = cap && s < 10000 ? roundDiv(cap * 10000, 10000 - s) : null;
      var c = {
        gci: G, split_before_cap: bRaw, split_paid: B, transaction_fees: N * val(u.f.fee),
        monthly_fees_x12: 12 * val(u.f.monthly), other_brokerage_charges: val(u.f.annual)
      };
      var K = B + c.transaction_fees + c.monthly_fees_x12 + c.other_brokerage_charges;
      var R = G - K;
      if (![G * (10000 - s), K, R, R - shared, R * 1000, K * 1000].every(safe)) return { errors: ['gci:too_large'] };
      if (base === null) base = R;
      c.brokerage_total = K;
      c.kept_after_brokerage = R;
      c.shared_expenses = shared;
      c.kept_after_all = R - shared;
      c.cap_threshold_gci = threshold;
      c.diff_vs_arrangement_1 = i ? R - base : null;
      var d = {};
      SHOWN.forEach(function (key) { d[key] = formatDollars(c[key]); });
      d.effective_share = formatPercentTenths(G > 0 ? roundDiv(R * 1000, G) : null);
      d.brokerage_cost_rate = formatPercentTenths(G > 0 ? roundDiv(K * 1000, G) : null);
      d.cap_status = status;
      d.cap_threshold_gci = threshold === null ? DASH : formatDollars(threshold);
      d.diff_vs_arrangement_1 = i ? formatDiff(R - base) : DASH;
      results.push({ arrangement: u.k, name: u.name, cents: c, display: d });
    }
    return { results: results, notices: notices };
  }

  // Column and sentence labels; a repeated name becomes "Arrangement k (name)".
  function labels(results) {
    return results.map(function (r) {
      var dup = results.filter(function (x) { return x.name === r.name; }).length > 1;
      return dup ? 'Arrangement ' + r.arrangement + ' (' + r.name + ')' : r.name;
    });
  }

  function statusText(out) {
    // With $0 of income and no costs anywhere there is nothing to compare.
    if (out.results.every(function (r) { return r.cents.gci === 0 && r.cents.brokerage_total === 0; })) {
      return 'Enter commission income above $0 to see a comparison.';
    }
    var names = labels(out.results);
    var parts = [];
    out.results.forEach(function (r, i) {
      var R = r.cents.kept_after_brokerage;
      var D = r.cents.diff_vs_arrangement_1;
      parts.push(names[i] + (R > 0 ? ': you would keep about ' + r.display.kept_after_brokerage + ' of ' +
        formatDollars(r.cents.gci) + ' after brokerage costs (' + r.display.effective_share + ').'
        : R < 0 ? ': brokerage costs would be about ' + formatDollars(-R) + ' more than your commission income.'
          : r.cents.brokerage_total > 0 ? ': brokerage costs would equal your commission income.'
            : ': $0 of commission income and no brokerage costs.'));
      if (i) {
        parts.push(D ? 'That is about ' + formatDollars(Math.abs(D)) + (D > 0 ? ' more' : ' less') + ' than ' + names[0] + '.'
          : 'That is the same as ' + names[0] + '.');
      }
    });
    return parts.join(' ');
  }

  function capText(r) {
    var t = r.display.cap_threshold_gci;
    return {
      reached: 'Cap reached at about ' + t + ' of commission income.',
      not_reached: 'Cap not reached. You would reach it at about ' + t + ' of commission income.',
      zero_cap: 'Cap of $0: no split paid',
      not_applicable: 'Not applicable: you keep 100%'
    }[r.display.cap_status] || 'No cap entered';
  }

  function noticeText(code) {
    return /zero_cap$/.test(code) ? 'A cap of $0 means you pay no split at all. If there is no cap, leave the cap blank.'
      : /cap_ignored_at_100$/.test(code) ? 'A cap has no effect when you keep 100%.'
        : 'You entered commission income but 0 transactions, so no per-transaction fees are counted.';
  }
  function emptyText(k) { return 'Arrangement ' + k + ' is empty and was left out.'; }

  function amountMessage(code, max) {
    return code === 'too_large' ? 'Enter an amount up to ' + formatDollars(max) + '.' : MSG[code] || '';
  }

  // code as calculate() returns it: "gci:required", "arr2.share:over_100", "shared3:decimals" ...
  function errorMessage(code, feeName) {
    var p = code.split(':');
    var kind = /^shared/.test(p[0]) ? 'shared' : p[0].split('.').pop();
    if (p[1] === 'required_for_fee') {
      return 'Enter how many transactions you expect. ' + feeName + ' charges a fee per transaction.';
    }
    return MSG[kind + ':' + p[1]] || amountMessage(p[1], LIMITS[kind]);
  }

  /* ---------------------------------------------------- first-year planner */

  var BY_MONTH = { libor: 'libor', 'onekey-sub': 'onekeySub', 'onekey-startup': 'onekeyStartup' };

  /* rows: [{fee, month, cents, validTo}] from the data-* attributes of the page's fee
     tables. A row whose validTo is before today is not used: that amount is left
     for the visitor to enter. Dates are ISO strings. */
  function scheduleFrom(rows, today) {
    var s = { exam: null, application: null, libor: {}, onekeySub: {}, onekeyStartup: {} };
    rows.forEach(function (r) {
      if (!/^\d+$/.test(r.cents) || (r.validTo && today && r.validTo < today)) return;
      if (r.month && BY_MONTH[r.fee]) s[BY_MONTH[r.fee]][r.month] = Number(r.cents);
      else if (!r.month && r.fee === 'dos-exam') s.exam = Number(r.cents);
      else if (!r.month && r.fee === 'dos-application') s.application = Number(r.cents);
    });
    return s;
  }

  // Start months offered: every month with a published figure, from thisMonth on.
  function plannerMonths(schedule, thisMonth) {
    var seen = {};
    ['libor', 'onekeySub', 'onekeyStartup'].forEach(function (k) {
      Object.keys(schedule[k]).forEach(function (m) { if (m >= thisMonth) seen[m] = 1; });
    });
    return Object.keys(seen).sort();
  }

  /* p: {month, licensing, exam_attempts, libor, libor_paid_by_brokerage, onekey,
     onekey_paid_by_brokerage, one_time[], monthly[], annual[], living_monthly, living_months} */
  function plan(p, sch) {
    var lines = [];
    var flags = [];
    function line(key, map, unpublished) {
      if (has(map, p.month)) lines.push({ key: key, cents: map[p.month] }); else flags.push(unpublished);
    }
    if (p.licensing) {
      if (sch.exam === null) flags.push('exam-unpublished');
      else lines.push({ key: 'exam', attempts: p.exam_attempts, cents: sch.exam * p.exam_attempts });
      if (sch.application === null) flags.push('application-unpublished');
      else lines.push({ key: 'application', cents: sch.application });
    }
    if (p.libor) {
      if (p.libor_paid_by_brokerage) flags.push('libor-paid'); else line('libor', sch.libor, 'libor-unpublished');
    }
    if (p.onekey && p.onekey_paid_by_brokerage) flags.push('onekey-paid');
    else if (p.onekey) {
      line('onekey-startup', sch.onekeyStartup, 'onekey-startup-unpublished');
      line('onekey-sub', sch.onekeySub, 'onekey-sub-unpublished');
    }
    var published = sum(lines.map(function (l) { return l.cents; }));
    var entered = sum(p.one_time) + 12 * sum(p.monthly) + sum(p.annual);
    var runway = (p.living_monthly || 0) * (p.living_months || 0);
    return {
      lines: lines, flags: flags, published: published, entered: entered,
      business_total: published + entered, runway: runway, with_runway: published + entered + runway
    };
  }

  // kind: attempts, months, living or amount (max = that field's limit in cents).
  function plannerMessage(kind, code, max) {
    if (kind === 'attempts') {
      return code === 'too_large' ? 'Enter 10 attempts or fewer.'
        : "Enter how many times you expect to sit the exam (1 or more), or tick 'I am already licensed'.";
    }
    if (kind === 'months') {
      return code === 'too_large' ? 'Enter 120 months or fewer.' : code === 'negative' ? MSG.negative
        : code === 'required' ? 'Enter how many months of living costs you want to cover.'
          : 'Enter a whole number of months, for example 6.';
    }
    return code === 'required' ? 'Enter your living costs per month.' : amountMessage(code, max);
  }

  var api = {
    LIMITS: LIMITS, PLANNER_LIMITS: PLANNER_LIMITS, roundDiv: roundDiv, parseMoney: parseMoney,
    parsePercent: parsePercent, parseCount: parseCount, formatDollars: formatDollars, formatCents: formatCents,
    formatPercentTenths: formatPercentTenths, formatDiff: formatDiff, calculate: calculate,
    skippedArrangements: skippedArrangements, feeArrangementName: feeArrangementName, labels: labels,
    statusText: statusText, capText: capText, noticeText: noticeText, emptyText: emptyText,
    errorMessage: errorMessage, amountMessage: amountMessage, scheduleFrom: scheduleFrom,
    plannerMonths: plannerMonths, plan: plan, plannerMessage: plannerMessage
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.GaduraJoinTools = api;
})(this);
