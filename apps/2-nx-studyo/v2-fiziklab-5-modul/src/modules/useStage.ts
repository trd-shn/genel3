import { useEffect, useRef } from 'react';
import type { AspectMode } from '../types/sim';

export interface StageSimLike {
  stepFrame: () => void;
  reset: () => void;
  render: (ctx: CanvasRenderingContext2D, cssW: number, cssH: number) => void;
  getTelemetry?: () => Record<string, unknown>;
}

export interface LaunchConfig {
  enabled: boolean;
  toWorld: (px: number, py: number, rect: DOMRect) => { x: number; y: number };
  onLaunch: (start: { x: number; y: number }, vel: { x: number; y: number }) => void;
}

export interface UseStageOptions {
  sim: StageSimLike;
  paused: boolean;
  aspectMode: AspectMode;
  splitScreen?: boolean;
  recording: boolean;
  onRecordTick?: (sec: number) => void;
  onRecordDone?: (blob: Blob) => void;
  registerCanvas: (c: HTMLCanvasElement | null) => void;
  getAudioStream?: () => MediaStream | null;
  onTelemetry?: (t: Record<string, unknown>) => void;
  launch?: LaunchConfig;
}

const STEP_MS = 1000 / 60;

export function useStage(opts: UseStageOptions) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<{ x: number; y: number; cx: number; cy: number } | null>(null);
  const dragPreviewRef = useRef<{ x: number; y: number; curX: number; curY: number } | null>(null);

  // Keep latest opts in refs so the RAF loop never goes stale
  const optsRef = useRef(opts);
  optsRef.current = opts;
  const pausedRef = useRef(opts.paused);
  pausedRef.current = opts.paused;

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const recordingRef = useRef(false);
  const recSecRef = useRef(0);

  // Canvas registration
  useEffect(() => {
    optsRef.current.registerCanvas(canvasRef.current);
    return () => optsRef.current.registerCanvas(null);
  }, []);

  // Sizing with aspect mode
  useEffect(() => {
    const sync = () => {
      const stage = stageRef.current;
      const canvas = canvasRef.current;
      if (!stage || !canvas) return;
      const rect = stage.getBoundingClientRect();
      const pad = optsRef.current.aspectMode === 'studio' ? 0 : 18;
      const availW = Math.max(240, rect.width - pad * 2);
      const availH = Math.max(240, rect.height - pad * 2);
      let cssW = availW;
      let cssH = availH;
      if (optsRef.current.aspectMode === '9:16') {
        const r = 9 / 16;
        if (availW / availH > r) {
          cssH = availH;
          cssW = Math.round(availH * r);
        } else {
          cssW = availW;
          cssH = Math.round(availW / r);
        }
      } else if (optsRef.current.aspectMode === '1:1') {
        const side = Math.min(availW, availH);
        cssW = Math.round(side);
        cssH = Math.round(side);
      }
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;
      const tw = Math.round(cssW * dpr);
      const th = Math.round(cssH * dpr);
      if (canvas.width !== tw || canvas.height !== th) {
        canvas.width = tw;
        canvas.height = th;
      }
    };
    sync();
    const ro = new ResizeObserver(sync);
    if (stageRef.current) ro.observe(stageRef.current);
    window.addEventListener('resize', sync);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', sync);
    };
  }, [opts.aspectMode, opts.splitScreen]);

  // Recording watcher
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (opts.recording && !recordingRef.current) {
      try {
        const vStream = canvas.captureStream(30);
        const aStream = optsRef.current.getAudioStream?.() ?? null;
        const tracks = [...vStream.getVideoTracks(), ...(aStream ? aStream.getAudioTracks() : [])];
        const stream = new MediaStream(tracks);
        const mimes = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
        const mime = mimes.find((m) => MediaRecorder.isTypeSupported(m)) || '';
        const rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 6_500_000 } : undefined);
        chunksRef.current = [];
        recSecRef.current = 0;
        rec.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunksRef.current.push(ev.data);
        };
        rec.onstop = () => {
          const blob = new Blob(chunksRef.current, { type: 'video/webm' });
          optsRef.current.onRecordDone?.(blob);
        };
        rec.start(250);
        recorderRef.current = rec;
        recordingRef.current = true;
        recordTimerRef.current = window.setInterval(() => {
          recSecRef.current += 1;
          optsRef.current.onRecordTick?.(recSecRef.current);
        }, 1000);
      } catch {
        // recording unsupported
      }
    } else if (!opts.recording && recordingRef.current) {
      recordingRef.current = false;
      if (recordTimerRef.current) {
        clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }
      recorderRef.current?.stop();
      recorderRef.current = null;
    }
  }, [opts.recording]);

  // Main RAF loop
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let fps = 60;
    let lastTel = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const o = optsRef.current;
      const raw = Math.min(50, Math.max(0, now - last));
      last = now;
      if (raw > 0) fps = fps * 0.92 + Math.min(120, 1000 / raw) * 0.08;

      const sim = o.sim;
      const canvas = canvasRef.current;
      if (!sim || !canvas) return;

      if (!pausedRef.current) {
        acc += raw;
        let steps = 0;
        while (acc >= STEP_MS * 0.9 && steps < 2) {
          sim.stepFrame();
          acc -= STEP_MS;
          steps++;
        }
        if (acc > STEP_MS * 2) acc = 0;
      }

      const ctx = canvas.getContext('2d');
      if (ctx) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const cssW = canvas.width / dpr;
        const cssH = canvas.height / dpr;
        ctx.save();
        ctx.scale(dpr, dpr);
        sim.render(ctx, cssW, cssH);
        // drag launch preview
        const dp = dragPreviewRef.current;
        if (dp && o.launch) {
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 2.2;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.moveTo(dp.x, dp.y);
          ctx.lineTo(dp.curX, dp.curY);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = 'rgba(251,191,36,0.35)';
          ctx.beginPath();
          ctx.arc(dp.x, dp.y, 14, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (o.onTelemetry && now - lastTel > 90) {
        lastTel = now;
        o.onTelemetry({ ...(sim.getTelemetry?.() || {}), fps: Math.round(fps) });
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Pointer launch handlers
  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const o = optsRef.current;
    if (!o.launch?.enabled) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const w = o.launch.toWorld(px, py, rect);
    dragRef.current = { x: w.x, y: w.y, cx: px, cy: py };
    dragPreviewRef.current = { x: w.x, y: w.y, curX: w.x, curY: w.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const o = optsRef.current;
    if (!dragRef.current || !o.launch) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const w = o.launch.toWorld(px, py, rect);
    dragPreviewRef.current = { x: dragRef.current.x, y: dragRef.current.y, curX: w.x, curY: w.y };
  };

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const o = optsRef.current;
    const dl = dragRef.current;
    dragRef.current = null;
    dragPreviewRef.current = null;
    if (!dl || !o.launch) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const w = o.launch.toWorld(px, py, rect);
    const dx = w.x - dl.x;
    const dy = w.y - dl.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 8) {
      const spd = Math.min(720, dist * 4.5);
      o.launch.onLaunch({ x: dl.x, y: dl.y }, { x: (dx / dist) * spd, y: (dy / dist) * spd });
    } else {
      o.launch.onLaunch({ x: dl.x, y: dl.y }, { x: 0, y: 0 });
    }
  };

  return { stageRef, canvasRef, onPointerDown, onPointerMove, onPointerUp };
}
