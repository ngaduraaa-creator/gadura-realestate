/* Commission calculator on /join/commission-calculator/. Parsing, arithmetic and
   wording: js/join-tools.js. Nothing typed leaves the page: no network requests,
   no storage, no URL changes, no analytics. Names are rendered as text only. */
(function () {
  'use strict';

  var T = window.GaduraJoinTools;
  var tool = document.getElementById('calc-tool');
  if (!T || !tool || !tool.closest) return;

  var F = ['label', 'share', 'cap', 'fee', 'monthly', 'annual'];
  // Invented values, shown only with the "Example only" banner.
  var EXAMPLE = {
    'calc-gci': '90000', 'calc-count': '9', 'calc-own-label-1': 'Marketing (example)', 'calc-own-amount-1': '4000',
    'calc-a1-label': 'Example A', 'calc-a1-share': '70',
    'calc-a2-label': 'Example B', 'calc-a2-share': '85', 'calc-a2-cap': '18000', 'calc-a2-fee': '400', 'calc-a2-monthly': '75',
    'calc-a3-label': 'Example C', 'calc-a3-share': '100', 'calc-a3-fee': '500', 'calc-a3-monthly': '150', 'calc-a3-annual': '600'
  };

  function el(id) { return document.getElementById(id); }
  function make(tag, text, cls) {
    var n = document.createElement(tag);
    if (text) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  }
  function each(list, fn) { Array.prototype.forEach.call(list, fn); }

  var form = el('calc-form');
  var add = el('calc-add');
  var exampleButton = el('calc-example');
  var banner = el('calc-banner');
  var status = el('calc-status');
  var out = el('calc-out');
  var cta = el('calc-cta');
  var summary = el('calc-errors');
  var summaryList = el('calc-error-list');
  var inputs = form.querySelectorAll('input');

  function shown() { return el('calc-a3').hidden ? (el('calc-a2').hidden ? 1 : 2) : 3; }
  function arr(k, f) { return el('calc-a' + k + '-' + f); }

  function read() {
    var a = [];
    var shared = [];
    for (var k = 1; k <= shown(); k++) {
      a.push({ name: arr(k, 'label').value, share: arr(k, 'share').value, cap: arr(k, 'cap').value,
        fee: arr(k, 'fee').value, monthly: arr(k, 'monthly').value, annual: arr(k, 'annual').value });
    }
    for (var i = 1; i <= 6; i++) shared.push(el('calc-own-amount-' + i).value);
    return { gci: el('calc-gci').value, count: el('calc-count').value, shared: shared, arrangements: a };
  }

  // "arr2.cap:decimals" -> calc-a2-cap, "shared3:..." -> calc-own-amount-3, "gci:..." -> calc-gci
  function fieldOf(code) {
    var p = code.split(':')[0];
    var m = /^arr(\d)\.(\w+)$/.exec(p);
    return m ? 'calc-a' + m[1] + '-' + m[2] : /^shared/.test(p) ? 'calc-own-amount-' + p.slice(6) : 'calc-' + p;
  }
  function pos(id) { return Array.prototype.indexOf.call(inputs, el(id)); }

  function refresh() {
    for (var k = 1; k <= 3; k++) el('calc-a' + k + '-legend').textContent = arr(k, 'label').value.trim() || 'Arrangement ' + k;
    add.hidden = shown() === 3;
    var typed = Array.prototype.some.call(inputs, function (n) { return n.value.trim() !== ''; });
    exampleButton.textContent = typed ? 'Replace my numbers with the example' : 'Show an example';
  }

  function hideResults() {
    out.hidden = true;
    cta.hidden = true;
    status.textContent = '';
  }

  function clearField(id) {
    var input = el(id);
    var msg = el(id + '-error');
    var link = summaryList.querySelector('a[href="#' + id + '"]');
    var rest = (input.getAttribute('aria-describedby') || '').replace(/\s*\S+-error$/, '');
    if (msg) msg.parentNode.removeChild(msg);
    if (link) summaryList.removeChild(link.parentNode);
    if (rest) input.setAttribute('aria-describedby', rest); else input.removeAttribute('aria-describedby');
    input.removeAttribute('aria-invalid');
    input.closest('.jt-field').classList.remove('jt-err');
    summary.hidden = !summaryList.children.length;
  }

  function clearErrors() { each(form.querySelectorAll('[aria-invalid]'), function (n) { clearField(n.id); }); }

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
      input.setAttribute('aria-describedby', ((input.getAttribute('aria-describedby') || '') + ' ' + msg.id).trim());
      link.href = '#' + e[0];
      item.appendChild(link);
      summaryList.appendChild(item);
      if (details) details.open = true;
    });
    summary.hidden = false;
    summary.focus();
  }

  function kept(c) { return T.formatDollars(c) + (c < 0 ? ' (shortfall)' : ''); }

  function render(res, input) {
    var rs = res.results;
    var names = T.labels(rs);
    var G = rs[0].cents.gci;
    var E = rs[0].cents.shared_expenses;
    var n = T.parseCount(input.count).value || 0;
    var head = el('calc-head');
    var body = el('calc-rows');
    var notes = el('calc-notices');
    function cell(tag, text, scope, cls) {
      var c = make(tag, text, cls);
      if (scope) c.scope = scope;
      return c;
    }
    // fn returns the cell text, or [text, share of income] for the two total rows.
    function line(label, fn, cls) {
      var tr = make('tr', '', cls);
      tr.appendChild(cell('th', label, 'row'));
      rs.forEach(function (r) {
        var v = [].concat(fn(r));
        var td = tr.appendChild(cell('td', v[0], '', /^[$+\u2212\u2014]/.test(v[0]) ? 'num' : ''));
        if (v[1]) td.appendChild(make('span', v[1], 'jt-pct'));
      });
      body.appendChild(tr);
    }
    function share(r, key) { return G > 0 ? ' (' + r.display[key] + ' of your commission income)' : ''; }
    head.textContent = '';
    body.textContent = '';
    notes.textContent = '';
    head.appendChild(cell('th', 'Item', 'col'));
    names.forEach(function (name) { head.appendChild(cell('th', name, 'col')); });
    line('Brokerage\u2019s share of your commission, before any cap', function (r) { return T.formatDollars(r.cents.split_before_cap); });
    line('Split paid to the brokerage', function (r) { return r.display.split_paid; });
    line('Cap', function (r) { return T.capText(r); });
    line('Per-transaction fees (' + n + ' \u00d7 fee)', function (r) { return r.display.transaction_fees; });
    line('Monthly fees for 12 months', function (r) { return r.display.monthly_fees_x12; });
    line('Other yearly charges', function (r) { return r.display.other_brokerage_charges; });
    line('Total brokerage-related costs', function (r) { return [r.display.brokerage_total, share(r, 'brokerage_cost_rate')]; }, 'jt-sub');
    line('You keep after brokerage-related costs', function (r) {
      return [kept(r.cents.kept_after_brokerage), share(r, 'effective_share')];
    }, 'jt-total');
    if (E > 0) {
      line('Your own business costs', function () { return T.formatDollars(E); });
      line('You keep after all the costs you entered', function (r) { return kept(r.cents.kept_after_all); });
    }
    if (rs.length > 1) line('Difference from ' + names[0], function (r) { return r.display.diff_vs_arrangement_1; });
    el('calc-caption').textContent = 'What you would keep under each arrangement, for ' + T.formatDollars(G) +
      ' of commission income and ' + n + (n === 1 ? ' transaction' : ' transactions');
    res.notices.forEach(function (code) {
      var m = /^arr(\d)/.exec(code);
      var i = m ? rs.map(function (r) { return r.arrangement; }).indexOf(Number(m[1])) : -1;
      notes.appendChild(make('li', (i < 0 ? '' : names[i] + ': ') + T.noticeText(code)));
    });
    T.skippedArrangements(input).forEach(function (k) { notes.appendChild(make('li', T.emptyText(k))); });
    out.hidden = false;
    cta.hidden = false;
    status.textContent = T.statusText(res);
  }

  function calculate() {
    clearErrors();
    var input = read();
    var res = T.calculate(input);
    if (!res.errors) return render(res, input);
    hideResults();
    showErrors(res.errors.map(function (code) {
      return [fieldOf(code), T.errorMessage(code, T.feeArrangementName(input))];
    }).sort(function (a, b) { return pos(a[0]) - pos(b[0]); }));
  }

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    calculate();
  });

  form.addEventListener('input', function () {
    banner.hidden = true;
    refresh();
  });

  // A field in error is checked again when it changes; the results wait for "Calculate".
  form.addEventListener('change', function (ev) {
    var id = ev.target.id;
    if (ev.target.getAttribute('aria-invalid') !== 'true') return;
    var still = (T.calculate(read()).errors || []).some(function (code) { return fieldOf(code) === id; });
    if (!still) clearField(id);
  });

  add.addEventListener('click', function () {
    var k = shown() + 1;
    el('calc-a' + k).hidden = false;
    refresh();
    arr(k, 'label').focus();
  });

  // Removing an arrangement moves the later ones up, so they stay numbered 1, 2, 3.
  form.addEventListener('click', function (ev) {
    var button = ev.target.closest('[data-remove]');
    if (!button) return;
    var m = shown();
    for (var k = Number(button.getAttribute('data-remove')); k <= m; k++) {
      F.forEach(function (f) {
        if (arr(k, f).getAttribute('aria-invalid')) clearField(arr(k, f).id);
        arr(k, f).value = k < m ? arr(k + 1, f).value : '';
      });
    }
    el('calc-a' + m).hidden = true;
    banner.hidden = true;
    hideResults();
    refresh();
    add.focus();
  });

  exampleButton.addEventListener('click', function () {
    each(inputs, function (n) { n.value = EXAMPLE[n.id] || ''; });
    el('calc-a2').hidden = false;
    el('calc-a3').hidden = false;
    el('calc-own').open = true;
    refresh();
    calculate();
    banner.hidden = false;
  });

  el('calc-clear').addEventListener('click', function () {
    clearErrors();
    each(inputs, function (n) { n.value = ''; });
    el('calc-a2').hidden = true;
    el('calc-a3').hidden = true;
    banner.hidden = true;
    hideResults();
    refresh();
    el('calc-gci').focus();
  });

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

  refresh();
  var fallback = el('calc-fallback');
  if (fallback) fallback.hidden = true;
  tool.hidden = false;
})();
