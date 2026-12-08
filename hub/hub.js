/* Sim hub — mobil öncelikli: sadece sahne + alt menü. Ekranda görünen = kaydedilen. */
(function () {
  'use strict';

  var KEY = 'simhub-v2';
  var DEF = { speed: 1, paused: false, volume: 1, muted: false, aspect: '9:16', quality: 1080, last: null };
  var S = Object.assign({}, DEF);
  try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* yok say */ }

  var $ = function (id) { return document.getElementById(id); };
  var frame = $('frame'), out = $('out'), stage = $('stage');
  var g = out.getContext('2d', { alpha: false });
  var flat = [], cur = -1;

  function save() { localStorage.setItem(KEY, JSON.stringify(S)); }
  function bridge() {
    try { return frame.contentWindow && frame.contentWindow.__simBridge; } catch (e) { return null; }
  }
  function push() {
    var b = bridge();
    if (b) b.apply({ speed: S.speed, paused: S.paused, volume: S.volume, muted: S.muted });
  }
  function set(p) { Object.assign(S, p); save(); ui(); push(); }

  // ---------- Çıkış canvas'ı (ekran + kayıt) ----------
  var ENGINE = { '9:16': [1440, 1800], '4:5': [1440, 1300], '1:1': [1440, 1100], '16:9': [1920, 960] };
  function size() {
    var p = S.aspect.split(':').map(Number);
    var q = Number(S.quality);
    var w, h;
    if (p[0] <= p[1]) { w = q; h = Math.round(q * p[1] / p[0]); } else { h = q; w = Math.round(q * p[0] / p[1]); }
    w -= w % 2; h -= h % 2; // kodlayıcılar çift boyut ister
    if (out.width !== w || out.height !== h) { out.width = w; out.height = h; }
    // Arkadaki simülasyonu orana uygun boyutta çalıştır: sahne canvas'ı o şekle uzasın
    var vp = ENGINE[S.aspect] || ENGINE['9:16'];
    frame.style.width = vp[0] + 'px';
    frame.style.height = vp[1] + 'px';
    fit();
  }
  function fit() {
    var W = stage.clientWidth, H = stage.clientHeight;
    var cs = getComputedStyle(stage);
    W -= parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
    H -= parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    var k = Math.min(W / out.width, H / out.height);
    out.style.width = Math.floor(out.width * k) + 'px';
    out.style.height = Math.floor(out.height * k) + 'px';
  }
  window.addEventListener('resize', fit);

  var probe = document.createElement('canvas');
  probe.width = probe.height = 1;
  var pg = probe.getContext('2d', { willReadFrequently: true });
  var bg = '#000', bgAt = 0;

  function draw(t) {
    requestAnimationFrame(draw);
    var b = bridge();
    var src = b && b.canvas();
    if (src && t - bgAt > 500) {
      bgAt = t;
      try {
        pg.drawImage(src, 2, 2, 1, 1, 0, 0, 1, 1); // kenar rengini al: boşluklar sahneyle aynı renk olsun
        var d = pg.getImageData(0, 0, 1, 1).data;
        bg = 'rgb(' + d[0] + ',' + d[1] + ',' + d[2] + ')';
      } catch (e) { bg = '#000'; }
    }
    g.fillStyle = bg;
    g.fillRect(0, 0, out.width, out.height);
    if (!src || !src.width || !src.height) return;
    var k = Math.min(out.width / src.width, out.height / src.height);
    var w = src.width * k, h = src.height * k;
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    try { g.drawImage(src, (out.width - w) / 2, (out.height - h) / 2, w, h); } catch (e) { /* atla */ }
  }

  // ---------- Kayıt ----------
  var rec = null, chunks = [], t0 = 0, timer = 0;
  function pickType() {
    var list = [
      // Önce H.264 mp4 (telefonlar/galeri/TikTok doğrudan açar), yoksa webm
      'video/mp4;codecs=avc1.640033,mp4a.40.2', 'video/mp4;codecs=avc1.640028,mp4a.40.2',
      'video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a', 'video/mp4;codecs=avc1',
      'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'
    ];
    for (var i = 0; i < list.length; i++) if (window.MediaRecorder && MediaRecorder.isTypeSupported(list[i])) return list[i];
    return '';
  }
  function toggleRec() {
    if (rec) { rec.stop(); return; }
    if (!out.captureStream || !window.MediaRecorder) { toast('Kayıt desteklenmiyor'); return; }
    var stream = out.captureStream(60);
    var b = bridge();
    if (b) b.audioTracks().forEach(function (tr) { stream.addTrack(tr); });
    var type = pickType();
    var px = out.width * out.height;
    var bps = px >= 2e6 ? 24e6 : px >= 1.5e6 ? 16e6 : 8e6;
    try { rec = new MediaRecorder(stream, { mimeType: type || undefined, videoBitsPerSecond: bps, audioBitsPerSecond: 192e3 }); }
    catch (e) { rec = new MediaRecorder(stream); }
    chunks = [];
    rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
    rec.onstop = function () {
      clearInterval(timer);
      var mime = rec.mimeType || type || 'video/webm';
      var ext = mime.indexOf('mp4') >= 0 ? 'mp4' : 'webm';
      var blob = new Blob(chunks, { type: mime.split(';')[0] });
      var name = 'sim-' + flat[cur].key.replace('/', '-') + '-' + Date.now() + '.' + ext;
      rec = null;
      $('bRec').classList.remove('rec');
      $('recBadge').hidden = true;
      deliver(blob, name);
    };
    rec.start(500);
    t0 = Date.now();
    $('bRec').classList.add('rec');
    $('recBadge').hidden = false;
    $('recTime').textContent = '00:00';
    timer = setInterval(function () {
      var s = Math.floor((Date.now() - t0) / 1000);
      $('recTime').textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
    }, 250);
  }
  function deliver(blob, name) {
    var file;
    try { file = new File([blob], name, { type: blob.type }); } catch (e) { file = null; }
    var mobile = matchMedia('(pointer: coarse)').matches;
    if (mobile && file && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file] }).catch(function () { download(blob, name); });
    } else {
      download(blob, name);
    }
  }
  function download(blob, name) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 10000);
  }

  // ---------- Bildirim ----------
  var tt = 0;
  function toast(msg) {
    var el = $('toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(tt);
    tt = setTimeout(function () { el.hidden = true; }, 1200);
  }

  // ---------- Simülasyon seçimi ----------
  function open(i) {
    if (rec) rec.stop();
    cur = (i + flat.length) % flat.length;
    var f = flat[cur];
    S.last = f.key; save();
    frame.src = f.file;
    toast(f.label);
    markList();
  }
  frame.addEventListener('load', function () {
    push();
    var b = bridge();
    if (b) b.unlockAudio();
  });

  function buildList(groups) {
    var html = '';
    groups.forEach(function (gr, gi) {
      html += '<div class="grp"><div class="grp-n">' + (gi + 1) + '</div><div class="tiles">';
      gr.variants.forEach(function (v, vi) {
        var idx = flat.length;
        flat.push({ key: gr.id + '/' + v.id, file: v.file, label: (gi + 1) + '·' + (vi + 1) });
        html += '<button class="tile" data-i="' + idx + '" aria-label="' + (gi + 1) + '.' + (vi + 1) + '">' +
          (v.thumb ? '<img loading="lazy" alt="" src="' + v.thumb + '">' : '') + '<b>' + (vi + 1) + '</b></button>';
      });
      html += '</div></div>';
    });
    $('list').innerHTML = html;
  }
  function markList() {
    var t = $('list').querySelectorAll('.tile');
    for (var i = 0; i < t.length; i++) t[i].classList.toggle('active', Number(t[i].dataset.i) === cur);
  }

  // ---------- Alt sayfalar ----------
  function sheet(id) {
    ['sheetList', 'sheetSet'].forEach(function (s) { $(s).hidden = s !== id; });
    $('scrim').hidden = !id;
    $('bList').classList.toggle('on', id === 'sheetList');
    $('bSet').classList.toggle('on', id === 'sheetSet');
    if (id === 'sheetList') {
      var a = $('list').querySelector('.tile.active');
      if (a) a.scrollIntoView({ block: 'center' });
    }
  }
  $('scrim').onclick = function () { sheet(null); };
  $('bList').onclick = function () { sheet($('sheetList').hidden ? 'sheetList' : null); };
  $('bSet').onclick = function () { sheet($('sheetSet').hidden ? 'sheetSet' : null); };
  $('list').onclick = function (e) {
    var t = e.target.closest('.tile');
    if (!t) return;
    open(Number(t.dataset.i));
    sheet(null);
  };

  // ---------- Kontroller ----------
  $('bPlay').onclick = function () { set({ paused: !S.paused }); };
  $('bRestart').onclick = function () { var b = bridge(); if (b) b.action('restart'); };
  $('bBurst').onclick = function () { var b = bridge(); if (!(b && b.action('burst'))) toast('—'); };
  $('bRec').onclick = toggleRec;
  $('bMute').onclick = function () { set({ muted: !S.muted }); };
  $('volume').oninput = function () { set({ volume: Number(this.value), muted: false }); };
  function seg(id, key, num) {
    $(id).onclick = function (e) {
      var v = e.target.dataset && e.target.dataset.v;
      if (!v) return;
      if (rec && key !== 'speed') { toast('●'); return; } // kayıt sırasında boyut değişmesin
      var p = {}; p[key] = num ? Number(v) : v;
      set(p);
      size();
    };
  }
  seg('speedSeg', 'speed', true);
  seg('aspectSeg', 'aspect', false);
  seg('qualitySeg', 'quality', true);

  function ui() {
    document.body.classList.toggle('paused', S.paused);
    document.body.classList.toggle('muted', S.muted);
    $('volume').value = S.volume;
    [['speedSeg', S.speed], ['aspectSeg', S.aspect], ['qualitySeg', S.quality]].forEach(function (p) {
      var bs = $(p[0]).querySelectorAll('button');
      for (var i = 0; i < bs.length; i++) bs[i].classList.toggle('active', bs[i].dataset.v === String(p[1]));
    });
  }

  // Her dokunuşta iframe sesini aç (aynı kökenli iframe kullanıcı etkinleşmesini paylaşır)
  document.addEventListener('pointerdown', function () {
    var b = bridge();
    if (b) b.unlockAudio();
  }, true);

  // Kaydırma: sağa/sola sonraki/önceki
  var sx = 0, sy = 0;
  stage.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  stage.addEventListener('touchend', function (e) {
    var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) open(cur + (dx < 0 ? 1 : -1));
  }, { passive: true });

  // Masaüstü kısayolları
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var k = e.key.toLowerCase(), b = bridge();
    if (e.code === 'Space') set({ paused: !S.paused });
    else if (k === 'r' && b) b.action('restart');
    else if (k === 'b' && b) b.action('burst');
    else if (k === 'm') set({ muted: !S.muted });
    else if (k === 'k') toggleRec();
    else if (e.key === 'ArrowRight') open(cur + 1);
    else if (e.key === 'ArrowLeft') open(cur - 1);
    else if (e.key === 'Escape') sheet(null);
    else return;
    e.preventDefault();
  });

  // ---------- Başlat ----------
  fetch('catalog.json').then(function (r) { return r.json(); }).then(function (c) {
    buildList(c.groups.map(function (gr) {
      return { id: gr.id, variants: gr.variants.filter(function (v) { return v.file; }) };
    }));
    ui();
    size();
    var i = flat.findIndex(function (f) { return f.key === S.last; });
    open(i < 0 ? 0 : i);
    requestAnimationFrame(draw);
  });
})();
