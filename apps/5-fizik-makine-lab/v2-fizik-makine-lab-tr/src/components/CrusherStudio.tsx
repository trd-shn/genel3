import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Dices,
  Flame,
  Gauge,
  Lock,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Square,
  Unlock,
  Upload,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ARENA_SHAPES, type ArenaShape } from '../engine/arena';
import { audio, POP_SOUNDS, type PopSound } from '../engine/audio';
import {
  CrusherSim,
  defaultConfig,
  evaluateSeed,
  type BurstMode,
  type CrusherConfig,
  type CrusherStats,
  type ViralCheckResult,
} from '../engine/crusher';
import { MACHINE_SPECS, MACHINES, type MachineId } from '../engine/machines';
import { randomSeed, RNG } from '../engine/rng';
import {
  BACKDROPS,
  BALL_STYLES,
  clearSpriteCache,
  EFFECTS,
  PALETTES,
  RAM_STYLES,
  type Backdrop,
  type BallStyle,
  type Effect,
  type RamStyle,
} from '../engine/styles';
import { Btn, Chips, Section, Slider, Stat, Toggle } from './ui';

export interface GalleryPreset {
  name: string;
  author: string;
  tag: string;
  patch: Partial<CrusherConfig>;
}

export interface Brand {
  key: string;
  accent: string;
  machines: MachineId[];
  defaults: Partial<CrusherConfig>;
  arenas?: readonly ArenaShape[];
  ballStyles?: readonly BallStyle[];
  ramStyles?: readonly RamStyle[];
  palettes?: string[];
  backdrops?: readonly Backdrop[];
  effects?: readonly Effect[];
  sounds?: readonly PopSound[];
  allowImages?: boolean;
  seedTools?: boolean;
  takeFinder?: boolean;
  presets?: GalleryPreset[];
}

const ARENA_TR: Record<ArenaShape, string> = {
  Ring: 'Halka',
  Oval: 'Oval',
  Capsule: 'Kapsül',
  Square: 'Kare',
  'Rounded square': 'Yumuşak Kare',
  Triangle: 'Üçgen',
  Diamond: 'Elmas',
  Pentagon: 'Beşgen',
  Hexagon: 'Altıgen',
  Octagon: 'Sekizgen',
  Star: 'Yıldız',
  Heart: 'Kalp',
  Cross: 'Artı / Haç',
  Flower: 'Çiçek',
  Cog: 'Dişli Çark',
  Shield: 'Kalkan',
  Drop: 'Damla',
  Arch: 'Kemer',
  Clover: 'Yonca',
};

const BALL_TR: Record<BallStyle, string> = {
  Glossy: 'Parlak',
  Flat: 'Düz Mat',
  Glass: 'Cam',
  Marble: 'Mermer',
  Neon: 'Neon',
  Pixel: 'Piksel',
  Metal: 'Metal',
  Matte: 'Saten Mat',
  Bubble: 'Baloncuk',
  Face: 'Yüzlü',
  Planet: 'Gezegen',
  Emoji: 'Emoji',
  Image: 'Özel Resim',
};

const RAM_TR: Record<RamStyle, string> = {
  Steel: 'Fırçalı Çelik',
  Chrome: 'Krom Ayna',
  Hazard: 'İkaz Şeritli',
  Neon: 'Neon',
  Wood: 'Ahşap',
  Crystal: 'Kristal',
  Granite: 'Granit',
  Carbon: 'Karbon Fiber',
  Gold: 'Altın',
  Copper: 'Bakır',
  Rust: 'Paslı Demir',
  Concrete: 'Beton',
  Lava: 'Lav',
  Ice: 'Buz',
  Obsidian: 'Obsidyen',
  Titanium: 'Titanyum',
  Plastic: 'Polimer',
  'Tread plate': 'Baklava Sac',
};

const BG_TR: Record<Backdrop, string> = {
  Factory: 'Fabrika',
  Studio: 'Stüdyo',
  Blueprint: 'Teknik Çizim',
  Night: 'Gece',
  Grid: 'Izgara',
  Sunset: 'Gün Batımı',
  Starfield: 'Uzay',
  Paper: 'Kağıt',
  Black: 'Siyah',
  Image: 'Özel Resim',
};

const EFFECT_TR: Record<Effect, string> = {
  Confetti: 'Konfeti',
  Sparks: 'Kıvılcım',
  Shockwave: 'Şok Dalgası',
  Bubbles: 'Baloncuk',
  Smoke: 'Duman',
  Stars: 'Yıldız',
  Shards: 'Kırık Parça',
  Hearts: 'Kalp',
  Pixels: 'Piksel',
  Ring: 'Halka',
  Lightning: 'Şimşek',
  Splash: 'Sıçrama',
  Fireworks: 'Havai Fişek',
  None: 'Kapalı',
};

const SOUND_TR: Record<PopSound, string> = {
  Pop: 'Patlama (Pop)',
  Bubble: 'Baloncuk',
  Cork: 'Mantar Tıpa',
  'Egg crack': 'Yumurta Çat',
  Glass: 'Cam Tını',
  Click: 'Tık',
  Marimba: 'Marimba',
  Bell: 'Çan',
  Drop: 'Su Damlası',
  Snap: 'Şaklama',
  Blip: 'Bip',
  'Wood knock': 'Ahşap Tok',
  Laser: 'Lazer',
  Thud: 'Tok Vuruş',
};

const PALETTE_TR: Record<string, string> = {
  Candy: 'Şeker',
  Rainbow: 'Gökkuşağı',
  Ocean: 'Okyanus',
  Sunset: 'Gün Batımı',
  Neon: 'Neon',
  Pastel: 'Pastel',
  Fire: 'Ateş',
  Forest: 'Orman',
  Gold: 'Altın',
  Mono: 'Monokrom',
};

const RESET_KEYS: (keyof CrusherConfig)[] = [
  'machine',
  'arena',
  'ballR',
  'seed',
  'startBalls',
  'splitInto',
  'burstMode',
  'burstCount',
];

function pickMime() {
  const c = [
    'video/mp4;codecs=avc1',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  for (const m of c) if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) return m;
  return '';
}

export default function CrusherStudio({ brand }: { brand: Brand }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const simRef = useRef<CrusherSim | null>(null);
  const [cfg, setCfg] = useState<CrusherConfig>(() =>
    defaultConfig({ machine: brand.machines[0], seed: 777, ...brand.defaults }),
  );
  const cfgRef = useRef(cfg);
  const [playing, setPlaying] = useState(true);
  const playingRef = useRef(true);
  const [stats, setStats] = useState<CrusherStats | null>(null);
  const [seedLocked, setSeedLocked] = useState(false);
  const lockRef = useRef(false);
  const [autoLoop, setAutoLoop] = useState(true);
  const loopRef = useRef(true);
  const [tab, setTab] = useState<'machine' | 'balls' | 'look' | 'text' | 'rules'>('machine');
  const [recording, setRecording] = useState(false);
  const recRef = useRef<MediaRecorder | null>(null);
  const [recMsg, setRecMsg] = useState('');
  const [soundOn, setSoundOn] = useState(true);
  const [volume, setVolume] = useState(0.6);
  const scaleRef = useRef(0.5);
  const recordingRef = useRef(false);

  // Splitworks viral seed finder
  const [searching, setSearching] = useState(false);
  const [viralRes, setViralRes] = useState<ViralCheckResult | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => { playingRef.current = playing; }, [playing]);
  useEffect(() => { lockRef.current = seedLocked; }, [seedLocked]);
  useEffect(() => { loopRef.current = autoLoop; }, [autoLoop]);

  // Ana simülasyon döngüsü
  useEffect(() => {
    const sim = new CrusherSim(cfgRef.current);
    simRef.current = sim;
    setStats(sim.stats());
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let statT = 0;
    let doneAt = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const canvas = canvasRef.current;
      if (!canvas) return;
      const g = canvas.getContext('2d');
      if (!g) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (playingRef.current) {
        acc += dt;
        let steps = 0;
        while (acc >= 1 / 60 && steps < 2) {
          sim.step();
          acc -= 1 / 60;
          steps++;
        }
        if (acc > 0.1) acc = 0;
      }
      sim.render(g, scaleRef.current);
      statT += dt;
      if (statT > 0.08) {
        statT = 0;
        setStats(sim.stats());
      }
      if (sim.state === 'done') {
        if (!doneAt) doneAt = now;
        if (recordingRef.current && recRef.current && now - doneAt > 600) {
          recRef.current.stop();
        } else if (!recordingRef.current && loopRef.current && now - doneAt > 1800) {
          doneAt = 0;
          const seed = lockRef.current ? cfgRef.current.seed : randomSeed();
          const next = { ...cfgRef.current, seed };
          cfgRef.current = next;
          setCfg(next);
          sim.reset(next);
        }
      } else {
        doneAt = 0;
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Canvas boyutlandırma (9:16 dikey)
  useEffect(() => {
    const fit = () => {
      const wrap = wrapRef.current, canvas = canvasRef.current;
      if (!wrap || !canvas) return;
      const H = Math.max(380, Math.min(wrap.clientHeight, (wrap.clientWidth * 16) / 9));
      const Wc = (H * 9) / 16;
      canvas.style.height = `${H}px`;
      canvas.style.width = `${Wc}px`;
      if (recordingRef.current) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const px = Math.round(Wc * dpr);
      canvas.width = px;
      canvas.height = Math.round((px * 16) / 9);
      scaleRef.current = px / 1080;
      clearSpriteCache();
    };
    fit();
    const ro = new ResizeObserver(fit);
    if (wrapRef.current) ro.observe(wrapRef.current);
    return () => ro.disconnect();
  }, []);

  const update = useCallback((patch: Partial<CrusherConfig>) => {
    audio.ensure();
    const prev = cfgRef.current;
    const next = { ...prev, ...patch };
    cfgRef.current = next;
    setCfg(next);
    const sim = simRef.current;
    if (!sim) return;
    const needReset = RESET_KEYS.some((k) => prev[k] !== next[k]);
    if (needReset) sim.reset(next);
    else sim.cfg = next;
    if (patch.ballImage !== undefined || patch.palette || patch.ballStyle) clearSpriteCache();
  }, []);

  const restart = (newSeed = !lockRef.current) => {
    audio.ensure();
    const seed = newSeed ? randomSeed() : cfgRef.current.seed;
    const next = { ...cfgRef.current, seed };
    cfgRef.current = next;
    setCfg(next);
    simRef.current?.reset(next);
    setPlaying(true);
  };

  /** Canlı arenaya güvenli boşluklara ekstra top bırakır (hızlı doluluk testi için). */
  const dropExtraBalls = (count: number) => {
    audio.ensure();
    const sim = simRef.current;
    if (!sim || sim.state !== 'run') return;
    let added = 0;
    const r = sim.cfg.ballR;
    const baseN = sim.n;
    for (let k = 0; k < count * 18 && added < count; k++) {
      const q = sim.arena.randomPoint(() => sim.rng.next(), r * 1.15);
      if (!q) continue;
      if (sim.fits(q[0], q[1], baseN)) {
        const a = sim.rng.range(0, Math.PI * 2);
        const col = sim.cfg.machine === 'takeover' ? 100 + (added % 2) : sim.rng.int(0, 5);
        sim.addBall(q[0], q[1], Math.cos(a) * 180, Math.sin(a) * 180, col);
        added++;
      }
    }
    if (added === 0 && sim.n > 50) {
      sim.burst('full');
    } else if (added > 0) {
      audio.pop(sim.cfg.sound, 1.1);
    }
    setStats(sim.stats());
  };

  const dice = () => {
    const r = new RNG(randomSeed());
    const pal = brand.palettes ?? Object.keys(PALETTES);
    update({
      machine: r.pick(brand.machines),
      arena: r.pick(brand.arenas ?? ARENA_SHAPES),
      ballStyle: r.pick(brand.ballStyles ?? BALL_STYLES),
      ramStyle: r.pick(brand.ramStyles ?? RAM_STYLES),
      palette: r.pick(pal),
      backdrop: r.pick(brand.backdrops ?? BACKDROPS),
      effect: r.pick(brand.effects ?? EFFECTS),
      sound: r.pick(brand.sounds ?? POP_SOUNDS),
      ramColor: r.pick(['#ff4d8d', '#4cc9f0', '#80ed99', '#ffb703', '#c77dff', '#ff7b39']),
      seed: randomSeed(),
    });
  };

  const runViralSearch = () => {
    if (searching) return;
    setSearching(true);
    setViralRes(null);
    // Tarayıcı arayüzünü kilitlemeden 6 seed test et
    setTimeout(() => {
      let best: ViralCheckResult | null = null;
      const base = cfgRef.current;
      for (let k = 0; k < 5; k++) {
        const sd = randomSeed();
        const res = evaluateSeed(base, sd, 38);
        if (!best || res.passed > best.passed || (res.passed === best.passed && (res.burstAt ?? 99) < (best.burstAt ?? 99))) {
          best = res;
        }
        if (best.passed === 6) break;
      }
      if (best) {
        setViralRes(best);
        setSeedLocked(true);
        const next = { ...base, seed: best.seed };
        cfgRef.current = next;
        setCfg(next);
        simRef.current?.reset(next);
        if (simRef.current && best.target) simRef.current.target = best.target;
        setPlaying(true);
      }
      setSearching(false);
    }, 30);
  };

  const loadImage = (file: File, kind: 'ball' | 'bg') => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        if (kind === 'ball') update({ ballImage: img, ballStyle: 'Image' });
        else update({ bgImage: img, backdrop: 'Image' });
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  };

  const toggleSound = () => {
    audio.ensure();
    audio.enabled = !soundOn;
    setSoundOn(!soundOn);
  };

  const record = () => {
    const canvas = canvasRef.current;
    if (!canvas || recording) return;
    const mime = pickMime();
    if (!mime || !canvas.captureStream) {
      setRecMsg('Bu tarayıcı video kaydını desteklemiyor. Chrome veya Edge kullanın.');
      return;
    }
    audio.ensure();
    recordingRef.current = true;
    canvas.width = 1080;
    canvas.height = 1920;
    scaleRef.current = 1;
    clearSpriteCache();
    const stream = canvas.captureStream(60);
    audio.recDest?.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 12_000_000 });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      const blob = new Blob(chunks, { type: mime.split(';')[0] });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${brand.key}-${cfgRef.current.machine}-seed${cfgRef.current.seed}.${mime.includes('mp4') ? 'mp4' : 'webm'}`;
      a.click();
      recordingRef.current = false;
      recRef.current = null;
      setRecording(false);
      setRecMsg('Video kaydedildi ✓ (1080 × 1920 Full HD · Sesli)');
      const wrap = wrapRef.current;
      if (wrap && canvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const px = Math.round(canvas.clientWidth * dpr);
        canvas.width = px;
        canvas.height = Math.round((px * 16) / 9);
        scaleRef.current = px / 1080;
        clearSpriteCache();
      }
    };
    recRef.current = rec;
    restart(!lockRef.current);
    rec.start(250);
    setRecording(true);
    setRecMsg('Kayıt sürüyor… Platform patladığında 1080×1920 video otomatik indirilecek.');
  };

  const stopRec = () => recRef.current?.stop();

  const copyCaption = () => {
    const mName = MACHINES[cfg.machine];
    const tgt = (stats?.target ?? 1500).toLocaleString('tr-TR');
    const txt = `${mName} hiç durmazsa ne olur? ${tgt} topa ulaşır mı? 👇\n#oddlysatisfying #satisfying #physics #simulation #fizik #simülasyon`;
    navigator.clipboard?.writeText(txt);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const A = brand.accent;
  const s = stats;
  const fillPct = s ? Math.min(100, s.fill * 100) : 0;
  const danger = s?.state === 'run' && fillPct > 76;
  const spec = MACHINE_SPECS[cfg.machine];

  return (
    <div className="space-y-4">
      {/* Hazır Galeri Şablonları (NexusBoxLab için) */}
      {brand.presets && brand.presets.length > 0 && (
        <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3">
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-zinc-400">
              <Sparkles className="h-3.5 w-3.5" style={{ color: A }} />
              Galeriden Hazır Tasarımlar (Tek Tıkla Yükle)
            </span>
            <span className="text-[10px] text-zinc-500">{brand.presets.length} şablon</span>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {brand.presets.map((pr) => (
              <button
                key={pr.name}
                type="button"
                onClick={() => update({ ...pr.patch, seed: randomSeed() })}
                className="group flex shrink-0 flex-col rounded-xl border border-white/[0.08] bg-zinc-900/70 px-3 py-2 text-left transition hover:border-white/25 hover:bg-zinc-900"
              >
                <span className="text-xs font-bold text-zinc-100 group-hover:text-white">{pr.name}</span>
                <span className="mt-0.5 text-[10px] text-zinc-500">
                  {pr.author} · <span style={{ color: A }}>{pr.tag}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-4 xl:flex-row">
        {/* SAHNE (9:16 Dikey) */}
        <div className="flex flex-col items-center gap-2.5 xl:flex-1">
          {/* Üst aksiyon çubuğu */}
          <div className="flex w-full flex-wrap items-center justify-center gap-1.5">
            <Btn onClick={() => { audio.ensure(); setPlaying(!playing); }}>
              {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {playing ? 'Duraklat' : 'Oynat'}
            </Btn>
            <Btn onClick={() => restart()}>
              <RotateCcw className="h-3.5 w-3.5" />
              Yeniden
            </Btn>
            <Btn onClick={() => dropExtraBalls(25)} title="Platforma güvenli boşluklara +25 top ekle">
              <Plus className="h-3.5 w-3.5" />
              +25 Top
            </Btn>
            <Btn onClick={() => dropExtraBalls(150)} title="Hızlı patlama testi için +150 top ekle">
              <Plus className="h-3.5 w-3.5" />
              +150
            </Btn>
            <Btn onClick={dice} title="Rastgele makine ve görünüm">
              <Dices className="h-3.5 w-3.5" />
              Zar At
            </Btn>
            <Btn onClick={toggleSound} title={soundOn ? 'Sesi kapat' : 'Sesi aç'}>
              {soundOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5 text-zinc-500" />}
            </Btn>
            {recording ? (
              <Btn onClick={stopRec} primary accent="#ef4444">
                <Square className="h-3 w-3 fill-current" />
                Durdur ve İndir
              </Btn>
            ) : (
              <Btn onClick={record} primary accent={A}>
                <Video className="h-3.5 w-3.5" />
                1080p Video Kaydet
              </Btn>
            )}
          </div>

          {/* Seed & otomatik döngü çubuğu */}
          {brand.seedTools !== false && (
            <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-zinc-400">
              <span className="font-mono text-[11px] text-zinc-500">{spec.code}</span>
              <span className="text-zinc-700">·</span>
              <span>Seed:</span>
              <input
                value={cfg.seed}
                onChange={(e) => {
                  const v = parseInt(e.target.value.replace(/\D/g, '') || '0', 10);
                  update({ seed: v });
                }}
                className="w-20 rounded-md border border-white/10 bg-zinc-900 px-2 py-0.5 font-mono text-xs tabular-nums text-zinc-100 outline-none focus:border-white/30"
              />
              <button
                type="button"
                onClick={() => setSeedLocked(!seedLocked)}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold transition ${
                  seedLocked ? 'text-zinc-950' : 'border border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10'
                }`}
                style={seedLocked ? { background: A } : undefined}
                title="Seed’i kilitle: Yeniden başlatıldığında birebir aynı koşuyu oynatır"
              >
                {seedLocked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                {seedLocked ? 'Kilitli' : 'Kilitle'}
              </button>
              <label className="ml-1 inline-flex cursor-pointer items-center gap-1.5 text-[11px]">
                <input
                  type="checkbox"
                  checked={autoLoop}
                  onChange={(e) => setAutoLoop(e.target.checked)}
                  className="accent-white"
                />
                Otomatik döngü
              </label>
              {s?.state === 'run' && (
                <button
                  type="button"
                  onClick={() => { audio.ensure(); simRef.current?.burst('full'); }}
                  className="inline-flex items-center gap-1 rounded-md border border-orange-500/30 bg-orange-500/10 px-2 py-0.5 text-[11px] font-semibold text-orange-300 hover:bg-orange-500/20"
                  title="Platform patlama efektini şimdi tetikle"
                >
                  <Flame className="h-3 w-3" /> Patlat
                </button>
              )}
            </div>
          )}

          {/* 9:16 Canlı Fizik Kanvası */}
          <div ref={wrapRef} className="relative flex h-[min(78vh,860px)] w-full items-start justify-center">
            <canvas
              ref={canvasRef}
              onClick={() => audio.ensure()}
              className="rounded-2xl shadow-[0_24px_80px_rgba(0,0,0,0.85)] ring-1 ring-white/15"
              style={{ background: '#050608' }}
            />
          </div>

          {recMsg && (
            <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-zinc-900/90 px-3 py-1.5 text-xs text-zinc-200">
              {recording && <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />}
              {recMsg}
            </div>
          )}
        </div>

        {/* SAĞ SANAYİ KONTROL & TELEMETRİ PANELİ */}
        <div className="w-full shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-[#0d0f13]/95 shadow-2xl xl:w-[390px]">
          {/* Sanayi Başlık & Canlı Basınç Telemetrisi */}
          <div className="border-b border-white/[0.06] bg-white/[0.02] p-3">
            <div className="mb-2 flex items-center justify-between text-[10px] font-mono uppercase tracking-wider">
              <span className="flex items-center gap-1.5 font-bold text-zinc-300">
                <Gauge className="h-3.5 w-3.5" style={{ color: A }} />
                {s?.machineCode ?? spec.code}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-bold ${
                  s?.state !== 'run'
                    ? 'bg-red-500/20 text-red-300'
                    : danger
                      ? 'animate-pulse bg-orange-500/20 text-orange-300'
                      : 'bg-emerald-500/15 text-emerald-300'
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${s?.state !== 'run' ? 'bg-red-400' : danger ? 'bg-orange-400' : 'bg-emerald-400'}`} />
                {s?.state !== 'run' ? 'PLATFORM PATLADI' : danger ? 'KRİTİK BASINÇ' : 'ÇALIŞIYOR'}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              <Stat label="Top" value={(s?.burstBalls ?? s?.balls ?? 0).toLocaleString('tr-TR')} accent={A} />
              <Stat label="Ezilen" value={(s?.crushes ?? 0).toLocaleString('tr-TR')} />
              <Stat label="Süre" value={`${(s?.burstAt ?? s?.time ?? 0).toFixed(1)}s`} />
              <Stat label="Hedef" value={(s?.target ?? 0).toLocaleString('tr-TR')} />
            </div>

            <div className="mt-1.5 grid grid-cols-3 gap-1.5">
              <Stat label="Basınç" value={`${s?.pressureBar ?? 0}`} sub="BAR" />
              <Stat label="Tonaj" value={`${s?.tonnage ?? 0}T`} sub={`maks ${spec.tonnage}T`} />
              <Stat
                label="Sıkışan"
                value={String(s?.squeezing ?? 0)}
                accent={(s?.squeezing ?? 0) > 0 ? '#facc15' : '#a1a1aa'}
                sub="anlık top"
              />
            </div>

            {/* Platform Doluluk / Gerilim Çubuğu */}
            <div className="mt-2.5">
              <div className="mb-1 flex justify-between font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                <span>Platform Kapasitesi</span>
                <span className={danger || s?.state !== 'run' ? 'font-bold text-red-400' : ''}>
                  {s?.state === 'run' ? `%${fillPct.toFixed(0)} dolu` : 'İNFLAK ETTİ'}
                </span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-zinc-800/90 p-0.5 ring-1 ring-white/5">
                <div
                  className="h-full rounded-full transition-all duration-150"
                  style={{
                    width: `${s?.state === 'run' ? fillPct : 100}%`,
                    background:
                      fillPct > 84 || s?.state !== 'run'
                        ? 'linear-gradient(90deg,#f97316,#ef4444)'
                        : fillPct > 60
                          ? 'linear-gradient(90deg,#84cc16,#facc15)'
                          : A,
                  }}
                />
              </div>
            </div>

            {/* Color Takeover canlı takım barı */}
            {cfg.machine === 'takeover' && s && (
              <div className="mt-2">
                <div className="mb-1 flex justify-between font-mono text-[10px] font-bold">
                  <span style={{ color: cfg.teamColors[0] }}>TAKIM 1: {s.teams[0]}</span>
                  <span style={{ color: cfg.teamColors[1] }}>TAKIM 2: {s.teams[1]}</span>
                </div>
                <div className="flex h-2 overflow-hidden rounded-full bg-zinc-800">
                  <div style={{ width: `${(s.teams[0] / Math.max(1, s.teams[0] + s.teams[1])) * 100}%`, background: cfg.teamColors[0] }} />
                  <div style={{ width: `${(s.teams[1] / Math.max(1, s.teams[0] + s.teams[1])) * 100}%`, background: cfg.teamColors[1] }} />
                </div>
              </div>
            )}
          </div>

          {/* Splitworks 6-Kriter Otomatik Seed Bulucu */}
          {brand.takeFinder && (
            <div className="border-b border-white/[0.06] bg-orange-500/[0.04] px-3 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-bold text-orange-300">Viral Take / Seed Bulucu</div>
                  <div className="text-[10px] text-zinc-500">6 Splitworks kuralını geçen seed’i tarar</div>
                </div>
                <Btn onClick={runViralSearch} primary accent={A} disabled={searching}>
                  <Sparkles className="h-3.5 w-3.5" />
                  {searching ? 'Taranıyor…' : 'Take Bul'}
                </Btn>
              </div>
              {viralRes && (
                <div className="mt-2 rounded-lg border border-white/10 bg-zinc-950/80 p-2 font-mono text-[10px]">
                  <div className="mb-1 flex items-center justify-between text-zinc-200">
                    <span>
                      Seed <b>#{viralRes.seed}</b> · {viralRes.passed}/6 kriter geçti
                    </span>
                    <button type="button" onClick={() => setViralRes(null)} className="text-zinc-500 hover:text-white">
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {viralRes.checks.map((ck) => (
                      <div key={ck.label} className="flex items-center gap-1 text-[9.5px]">
                        <span className={ck.ok ? 'text-emerald-400' : 'text-zinc-600'}>{ck.ok ? '✓' : '·'}</span>
                        <span className={ck.ok ? 'text-zinc-200' : 'text-zinc-500'}>{ck.detail}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Sekmeler */}
          <div className="flex border-b border-white/[0.06] bg-zinc-950/60 text-[10.5px] font-bold uppercase tracking-wider">
            {(
              [
                ['machine', 'Makine'],
                ['balls', 'Toplar'],
                ['look', 'Görünüm'],
                ['text', 'Metin/Ses'],
                ['rules', 'Kurallar'],
              ] as const
            ).map(([id, lbl]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`flex-1 py-2.5 transition ${tab === id ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
                style={tab === id ? { boxShadow: `inset 0 -2px 0 ${A}` } : undefined}
              >
                {lbl}
              </button>
            ))}
          </div>

          {/* Sekme içerikleri */}
          <div className="max-h-[58vh] overflow-y-auto">
            {tab === 'machine' && (
              <>
                <Section title={`Sanayi Makinesi (${brand.machines.length})`}>
                  <Chips
                    value={cfg.machine}
                    options={brand.machines.map((m) => ({
                      value: m,
                      label: MACHINES[m],
                      sub: MACHINE_SPECS[m].code,
                    }))}
                    onChange={(v) => update({ machine: v })}
                    accent={A}
                    cols={2}
                  />
                </Section>
                <Section title={`Platform / Arena Şekli (${(brand.arenas ?? ARENA_SHAPES).length})`}>
                  <Chips
                    value={cfg.arena}
                    options={(brand.arenas ?? ARENA_SHAPES).map((sh) => ({
                      value: sh,
                      label: ARENA_TR[sh],
                    }))}
                    onChange={(v) => update({ arena: v })}
                    accent={A}
                    cols={3}
                  />
                  {cfg.arena !== 'Ring' && (
                    <Slider
                      label="Tambur dönüş hızı (cepleri boşaltır)"
                      value={cfg.spin}
                      min={0}
                      max={1.2}
                      step={0.05}
                      onChange={(v) => update({ spin: v })}
                      fmt={(v) => `${v.toFixed(2)} rad/s`}
                    />
                  )}
                </Section>
                <Section title="Kinematik ve Yerçekimi">
                  <Slider
                    label="Makine hızı"
                    value={cfg.speed}
                    min={0.25}
                    max={2.5}
                    step={0.05}
                    onChange={(v) => update({ speed: v })}
                    fmt={(v) => `${v.toFixed(2)}×`}
                  />
                  <Slider
                    label="Yerçekimi"
                    value={cfg.gravity}
                    min={0}
                    max={3600}
                    step={50}
                    onChange={(v) => update({ gravity: v })}
                    fmt={(v) => `${(v / 173).toFixed(1)} m/s²`}
                  />
                  <Slider
                    label="Duvar sekmesi"
                    value={cfg.bounce}
                    min={0}
                    max={0.98}
                    step={0.01}
                    onChange={(v) => update({ bounce: v })}
                    fmt={(v) => v.toFixed(2)}
                  />
                </Section>
              </>
            )}

            {tab === 'balls' && (
              <>
                <Section title={`Top Stili (${(brand.ballStyles ?? BALL_STYLES).length})`}>
                  <Chips
                    value={cfg.ballStyle}
                    options={([...(brand.ballStyles ?? BALL_STYLES), ...(cfg.ballImage ? (['Image'] as const) : [])] as BallStyle[]).map(
                      (b) => ({ value: b, label: BALL_TR[b] }),
                    )}
                    onChange={(v) => update({ ballStyle: v })}
                    accent={A}
                    cols={3}
                  />
                </Section>
                <Section title="Renk Paleti">
                  <Chips
                    value={cfg.palette}
                    options={(brand.palettes ?? Object.keys(PALETTES)).map((p) => ({
                      value: p,
                      label: PALETTE_TR[p] ?? p,
                    }))}
                    onChange={(v) => update({ palette: v })}
                    accent={A}
                    cols={3}
                  />
                  <div className="flex gap-1 pt-0.5">
                    {(PALETTES[cfg.palette] ?? []).map((c) => (
                      <span key={c} className="h-3.5 flex-1 rounded-sm ring-1 ring-white/10" style={{ background: c }} />
                    ))}
                  </div>
                </Section>
                <Section title="Top Fiziği ve Çoğalma">
                  <Slider
                    label="Top yarıçapı"
                    value={cfg.ballR}
                    min={5.5}
                    max={16}
                    step={0.5}
                    onChange={(v) => update({ ballR: v })}
                    fmt={(v) => `${v} px`}
                  />
                  <Slider
                    label="Başlangıç top sayısı"
                    value={cfg.startBalls}
                    min={1}
                    max={25}
                    onChange={(v) => update({ startBalls: v })}
                  />
                  <Slider
                    label="Ezilince bölünme"
                    value={cfg.splitInto}
                    min={2}
                    max={4}
                    onChange={(v) => update({ splitInto: v })}
                    fmt={(v) => `1 → ${v} top`}
                  />
                  <Slider
                    label="Sıkışma ezilme hassasiyeti"
                    value={cfg.sensitivity}
                    min={0}
                    max={1}
                    step={0.05}
                    onChange={(v) => update({ sensitivity: v })}
                    fmt={(v) => (v < 0.34 ? 'Çok Sert' : v < 0.67 ? 'Gerçekçi' : 'Hassas')}
                  />
                  <Toggle
                    label="Sıkışan topu yassılaştır"
                    hint="Kıstırılan toplar patlamadan önce elips gibi ezilir"
                    value={cfg.showSquash}
                    onChange={(v) => update({ showSquash: v })}
                    accent={A}
                  />
                </Section>
                {brand.allowImages && (
                  <Section title="Toplara Kendi Fotoğrafını / Logonu Koy">
                    <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-white/20 bg-white/[0.02] px-3 py-2.5 text-xs text-zinc-300 hover:border-white/40 hover:bg-white/[0.05]">
                      <Upload className="h-3.5 w-3.5" />
                      Resim Yükle (PNG/JPG)
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => e.target.files?.[0] && loadImage(e.target.files[0], 'ball')}
                        className="hidden"
                      />
                    </label>
                  </Section>
                )}
              </>
            )}

            {tab === 'look' && (
              <>
                <Section title={`Çekiç / Ram Malzemesi (${(brand.ramStyles ?? RAM_STYLES).length})`}>
                  <Chips
                    value={cfg.ramStyle}
                    options={(brand.ramStyles ?? RAM_STYLES).map((rs) => ({
                      value: rs,
                      label: RAM_TR[rs],
                    }))}
                    onChange={(v) => update({ ramStyle: v })}
                    accent={A}
                    cols={3}
                  />
                  <div className="flex items-center gap-4 pt-1 text-xs text-zinc-300">
                    <label className="flex items-center gap-2">
                      Vurgu
                      <input
                        type="color"
                        value={cfg.ramColor}
                        onChange={(e) => update({ ramColor: e.target.value })}
                        className="h-6 w-8 cursor-pointer rounded border border-white/10 bg-transparent"
                      />
                    </label>
                    <label className="flex items-center gap-2">
                      Duvar Çeliği
                      <input
                        type="color"
                        value={cfg.wallColor}
                        onChange={(e) => update({ wallColor: e.target.value })}
                        className="h-6 w-8 cursor-pointer rounded border border-white/10 bg-transparent"
                      />
                    </label>
                  </div>
                </Section>
                <Section title="Arka Plan">
                  <Chips
                    value={cfg.backdrop}
                    options={([...(brand.backdrops ?? BACKDROPS), ...(cfg.bgImage ? (['Image'] as const) : [])] as Backdrop[]).map(
                      (b) => ({ value: b, label: BG_TR[b] }),
                    )}
                    onChange={(v) => update({ backdrop: v })}
                    accent={A}
                    cols={3}
                  />
                  {brand.allowImages && (
                    <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-white/20 bg-white/[0.02] px-3 py-2 text-xs text-zinc-300 hover:border-white/40">
                      <Upload className="h-3.5 w-3.5" />
                      Arka Plan Resmi / Logo Yükle
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => e.target.files?.[0] && loadImage(e.target.files[0], 'bg')}
                        className="hidden"
                      />
                    </label>
                  )}
                </Section>
                <Section title={`Ezilme Efekti (${(brand.effects ?? EFFECTS).length})`}>
                  <Chips
                    value={cfg.effect}
                    options={(brand.effects ?? EFFECTS).map((ef) => ({
                      value: ef,
                      label: EFFECT_TR[ef],
                    }))}
                    onChange={(v) => update({ effect: v })}
                    accent={A}
                    cols={3}
                  />
                </Section>
                {cfg.machine === 'takeover' && (
                  <Section title="Takım Renkleri (Color Takeover)">
                    <div className="flex items-center gap-4 text-xs text-zinc-300">
                      <label className="flex items-center gap-2">
                        Sol Pres
                        <input
                          type="color"
                          value={cfg.teamColors[0]}
                          onChange={(e) => update({ teamColors: [e.target.value, cfg.teamColors[1]] })}
                        />
                      </label>
                      <label className="flex items-center gap-2">
                        Sağ Pres
                        <input
                          type="color"
                          value={cfg.teamColors[1]}
                          onChange={(e) => update({ teamColors: [cfg.teamColors[0], e.target.value] })}
                        />
                      </label>
                    </div>
                  </Section>
                )}
              </>
            )}

            {tab === 'text' && (
              <>
                <Section title="Video Başlığı (Kanca / Hook)">
                  <input
                    value={cfg.title}
                    onChange={(e) => update({ title: e.target.value })}
                    className="w-full rounded-lg border border-white/10 bg-zinc-900 px-2.5 py-1.5 text-sm text-zinc-100 outline-none focus:border-white/30"
                  />
                  <div className="flex flex-wrap gap-1">
                    {[
                      '{target} topa ulaşır mı?',
                      'Will it reach {target}?',
                      'Platform ne zaman patlar?',
                      '1 Top vs Sanayi Makinesi',
                    ].map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => update({ title: t })}
                        className="rounded border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[10px] text-zinc-400 hover:bg-white/10 hover:text-zinc-100"
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                  <p className="text-[10.5px] text-zinc-500">
                    <code className="text-zinc-300">{'{target}'}</code> otomatik olarak platformun neredeyse ulaşacağı hedef sayıya dönüşür.
                  </p>
                  <Toggle label="Canlı sayaç ve basınç çubuğu" value={cfg.showCounter} onChange={(v) => update({ showCounter: v })} accent={A} />
                </Section>
                <Section title="Filigran / Kanal Adı">
                  <input
                    value={cfg.watermark}
                    onChange={(e) => update({ watermark: e.target.value })}
                    className="w-full rounded-lg border border-white/10 bg-zinc-900 px-2.5 py-1.5 text-sm text-zinc-100 outline-none focus:border-white/30"
                  />
                  <Btn onClick={copyCaption} className="w-full">
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Açıklama ve Hashtag Kopyalandı!' : 'TikTok / Reels Açıklamasını Kopyala'}
                  </Btn>
                </Section>
                <Section title={`Patlama Sesi (${(brand.sounds ?? POP_SOUNDS).length})`}>
                  <Slider
                    label="Ana ses düzeyi"
                    value={volume}
                    min={0}
                    max={1}
                    step={0.05}
                    onChange={(v) => {
                      setVolume(v);
                      audio.ensure();
                      audio.setVolume(v);
                    }}
                    fmt={(v) => `%${Math.round(v * 100)}`}
                  />
                  <Chips
                    value={cfg.sound}
                    options={(brand.sounds ?? POP_SOUNDS).map((sn) => ({
                      value: sn,
                      label: SOUND_TR[sn],
                    }))}
                    onChange={(v) => {
                      update({ sound: v });
                      audio.ensure();
                      audio.pop(v);
                    }}
                    accent={A}
                    cols={3}
                  />
                  <Toggle
                    label="Sanayi makine sesleri"
                    hint="Hidrolik tıslama, çelik çarpma, dişli tıkırtısı"
                    value={cfg.machineSound}
                    onChange={(v) => update({ machineSound: v })}
                    accent={A}
                  />
                </Section>
              </>
            )}

            {tab === 'rules' && (
              <Section title="Platform Patlama Koşulu">
                <Chips
                  value={cfg.burstMode}
                  options={[
                    { value: 'fit' as BurstMode, label: 'Dolunca Patlat' },
                    { value: 'count' as BurstMode, label: 'Top Sayısında' },
                    { value: 'time' as BurstMode, label: 'Sürede' },
                  ]}
                  onChange={(v) => update({ burstMode: v })}
                  accent={A}
                />
                {cfg.burstMode === 'count' && (
                  <Slider
                    label="Patlama top sayısı"
                    value={cfg.burstCount}
                    min={16}
                    max={3500}
                    step={1}
                    onChange={(v) => update({ burstCount: v })}
                  />
                )}
                {cfg.burstMode === 'time' && (
                  <Slider
                    label="Patlama süresi"
                    value={cfg.burstTime}
                    min={5}
                    max={120}
                    step={1}
                    onChange={(v) => update({ burstTime: v })}
                    fmt={(v) => `${v} sn`}
                  />
                )}
                <div className="space-y-2 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.04] p-3 text-[11px] leading-relaxed text-zinc-300">
                  <div className="flex items-center gap-1.5 font-bold text-emerald-300">
                    <ShieldCheck className="h-4 w-4" />
                    Çift Kilitli Gerçek Sıkışma Motoru (PBD)
                  </div>
                  <p>
                    <b className="text-white">1. Sıkışmadan ASLA Patlamaz:</b> Açık havadaki bir topa makine ne kadar hızlı vurursa vursun arkasında engel yoksa sadece fırlar. Patlama için tüm 3 PBD iterasyonu bittikten sonra hâlâ kalan gömülme (<i>residual overlap</i>) <b>VE</b> zıt yönde (≥110°) gerçek bir karşı destek (duvar, ikinci bıçak/çene/örs veya sıkışmış top zinciri) şarttır.
                  </p>
                  <p>
                    <b className="text-white">2. Önce Yassılaşma, Sonra Bölünme:</b> Kıstırılan top 3 ardışık alt-adım boyunca kaçamazsa önce elips gibi yassılaşır, ardından ezilip tam <b>{cfg.splitInto}</b> yeni kopyaya bölünür. Hareketsiz makinede sıfır ezilme olur.
                  </p>
                  <p>
                    <b className="text-white">3. Çakışmasız Çoğalma ve Patlama:</b> Yeni toplar yalnızca gerçek boş alanlara yerleştirilir. Önce lokal boşluk, ardından <b>deterministik tam ızgara taraması</b> yapılır. Tüm platformda tek bir topun bile sığacağı yer kalmadığında duvar çatlar ve infilak eder!
                  </p>
                </div>
              </Section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
