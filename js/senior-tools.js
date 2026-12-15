/* Loaded on almost every page.
   1. Removes tools retired on 2026-04-22 per client request (A+ text toggle and
      floating call button) and clears their saved setting.
   2. Form feedback: shows "Sending…" and stops a second tap on forms that post
      straight to the form service, and shakes a field that still needs an answer.
   3. Moves a calculator's total slightly when the figure changes.
   The motion is in css/senior-friendly.css and stays off for visitors whose device
   asks for less motion. Nothing here sends, stores or tracks anything. */
(function(){
  try {
    document.documentElement.classList.remove('large-text');
    localStorage.removeItem('gre-large-text');
  } catch(e){}

  function ready(fn){
    if (document.readyState !== 'loading') fn();
    else document.addEventListener('DOMContentLoaded', fn);
  }

  ready(function(){
    var toRemove = ['gre-text-size-toggle', 'gre-call-float'];
    toRemove.forEach(function(id){
      var el = document.getElementById(id);
      if (el && el.parentNode) el.parentNode.removeChild(el);
    });
  });

  function replay(el, name){
    el.classList.remove(name);
    void el.offsetWidth; // lets the same movement run again
    el.classList.add(name);
  }
  document.addEventListener('animationend', function(e){
    if (e.animationName === 'gre-shake' || e.animationName === 'gre-pop') e.target.classList.remove(e.animationName);
  });

  /* ---- Forms that post straight to the form service ----
     Forms handled in js/main.js cancel the normal submit and show their own
     message, so they are skipped here. */
  var SERVICE = 'https://formsubmit.co/';
  var RETRY_MS = 15000;
  var waiting = [];

  /* English and Spanish only. On other pages the button keeps its own words. */
  function sendingLabel(){
    var lang = (document.documentElement.getAttribute('lang') || 'en').slice(0, 2).toLowerCase();
    return lang === 'en' ? 'Sending…' : lang === 'es' ? 'Enviando…' : '';
  }
  function showSending(form){
    var btn = form.querySelector('button[type="submit"], input[type="submit"], button:not([type])');
    var label = sendingLabel(), kept = null, width;
    form.setAttribute('data-sending', '1');
    if (btn) {
      width = btn.style.minWidth;
      btn.style.minWidth = btn.offsetWidth + 'px';
      btn.setAttribute('aria-busy', 'true');
      if (label && btn.tagName === 'INPUT') { kept = btn.value; btn.value = label; }
      else if (label) {
        kept = document.createDocumentFragment();
        while (btn.firstChild) kept.appendChild(btn.firstChild);
        btn.textContent = label;
      }
    }
    return function(){
      form.removeAttribute('data-sending');
      if (!btn) return;
      btn.style.minWidth = width;
      btn.removeAttribute('aria-busy');
      if (kept === null) return;
      if (btn.tagName === 'INPUT') { btn.value = kept; return; }
      btn.textContent = '';
      btn.appendChild(kept);
    };
  }
  function restoreAll(){
    waiting.splice(0).forEach(function(w){ clearTimeout(w.timer); w.restore(); });
  }
  document.addEventListener('submit', function(e){
    var form = e.target;
    /* A page script may have filled in a marked field, which fires no 'input' event. */
    Array.prototype.forEach.call(document.querySelectorAll('.gre-invalid'), clearIfFixed);
    if (e.defaultPrevented || (form.getAttribute('action') || '').indexOf(SERVICE) !== 0) return;
    if (form.getAttribute('data-sending') === '1') { e.preventDefault(); return; }
    waiting.push({ restore: showSending(form), timer: setTimeout(restoreAll, RETRY_MS) });
  });
  /* Back button: the browser can show this page again exactly as it was left. */
  window.addEventListener('pageshow', function(e){ if (e.persisted) restoreAll(); });

  /* The browser shows its own message for a field left empty or mistyped. Mark
     that field too, until it is corrected. */
  document.addEventListener('invalid', function(e){
    e.target.classList.add('gre-invalid');
    replay(e.target, 'gre-shake');
  }, true);
  document.addEventListener('input', function(e){ clearIfFixed(e.target); });

  /* The contact form and the mortgage calculator also put a message under the
     field and name it in data-gre-err. Both go as soon as the answer is right. */
  function clearIfFixed(el){
    var id = el.getAttribute('data-gre-err'), note, others;
    if (!id && !el.classList.contains('gre-invalid')) return;
    if (!el.validity || !el.validity.valid || (el.required && !/\S/.test(el.value))) return;
    el.classList.remove('gre-invalid');
    if (!id) return;
    note = document.getElementById(id);
    if (note) note.parentNode.removeChild(note);
    others = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter(function(t){ return t && t !== id; }).join(' ');
    if (others) el.setAttribute('aria-describedby', others); else el.removeAttribute('aria-describedby');
    el.removeAttribute('aria-invalid');
    el.removeAttribute('data-gre-err');
  }

  /* ---- Calculator totals ---- */
  var TOTALS = '#totalMo, #buyer-total, #seller-total, #result #total, #res-total, #resTotal, #buy-res-total, #mc-result .amount';
  ready(function(){
    if (typeof MutationObserver !== 'function') return;
    Array.prototype.forEach.call(document.querySelectorAll(TOTALS), function(el){
      var last = el.textContent;
      new MutationObserver(function(){
        if (el.textContent === last) return;
        last = el.textContent;
        replay(el, 'gre-pop');
      }).observe(el, { childList: true, characterData: true, subtree: true });
    });
  });
})();
