/*
 * Sim Bridge — her simülasyonun <head> başına enjekte edilir.
 * Ortak kontrol panelinin (hub) her simülasyonu aynı şekilde yönetmesini sağlar:
 *   - Hız (zaman ölçeği) ve duraklatma: requestAnimationFrame + performance.now sanal saate bağlanır
 *   - Ses seviyesi / sessiz: AudioContext.destination'a giden her bağlantı ana kazanç düğümünden geçer
 *   - Sahne modu: en büyük canvas tam ekran bir ayna canvas'ta gösterilir (uygulamanın kendi paneli gizlenir)
 *   - Eylemler: uygulamanın kendi "Yeniden / Sıfırla / Patlat" butonlarını bulup tıklar
 *   - Kayıt için canvas + ses akışı verir
 */
(function () {
  'use strict';
  if (window.__simBridge) return;

  var STORE_KEY = 'simhub-settings';
  var S = { speed: 1, paused: false, volume: 1, muted: false, scene: false };
  try {
    var saved = JSON.parse(localStorage.getItem(STORE_KEY) || '{}');
    for (var k in S) if (k in saved) S[k] = saved[k];
  } catch (e) { /* yok say */ }

  // ---------- Sanal saat ----------
  var realNow = performance.now.bind(performance);
  var vBase = realNow();
  var rBase = vBase;
  function vnow() {
    var r = realNow();
    return S.paused ? vBase : vBase + (r - rBase) * S.speed;
  }
  function rebase() {
    vBase = vnow();
    rBase = realNow();
  }
  try {
    performance.now = vnow;
  } catch (e) { /* bazı tarayıcılarda salt okunur */ }

  var rRAF = window.requestAnimationFrame.bind(window);
  var rCAF = window.cancelAnimationFrame.bind(window);
  var nextId = 1;
  var live = {}; // sanal id -> gerçek id
  window.requestAnimationFrame = function (cb) {
    var id = nextId++;
    var run = function () {
      if (S.paused) {
        live[id] = rRAF(run); // duraklatıldı: geri çağrıyı bekletiyoruz
        return;
      }
      delete live[id];
      cb(vnow());
    };
    live[id] = rRAF(run);
    return id;
  };
  window.cancelAnimationFrame = function (id) {
    if (live[id] !== undefined) {
      rCAF(live[id]);
      delete live[id];
    }
  };

  // ---------- Ses ----------
  var masters = []; // { ctx, gain, rec }
  var masterMap = new WeakMap();
  var origConnect = AudioNode.prototype.connect;
  function masterFor(ctx) {
    var m = masterMap.get(ctx);
    if (m) return m;
    var gain = ctx.createGain();
    origConnect.call(gain, ctx.destination);
    m = { ctx: ctx, gain: gain, rec: null };
    masterMap.set(ctx, m);
    masters.push(m);
    applyVolume();
    return m;
  }
  function applyVolume() {
    var v = S.muted ? 0 : S.volume;
    masters.forEach(function (m) {
      try { m.gain.gain.setValueAtTime(v, m.ctx.currentTime); } catch (e) { m.gain.gain.value = v; }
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

  // ---------- Sahne modu ----------
  // Uygulamanın canvas'ına dokunmadan, tam ekran bir ayna canvas'a her karede kopyalanır.
  var mirror = null;
  var mirrorOn = false;
  function biggestCanvas() {
    var best = null, area = 0;
    var list = document.querySelectorAll('canvas');
    for (var i = 0; i < list.length; i++) {
      if (list[i] === mirror) continue;
      var r = list[i].getBoundingClientRect();
      var a = r.width * r.height;
      if (a > area) { area = a; best = list[i]; }
    }
    return best;
  }
  function drawMirror() {
    if (!mirrorOn) return;
    rRAF(drawMirror);
    var src = biggestCanvas();
    var dpr = window.devicePixelRatio || 1;
    var W = Math.round(window.innerWidth * dpr), H = Math.round(window.innerHeight * dpr);
    if (mirror.width !== W || mirror.height !== H) { mirror.width = W; mirror.height = H; }
    var g = mirror.getContext('2d');
    g.fillStyle = '#05070a';
    g.fillRect(0, 0, W, H);
    if (!src || !src.width || !src.height) return;
    var k = Math.min(W / src.width, H / src.height);
    var w = src.width * k, h = src.height * k;
    g.imageSmoothingQuality = 'high';
    try { g.drawImage(src, (W - w) / 2, (H - h) / 2, w, h); } catch (e) { /* çizilemeyen kare */ }
  }
  function applyScene() {
    if (S.scene && !mirrorOn) {
      if (!document.body) return;
      if (!mirror) {
        mirror = document.createElement('canvas');
        mirror.setAttribute('data-sim-mirror', '');
        mirror.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:2147483600;background:#05070a;';
      }
      document.body.appendChild(mirror);
      mirrorOn = true;
      drawMirror();
    } else if (!S.scene && mirrorOn) {
      mirrorOn = false;
      if (mirror.parentNode) mirror.parentNode.removeChild(mirror);
    }
  }

  // ---------- Eylemler (uygulamanın kendi butonları) ----------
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
      var hit = labels.some(function (t) { return t && t.length <= 40 && re.test(t); });
      if (hit) {
        b.click();
        return true;
      }
    }
    return false;
  }

  // ---------- Kayıt için akış ----------
  function captureStream(fps) {
    var c = biggestCanvas();
    if (!c || !c.captureStream) return null;
    var stream = c.captureStream(fps || 60);
    masters.forEach(function (m) {
      try {
        if (!m.rec) {
          m.rec = m.ctx.createMediaStreamDestination();
          origConnect.call(m.gain, m.rec);
        }
        m.rec.stream.getAudioTracks().forEach(function (t) { stream.addTrack(t); });
      } catch (e) { /* ses yoksa sadece görüntü */ }
    });
    return stream;
  }

  // ---------- Dış API ----------
  function apply(next) {
    if (!next) return;
    var timeChanged = ('speed' in next && next.speed !== S.speed) || ('paused' in next && next.paused !== S.paused);
    if (timeChanged) rebase();
    for (var k in S) if (k in next) S[k] = next[k];
    if (timeChanged) rebase();
    applyVolume();
    applyScene();
  }

  window.__simBridge = {
    version: 1,
    get settings() { return Object.assign({}, S); },
    apply: apply,
    action: clickAction,
    captureStream: captureStream,
    canvas: biggestCanvas
  };

  window.addEventListener('message', function (ev) {
    var d = ev.data;
    if (!d || d.__sim !== true) return;
    if (d.type === 'settings') apply(d.settings);
    else if (d.type === 'action') clickAction(d.name);
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', applyScene);
  else applyScene();
})();
