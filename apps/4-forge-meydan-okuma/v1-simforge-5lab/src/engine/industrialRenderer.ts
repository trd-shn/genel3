import { ArenaBoundary, ArenaFragment } from './arenas';
import {
  CapsuleCollider,
  CircleCollider,
  ColliderPart,
  OBoxCollider,
  VisualDecor,
} from './machines';
import { Ball, PhysicsWorld } from './physics';
import { RamMaterial } from '../types/simulation';

interface PatternCache {
  hazard: CanvasPattern | null;
  brushed: CanvasPattern | null;
  carbon: CanvasPattern | null;
  iron: CanvasPattern | null;
  granite: CanvasPattern | null;
  wood: CanvasPattern | null;
  diamondPlate: CanvasPattern | null;
}

export class IndustrialRenderer {
  private patterns: PatternCache | null = null;
  private customBallImg: HTMLImageElement | null = null;
  private customBallSrc: string | null = null;
  private customBgImg: HTMLImageElement | null = null;
  private customBgSrc: string | null = null;

  private ensurePatterns(ctx: CanvasRenderingContext2D): PatternCache {
    if (this.patterns) return this.patterns;

    // 1. OSHA yellow/black diagonal hazard stripes
    const haz = document.createElement('canvas');
    haz.width = 24;
    haz.height = 24;
    const hctx = haz.getContext('2d')!;
    hctx.fillStyle = '#eab308';
    hctx.fillRect(0, 0, 24, 24);
    hctx.fillStyle = '#14171d';
    hctx.beginPath();
    hctx.moveTo(0, 0);
    hctx.lineTo(12, 0);
    hctx.lineTo(0, 12);
    hctx.closePath();
    hctx.fill();
    hctx.beginPath();
    hctx.moveTo(24, 0);
    hctx.lineTo(24, 12);
    hctx.lineTo(12, 24);
    hctx.lineTo(0, 24);
    hctx.closePath();
    hctx.fill();
    // subtle metallic wear line
    hctx.fillStyle = 'rgba(255,255,255,0.08)';
    hctx.fillRect(0, 4, 24, 1);

    // 2. Brushed CNC steel grain
    const bru = document.createElement('canvas');
    bru.width = 96;
    bru.height = 64;
    const bctx = bru.getContext('2d')!;
    bctx.fillStyle = '#647080';
    bctx.fillRect(0, 0, 96, 64);
    for (let y = 0; y < 64; y++) {
      const alpha = (Math.sin(y * 12.9898) * 43758.5453) % 1;
      const v = Math.abs(alpha);
      bctx.fillStyle = v > 0.5 ? `rgba(255,255,255,${(v - 0.5) * 0.16})` : `rgba(0,0,0,${v * 0.22})`;
      bctx.fillRect(0, y, 96, 1);
    }

    // 3. Carbon fiber weave
    const car = document.createElement('canvas');
    car.width = 12;
    car.height = 12;
    const cctx = car.getContext('2d')!;
    cctx.fillStyle = '#14161b';
    cctx.fillRect(0, 0, 12, 12);
    cctx.fillStyle = '#252a34';
    cctx.fillRect(0, 0, 6, 3);
    cctx.fillRect(6, 6, 6, 3);
    cctx.fillStyle = '#1c2028';
    cctx.fillRect(6, 0, 6, 6);
    cctx.fillRect(0, 6, 6, 6);

    // 4. Cast iron speckled grain
    const irn = document.createElement('canvas');
    irn.width = 64;
    irn.height = 64;
    const ictx = irn.getContext('2d')!;
    ictx.fillStyle = '#2a303a';
    ictx.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 380; i++) {
      const x = (i * 19) % 64;
      const y = (i * 37) % 64;
      ictx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.16)';
      ictx.fillRect(x, y, 2, 2);
    }

    // 5. Machined granite
    const grn = document.createElement('canvas');
    grn.width = 64;
    grn.height = 64;
    const gctx = grn.getContext('2d')!;
    gctx.fillStyle = '#57534e';
    gctx.fillRect(0, 0, 64, 64);
    const cols = ['#78716c', '#292524', '#a8a29e', '#44403c'];
    for (let i = 0; i < 420; i++) {
      const x = (i * 29 + 7) % 64;
      const y = (i * 43 + 11) % 64;
      gctx.fillStyle = cols[i % cols.length];
      gctx.fillRect(x, y, (i % 3) + 1, (i % 2) + 1);
    }

    // 6. Reinforced forge oak wood
    const wd = document.createElement('canvas');
    wd.width = 96;
    wd.height = 32;
    const wctx = wd.getContext('2d')!;
    wctx.fillStyle = '#784821';
    wctx.fillRect(0, 0, 96, 32);
    for (let y = 0; y < 32; y += 2) {
      wctx.fillStyle = y % 4 === 0 ? 'rgba(42,20,6,0.28)' : 'rgba(217,154,88,0.14)';
      wctx.fillRect(0, y, 96, 1 + (y % 2));
    }

    // 7. Diamond tread steel floor plate
    const dp = document.createElement('canvas');
    dp.width = 40;
    dp.height = 40;
    const dctx = dp.getContext('2d')!;
    dctx.fillStyle = '#0e1218';
    dctx.fillRect(0, 0, 40, 40);
    dctx.strokeStyle = 'rgba(148,163,184,0.08)';
    dctx.lineWidth = 2;
    dctx.beginPath();
    dctx.moveTo(6, 14);
    dctx.lineTo(14, 6);
    dctx.moveTo(26, 26);
    dctx.lineTo(34, 34);
    dctx.moveTo(26, 14);
    dctx.lineTo(34, 6);
    dctx.moveTo(6, 26);
    dctx.lineTo(14, 34);
    dctx.stroke();

    this.patterns = {
      hazard: ctx.createPattern(haz, 'repeat'),
      brushed: ctx.createPattern(bru, 'repeat'),
      carbon: ctx.createPattern(car, 'repeat'),
      iron: ctx.createPattern(irn, 'repeat'),
      granite: ctx.createPattern(grn, 'repeat'),
      wood: ctx.createPattern(wd, 'repeat'),
      diamondPlate: ctx.createPattern(dp, 'repeat'),
    };
    return this.patterns;
  }

  private syncCustomImages(world: PhysicsWorld): void {
    const bSrc = world.config.customBallImage;
    if (bSrc !== this.customBallSrc) {
      this.customBallSrc = bSrc;
      if (bSrc) {
        const img = new Image();
        img.src = bSrc;
        this.customBallImg = img;
      } else {
        this.customBallImg = null;
      }
    }
    const bgSrc = world.config.customBackdropImage;
    if (bgSrc !== this.customBgSrc) {
      this.customBgSrc = bgSrc;
      if (bgSrc) {
        const img = new Image();
        img.src = bgSrc;
        this.customBgImg = img;
      } else {
        this.customBgImg = null;
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D, world: PhysicsWorld): void {
    const pats = this.ensurePatterns(ctx);
    this.syncCustomImages(world);
    const W = world.stageW;
    const H = world.stageH;

    ctx.save();

    // 1. Industrial workshop backdrop
    this.drawBackdrop(ctx, world, pats, W, H);

    // Apply physical camera shake on heavy slams, stress tremors & breach blast
    if (world.cameraShake > 0.1) {
      const sx = (Math.random() - 0.5) * world.cameraShake * 2;
      const sy = (Math.random() - 0.5) * world.cameraShake * 2;
      ctx.translate(sx, sy);
    }

    // 2. External industrial support frame & braided hydraulic hoses
    if (world.config.machineId !== 'bb-color-takeover') {
      this.drawOuterTestStand(ctx, world);
    }

    // 3. Recessed interior chamber floor (backplate + precision reticle)
    if (world.colorTakeover) {
      this.drawColorTakeoverBoard(ctx, world);
    } else {
      this.drawChamberInterior(ctx, world, pats);
    }

    // 4. Back mechanical assemblies (cylinders, mirror chrome piston rods, guide rails, cables, involute gears)
    if (world.machineFrame) {
      for (const d of world.machineFrame.backDecor) {
        this.drawDecor(ctx, d, world, pats);
      }
    }

    // 5. Balls (with true squash-and-stretch pinch deformation & compression stress glow!)
    this.drawBalls(ctx, world);

    // 6. Solid moving/fixed machine colliders (chamfered rams, serrated jaws, curved hooks, beveled blades, anvils)
    if (world.machineFrame) {
      for (const part of world.machineFrame.colliders) {
        this.drawCollider(ctx, part, world.config.ramMaterial, pats, world);
      }
      // Front bolts, bronze bearings, slotted inner ring
      for (const d of world.machineFrame.frontDecor) {
        this.drawDecor(ctx, d, world, pats);
      }
    }

    // 7. Optional pinch force vector telemetry overlay
    if (world.config.showForceVectors && world.debugVectors.length > 0) {
      ctx.save();
      ctx.lineWidth = 2;
      for (const v of world.debugVectors) {
        ctx.strokeStyle = v.color;
        ctx.beginPath();
        ctx.moveTo(v.x - v.nx * v.mag, v.y - v.ny * v.mag);
        ctx.lineTo(v.x + v.nx * v.mag, v.y + v.ny * v.mag);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 8. Heavy bolted outer containment ring/casing OR shattered flying steel fragments!
    if (world.colorTakeover) {
      this.drawColorTakeoverFrame(ctx, world);
    } else if (!world.breached) {
      this.drawContainmentWall(ctx, world, pats);
    } else {
      this.drawFragments(ctx, world.fragments, pats);
    }

    // 9. Shockwaves & metallic sparks/confetti/smoke particles
    this.drawShockwaves(ctx, world);
    this.drawParticles(ctx, world);

    // 10. Impact flash vignette on breach
    if (world.flashAlpha > 0.01) {
      ctx.fillStyle = `rgba(255, 240, 200, ${world.flashAlpha * 0.45})`;
      ctx.fillRect(-30, -30, W + 60, H + 60);
    }
    if (world.breachFlash > 0.02) {
      const vg = ctx.createRadialGradient(world.cx, world.cy, world.arenaRadius * 0.4, world.cx, world.cy, Math.max(W, H) * 0.72);
      vg.addColorStop(0, 'rgba(251,191,36,0)');
      vg.addColorStop(1, `rgba(239,68,68,${world.breachFlash * 0.32})`);
      ctx.fillStyle = vg;
      ctx.fillRect(-30, -30, W + 60, H + 60);
    }

    ctx.restore();

    // 11. Creator viral overlay (question hook, live ball counter, breach banner, channel watermark)
    if (world.config.showOverlay) {
      this.drawViralOverlay(ctx, world, W, H);
    }
  }

  private drawBackdrop(
    ctx: CanvasRenderingContext2D,
    world: PhysicsWorld,
    pats: PatternCache,
    W: number,
    H: number
  ): void {
    const bg = world.config.backdrop;
    if (bg === 'obsidian') {
      ctx.fillStyle = '#050608';
      ctx.fillRect(0, 0, W, H);
    } else if (bg === 'blueprint') {
      const g = ctx.createRadialGradient(world.cx, world.cy, 40, world.cx, world.cy, Math.max(W, H) * 0.75);
      g.addColorStop(0, '#0f2847');
      g.addColorStop(1, '#061324');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(56,189,248,0.11)';
      ctx.lineWidth = 1;
      for (let x = 0; x < W; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = 0; y < H; y += 28) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }
    } else if (bg === 'steelplate') {
      ctx.fillStyle = pats.diamondPlate || '#0f1319';
      ctx.fillRect(0, 0, W, H);
      const vg = ctx.createRadialGradient(world.cx, world.cy, world.arenaRadius * 0.3, world.cx, world.cy, Math.max(W, H) * 0.7);
      vg.addColorStop(0, 'rgba(56,70,92,0.22)');
      vg.addColorStop(1, 'rgba(4,6,9,0.88)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, W, H);
    } else if (bg === 'carbon') {
      ctx.fillStyle = pats.carbon || '#111318';
      ctx.fillRect(0, 0, W, H);
      const vg = ctx.createRadialGradient(world.cx, world.cy, 60, world.cx, world.cy, Math.max(W, H) * 0.75);
      vg.addColorStop(0, 'rgba(30,41,59,0.28)');
      vg.addColorStop(1, 'rgba(2,4,7,0.9)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, W, H);
    } else if (bg === 'amberdark') {
      const g = ctx.createRadialGradient(world.cx, world.cy - 60, 30, world.cx, world.cy, Math.max(W, H) * 0.78);
      g.addColorStop(0, '#2a180a');
      g.addColorStop(0.55, '#120c09');
      g.addColorStop(1, '#060506');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    } else {
      // 'workshop' — crisp industrial CNC test bay
      const g = ctx.createRadialGradient(world.cx, world.cy - 50, 40, world.cx, world.cy, Math.max(W, H) * 0.78);
      g.addColorStop(0, '#1c2330');
      g.addColorStop(0.52, '#0d1118');
      g.addColorStop(1, '#05070a');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      // Subtle architectural test-bay steel panel seams
      ctx.strokeStyle = 'rgba(255,255,255,0.032)';
      ctx.lineWidth = 1;
      for (let x = 0; x < W; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = 0; y < H; y += 64) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }
    }

    // Custom uploaded brand/photo backdrop
    if (this.customBgImg && this.customBgImg.complete && this.customBgImg.naturalWidth > 0) {
      ctx.save();
      ctx.globalAlpha = 0.28;
      const scale = Math.max(W / this.customBgImg.naturalWidth, H / this.customBgImg.naturalHeight);
      const iw = this.customBgImg.naturalWidth * scale;
      const ih = this.customBgImg.naturalHeight * scale;
      ctx.drawImage(this.customBgImg, (W - iw) * 0.5, (H - ih) * 0.5, iw, ih);
      ctx.restore();
    }

    // Subtle corner workshop calibration brackets
    ctx.strokeStyle = 'rgba(148,163,184,0.16)';
    ctx.lineWidth = 1.5;
    const m = 18;
    const l = 18;
    const corners = [
      [m, m, 1, 1],
      [W - m, m, -1, 1],
      [m, H - m, 1, -1],
      [W - m, H - m, -1, -1],
    ];
    for (const [x, y, dx, dy] of corners) {
      ctx.beginPath();
      ctx.moveTo(x + dx * l, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y + dy * l);
      ctx.stroke();
    }
  }

  private drawOuterTestStand(ctx: CanvasRenderingContext2D, world: PhysicsWorld): void {
    const { cx, cy, arenaRadius: R } = world;
    ctx.save();

    // Heavy structural I-beam floor stanchions anchored downward
    for (const sgn of [-1, 1]) {
      const lx = cx + sgn * R * 0.72;
      const g = ctx.createLinearGradient(lx - 14, 0, lx + 14, 0);
      g.addColorStop(0, '#10141b');
      g.addColorStop(0.35, '#2b3342');
      g.addColorStop(0.5, '#191f2a');
      g.addColorStop(0.8, '#28303f');
      g.addColorStop(1, '#0c0f14');
      ctx.fillStyle = g;
      ctx.fillRect(lx - 13, cy + R * 0.52, 26, R * 0.85);
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1;
      ctx.strokeRect(lx - 13, cy + R * 0.52, 26, R * 0.85);
    }

    // Braided steel hydraulic pressure hoses curving to left & right manifold blocks
    const pulse = Math.sin(world.machineTime * 16) * Math.min(2.2, world.wallPressureBar / 180);
    ctx.lineCap = 'round';
    for (const sgn of [-1, 1]) {
      ctx.strokeStyle = '#0c0f14';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(cx + sgn * (R + 18), cy - R * 0.25);
      ctx.bezierCurveTo(
        cx + sgn * (R + 68 + pulse),
        cy - R * 0.55,
        cx + sgn * (R + 74),
        cy + R * 0.35,
        cx + sgn * (R + 22),
        cy + R * 0.65
      );
      ctx.stroke();

      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 5;
      ctx.setLineDash([4, 3]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Brass hydraulic manifold fittings
      for (const fy of [cy - R * 0.25, cy + R * 0.65]) {
        ctx.fillStyle = '#b45309';
        ctx.fillRect(cx + sgn * (R + 16) - 6, fy - 7, 12, 14);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(cx + sgn * (R + 16) - 4, fy - 5, 8, 3);
      }
    }

    // Precision outer telemetry degree tick ring (etched industrial gauge feel)
    ctx.strokeStyle = 'rgba(148,163,184,0.12)';
    ctx.lineWidth = 1;
    const tickR = R + 34;
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const major = i % 4 === 0;
      const r0 = tickR;
      const r1 = tickR + (major ? 9 : 4);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.stroke();
    }

    // Live radial pressure gauge LED arc around bottom exterior of test chamber!
    if (!world.breached) {
      const fillFrac = Math.min(1, world.packingRatio / Math.max(0.2, world.config.burstFillThreshold));
      const startA = Math.PI * 0.16;
      const endA = Math.PI * 0.84;
      const arcR = R + 30;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, cy, arcR, startA, endA);
      ctx.stroke();

      const col =
        world.ringIntegrity < 55
          ? '#ef4444'
          : fillFrac > 0.72
            ? '#f59e0b'
            : '#22c55e';
      ctx.strokeStyle = col;
      ctx.lineWidth = 3.5;
      ctx.shadowColor = col;
      ctx.shadowBlur = fillFrac > 0.72 ? 12 : 4;
      ctx.beginPath();
      ctx.arc(cx, cy, arcR, startA, startA + (endA - startA) * fillFrac);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    ctx.restore();
  }

  private traceArenaPath(ctx: CanvasRenderingContext2D, arena: ArenaBoundary, outset = 0): void {
    ctx.beginPath();
    if (arena.isCircle) {
      ctx.arc(arena.cx, arena.cy, arena.radius + outset, 0, Math.PI * 2);
      ctx.closePath();
      return;
    }
    const pts = arena.points;
    const n = pts.length;
    if (outset === 0) {
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < n; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
      return;
    }
    // Smooth mitered outward offset using averaged neighbor edge normals
    for (let i = 0; i < n; i++) {
      const prevN = arena.normals[(i - 1 + n) % n];
      const currN = arena.normals[i];
      let ox = -(prevN.x + currN.x);
      let oy = -(prevN.y + currN.y);
      const len = Math.hypot(ox, oy) || 1;
      ox /= len;
      oy /= len;
      const dot = Math.max(0.45, -(ox * currN.x + oy * currN.y));
      const miter = Math.min(outset * 1.65, outset / dot);
      const px = pts[i].x + ox * miter;
      const py = pts[i].y + oy * miter;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  private drawChamberInterior(
    ctx: CanvasRenderingContext2D,
    world: PhysicsWorld,
    pats: PatternCache
  ): void {
    const arena = world.arena;
    ctx.save();

    // Soft outer ambient shadow cast onto bay floor
    if (!world.breached) {
      ctx.shadowColor = 'rgba(0,0,0,0.85)';
      ctx.shadowBlur = 34;
      ctx.shadowOffsetY = 12;
      this.traceArenaPath(ctx, arena, 20);
      ctx.fillStyle = '#090c11';
      ctx.fill();
      ctx.shadowColor = 'transparent';
    }

    // Clip recessed steel backplate interior
    this.traceArenaPath(ctx, arena, 0);
    ctx.clip();

    const g = ctx.createRadialGradient(
      arena.cx - arena.radius * 0.18,
      arena.cy - arena.radius * 0.25,
      arena.radius * 0.08,
      arena.cx,
      arena.cy,
      arena.radius * 1.15
    );
    g.addColorStop(0, '#18202c');
    g.addColorStop(0.62, '#0e131b');
    g.addColorStop(1, '#070a0f');
    ctx.fillStyle = g;
    ctx.fillRect(arena.cx - arena.radius * 1.2, arena.cy - arena.radius * 1.2, arena.radius * 2.4, arena.radius * 2.4);

    if (pats.iron) {
      ctx.globalAlpha = 0.24;
      ctx.fillStyle = pats.iron;
      ctx.fillRect(arena.cx - arena.radius * 1.2, arena.cy - arena.radius * 1.2, arena.radius * 2.4, arena.radius * 2.4);
      ctx.globalAlpha = 1;
    }

    // Custom backdrop logo faintly etched inside chamber
    if (this.customBgImg && this.customBgImg.complete && this.customBgImg.naturalWidth > 0) {
      ctx.save();
      ctx.globalAlpha = 0.22;
      const sz = arena.radius * 1.65;
      ctx.drawImage(this.customBgImg, arena.cx - sz * 0.5, arena.cy - sz * 0.5, sz, sz);
      ctx.restore();
    }

    // Precision etched calibration crosshairs & concentric gauge rings
    ctx.strokeStyle = 'rgba(148,163,184,0.075)';
    ctx.lineWidth = 1;
    for (const frac of [0.33, 0.66]) {
      ctx.beginPath();
      ctx.arc(arena.cx, arena.cy, arena.radius * frac, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(arena.cx - arena.radius, arena.cy);
    ctx.lineTo(arena.cx + arena.radius, arena.cy);
    ctx.moveTo(arena.cx, arena.cy - arena.radius);
    ctx.lineTo(arena.cx, arena.cy + arena.radius);
    ctx.stroke();

    // Critical red pressure pulse wash inside chamber when ring is fracturing
    if (!world.breached && world.ringIntegrity < 70) {
      const danger = (70 - world.ringIntegrity) / 70;
      const pulse = 0.5 + 0.5 * Math.sin(world.elapsed * 18);
      const dg = ctx.createRadialGradient(arena.cx, arena.cy, arena.radius * 0.35, arena.cx, arena.cy, arena.radius);
      dg.addColorStop(0, 'rgba(239,68,68,0)');
      dg.addColorStop(1, `rgba(239,68,68,${danger * (0.14 + pulse * 0.16)})`);
      ctx.fillStyle = dg;
      ctx.fillRect(arena.cx - arena.radius * 1.2, arena.cy - arena.radius * 1.2, arena.radius * 2.4, arena.radius * 2.4);
    }

    // Deep recessed inner wall occlusion shadow
    if (!world.breached) {
      this.traceArenaPath(ctx, arena, 0);
      ctx.strokeStyle = 'rgba(0,0,0,0.72)';
      ctx.lineWidth = 18;
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawContainmentWall(
    ctx: CanvasRenderingContext2D,
    world: PhysicsWorld,
    pats: PatternCache
  ): void {
    const arena = world.arena;
    const thick = 22;
    ctx.save();

    // Build hollow ring path (outer CCW/CW + inner hole via evenodd)
    ctx.beginPath();
    if (arena.isCircle) {
      ctx.arc(arena.cx, arena.cy, arena.radius + thick, 0, Math.PI * 2);
      ctx.moveTo(arena.cx + arena.radius, arena.cy);
      ctx.arc(arena.cx, arena.cy, arena.radius, 0, Math.PI * 2, true);
    } else {
      const pts = arena.points;
      const n = pts.length;
      for (let i = 0; i < n; i++) {
        const prevN = arena.normals[(i - 1 + n) % n];
        const currN = arena.normals[i];
        let ox = -(prevN.x + currN.x);
        let oy = -(prevN.y + currN.y);
        const len = Math.hypot(ox, oy) || 1;
        ox /= len;
        oy /= len;
        const dot = Math.max(0.45, -(ox * currN.x + oy * currN.y));
        const miter = Math.min(thick * 1.65, thick / dot);
        const px = pts[i].x + ox * miter;
        const py = pts[i].y + oy * miter;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = n - 1; i >= 0; i--) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
    }

    // Metallic bevel casing gradient (anodized gunmetal -> specular steel highlight -> deep shadow)
    const cg = ctx.createLinearGradient(
      arena.cx - arena.radius - thick,
      arena.cy - arena.radius - thick,
      arena.cx + arena.radius + thick,
      arena.cy + arena.radius + thick
    );
    cg.addColorStop(0, '#6b7788');
    cg.addColorStop(0.28, '#38414f');
    cg.addColorStop(0.5, '#525f72');
    cg.addColorStop(0.75, '#252c36');
    cg.addColorStop(1, '#3f4959');
    ctx.fillStyle = cg;
    ctx.fill('evenodd');

    if (pats.brushed) {
      ctx.save();
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = pats.brushed;
      ctx.fill('evenodd');
      ctx.restore();
    }

    // Overpressure glowing heat tint on casing when ring integrity drops below 65%
    if (world.ringIntegrity < 65) {
      const stress = (65 - world.ringIntegrity) / 65;
      ctx.fillStyle = `rgba(239, 68, 68, ${stress * 0.34})`;
      ctx.fill('evenodd');
    }

    // Outer chamfer bevel rim
    this.traceArenaPath(ctx, arena, thick);
    ctx.strokeStyle = 'rgba(226,232,240,0.28)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Machined inner chrome wear-liner
    this.traceArenaPath(ctx, arena, 1.5);
    const linerColor =
      world.ringIntegrity < 40
        ? '#f87171'
        : world.ringIntegrity < 75
          ? '#fbbf24'
          : '#cbd5e1';
    ctx.strokeStyle = linerColor;
    ctx.lineWidth = 3.2;
    ctx.stroke();

    // Inner bright specular lip glow where balls actively slam!
    if (arena.isCircle) {
      for (let i = 0; i < 32; i++) {
        const glow = world.rimImpactGlow[i];
        if (glow > 0.08) {
          const a0 = (i / 32) * Math.PI * 2;
          const a1 = ((i + 1) / 32) * Math.PI * 2;
          ctx.strokeStyle = `rgba(251, 191, 36, ${glow * 0.72})`;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(arena.cx, arena.cy, arena.radius + 1, a0, a1);
          ctx.stroke();
        }
      }
    }

    // Recessed M16 hex socket cap bolts around the heavy containment flange
    const boltRadius = 4.2;
    const midOut = thick * 0.52;
    if (arena.isCircle) {
      const boltCount = 20;
      for (let i = 0; i < boltCount; i++) {
        const a = (i / boltCount) * Math.PI * 2;
        const bx = arena.cx + Math.cos(a) * (arena.radius + midOut);
        const by = arena.cy + Math.sin(a) * (arena.radius + midOut);
        this.drawHexBolt(ctx, bx, by, boltRadius, i % 5 === 0, a);
      }
    } else {
      const pts = arena.points;
      const step = Math.max(1, Math.floor(pts.length / 14));
      for (let i = 0; i < pts.length; i += step) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        const nm = arena.normals[i];
        const bx = (a.x + b.x) * 0.5 - nm.x * midOut;
        const by = (a.y + b.y) * 0.5 - nm.y * midOut;
        this.drawHexBolt(ctx, bx, by, boltRadius * 0.9, i % (step * 3) === 0, i);
      }
    }

    // Procedural branching structural fracture cracks!
    if (world.cracks.length > 0) {
      const heat = Math.max(0, (70 - world.ringIntegrity) / 70);
      for (const ck of world.cracks) {
        ctx.save();
        ctx.translate(ck.x, ck.y);
        ctx.rotate(ck.angle);
        for (const branch of ck.branches) {
          // Outer incandescent stress glow
          if (heat > 0.15) {
            ctx.strokeStyle = `rgba(251, 146, 60, ${heat * 0.85})`;
            ctx.lineWidth = 4.2;
            ctx.beginPath();
            ctx.moveTo(branch[0].x, branch[0].y);
            for (let k = 1; k < branch.length; k++) ctx.lineTo(branch[k].x, branch[k].y);
            ctx.stroke();
          }
          // Deep black split fissure
          ctx.strokeStyle = '#030406';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(branch[0].x, branch[0].y);
          for (let k = 1; k < branch.length; k++) ctx.lineTo(branch[k].x, branch[k].y);
          ctx.stroke();
          // Hot white micro core when imminent breach
          if (world.ringIntegrity < 28) {
            ctx.strokeStyle = 'rgba(255,255,255,0.9)';
            ctx.lineWidth = 0.9;
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    }

    ctx.restore();
  }

  private drawHexBolt(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    brass = false,
    angle = 0
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    // Recessed counterbore shadow
    ctx.fillStyle = 'rgba(0,0,0,0.68)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.24, 0, Math.PI * 2);
    ctx.fill();

    // Hex / cylindrical bolt head gradient
    const g = ctx.createLinearGradient(-r, -r, r, r);
    if (brass) {
      g.addColorStop(0, '#fde68a');
      g.addColorStop(0.5, '#d97706');
      g.addColorStop(1, '#78350f');
    } else {
      g.addColorStop(0, '#e2e8f0');
      g.addColorStop(0.5, '#64748b');
      g.addColorStop(1, '#1e293b');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    // Inner Allen socket recess
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
    ctx.fill();

    // Top specular rim glint
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, -Math.PI * 0.85, -Math.PI * 0.15);
    ctx.stroke();

    ctx.restore();
  }

  private drawDecor(
    ctx: CanvasRenderingContext2D,
    d: VisualDecor,
    world: PhysicsWorld,
    pats: PatternCache
  ): void {
    ctx.save();
    switch (d.kind) {
      case 'piston-rod': {
        const dx = d.bx - d.ax;
        const dy = d.by - d.ay;
        const len = Math.hypot(dx, dy) || 1;
        const ang = Math.atan2(dy, dx);
        ctx.translate(d.ax, d.ay);
        ctx.rotate(ang);

        // 1. Mirror-chrome polished piston rod (6-stop cylindrical specular!)
        const rr = d.rodRadius;
        const rg = ctx.createLinearGradient(0, -rr, 0, rr);
        rg.addColorStop(0, '#475569');
        rg.addColorStop(0.18, '#f8fafc');
        rg.addColorStop(0.36, '#94a3b8');
        rg.addColorStop(0.55, '#e2e8f0');
        rg.addColorStop(0.82, '#334155');
        rg.addColorStop(1, '#0f172a');
        ctx.fillStyle = rg;
        ctx.fillRect(d.barrelLen * 0.5, -rr, Math.max(0, len - d.barrelLen * 0.5), rr * 2);
        ctx.strokeStyle = 'rgba(0,0,0,0.5)';
        ctx.lineWidth = 1;
        ctx.strokeRect(d.barrelLen * 0.5, -rr, Math.max(0, len - d.barrelLen * 0.5), rr * 2);

        // 2. Heavy powder-coated industrial hydraulic cylinder barrel
        const br = d.barrelRadius;
        const bl = d.barrelLen;
        const bg = ctx.createLinearGradient(0, -br, 0, br);
        bg.addColorStop(0, '#1e293b');
        bg.addColorStop(0.24, '#475569');
        bg.addColorStop(0.45, '#334155');
        bg.addColorStop(0.85, '#111827');
        bg.addColorStop(1, '#05080d');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.roundRect(0, -br, bl, br * 2, 4);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.16)';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Cooling fins / tie-rod bands along barrel
        ctx.fillStyle = 'rgba(245, 158, 11, 0.72)';
        ctx.fillRect(bl * 0.14, -br, 5, br * 2);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.7)';
        for (let fx = bl * 0.34; fx < bl * 0.82; fx += 9) {
          ctx.fillRect(fx, -br + 1, 3, br * 2 - 2);
        }

        // Brass gland collar + black rubber wiper seal
        const sealG = ctx.createLinearGradient(0, -rr * 1.45, 0, rr * 1.45);
        sealG.addColorStop(0, '#78350f');
        sealG.addColorStop(0.3, '#fcd34d');
        sealG.addColorStop(0.7, '#b45309');
        sealG.addColorStop(1, '#451a03');
        ctx.fillStyle = sealG;
        ctx.fillRect(bl - 2, -rr * 1.42, 11, rr * 2.84);
        ctx.fillStyle = '#090b0f';
        ctx.fillRect(bl + 9, -rr * 1.18, 4, rr * 2.36);
        break;
      }

      case 'gear-wheel': {
        ctx.translate(d.cx, d.cy);
        ctx.rotate(d.angle);

        ctx.shadowColor = 'rgba(0,0,0,0.65)';
        ctx.shadowBlur = 16;
        ctx.shadowOffsetY = 6;

        // Build involute-style trapezoidal gear contour
        const step = (Math.PI * 2) / d.teeth;
        ctx.beginPath();
        for (let i = 0; i < d.teeth; i++) {
          const a = i * step;
          const a0 = a - step * 0.36;
          const a1 = a - step * 0.19;
          const a2 = a + step * 0.19;
          const a3 = a + step * 0.36;
          if (i === 0) ctx.moveTo(Math.cos(a0) * d.rootR, Math.sin(a0) * d.rootR);
          else ctx.lineTo(Math.cos(a0) * d.rootR, Math.sin(a0) * d.rootR);
          ctx.lineTo(Math.cos(a1) * d.tipR, Math.sin(a1) * d.tipR);
          ctx.lineTo(Math.cos(a2) * d.tipR, Math.sin(a2) * d.tipR);
          ctx.lineTo(Math.cos(a3) * d.rootR, Math.sin(a3) * d.rootR);
        }
        ctx.closePath();

        const gg = ctx.createRadialGradient(-d.rootR * 0.25, -d.rootR * 0.25, d.hubR * 0.4, 0, 0, d.tipR);
        gg.addColorStop(0, '#94a3b8');
        gg.addColorStop(0.55, '#475569');
        gg.addColorStop(0.85, '#334155');
        gg.addColorStop(1, '#64748b');
        ctx.fillStyle = gg;
        ctx.fill();
        ctx.shadowColor = 'transparent';

        if (pats.brushed) {
          ctx.globalAlpha = 0.28;
          ctx.fillStyle = pats.brushed;
          ctx.fill();
          ctx.globalAlpha = 1;
        }
        ctx.strokeStyle = 'rgba(226,232,240,0.42)';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Recessed machined web groove
        ctx.fillStyle = '#1e2530';
        ctx.beginPath();
        ctx.arc(0, 0, d.rootR * 0.78, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // 5 Circular lightening cutouts in steel gear web
        const holeOrbit = (d.rootR * 0.78 + d.hubR) * 0.5;
        const holeR = Math.max(4, (d.rootR * 0.72 - d.hubR) * 0.34);
        for (let i = 0; i < 5; i++) {
          const ha = (i * Math.PI * 2) / 5;
          ctx.fillStyle = '#0b0e14';
          ctx.beginPath();
          ctx.arc(Math.cos(ha) * holeOrbit, Math.sin(ha) * holeOrbit, holeR, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.18)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }

        // Accent safety paint ring + center bronze shaft boss
        ctx.strokeStyle = d.accent || '#f59e0b';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, d.rootR * 0.84, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.arc(0, 0, d.hubR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        break;
      }

      case 'guide-rail': {
        const dx = d.bx - d.ax;
        const dy = d.by - d.ay;
        const len = Math.hypot(dx, dy);
        const ang = Math.atan2(dy, dx);
        ctx.translate(d.ax, d.ay);
        ctx.rotate(ang);
        const hw = d.width * 0.5;
        const g = ctx.createLinearGradient(0, -hw, 0, hw);
        g.addColorStop(0, '#0f172a');
        g.addColorStop(0.28, '#64748b');
        g.addColorStop(0.5, '#cbd5e1');
        g.addColorStop(0.75, '#334155');
        g.addColorStop(1, '#090d14');
        ctx.fillStyle = g;
        ctx.fillRect(0, -hw, len, d.width);
        break;
      }

      case 'cable': {
        // Braided steel hoist cable
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(d.ax, d.ay);
        ctx.lineTo(d.bx, d.by);
        ctx.stroke();
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.setLineDash([]);

        if (d.pulleyX !== undefined && d.pulleyY !== undefined && d.pulleyR) {
          ctx.translate(d.pulleyX, d.pulleyY);
          ctx.rotate(d.pulleyAngle || 0);
          ctx.fillStyle = '#334155';
          ctx.beginPath();
          ctx.arc(0, 0, d.pulleyR, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 3;
          ctx.stroke();
          // Spokes
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 3;
          for (let i = 0; i < 4; i++) {
            const a = (i * Math.PI) / 4;
            ctx.beginPath();
            ctx.moveTo(-Math.cos(a) * d.pulleyR * 0.7, -Math.sin(a) * d.pulleyR * 0.7);
            ctx.lineTo(Math.cos(a) * d.pulleyR * 0.7, Math.sin(a) * d.pulleyR * 0.7);
            ctx.stroke();
          }
          this.drawHexBolt(ctx, 0, 0, d.pulleyR * 0.34, true, 0);
        }
        break;
      }

      case 'conrod': {
        const dx = d.bx - d.ax;
        const dy = d.by - d.ay;
        const len = Math.hypot(dx, dy);
        const ang = Math.atan2(dy, dx);
        ctx.translate(d.ax, d.ay);
        ctx.rotate(ang);
        const hw = d.width * 0.5;
        const g = ctx.createLinearGradient(0, -hw, 0, hw);
        g.addColorStop(0, '#1e293b');
        g.addColorStop(0.25, '#94a3b8');
        g.addColorStop(0.5, '#334155');
        g.addColorStop(0.8, '#64748b');
        g.addColorStop(1, '#0f172a');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.roundRect(-hw * 0.5, -hw, len + hw, d.width, hw);
        ctx.fill();
        // Machined I-beam center flute
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(hw * 1.1, -hw * 0.38, Math.max(0, len - hw * 2.2), hw * 0.76);
        break;
      }

      case 'cylinder-sleeve': {
        ctx.translate(d.cx, d.cy);
        ctx.rotate(d.angle);
        const hl = d.length * 0.5;
        const hw = d.width * 0.5;
        // Cooling fins protruding outside V-twin sleeve
        ctx.fillStyle = 'rgba(51,65,85,0.65)';
        ctx.strokeStyle = 'rgba(203,213,225,0.22)';
        ctx.lineWidth = 1;
        for (let i = 0; i < d.fins; i++) {
          const fx = -hl + (i / Math.max(1, d.fins - 1)) * d.length;
          ctx.fillRect(fx - 3, -hw - 10, 6, d.width + 20);
          ctx.strokeRect(fx - 3, -hw - 10, 6, d.width + 20);
        }
        ctx.fillStyle = 'rgba(15,23,42,0.72)';
        ctx.fillRect(-hl, -hw, d.length, d.width);
        ctx.strokeStyle = 'rgba(148,163,184,0.3)';
        ctx.strokeRect(-hl, -hw, d.length, d.width);
        break;
      }

      case 'cam-wheel': {
        ctx.translate(d.cx, d.cy);
        ctx.rotate(d.angle);
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(0, 0, d.r, 0, Math.PI * 2);
        ctx.fill();
        // Eccentric lobes
        for (let i = 0; i < d.lobes; i++) {
          const a = (i * Math.PI * 2) / d.lobes;
          ctx.fillStyle = '#64748b';
          ctx.beginPath();
          ctx.arc(Math.cos(a) * d.r * 0.72, Math.sin(a) * d.r * 0.72, d.r * 0.42, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#cbd5e1';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, d.r * 0.56, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }

      case 'pivot-bolt': {
        // Bronze/steel bearing collar behind bolt
        if (d.brass) {
          ctx.fillStyle = '#92400e';
          ctx.beginPath();
          ctx.arc(d.cx, d.cy, d.r * 1.45, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
        this.drawHexBolt(ctx, d.cx, d.cy, d.r, Boolean(d.brass), d.angle || 0);
        break;
      }

      case 'slotted-ring': {
        const start = d.gapAngle + d.gapHalfWidth;
        const end = d.gapAngle + Math.PI * 2 - d.gapHalfWidth;
        // Shadow
        ctx.shadowColor = 'rgba(0,0,0,0.65)';
        ctx.shadowBlur = 12;
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = d.thickness;
        ctx.lineCap = 'butt';
        ctx.beginPath();
        ctx.arc(d.cx, d.cy, d.r, start, end);
        ctx.stroke();
        ctx.shadowColor = 'transparent';

        // Inner highlight
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(d.cx, d.cy, d.r - d.thickness * 0.35, start, end);
        ctx.stroke();

        // Hazard yellow gate lips flanking escape slot
        for (const ga of [start, end]) {
          const gx = d.cx + Math.cos(ga) * d.r;
          const gy = d.cy + Math.sin(ga) * d.r;
          ctx.fillStyle = '#f59e0b';
          ctx.beginPath();
          ctx.arc(gx, gy, d.thickness * 0.62, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#090b0f';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }

        // Subtle glowing exit portal arc inside slot
        ctx.strokeStyle = `rgba(52, 211, 153, ${0.4 + 0.3 * Math.sin(world.elapsed * 8)})`;
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(d.cx, d.cy, d.r, d.gapAngle - d.gapHalfWidth, d.gapAngle + d.gapHalfWidth);
        ctx.stroke();
        ctx.setLineDash([]);
        break;
      }

      default:
        break;
    }
    ctx.restore();
  }

  private fillForMaterial(
    ctx: CanvasRenderingContext2D,
    mat: RamMaterial,
    pats: PatternCache,
    style: string | undefined,
    hh: number
  ): string | CanvasGradient | CanvasPattern {
    if (style === 'woodbeam') return pats.wood || '#784821';
    if (style === 'anvil') {
      const g = ctx.createLinearGradient(0, -hh, 0, hh);
      g.addColorStop(0, '#4b5563');
      g.addColorStop(0.3, '#272e3a');
      g.addColorStop(1, '#11161f');
      return g;
    }
    if (style === 'blade') {
      const g = ctx.createLinearGradient(0, -hh, 0, hh);
      g.addColorStop(0, '#334155');
      g.addColorStop(0.5, '#94a3b8');
      g.addColorStop(0.84, '#f8fafc');
      g.addColorStop(1, '#cbd5e1');
      return g;
    }

    switch (mat) {
      case 'hazard': {
        const g = ctx.createLinearGradient(0, -hh, 0, hh);
        g.addColorStop(0, '#fbbf24');
        g.addColorStop(0.45, '#d97706');
        g.addColorStop(1, '#92400e');
        return g;
      }
      case 'iron':
        return pats.iron || '#2b313c';
      case 'carbon':
        return pats.carbon || '#161920';
      case 'copper': {
        const g = ctx.createLinearGradient(0, -hh, 0, hh);
        g.addColorStop(0, '#fed7aa');
        g.addColorStop(0.35, '#d97706');
        g.addColorStop(0.8, '#9a3412');
        g.addColorStop(1, '#431407');
        return g;
      }
      case 'granite':
        return pats.granite || '#57534e';
      case 'wood':
        return pats.wood || '#784821';
      case 'crystal': {
        const g = ctx.createLinearGradient(0, -hh, 0, hh);
        g.addColorStop(0, 'rgba(224,242,254,0.92)');
        g.addColorStop(0.45, 'rgba(56,189,248,0.75)');
        g.addColorStop(1, 'rgba(3,105,161,0.9)');
        return g;
      }
      case 'neon': {
        const g = ctx.createLinearGradient(0, -hh, 0, hh);
        g.addColorStop(0, '#0f172a');
        g.addColorStop(1, '#1e1b4b');
        return g;
      }
      default: {
        // Precision CNC brushed steel
        const g = ctx.createLinearGradient(0, -hh, 0, hh);
        g.addColorStop(0, '#94a3b8');
        g.addColorStop(0.18, '#cbd5e1');
        g.addColorStop(0.42, '#64748b');
        g.addColorStop(0.82, '#334155');
        g.addColorStop(1, '#1e293b');
        return g;
      }
    }
  }

  private drawCollider(
    ctx: CanvasRenderingContext2D,
    part: ColliderPart,
    mat: RamMaterial,
    pats: PatternCache,
    world: PhysicsWorld
  ): void {
    // Gear teeth & gearcore are already rendered by the crisp involute gear-wheel visual!
    if (part.groupId.startsWith('gear') || part.groupId === 'eccGear') return;

    ctx.save();
    if (part.kind === 'obox') {
      this.drawOBox(ctx, part, mat, pats);
    } else if (part.kind === 'capsule') {
      this.drawCapsule(ctx, part, mat, pats);
    } else {
      this.drawCirclePart(ctx, part, mat, world);
    }
    ctx.restore();
  }

  private drawOBox(
    ctx: CanvasRenderingContext2D,
    b: OBoxCollider,
    mat: RamMaterial,
    pats: PatternCache
  ): void {
    ctx.translate(b.cx, b.cy);
    ctx.rotate(b.angle);

    // Drop shadow inside test chamber
    ctx.shadowColor = 'rgba(0,0,0,0.62)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 5;

    const r = Math.min(5, b.hw * 0.25, b.hh * 0.25);
    ctx.beginPath();
    ctx.roundRect(-b.hw, -b.hh, b.hw * 2, b.hh * 2, r);
    ctx.fillStyle = this.fillForMaterial(ctx, mat, pats, b.style, b.hh);
    ctx.fill();
    ctx.shadowColor = 'transparent';

    // Subtle brushed steel micro-grain overlay
    if (pats.brushed && (mat === 'steel' || b.style === 'anvil' || b.style === 'blade')) {
      ctx.save();
      ctx.clip();
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = pats.brushed;
      ctx.fillRect(-b.hw, -b.hh, b.hw * 2, b.hh * 2);
      ctx.restore();
    }

    // Diagonal hazard warning stripe strip right on the crushing face!
    if (pats.hazard && b.hazardEdge && b.hazardEdge !== 'none' && mat !== 'crystal') {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(-b.hw, -b.hh, b.hw * 2, b.hh * 2, r);
      ctx.clip();
      ctx.fillStyle = pats.hazard;
      const strip = Math.min(11, Math.min(b.hw, b.hh) * 0.45);
      if (b.hazardEdge === 'bottom' || b.hazardEdge === 'both') {
        ctx.fillRect(-b.hw, b.hh - strip, b.hw * 2, strip);
      }
      if (b.hazardEdge === 'top' || b.hazardEdge === 'both') {
        ctx.fillRect(-b.hw, -b.hh, b.hw * 2, strip);
      }
      if (b.hazardEdge === 'right') {
        ctx.fillRect(b.hw - strip, -b.hh, strip, b.hh * 2);
      }
      if (b.hazardEdge === 'left') {
        ctx.fillRect(-b.hw, -b.hh, strip, b.hh * 2);
      }
      ctx.restore();
    }

    // Inner recessed CNC milled pocket for realistic heavy machinery weight
    if (b.hw > 20 && b.hh > 16 && b.style !== 'blade') {
      const pad = 7;
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-b.hw + pad, -b.hh + pad, (b.hw - pad) * 2, (b.hh - pad) * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1;
      ctx.strokeRect(-b.hw + pad + 1, -b.hh + pad + 1, (b.hw - pad) * 2 - 2, (b.hh - pad) * 2 - 2);

      // Corner structural rivets on large rams
      const rx = b.hw - 11;
      const ry = b.hh - 11;
      if (rx > 10 && ry > 8) {
        for (const [bx, by] of [
          [-rx, -ry],
          [rx, -ry],
          [-rx, ry],
          [rx, ry],
        ]) {
          this.drawHexBolt(ctx, bx, by, 3.2, mat === 'copper' || b.style === 'woodbeam');
        }
      }
    }

    // Milled gripping serration notches on press face
    if (b.serrated && b.hazardEdge) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      if (b.hazardEdge === 'bottom' || b.hazardEdge === 'top') {
        const y = b.hazardEdge === 'bottom' ? b.hh - 2.5 : -b.hh;
        for (let x = -b.hw + 8; x < b.hw - 8; x += 10) {
          ctx.fillRect(x, y, 4, 2.5);
        }
      } else if (b.hazardEdge === 'left' || b.hazardEdge === 'right') {
        const x = b.hazardEdge === 'right' ? b.hw - 2.5 : -b.hw;
        for (let y = -b.hh + 8; y < b.hh - 8; y += 10) {
          ctx.fillRect(x, y, 2.5, 4);
        }
      }
    }

    // Sharp metallic bevel border (or glowing cyan neon frame)
    ctx.beginPath();
    ctx.roundRect(-b.hw, -b.hh, b.hw * 2, b.hh * 2, r);
    if (mat === 'neon') {
      ctx.strokeStyle = '#22d3ee';
      ctx.shadowColor = '#22d3ee';
      ctx.shadowBlur = 10;
      ctx.lineWidth = 2.2;
    } else {
      ctx.strokeStyle = b.style === 'blade' ? 'rgba(248,250,252,0.8)' : 'rgba(226,232,240,0.42)';
      ctx.lineWidth = 1.6;
    }
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Top specular highlight hairline
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-b.hw + 3, -b.hh + 1.5);
    ctx.lineTo(b.hw - 3, -b.hh + 1.5);
    ctx.stroke();
  }

  private drawCapsule(
    ctx: CanvasRenderingContext2D,
    c: CapsuleCollider,
    mat: RamMaterial,
    pats: PatternCache
  ): void {
    const dx = c.bx - c.ax;
    const dy = c.by - c.ay;
    const len = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);
    ctx.translate(c.ax, c.ay);
    ctx.rotate(ang);

    ctx.shadowColor = 'rgba(0,0,0,0.52)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 3;

    ctx.beginPath();
    ctx.roundRect(-c.r, -c.r, len + c.r * 2, c.r * 2, c.r);
    ctx.fillStyle = this.fillForMaterial(
      ctx,
      mat,
      pats,
      c.style === 'blade' ? 'blade' : c.style === 'fork' ? 'anvil' : 'ram',
      c.r
    );
    ctx.fill();
    ctx.shadowColor = 'transparent';

    if (mat === 'hazard' && pats.hazard && c.style !== 'rod') {
      ctx.save();
      ctx.clip();
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = pats.hazard;
      ctx.fillRect(-c.r, -c.r, len + c.r * 2, c.r * 2);
      ctx.restore();
    }

    // Specular chrome ridge running down the arm/hook
    ctx.strokeStyle = mat === 'neon' ? '#22d3ee' : 'rgba(248,250,252,0.48)';
    ctx.lineWidth = mat === 'neon' ? 2 : 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -c.r * 0.45);
    ctx.lineTo(len, -c.r * 0.45);
    ctx.stroke();

    ctx.strokeStyle = mat === 'neon' ? '#38bdf8' : 'rgba(15,23,42,0.75)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-c.r, -c.r, len + c.r * 2, c.r * 2, c.r);
    ctx.stroke();
  }

  private drawCirclePart(
    ctx: CanvasRenderingContext2D,
    c: CircleCollider,
    mat: RamMaterial,
    _world: PhysicsWorld
  ): void {
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;

    const g = ctx.createRadialGradient(c.cx - c.r * 0.3, c.cy - c.r * 0.3, c.r * 0.1, c.cx, c.cy, c.r);
    if (c.style === 'pin' || c.style === 'anvil') {
      g.addColorStop(0, '#94a3b8');
      g.addColorStop(0.55, '#334155');
      g.addColorStop(1, '#0f172a');
    } else if (mat === 'copper') {
      g.addColorStop(0, '#fde68a');
      g.addColorStop(0.6, '#b45309');
      g.addColorStop(1, '#451a03');
    } else {
      g.addColorStop(0, '#cbd5e1');
      g.addColorStop(0.5, '#475569');
      g.addColorStop(1, '#1e293b');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(c.cx, c.cy, c.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowColor = 'transparent';

    ctx.strokeStyle = c.style === 'anvil' ? '#f59e0b' : mat === 'neon' ? '#22d3ee' : 'rgba(226,232,240,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  private drawBalls(ctx: CanvasRenderingContext2D, world: PhysicsWorld): void {
    const balls = world.balls;
    const n = balls.length;
    const style = world.config.ballStyle;
    const showGlow = world.config.showSquashGlow;
    const fastMode = n > 750;
    const hasCustomImg = style === 'image' && this.customBallImg && this.customBallImg.complete && this.customBallImg.naturalWidth > 0;

    for (let i = 0; i < n; i++) {
      const b = balls[i];
      const r = b.r;
      const isDeformed = b.strain > 0.04;

      ctx.save();
      ctx.translate(b.x, b.y);

      // REAL PHYSICAL SQUASH-AND-STRETCH under active opposing pinch!
      if (isDeformed) {
        const st = Math.min(1, b.strain);
        ctx.rotate(b.squashAngle);
        ctx.scale(1 - st * 0.42, 1 + st * 0.36);
        if (showGlow) {
          ctx.shadowColor = st > 0.62 ? '#ef4444' : '#fbbf24';
          ctx.shadowBlur = 8 + st * 14;
        }
      }

      if (hasCustomImg && this.customBallImg) {
        ctx.rotate(b.angle);
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(this.customBallImg, -r, -r, r * 2, r * 2);
        ctx.strokeStyle = isDeformed ? '#fbbf24' : 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
        continue;
      }

      if (style === 'emoji') {
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.rotate(b.angle * 0.4);
        ctx.font = `${Math.max(8, r * 1.35)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(b.emoji, 0, 0.5);
        ctx.restore();
        continue;
      }

      if (style === 'pixel') {
        const s = r * 1.85;
        ctx.fillStyle = b.color;
        ctx.fillRect(-s * 0.5, -s * 0.5, s, s);
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.fillRect(-s * 0.5, -s * 0.5, s * 0.45, s * 0.45);
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.fillRect(0, s * 0.15, s * 0.5, s * 0.35);
        ctx.restore();
        continue;
      }

      if (fastMode) {
        // Ultra-fast shaded circle for 750–2,400 simultaneous balls at crisp 60 FPS!
        ctx.fillStyle = style === 'steel' ? '#cbd5e1' : b.color;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        // Crisp 1-call specular highlight dot
        ctx.fillStyle = 'rgba(255,255,255,0.58)';
        ctx.beginPath();
        ctx.arc(-r * 0.3, -r * 0.3, r * 0.28, 0, Math.PI * 2);
        ctx.fill();
        if (isDeformed && showGlow) {
          ctx.strokeStyle = b.strain > 0.65 ? '#ffffff' : '#fbbf24';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
        continue;
      }

      // Rich radial-shaded industrial spheres
      this.drawRichBall(ctx, b, style, isDeformed, showGlow);
      ctx.restore();
    }
  }

  private drawRichBall(
    ctx: CanvasRenderingContext2D,
    b: Ball,
    style: string,
    isDeformed: boolean,
    showGlow: boolean
  ): void {
    const r = b.r;
    if (style === 'steel') {
      const g = ctx.createRadialGradient(-r * 0.35, -r * 0.38, r * 0.08, 0, 0, r);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.28, '#e2e8f0');
      g.addColorStop(0.62, '#64748b');
      g.addColorStop(0.9, '#1e293b');
      g.addColorStop(1, '#475569');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
    } else if (style === 'glass') {
      ctx.fillStyle = b.color;
      ctx.globalAlpha = 0.42;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(255,255,255,0.72)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.32, -r * 0.34, r * 0.28, r * 0.16, -0.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (style === 'neon') {
      ctx.fillStyle = '#090d14';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = b.color;
      ctx.lineWidth = Math.max(2, r * 0.28);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
    } else if (style === 'marble') {
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.rotate(b.angle);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = Math.max(1.5, r * 0.24);
      ctx.beginPath();
      ctx.arc(r * 0.15, 0, r * 0.55, 0.3, Math.PI + 0.3);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.arc(-r * 0.3, -r * 0.32, r * 0.24, 0, Math.PI * 2);
      ctx.fill();
    } else if (style === 'flat') {
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();
    } else {
      // 'glossy' candy/enamel sphere
      const g = ctx.createRadialGradient(-r * 0.32, -r * 0.35, r * 0.06, 0, 0, r);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.24, b.color);
      g.addColorStop(0.84, b.color);
      g.addColorStop(1, 'rgba(0,0,0,0.65)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      // Glossy rim shadow
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0.2, Math.PI - 0.2);
      ctx.fill();
      // Top specular glint
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.3, -r * 0.34, r * 0.26, r * 0.14, -0.7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Birth flash halo
    if (b.birthFlash > 0.1) {
      ctx.strokeStyle = `rgba(255,255,255,${b.birthFlash * 0.85})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r + 1.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Active hydraulic pinch heat outline (proves visually ball is compressed BEFORE splitting!)
    if (isDeformed && showGlow) {
      const st = Math.min(1, b.strain);
      ctx.strokeStyle = st > 0.65 ? '#ffffff' : '#fbbf24';
      ctx.lineWidth = 1.6 + st * 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  private drawFragments(ctx: CanvasRenderingContext2D, frags: ArenaFragment[], pats: PatternCache): void {
    for (const f of frags) {
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.angle);

      if (f.isBolt) {
        this.drawHexBolt(ctx, 0, 0, 5, true, 0);
        ctx.restore();
        continue;
      }

      ctx.beginPath();
      ctx.moveTo(f.localPts[0].x, f.localPts[0].y);
      for (let i = 1; i < f.localPts.length; i++) {
        ctx.lineTo(f.localPts[i].x, f.localPts[i].y);
      }
      ctx.closePath();

      ctx.fillStyle = pats.brushed || '#475569';
      ctx.fill();
      ctx.fillStyle = f.heat > 0.1 ? `rgba(251,146,60,${f.heat * 0.35})` : 'rgba(30,41,59,0.5)';
      ctx.fill();
      ctx.strokeStyle = f.heat > 0.2 ? '#fbbf24' : '#cbd5e1';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      if (f.hasBolt) {
        this.drawHexBolt(ctx, 0, 0, 3.6, false, 0);
      }
      ctx.restore();
    }
  }

  private drawShockwaves(ctx: CanvasRenderingContext2D, world: PhysicsWorld): void {
    for (const sw of world.shockwaves) {
      const a = Math.max(0, sw.life / sw.maxLife);
      ctx.save();
      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = a * 0.85;
      ctx.lineWidth = sw.width * a;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D, world: PhysicsWorld): void {
    for (const p of world.particles) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      if (p.kind === 'spark') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.024, p.y - p.vy * 0.024);
        ctx.stroke();
      } else if (p.kind === 'confetti') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size, -p.size * 0.5, p.size * 2, p.size);
      } else if (p.kind === 'bubble') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'smoke') {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = a * 0.28;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawColorTakeoverBoard(ctx: CanvasRenderingContext2D, world: PhysicsWorld): void {
    const ct = world.colorTakeover;
    if (!ct) return;
    const cell = ct.size / ct.cols;
    for (let ry = 0; ry < ct.rows; ry++) {
      for (let rx = 0; rx < ct.cols; rx++) {
        const team = ct.grid[ry * ct.cols + rx];
        ctx.fillStyle = ct.colors[team];
        ctx.globalAlpha = 0.28;
        ctx.fillRect(ct.originX + rx * cell, ct.originY + ry * cell, cell + 0.4, cell + 0.4);
        ctx.globalAlpha = 0.85;
        ctx.fillRect(ct.originX + rx * cell + 1, ct.originY + ry * cell + 1, cell - 2, cell - 2);
      }
    }
    ctx.globalAlpha = 1;
  }

  private drawColorTakeoverFrame(ctx: CanvasRenderingContext2D, world: PhysicsWorld): void {
    const ct = world.colorTakeover;
    if (!ct) return;
    ctx.save();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 16;
    ctx.strokeRect(ct.originX - 8, ct.originY - 8, ct.size + 16, ct.size + 16);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.strokeRect(ct.originX, ct.originY, ct.size, ct.size);

    for (const [bx, by] of [
      [ct.originX - 8, ct.originY - 8],
      [ct.originX + ct.size + 8, ct.originY - 8],
      [ct.originX - 8, ct.originY + ct.size + 8],
      [ct.originX + ct.size + 8, ct.originY + ct.size + 8],
    ]) {
      this.drawHexBolt(ctx, bx, by, 5, true, 0);
    }

    // Live 4-team dominance bar below frame
    const counts = [0, 0, 0, 0];
    for (let i = 0; i < ct.grid.length; i++) counts[ct.grid[i]]++;
    const total = ct.grid.length;
    const barY = ct.originY + ct.size + 26;
    let curX = ct.originX;
    for (let t = 0; t < 4; t++) {
      const w = (counts[t] / total) * ct.size;
      ctx.fillStyle = ct.colors[t];
      ctx.fillRect(curX, barY, w, 12);
      curX += w;
    }
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(ct.originX, barY, ct.size, 12);

    if (ct.winner !== null) {
      ctx.fillStyle = 'rgba(7,10,15,0.82)';
      ctx.beginPath();
      ctx.roundRect(world.cx - 125, world.cy - 32, 250, 64, 10);
      ctx.fill();
      ctx.strokeStyle = ct.colors[ct.winner];
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 20px "Space Grotesk", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${ct.labels[ct.winner]} KAZANDI!`, world.cx, world.cy + 7);
    }
    ctx.restore();
  }

  private drawViralOverlay(
    ctx: CanvasRenderingContext2D,
    world: PhysicsWorld,
    W: number,
    H: number
  ): void {
    ctx.save();
    const isTall = H > W * 1.25;
    const topY = isTall ? Math.max(46, world.cy - world.arenaRadius - 126) : 34;

    // Viral hook question headline (Splitworks / BimBall / NexusBoxLab style)
    if (world.config.hookText.trim()) {
      ctx.font = `700 ${isTall ? 23 : 19}px "Space Grotesk", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(0,0,0,0.75)';
      ctx.fillText(world.config.hookText, W * 0.5 + 1.5, topY + 2);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(world.config.hookText, W * 0.5, topY);
    }

    // Crisp tabular live ball counter right below hook
    if (!world.colorTakeover) {
      const countVal = world.breached && world.breachBallCount !== null ? world.breachBallCount : world.balls.length;
      const targetVal = world.config.targetQuestionCount || world.estimatedCapacity;
      const counterY = topY + (isTall ? 40 : 32);

      const pillW = 216;
      const pillH = 38;
      ctx.fillStyle = world.breached
        ? 'rgba(127, 29, 29, 0.88)'
        : world.ringIntegrity < 65
          ? 'rgba(120, 53, 15, 0.84)'
          : 'rgba(10, 14, 21, 0.78)';
      ctx.beginPath();
      ctx.roundRect(W * 0.5 - pillW * 0.5, counterY - pillH * 0.5, pillW, pillH, 8);
      ctx.fill();
      ctx.strokeStyle = world.breached
        ? '#ef4444'
        : world.ringIntegrity < 65
          ? '#f59e0b'
          : 'rgba(148,163,184,0.32)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.font = `700 20px "JetBrains Mono", monospace`;
      ctx.fillStyle = world.breached ? '#fecaca' : '#fbbf24';
      const label =
        world.config.machineId === 'bb-growing-ball'
          ? `DOLULUK %${Math.min(100, Math.round(world.packingRatio * 100))}`
          : `${countVal.toLocaleString('tr-TR')} / ${targetVal.toLocaleString('tr-TR')}`;
      ctx.fillText(label, W * 0.5, counterY + 1);
    }

    // Dramatic Breach Result Stamp
    if (world.breached && world.breachTime !== null && world.breachBallCount !== null) {
      const by = Math.min(H - 95, world.cy + world.arenaRadius + 56);
      const bw = Math.min(W - 32, 340);
      ctx.fillStyle = 'rgba(10, 12, 17, 0.88)';
      ctx.beginPath();
      ctx.roundRect(W * 0.5 - bw * 0.5, by - 26, bw, 52, 8);
      ctx.fill();
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.font = '700 14px "Space Grotesk", sans-serif';
      ctx.fillStyle = '#fca5a5';
      ctx.fillText('PLATFORM PATLADI · AŞIRI SIKIŞMA', W * 0.5, by - 8);
      ctx.font = '600 12px "JetBrains Mono", monospace';
      ctx.fillStyle = '#fde68a';
      const diff = world.config.targetQuestionCount - world.breachBallCount;
      const diffTxt = diff > 0 ? ` (${diff} eksik!)` : diff < 0 ? ` (+${Math.abs(diff)} fazla!)` : ' (TAM İSABET!)';
      ctx.fillText(
        `${world.breachTime.toFixed(2)} sn · ${world.breachBallCount.toLocaleString('tr-TR')} top${diffTxt}`,
        W * 0.5,
        by + 11
      );
    }

    // Subtle creator channel watermark at bottom
    if (world.config.watermarkText.trim()) {
      ctx.font = '600 12px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(226, 232, 240, 0.42)';
      ctx.textAlign = 'center';
      ctx.fillText(world.config.watermarkText, W * 0.5, H - 24);
    }

    ctx.restore();
  }
}
