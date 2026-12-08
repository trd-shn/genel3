import { Language, PixelPresetId, TimlConfig, TimlPatternId } from '../types/simulation';
import { audioEngine } from './audioEngine';
import { VIRTUAL_H, VIRTUAL_W } from './crusherPhysics';

export interface TimlPatternInfo {
  id: TimlPatternId;
  name: string;
  vol: 'Vol.1 Dark Stage' | 'Vol.2 Resonance';
}

export const TIML_PATTERNS: TimlPatternInfo[] = [
  { id: 'ember_bloom', name: 'Ember Bloom', vol: 'Vol.1 Dark Stage' },
  { id: 'tide_cone', name: 'Tide Cone', vol: 'Vol.1 Dark Stage' },
  { id: 'pearl_dome', name: 'Pearl Dome', vol: 'Vol.1 Dark Stage' },
  { id: 'aurora_crown', name: 'Aurora Crown', vol: 'Vol.1 Dark Stage' },
  { id: 'sunset_twist', name: 'Sunset Twist', vol: 'Vol.1 Dark Stage' },
  { id: 'prism_spiral', name: 'Prism Spiral', vol: 'Vol.1 Dark Stage' },
  { id: 'supernova', name: 'Supernova', vol: 'Vol.1 Dark Stage' },
  { id: 'night_galaxy', name: 'Night Galaxy', vol: 'Vol.1 Dark Stage' },
  { id: 'neon_hive', name: 'Neon Hive', vol: 'Vol.1 Dark Stage' },
  { id: 'chladni', name: 'Chladni Plate', vol: 'Vol.2 Resonance' },
  { id: 'lissajous', name: 'Lissajous Scope', vol: 'Vol.2 Resonance' },
  { id: 'flower_of_life', name: 'Flower of Life', vol: 'Vol.2 Resonance' },
  { id: 'drumhead', name: 'Drumhead', vol: 'Vol.2 Resonance' },
  { id: 'compass', name: 'Compass', vol: 'Vol.2 Resonance' },
  { id: 'moire', name: 'Moiré', vol: 'Vol.2 Resonance' },
];

const TIML_PALETTES: Record<TimlConfig['palette'], string[]> = {
  ember: ['#ff4d00', '#ff8800', '#ffcc00', '#ffe699', '#e11d48'],
  tide: ['#0284c7', '#06b6d4', '#38bdf8', '#bae6fd', '#0ea5e9'],
  pearl: ['#f8fafc', '#cbd5e1', '#94a3b8', '#e2e8f0', '#fcd34d'],
  aurora: ['#10b981', '#06b6d4', '#8b5cf6', '#34d399', '#22d3ee'],
  prism: ['#f43f5e', '#f59e0b', '#10b981', '#3b82f6', '#a855f7'],
  resonance: ['#e2e8f0', '#38bdf8', '#fbbf24', '#818cf8', '#f472b6'],
};

interface StageMarble {
  rNorm: number; // 0..1 radius on disc
  theta: number; // angle on disc
  phaseOffset: number; // 0..1 launch timing offset
  apexHeight: number; // max parabolic height
  colorIdx: number;
  ringBand: number;
  lastCycle: number;
  prevY: number;
}

interface PixelTargetCell {
  gx: number;
  gy: number;
  color: string;
}

interface PixelMarble {
  x: number;
  y: number;
  vx: number;
  vy: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  color: string;
  generation: number; // 0..10
  flightProgress: number; // 0..1
  flightDuration: number;
  apexH: number;
  explodedVy?: number;
}

// Procedural 32x32 target rasterizers for Pixel Me
export function generatePixelGrid32(
  preset: PixelPresetId,
  customText: string,
  customGrid?: boolean[]
): PixelTargetCell[] {
  const cells: PixelTargetCell[] = [];
  const size = 32;

  if (preset === 'custom_draw' && customGrid && customGrid.length === size * size) {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (customGrid[y * size + x]) {
          cells.push({ gx: x, gy: y, color: '#38bdf8' });
        }
      }
    }
    if (cells.length > 0) return padOrTrimTo1024(cells);
  }

  // Use offscreen 32x32 canvas to rasterize crisp icons/initials cleanly
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const ctx = off.getContext('2d');
  if (!ctx) return [];

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);

  if (preset === 'heart') {
    ctx.fillStyle = '#f43f5e';
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const nx = (x - 15.5) / 11.5;
        const ny = -(y - 14.5) / 11.5;
        const eq = Math.pow(nx * nx + ny * ny - 0.85, 3) - nx * nx * ny * ny * ny;
        if (eq <= 0) {
          ctx.fillStyle = ny > 0.1 ? '#fb7185' : '#e11d48';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  } else if (preset === 'cat') {
    ctx.fillStyle = '#fbbf24';
    // Ears
    ctx.beginPath();
    ctx.moveTo(6, 13); ctx.lineTo(8, 3); ctx.lineTo(14, 9); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(26, 13); ctx.lineTo(24, 3); ctx.lineTo(18, 9); ctx.fill();
    // Head
    ctx.beginPath();
    ctx.arc(16, 17, 10.5, 0, Math.PI * 2);
    ctx.fill();
    // Eyes
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(11, 14, 3, 3);
    ctx.fillRect(18, 14, 3, 3);
    // Nose
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(15, 19, 2, 2);
  } else if (preset === 'rocket') {
    // Nose & body
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(16, 2); ctx.lineTo(22, 12); ctx.lineTo(22, 23); ctx.lineTo(10, 23); ctx.lineTo(10, 12);
    ctx.closePath();
    ctx.fill();
    // Fins
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(6, 18, 4, 7);
    ctx.fillRect(22, 18, 4, 7);
    // Window
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(14, 11, 4, 4);
    // Exhaust flame
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(13, 24, 6, 5);
  } else if (preset === 'star') {
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
      const r = i % 2 === 0 ? 14 : 6;
      const px = 16 + Math.cos(a) * r;
      const py = 16 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  } else if (preset === 'crown') {
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(4, 24);
    ctx.lineTo(4, 10);
    ctx.lineTo(11, 16);
    ctx.lineTo(16, 6);
    ctx.lineTo(21, 16);
    ctx.lineTo(28, 10);
    ctx.lineTo(28, 24);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(15, 16, 2, 3);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(8, 18, 2, 2);
    ctx.fillRect(22, 18, 2, 2);
  } else {
    // AK or Custom Initials
    const text = (preset === 'ak' ? 'AK' : customText || 'LAB').slice(0, 4).toUpperCase();
    ctx.fillStyle = '#38bdf8';
    ctx.font = `900 ${text.length <= 2 ? 18 : 13}px Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 16, 17);
  }

  const img = ctx.getImageData(0, 0, size, size).data;
  const fg: PixelTargetCell[] = [];
  const bg: PixelTargetCell[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const r = img[idx];
      const g = img[idx + 1];
      const b = img[idx + 2];
      if (r + g + b > 40) {
        fg.push({ gx: x, gy: y, color: `rgb(${r},${g},${b})` });
      } else {
        bg.push({ gx: x, gy: y, color: '#1e293b' });
      }
    }
  }
  return [...fg, ...bg].slice(0, 1024);
}

function padOrTrimTo1024(fg: PixelTargetCell[]): PixelTargetCell[] {
  const used = new Set(fg.map((c) => `${c.gx},${c.gy}`));
  const out = [...fg];
  for (let y = 0; y < 32 && out.length < 1024; y++) {
    for (let x = 0; x < 32 && out.length < 1024; x++) {
      if (!used.has(`${x},${y}`)) {
        out.push({ gx: x, gy: y, color: '#1e293b' });
      }
    }
  }
  return out.slice(0, 1024);
}

export class TimlSimulation {
  public config: TimlConfig;
  public simTime = 0;
  public marbles: StageMarble[] = [];
  public pixelMarbles: PixelMarble[] = [];
  public pixelTargets: PixelTargetCell[] = [];
  public customGrid: boolean[] = new Array(32 * 32).fill(false);
  public activeGeneration = 0;
  public overdriveExploded = false;
  public landingCount = 0;
  private orbitAngle = 0;
  private overdriveCompress = 0;

  constructor(config: TimlConfig) {
    this.config = { ...config };
    this.rebuildStage();
  }

  public updateConfig(next: TimlConfig) {
    const needRebuild =
      next.mode !== this.config.mode ||
      next.pattern !== this.config.pattern ||
      next.marbleCount !== this.config.marbleCount ||
      next.petals !== this.config.petals ||
      next.pixelPreset !== this.config.pixelPreset ||
      next.customInitials !== this.config.customInitials;
    this.config = { ...next };
    if (needRebuild) {
      this.rebuildStage();
    }
  }

  public rebuildStage() {
    this.simTime = 0;
    this.landingCount = 0;
    this.activeGeneration = 0;
    this.overdriveExploded = false;
    this.overdriveCompress = 0;

    if (this.config.mode === 'engine_lite') {
      this.buildEngineLiteDisc();
    } else {
      this.buildPixelMeCascade();
    }
  }

  private buildEngineLiteDisc() {
    this.marbles = [];
    const N = Math.max(200, Math.min(2000, this.config.marbleCount));
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    const petals = this.config.petals;

    for (let i = 0; i < N; i++) {
      // Vogel sunflower uniform disc packing
      const rNorm = Math.sqrt((i + 0.5) / N);
      const theta = i * goldenAngle;
      const x = rNorm * Math.cos(theta);
      const y = rNorm * Math.sin(theta);

      let phase = 0;
      let apex = 1.0;

      switch (this.config.pattern) {
        case 'ember_bloom':
          phase = (rNorm * 1.15 + 0.25 * Math.cos(petals * theta)) % 1;
          apex = 0.72 + 0.35 * (1 - rNorm);
          break;
        case 'tide_cone':
          phase = rNorm;
          apex = 0.5 + 0.65 * (1 - rNorm);
          break;
        case 'pearl_dome':
          phase = 1 - rNorm * 0.85;
          apex = 0.35 + 0.85 * Math.sqrt(Math.max(0, 1 - rNorm * rNorm));
          break;
        case 'aurora_crown':
          phase = ((theta / (Math.PI * 2)) * 2 + rNorm * 0.6) % 1;
          apex = 0.45 + 0.65 * Math.sin(rNorm * Math.PI);
          break;
        case 'sunset_twist':
          phase = (theta / (Math.PI * 2) + rNorm * 0.9) % 1;
          apex = 0.55 + 0.5 * rNorm;
          break;
        case 'prism_spiral':
          phase = ((theta * 3) / (Math.PI * 2) + rNorm * 1.4) % 1;
          apex = 0.5 + 0.55 * (1 - Math.abs(rNorm - 0.5));
          break;
        case 'supernova':
          phase = Math.abs(rNorm - 0.5) * 2;
          apex = 0.4 + 0.8 * (1 - rNorm);
          break;
        case 'night_galaxy':
          phase = (Math.atan2(y, x) / Math.PI + rNorm * 2.2 + 4) % 1;
          apex = 0.4 + 0.7 * Math.cos(rNorm * 1.3);
          break;
        case 'neon_hive':
          phase = (Math.abs(Math.sin(x * 5)) + Math.abs(Math.cos(y * 5))) * 0.45;
          apex = 0.65 + 0.35 * Math.cos(rNorm * 3);
          break;
        case 'chladni': {
          const modeVal = Math.cos(3 * Math.PI * x) * Math.cos(2 * Math.PI * y) - Math.cos(2 * Math.PI * x) * Math.cos(3 * Math.PI * y);
          phase = (modeVal * 0.5 + 0.5) % 1;
          apex = 0.4 + 0.7 * Math.abs(modeVal);
          break;
        }
        case 'lissajous':
          phase = (0.5 + 0.5 * Math.sin(3 * x * Math.PI + 2 * y * Math.PI)) % 1;
          apex = 0.75;
          break;
        case 'flower_of_life':
          phase = (0.5 + 0.5 * Math.sin(rNorm * 6 * Math.PI) * Math.cos(6 * theta)) % 1;
          apex = 0.78;
          break;
        case 'drumhead':
          phase = Math.abs(Math.sin(rNorm * 3.5 * Math.PI));
          apex = 0.35 + 0.75 * Math.abs(Math.cos(rNorm * 3 * Math.PI));
          break;
        case 'compass':
          phase = (Math.cos(4 * theta) * 0.3 + rNorm * 0.7 + 1) % 1;
          apex = 0.72;
          break;
        case 'moire':
          phase = (Math.sin(x * 11) * Math.sin(y * 11) * 0.5 + 0.5) % 1;
          apex = 0.7;
          break;
      }

      if (phase < 0) phase += 1;
      const ringBand = Math.floor(rNorm * 12);
      const colorIdx = Math.floor((rNorm * 5 + Math.abs(Math.sin(theta * petals))) % 5);

      this.marbles.push({
        rNorm,
        theta,
        phaseOffset: phase,
        apexHeight: apex,
        colorIdx,
        ringBand,
        lastCycle: -1,
        prevY: 0,
      });
    }
  }

  private buildPixelMeCascade() {
    this.pixelTargets = generatePixelGrid32(
      this.config.pixelPreset,
      this.config.customInitials,
      this.customGrid
    );
    const gridSpan = 280;
    const gx0 = VIRTUAL_W / 2 - gridSpan / 2;
    const gy0 = VIRTUAL_H * 0.55 - gridSpan / 2;
    const cellW = gridSpan / 32;

    // Start with 1 single seed marble dropping from top center!
    const firstTarget = this.pixelTargets[0] || { gx: 16, gy: 16, color: '#38bdf8' };
    this.pixelMarbles = [
      {
        x: VIRTUAL_W / 2,
        y: VIRTUAL_H * 0.28,
        vx: 0,
        vy: 0,
        startX: VIRTUAL_W / 2,
        startY: VIRTUAL_H * 0.28,
        targetX: gx0 + (firstTarget.gx + 0.5) * cellW,
        targetY: gy0 + (firstTarget.gy + 0.5) * cellW,
        color: '#fbbf24',
        generation: 0,
        flightProgress: 0,
        flightDuration: 0.62,
        apexH: 130,
      },
    ];
  }

  public step(dtFrame: number) {
    const dt = Math.min(0.033, Math.max(0.001, dtFrame));
    this.simTime += dt;
    this.orbitAngle += dt * this.config.cameraOrbitSpeed;

    if (this.config.mode === 'engine_lite') {
      const cycleDuration = (60 / this.config.bpm) * 2; // 2 beats per parabola
      const globalT = this.simTime / cycleDuration;

      for (let i = 0; i < this.marbles.length; i++) {
        const m = this.marbles[i];
        const local = globalT - m.phaseOffset;
        const cycleIdx = Math.floor(local);
        if (cycleIdx > m.lastCycle && local >= 0) {
          if (m.lastCycle >= 0 && this.config.audioEnabled && i % 16 === 0) {
            audioEngine.playBounceNote(m.ringBand, 0.04);
          }
          m.lastCycle = cycleIdx;
          this.landingCount++;
        }
      }
      return;
    }

    // PIXEL ME 10-bounce binary splitting cascade!
    const gridSpan = 280;
    const gx0 = VIRTUAL_W / 2 - gridSpan / 2;
    const gy0 = VIRTUAL_H * 0.55 - gridSpan / 2;
    const cellW = gridSpan / 32;

    if (this.overdriveExploded) {
      // Overdrive physics explosion of the 1,024+ marbles!
      for (const pm of this.pixelMarbles) {
        pm.explodedVy = (pm.explodedVy ?? 0) + 620 * dt;
        pm.x += pm.vx * dt;
        pm.y += pm.explodedVy * dt;
        if (pm.x < 8 || pm.x > VIRTUAL_W - 8) pm.vx *= -0.82;
        if (pm.y > VIRTUAL_H - 16) {
          pm.y = VIRTUAL_H - 16;
          pm.explodedVy = -Math.abs(pm.explodedVy) * 0.65;
        }
      }
      return;
    }

    const nextGenBatch: PixelMarble[] = [];
    let didSplitThisFrame = false;

    for (const pm of this.pixelMarbles) {
      if (pm.generation >= 10 && pm.flightProgress >= 1) {
        pm.x = pm.targetX;
        pm.y = pm.targetY;
        continue;
      }

      pm.flightProgress += dt / pm.flightDuration;
      const u = Math.min(1, pm.flightProgress);
      // Horizontal linear + True Parabolic 9.81 m/s^2 arc 4*h*u*(1-u)
      pm.x = pm.startX + (pm.targetX - pm.startX) * u;
      const linearY = pm.startY + (pm.targetY - pm.startY) * u;
      pm.y = linearY - 4 * pm.apexH * u * (1 - u);

      if (pm.flightProgress >= 1 && pm.generation < 10) {
        didSplitThisFrame = true;
        const nextGen = pm.generation + 1;
        this.activeGeneration = Math.max(this.activeGeneration, nextGen);

        // On bounce, one marble splits into TWO daughters!
        for (const branch of [0, 1]) {
          const idx = nextGenBatch.length;
          const totalAtGen = Math.pow(2, nextGen);
          let tx: number;
          let ty: number;
          let col: string;

          if (nextGen === 10) {
            // Bounce 10: exact 1,024 target grid cell!
            const cell = this.pixelTargets[idx % this.pixelTargets.length];
            tx = gx0 + (cell.gx + 0.5) * cellW;
            ty = gy0 + (cell.gy + 0.5) * cellW;
            col = cell.color;
          } else {
            // Intermediate parabolic scatter across disc before converging at gen 10
            const spread = (idx / Math.max(1, totalAtGen)) * Math.PI * 2 + branch * 0.5;
            const rad = 25 + ((idx * 37) % 115);
            tx = VIRTUAL_W / 2 + Math.cos(spread) * rad;
            ty = VIRTUAL_H * 0.55 + Math.sin(spread) * rad * 0.85;
            col = nextGen < 5 ? '#fbbf24' : '#38bdf8';
          }

          nextGenBatch.push({
            x: pm.targetX,
            y: pm.targetY,
            vx: (Math.random() - 0.5) * 420,
            vy: -200 - Math.random() * 240,
            startX: pm.targetX,
            startY: pm.targetY,
            targetX: tx,
            targetY: ty,
            color: col,
            generation: nextGen,
            flightProgress: 0,
            flightDuration: Math.max(0.32, 0.58 - nextGen * 0.025),
            apexH: Math.max(45, 130 - nextGen * 8),
          });
        }
      }
    }

    if (didSplitThisFrame && nextGenBatch.length > 0) {
      this.pixelMarbles = nextGenBatch;
      this.landingCount += nextGenBatch.length;
      if (this.config.audioEnabled) {
        audioEngine.playBounceNote(this.activeGeneration, 0.12);
      }
    }

    // Optional Overdrive Chamber mode after landing 1,024!
    if (this.config.overdriveBurst && this.activeGeneration === 10) {
      const allLanded = this.pixelMarbles.every((m) => m.flightProgress >= 1);
      if (allLanded) {
        this.overdriveCompress += dt;
        if (this.overdriveCompress > 1.4) {
          this.overdriveExploded = true;
          (globalThis as { __simEvent?: (e: string) => void }).__simEvent?.('burst'); // hub: otomatik kayıt
          audioEngine.playPlatformExplosion();
          for (const pm of this.pixelMarbles) {
            const dx = pm.x - VIRTUAL_W / 2;
            const dy = pm.y - VIRTUAL_H * 0.55;
            const d = Math.hypot(dx, dy) || 1;
            pm.vx = (dx / d) * (240 + Math.random() * 280);
            pm.explodedVy = (dy / d) * (240 + Math.random() * 280) - 220;
          }
        }
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D, lang: Language) {
    ctx.save();
    // Deep studio stage black
    const bg = ctx.createRadialGradient(VIRTUAL_W / 2, VIRTUAL_H * 0.54, 20, VIRTUAL_W / 2, VIRTUAL_H * 0.54, 480);
    bg.addColorStop(0, '#0f1624');
    bg.addColorStop(0.6, '#070a10');
    bg.addColorStop(1, '#030407');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, VIRTUAL_W, VIRTUAL_H);

    if (this.config.mode === 'engine_lite') {
      this.renderEngineLite(ctx, lang);
    } else {
      this.renderPixelMe(ctx, lang);
    }

    ctx.restore();
  }

  private renderEngineLite(ctx: CanvasRenderingContext2D, lang: Language) {
    const cx = VIRTUAL_W / 2;
    const cy = VIRTUAL_H * 0.58;
    const discR = 210;
    const tilt = this.config.cameraTilt; // foreshortening 0.25..0.95
    const pal = TIML_PALETTES[this.config.palette] || TIML_PALETTES.ember;
    const cycleDuration = (60 / this.config.bpm) * 2;
    const globalT = this.simTime / cycleDuration;
    const gScale = 165; // true parabolic peak pixels

    // Mirror stage disc
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, tilt);
    const stageGrad = ctx.createRadialGradient(0, 0, 10, 0, 0, discR);
    stageGrad.addColorStop(0, 'rgba(30, 41, 59, 0.55)');
    stageGrad.addColorStop(0.85, 'rgba(15, 23, 42, 0.35)');
    stageGrad.addColorStop(1, 'rgba(255, 255, 255, 0.08)');
    ctx.fillStyle = stageGrad;
    ctx.beginPath();
    ctx.arc(0, 0, discR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Tuned resonance rings
    for (let r = 0.25; r < 1; r += 0.25) {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.09)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, discR * r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Compute 3D projected positions & depth sort back-to-front!
    const cosO = Math.cos(this.orbitAngle);
    const sinO = Math.sin(this.orbitAngle);

    const projected = new Array(this.marbles.length);
    for (let i = 0; i < this.marbles.length; i++) {
      const m = this.marbles[i];
      const rx = m.rNorm * Math.cos(m.theta) * discR;
      const ry = m.rNorm * Math.sin(m.theta) * discR;

      const worldX = rx * cosO - ry * sinO;
      const worldZ = rx * sinO + ry * cosO;

      // Exact parabola under g = 9.81 m/s^2: z(u) = 4 * H * u * (1 - u)
      const local = globalT - m.phaseOffset;
      const u = local < 0 ? 0 : local - Math.floor(local);
      const height = 4 * m.apexHeight * gScale * u * (1 - u);

      const sx = cx + worldX;
      const floorY = cy + worldZ * tilt;
      const sy = floorY - height * (1 - tilt * 0.35);

      projected[i] = {
        sx,
        sy,
        floorY,
        depth: worldZ,
        height,
        color: pal[m.colorIdx % pal.length],
        r: 2.6 + (worldZ / discR) * 0.7,
      };
    }

    projected.sort((a, b) => a.depth - b.depth);

    for (let i = 0; i < projected.length; i++) {
      const p = projected[i];
      // Mirror stage floor reflection
      if (this.config.mirrorReflection && p.height > 2) {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0.04, 0.22 - p.height / 700);
        ctx.beginPath();
        ctx.arc(p.sx, p.floorY + (p.floorY - p.sy) * 0.35, p.r * 0.85, 0, Math.PI * 2);
        ctx.fill();
      }

      // Motion streak
      if (this.config.motionBlur && p.height > 10) {
        ctx.strokeStyle = p.color;
        ctx.globalAlpha = 0.25;
        ctx.lineWidth = p.r * 1.4;
        ctx.beginPath();
        ctx.moveTo(p.sx, p.sy);
        ctx.lineTo(p.sx, p.sy + 6);
        ctx.stroke();
      }

      ctx.globalAlpha = 0.96;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, Math.max(1.8, p.r), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = 1;
    // Overlay info
    const patName = TIML_PATTERNS.find((x) => x.id === this.config.pattern)?.name || this.config.pattern;
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 22px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`TIML ENGINE LITE · ${patName.toUpperCase()}`, cx, 64);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.fillText(
      `${this.marbles.length.toLocaleString()} ${lang === 'tr' ? 'BİLYE' : 'MARBLES'} · g = 9.81 m/s² · ${this.config.bpm} BPM`,
      cx,
      92
    );
  }

  private renderPixelMe(ctx: CanvasRenderingContext2D, lang: Language) {
    const cx = VIRTUAL_W / 2;
    const gridSpan = 280;
    const gx0 = cx - gridSpan / 2;
    const gy0 = VIRTUAL_H * 0.55 - gridSpan / 2;

    // 32x32 Stage frame
    ctx.strokeStyle = this.overdriveExploded ? '#ef4444' : 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(gx0 - 12, gy0 - 12, gridSpan + 24, gridSpan + 24);

    // Subtle 32x32 target blueprint
    if (!this.overdriveExploded) {
      ctx.fillStyle = 'rgba(30, 41, 59, 0.25)';
      ctx.fillRect(gx0, gy0, gridSpan, gridSpan);
    }

    for (const pm of this.pixelMarbles) {
      ctx.fillStyle = pm.color;
      ctx.beginPath();
      const rad = this.activeGeneration >= 9 ? 3.7 : Math.max(4, 9 - this.activeGeneration * 0.5);
      ctx.arc(pm.x, pm.y, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 22px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PIXEL ME · 1 → 1,024 MARBLES', cx, 64);

    ctx.fillStyle = '#fbbf24';
    ctx.font = '700 15px "JetBrains Mono", monospace';
    ctx.fillText(
      `${lang === 'tr' ? 'SEKTİRME' : 'BOUNCE'} ${this.activeGeneration}/10 · ${this.pixelMarbles.length.toLocaleString()} ${lang === 'tr' ? 'BİLYE' : 'MARBLES'}`,
      cx,
      96
    );
  }
}
