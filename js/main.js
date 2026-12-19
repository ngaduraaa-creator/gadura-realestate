/* =========================================================
   GADURA REAL ESTATE — MAIN JS
   ========================================================= */

/* ---- MOBILE NAV ---- */
/* js/mobile-nav.js carries this same block for pages that do not load main.js; keep the two identical. */
(function(){
  if (window.__greMobileNav) return;
  var ham = document.querySelector('.hamburger');
  if (!ham) return;
  // Menu: the .mobile-nav overlay if the page has one, else the header <nav id="nav">, else the element the
  // hamburger's aria-controls names. css/style.css collapses #nav at <=768px only when scripting is enabled,
  // so with JavaScript off the header links stay inline.
  var overlay = document.querySelector('.mobile-nav');
  var ctl = ham.getAttribute('aria-controls');
  var menu = overlay || document.getElementById('nav') || (ctl ? document.getElementById(ctl) : null);
  if (!menu) return;
  // css/style.css failsafe: if this script arrives after the 8s fallback has already shown the header links inline
  // and hidden the hamburger, leave the page in that state instead of collapsing it again.
  if (getComputedStyle(document.documentElement).getPropertyValue('--gre-nav-failsafe').trim()) return;
  window.__greMobileNav = true;
  var header = ham.closest ? ham.closest('header') : null;
  var closeBtn = menu.querySelector('.mobile-close');
  var FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  var mq = window.matchMedia ? window.matchMedia('(max-width: 768px)') : null;
  function isOpen(){ return menu.classList.contains('open') || menu.classList.contains('is-open'); }
  function place(open){ // fit the open menu between the header and the bottom of the screen
    var s = menu.style, vh = window.visualViewport ? window.visualViewport.height : document.documentElement.clientHeight;
    if (!open) { if (overlay) { s.top = s.bottom = s.height = ''; } else { s.maxHeight = ''; } return; }
    if (overlay) { // starts below the header, so the hamburger stays visible as a close control
      var t = header ? Math.max(0, Math.round(header.getBoundingClientRect().bottom)) : 0;
      s.top = t + 'px'; s.bottom = 'auto'; s.height = Math.max(0, Math.round(vh - t)) + 'px';
    } else if (getComputedStyle(menu).overflowY !== 'visible') {
      s.maxHeight = Math.max(160, Math.round(vh - menu.getBoundingClientRect().top)) + 'px';
    }
  }
  function focusables(){ // hamburger first, then the menu's visible controls
    var list = [ham];
    Array.prototype.forEach.call(menu.querySelectorAll(FOCUSABLE), function(el){ if (el.getClientRects().length) list.push(el); });
    return list;
  }
  function setNav(open, refocus){
    menu.classList.toggle('open', open);
    if (!open) menu.classList.remove('is-open'); // some pages' own inline script also toggles .is-open
    place(open);
    if (overlay) document.body.style.overflow = open ? 'hidden' : '';
    document.documentElement.classList.toggle('nav-open', open); // css lifts a header that contains the overlay
    ham.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) { var first = menu.querySelector('a[href]'); if (first) first.focus({ preventScroll: true }); }
    else if (refocus) ham.focus({ preventScroll: true });
  }
  if (menu.id) ham.setAttribute('aria-controls', menu.id);
  ham.setAttribute('aria-expanded', isOpen() ? 'true' : 'false');
  document.documentElement.classList.add('nav-js');
  // Capture phase: read the state before any page-level click handler on the button has changed it.
  var wasOpen = false;
  document.addEventListener('click', function(e){ if (ham.contains(e.target)) wasOpen = isOpen(); }, true);
  ham.addEventListener('click', function(){ setNav(!wasOpen, true); });
  if (closeBtn) closeBtn.addEventListener('click', function(){ setNav(false, true); });
  document.addEventListener('click', function(e){ // a tap outside the menu, or on one of its links, closes it
    if (!isOpen() || ham.contains(e.target) || (closeBtn && closeBtn.contains(e.target))) return;
    var link = e.target.closest ? e.target.closest('a[href]') : null;
    if (!menu.contains(e.target) || (link && menu.contains(link))) setNav(false, false);
  });
  document.addEventListener('keydown', function(e){
    if (!isOpen()) return;
    if (e.key === 'Escape' || e.key === 'Esc') { setNav(false, true); return; }
    if (e.key !== 'Tab') return;
    var list = focusables(), n = list.length, i = list.indexOf(document.activeElement);
    e.preventDefault(); // keep keyboard focus inside the open menu
    list[i < 0 ? (e.shiftKey ? n - 1 : 0) : (i + (e.shiftKey ? n - 1 : 1)) % n].focus();
  });
  window.addEventListener('resize', function(){ if (isOpen()) { if (mq && !mq.matches) setNav(false, false); else place(true); } });
})();

/* ---- FORM OUTCOME (shared by the forms below) ----
   The form service accepting a request is not proof that it reached an inbox,
   so success copy says only that the request was submitted to the form service.
   Any non-ok response, unaccepted body, network error or timeout shows a visible
   error. The phone and email offered as alternatives are read from the contact
   links this page already displays; nothing here hardcodes contact details. */
var greForm = (function(){
  var TIMEOUT_MS = 15000;
  var PHONE_RE = /\(?\d{3}\)?[\s.\-]?\d{3}[\s.\-]?\d{4}/;
  /* Wording: Spanish on pages marked lang="es", English everywhere else. */
  var T = /^es\b/i.test(document.documentElement.getAttribute('lang') || '') ? {
    sending: 'Enviando\u2026',
    ok: 'Su solicitud fue enviada a nuestro servicio de formularios.',
    okNote: 'Esto no confirma que haya llegado a nuestra oficina.',
    okAlt: 'Si prefiere hablar ahora, o si no recibe respuesta,',
    fail: 'No pudimos confirmar que su solicitud se haya enviado.',
    failAlt: 'Int\u00e9ntelo de nuevo, o',
    call: 'llame al ', or: ' o ', email: 'escriba a ', use: 'use nuestra ', page: 'p\u00e1gina de contacto'
  } : {
    sending: 'Sending\u2026',
    ok: 'Your request was submitted to our form service.',
    okNote: 'This does not confirm that it has reached our office.',
    okAlt: 'If you would rather talk now, or you do not hear back,',
    fail: 'We could not confirm that your request was submitted.',
    failAlt: 'Please try again, or',
    call: 'call ', or: ' or ', email: 'email ', use: 'use our ', page: 'contact page'
  };
  function pageContacts(form){
    var out = {}, i, a, m, addr;
    var tels = document.querySelectorAll('a[href^="tel:"]');
    for (i = 0; i < tels.length && !out.tel; i++){
      a = tels[i];
      if (form.contains(a)) continue;
      m = (a.textContent || '').match(PHONE_RE);
      if (m && (a.getAttribute('href') || '').replace(/\D/g, '').slice(-10) === m[0].replace(/\D/g, '').slice(-10)) {
        out.tel = { href: a.getAttribute('href'), text: m[0] };
      }
    }
    var mails = document.querySelectorAll('a[href^="mailto:"]');
    for (i = 0; i < mails.length && !out.mail; i++){
      a = mails[i];
      if (form.contains(a)) continue;
      addr = (a.getAttribute('href') || '').slice(7).split('?')[0];
      if (addr && (a.textContent || '').toLowerCase().indexOf(addr.toLowerCase()) !== -1) {
        out.mail = { href: 'mailto:' + addr, text: addr };
      }
    }
    return out;
  }
  function link(href, text){ var a = document.createElement('a'); a.href = href; a.textContent = text; return a; }
  function text(s){ return document.createTextNode(s); }
  function altLine(c, lead){
    var p = document.createElement('p');
    p.appendChild(text(lead + ' '));
    if (c.tel) { p.appendChild(text(T.call)); p.appendChild(link(c.tel.href, c.tel.text)); }
    if (c.tel && c.mail) p.appendChild(text(T.or));
    if (c.mail) { p.appendChild(text(T.email)); p.appendChild(link(c.mail.href, c.mail.text)); }
    if (!c.tel && !c.mail) { p.appendChild(text(T.use)); p.appendChild(link('/contact.html', T.page)); }
    p.appendChild(text('.'));
    return p;
  }
  /* A drawn check mark. Used only after the form service has accepted a request. */
  function check(){
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'path');
    svg.setAttribute('class', 'gre-check');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    path.setAttribute('d', 'M5 13l4.5 4.5L19 8');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '3');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(path);
    return svg;
  }
  function outcome(c, ok){
    var d = document.createElement('div');
    d.className = 'form-outcome ' + (ok ? 'form-outcome-ok' : 'form-outcome-fail gre-shake');
    d.setAttribute('role', ok ? 'status' : 'alert');
    d.style.cssText = 'margin-top:12px;padding:16px;border-radius:6px;text-align:left;' +
      (ok ? 'background:#eef6f0;color:#14361f;border:1px solid #9cc7a8;' : 'background:#fdecec;color:#5c1111;border:1px solid #e3a3a3;');
    var h = document.createElement('p');
    h.style.cssText = 'font-weight:700;margin:0 0 6px;';
    if (ok) {
      h.textContent = T.ok;
      d.appendChild(h);
      var n = document.createElement('p');
      n.textContent = T.okNote;
      d.appendChild(n);
      d.appendChild(altLine(c, T.okAlt));
    } else {
      h.textContent = T.fail;
      d.appendChild(h);
      d.appendChild(altLine(c, T.failAlt));
    }
    var ps = d.getElementsByTagName('p');
    for (var i = 1; i < ps.length; i++) ps[i].style.margin = '0 0 6px';
    var as = d.getElementsByTagName('a');
    for (var j = 0; j < as.length; j++) { as[j].style.color = 'inherit'; as[j].style.fontWeight = '700'; as[j].style.textDecoration = 'underline'; }
    return d;
  }
  function send(form, url, body, btn, onAccepted){
    if (form.getAttribute('data-sending') === '1') return;
    form.setAttribute('data-sending', '1');
    var contacts = pageContacts(form);
    var prior = form.querySelector('.form-outcome-fail');
    if (prior) prior.parentNode.removeChild(prior);
    var orig = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.setAttribute('aria-busy', 'true'); btn.textContent = T.sending; }
    var done = false;
    var ctrl = (typeof AbortController === 'function') ? new AbortController() : null;
    var timer = setTimeout(function(){ if (ctrl) ctrl.abort(); fail(); }, TIMEOUT_MS);
    function fail(){
      if (done) return; done = true; clearTimeout(timer);
      form.removeAttribute('data-sending');
      if (btn) { btn.disabled = false; btn.removeAttribute('aria-busy'); btn.textContent = orig; }
      var box = outcome(contacts, false);
      form.appendChild(box);
      /* Disabling the button dropped keyboard focus, so put it back. The message
         goes below the button, which may be at the bottom of the screen. */
      if (btn) btn.focus({ preventScroll: true });
      box.scrollIntoView({ block: 'center' });
    }
    function accepted(){
      if (done) return; done = true; clearTimeout(timer);
      while (form.firstChild) form.removeChild(form.firstChild);
      /* The message is much shorter than the form it replaces, so on a phone it
         can end up above the visible screen. Focus it and bring it into view. */
      var box = outcome(contacts, true);
      box.firstChild.insertBefore(check(), box.firstChild.firstChild);
      form.appendChild(box);
      box.setAttribute('tabindex', '-1');
      box.style.outline = 'none';
      box.focus({ preventScroll: true });
      box.scrollIntoView({ block: 'center' });
      if (onAccepted) onAccepted();
    }
    var opts = { method: 'POST', body: body, headers: { 'Accept': 'application/json' } };
    if (ctrl) opts.signal = ctrl.signal;
    fetch(url, opts)
      .then(function(r){ if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function(d){ if (d && (d.success === true || d.success === 'true')) accepted(); else fail(); })
      .catch(fail);
  }
  function notice(form){ return outcome(pageContacts(form), true); }
  return { send: send, notice: notice };
})();

/* ---- REQUIRED-FIELD CHECK (forms marked novalidate) ----
   These forms carry novalidate, so the browser does not stop an empty or
   malformed submit; the handler calls check() first and sends nothing when it
   returns false. It applies only the rules already written in the form
   (required, type=email); a required field holding only spaces counts as
   empty. Each problem field gets aria-invalid and a short message tied to it
   by aria-describedby, and focus moves to the first one. Values are never
   changed, and nothing is sent or tracked here. */
greForm.check = function(form){
  var i, el, id, msg, v, blank, rest, first = null;
  var marked = form.querySelectorAll('[data-gre-err]');
  for (i = 0; i < marked.length; i++) {
    el = marked[i]; id = el.getAttribute('data-gre-err');
    msg = document.getElementById(id);
    if (msg) msg.parentNode.removeChild(msg);
    rest = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter(function(t){ return t && t !== id; }).join(' ');
    if (rest) el.setAttribute('aria-describedby', rest); else el.removeAttribute('aria-describedby');
    el.removeAttribute('aria-invalid'); el.removeAttribute('data-gre-err');
  }
  for (i = 0; i < form.elements.length; i++) {
    el = form.elements[i];
    if (!el.willValidate) continue;
    v = el.validity; blank = el.required && !/\S/.test(el.value || '');
    if (v.valid && !blank) continue;
    id = (el.id || (form.id || 'form') + '-field' + i) + '-error';
    msg = document.createElement('p');
    msg.id = id; msg.className = 'form-field-error';
    msg.style.cssText = 'margin:4px 0 8px;padding:4px 8px;border-radius:4px;font-size:.85rem;line-height:1.4;text-align:left;' +
      'background:#fdecec;color:#5c1111;border:1px solid #e3a3a3;';
    msg.textContent = (blank || v.valueMissing) ? 'Please fill in this field.' :
      (v.typeMismatch && el.type === 'email') ? 'Please enter an email address like name@example.com.' :
      (el.validationMessage || 'Please check this field.');
    el.parentNode.insertBefore(msg, el.nextSibling);
    el.setAttribute('aria-invalid', 'true');
    el.classList.add('gre-shake'); // senior-tools.js removes it when the movement ends
    el.setAttribute('data-gre-err', id);
    el.setAttribute('aria-describedby', ((el.getAttribute('aria-describedby') || '') + ' ' + id).replace(/^\s+/, ''));
    if (!first) first = el;
  }
  if (first) first.focus();
  return !first;
};

/* ---- HOME VALUATION FORM ---- */
(function(){
  const form = document.getElementById('valuation-form');
  if(!form || form.tagName !== 'FORM') return;
  form.addEventListener('submit', function(e){
    e.preventDefault();
    /* The browser shows its own message, in the visitor's language, for an
       empty required field; nothing is sent until the fields are filled in. */
    if (form.reportValidity && !form.reportValidity()) return;
    var formData = new FormData(form);
    formData.append('_subject', 'Free Home Valuation Request \u2014 Gadura RE');
    formData.append('_template', 'table');
    formData.append('_captcha', 'false');
    greForm.send(form, 'https://formsubmit.co/ajax/nitin@gadurarealestate.com', formData,
      form.querySelector('.form-submit') || form.querySelector('[type=submit]'),
      function(){ document.dispatchEvent(new CustomEvent('gadura:valuation_submitted')); });
  });
})();

/* ---- CONTACT FORM ---- */
(function(){
  const form = document.getElementById('contact-form');
  if(!form || form.tagName !== 'FORM') return; // some pages use this id on the section around the form
  /* A submit the handler below did not catch (for example, one sent before
     this script ran) posts natively, and the form service returns the
     visitor here as contact.html?sent=true, the form's _next. Show the same
     notice the handler shows after an accepted submit. Only the literal
     sent=true is tested; nothing from the address is read into the page. */
  if (/(?:^|[?&])sent=true(?:&|$)/.test(location.search)) {
    var note = greForm.notice(form);
    /* Anyone can open this address, so the first line says "if". */
    note.firstChild.textContent = 'If you just sent us a message, it was submitted to our form service.';
    var host = document.querySelector('#main .page-hero .container');
    note.style.maxWidth = '560px';
    /* The header's ".page-hero p" colour rules (near-white text) would beat
       the colour set on the box, leaving its lines unreadable on the pale
       green background. Pin each line to the box's own dark green; the
       links already inherit from their line. */
    Array.prototype.forEach.call(note.getElementsByTagName('p'), function(p){ p.style.color = 'inherit'; });
    if (host) host.appendChild(note); else form.parentNode.insertBefore(note, form);
    note.scrollIntoView({ block: 'center' });
  }
  form.addEventListener('submit', function(e){
    e.preventDefault();
    if (!greForm.check(form)) return;
    var formData = new FormData(form);
    formData.append('_subject', 'New Contact Lead \u2014 Gadura RE');
    formData.append('_template', 'table');
    formData.append('_captcha', 'false');
    greForm.send(form, 'https://formsubmit.co/ajax/nitin@gadurarealestate.com', formData,
      form.querySelector('[type=submit]'),
      function(){ document.dispatchEvent(new CustomEvent('gadura:contact_submitted')); });
  });
})();

/* ---- FORMS MARKED data-gre-form ----
   The destination is the form's own action (a FormSubmit address written in the
   page). The script sends the same fields to that same address's AJAX endpoint,
   so the visitor stays on the page and sees the shared outcome above; without
   JavaScript the form posts natively to the same address. No inbox is named here.
   The browser's own required/type checks run before the submit event fires. */
(function(){
  var FS = 'https://formsubmit.co/';
  Array.prototype.forEach.call(document.querySelectorAll('form[data-gre-form]'), function(form){
    var action = form.getAttribute('action') || '';
    if (action.indexOf(FS) !== 0 || action.indexOf(FS + 'ajax/') === 0) return; // not a FormSubmit address: native behaviour
    var url = FS + 'ajax/' + action.slice(FS.length);
    form.addEventListener('submit', function(e){
      e.preventDefault();
      var formData = new FormData(form);
      if (!formData.get('_template')) formData.append('_template', 'table');
      if (!formData.get('_captcha')) formData.append('_captcha', 'false');
      greForm.send(form, url, formData, form.querySelector('[type=submit]'));
    });
  });
})();

/* ---- MORTGAGE CALCULATOR ---- */
(function(){
  var form = document.getElementById('mortgage-calc');
  if(!form) return;
  function calc(){
    var price  = parseFloat(document.getElementById('mc-price') ? document.getElementById('mc-price').value : 0) || 0;
    var down   = parseFloat(document.getElementById('mc-down')  ? document.getElementById('mc-down').value  : 20) || 20;
    var rate   = parseFloat(document.getElementById('mc-rate')  ? document.getElementById('mc-rate').value  : 7.0) || 7.0;
    var years  = parseInt(document.getElementById('mc-years')   ? document.getElementById('mc-years').value  : 30) || 30;
    var result = document.getElementById('mc-result');
    if(!price || price < 1000){ if(result) result.style.display='none'; return; }
    var principal = price * (1 - down/100);
    var monthly_rate = rate / 100 / 12;
    var n = years * 12;
    var payment;
    if(monthly_rate === 0){ payment = principal / n; }
    else { payment = principal * monthly_rate * Math.pow(1+monthly_rate, n) / (Math.pow(1+monthly_rate, n) - 1); }
    if(result){
      result.style.display = 'block';
      var amountEl = result.querySelector('.amount');
      if(amountEl) amountEl.textContent = '$' + payment.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      var downAmt = result.querySelector('.down-amount');
      if(downAmt) downAmt.textContent = '$' + (price * down / 100).toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      var loanAmt = result.querySelector('.loan-amount');
      if(loanAmt) loanAmt.textContent = '$' + principal.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    }
  }
  form.querySelectorAll('input, select').forEach(function(el){ el.addEventListener('input', calc); });
  calc();
})();

/* ---- SOLD MAP (Leaflet) ---- */
(function(){
  if(!document.getElementById('sold-map')) return;
  if(typeof L === 'undefined') return;

  var soldData = [
    { lat:40.6971, lng:-73.8334, address:"104-31 125th St", neighborhood:"South Richmond Hill", price:"$317,500", date:"May 2025", type:"Single Family", agent:"Gaurav Bhardwaj", year:2025 },
    { lat:40.6820, lng:-73.8452, address:"101st Ave & 107th St", neighborhood:"Ozone Park", price:"$625,000", date:"Jan 2025", type:"Two Family", agent:"Vinod Gadura", year:2025 },
    { lat:40.6968, lng:-73.8290, address:"115th St, Richmond Hill", neighborhood:"Richmond Hill", price:"$740,000", date:"Nov 2024", type:"Two Family", agent:"Nitin Gadura", year:2024 },
    { lat:40.6960, lng:-73.8450, address:"Rockaway Blvd, Ozone Park", neighborhood:"Ozone Park", price:"$530,000", date:"Sep 2024", type:"Single Family", agent:"Vinod Gadura", year:2024 },
    { lat:40.6943, lng:-73.8068, address:"Sutphin Blvd, Jamaica", neighborhood:"Jamaica", price:"$1,200,000", date:"Jun 2024", type:"Mixed Use", agent:"Vinod Gadura", year:2024 },
    { lat:40.6718, lng:-73.8232, address:"S Conduit Ave, S Ozone Park", neighborhood:"South Ozone Park", price:"$680,000", date:"Mar 2024", type:"Two Family", agent:"Gaurav Bhardwaj", year:2024 },
    { lat:40.6918, lng:-73.8569, address:"Jamaica Ave, Woodhaven", neighborhood:"Woodhaven", price:"$595,000", date:"Dec 2023", type:"Single Family", agent:"Nitin Gadura", year:2023 },
    { lat:40.7124, lng:-73.8319, address:"Metropolitan Ave, Kew Gardens", neighborhood:"Kew Gardens", price:"$850,000", date:"Oct 2023", type:"Two Family", agent:"Vinod Gadura", year:2023 },
    { lat:40.7082, lng:-73.8218, address:"Briarwood, Jamaica Ave", neighborhood:"Briarwood", price:"$720,000", date:"Aug 2023", type:"Single Family", agent:"Gaurav Bhardwaj", year:2023 },
    { lat:40.7195, lng:-73.7832, address:"Jamaica Estates", neighborhood:"Jamaica Estates", price:"$1,100,000", date:"May 2023", type:"Single Family", agent:"Vinod Gadura", year:2023 },
    { lat:40.7133, lng:-73.7654, address:"Francis Lewis Blvd, Hollis", neighborhood:"Hollis", price:"$580,000", date:"Feb 2023", type:"Single Family", agent:"Nitin Gadura", year:2023 },
    { lat:40.7213, lng:-73.7454, address:"Springfield Blvd, Queens Village", neighborhood:"Queens Village", price:"$640,000", date:"Nov 2022", type:"Single Family", agent:"Vinod Gadura", year:2022 },
    { lat:40.7345, lng:-73.6876, address:"New Hyde Park Rd", neighborhood:"New Hyde Park", price:"$720,000", date:"Aug 2022", type:"Single Family", agent:"Gaurav Bhardwaj", year:2022 },
    { lat:40.6830, lng:-73.8520, address:"Linden Blvd, Ozone Park", neighborhood:"Ozone Park", price:"$590,000", date:"Mar 2022", type:"Two Family", agent:"Nitin Gadura", year:2022 },
    { lat:40.6990, lng:-73.8200, address:"Liberty Ave, Richmond Hill", neighborhood:"Richmond Hill", price:"$810,000", date:"Sep 2021", type:"Mixed Use", agent:"Vinod Gadura", year:2021 },
  ];

  var map = L.map('sold-map').setView([40.7000, -73.8200], 12);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{
    maxZoom:18, attribution:'\u00a9 <a href="https://openstreetmap.org">OpenStreetMap</a>'
  }).addTo(map);

  function makeIcon(color){
    return L.divIcon({
      html: '<div style="width:14px;height:14px;background:'+color+';border-radius:50%;border:2px solid #fff;box-shadow:0 2px 5px rgba(0,0,0,.4);"></div>',
      iconSize:[14,14], className:''
    });
  }

  var markers = [];
  var currentFilter = 'all';
  var now = new Date().getFullYear();

  function renderMarkers(){
    markers.forEach(function(m){ map.removeLayer(m); });
    markers = [];
    var filtered = soldData.filter(function(p){
      if(currentFilter === '1yr')  return p.year >= now - 1;
      if(currentFilter === '5yr')  return p.year >= now - 5;
      return true;
    });
    filtered.forEach(function(p){
      var m = L.marker([p.lat, p.lng], { icon: makeIcon(p.year >= now - 1 ? '#00A651' : '#1B2A6B') })
        .addTo(map)
        .bindPopup('<strong>'+p.address+'</strong><br>'+p.neighborhood+'<br><span style="color:#00A651;font-size:1.1em;font-weight:700;">'+p.price+'</span><br>'+p.type+' \u00b7 '+p.date+'<br><em>Sold by: '+p.agent+'</em>');
      markers.push(m);
    });
    var statsTotal = document.getElementById('stats-total');
    var statsVol   = document.getElementById('stats-vol');
    if(statsTotal) statsTotal.textContent = filtered.length;
    if(statsVol){
      var total = filtered.reduce(function(s,p){ return s + parseFloat(p.price.replace(/[$,]/g,'')); }, 0);
      statsVol.textContent = '$' + (total/1000000).toFixed(1) + 'M';
    }
  }

  document.querySelectorAll('.map-filter[data-filter]').forEach(function(btn){
    btn.addEventListener('click', function(){
      document.querySelectorAll('.map-filter[data-filter]').forEach(function(b){ b.classList.remove('active'); });
      this.classList.add('active');
      currentFilter = this.dataset.filter;
      renderMarkers();
    });
  });

  renderMarkers();
})();

/* ---- AVAILABLE MAP (Leaflet) ---- */
(function(){
  if(!document.getElementById('available-map')) return;
  if(typeof L === 'undefined') return;

  var map = L.map('available-map').setView([40.6850, -73.7500], 10);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{
    maxZoom:18, attribution:'\u00a9 <a href="https://openstreetmap.org">OpenStreetMap</a>'
  }).addTo(map);

  var listings = [
    /* ── QUEENS ── */
    { lat:40.6871, lng:-73.8369, address:"106-09 101st Ave (Office)", neighborhood:"Ozone Park", price:"Office", type:"single", beds:0, baths:0, sqft:0 },
    { lat:40.6968, lng:-73.8290, address:"103-22 125th St", neighborhood:"Richmond Hill", price:"$1,180,000", type:"multi", beds:6, baths:3, sqft:2200 },
    { lat:40.6900, lng:-73.8420, address:"107-14 107th St", neighborhood:"Ozone Park", price:"$1,099,000", type:"multi", beds:5, baths:2, sqft:1960 },
    { lat:40.6718, lng:-73.8232, address:"134-16 116th St", neighborhood:"South Ozone Park", price:"$1,125,000", type:"multi", beds:5, baths:3, sqft:2100 },
    { lat:40.6750, lng:-73.8160, address:"119-42 130th St", neighborhood:"South Ozone Park", price:"$975,000", type:"single", beds:4, baths:2, sqft:1680 },
    { lat:40.6918, lng:-73.8569, address:"91-11 88th Rd", neighborhood:"Woodhaven", price:"$1,199,000", type:"multi", beds:5, baths:4, sqft:2080 },
    { lat:40.6954, lng:-73.8507, address:"95-26 86th St", neighborhood:"Ozone Park / Woodhaven", price:"$1,389,000", type:"multi", beds:6, baths:3, sqft:0 },
    { lat:40.6949, lng:-73.8482, address:"95-18 91st St", neighborhood:"Ozone Park / Woodhaven", price:"$1,299,000", type:"multi", beds:5, baths:2, sqft:2440 },
    { lat:40.6982, lng:-73.8451, address:"97-33 89th St", neighborhood:"Ozone Park", price:"$915,000", type:"multi", beds:4, baths:3, sqft:1512 },
    { lat:40.6943, lng:-73.8068, address:"87-10 Talbot St", neighborhood:"Jamaica", price:"$1,225,000", type:"multi", beds:6, baths:3, sqft:2280 },
    { lat:40.7082, lng:-73.8218, address:"109-26 122nd St", neighborhood:"South Richmond Hill", price:"$1,050,000", type:"multi", beds:5, baths:2, sqft:1850 },
    { lat:40.7124, lng:-73.8319, address:"164-15 88th Ave", neighborhood:"Jamaica", price:"$1,375,000", type:"multi", beds:5, baths:3, sqft:2050 },
    { lat:40.7195, lng:-73.7832, address:"85-35 Edgerton Blvd", neighborhood:"Jamaica Estates", price:"$1,399,000", type:"single", beds:4, baths:4, sqft:2030 },
    { lat:40.7133, lng:-73.7654, address:"220-44 96th Ave", neighborhood:"Queens Village", price:"$975,000", type:"single", beds:4, baths:2, sqft:1780 },
    { lat:40.7041, lng:-73.7680, address:"195-14 115th Rd", neighborhood:"St. Albans", price:"$875,000", type:"single", beds:3, baths:2, sqft:1450 },
    { lat:40.6850, lng:-73.7430, address:"232-17 148th Dr", neighborhood:"Rosedale", price:"$825,000", type:"single", beds:3, baths:2, sqft:1380 },
    { lat:40.6990, lng:-73.7620, address:"146-52 182nd St", neighborhood:"Springfield Gardens", price:"$950,000", type:"single", beds:4, baths:2, sqft:1640 },
    { lat:40.7110, lng:-73.8430, address:"69-16 Metropolitan Ave", neighborhood:"Middle Village", price:"$1,285,000", type:"multi", beds:4, baths:3, sqft:2200 },
    { lat:40.7000, lng:-73.8700, address:"79-20 88th St", neighborhood:"Glendale", price:"$1,150,000", type:"single", beds:4, baths:2, sqft:1800 },
    { lat:40.7062, lng:-73.7920, address:"114-06 Farmers Blvd", neighborhood:"Cambria Heights", price:"$1,025,000", type:"single", beds:4, baths:2, sqft:1720 },
    /* ── BROOKLYN ── */
    { lat:40.6780, lng:-73.8750, address:"1025 Vermont St", neighborhood:"East New York, Brooklyn", price:"$1,150,000", type:"multi", beds:5, baths:3, sqft:2100 },
    { lat:40.6850, lng:-73.8800, address:"88 Autumn Ave", neighborhood:"Cypress Hills, Brooklyn", price:"$1,050,000", type:"multi", beds:4, baths:3, sqft:1850 },
    { lat:40.6480, lng:-73.9300, address:"1214 New York Ave", neighborhood:"Flatbush, Brooklyn", price:"$1,275,000", type:"multi", beds:6, baths:3, sqft:2350 },
    { lat:40.6700, lng:-73.8820, address:"537 Miller Ave", neighborhood:"East New York, Brooklyn", price:"$985,000", type:"multi", beds:4, baths:2, sqft:1680 },
    { lat:40.6700, lng:-73.9100, address:"1422 East 98th St", neighborhood:"Canarsie, Brooklyn", price:"$950,000", type:"single", beds:3, baths:2, sqft:1580 },
    { lat:40.6780, lng:-73.8920, address:"750 Blake Ave", neighborhood:"East New York, Brooklyn", price:"$1,175,000", type:"multi", beds:6, baths:3, sqft:2280 },
    { lat:40.6520, lng:-73.9200, address:"2218 Foster Ave", neighborhood:"Flatbush, Brooklyn", price:"$1,350,000", type:"multi", beds:5, baths:3, sqft:2200 },
    { lat:40.6610, lng:-73.9050, address:"186 Ridgewood Ave", neighborhood:"Crown Heights, Brooklyn", price:"$1,080,000", type:"multi", beds:5, baths:2, sqft:1920 },
    /* ── LONG ISLAND ── */
    { lat:40.6930, lng:-73.7040, address:"29 Nelson St", neighborhood:"Elmont, NY", price:"$780,000", type:"single", beds:3, baths:2, sqft:1380 },
    { lat:40.6620, lng:-73.7060, address:"107 Roosevelt Blvd", neighborhood:"Valley Stream, NY", price:"$875,000", type:"single", beds:4, baths:2, sqft:1650 },
    { lat:40.7060, lng:-73.6180, address:"54 Westwood Ave", neighborhood:"Hempstead, NY", price:"$725,000", type:"single", beds:3, baths:2, sqft:1280 },
    { lat:40.6570, lng:-73.5870, address:"142 Roosevelt Ave", neighborhood:"Freeport, NY", price:"$850,000", type:"single", beds:4, baths:2, sqft:1580 },
    { lat:40.6560, lng:-73.6730, address:"88 Centre Ave", neighborhood:"Lynbrook, NY", price:"$950,000", type:"single", beds:3, baths:2, sqft:1640 },
    { lat:40.6600, lng:-73.7020, address:"67 Merrick Ave", neighborhood:"Valley Stream, NY", price:"$820,000", type:"single", beds:3, baths:2, sqft:1420 },
    { lat:40.6530, lng:-73.6130, address:"35 Sunrise Ave", neighborhood:"Baldwin, NY", price:"$895,000", type:"single", beds:4, baths:2, sqft:1750 },
    { lat:40.6600, lng:-73.5530, address:"45 Lakewood Pl", neighborhood:"Rockville Centre, NY", price:"$1,199,000", type:"single", beds:4, baths:3, sqft:2400 },
    { lat:40.6600, lng:-73.5430, address:"2241 Merrick Rd", neighborhood:"Merrick, NY", price:"$1,075,000", type:"single", beds:4, baths:2, sqft:1900 },
    { lat:40.6070, lng:-73.7580, address:"112 Beach 25th St", neighborhood:"Far Rockaway, NY", price:"$699,000", type:"single", beds:3, baths:2, sqft:1300 },
    { lat:40.6960, lng:-73.7000, address:"18 Elm Ave", neighborhood:"Elmont, NY", price:"$980,000", type:"multi", beds:4, baths:3, sqft:1960 },
  ];

  var iconColors = { single:'#00A651', multi:'#1B2A6B', commercial:'#e67e22' };
  var markers = [];
  var currentType = 'all';

  function makeIcon(color){
    return L.divIcon({
      html: '<div style="width:16px;height:16px;background:'+color+';border-radius:50%;border:2px solid #fff;box-shadow:0 2px 5px rgba(0,0,0,.4);"></div>',
      iconSize:[16,16], className:''
    });
  }

  function renderMarkers(){
    markers.forEach(function(m){ map.removeLayer(m); });
    markers = [];
    var filtered = currentType === 'all' ? listings : listings.filter(function(l){ return l.type === currentType; });
    filtered.forEach(function(p){
      var typeLabel = p.type === 'single' ? 'Single Family' : p.type === 'multi' ? 'Multi Family' : 'Commercial';
      var m = L.marker([p.lat, p.lng], { icon: makeIcon(iconColors[p.type] || '#888') })
        .addTo(map)
        .bindPopup('<strong style="font-size:1.05em;">'+p.price+'</strong><br>'+p.address+'<br>'+p.neighborhood+'<br>'+typeLabel+(p.beds ? ' \u00b7 '+p.beds+' bed / '+p.baths+' bath' : '')+'<br>'+p.sqft.toLocaleString()+' sqft<br><a href="buy.html" style="color:#00A651;font-weight:700;">View Details \u2192</a>');
      markers.push(m);
    });
    var countEl = document.getElementById('avail-count');
    if(countEl) countEl.textContent = filtered.length;
  }

  document.querySelectorAll('.map-filter[data-type]').forEach(function(btn){
    btn.addEventListener('click', function(){
      document.querySelectorAll('.map-filter[data-type]').forEach(function(b){ b.classList.remove('active'); });
      this.classList.add('active');
      currentType = this.dataset.type;
      renderMarkers();
    });
  });

  renderMarkers();
})();

/* ---- OFFICE MAP (Leaflet) ---- */
(function(){
  if(!document.getElementById('office-map')) return;
  if(typeof L === 'undefined') return;
  var map = L.map('office-map').setView([40.6871, -73.8369], 16);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{
    maxZoom:18, attribution:'\u00a9 <a href="https://openstreetmap.org">OpenStreetMap</a>'
  }).addTo(map);
  var icon = L.divIcon({
    html: '<div style="background:#00A651;color:#fff;padding:6px 12px;border-radius:6px;font-family:Montserrat,sans-serif;font-weight:700;font-size:12px;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,.3);">Gadura Real Estate</div>',
    iconAnchor:[60,30], className:''
  });
  L.marker([40.6871, -73.8369], {icon}).addTo(map)
    .bindPopup('<strong>Gadura Real Estate LLC</strong><br>106-09 101st Ave<br>Ozone Park, NY 11416<br><a href="tel:+19177050132" style="color:#00A651;font-weight:700;">(917) 705-0132</a> — Nitin Gadura').openPopup();
})();

/* ---- SMOOTH SCROLL ---- */
document.querySelectorAll('a[href^="#"]').forEach(function(a){
  a.addEventListener('click', function(e){
    var target = document.querySelector(a.getAttribute('href'));
    if(!target) return;
    e.preventDefault();
    window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - 80, behavior: 'smooth' });
  });
});

/* ---- STICKY HEADER SHRINK ---- */
(function(){
  var header = document.querySelector('.site-header');
  if(!header) return;
  function onScroll(){
    header.classList.toggle('scrolled', window.scrollY > 60);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
})();

/* ---- SCROLL-TO-TOP BUTTON ---- */
(function(){
  var btn = document.createElement('button');
  btn.className = 'scroll-top';
  btn.setAttribute('aria-label', 'Back to top');
  btn.innerHTML = '&#8679;';
  document.body.appendChild(btn);
  window.addEventListener('scroll', function(){
    btn.classList.toggle('visible', window.scrollY > 400);
  }, { passive: true });
  btn.addEventListener('click', function(){
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
})();

/* ---- SCROLL FADE-IN ANIMATIONS ---- */
(function(){
  if(!('IntersectionObserver' in window)) {
    document.querySelectorAll('.fade-in').forEach(function(el){ el.classList.add('visible'); });
    return;
  }
  var io = new IntersectionObserver(function(entries){
    entries.forEach(function(entry){
      if(entry.isIntersecting){
        entry.target.classList.add('visible');
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  document.querySelectorAll('.fade-in').forEach(function(el){ io.observe(el); });
})();

/* ---- ANIMATED STAT COUNTERS ---- */
(function(){
  function animateCount(el){
    var target = parseInt(el.dataset.target, 10);
    if(isNaN(target)) return;
    var duration = 1400;
    var start = performance.now();
    function step(now){
      var progress = Math.min((now - start) / duration, 1);
      var ease = 1 - Math.pow(1 - progress, 3);
      el.textContent = Math.floor(ease * target).toLocaleString() + (el.dataset.suffix || '');
      if(progress < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  if(!('IntersectionObserver' in window)) return;
  var io = new IntersectionObserver(function(entries){
    entries.forEach(function(entry){
      if(entry.isIntersecting){
        animateCount(entry.target);
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.5 });
  document.querySelectorAll('[data-target]').forEach(function(el){ io.observe(el); });
})();

/* =========================================================
   GOOGLE ANALYTICS 4
   ─────────────────────────────────────────────────────────
   GA4 Measurement ID: G-9TM4LDZ7DD
   Account: Gadura Real Estate LLC (a389919340)
   Property: Gadura Real Estate - gadurarealestate.com (p531286155)
   ========================================================= */
(function(){
  var GA_ID = 'G-9TM4LDZ7DD';
  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
  document.head.appendChild(s);
  window.dataLayer = window.dataLayer || [];
  function gtag(){ dataLayer.push(arguments); }
  window.gtag = gtag;
  gtag('js', new Date());
  gtag('config', GA_ID, {
    anonymize_ip: true,
    send_page_view: true,
    cookie_flags: 'SameSite=None;Secure'
  });

  /* Track valuation form submission as a conversion */
  document.addEventListener('gadura:valuation_submitted', function(){
    gtag('event', 'generate_lead', { event_category: 'Valuation Form', event_label: 'Seller Lead' });
  });

  /* Track contact form submission as a conversion */
  document.addEventListener('gadura:contact_submitted', function(){
    gtag('event', 'generate_lead', { event_category: 'Contact Form', event_label: 'Contact Lead' });
  });

  /* Track phone link clicks */
  document.querySelectorAll('a[href^="tel:"]').forEach(function(el){
    el.addEventListener('click', function(){
      gtag('event', 'click', { event_category: 'Phone Call', event_label: el.getAttribute('href') });
    });
  });
})();
