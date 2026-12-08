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
    version: 3,
    on: function (fn) { listeners.push(fn); },
    apply: apply,
    action: clickAction,
    canvas: biggestCanvas,
    unlockAudio: unlockAudio,
    audioTracks: audioTracks
  };
})();
