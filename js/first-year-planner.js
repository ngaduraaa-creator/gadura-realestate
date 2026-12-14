/* First-year expense planner on /join/new-agents/.
   Reads the published fees from the data-* attributes of the fee tables on the
   page (the only copy), adds the amounts the visitor types, and lists what is
   left out. Nothing typed leaves the page: no network requests, no storage, no
   URL changes, no analytics. Arithmetic: js/join-tools.js. */
(function () {
  'use strict';

  var T = window.GaduraJoinTools;
  var tool = document.getElementById('fyp-tool');
  if (!T || !tool || !tool.closest) return;

  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
    'September', 'October', 'November', 'December'];
  var L = T.PLANNER_LIMITS;
  var LIMIT = { once: L.oneTime, month: L.monthly, year: L.annual };
  var FREQ = { once: 'one-time', month: 'per month, \u00d7 12', year: 'per year' };
  var PAID = 'paid by brokerage \u2014 get this in writing';

  function el(id) { return document.getElementById(id); }
  function make(tag, text, cls) {
    var n = document.createElement(tag);
    if (text) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  }
  function each(list, fn) { Array.prototype.forEach.call(list, fn); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function monthText(m) {
    return m === 'other' ? 'the month you chose' : MONTHS[Number(m.slice(5, 7)) - 1] + ' ' + m.slice(0, 4);
  }

  var form = el('fyp-form');
  var select = el('fyp-month');
  var licensed = el('fyp-licensed');
  var libor = el('fyp-libor');
  var liborPaid = el('fyp-libor-paid');
  var onekey = el('fyp-onekey');
  var onekeyPaid = el('fyp-onekey-paid');
  var assoc = el('fyp-assoc');
  var out = el('fyp-out');
  var body = el('fyp-rows');
  var missingList = el('fyp-missing');
  var status = el('fyp-status');
  var summary = el('fyp-errors');
  var summaryList = el('fyp-error-list');
  var amounts = form.querySelectorAll('input[data-freq]');

  var now = new Date();
  var today = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
  var rows = Array.prototype.map.call(document.querySelectorAll('[data-fee][data-cents]'), function (n) {
    return {
      fee: n.getAttribute('data-fee'), month: n.getAttribute('data-month') || '',
      cents: n.getAttribute('data-cents'), validTo: n.getAttribute('data-valid-to') || ''
    };
  });
  var schedule = T.scheduleFrom(rows, today);
  var months = T.plannerMonths(schedule, today.slice(0, 7));
  months.concat('other').forEach(function (m) {
    var o = make('option', m === 'other' ? 'Another month (enter amounts yourself)' : monthText(m));
    o.value = m;
    select.appendChild(o);
  });
  select.value = months.indexOf(today.slice(0, 7)) !== -1 ? today.slice(0, 7) : 'other';

  // Show only the fields that apply; totals change only on "Update my plan".
  function sync() {
    el('fyp-attempts-field').hidden = licensed.checked;
    el('fyp-course-field').hidden = licensed.checked;
    el('fyp-assoc-field').hidden = libor.checked || liborPaid.checked;
    var warn = onekey.checked && !libor.checked && !liborPaid.checked && assoc.value.trim() === '';
    el('fyp-onekey-warn').hidden = !warn;
    onekey.setAttribute('aria-describedby', 'fyp-onekey-hint' + (warn ? ' fyp-onekey-warn' : ''));
  }

  function read() {
    var errors = [];
    var entered = [];
    var blank = [];
    var p = {
      month: select.value, licensing: !licensed.checked, exam_attempts: 0,
      libor: libor.checked, libor_paid_by_brokerage: liborPaid.checked,
      onekey: onekey.checked, onekey_paid_by_brokerage: onekeyPaid.checked,
      one_time: [], monthly: [], annual: [], living_monthly: 0, living_months: 0
    };
    if (p.licensing) {
      var a = T.parseCount(el('fyp-attempts').value, L.attempts);
      if (a.state === 'ok' && a.value > 0) p.exam_attempts = a.value;
      else errors.push(['fyp-attempts', T.plannerMessage('attempts', a.code || 'required')]);
    }
    var lists = { once: p.one_time, month: p.monthly, year: p.annual };
    each(amounts, function (input) {
      if (input.closest('[hidden]')) return;
      var f = input.getAttribute('data-freq');
      var from = input.getAttribute('data-label-from');
      var typed = from ? el(from).value.trim() : '';
      var item = typed || input.getAttribute('data-item');
      var r = T.parseMoney(input.value, LIMIT[f]);
      if (r.state === 'error') errors.push([input.id, T.plannerMessage('amount', r.code, LIMIT[f])]);
      else if (r.state === 'ok') {
        lists[f].push(r.value);
        entered.push([item + ' (' + FREQ[f] + ')', f === 'month' ? 12 * r.value : r.value]);
      } else if (!from || typed) blank.push(item + ' (no amount entered)');
    });
    var lv = T.parseMoney(el('fyp-living').value, L.monthly);
    var mo = T.parseCount(el('fyp-months').value, L.months);
    if (lv.state === 'error') errors.push(['fyp-living', T.plannerMessage('living', lv.code, L.monthly)]);
    else if (lv.state === 'empty' && mo.state === 'ok') errors.push(['fyp-living', T.plannerMessage('living', 'required')]);
    if (mo.state === 'error') errors.push(['fyp-months', T.plannerMessage('months', mo.code)]);
    else if (mo.state === 'empty' && lv.state === 'ok') errors.push(['fyp-months', T.plannerMessage('months', 'required')]);
    var living = lv.state === 'ok' && mo.state === 'ok';
    if (living) {
      p.living_monthly = lv.value;
      p.living_months = mo.value;
    }
    return { p: p, errors: errors, entered: entered, blank: blank, living: living };
  }

  function lineText(l, m) {
    return {
      exam: 'NYS salesperson exam, ' + l.attempts + (l.attempts === 1 ? ' attempt' : ' attempts'),
      application: 'NYS salesperson licence application',
      libor: 'LIBOR total owed for ' + monthText(m),
      'onekey-startup': 'OneKey\u00ae MLS start-up fee',
      'onekey-sub': 'OneKey\u00ae MLS subscriber fee for ' + monthText(m)
    }[l.key];
  }

  function flagText(f, m) {
    return {
      'exam-unpublished': 'NYS salesperson exam fee: not published',
      'application-unpublished': 'NYS salesperson licence application fee: not published',
      'libor-unpublished': 'LIBOR fees for ' + monthText(m) + ': not published',
      'onekey-startup-unpublished': 'OneKey\u00ae MLS start-up fee for ' + monthText(m) + ': not published',
      'onekey-sub-unpublished': 'OneKey\u00ae MLS subscriber fee for ' + monthText(m) + ': not published',
      'libor-paid': 'LIBOR fees and dues: ' + PAID,
      'onekey-paid': 'OneKey\u00ae MLS fees: ' + PAID
    }[f];
  }

  function row(label, cents, cls) {
    var tr = make('tr', '', cls);
    var th = make('th', label);
    th.scope = 'row';
    tr.appendChild(th);
    tr.appendChild(make('td', T.formatCents(cents), 'num'));
    body.appendChild(tr);
  }

  function render(r, announce) {
    var m = r.p.month;
    var plan = T.plan(r.p, schedule);
    body.textContent = '';
    missingList.textContent = '';
    plan.lines.forEach(function (l) { row(lineText(l, m), l.cents); });
    row('Published fees', plan.published, 'jt-sub');
    r.entered.forEach(function (e) { row(e[0], e[1]); });
    row('Costs you entered', plan.entered, 'jt-sub');
    row('Business costs you have accounted for', plan.business_total, 'jt-total');
    if (r.living) {
      var n = r.p.living_months;
      row('Living costs you chose to cover: ' + n + (n === 1 ? ' month' : ' months') + ' at ' +
        T.formatCents(r.p.living_monthly) + ' a month', plan.runway);
      row('Business costs plus living costs you chose to cover', plan.with_runway, 'jt-total');
    }
    var missing = plan.flags.map(function (f) { return flagText(f, m); });
    if (!r.p.libor && r.p.libor_paid_by_brokerage) missing.push('Association dues: ' + PAID);
    missing = missing.concat(r.blank);
    missing.forEach(function (t) { missingList.appendChild(make('li', t)); });
    if (!missing.length) missingList.appendChild(make('li', 'Nothing is left out: every line has an amount.'));
    el('fyp-caption').textContent = 'Your plan for a start in ' + monthText(m) + ', to the cent';
    out.hidden = false;
    if (announce) {
      status.textContent = 'Business costs you have accounted for: ' + T.formatCents(plan.business_total) + '. ' +
        (r.living ? 'With the living costs you chose to cover: ' + T.formatCents(plan.with_runway) + '. ' : '') +
        missing.length + (missing.length === 1 ? ' item is' : ' items are') + ' not included yet.';
    }
  }

  function describedBy(input, ids) {
    if (ids) input.setAttribute('aria-describedby', ids);
    else input.removeAttribute('aria-describedby');
  }

  function clearErrors() {
    summary.hidden = true;
    summaryList.textContent = '';
    each(form.querySelectorAll('.jt-msg'), function (n) { n.parentNode.removeChild(n); });
    each(form.querySelectorAll('[aria-invalid]'), function (input) {
      input.removeAttribute('aria-invalid');
      describedBy(input, (input.getAttribute('aria-describedby') || '').replace(/\s*\S+-error$/, ''));
      input.closest('.jt-field').classList.remove('jt-err');
    });
  }

  function showErrors(errors) {
    errors.forEach(function (e) {
      var input = el(e[0]);
      var field = input.closest('.jt-field');
      var msg = make('span', '', 'jt-msg');
      var link = make('a', e[1]);
      var item = make('li');
      var details = input.closest('details');
      msg.id = e[0] + '-error';
      msg.appendChild(make('span', 'Error: ', 'jt-vh'));
      msg.appendChild(document.createTextNode(e[1]));
      field.insertBefore(msg, input.parentNode === field ? input : input.parentNode);
      field.classList.add('jt-err');
      input.setAttribute('aria-invalid', 'true');
      describedBy(input, ((input.getAttribute('aria-describedby') || '') + ' ' + msg.id).trim());
      link.href = '#' + e[0];
      item.appendChild(link);
      summaryList.appendChild(item);
      if (details) details.open = true;
    });
    summary.hidden = false;
    summary.focus();
  }

  // Error links move focus without writing a fragment into the address bar.
  summaryList.addEventListener('click', function (ev) {
    var link = ev.target.closest('a');
    if (!link) return;
    ev.preventDefault();
    var input = el(link.getAttribute('href').slice(1));
    var label = form.querySelector('label[for="' + input.id + '"]');
    (label || input).scrollIntoView();
    input.focus({ preventScroll: true });
  });

  form.addEventListener('change', sync);
  assoc.addEventListener('input', sync);
  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    clearErrors();
    var r = read();
    if (r.errors.length) {
      out.hidden = true;
      status.textContent = '';
      showErrors(r.errors);
      return;
    }
    render(r, true);
  });

  sync();
  var fallback = el('fyp-fallback');
  if (fallback) fallback.hidden = true;
  tool.hidden = false;
  var first = read();
  if (!first.errors.length) render(first, false);
})();
