/* Sim hub — mobil öncelikli. Sahne = kayıt. Tek ortak oyun paneli. Kayıt = otomatik (baştan patlamaya). */
(function () {
  'use strict';

  var KEY = 'simhub-v4';
  var DEF = {
    speed: 1, paused: false, volume: 1, muted: false,
    aspect: '9:16', quality: 1080, fps: 60, tail: 2.5, max: 60, last: null
  };
  var S = Object.assign({}, DEF);
  try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* yok say */ }

  var $ = function (id) { return document.getElementById(id); };
  var frame = $('frame'), out = $('out'), stage = $('stage');
  var g = out.getContext('2d', { alpha: false });
  var flat = [], cur = -1;
  var pendingMod = null;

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
  // Arkadaki simülasyon orana uygun boyutta çalışır: sahne canvas'ı o şekle uzar
  var ENGINE = { '9:16': [1440, 1800], '4:5': [1440, 1300], '1:1': [1440, 1100], '16:9': [1920, 960] };
  function size() {
    var p = S.aspect.split(':').map(Number);
    var q = Number(S.quality);
    var w, h;
    if (p[0] <= p[1]) { w = q; h = Math.round(q * p[1] / p[0]); } else { h = q; w = Math.round(q * p[0] / p[1]); }
    w -= w % 2; h -= h % 2;
    if (out.width !== w || out.height !== h) { out.width = w; out.height = h; }
    var vp = ENGINE[S.aspect] || ENGINE['9:16'];
    frame.style.width = vp[0] + 'px';
    frame.style.height = vp[1] + 'px';
    fit();
  }
  function fit() {
    var cs = getComputedStyle(stage);
    var W = stage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    var H = stage.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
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
        pg.drawImage(src, 2, 2, 1, 1, 0, 0, 1, 1); // kenar rengi: boşluklar sahneyle aynı renk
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

  // ---------- Otomatik kayıt: yeniden başlat → kaydet → patlama + kuyruk → dur ----------
  var rec = null, chunks = [], t0 = 0, clock = 0, maxT = 0, tailT = 0, burstSeen = false, armT = 0;
  function pickType() {
    var list = [
      'video/mp4;codecs=avc1.640033,mp4a.40.2', 'video/mp4;codecs=avc1.640028,mp4a.40.2',
      'video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a', 'video/mp4;codecs=avc1',
      'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'
    ];
    for (var i = 0; i < list.length; i++) if (window.MediaRecorder && MediaRecorder.isTypeSupported(list[i])) return list[i];
    return '';
  }
  function recBtn() {
    if (rec || armT) stopRec(); else autoRec();
  }
  function autoRec() {
    if (!out.captureStream || !window.MediaRecorder) { toast('Kayıt desteklenmiyor'); return; }
    sheet(null);
    var b = bridge();
    if (!b) return;
    if (S.paused) set({ paused: false });
    b.unlockAudio();
    b.action('restart');
    $('bRec').classList.add('rec');
    $('recBadge').hidden = false;
    $('recTime').textContent = '00:00';
    $('recState').textContent = '';
    // Yeniden başlatmanın oturması için kısa bekleme, sonra kayıt
    armT = setTimeout(function () { armT = 0; startRecorder(); }, 350);
  }
  function startRecorder() {
    var fps = Number(S.fps) || 60;
    var stream = out.captureStream(fps);
    var b = bridge();
    if (b) b.audioTracks().forEach(function (tr) { stream.addTrack(tr); });
    var type = pickType();
    var px = out.width * out.height * (fps / 30);
    var bps = px >= 4e6 ? 30e6 : px >= 2e6 ? 20e6 : px >= 1e6 ? 12e6 : 8e6;
    try { rec = new MediaRecorder(stream, { mimeType: type || undefined, videoBitsPerSecond: bps, audioBitsPerSecond: 192e3 }); }
    catch (e) { rec = new MediaRecorder(stream); }
    chunks = [];
    burstSeen = false;
    rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
    rec.onstop = finish;
    rec.start(500);
    t0 = Date.now();
    clock = setInterval(function () {
      var s = Math.floor((Date.now() - t0) / 1000);
      $('recTime').textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
    }, 250);
    maxT = setTimeout(stopRec, Number(S.max) * 1000);
  }
  function onSimEvent(name) {
    if (name !== 'burst' || !rec || burstSeen) return;
    if (Date.now() - t0 < 300) return; // yeniden başlatmadan kalan sinyal
    burstSeen = true;
    $('recState').textContent = '✸';
    tailT = setTimeout(stopRec, Number(S.tail) * 1000);
  }
  function stopRec() {
    if (armT) { clearTimeout(armT); armT = 0; resetRecUi(); return; }
    clearTimeout(maxT); clearTimeout(tailT);
    if (rec && rec.state !== 'inactive') rec.stop();
  }
  function resetRecUi() {
    clearInterval(clock);
    $('bRec').classList.remove('rec');
    $('recBadge').hidden = true;
  }
  function finish() {
    resetRecUi();
    var mime = rec.mimeType || 'video/webm';
    var ext = mime.indexOf('mp4') >= 0 ? 'mp4' : 'webm';
    var blob = new Blob(chunks, { type: mime.split(';')[0] });
    var name = 'sim-' + flat[cur].game + '-' + flat[cur].label.replace('·', '-') + '-' + Date.now() + '.' + ext;
    rec = null;
    deliver(blob, name);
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
    if (rec || armT) stopRec();
    cur = (i + flat.length) % flat.length;
    var f = flat[cur];
    S.last = f.key; save();
    var b = bridge();
    if (b && frame.dataset.file === f.file) {
      b.selectModule(f.mod);
    } else {
      pendingMod = f.mod;
      frame.dataset.file = f.file;
      frame.src = f.file;
    }
    toast(f.gameTitle + ' ' + f.label);
    markList();
    panelSig = '';
  }
  frame.addEventListener('load', function () {
    push();
    var b = bridge();
    if (!b) return;
    b.on(onSimEvent);
    b.unlockAudio();
    if (pendingMod) {
      var m = pendingMod;
      pendingMod = null;
      setTimeout(function () { b.selectModule(m); }, 250);
    }
  });

  function buildList(c) {
    var byGame = {};
    c.games.forEach(function (gm) { byGame[gm.id] = []; });
    c.groups.forEach(function (gr, gi) {
      gr.variants.forEach(function (v, vi) {
        if (!v.file) return;
        (v.modules || ['nexus']).forEach(function (m) {
          if (byGame[m]) byGame[m].push({ gr: gr, v: v, gi: gi, vi: vi, mod: m });
        });
      });
    });
    var html = '';
    c.games.forEach(function (gm) {
      var list = byGame[gm.id];
      if (!list.length) return;
      html += '<div class="gsec"><div class="gtitle"><b>' + gm.title + '</b><small>' + gm.sub + '</small><i>' + list.length + '</i></div><div class="tiles4">';
      list.forEach(function (e) {
        var idx = flat.length;
        var label = (e.gi + 1) + '·' + (e.vi + 1);
        var base = e.gr.id + '--' + e.v.id;
        flat.push({ key: e.gr.id + '/' + e.v.id + '#' + e.mod, file: e.v.file, mod: e.mod, game: e.mod, gameTitle: gm.title, label: label });
        html += '<button class="tile" data-i="' + idx + '" aria-label="' + gm.title + ' ' + label + '">' +
          '<img loading="lazy" alt="" src="thumbs/' + base + '--' + e.mod + '.jpg" onerror="this.onerror=null;this.src=\'thumbs/' + base + '.jpg\'">' +
          '<b>' + label + '</b></button>';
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
    ['sheetList', 'sheetSet', 'sheetGame'].forEach(function (s) { $(s).hidden = s !== id; });
    $('scrim').hidden = !id;
    $('bList').classList.toggle('on', id === 'sheetList');
    $('bSet').classList.toggle('on', id === 'sheetSet');
    $('bGame').classList.toggle('on', id === 'sheetGame');
    if (id === 'sheetGame') { panelSig = ''; renderPanel(); }
    if (id === 'sheetList') {
      var a = $('list').querySelector('.tile.active');
      if (a) a.scrollIntoView({ block: 'center' });
    }
  }
  $('scrim').onclick = function () { sheet(null); };
  $('bList').onclick = function () { sheet($('sheetList').hidden ? 'sheetList' : null); };
  $('bSet').onclick = function () { sheet($('sheetSet').hidden ? 'sheetSet' : null); };
  $('bGame').onclick = function () { sheet($('sheetGame').hidden ? 'sheetGame' : null); };
  $('list').onclick = function (e) {
    var t = e.target.closest('.tile');
    if (!t) return;
    open(Number(t.dataset.i));
    sheet(null);
  };

  // ---------- Ortak oyun paneli ----------
  // Köprü, açık oyunun kontrollerini tarar; burada hepsi aynı görünümle çizilir.
  var panelSig = '', dragging = false;
  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function sigOf(secs) {
    return JSON.stringify(secs.map(function (s) {
      return [s.title, s.items.map(function (it) {
        return [it.t, it.label || it.title || '', it.opts ? it.opts.map(function (o) { return o.title || o[1]; }) : 0, it.min, it.max];
      })];
    }));
  }
  function ctlHtml(it) {
    switch (it.t) {
      case 'range':
        return '<div class="ctl"><div class="row"><span>' + esc(it.label) + '</span><b data-val="' + it.id + '">' + esc(it.value) + '</b></div>' +
          '<input type="range" data-id="' + it.id + '" min="' + it.min + '" max="' + it.max + '" step="' + it.step + '" value="' + it.v + '"></div>';
      case 'group':
        var cardy = it.opts.length > 6 || it.opts.some(function (o) { return o.sub || o.title.length > 16; });
        return '<div class="ctl"><div class="' + (cardy ? 'cards' : 'chips') + '">' + it.opts.map(function (o) {
          return '<button data-id="' + o.id + '" class="' + (o.on ? 'on' : '') + '">' +
            (cardy ? '<b>' + esc(o.title) + '</b>' + (o.sub ? '<small>' + esc(o.sub) + '</small>' : '') : esc(o.title)) + '</button>';
        }).join('') + '</div></div>';
      case 'toggle':
        return '<button class="tg ' + (it.on ? 'on' : '') + '" data-id="' + it.id + '"><span>' + esc(it.label) + '</span><i></i></button>';
      case 'button':
        return '<button class="actbtn" data-id="' + it.id + '">' + esc(it.title) + (it.sub ? '<small>' + esc(it.sub) + '</small>' : '') + '</button>';
      case 'select':
        return '<div class="ctl"><div class="row"><span>' + esc(it.label) + '</span></div><select data-id="' + it.id + '">' +
          it.opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === it.v ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></div>';
      case 'color':
        return '<div class="ctl"><div class="row"><span>' + esc(it.label) + '</span><input type="color" data-id="' + it.id + '" value="' + esc(it.v) + '"></div></div>';
      case 'text':
        return '<div class="ctl"><div class="row"><span>' + esc(it.label) + '</span></div><input type="' + (it.num ? 'number' : 'text') + '" data-id="' + it.id + '" value="' + esc(it.v) + '"></div>';
    }
    return '';
  }
  function renderPanel() {
    if ($('sheetGame').hidden || dragging) return;
    var b = bridge();
    var box = $('game');
    if (!b || !b.panel) { box.innerHTML = '<div class="empty">…</div>'; return; }
    var secs;
    try { secs = b.panel(); } catch (e) { secs = []; }
    var sig = sigOf(secs);
    if (sig !== panelSig) {
      panelSig = sig;
      var top = box.parentElement.scrollTop;
      box.innerHTML = secs.length ? secs.map(function (s) {
        return '<div class="sec">' + (s.title ? '<h4>' + esc(s.title) + '</h4>' : '') + s.items.map(ctlHtml).join('') + '</div>';
      }).join('') : '<div class="empty">—</div>';
      box.parentElement.scrollTop = top;
      return;
    }
    // aynı yapı: sadece değerleri güncelle
    secs.forEach(function (s) {
      s.items.forEach(function (it) {
        if (it.t === 'range') {
          var r = box.querySelector('input[data-id="' + it.id + '"]');
          if (r && document.activeElement !== r) r.value = it.v;
          var vb = box.querySelector('[data-val="' + it.id + '"]');
          if (vb) vb.textContent = it.value;
        } else if (it.t === 'group') {
          it.opts.forEach(function (o) {
            var e = box.querySelector('[data-id="' + o.id + '"]');
            if (e) e.classList.toggle('on', !!o.on);
          });
        } else if (it.t === 'toggle') {
          var t = box.querySelector('[data-id="' + it.id + '"]');
          if (t) t.classList.toggle('on', !!it.on);
        }
      });
    });
  }
  function actOn(el, value) {
    var b = bridge();
    if (!b) return;
    b.act(Number(el.dataset.id), value);
    setTimeout(renderPanel, 120);
    setTimeout(renderPanel, 450);
  }
  var game = $('game');
  game.addEventListener('click', function (e) {
    var el = e.target.closest('button[data-id]');
    if (el) actOn(el);
  });
  game.addEventListener('input', function (e) {
    var el = e.target;
    if (el.matches('input[type=range]')) {
      dragging = true;
      var b = bridge();
      if (b) b.act(Number(el.dataset.id), el.value);
    }
  });
  game.addEventListener('change', function (e) {
    var el = e.target;
    if (el.matches('input[type=range]')) { dragging = false; setTimeout(renderPanel, 120); return; }
    if (el.matches('select,input')) actOn(el, el.value);
  });
  ['pointerup', 'touchend'].forEach(function (t) { game.addEventListener(t, function () { setTimeout(function () { dragging = false; }, 200); }); });
  setInterval(renderPanel, 700);

  // ---------- Kontroller ----------
  $('bPlay').onclick = function () { set({ paused: !S.paused }); };
  $('bRestart').onclick = function () { var b = bridge(); if (b) b.action('restart'); sheet(null); };
  $('bBurst').onclick = function () { var b = bridge(); if (!(b && b.action('burst'))) toast('Bu oyunda yok'); else sheet(null); };
  $('bRec').onclick = recBtn;
  $('bMute').onclick = function () { set({ muted: !S.muted }); };
  $('volume').oninput = function () { set({ volume: Number(this.value), muted: false }); };
  function seg(id, key, num, resize) {
    $(id).onclick = function (e) {
      var v = e.target.dataset && e.target.dataset.v;
      if (!v) return;
      if (resize && (rec || armT)) { toast('Kayıt sürüyor'); return; }
      var p = {}; p[key] = num ? Number(v) : v;
      set(p);
      if (resize) size();
    };
  }
  seg('aspectSeg', 'aspect', false, true);
  seg('qualitySeg', 'quality', true, true);
  seg('fpsSeg', 'fps', true, false);
  seg('speedSeg', 'speed', true, false);
  seg('tailSeg', 'tail', true, false);
  seg('maxSeg', 'max', true, false);

  function ui() {
    document.body.classList.toggle('paused', S.paused);
    document.body.classList.toggle('muted', S.muted);
    $('volume').value = S.volume;
    [['aspectSeg', S.aspect], ['qualitySeg', S.quality], ['fpsSeg', S.fps], ['speedSeg', S.speed],
     ['tailSeg', S.tail], ['maxSeg', S.max]].forEach(function (p) {
      var bs = $(p[0]).querySelectorAll('button');
      for (var i = 0; i < bs.length; i++) bs[i].classList.toggle('active', bs[i].dataset.v === String(p[1]));
    });
  }

  // Her dokunuşta iframe sesini aç (aynı kökenli iframe kullanıcı etkinleşmesini paylaşır)
  document.addEventListener('pointerdown', function () {
    var b = bridge();
    if (b) b.unlockAudio();
  }, true);

  // Sahnede sağa/sola kaydır: sonraki/önceki
  var sx = 0, sy = 0;
  stage.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  stage.addEventListener('touchend', function (e) {
    var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) open(cur + (dx < 0 ? 1 : -1));
  }, { passive: true });

  // Masaüstü kısayolları
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    var k = e.key.toLowerCase(), b = bridge();
    if (e.code === 'Space') set({ paused: !S.paused });
    else if (k === 'r' && b) b.action('restart');
    else if (k === 'b' && b) b.action('burst');
    else if (k === 'm') set({ muted: !S.muted });
    else if (k === 'k') recBtn();
    else if (k === 'g') sheet('sheetGame');
    else if (e.key === 'ArrowRight') open(cur + 1);
    else if (e.key === 'ArrowLeft') open(cur - 1);
    else if (e.key === 'Escape') sheet(null);
    else return;
    e.preventDefault();
  });

  // ---------- Başlat ----------
  fetch('catalog.json').then(function (r) { return r.json(); }).then(function (c) {
    buildList(c);
    ui();
    size();
    var i = flat.findIndex(function (f) { return f.key === S.last; });
    open(i < 0 ? 0 : i);
    requestAnimationFrame(draw);
  });
})();
