/* Fizik Simülasyon Merkezi — grup menüsü + tek kontrol paneli */
(function () {
  'use strict';

  var STORE_KEY = 'simhub-settings';
  var DEFAULTS = {
    speed: 1, paused: false, volume: 1, muted: false, scene: false,
    aspect: 'free', brightness: 1, saturate: 1
  };
  var S = load();
  var catalog = null;
  var flat = []; // { group, variant, gi, vi }
  var current = null;

  var $ = function (id) { return document.getElementById(id); };
  var frame = $('frame');
  var frameBox = $('frameBox');
  var stage = $('stage');

  function load() {
    var s = Object.assign({}, DEFAULTS);
    try { Object.assign(s, JSON.parse(localStorage.getItem(STORE_KEY) || '{}')); } catch (e) { /* yok say */ }
    return s;
  }
  function save() { localStorage.setItem(STORE_KEY, JSON.stringify(S)); }

  // ---------- Simülasyona ayar gönder ----------
  function bridge() {
    try { return frame.contentWindow && frame.contentWindow.__simBridge; } catch (e) { return null; }
  }
  function push() {
    var b = bridge();
    var payload = { speed: S.speed, paused: S.paused, volume: S.volume, muted: S.muted, scene: S.scene };
    if (b) b.apply(payload);
    else if (frame.contentWindow) frame.contentWindow.postMessage({ __sim: true, type: 'settings', settings: payload }, '*');
  }
  function action(name) {
    var b = bridge();
    var ok = b ? b.action(name) : false;
    if (!ok) flash(name === 'burst' ? 'Bu simülasyonda "Patlat" butonu yok' : 'Bu simülasyonda "Yeniden" butonu yok');
  }

  // ---------- Ayar değişimi ----------
  function set(patch) {
    Object.assign(S, patch);
    save();
    render();
    push();
  }

  function render() {
    $('btnPlay').textContent = S.paused ? '▶ Devam' : '❚❚ Duraklat';
    $('speed').value = S.speed;
    $('speedOut').textContent = Number(S.speed).toFixed(2) + '×';
    $('volume').value = S.volume;
    $('volOut').textContent = Math.round(S.volume * 100) + '%';
    $('muted').checked = S.muted;
    $('scene').checked = S.scene;
    $('brightness').value = S.brightness;
    $('briOut').textContent = Math.round(S.brightness * 100) + '%';
    $('saturate').value = S.saturate;
    $('satOut').textContent = Math.round(S.saturate * 100) + '%';
    markChips('speedChips', 'speed', String(S.speed));
    markChips('aspectChips', 'aspect', S.aspect);
    frame.style.filter = 'brightness(' + S.brightness + ') saturate(' + S.saturate + ')';
    layoutFrame();
  }
  function markChips(id, key, val) {
    var list = $(id).querySelectorAll('button');
    for (var i = 0; i < list.length; i++) list[i].classList.toggle('active', list[i].dataset[key] === val);
  }

  function layoutFrame() {
    if (S.aspect === 'free') {
      frameBox.classList.remove('fixed');
      frameBox.style.width = '100%';
      frameBox.style.height = '100%';
      return;
    }
    var p = S.aspect.split('/');
    var ratio = Number(p[0]) / Number(p[1]);
    var W = stage.clientWidth - 24, H = stage.clientHeight - 24;
    var w = W, h = W / ratio;
    if (h > H) { h = H; w = H * ratio; }
    frameBox.classList.add('fixed');
    frameBox.style.width = Math.floor(w) + 'px';
    frameBox.style.height = Math.floor(h) + 'px';
  }
  window.addEventListener('resize', layoutFrame);

  // ---------- Kayıt ----------
  var rec = null, recChunks = [], recStart = 0, recTimer = 0;
  function toggleRec() {
    if (rec) { rec.stop(); return; }
    var b = bridge();
    var stream = b && b.captureStream(60);
    if (!stream) { flash('Kayıt için sahne bulunamadı'); return; }
    var types = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'];
    var type = types.filter(function (t) { return window.MediaRecorder && MediaRecorder.isTypeSupported(t); })[0];
    try { rec = new MediaRecorder(stream, type ? { mimeType: type, videoBitsPerSecond: 8e6 } : undefined); }
    catch (e) { flash('Tarayıcı kaydı desteklemiyor'); return; }
    recChunks = [];
    rec.ondataavailable = function (e) { if (e.data.size) recChunks.push(e.data); };
    rec.onstop = function () {
      clearInterval(recTimer);
      var blob = new Blob(recChunks, { type: rec.mimeType || 'video/webm' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = (current ? current.variant.id : 'sim') + '-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.webm';
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
      rec = null;
      $('btnRec').classList.remove('on');
      $('btnRec').textContent = '● Kaydı Başlat';
      $('recTime').textContent = '';
    };
    rec.start(250);
    recStart = Date.now();
    $('btnRec').classList.add('on');
    $('btnRec').textContent = '■ Kaydı Durdur';
    recTimer = setInterval(function () {
      var s = Math.floor((Date.now() - recStart) / 1000);
      $('recTime').textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
    }, 250);
  }

  // ---------- Bildirim ----------
  var flashEl = null, flashT = 0;
  function flash(msg) {
    if (!flashEl) {
      flashEl = document.createElement('div');
      flashEl.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#18202a;border:1px solid #f5a524;' +
        'color:#ffcf6b;padding:9px 16px;border-radius:8px;font-size:13px;z-index:99;box-shadow:0 8px 30px #000a';
      document.body.appendChild(flashEl);
    }
    flashEl.textContent = msg;
    flashEl.style.display = 'block';
    clearTimeout(flashT);
    flashT = setTimeout(function () { flashEl.style.display = 'none'; }, 2200);
  }

  // ---------- Menü & sayfalar ----------
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function href(g, v) { return '#/' + g.id + '/' + v.id; }

  function buildSide() {
    var html = '';
    catalog.groups.forEach(function (g, gi) {
      html += '<div class="group"><div class="group-title"><span class="num">' + (gi + 1) + '</span>' +
        esc(g.title.split('·')[0]) + '<span class="cnt">' + g.variants.length + '</span></div>';
      g.variants.forEach(function (v) {
        html += '<a class="var" data-key="' + g.id + '/' + v.id + '" href="' + href(g, v) + '">' + esc(v.title) +
          '<small>' + esc(v.note || '') + '</small></a>';
      });
      html += '</div>';
    });
    $('side').innerHTML = html;
  }

  function buildHome() {
    var html = '<h1>Simülasyon Grupları</h1><p>Görünüşü birbirine benzeyen simülasyonlar aynı grupta toplandı. ' +
      'Bir karta tıkla; sağdaki kontrol paneli hepsini aynı şekilde yönetir.</p>';
    catalog.groups.forEach(function (g, gi) {
      html += '<article class="gcard"><header><span class="num">' + (gi + 1) + '</span><h2>' + esc(g.title) + '</h2></header>' +
        '<p>' + esc(g.desc) + '</p><div class="thumbs">';
      g.variants.forEach(function (v) {
        html += '<a class="thumb" href="' + href(g, v) + '">' +
          (v.thumb ? '<img loading="lazy" src="' + v.thumb + '" alt="' + esc(v.title) + '">' : '') +
          '<span>' + esc(v.title) + '<small>' + esc(v.note || '') + '</small></span></a>';
      });
      html += '</div></article>';
    });
    $('home').innerHTML = html;
  }

  function route() {
    var m = location.hash.match(/^#\/([^/]+)\/([^/]+)/);
    var hit = m && flat.filter(function (f) { return f.group.id === m[1] && f.variant.id === m[2]; })[0];
    if (rec) rec.stop();
    if (!hit) {
      current = null;
      $('home').hidden = false;
      $('player').hidden = true;
      frame.removeAttribute('src');
      $('crumb').innerHTML = '';
      markSide(null);
      return;
    }
    current = hit;
    $('home').hidden = true;
    $('player').hidden = false;
    $('crumb').innerHTML = esc(hit.group.title) + ' › <b>' + esc(hit.variant.title) + '</b>';
    $('variantTabs').innerHTML = hit.group.variants.map(function (v) {
      return '<a href="' + href(hit.group, v) + '" class="' + (v === hit.variant ? 'active' : '') + '">' + esc(v.title) + '</a>';
    }).join('');
    markSide(hit.group.id + '/' + hit.variant.id);
    frame.src = hit.variant.file;
    document.title = hit.variant.title + ' · Fizik Simülasyon Merkezi';
    requestAnimationFrame(layoutFrame);
  }
  function markSide(key) {
    var list = $('side').querySelectorAll('a.var');
    for (var i = 0; i < list.length; i++) list[i].classList.toggle('active', list[i].dataset.key === key);
  }
  function step(dir) {
    if (!current) return;
    var i = flat.indexOf(current) + dir;
    i = (i + flat.length) % flat.length;
    location.hash = href(flat[i].group, flat[i].variant).slice(1);
  }

  // iframe yüklenince ayarları uygula + kısayolları iframe içinden de yakala
  frame.addEventListener('load', function () {
    push();
    try {
      frame.contentWindow.addEventListener('keydown', onKey, true);
    } catch (e) { /* farklı köken */ }
  });

  function onKey(e) {
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var k = e.key.toLowerCase();
    var used = true;
    if (e.code === 'Space') set({ paused: !S.paused });
    else if (k === 'r') action('restart');
    else if (k === 'b') action('burst');
    else if (k === 'f') set({ scene: !S.scene });
    else if (k === 'm') set({ muted: !S.muted });
    else if (e.key === 'ArrowRight') step(1);
    else if (e.key === 'ArrowLeft') step(-1);
    else used = false;
    if (used) { e.preventDefault(); e.stopPropagation(); }
  }
  document.addEventListener('keydown', onKey);

  // ---------- Panel olayları ----------
  $('btnPlay').onclick = function () { set({ paused: !S.paused }); };
  $('btnRestart').onclick = function () { action('restart'); };
  $('btnBurst').onclick = function () { action('burst'); };
  $('speed').oninput = function () { set({ speed: Number(this.value) }); };
  $('volume').oninput = function () { set({ volume: Number(this.value), muted: false }); };
  $('muted').onchange = function () { set({ muted: this.checked }); };
  $('scene').onchange = function () { set({ scene: this.checked }); };
  $('brightness').oninput = function () { set({ brightness: Number(this.value) }); };
  $('saturate').oninput = function () { set({ saturate: Number(this.value) }); };
  $('speedChips').onclick = function (e) { if (e.target.dataset.speed) set({ speed: Number(e.target.dataset.speed) }); };
  $('aspectChips').onclick = function (e) { if (e.target.dataset.aspect) set({ aspect: e.target.dataset.aspect }); };
  $('btnRec').onclick = toggleRec;
  $('btnReset').onclick = function () { S = Object.assign({}, DEFAULTS); save(); render(); push(); };
  $('togglePanel').onclick = function () {
    document.body.classList.toggle('panel-closed');
    setTimeout(layoutFrame, 0);
  };

  // ---------- Başlat ----------
  fetch('catalog.json').then(function (r) { return r.json(); }).then(function (c) {
    catalog = c;
    c.groups.forEach(function (g, gi) {
      g.variants.forEach(function (v, vi) {
        if (v.file) flat.push({ group: g, variant: v, gi: gi, vi: vi });
      });
    });
    $('countLine').textContent = c.groups.length + ' grup · ' + flat.length + ' simülasyon';
    buildSide();
    buildHome();
    render();
    route();
  });
  window.addEventListener('hashchange', route);
})();
