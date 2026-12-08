/*
 * Sim Bridge — her simülasyonun <head> başına enjekte edilir.
 * Hub (ana sayfa) bu köprü üzerinden her simülasyonu aynı şekilde yönetir:
 *   - Hız ve duraklatma: requestAnimationFrame + performance.now sanal saate bağlanır
 *   - Ses: tüm AudioContext'ler izlenir, çıkış ana kazançtan geçer, kayıt için ses akışı verilir
 *   - Eylemler: uygulamanın kendi "Yeniden / Patlat" butonları tetiklenir
 *   - Sahne: en büyük canvas hub'a verilir (hub onu kendi kayıt canvas'ına çizer)
 */
(function () {
  'use strict';
  if (window.__simBridge) return;

  var S = { speed: 1, paused: false, volume: 1, muted: false };

  // Piksel yoğunluğunu sabitle: telefonlarda (dpr 3) canvas devleşip donmasın.
  // 1.25 × masaüstü düzeni, 1080×1920 kayıt için yeterince keskin.
  if (window.parent !== window) {
    try { Object.defineProperty(window, 'devicePixelRatio', { get: function () { return 1.25; }, configurable: true }); }
    catch (e) { /* yok say */ }
  }

  // ---------- Sanal saat ----------
  var realNow = performance.now.bind(performance);
  var vBase = realNow();
  var rBase = vBase;
  function vnow() {
    return S.paused ? vBase : vBase + (realNow() - rBase) * S.speed;
  }
  function rebase() {
    vBase = vnow();
    rBase = realNow();
  }
  try { performance.now = vnow; } catch (e) { /* salt okunur */ }

  var rRAF = window.requestAnimationFrame.bind(window);
  var rCAF = window.cancelAnimationFrame.bind(window);
  var nextId = 1;
  var live = {}; // sanal id -> gerçek id
  window.requestAnimationFrame = function (cb) {
    var id = nextId++;
    var run = function () {
      if (S.paused) { live[id] = rRAF(run); return; }
      delete live[id];
      cb(vnow());
    };
    live[id] = rRAF(run);
    return id;
  };
  window.cancelAnimationFrame = function (id) {
    if (live[id] !== undefined) { rCAF(live[id]); delete live[id]; }
  };

  // ---------- Ses ----------
  var contexts = [];
  var masterMap = new WeakMap();
  var origConnect = AudioNode.prototype.connect;

  function track(ctx) {
    if (contexts.indexOf(ctx) < 0) contexts.push(ctx);
  }
  ['AudioContext', 'webkitAudioContext'].forEach(function (name) {
    var Orig = window[name];
    if (!Orig) return;
    var Wrapped = function (opts) {
      var ctx = new Orig(opts);
      track(ctx);
      return ctx;
    };
    Wrapped.prototype = Orig.prototype;
    window[name] = Wrapped;
  });

  function masterFor(ctx) {
    var m = masterMap.get(ctx);
    if (m) return m;
    track(ctx);
    var gain = ctx.createGain();
    origConnect.call(gain, ctx.destination);
    m = { ctx: ctx, gain: gain, rec: null };
    masterMap.set(ctx, m);
    applyVolume(m);
    return m;
  }
  function applyVolume(only) {
    var v = S.muted ? 0 : S.volume;
    contexts.forEach(function (ctx) {
      var m = masterMap.get(ctx);
      if (!m || (only && m !== only)) return;
      try { m.gain.gain.setValueAtTime(v, ctx.currentTime); } catch (e) { m.gain.gain.value = v; }
    });
  }
  AudioNode.prototype.connect = function (dest) {
    if (typeof AudioDestinationNode !== 'undefined' && dest instanceof AudioDestinationNode) {
      var m = masterFor(dest.context);
      var args = Array.prototype.slice.call(arguments);
      args[0] = m.gain;
      return origConnect.apply(this, args);
    }
    return origConnect.apply(this, arguments);
  };

  // Hub'daki dokunuş aynı kökenli iframe'e de "kullanıcı etkinleşmesi" verir;
  // uygulamaların ses kilidi açma dinleyicilerini tetikleyip context'leri sürdürürüz.
  function unlockAudio() {
    ['pointerdown', 'mousedown', 'touchstart', 'keydown', 'click'].forEach(function (type) {
      try {
        var ev = type === 'keydown' ? new KeyboardEvent(type, { key: 'Shift' }) : new Event(type);
        window.dispatchEvent(ev);
      } catch (e) { /* yok say */ }
    });
    contexts.forEach(function (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(function () {});
    });
  }

  function audioTracks() {
    var tracks = [];
    contexts.forEach(function (ctx) {
      var m = masterFor(ctx);
      try {
        if (!m.rec) {
          m.rec = ctx.createMediaStreamDestination();
          origConnect.call(m.gain, m.rec);
        }
        m.rec.stream.getAudioTracks().forEach(function (t) { tracks.push(t); });
      } catch (e) { /* yok say */ }
    });
    return tracks;
  }

  // ---------- Sahne canvas'ı ----------
  function biggestCanvas() {
    var best = null, area = 0;
    var list = document.querySelectorAll('canvas');
    for (var i = 0; i < list.length; i++) {
      var r = list[i].getBoundingClientRect();
      var a = r.width * r.height;
      if (a > area && list[i].width > 0) { area = a; best = list[i]; }
    }
    return best;
  }

  // ---------- Eylemler ----------
  var ACTIONS = {
    restart: /(yeniden|sıfırla|sifirla|restart|reset|baştan)/i,
    burst: /(patlat|burst|explode)/i
  };
  function clickAction(name) {
    var re = ACTIONS[name];
    if (!re) return false;
    var btns = document.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      if (b.offsetParent === null || b.disabled) continue;
      var labels = [(b.innerText || '').trim(), b.getAttribute('title') || '', b.getAttribute('aria-label') || ''];
      if (labels.some(function (t) { return t && t.length <= 40 && re.test(t); })) {
        b.click();
        return true;
      }
    }
    return false;
  }

  // ---------- Modül (alt oyun) seçimi ----------
  var MODULES = {
    nexus: /nexus/i,
    split: /split/i,
    timl: /(this ?is ?my|timl|mermer lab)/i,
    bimball: /bimball/i,
    simloop: /sim ?loop/i
  };
  function moduleButtons() {
    var out = [];
    var list = document.querySelectorAll('button');
    for (var i = 0; i < list.length; i++) {
      var b = list[i];
      if (b.offsetParent === null) continue;
      var t = (b.innerText || '').replace(/\s+/g, ' ').trim();
      if (!t || t.length > 80) continue;
      for (var k in MODULES) {
        if (MODULES[k].test(t)) {
          var r = b.getBoundingClientRect();
          out.push({ key: k, el: b, y: r.top, x: r.left });
          break;
        }
      }
    }
    return out;
  }
  // Modül butonları sayfanın en üstündeki (veya sol menüdeki) ilk eşleşmelerdir
  function selectModule(key) {
    var c = moduleButtons().filter(function (m) { return m.key === key; })
      .sort(function (a, b) { return a.y - b.y || a.x - b.x; });
    if (!c.length) return false;
    c[0].el.click();
    return true;
  }
  function isModuleButton(el) {
    var t = (el.innerText || '').replace(/\s+/g, ' ').trim();
    if (!t) return false;
    var hits = 0;
    for (var k in MODULES) if (MODULES[k].test(t)) hits++;
    if (!hits) return false;
    // Aynı kapsayıcıda birden çok modül butonu varsa bu bir modül çubuğudur
    var p = el.parentElement;
    for (var d = 0; d < 3 && p; d++, p = p.parentElement) {
      var n = 0, bs = p.querySelectorAll('button');
      for (var i = 0; i < bs.length; i++) {
        var tt = bs[i].innerText || '';
        for (var kk in MODULES) if (MODULES[kk].test(tt)) { n++; break; }
      }
      if (n >= 2) return true;
    }
    return false;
  }

  // ---------- Ortak ayar paneli: uygulamanın kontrollerini okuyup tek tip tarif üretir ----------
  var SKIP = /(video|kaydet|kayıt|record|export|dışa aktar|rehber|guide|tam ekran|fullscreen|^9:16$|^1:1$|^16:9$|^4:5$|^geniş$|^tam$|^wide$|^tr$|^en$|duraklat|oynat|devam|pause|play|resume|tek kare|step)/i;
  var reg = []; // son taramadaki öğeler (id = sıra)

  function inToolbar(el) {
    if (el.closest('header')) return true;
    return el.getBoundingClientRect().top < 56;
  }
  function visible(el) {
    if (el.offsetParent === null && getComputedStyle(el).position !== 'fixed') return false;
    var r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }
  function clean(t) { return (t || '').replace(/\s+/g, ' ').trim(); }
  function lines(el) {
    return (el.innerText || '').split('\n').map(clean).filter(Boolean);
  }
  function insideControl(el) {
    return !!(el.closest && el.closest('button,label,select,input,textarea,[role=button]'));
  }
  function labelOf(el) {
    var t = el.getAttribute('aria-label') || el.getAttribute('title');
    if (t) return clean(t);
    var lab = el.closest('label');
    if (lab) { var l = lines(lab); if (l.length) return l[0]; }
    return '';
  }
  function looksValue(s) { return /^[-+]?[\d.,]+\s*(%|x|×|°|s|sn|ms|px|bar|ton|t|m\/s²|hz|fps|adet)?$/i.test(s) || /^[\d.,]+\s*\/\s*[\d.,]+$/.test(s); }

  function rangeInfo(el) {
    var lab = labelOf(el), val = '';
    var p = el.parentElement;
    for (var d = 0; d < 4 && p; d++, p = p.parentElement) {
      if (p.querySelectorAll('input').length > 1) break;
      var ls = lines(p);
      if (ls.length) {
        if (!lab) lab = ls[0];
        for (var i = 1; i < Math.min(ls.length, 4); i++) if (ls[i].length <= 14) { val = ls[i]; break; }
        if (looksValue(lab) && ls[1]) { val = lab; lab = ls[1]; }
        break;
      }
    }
    return { label: lab || 'Değer', value: val };
  }
  function btnText(b) {
    var ls = lines(b);
    if (!ls.length) {
      var t = b.getAttribute('title') || b.getAttribute('aria-label') || '';
      return { title: clean(t), sub: '' };
    }
    var title = ls[0], rest = ls.slice(1);
    if (/^\d{1,2}$/.test(title) && rest.length) { title = rest[0]; rest = rest.slice(1); }
    return { title: title, sub: rest.join(' · ').slice(0, 60) };
  }
  var ON = /(translate-x-(?:[1-9]|full)|bg-(?:amber|emerald|green|orange|yellow|lime|cyan|sky|teal)-[3-6]00)/;
  function toggleState(b) {
    var a = b.getAttribute('aria-checked') || b.getAttribute('aria-pressed');
    if (a) return a === 'true';
    if (ON.test(b.className || '')) return true;
    var kids = b.querySelectorAll('*');
    for (var i = 0; i < kids.length; i++) if (ON.test(String(kids[i].className || ''))) return true;
    return false;
  }
  function groupKey(b) {
    var p = b.parentElement;
    if (!p) return null;
    var direct = 0;
    for (var i = 0; i < p.children.length; i++) if (p.children[i].tagName === 'BUTTON') direct++;
    if (direct >= 2) return p;
    // her buton bir sarmalayıcının tek çocuğu ise üst kapsayıcı grup sayılır
    var gp = p.parentElement;
    if (gp && p.querySelectorAll('button').length === 1) {
      var wrapped = 0;
      for (var j = 0; j < gp.children.length; j++) if (gp.children[j].querySelectorAll('button').length === 1) wrapped++;
      if (wrapped >= 2) return gp;
    }
    return null;
  }
  function activeIn(btns) {
    var by = {};
    btns.forEach(function (b) {
      if (b.getAttribute('aria-pressed') === 'true' || b.getAttribute('aria-selected') === 'true' || b.getAttribute('data-state') === 'active') b.__on = true;
      var c = b.className || '';
      by[c] = (by[c] || 0) + 1;
    });
    var explicit = btns.some(function (b) { return b.__on; });
    var common = null, max = 0;
    for (var k in by) if (by[k] > max) { max = by[k]; common = k; }
    return btns.map(function (b) {
      var on = explicit ? !!b.__on : (btns.length > 1 && max > 1 && b.className !== common && by[b.className] < max);
      delete b.__on;
      return on;
    });
  }
  function isHeading(el) {
    if (insideControl(el)) return false;
    if (el.children.length > 2) return false;
    var t = clean(el.innerText);
    if (t.length < 3 || t.length > 42 || !/[a-zA-ZçğıöşüÇĞİÖŞÜ]{3}/.test(t)) return false;
    if (/^H[1-6]$/.test(el.tagName)) return true;
    var cs = getComputedStyle(el);
    var up = cs.textTransform === 'uppercase' || (t === t.toLocaleUpperCase('tr') && /[A-ZÇĞİÖŞÜ]{3}/.test(t));
    return up && parseFloat(cs.letterSpacing || '0') > 0.3 && parseFloat(cs.fontSize) <= 15;
  }

  function scanPanel() {
    reg = [];
    var items = [];
    var seenGroups = new Map();
    var seenSig = {};
    var canvas = biggestCanvas();
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT);
    var node;
    var lastHeading = null;
    while ((node = walker.nextNode())) {
      var tag = node.tagName;
      if (tag === 'CANVAS' || tag === 'SVG' || tag === 'svg' || tag === 'SCRIPT') continue;

      if (tag === 'INPUT') {
        var type = (node.getAttribute('type') || 'text').toLowerCase();
        if (type === 'file' || type === 'hidden' || !visible(node) || inToolbar(node)) continue;
        if (type === 'range') {
          var ri = rangeInfo(node);
          items.push({ t: 'range', id: reg.push(node) - 1, label: ri.label, value: ri.value,
            min: Number(node.min || 0), max: Number(node.max || 100), step: node.step === 'any' ? 0.01 : Number(node.step || 1), v: Number(node.value) });
        } else if (type === 'checkbox' || type === 'radio') {
          items.push({ t: 'toggle', id: reg.push(node) - 1, label: labelOf(node) || rangeInfo(node).label, on: node.checked });
        } else if (type === 'color') {
          items.push({ t: 'color', id: reg.push(node) - 1, label: rangeInfo(node).label, v: node.value });
        } else {
          items.push({ t: 'text', id: reg.push(node) - 1, label: labelOf(node) || node.placeholder || rangeInfo(node).label, v: node.value, num: type === 'number' });
        }
        continue;
      }
      if (tag === 'SELECT') {
        if (!visible(node)) continue;
        items.push({ t: 'select', id: reg.push(node) - 1, label: rangeInfo(node).label, v: node.value,
          opts: Array.prototype.map.call(node.options, function (o) { return [o.value, clean(o.text)]; }) });
        continue;
      }
      if (tag === 'BUTTON') {
        if (!visible(node) || node.disabled) continue;
        var bt = btnText(node);
        if (!bt.title && !node.querySelector('*')) continue;
        if (SKIP.test(bt.title) || /^GENİŞ$/.test(bt.title) || isModuleButton(node) || inToolbar(node)) continue;
        var gk = groupKey(node);
        if (gk) {
          var grp = seenGroups.get(gk);
          if (!grp) {
            grp = { t: 'group', label: '', opts: [], els: [] };
            seenGroups.set(gk, grp);
            items.push(grp);
          }
          grp.els.push(node);
          grp.opts.push({ id: reg.push(node) - 1, title: bt.title || '•', sub: bt.sub });
        } else if (!bt.title) {
          // metinsiz tekil buton: büyük ihtimalle anahtar (switch)
          var near = node.parentElement ? lines(node.parentElement)[0] : '';
          if (!near) continue;
          items.push({ t: 'toggle', id: reg.push(node) - 1, label: near, on: toggleState(node), btn: true });
        } else {
          items.push({ t: 'button', id: reg.push(node) - 1, title: bt.title, sub: bt.sub });
        }
        continue;
      }
      if (isHeading(node)) {
        var ht = clean(node.innerText);
        if (ht !== lastHeading) { items.push({ t: 'head', label: ht }); lastHeading = ht; }
      }
    }
    // grupları sonlandır: aktifler, tekrar eden grupları ele
    var res = [];
    items.forEach(function (it) {
      if (it.t === 'group') {
        if (it.els.length < 2) {
          var o = it.opts[0];
          it = { t: 'button', id: o.id, title: o.title, sub: o.sub };
        } else {
          var act = activeIn(it.els);
          it.opts.forEach(function (o, i) { o.on = act[i]; });
          var sig = it.opts.map(function (o) { return o.title; }).join('|');
          delete it.els;
          if (seenSig[sig]) return;
          seenSig[sig] = 1;
        }
      }
      res.push(it);
    });
    // boş başlıkları at, başlıkları bölümlere çevir
    var sections = [], curSec = { title: '', items: [] };
    res.forEach(function (it) {
      if (it.t === 'head') {
        if (curSec.items.length) sections.push(curSec);
        curSec = { title: it.label, items: [] };
      } else curSec.items.push(it);
    });
    if (curSec.items.length) sections.push(curSec);
    return sections;
  }

  var nativeValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  var nativeSelect = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
  function act(id, value) {
    var el = reg[id];
    if (!el || !document.body.contains(el)) return false;
    if (el.tagName === 'INPUT' && (el.type === 'range' || el.type === 'text' || el.type === 'number' || el.type === 'color' || el.type === 'search')) {
      nativeValue.call(el, String(value));
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    }
    if (el.tagName === 'SELECT') {
      nativeSelect.call(el, String(value));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    }
    el.click();
    return true;
  }

  // ---------- Dış API ----------
  function apply(next) {
    if (!next) return;
    var timeChanged = ('speed' in next && next.speed !== S.speed) || ('paused' in next && next.paused !== S.paused);
    if (timeChanged) rebase();
    for (var k in S) if (k in next) S[k] = next[k];
    if (timeChanged) rebase();
    applyVolume();
  }

  // Uygulama motorları patlama anında window.__simEvent('burst') çağırır
  var listeners = [];
  window.__simEvent = function (name) {
    listeners.forEach(function (fn) { try { fn(name); } catch (e) { /* yok say */ } });
  };

  window.__simBridge = {
    version: 4,
    on: function (fn) { listeners.push(fn); },
    selectModule: selectModule,
    panel: scanPanel,
    act: act,
    apply: apply,
    action: clickAction,
    canvas: biggestCanvas,
    unlockAudio: unlockAudio,
    audioTracks: audioTracks
  };
})();
