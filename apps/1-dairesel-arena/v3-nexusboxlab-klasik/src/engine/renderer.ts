import {
  Ball,
  BackdropStyleId,
  RamStyleId,
  RenderArcArm,
  RenderBeam,
  RenderGear,
  RenderPiston,
  RenderPlate,
  SimulationConfig,
} from '../types/simulation';
import { PhysicsWorld } from './physics';

interface RamPalette {
  dark: string;
  mid: string;
  light: string;
  highlight: string;
  edge: string;
  recess: string;
  strike: string;
  glow?: string;
}

const RAM_PALETTES: Record<RamStyleId, RamPalette> = {
  'signature-steel': {
    dark: '#222831',
    mid: '#5b6778',
    light: '#c7d3e3',
    highlight: '#eef4fc',
    edge: '#0e1217',
    recess: '#1b2028',
    strike: '#f59e0b',
  },
  'hazard-industrial': {
    dark: '#78350f',
    mid: '#d97706',
    light: '#fbbf24',
    highlight: '#fef3c7',
    edge: '#18181b',
    recess: '#27272a',
    strike: '#ef4444',
  },
  'brushed-titanium': {
    dark: '#333b48',
    mid: '#7f8ea3',
    light: '#dde5f0',
    highlight: '#ffffff',
    edge: '#141920',
    recess: '#262d38',
    strike: '#38bdf8',
  },
  'cast-iron': {
    dark: '#16181d',
    mid: '#353a44',
    light: '#646d7d',
    highlight: '#9aa4b5',
    edge: '#090a0d',
    recess: '#101216',
    strike: '#fb923c',
  },
  chrome: {
    dark: '#3f4754',
    mid: '#aeb9c9',
    light: '#f8fafc',
    highlight: '#ffffff',
    edge: '#1e242d',
    recess: '#475569',
    strike: '#38bdf8',
  },
  carbon: {
    dark: '#0f1115',
    mid: '#232830',
    light: '#454e5c',
    highlight: '#7c8899',
    edge: '#050608',
    recess: '#0a0c0f',
    strike: '#22d3ee',
  },
  copper: {
    dark: '#4a1d0c',
    mid: '#b4532a',
    light: '#f09d67',
    highlight: '#ffdec7',
    edge: '#240d05',
    recess: '#3a1609',
    strike: '#fde047',
  },
  'neon-cyan': {
    dark: '#082f49',
    mid: '#0284c7',
    light: '#38bdf8',
    highlight: '#e0f2fe',
    edge: '#031524',
    recess: '#0c4a6e',
    strike: '#22d3ee',
    glow: 'rgba(56, 189, 248, 0.45)',
  },
  granite: {
    dark: '#2b2d30',
    mid: '#62666d',
    light: '#9ea3ab',
    highlight: '#d4d7dc',
    edge: '#16171a',
    recess: '#3b3e44',
    strike: '#f59e0b',
  },
  crystal: {
    dark: '#1e3a5f',
    mid: '#60a5fa',
    light: '#bfdbfe',
    highlight: '#ffffff',
    edge: '#0f213a',
    recess: '#2563eb',
    strike: '#a5f3fc',
    glow: 'rgba(147, 197, 253, 0.35)',
  },
  wood: {
    dark: '#3e2212',
    mid: '#854d27',
    light: '#c88a55',
    highlight: '#e8bf96',
    edge: '#211108',
    recess: '#542f18',
    strike: '#fbbf24',
  },
  'crimson-press': {
    dark: '#450a0a',
    mid: '#b91c1c',
    light: '#ef4444',
    highlight: '#fecaca',
    edge: '#1c0404',
    recess: '#2c0808',
    strike: '#fbbf24',
  },
};

export const RAM_STYLES: { id: RamStyleId; name: string; swatch: string }[] = [
  { id: 'signature-steel', name: 'Sanayi Çeliği', swatch: 'linear-gradient(135deg,#3a4350,#c7d3e3,#222831)' },
  { id: 'hazard-industrial', name: 'Ağır Pres Sarı', swatch: 'linear-gradient(135deg,#92400e,#fbbf24,#18181b)' },
  { id: 'brushed-titanium', name: 'Fırçalı Titanyum', swatch: 'linear-gradient(135deg,#475569,#eef2f6,#334155)' },
  { id: 'cast-iron', name: 'Dökme Demir', swatch: 'linear-gradient(135deg,#1f232b,#525b6a,#111318)' },
  { id: 'chrome', name: 'Ayna Krom', swatch: 'linear-gradient(135deg,#64748b,#ffffff,#334155)' },
  { id: 'carbon', name: 'Karbon Fiber', swatch: 'linear-gradient(135deg,#111318,#3f4754,#090a0d)' },
  { id: 'copper', name: 'Dövme Bakır', swatch: 'linear-gradient(135deg,#5c230f,#f09d67,#3a1609)' },
  { id: 'crimson-press', name: 'Fabrika Kırmızısı', swatch: 'linear-gradient(135deg,#7f1d1d,#ef4444,#450a0a)' },
  { id: 'neon-cyan', name: 'Neon Plazma', swatch: 'linear-gradient(135deg,#0369a1,#38bdf8,#082f49)' },
  { id: 'granite', name: 'Granit', swatch: 'linear-gradient(135deg,#3f434a,#9ea3ab,#24272b)' },
  { id: 'crystal', name: 'Kristal', swatch: 'linear-gradient(135deg,#2563eb,#bfdbfe,#1e3a8a)' },
  { id: 'wood', name: 'Masif Ahşap', swatch: 'linear-gradient(135deg,#4e2b16,#c88a55,#361c0d)' },
];

export class IndustrialRenderer {
  private ballImage: HTMLImageElement | null = null;
  private ballImageUrl: string | null = null;
  private backdropImage: HTMLImageElement | null = null;
  private backdropImageUrl: string | null = null;

  private ensureImages(config: SimulationConfig): void {
    if (config.customBallImageUrl !== this.ballImageUrl) {
      this.ballImageUrl = config.customBallImageUrl;
      if (config.customBallImageUrl) {
        const img = new Image();
        img.src = config.customBallImageUrl;
        this.ballImage = img;
      } else {
        this.ballImage = null;
      }
    }
    if (config.customBackdropImageUrl !== this.backdropImageUrl) {
      this.backdropImageUrl = config.customBackdropImageUrl;
      if (config.customBackdropImageUrl) {
        const img = new Image();
        img.src = config.customBackdropImageUrl;
        this.backdropImage = img;
      } else {
        this.backdropImage = null;
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D, world: PhysicsWorld, config: SimulationConfig): void {
    this.ensureImages(config);
    const { width, height } = world;
    const pal = RAM_PALETTES[config.ramStyle] || RAM_PALETTES['signature-steel'];

    ctx.save();

    // 1. Backdrop
    this.drawBackdrop(ctx, width, height, world.cx, world.cy, world.arenaRadius, config.backdropStyle);

    // Camera recoil shake on heavy hydraulic slams & platform explosion
    if (world.shakeIntensity > 0.1) {
      const sx = (Math.random() - 0.5) * 2 * world.shakeIntensity;
      const sy = (Math.random() - 0.5) * 2 * world.shakeIntensity;
      ctx.translate(sx, sy);
    }

    // 2. Arena Chamber Floor & Armored Vessel Base
    if (!world.isBurst) {
      this.drawArenaInteriorAndHull(ctx, world, pal);
    }

    // 3. External Hydraulic Cylinders & Chrome Pistons (underneath ram plates)
    for (const piston of world.machine.renderPistons) {
      this.drawHydraulicPiston(ctx, piston, pal);
    }

    // 4. Balls (drawn inside chamber, with real-time elastic squash under compression!)
    this.drawBalls(ctx, world.balls, config);

    // 5. Industrial Machine Parts (Plates, Beams, Curved Hooks, Toothed Spur Gears)
    for (const plate of world.machine.renderPlates) {
      this.drawIndustrialPlate(ctx, plate, pal);
    }
    for (const beam of world.machine.renderBeams) {
      this.drawIndustrialBeam(ctx, beam, pal);
    }
    for (const arc of world.machine.renderArcs) {
      this.drawIndustrialArc(ctx, arc, pal);
    }
    for (const gear of world.machine.renderGears) {
      this.drawSpurGear(ctx, gear, pal);
    }

    // 6. Arena Top Lip / Cracks / Overload Glow (or Flying Shattered Steel Wall Fragments!)
    if (!world.isBurst) {
      this.drawArenaRimOverlay(ctx, world);
    } else {
      this.drawWallFragments(ctx, world);
    }

    // 7. Incandescent Crush Impact Glints, Shockwaves & Particles
    this.drawImpactPoints(ctx, world);
    this.drawShockwaves(ctx, world);
    this.drawParticles(ctx, world);

    // Explosion screen flash
    if (world.flashAlpha > 0.01) {
      ctx.fillStyle = `rgba(255, 232, 185, ${world.flashAlpha * 0.45})`;
      ctx.fillRect(-30, -30, width + 60, height + 60);
    }

    ctx.restore();

    // 8. Optional Video Title & In-Canvas Industrial HUD
    this.drawOverlays(ctx, world, config);
  }

  private drawBackdrop(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    cx: number,
    cy: number,
    arenaR: number,
    style: BackdropStyleId
  ): void {
    if (style === 'pure-black') {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, w, h);
    } else if (style === 'blueprint') {
      const grad = ctx.createRadialGradient(cx, cy, arenaR * 0.2, cx, cy, Math.max(w, h) * 0.75);
      grad.addColorStop(0, '#0f233c');
      grad.addColorStop(1, '#07111f');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      this.drawGridLines(ctx, w, h, 32, 'rgba(56, 189, 248, 0.09)', 'rgba(56, 189, 248, 0.16)');
    } else if (style === 'workshop-grid') {
      const grad = ctx.createRadialGradient(cx, cy, arenaR * 0.2, cx, cy, Math.max(w, h) * 0.78);
      grad.addColorStop(0, '#181e27');
      grad.addColorStop(0.55, '#0e1218');
      grad.addColorStop(1, '#07090c');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      this.drawGridLines(ctx, w, h, 28, 'rgba(148, 163, 184, 0.055)', 'rgba(245, 158, 11, 0.08)');
    } else if (style === 'carbon-weave') {
      ctx.fillStyle = '#0c0e12';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(255,255,255,0.032)';
      ctx.lineWidth = 4;
      for (let i = -h; i < w + h; i += 14) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + h, h);
        ctx.stroke();
      }
      const vig = ctx.createRadialGradient(cx, cy, arenaR * 0.3, cx, cy, Math.max(w, h) * 0.7);
      vig.addColorStop(0, 'rgba(255,255,255,0.04)');
      vig.addColorStop(1, 'rgba(0,0,0,0.65)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);
    } else {
      // obsidian industrial spotlight
      const grad = ctx.createRadialGradient(cx, cy, arenaR * 0.12, cx, cy, Math.max(w, h) * 0.72);
      grad.addColorStop(0, '#191f28');
      grad.addColorStop(0.55, '#0c0f14');
      grad.addColorStop(1, '#050608');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }

    // Optional user uploaded backdrop image
    if (this.backdropImage && this.backdropImage.complete && this.backdropImage.naturalWidth > 0) {
      const img = this.backdropImage;
      const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.drawImage(img, (w - dw) * 0.5, (h - dh) * 0.5, dw, dh);
      ctx.restore();
    }
  }

  private drawGridLines(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    step: number,
    minor: string,
    major: string
  ): void {
    ctx.lineWidth = 1;
    for (let x = 0; x <= w; x += step) {
      ctx.strokeStyle = x % (step * 4) === 0 ? major : minor;
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += step) {
      ctx.strokeStyle = y % (step * 4) === 0 ? major : minor;
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(w, y + 0.5);
      ctx.stroke();
    }
  }

  private traceArenaPath(ctx: CanvasRenderingContext2D, world: PhysicsWorld, bulge = 0): void {
    const verts = world.arena.vertices;
    if (!verts.length) return;
    ctx.beginPath();
    for (let i = 0; i < verts.length; i++) {
      let x = verts[i].x;
      let y = verts[i].y;
      if (bulge > 0) {
        const dx = x - world.cx;
        const dy = y - world.cy;
        const jitter = 1 + bulge * (0.65 + 0.35 * Math.sin(i * 1.9 + world.elapsedSec * 40));
        x = world.cx + dx * jitter;
        y = world.cy + dy * jitter;
      }
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  private drawArenaInteriorAndHull(ctx: CanvasRenderingContext2D, world: PhysicsWorld, pal: RamPalette): void {
    const stressNorm = Math.max(0, 1 - world.integrity / 100);
    const bulge = stressNorm > 0.55 ? (stressNorm - 0.55) * 0.032 : 0;

    // Outer heavy armored steel containment flange
    ctx.save();
    this.traceArenaPath(ctx, world, bulge);
    ctx.shadowColor = stressNorm > 0.6 ? `rgba(239, 68, 68, ${stressNorm * 0.55})` : 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = stressNorm > 0.6 ? 28 : 22;

    // Deep industrial machined recess floor inside arena
    const floorGrad = ctx.createRadialGradient(
      world.cx,
      world.cy - world.arenaRadius * 0.25,
      world.arenaRadius * 0.08,
      world.cx,
      world.cy,
      world.arenaRadius * 1.05
    );
    floorGrad.addColorStop(0, '#131720');
    floorGrad.addColorStop(0.72, '#0b0d12');
    floorGrad.addColorStop(1, '#06070a');
    ctx.fillStyle = floorGrad;
    ctx.fill();

    // Thick armored outer ring casing
    ctx.lineJoin = 'round';
    ctx.lineWidth = 22;
    ctx.strokeStyle = '#1b2029';
    ctx.stroke();

    ctx.lineWidth = 14;
    const casingGrad = ctx.createLinearGradient(
      world.cx - world.arenaRadius,
      world.cy - world.arenaRadius,
      world.cx + world.arenaRadius,
      world.cy + world.arenaRadius
    );
    casingGrad.addColorStop(0, '#475364');
    casingGrad.addColorStop(0.35, '#252c36');
    casingGrad.addColorStop(0.65, '#606d80');
    casingGrad.addColorStop(1, '#1c222b');
    ctx.strokeStyle = casingGrad;
    ctx.stroke();
    ctx.restore();

    // Subtle interior engineering calibration crosshairs on arena floor
    ctx.save();
    this.traceArenaPath(ctx, world, bulge);
    ctx.clip();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.055)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(world.cx, world.cy, world.arenaRadius * 0.48, 0, Math.PI * 2);
    ctx.arc(world.cx, world.cy, world.arenaRadius * 0.78, 0, Math.PI * 2);
    ctx.moveTo(world.cx - world.arenaRadius, world.cy);
    ctx.lineTo(world.cx + world.arenaRadius, world.cy);
    ctx.moveTo(world.cx, world.cy - world.arenaRadius);
    ctx.lineTo(world.cx, world.cy + world.arenaRadius);
    ctx.stroke();
    ctx.restore();

    // Perimeter industrial flange bolts around the containment ring
    const verts = world.arena.vertices;
    const boltStep = Math.max(4, Math.floor(verts.length / 16));
    for (let i = 0; i < verts.length; i += boltStep) {
      const v = verts[i];
      const dx = v.x - world.cx;
      const dy = v.y - world.cy;
      const len = Math.hypot(dx, dy) || 1;
      const bx = v.x + (dx / len) * 9.5;
      const by = v.y + (dy / len) * 9.5;
      this.drawHexBolt(ctx, bx, by, 3.2, pal);
    }
  }

  private drawArenaRimOverlay(ctx: CanvasRenderingContext2D, world: PhysicsWorld): void {
    const stressNorm = Math.max(0, 1 - world.integrity / 100);
    const bulge = stressNorm > 0.55 ? (stressNorm - 0.55) * 0.032 : 0;

    ctx.save();
    this.traceArenaPath(ctx, world, bulge);
    ctx.lineJoin = 'round';
    ctx.lineWidth = 5;

    if (stressNorm > 0.72) {
      const pulse = 0.65 + 0.35 * Math.sin(world.elapsedSec * 24);
      ctx.strokeStyle = `rgba(255, ${Math.round(70 + (1 - stressNorm) * 140)}, 50, ${0.85 + pulse * 0.15})`;
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 18 * pulse;
    } else if (stressNorm > 0.45) {
      ctx.strokeStyle = '#f59e0b';
      ctx.shadowColor = 'rgba(245, 158, 11, 0.55)';
      ctx.shadowBlur = 10;
    } else {
      ctx.strokeStyle = '#cbd5e1';
      ctx.shadowColor = 'rgba(226, 232, 240, 0.2)';
      ctx.shadowBlur = 4;
    }
    ctx.stroke();

    // Highlight locally stressed segments where packed balls press hardest!
    ctx.shadowBlur = 0;
    ctx.lineWidth = 3.5;
    for (const seg of world.arena.segments) {
      if (seg.stress > 1.2) {
        const a = Math.min(0.9, (seg.stress - 1.2) * 0.2);
        ctx.strokeStyle = `rgba(251, 146, 60, ${a})`;
        ctx.beginPath();
        ctx.moveTo(seg.ax, seg.ay);
        ctx.lineTo(seg.bx, seg.by);
        ctx.stroke();
      }
    }

    // Draw structural overload cracks spiderwebbing across the containment wall!
    if (world.wallCracks.length > 0) {
      const glowPulse = 0.7 + 0.3 * Math.sin(world.elapsedSec * 28);
      for (const c of world.wallCracks) {
        ctx.strokeStyle = `rgba(255, 92, 38, ${c.intensity * glowPulse})`;
        ctx.lineWidth = 2.4;
        ctx.shadowColor = '#ff3b30';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.moveTo(c.x1, c.y1);
        ctx.lineTo(c.x2, c.y2);
        ctx.moveTo((c.x1 + c.x2) * 0.5, (c.y1 + c.y2) * 0.5);
        ctx.lineTo(c.branchX, c.branchY);
        ctx.stroke();

        ctx.strokeStyle = '#fff3c4';
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private drawHydraulicPiston(ctx: CanvasRenderingContext2D, p: RenderPiston, pal: RamPalette): void {
    const dx = p.headX - p.baseX;
    const dy = p.headY - p.baseY;
    const totalLen = Math.hypot(dx, dy);
    if (totalLen < 2) return;
    const angle = Math.atan2(dy, dx);

    ctx.save();
    ctx.translate(p.baseX, p.baseY);
    ctx.rotate(angle);

    // 1. Gleaming mirror-chrome telescoping hydraulic rod!
    const rodHalf = p.rodWidth * 0.5;
    const rodGrad = ctx.createLinearGradient(0, -rodHalf, 0, rodHalf);
    rodGrad.addColorStop(0, '#334155');
    rodGrad.addColorStop(0.22, '#cbd5e1');
    rodGrad.addColorStop(0.42, '#ffffff');
    rodGrad.addColorStop(0.62, '#94a3b8');
    rodGrad.addColorStop(0.85, '#475569');
    rodGrad.addColorStop(1, '#1e293b');
    ctx.fillStyle = rodGrad;
    ctx.fillRect(0, -rodHalf, totalLen, p.rodWidth);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(0, -rodHalf, totalLen, p.rodWidth);

    // Machined bronze collar seal where rod meets ram head
    ctx.fillStyle = '#b45309';
    ctx.fillRect(totalLen - 8, -rodHalf - 2.5, 8, p.rodWidth + 5);
    ctx.strokeStyle = '#451a03';
    ctx.strokeRect(totalLen - 8, -rodHalf - 2.5, 8, p.rodWidth + 5);

    // 2. Heavy Cast-Steel Outer Hydraulic Cylinder Housing
    const hLen = Math.min(p.housingLength, totalLen * 0.88);
    const hHalf = p.housingWidth * 0.5;
    const bodyGrad = ctx.createLinearGradient(0, -hHalf, 0, hHalf);
    bodyGrad.addColorStop(0, '#161b22');
    bodyGrad.addColorStop(0.25, '#3b4554');
    bodyGrad.addColorStop(0.5, '#647287');
    bodyGrad.addColorStop(0.8, '#262d38');
    bodyGrad.addColorStop(1, '#0e1116');

    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.roundRect(-8, -hHalf, hLen, p.housingWidth, 3);
    ctx.fill();
    ctx.strokeStyle = '#090b0f';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Cooling ribs along cylinder barrel
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 2;
    for (let rx = 12; rx < hLen - 16; rx += 9) {
      ctx.beginPath();
      ctx.moveTo(rx, -hHalf + 2);
      ctx.lineTo(rx, hHalf - 2);
      ctx.stroke();
    }

    // End gland nut & yellow/black industrial caution collar
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(hLen - 16, -hHalf - 2, 10, p.housingWidth + 4);
    ctx.fillStyle = '#111318';
    ctx.fillRect(hLen - 16, -hHalf + 3, 10, 4);
    ctx.fillRect(hLen - 16, hHalf - 7, 10, 4);
    ctx.strokeStyle = '#090b0f';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(hLen - 16, -hHalf - 2, 10, p.housingWidth + 4);

    // Cylinder mounting flange bolts
    this.drawHexBolt(ctx, 2, -hHalf + 5, 2.5, pal);
    this.drawHexBolt(ctx, 2, hHalf - 5, 2.5, pal);

    ctx.restore();
  }

  private drawIndustrialPlate(ctx: CanvasRenderingContext2D, pl: RenderPlate, pal: RamPalette): void {
    const verts = pl.vertices;
    if (verts.length < 3) return;

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const v of verts) {
      if (v.x < minX) minX = v.x;
      if (v.y < minY) minY = v.y;
      if (v.x > maxX) maxX = v.x;
      if (v.y > maxY) maxY = v.y;
    }

    ctx.save();
    ctx.beginPath();
    verts.forEach((v, idx) => (idx === 0 ? ctx.moveTo(v.x, v.y) : ctx.lineTo(v.x, v.y)));
    ctx.closePath();

    if (pl.styleRole === 'hazard') {
      // Clip and paint OSHA yellow/black diagonal industrial warning stripes!
      ctx.clip();
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(minX - 4, minY - 4, maxX - minX + 8, maxY - minY + 8);
      ctx.strokeStyle = '#12141a';
      ctx.lineWidth = 9;
      for (let d = minX - (maxY - minY) - 20; d < maxX + (maxY - minY) + 20; d += 20) {
        ctx.beginPath();
        ctx.moveTo(d, minY - 10);
        ctx.lineTo(d + (maxY - minY) + 20, maxY + 10);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(0,0,0,0.65)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Cast realistic heavy steel drop shadow
    ctx.shadowColor = pal.glow || 'rgba(0, 0, 0, 0.72)';
    ctx.shadowBlur = pal.glow ? 16 : 12;
    ctx.shadowOffsetY = pal.glow ? 0 : 3;

    // Multi-stop brushed CNC steel metallic gradient
    const grad = ctx.createLinearGradient(minX, minY, maxX, maxY);
    if (pl.styleRole === 'housing') {
      grad.addColorStop(0, '#1e242c');
      grad.addColorStop(0.5, '#3b4452');
      grad.addColorStop(1, '#161b22');
    } else if (pl.styleRole === 'anvil') {
      grad.addColorStop(0, '#2a313c');
      grad.addColorStop(0.45, '#596577');
      grad.addColorStop(0.7, '#343c48');
      grad.addColorStop(1, '#1a1f27');
    } else {
      grad.addColorStop(0, pal.dark);
      grad.addColorStop(0.28, pal.mid);
      grad.addColorStop(0.48, pal.light);
      grad.addColorStop(0.65, pal.mid);
      grad.addColorStop(1, pal.dark);
    }

    ctx.fillStyle = grad;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    // Crisp outer milled steel edge
    ctx.strokeStyle = pal.edge;
    ctx.lineWidth = 2.2;
    ctx.lineJoin = 'miter';
    ctx.stroke();

    // Inner bright 45° top-left specular bevel highlight
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = (pl.bevelWidth || 3) * 1.4;
    ctx.beginPath();
    ctx.moveTo(verts[0].x, verts[0].y);
    ctx.lineTo(verts[1].x, verts[1].y);
    ctx.stroke();

    // Machined structural weight-reduction grooves
    if (pl.ribLines) {
      for (const [a, b] of pl.ribLines) {
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(a.x + 1, a.y + 1);
        ctx.lineTo(b.x + 1, b.y + 1);
        ctx.stroke();
      }
    }
    ctx.restore();

    // Hardened dark carbide serrated impact strike edge!
    if (pl.strikeEdge) {
      const [s1, s2] = pl.strikeEdge;
      ctx.strokeStyle = '#0e1116';
      ctx.lineWidth = 5;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.moveTo(s1.x, s1.y);
      ctx.lineTo(s2.x, s2.y);
      ctx.stroke();

      ctx.strokeStyle = pal.strike;
      ctx.lineWidth = 1.8;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(s1.x, s1.y);
      ctx.lineTo(s2.x, s2.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Socket-head hex bolts
    if (pl.bolts) {
      for (const b of pl.bolts) {
        this.drawHexBolt(ctx, b.x, b.y, 3.6, pal);
      }
    }
    ctx.restore();
  }

  private drawIndustrialBeam(ctx: CanvasRenderingContext2D, b: RenderBeam, pal: RamPalette): void {
    const dx = b.bx - b.ax;
    const dy = b.by - b.ay;
    const len = Math.hypot(dx, dy);
    if (len < 1) return;
    const angle = Math.atan2(dy, dx);
    const halfW = b.width * 0.5;

    ctx.save();
    ctx.translate(b.ax, b.ay);
    ctx.rotate(angle);

    ctx.shadowColor = pal.glow || 'rgba(0,0,0,0.68)';
    ctx.shadowBlur = 10;

    // Rounded machined industrial steel bar
    const grad = ctx.createLinearGradient(0, -halfW, 0, halfW);
    if (b.role === 'stick') {
      grad.addColorStop(0, '#1e242d');
      grad.addColorStop(0.35, '#596578');
      grad.addColorStop(0.55, '#99a8bd');
      grad.addColorStop(1, '#191f28');
    } else {
      grad.addColorStop(0, pal.dark);
      grad.addColorStop(0.28, pal.mid);
      grad.addColorStop(0.46, pal.light);
      grad.addColorStop(0.7, pal.mid);
      grad.addColorStop(1, pal.dark);
    }

    ctx.beginPath();
    ctx.roundRect(-halfW, -halfW, len + b.width, b.width, halfW);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.strokeStyle = pal.edge;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Recessed CNC center slot groove along beam length
    if (len > b.width * 1.4) {
      const slotH = b.width * 0.28;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
      ctx.beginPath();
      ctx.roundRect(halfW * 0.7, -slotH * 0.5, len - b.width * 0.7, slotH, slotH * 0.5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Optional hazard caution band near tip of moving arm
    if (b.hasHazard && len > 32) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(len - 22, -halfW + 1, 14, b.width - 2, 2);
      ctx.clip();
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(len - 24, -halfW, 18, b.width);
      ctx.strokeStyle = '#111318';
      ctx.lineWidth = 4;
      for (let hx = len - 32; hx < len + 10; hx += 9) {
        ctx.beginPath();
        ctx.moveTo(hx, -halfW);
        ctx.lineTo(hx + b.width, halfW);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Top-edge specular steel gleam
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(2, -halfW + 2.2);
    ctx.lineTo(len - 2, -halfW + 2.2);
    ctx.stroke();

    if (b.hasBolts) {
      this.drawHexBolt(ctx, 0, 0, Math.min(4, halfW * 0.42), pal);
      this.drawHexBolt(ctx, len, 0, Math.min(3.5, halfW * 0.38), pal);
    }

    ctx.restore();
  }

  private drawIndustrialArc(ctx: CanvasRenderingContext2D, arc: RenderArcArm, pal: RamPalette): void {
    ctx.save();
    ctx.lineCap = 'round';

    // 1. Deep shadow & dark machined border
    ctx.shadowColor = pal.glow || 'rgba(0, 0, 0, 0.72)';
    ctx.shadowBlur = 12;
    ctx.strokeStyle = pal.edge;
    ctx.lineWidth = arc.thickness + 3.5;
    ctx.beginPath();
    ctx.arc(arc.centerX, arc.centerY, arc.radius, arc.startAngle, arc.endAngle);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // 2. Main steel body with radial bevel gradient
    const rGrad = ctx.createRadialGradient(
      arc.centerX,
      arc.centerY,
      Math.max(1, arc.radius - arc.thickness * 0.6),
      arc.centerX,
      arc.centerY,
      arc.radius + arc.thickness * 0.6
    );
    rGrad.addColorStop(0, pal.dark);
    rGrad.addColorStop(0.28, pal.mid);
    rGrad.addColorStop(0.52, pal.light);
    rGrad.addColorStop(0.76, pal.mid);
    rGrad.addColorStop(1, pal.dark);

    ctx.strokeStyle = rGrad;
    ctx.lineWidth = arc.thickness;
    ctx.beginPath();
    ctx.arc(arc.centerX, arc.centerY, arc.radius, arc.startAngle, arc.endAngle);
    ctx.stroke();

    // 3. Recessed central CNC milling channel along curved hook
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.lineWidth = arc.thickness * 0.28;
    ctx.beginPath();
    ctx.arc(arc.centerX, arc.centerY, arc.radius, arc.startAngle + 0.08, arc.endAngle - 0.08);
    ctx.stroke();

    // 4. Crisp metallic specular rim highlight
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(arc.centerX, arc.centerY, arc.radius + arc.thickness * 0.34, arc.startAngle + 0.05, arc.endAngle - 0.05);
    ctx.stroke();

    // 5. Industrial carbide teeth accent along inner crushing curve
    if (arc.hasSerations) {
      ctx.strokeStyle = pal.strike;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.arc(arc.centerX, arc.centerY, arc.radius - arc.thickness * 0.44, arc.startAngle + 0.12, arc.endAngle - 0.12);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // End tip bolts
    const sX = arc.centerX + Math.cos(arc.startAngle) * arc.radius;
    const sY = arc.centerY + Math.sin(arc.startAngle) * arc.radius;
    const eX = arc.centerX + Math.cos(arc.endAngle) * arc.radius;
    const eY = arc.centerY + Math.sin(arc.endAngle) * arc.radius;
    this.drawHexBolt(ctx, sX, sY, 2.8, pal);
    this.drawHexBolt(ctx, eX, eY, 2.8, pal);

    ctx.restore();
  }

  private drawSpurGear(ctx: CanvasRenderingContext2D, g: RenderGear, pal: RamPalette): void {
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.rotate(g.angle);

    const outerR = g.radius;
    const rootR = g.radius * 0.81;
    const teeth = g.teeth;
    const step = (Math.PI * 2) / teeth;

    ctx.shadowColor = 'rgba(0,0,0,0.72)';
    ctx.shadowBlur = 10;

    // Involute-style trapezoidal toothed spur gear contour
    ctx.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a0 = i * step;
      const a1 = a0 + step * 0.16;
      const a2 = a0 + step * 0.32;
      const a3 = a0 + step * 0.56;
      const a4 = a0 + step * 0.72;
      if (i === 0) ctx.moveTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
      else ctx.lineTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
      ctx.lineTo(Math.cos(a1) * rootR, Math.sin(a1) * rootR);
      ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
      ctx.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
      ctx.lineTo(Math.cos(a4) * rootR, Math.sin(a4) * rootR);
    }
    ctx.closePath();

    const gGrad = ctx.createRadialGradient(-outerR * 0.25, -outerR * 0.25, outerR * 0.1, 0, 0, outerR);
    gGrad.addColorStop(0, pal.light);
    gGrad.addColorStop(0.55, pal.mid);
    gGrad.addColorStop(1, pal.dark);
    ctx.fillStyle = gGrad;
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.strokeStyle = pal.edge;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Recessed gear web dish
    ctx.beginPath();
    ctx.arc(0, 0, rootR * 0.82, 0, Math.PI * 2);
    ctx.fillStyle = pal.recess;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // 4 machined spoke holes around bearing hub
    if (g.radius > 16) {
      const holeRing = (rootR * 0.8 + g.innerRadius) * 0.5;
      const holeR = Math.max(2.5, (rootR * 0.75 - g.innerRadius) * 0.28);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) * 0.5;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * holeRing, Math.sin(a) * holeRing, holeR, 0, Math.PI * 2);
        ctx.fillStyle = '#090b0f';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.15)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    // Bronze/steel bearing race + central drive axle
    ctx.beginPath();
    ctx.arc(0, 0, g.innerRadius * 1.15, 0, Math.PI * 2);
    ctx.fillStyle = '#b45309';
    ctx.fill();
    ctx.strokeStyle = '#0f1217';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, g.innerRadius * 0.72, 0, Math.PI * 2);
    const axleGrad = ctx.createRadialGradient(-2, -2, 1, 0, 0, g.innerRadius);
    axleGrad.addColorStop(0, '#f8fafc');
    axleGrad.addColorStop(0.6, '#64748b');
    axleGrad.addColorStop(1, '#1e293b');
    ctx.fillStyle = axleGrad;
    ctx.fill();

    // Keyway notch in center axle
    ctx.fillStyle = '#090b0f';
    ctx.fillRect(-1.5, -g.innerRadius * 0.65, 3, g.innerRadius * 0.45);

    ctx.restore();
  }

  private drawHexBolt(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, pal: RamPalette): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const vx = Math.cos(a) * r;
      const vy = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.fillStyle = '#141820';
    ctx.fill();
    ctx.strokeStyle = pal.light;
    ctx.lineWidth = 0.85;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
    ctx.fillStyle = '#07090c';
    ctx.fill();
    ctx.restore();
  }

  private drawBalls(ctx: CanvasRenderingContext2D, balls: Ball[], config: SimulationConfig): void {
    const customImg =
      this.ballImage && this.ballImage.complete && this.ballImage.naturalWidth > 0 ? this.ballImage : null;

    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      ctx.save();
      ctx.translate(b.x, b.y);

      // Apply authentic physical elastic squash matrix when pinned between opposing steel faces!
      if (b.squash > 0.015) {
        ctx.rotate(b.squashAngle);
        const sx = Math.max(0.54, 1 - b.squash);
        const sy = 1 + b.squash * 0.62;
        ctx.scale(sx, sy);
        ctx.rotate(-b.squashAngle);
      }

      const r = b.r;

      if (customImg) {
        ctx.save();
        ctx.rotate(b.angle);
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(customImg, -r, -r, r * 2, r * 2);
        ctx.restore();

        // Crisp rim + glossy highlight
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.strokeStyle = b.crushStrain > 0.25 ? '#ffffff' : 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      } else {
        switch (config.ballStyle) {
          case 'chrome-bearing': {
            const g = ctx.createRadialGradient(-r * 0.35, -r * 0.38, r * 0.08, 0, 0, r);
            g.addColorStop(0, '#ffffff');
            g.addColorStop(0.28, b.color);
            g.addColorStop(0.65, '#334155');
            g.addColorStop(0.88, '#94a3b8');
            g.addColorStop(1, '#0f172a');
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.fillStyle = g;
            ctx.fill();
            break;
          }

          case 'glass': {
            const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
            g.addColorStop(0, 'rgba(255,255,255,0.92)');
            g.addColorStop(0.4, b.color + '88');
            g.addColorStop(0.85, b.color + 'cc');
            g.addColorStop(1, '#ffffff');
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.fillStyle = g;
            ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,0.7)';
            ctx.lineWidth = 1.2;
            ctx.stroke();
            break;
          }

          case 'neon': {
            ctx.shadowColor = b.color;
            ctx.shadowBlur = 12;
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.fillStyle = b.color;
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255,255,255,0.85)';
            ctx.fill();
            break;
          }

          case 'marble': {
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.fillStyle = b.color;
            ctx.fill();
            ctx.save();
            ctx.clip();
            ctx.rotate(b.angle);
            ctx.strokeStyle = b.accentColor;
            ctx.lineWidth = r * 0.42;
            ctx.globalAlpha = 0.55;
            ctx.beginPath();
            ctx.arc(r * 0.45, 0, r * 0.85, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
            // Specular highlight
            ctx.beginPath();
            ctx.arc(-r * 0.32, -r * 0.34, r * 0.26, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255,255,255,0.6)';
            ctx.fill();
            break;
          }

          case 'pixel': {
            const p = Math.max(3, Math.round(r * 0.45));
            ctx.fillStyle = b.color;
            ctx.fillRect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7);
            ctx.fillStyle = 'rgba(255,255,255,0.6)';
            ctx.fillRect(-r * 0.65, -r * 0.65, p, p);
            ctx.strokeStyle = '#090b0f';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7);
            break;
          }

          case 'matte': {
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.fillStyle = b.color;
            ctx.fill();
            ctx.strokeStyle = 'rgba(0,0,0,0.35)';
            ctx.lineWidth = 1.3;
            ctx.stroke();
            break;
          }

          case 'glossy':
          default: {
            const g = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.08, 0, 0, r);
            g.addColorStop(0, '#ffffff');
            g.addColorStop(0.24, b.color);
            g.addColorStop(0.84, b.color);
            g.addColorStop(1, '#090b0f');
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.fillStyle = g;
            ctx.fill();

            // Crisp studio specular dot
            ctx.beginPath();
            ctx.ellipse(-r * 0.32, -r * 0.36, r * 0.25, r * 0.14, -Math.PI * 0.25, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255,255,255,0.62)';
            ctx.fill();
            break;
          }
        }
      }

      // Fresh spawn flash ring
      if (b.flashTimer > 0) {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${b.flashTimer * 3.2})`;
        ctx.fill();
      }

      // Compression heat stress glow right before genuine crush pop!
      if (b.crushStrain > 0.18) {
        ctx.beginPath();
        ctx.arc(0, 0, r + 1.5, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(1, b.crushStrain * 1.15)})`;
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }

      // Engineering Diagnostic Vector Overlay (shows active opposing squeeze normals!)
      if (config.showForceVectors && b.crushStrain > 0.08) {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 1.8;
        const len = r + 9;
        const ca = Math.cos(b.squashAngle);
        const sa = Math.sin(b.squashAngle);
        ctx.beginPath();
        ctx.moveTo(-ca * len, -sa * len);
        ctx.lineTo(-ca * r, -sa * r);
        ctx.moveTo(ca * len, sa * len);
        ctx.lineTo(ca * r, sa * r);
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  private drawWallFragments(ctx: CanvasRenderingContext2D, world: PhysicsWorld): void {
    for (const wf of world.wallFragments) {
      ctx.save();
      ctx.translate(wf.x, wf.y);
      ctx.rotate(wf.angle);
      ctx.globalAlpha = wf.alpha;

      const hw = wf.length * 0.5;
      const hh = wf.thickness * 0.5;

      // Flying armored steel chunk
      const grad = ctx.createLinearGradient(0, -hh, 0, hh);
      grad.addColorStop(0, '#94a3b8');
      grad.addColorStop(0.5, '#334155');
      grad.addColorStop(1, '#0f172a');
      ctx.fillStyle = grad;
      ctx.fillRect(-hw, -hh, wf.length, wf.thickness);

      // Glowing molten fractured ends
      if (wf.heat > 0.05) {
        ctx.fillStyle = `rgba(255, 115, 28, ${wf.heat})`;
        ctx.fillRect(-hw, -hh, 5, wf.thickness);
        ctx.fillRect(hw - 5, -hh, 5, wf.thickness);
      }

      ctx.strokeStyle = '#090b0f';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(-hw, -hh, wf.length, wf.thickness);
      ctx.restore();
    }
  }

  private drawImpactPoints(ctx: CanvasRenderingContext2D, world: PhysicsWorld): void {
    for (const ip of world.impactPoints) {
      const a = Math.min(1, ip.life / 0.16);
      ctx.save();
      const grad = ctx.createRadialGradient(ip.x, ip.y, 1, ip.x, ip.y, 26);
      grad.addColorStop(0, `rgba(255, 255, 255, ${a * 0.95})`);
      grad.addColorStop(0.4, `rgba(251, 191, 36, ${a * 0.6})`);
      grad.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(ip.x, ip.y, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawShockwaves(ctx: CanvasRenderingContext2D, world: PhysicsWorld): void {
    for (const sw of world.shockwaves) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, sw.alpha);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = sw.lineWidth;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D, world: PhysicsWorld): void {
    for (const p of world.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.translate(p.x, p.y);

      if (p.kind === 'spark' || p.kind === 'plasma') {
        const ang = Math.atan2(p.vy, p.vx);
        const tail = Math.min(18, Math.hypot(p.vx, p.vy) * 0.032 + p.size);
        ctx.rotate(ang);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size * 0.72;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-tail, 0);
        ctx.lineTo(0, 0);
        ctx.stroke();
      } else if (p.kind === 'shard' || p.kind === 'confetti') {
        ctx.rotate(p.angle);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size * 0.5, -p.size * 0.35, p.size, p.size * 0.7);
      } else if (p.kind === 'steam') {
        const g = ctx.createRadialGradient(0, 0, 1, 0, 0, p.size);
        g.addColorStop(0, `rgba(226, 232, 240, ${p.alpha * 0.45})`);
        g.addColorStop(1, 'rgba(226, 232, 240, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'bubble') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawOverlays(ctx: CanvasRenderingContext2D, world: PhysicsWorld, config: SimulationConfig): void {
    const { width, height } = world;

    // Optional video title banner (TikTok/Shorts ready!)
    if (config.titleText.trim()) {
      ctx.save();
      ctx.font = '700 22px "Space Grotesk", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.fillText(config.titleText.trim(), width * 0.5 + 2, 54);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(config.titleText.trim(), width * 0.5, 52);
      ctx.restore();
    }

    if (!config.showTelemetryHud) return;

    // Bottom in-canvas industrial Pressure & Fill Telemetry Strip
    const barW = Math.min(width - 40, 360);
    const barH = 10;
    const bx = (width - barW) * 0.5;
    const by = height - 42;
    const fillPct = Math.min(1, world.fillRatio / 0.76);
    const integrityPct = world.integrity / 100;

    ctx.save();
    ctx.fillStyle = 'rgba(10, 13, 18, 0.72)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(bx - 12, by - 26, barW + 24, 48, 8);
    ctx.fill();
    ctx.stroke();

    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(`TOP: ${world.balls.length}  |  EZİLEN: ${world.totalCrushes}`, bx, by - 9);

    ctx.textAlign = 'right';
    const isDanger = integrityPct < 0.4 || world.isBurst;
    ctx.fillStyle = world.isBurst ? '#ef4444' : isDanger ? '#fb923c' : '#38bdf8';
    ctx.fillText(
      world.isBurst
        ? 'HAZNE PATLADI!'
        : `DOLULUK ${Math.min(100, Math.round(fillPct * 100))}% • ${Math.round(world.pressureBar)} BAR`,
      bx + barW,
      by - 9
    );

    // Bar track
    ctx.fillStyle = '#1e2430';
    ctx.beginPath();
    ctx.roundRect(bx, by, barW, barH, 4);
    ctx.fill();

    // Active fill bar
    const barRatio = world.isBurst ? 1 : Math.min(1, Math.max(fillPct, 1 - integrityPct));
    const barGrad = ctx.createLinearGradient(bx, 0, bx + barW, 0);
    barGrad.addColorStop(0, '#22d3ee');
    barGrad.addColorStop(0.65, '#f59e0b');
    barGrad.addColorStop(1, '#ef4444');
    ctx.fillStyle = barGrad;
    ctx.beginPath();
    ctx.roundRect(bx, by, barW * barRatio, barH, 4);
    ctx.fill();

    ctx.restore();
  }
}
