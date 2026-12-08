import { PixelPresetId, TIML_PALETTES, TimlConfig, TimlTelemetry } from '../types/simulation';
import { soundEngine } from './soundEngine';

interface StageMarble {
  ringNorm: number; // 0..1 radius on disc
  angle: number;
  x3d: number;
  z3d: number;
  phaseOffset: number; // 0..1
  color: string;
  prevCycle: number;
}

interface StageRipple {
  x3d: number;
  z3d: number;
  radius: number;
  alpha: number;
  color: string;
}

interface PixelCell {
  gx: number;
  gy: number;
  color: string;
  active: boolean;
}

interface PixelMarble {
  // Exact lineage tree: each bounce splits marble cleanly toward its target 32x32 cell!
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  color: string;
  stage: number; // 0..10
  progress: number; // 0..1 along parabolic arc
  flightDur: number;
  peakH: number;
  settled: boolean;
  // Post-burst explosion kinematics if overloadBurst triggers
  vx: number;
  vy: number;
  vz: number;
  x: number;
  y: number;
  z: number;
}

function generate32x32Preset(preset: PixelPresetId, initials: string): PixelCell[] {
  const cells: PixelCell[] = [];
  const off = document.createElement('canvas');
  off.width = 32;
  off.height = 32;
  const ctx = off.getContext('2d');
  if (!ctx) return cells;

  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, 32, 32);

  if (preset === 'heart') {
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        const nx = (x - 15.5) / 11;
        const ny = -(y - 16.5) / 11;
        const eq = Math.pow(nx * nx + ny * ny - 1, 3) - nx * nx * ny * ny * ny;
        if (eq <= 0.02) {
          const inner = eq < -0.35;
          ctx.fillStyle = inner ? '#ff4d6d' : '#ff0a54';
          ctx.fillRect(x, y, 1, 1);
        } else {
          ctx.fillStyle = '#161b28';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  } else if (preset === 'cat') {
    // Cute recognizable 32x32 cyber cat face
    ctx.fillStyle = '#181e2c';
    ctx.fillRect(0, 0, 32, 32);
    ctx.fillStyle = '#f59e0b';
    // Ears
    ctx.beginPath();
    ctx.moveTo(6, 13);
    ctx.lineTo(8, 4);
    ctx.lineTo(14, 10);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(26, 13);
    ctx.lineTo(24, 4);
    ctx.lineTo(18, 10);
    ctx.closePath();
    ctx.fill();
    // Inner ears
    ctx.fillStyle = '#fb7185';
    ctx.fillRect(8, 7, 3, 3);
    ctx.fillRect(21, 7, 3, 3);
    // Head circle
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(16, 18, 10, 0, Math.PI * 2);
    ctx.fill();
    // Eyes
    ctx.fillStyle = '#090d16';
    ctx.fillRect(11, 15, 3, 3);
    ctx.fillRect(18, 15, 3, 3);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(12, 15, 1, 2);
    ctx.fillRect(19, 15, 1, 2);
    // Nose & mouth
    ctx.fillStyle = '#fb7185';
    ctx.fillRect(15, 19, 2, 2);
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(13, 21, 6, 2);
  } else if (preset === 'rocket') {
    ctx.fillStyle = '#0c1222';
    ctx.fillRect(0, 0, 32, 32);
    // Stars
    ctx.fillStyle = '#fef08a';
    [[4, 5], [26, 7], [6, 25], [27, 23], [22, 4]].forEach(([sx, sy]) => ctx.fillRect(sx, sy, 1, 1));
    // Flame
    ctx.fillStyle = '#f97316';
    ctx.fillRect(13, 24, 6, 4);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(14, 24, 4, 3);
    // Fins
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(9, 18, 4, 6);
    ctx.fillRect(19, 18, 4, 6);
    // Body
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(12, 8, 8, 16);
    // Nose cone
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(13, 5, 6, 3);
    ctx.fillRect(15, 3, 2, 2);
    // Window
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(14, 12, 4, 4);
  } else if (preset === 'star') {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 32, 32);
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const rad = i % 2 === 0 ? 13 : 5.5;
      const px = 16 + Math.cos(a) * rad;
      const py = 16 + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  } else if (preset === 'tr') {
    // Crisp Turkish Flag 32x32 marble mosaic
    ctx.fillStyle = '#e11d48';
    ctx.fillRect(0, 0, 32, 32);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(13, 16, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e11d48';
    ctx.beginPath();
    ctx.arc(15.3, 16, 6.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const rad = i % 2 === 0 ? 3.8 : 1.6;
      const px = 22.8 + Math.cos(a) * rad;
      const py = 16 + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  } else {
    // Initials ("AK" or user custom text)
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 0, 32, 32);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.strokeRect(2, 2, 28, 28);
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 16px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label = (initials || 'AK').toUpperCase().slice(0, 3);
    ctx.fillText(label, 16, 17);
  }

  const data = ctx.getImageData(0, 0, 32, 32).data;
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const idx = (y * 32 + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      cells.push({
        gx: x,
        gy: y,
        color: `rgb(${r},${g},${b})`,
        active: r + g + b > 30,
      });
    }
  }
  return cells;
}

export class TimlSimulationEngine {
  public config: TimlConfig;
  public elapsedSec = 0;

  // Engine Lite state
  private stageMarbles: StageMarble[] = [];
  private ripples: StageRipple[] = [];
  private orbitAngle = 0.45;
  private recentLandings = 0;
  private landingRateTimer = 0;
  private landingsPerSec = 0;

  // Pixel Me (1,024 marbles) state
  private pixelGrid: PixelCell[] = [];
  private pixelMarbles: PixelMarble[] = [];
  private currentBounceStage = 0;
  private pixelBurst = false;
  private customGridUrl: string | null = null;
  private customImageCells: PixelCell[] | null = null;

  constructor(config: TimlConfig) {
    this.config = { ...config };
    this.rebuildStage();
    this.rebuildPixelSimulation();
  }

  public updateConfig(newConfig: TimlConfig) {
    const needStageRebuild =
      newConfig.pattern !== this.config.pattern ||
      newConfig.marbleCount !== this.config.marbleCount ||
      newConfig.petals !== this.config.petals ||
      newConfig.palette !== this.config.palette;

    const needPixelRebuild =
      newConfig.pixelPreset !== this.config.pixelPreset ||
      newConfig.customInitials !== this.config.customInitials ||
      newConfig.customImageUrl !== this.config.customImageUrl ||
      (newConfig.subMode === 'pixel-me' && this.config.subMode !== 'pixel-me');

    this.config = { ...newConfig };
    soundEngine.setConfig(newConfig.soundEnabled, newConfig.soundVolume);

    if (newConfig.customImageUrl && newConfig.customImageUrl !== this.customGridUrl) {
      this.customGridUrl = newConfig.customImageUrl;
      this.loadCustomImageGrid(newConfig.customImageUrl);
    }

    if (needStageRebuild) {
      this.rebuildStage();
    }
    if (needPixelRebuild) {
      this.rebuildPixelSimulation();
    }
  }

  public reset() {
    this.elapsedSec = 0;
    this.ripples = [];
    this.rebuildStage();
    this.rebuildPixelSimulation();
  }

  private loadCustomImageGrid(url: string) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const off = document.createElement('canvas');
      off.width = 32;
      off.height = 32;
      const ctx = off.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#090d16';
      ctx.fillRect(0, 0, 32, 32);
      const scale = Math.max(32 / img.width, 32 / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      ctx.drawImage(img, (32 - w) * 0.5, (32 - h) * 0.5, w, h);
      const data = ctx.getImageData(0, 0, 32, 32).data;
      const cells: PixelCell[] = [];
      for (let y = 0; y < 32; y++) {
        for (let x = 0; x < 32; x++) {
          const i = (y * 32 + x) * 4;
          cells.push({
            gx: x,
            gy: y,
            color: `rgb(${data[i]},${data[i + 1]},${data[i + 2]})`,
            active: true,
          });
        }
      }
      this.customImageCells = cells;
      if (this.config.pixelPreset === 'custom') {
        this.rebuildPixelSimulation();
      }
    };
    img.src = url;
  }

  private rebuildStage() {
    const count = Math.max(120, Math.min(1600, this.config.marbleCount));
    const colors = TIML_PALETTES[this.config.palette].colors;
    const marbles: StageMarble[] = [];

    // Golden-angle Vogel spiral distribution across circular disc stage (exact smooth disc density!)
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < count; i++) {
      const norm = Math.sqrt((i + 0.5) / count); // 0..1 radial
      const angle = i * goldenAngle;
      const x3d = Math.cos(angle) * norm;
      const z3d = Math.sin(angle) * norm;

      // Pattern is PURELY a launch phase shift — real gravity does the rest!
      let phase = 0;
      if (this.config.pattern === 'tide-cone') {
        phase = norm * 1.15;
      } else if (this.config.pattern === 'ember-bloom') {
        const petalWave = 0.5 + 0.5 * Math.cos(angle * this.config.petals);
        phase = norm * 0.85 + petalWave * 0.35;
      } else if (this.config.pattern === 'galaxy-spiral') {
        phase = norm * 1.2 + (angle / (Math.PI * 2)) * 2.0;
      } else if (this.config.pattern === 'ripple-dome') {
        phase = Math.sin(norm * Math.PI * 1.5) * 0.5 + 0.5;
      } else if (this.config.pattern === 'twin-vortex') {
        phase = ((angle * 2) / (Math.PI * 2)) + norm * 0.9;
      } else {
        // wave-disc
        phase = (x3d + 1) * 0.5;
      }

      const colorIdx = Math.min(
        colors.length - 1,
        Math.floor(((norm * 0.7 + ((phase % 1 + 1) % 1) * 0.3)) * colors.length)
      );

      marbles.push({
        ringNorm: norm,
        angle,
        x3d,
        z3d,
        phaseOffset: ((phase % 1) + 1) % 1,
        color: colors[colorIdx],
        prevCycle: -1,
      });
    }

    this.stageMarbles = marbles;
  }

  public rebuildPixelSimulation() {
    this.pixelBurst = false;
    this.currentBounceStage = 0;

    if (this.config.pixelPreset === 'custom' && this.customImageCells) {
      this.pixelGrid = this.customImageCells;
    } else {
      this.pixelGrid = generate32x32Preset(this.config.pixelPreset, this.config.customInitials);
    }

    // Start with ONE single marble dropping into the center of the 32x32 board!
    const centerCell = this.pixelGrid[16 * 32 + 16] ?? { gx: 16, gy: 16, color: '#fbbf24', active: true };
    this.pixelMarbles = [
      {
        sx: 15.5,
        sy: 15.5,
        tx: 15.5,
        ty: 15.5,
        color: centerCell.color,
        stage: 0,
        progress: 0,
        flightDur: 0.55,
        peakH: 14,
        settled: false,
        vx: 0,
        vy: 0,
        vz: 0,
        x: 15.5,
        y: 15.5,
        z: 14,
      },
    ];
  }

  public step(dtRaw: number) {
    const dt = Math.min(0.033, Math.max(0.001, dtRaw));
    this.elapsedSec += dt;

    if (this.config.subMode === 'engine-lite') {
      this.stepEngineLite(dt);
    } else {
      this.stepPixelMe(dt);
    }
  }

  private stepEngineLite(dt: number) {
    if (this.config.autoOrbit) {
      this.orbitAngle += dt * 0.22;
    }

    const cycleSec = 60 / Math.max(40, this.config.bpm) * 2.0; // full parabolic flight duration
    const baseTime = this.elapsedSec / cycleSec;

    for (let i = 0; i < this.stageMarbles.length; i++) {
      const m = this.stageMarbles[i];
      const tPhase = baseTime - m.phaseOffset;
      const cycleIndex = Math.floor(tPhase);
      if (cycleIndex > m.prevCycle && m.prevCycle !== -1) {
        this.recentLandings++;
        if (this.ripples.length < 48 && i % 4 === 0) {
          this.ripples.push({
            x3d: m.x3d,
            z3d: m.z3d,
            radius: 0.015,
            alpha: 0.72,
            color: m.color,
          });
        }
        // Real musical sound triggered by marble landing on its concentric ring!
        soundEngine.playMarbleNote(m.ringNorm);
      }
      m.prevCycle = cycleIndex;
    }

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.radius += dt * 0.16;
      r.alpha -= dt * 1.5;
      if (r.alpha <= 0.02) this.ripples.splice(i, 1);
    }

    this.landingRateTimer += dt;
    if (this.landingRateTimer >= 0.4) {
      this.landingsPerSec = Math.round(this.recentLandings / this.landingRateTimer);
      this.recentLandings = 0;
      this.landingRateTimer = 0;
    }
  }

  private stepPixelMe(dt: number) {
    const speed = this.config.pixelBounceSpeed;

    if (this.pixelBurst) {
      // Explosion physics when overloadBurst shatters the 32x32 frame
      for (const m of this.pixelMarbles) {
        m.vz -= 28 * dt;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        m.z += m.vz * dt;
        if (m.z < -8) {
          m.z = -8;
          m.vz = -m.vz * 0.45;
        }
      }
      return;
    }

    let allLandedStage = true;
    for (let i = 0; i < this.pixelMarbles.length; i++) {
      const m = this.pixelMarbles[i];
      if (m.settled) continue;
      m.progress += (dt * speed) / m.flightDur;
      if (m.progress < 1) {
        allLandedStage = false;
        const p = m.progress;
        m.x = m.sx + (m.tx - m.sx) * p;
        m.y = m.sy + (m.ty - m.sy) * p;
        // Exact parabolic gravity arc y(p) = 4 * peakH * p * (1 - p)
        m.z = 4 * m.peakH * p * (1 - p);
      } else {
        m.progress = 1;
        m.x = m.tx;
        m.y = m.ty;
        m.z = 0;
      }
    }

    if (allLandedStage && this.pixelMarbles.length > 0 && !this.pixelMarbles[0].settled) {
      // Every bounce splits each marble in 2 -> binary space partition of the 32x32 grid!
      // 10 bounces: 2^10 = 1,024 marbles landing 1-per-pixel!
      if (this.currentBounceStage < 10) {
        const nextStage = this.currentBounceStage + 1;
        this.currentBounceStage = nextStage;
        soundEngine.playMarbleNote(nextStage / 10);

        // Compute exact binary partition region for each marble at stage `nextStage`
        const splitX = nextStage % 2 === 1; // alternate X and Y bisections: 5 X-splits (2^5=32) & 5 Y-splits (2^5=32)!
        const xDivs = Math.pow(2, Math.ceil(nextStage / 2));
        const yDivs = Math.pow(2, Math.floor(nextStage / 2));
        const cellW = 32 / xDivs;
        const cellH = 32 / yDivs;

        const nextList: PixelMarble[] = [];
        for (let idx = 0; idx < this.pixelMarbles.length; idx++) {
          const parent = this.pixelMarbles[idx];
          for (let branch = 0; branch < 2; branch++) {
            const newIdx = idx * 2 + branch;
            // Map newIdx deterministically into (bx, by) sub-rectangle
            let bx = 0;
            let by = 0;
            let temp = newIdx;
            for (let b = 0; b < nextStage; b++) {
              const bit = (temp >> (nextStage - 1 - b)) & 1;
              if (b % 2 === 0) {
                bx = (bx << 1) | bit;
              } else {
                by = (by << 1) | bit;
              }
            }
            const tx = bx * cellW + cellW * 0.5 - 0.5;
            const ty = by * cellH + cellH * 0.5 - 0.5;
            const gx = Math.min(31, Math.max(0, Math.round(tx)));
            const gy = Math.min(31, Math.max(0, Math.round(ty)));
            const sampleCell = this.pixelGrid[gy * 32 + gx];

            nextList.push({
              sx: parent.tx,
              sy: parent.ty,
              tx,
              ty,
              color: sampleCell ? sampleCell.color : parent.color,
              stage: nextStage,
              progress: 0,
              flightDur: Math.max(0.32, 0.58 - nextStage * 0.022),
              peakH: Math.max(3.2, 11.5 - nextStage * 0.78),
              settled: false,
              vx: 0,
              vy: 0,
              vz: 0,
              x: parent.tx,
              y: parent.ty,
              z: 0,
            });
          }
        }
        void splitX;
        this.pixelMarbles = nextList;
      } else {
        // All 1,024 marbles landed in their exact 32x32 portrait!
        for (const m of this.pixelMarbles) {
          m.settled = true;
        }
        soundEngine.playMarbleNote(0.1);
        if (this.config.overloadBurst) {
          this.triggerPixelBurst();
        }
      }
    }
  }

  private triggerPixelBurst() {
    this.pixelBurst = true;
    soundEngine.playPlatformBurst();
    for (const m of this.pixelMarbles) {
      const dx = m.x - 15.5;
      const dy = m.y - 15.5;
      const dist = Math.hypot(dx, dy) || 1;
      const spd = 12 + Math.random() * 24;
      m.vx = (dx / dist) * spd + (Math.random() - 0.5) * 8;
      m.vy = (dy / dist) * spd + (Math.random() - 0.5) * 8;
      m.vz = 10 + Math.random() * 18;
    }
  }

  public render(ctx: CanvasRenderingContext2D, width: number, height: number) {
    // Rich dark Blender-Cycles-inspired studio backdrop
    const bg = ctx.createRadialGradient(width * 0.5, height * 0.35, 20, width * 0.5, height * 0.5, Math.max(width, height) * 0.8);
    bg.addColorStop(0, '#181c26');
    bg.addColorStop(0.55, '#0c0f16');
    bg.addColorStop(1, '#05060a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    if (this.config.subMode === 'engine-lite') {
      this.renderEngineLite(ctx, width, height);
    } else {
      this.renderPixelMe(ctx, width, height);
    }
  }

  private renderEngineLite(ctx: CanvasRenderingContext2D, width: number, height: number) {
    const cx = width * 0.5;
    const cy = height * 0.62;
    const stageR = Math.min(width, height) * 0.38;
    const tilt = this.config.cameraTilt; // 0.35..0.85 vertical perspective compression
    const cosO = Math.cos(this.orbitAngle);
    const sinO = Math.sin(this.orbitAngle);

    // 1. Industrial Machined Circular Acoustic Stage Disc (3D projected ellipse)
    ctx.save();
    ctx.translate(cx, cy);

    // Outer heavy brushed titanium turntable base
    ctx.beginPath();
    ctx.ellipse(0, 12, stageR * 1.07, stageR * 1.07 * tilt, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#090c12';
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Stage top surface
    const discGrad = ctx.createRadialGradient(0, -stageR * 0.15, 8, 0, 0, stageR);
    discGrad.addColorStop(0, '#202736');
    discGrad.addColorStop(0.65, '#111622');
    discGrad.addColorStop(1, '#0a0d14');
    ctx.beginPath();
    ctx.ellipse(0, 0, stageR * 1.03, stageR * 1.03 * tilt, 0, 0, Math.PI * 2);
    ctx.fillStyle = discGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Concentric musical scale rings etched into the stage
    for (let r = 1; r <= 5; r++) {
      const f = r / 5;
      ctx.beginPath();
      ctx.ellipse(0, 0, stageR * f, stageR * f * tilt, 0, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Landing ripples on stage surface
    for (const rp of this.ripples) {
      const rx = rp.x3d * cosO - rp.z3d * sinO;
      const rz = rp.x3d * sinO + rp.z3d * cosO;
      ctx.beginPath();
      ctx.ellipse(
        rx * stageR,
        rz * stageR * tilt,
        rp.radius * stageR * 2.5,
        rp.radius * stageR * 2.5 * tilt,
        0,
        0,
        Math.PI * 2
      );
      ctx.strokeStyle = rp.color;
      ctx.globalAlpha = rp.alpha;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // 2. Compute true physical parabolic height for all 1,600 marbles & painter-sort by depth (Z)
    const cycleSec = (60 / Math.max(40, this.config.bpm)) * 2.0;
    const baseTime = this.elapsedSec / cycleSec;
    // Physical max height h = (1/8) * g * T^2 scaled smoothly to stage
    const peakHeightPx = Math.min(height * 0.42, (this.config.gravity / 9.81) * stageR * 0.92);

    const drawList: { sx: number; sy: number; depth: number; r: number; color: string; hNorm: number }[] = [];
    const baseMarbleR = Math.max(2.6, Math.min(5.8, stageR / Math.sqrt(this.stageMarbles.length) * 0.56));

    for (let i = 0; i < this.stageMarbles.length; i++) {
      const m = this.stageMarbles[i];
      const frac = ((baseTime - m.phaseOffset) % 1 + 1) % 1;
      // Exact true parabola under constant gravity: y(u) = 4 * u * (1 - u)
      const hNorm = 4 * frac * (1 - frac);
      const yPx = hNorm * peakHeightPx;

      const rx = m.x3d * cosO - m.z3d * sinO;
      const rz = m.x3d * sinO + m.z3d * cosO;

      // Subtle perspective scaling by depth rz (-1..1)
      const persp = 1 + rz * 0.16;
      const sx = rx * stageR * persp;
      const sy = rz * stageR * tilt * persp - yPx * persp;

      drawList.push({
        sx,
        sy,
        depth: rz,
        r: baseMarbleR * persp,
        color: m.color,
        hNorm,
      });
    }

    // Painter's depth sort (back to front)
    drawList.sort((a, b) => a.depth - b.depth);

    for (let i = 0; i < drawList.length; i++) {
      const d = drawList[i];
      ctx.beginPath();
      ctx.arc(d.sx, d.sy, d.r, 0, Math.PI * 2);
      ctx.fillStyle = d.color;
      ctx.fill();

      // Specular path-traced look highlight
      ctx.beginPath();
      ctx.arc(d.sx - d.r * 0.3, d.sy - d.r * 0.3, Math.max(1, d.r * 0.32), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,255,${0.5 + d.hNorm * 0.35})`;
      ctx.fill();
    }

    ctx.restore();

    // Subtle header HUD
    ctx.save();
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
    ctx.textAlign = 'center';
    ctx.fillText(
      `ENGINE LITE · ${this.stageMarbles.length.toLocaleString('tr-TR')} BİLYE · g = ${this.config.gravity.toFixed(2)} m/s² · ${this.config.bpm} BPM`,
      width * 0.5,
      28
    );
    ctx.restore();
  }

  private renderPixelMe(ctx: CanvasRenderingContext2D, width: number, height: number) {
    const boardSize = Math.min(width * 0.84, height * 0.74);
    const ox = (width - boardSize) * 0.5;
    const oy = (height - boardSize) * 0.54;
    const cell = boardSize / 32;

    // Industrial 32x32 machined marble tray frame
    ctx.save();
    if (!this.pixelBurst) {
      ctx.fillStyle = '#0d111a';
      ctx.beginPath();
      ctx.roundRect(ox - 12, oy - 12, boardSize + 24, boardSize + 24, 10);
      ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 4;
      ctx.stroke();

      // Subtle 32x32 dimpled socket grid
      ctx.strokeStyle = 'rgba(148,163,184,0.08)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 32; i++) {
        ctx.beginPath();
        ctx.moveTo(ox + i * cell, oy);
        ctx.lineTo(ox + i * cell, oy + boardSize);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(ox, oy + i * cell);
        ctx.lineTo(ox + boardSize, oy + i * cell);
        ctx.stroke();
      }
    }

    // Draw all active splitting marbles (height z lifts marble slightly upward + casts drop shadow!)
    const marbleR = cell * 0.44;
    for (let i = 0; i < this.pixelMarbles.length; i++) {
      const m = this.pixelMarbles[i];
      const px = ox + (m.x + 0.5) * cell;
      const py = oy + (m.y + 0.5) * cell;
      const liftY = m.z * (cell * 0.55);
      const scale = 1 + Math.max(0, m.z) * 0.035;

      // Ground shadow when airborne
      if (m.z > 0.3) {
        ctx.beginPath();
        ctx.arc(px, py, marbleR * 0.75, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.fill();
      }

      // Glossy 3D marble sphere
      ctx.beginPath();
      ctx.arc(px, py - liftY, marbleR * scale, 0, Math.PI * 2);
      ctx.fillStyle = m.color;
      ctx.fill();

      // Specular gleam
      ctx.beginPath();
      ctx.arc(px - marbleR * 0.28, py - liftY - marbleR * 0.28, Math.max(1.1, marbleR * 0.28), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.62)';
      ctx.fill();
    }

    // Top HUD counter showing doubling cascade: 1 -> 2 -> 4 -> ... -> 1,024!
    ctx.font = '700 15px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = this.pixelBurst ? '#ef4444' : '#fbbf24';
    ctx.fillText(
      this.pixelBurst
        ? `PLATFORM AŞIRI YÜKLENDİ VE PATLADI! (1.024 BİLYE)`
        : `PIXEL ME · SEKMELER: ${this.currentBounceStage}/10 · ${this.pixelMarbles.length.toLocaleString('tr-TR')} / 1.024 BİLYE`,
      width * 0.5,
      Math.max(28, oy - 26)
    );
    ctx.restore();
  }

  public getTelemetry(): TimlTelemetry {
    return {
      activeMarbles: this.config.subMode === 'engine-lite' ? this.stageMarbles.length : this.pixelMarbles.length,
      bounceStage: this.currentBounceStage,
      maxBounceStage: 10,
      landingsPerSec: this.landingsPerSec,
      elapsedSec: this.elapsedSec,
      platformBurst: this.pixelBurst,
    };
  }
}
