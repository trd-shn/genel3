import { CrushingPhysicsEngine, SimBall } from './physicsEngine';
import {
  BackdropId,
  BallStyleId,
  IndustrialDecor,
  KinematicCollider,
  RAM_MATERIALS,
  RamMaterialId,
} from '../types/simulation';

export interface RenderOptions {
  mode: 'nexus' | 'splitworks';
  backdrop: BackdropId;
  ballStyle: BallStyleId;
  ramMaterial: RamMaterialId;
  showPinchVectors: boolean;
  // Overlays baked onto canvas (for crisp exported 9:16 videos!)
  titleText?: string;
  showTitle?: boolean;
  showGauge?: boolean;
  // Splitworks viral HUD
  questionText?: string;
  showQuestion?: boolean;
  targetCount?: number;
  channelName?: string;
  customSubline?: string;
  seed?: number;
  // Custom uploaded images
  ballImage?: HTMLImageElement | null;
  backdropImage?: HTMLImageElement | null;
}

class PatternCache {
  private brushed: CanvasPattern | null = null;
  private hazard: CanvasPattern | null = null;
  private carbon: CanvasPattern | null = null;
  private granite: CanvasPattern | null = null;
  private wood: CanvasPattern | null = null;
  private initialized = false;

  public ensure(ctx: CanvasRenderingContext2D): void {
    if (this.initialized) return;
    this.initialized = true;

    // 1. Brushed milled steel micro-grain
    const bc = document.createElement('canvas');
    bc.width = 96;
    bc.height = 96;
    const bx = bc.getContext('2d')!;
    for (let y = 0; y < 96; y++) {
      const a = 0.025 + ((y * 29) % 13) * 0.006;
      bx.fillStyle = y % 2 === 0 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a * 1.15})`;
      bx.fillRect(0, y, 96, 1);
    }
    for (let i = 0; i < 140; i++) {
      bx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
      bx.fillRect((i * 37) % 96, (i * 19) % 96, 14 + (i % 24), 1);
    }
    this.brushed = ctx.createPattern(bc, 'repeat');

    // 2. Authentic weathered 45° black & industrial amber hazard stripes
    const hc = document.createElement('canvas');
    hc.width = 24;
    hc.height = 24;
    const hx = hc.getContext('2d')!;
    hx.fillStyle = '#eab308';
    hx.fillRect(0, 0, 24, 24);
    hx.fillStyle = '#15181f';
    hx.beginPath();
    hx.moveTo(0, 0);
    hx.lineTo(12, 0);
    hx.lineTo(0, 12);
    hx.closePath();
    hx.fill();
    hx.beginPath();
    hx.moveTo(24, 0);
    hx.lineTo(24, 12);
    hx.lineTo(12, 24);
    hx.lineTo(0, 24);
    hx.closePath();
    hx.fill();
    hx.fillStyle = 'rgba(0,0,0,0.14)';
    hx.fillRect(0, 0, 24, 2);
    this.hazard = ctx.createPattern(hc, 'repeat');

    // 3. Carbon fiber diagonal weave
    const cc = document.createElement('canvas');
    cc.width = 12;
    cc.height = 12;
    const cx = cc.getContext('2d')!;
    cx.fillStyle = '#141820';
    cx.fillRect(0, 0, 12, 12);
    cx.fillStyle = '#262d3a';
    cx.fillRect(0, 0, 6, 3);
    cx.fillRect(6, 6, 6, 3);
    cx.fillStyle = '#323a4a';
    cx.fillRect(6, 0, 3, 6);
    cx.fillRect(0, 6, 3, 6);
    this.carbon = ctx.createPattern(cc, 'repeat');

    // 4. Granite mineral speckle
    const gc = document.createElement('canvas');
    gc.width = 64;
    gc.height = 64;
    const gx = gc.getContext('2d')!;
    for (let i = 0; i < 320; i++) {
      const px = (i * 53) % 64;
      const py = (i * 97) % 64;
      gx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.12)' : i % 3 === 1 ? 'rgba(0,0,0,0.18)' : 'rgba(180,175,165,0.1)';
      gx.fillRect(px, py, 2, 2);
    }
    this.granite = ctx.createPattern(gc, 'repeat');

    // 5. Oak wood grain
    const wc = document.createElement('canvas');
    wc.width = 64;
    wc.height = 32;
    const wx = wc.getContext('2d')!;
    for (let y = 0; y < 32; y++) {
      const v = Math.sin(y * 0.45) * 0.5 + 0.5;
      wx.fillStyle = v > 0.5 ? 'rgba(255,220,170,0.08)' : 'rgba(30,15,5,0.14)';
      wx.fillRect(0, y, 64, 1.5);
    }
    this.wood = ctx.createPattern(wc, 'repeat');
  }

  public get(name: 'brushed' | 'hazard' | 'carbon' | 'granite' | 'wood'): CanvasPattern | null {
    return this[name];
  }
}

const patterns = new PatternCache();

function shadeHex(hex: string, amount: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const r = Math.max(0, Math.min(255, ((num >> 16) & 0xff) + amount));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 0xff) + amount));
  const b = Math.max(0, Math.min(255, (num & 0xff) + amount));
  return `rgb(${r},${g},${b})`;
}

function drawRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.min(r, Math.abs(w) * 0.45, Math.abs(h) * 0.45);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawHexBolt(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, glow = 0): void {
  ctx.save();
  ctx.translate(x, y);
  // Washer shadow
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.beginPath();
  ctx.arc(0.6, 0.9, r * 1.18, 0, Math.PI * 2);
  ctx.fill();

  // Hex head
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  if (glow > 0.2) {
    ctx.fillStyle = glow > 0.65 ? '#fb923c' : '#d97706';
    ctx.shadowColor = '#f97316';
    ctx.shadowBlur = 8 * glow;
  } else {
    const g = ctx.createLinearGradient(-r, -r, r, r);
    g.addColorStop(0, '#dbe4f0');
    g.addColorStop(0.5, '#7e8999');
    g.addColorStop(1, '#313742');
    ctx.fillStyle = g;
  }
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(15,18,24,0.75)';
  ctx.lineWidth = 0.7;
  ctx.stroke();

  // Inner hex socket
  ctx.fillStyle = glow > 0.5 ? '#fef08a' : '#1b2028';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function getMat(id: RamMaterialId) {
  return RAM_MATERIALS.find((m) => m.id === id) || RAM_MATERIALS[0];
}

function applyMaterialTexture(ctx: CanvasRenderingContext2D, id: RamMaterialId): void {
  if (id === 'carbon-fiber') {
    const p = patterns.get('carbon');
    if (p) {
      ctx.globalAlpha = 0.75;
      ctx.fillStyle = p;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  } else if (id === 'granite') {
    const p = patterns.get('granite');
    if (p) {
      ctx.fillStyle = p;
      ctx.fill();
    }
  } else if (id === 'wood-oak') {
    const p = patterns.get('wood');
    if (p) {
      ctx.fillStyle = p;
      ctx.fill();
    }
  } else {
    const p = patterns.get('brushed');
    if (p) {
      ctx.fillStyle = p;
      ctx.fill();
    }
  }
}

export function renderCrushingScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  engine: CrushingPhysicsEngine,
  opts: RenderOptions
): void {
  patterns.ensure(ctx);
  const mat = getMat(opts.ramMaterial);

  // 1. STUDIO / FACTORY BACKDROP
  drawBackdrop(ctx, width, height, opts.backdrop);

  // Compute optimal world scale so arena + hydraulic anchors fit gorgeously in 9:16, 1:1, or Wide!
  const topReserve = opts.showQuestion || opts.showTitle ? Math.min(130, height * 0.16) : 34;
  const botReserve = Math.min(82, height * 0.1);
  const availW = width * 0.9;
  const availH = Math.max(200, height - topReserve - botReserve);
  const worldSpan = 590; // 2 * (arenaRadius 248 + wallThickness 21 + hydraulic overhang)
  const scale = Math.min(availW / worldSpan, availH / worldSpan);

  const centerX = width * 0.5 + engine.shakeX * scale;
  const centerY = topReserve + availH * 0.5 + engine.shakeY * scale;

  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.scale(scale, scale);

  // Subtle industrial radial floor spotlight beneath machine
  const floorGlow = ctx.createRadialGradient(0, 10, 40, 0, 0, 340);
  if (engine.ringStress > 0.6 && !engine.isBurst) {
    const s = (engine.ringStress - 0.6) / 0.4;
    floorGlow.addColorStop(0, `rgba(249, 115, 22, ${0.12 + s * 0.14})`);
    floorGlow.addColorStop(0.75, `rgba(239, 68, 68, ${0.06 * s})`);
    floorGlow.addColorStop(1, 'rgba(0,0,0,0)');
  } else {
    floorGlow.addColorStop(0, opts.backdrop === 'studio-light' ? 'rgba(0,0,0,0.06)' : 'rgba(56, 189, 248, 0.05)');
    floorGlow.addColorStop(1, 'rgba(0,0,0,0)');
  }
  ctx.fillStyle = floorGlow;
  ctx.beginPath();
  ctx.arc(0, 0, 345, 0, Math.PI * 2);
  ctx.fill();

  // 2. ARENA CHAMBER INTERIOR WELL (machined dark pit floor)
  if (!engine.isBurst) {
    drawChamberInterior(ctx, engine, opts);
  } else {
    // Faint scorch/mounting shadow left behind where the arena once stood!
    ctx.save();
    ctx.strokeStyle = 'rgba(249, 115, 22, 0.18)';
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 10]);
    traceArenaPath(ctx, engine);
    ctx.stroke();
    ctx.restore();
  }

  // 3. BACK INDUSTRIAL DECOR (mounting frames, tie-rods, springs, hoses, cylinders, main gears)
  for (const d of engine.currentFrame.backDecor) {
    drawDecor(ctx, d, mat, opts.ramMaterial);
  }

  // 4. BALLS (with elastic squash-and-stretch right along their opposing crush axis!)
  drawBalls(ctx, engine.balls, opts.ballStyle, opts.ballImage);

  // 5. MACHINE SOLID COLLIDERS (heavy chamfered steel rams, anvils, beveled blades, hammers)
  for (const c of engine.currentFrame.colliders) {
    if (c.visual.hidden) continue;
    drawCollider(ctx, c, mat, opts.ramMaterial);
  }

  // 6. FRONT INDUSTRIAL DECOR (curved hooks, scissor blades, bearing pivots, live pressure gauges)
  for (const d of engine.currentFrame.frontDecor) {
    drawDecor(ctx, d, mat, opts.ramMaterial);
  }

  // 7. IMPACT CONTACT HEAT FLASHES
  for (const fl of engine.impactFlashes) {
    const a = fl.life / 0.14;
    const g = ctx.createRadialGradient(fl.x, fl.y, 1, fl.x, fl.y, fl.r);
    g.addColorStop(0, `rgba(255, 252, 225, ${a * 0.9})`);
    g.addColorStop(0.5, `rgba(251, 146, 60, ${a * 0.45})`);
    g.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(fl.x, fl.y, fl.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 8. BOLTED STEEL ARENA FLANGE RING — OR FLYING SHATTERED SHARDS!
  if (!engine.isBurst) {
    drawIntactArenaFlange(ctx, engine, opts.ramMaterial);
  } else {
    drawShatteredShards(ctx, engine);
  }

  // 9. OPTIONAL PINCH INSPECTOR (Opposing Normal Vectors proving zero false pops!)
  if (opts.showPinchVectors && !engine.isBurst) {
    drawPinchVectors(ctx, engine.balls);
  }

  // 10. CRUSH SHOCKWAVES & WELDING SPARKS / SHARDS / CONFETTI / BOLTS
  drawShockwaves(ctx, engine);
  drawParticles(ctx, engine);

  // Optional mounted corner industrial stress dial gauge in Nexus mode
  if (opts.showGauge && !engine.isBurst) {
    drawDecor(
      ctx,
      { kind: 'pressure-gauge', x: 244, y: -244, radius: 24, value: engine.ringStress },
      mat,
      opts.ramMaterial
    );
  }

  ctx.restore();

  // 11. SHATTER WHITE-AMBER BLAST FLASH
  if (engine.burstFlash > 0.01) {
    ctx.save();
    ctx.fillStyle = `rgba(255, 240, 200, ${engine.burstFlash * 0.42})`;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // 12. BAKED VIRAL OVERLAYS (clean, crisp typography exported directly in recorded videos!)
  drawCanvasOverlays(ctx, width, height, engine, opts);
}

function drawBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number, backdrop: BackdropId): void {
  if (backdrop === 'studio-light') {
    const g = ctx.createRadialGradient(w * 0.5, h * 0.45, 30, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    g.addColorStop(0, '#f1f5f9');
    g.addColorStop(1, '#cbd5e1');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    return;
  }

  const g = ctx.createRadialGradient(w * 0.5, h * 0.44, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
  if (backdrop === 'blueprint') {
    g.addColorStop(0, '#0f2342');
    g.addColorStop(1, '#071122');
  } else if (backdrop === 'concrete') {
    g.addColorStop(0, '#2a2d33');
    g.addColorStop(1, '#15171b');
  } else if (backdrop === 'obsidian') {
    g.addColorStop(0, '#101218');
    g.addColorStop(1, '#040507');
  } else if (backdrop === 'carbon') {
    g.addColorStop(0, '#191e27');
    g.addColorStop(1, '#0b0e13');
  } else {
    // factory-dark default
    g.addColorStop(0, '#1b2029');
    g.addColorStop(0.55, '#101319');
    g.addColorStop(1, '#07090d');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  if (backdrop === 'carbon') {
    const p = patterns.get('carbon');
    if (p) {
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = p;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  } else if (backdrop === 'blueprint') {
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.lineWidth = 1;
    const step = 28;
    for (let x = 0; x < w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.restore();
  } else if (backdrop === 'factory-dark' || backdrop === 'concrete') {
    ctx.save();
    const p = patterns.get(backdrop === 'concrete' ? 'granite' : 'brushed');
    if (p) {
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = p;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }
}

function traceArenaPath(ctx: CanvasRenderingContext2D, engine: CrushingPhysicsEngine): void {
  const arena = engine.arena;
  ctx.beginPath();
  if (arena.isExactCircle) {
    ctx.arc(0, 0, arena.radius, 0, Math.PI * 2);
  } else {
    const pts = arena.points;
    for (let i = 0; i < pts.length; i++) {
      if (i === 0) ctx.moveTo(pts[i].x, pts[i].y);
      else ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.closePath();
  }
}

function drawChamberInterior(ctx: CanvasRenderingContext2D, engine: CrushingPhysicsEngine, opts: RenderOptions): void {
  ctx.save();
  traceArenaPath(ctx, engine);
  const well = ctx.createRadialGradient(0, -35, 18, 0, 0, engine.arena.radius * 1.15);
  if (opts.backdrop === 'studio-light') {
    well.addColorStop(0, '#ffffff');
    well.addColorStop(0.85, '#e2e8f0');
    well.addColorStop(1, '#cbd5e1');
  } else {
    well.addColorStop(0, '#161b24');
    well.addColorStop(0.76, '#0d1016');
    well.addColorStop(1, '#06080c');
  }
  ctx.fillStyle = well;
  ctx.fill();

  ctx.clip();

  // Custom uploaded backdrop image / brand logo inside chamber
  if (opts.backdropImage && opts.backdropImage.complete && opts.backdropImage.naturalWidth > 0) {
    const img = opts.backdropImage;
    const size = engine.arena.radius * 1.85;
    const aspect = img.naturalWidth / img.naturalHeight;
    const dw = aspect >= 1 ? size : size * aspect;
    const dh = aspect >= 1 ? size / aspect : size;
    ctx.globalAlpha = 0.32;
    ctx.drawImage(img, -dw * 0.5, -dh * 0.5, dw, dh);
    ctx.globalAlpha = 1;
  }

  // Subtle machined concentric turntable score lines on chamber floor
  ctx.strokeStyle = opts.backdrop === 'studio-light' ? 'rgba(15,23,42,0.05)' : 'rgba(255,255,255,0.032)';
  ctx.lineWidth = 1;
  for (let r = 45; r < engine.arena.radius; r += 44) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Crosshair registration mark
  ctx.strokeStyle = opts.backdrop === 'studio-light' ? 'rgba(15,23,42,0.045)' : 'rgba(255,255,255,0.025)';
  ctx.beginPath();
  ctx.moveTo(-engine.arena.radius, 0);
  ctx.lineTo(engine.arena.radius, 0);
  ctx.moveTo(0, -engine.arena.radius);
  ctx.lineTo(0, engine.arena.radius);
  ctx.stroke();

  // Rising inner thermal/pressure warning rim when packed tightly
  if (engine.ringStress > 0.45) {
    const s = (engine.ringStress - 0.45) / 0.55;
    traceArenaPath(ctx, engine);
    ctx.strokeStyle = `rgba(239, 68, 68, ${s * 0.45})`;
    ctx.lineWidth = 14 + s * 16;
    ctx.stroke();
  }

  ctx.restore();
}

function drawIntactArenaFlange(ctx: CanvasRenderingContext2D, engine: CrushingPhysicsEngine, ramMat: RamMaterialId): void {
  const stress = engine.ringStress;
  const groups = engine.arena.shardGroups;
  const isNeon = ramMat === 'neon-cyber';

  // Soft outer ambient shadow ring
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.78)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 6;
  ctx.strokeStyle = '#1e242e';
  ctx.lineWidth = engine.arena.wallThickness;
  traceArenaPath(ctx, engine);
  ctx.stroke();
  ctx.restore();

  // Draw every bolted machined steel flange segment individually (allows local stress glow & hairline seam gaps!)
  for (let i = 0; i < groups.length; i++) {
    const poly = groups[i];
    const localStress = Math.min(1, stress * 0.72 + (engine.segmentStress[i] || 0) * 0.6);

    // Slight radial micro-vibration outward when near shatter!
    let jx = 0, jy = 0;
    if (stress > 0.65) {
      const amp = ((stress - 0.65) / 0.35) * 2.8;
      const mid = poly[0];
      const d = Math.hypot(mid.x, mid.y) || 1;
      const jitter = Math.sin(engine.elapsed * 52 + i * 2.1) * amp;
      jx = (mid.x / d) * jitter;
      jy = (mid.y / d) * jitter;
    }

    ctx.save();
    ctx.translate(jx, jy);
    ctx.beginPath();
    for (let k = 0; k < poly.length; k++) {
      if (k === 0) ctx.moveTo(poly[k].x, poly[k].y);
      else ctx.lineTo(poly[k].x, poly[k].y);
    }
    ctx.closePath();

    // Heavy gunmetal machined steel gradient shifting to hot amber-crimson under extreme MPa!
    const p0 = poly[0];
    const pOut = poly[poly.length - 1];
    const g = ctx.createLinearGradient(p0.x, p0.y, pOut.x, pOut.y);
    if (localStress > 0.62) {
      const h = (localStress - 0.62) / 0.38;
      g.addColorStop(0, `rgb(${Math.round(115 + h * 135)}, ${Math.round(92 - h * 20)}, ${Math.round(80 - h * 45)})`);
      g.addColorStop(0.45, `rgb(${Math.round(86 + h * 110)}, ${Math.round(88 - h * 28)}, ${Math.round(96 - h * 55)})`);
      g.addColorStop(1, '#262b35');
    } else if (isNeon) {
      g.addColorStop(0, '#22d3ee');
      g.addColorStop(0.25, '#1e293b');
      g.addColorStop(1, '#0f172a');
    } else {
      g.addColorStop(0, '#a6b3c4'); // hardened chrome inner wear-liner
      g.addColorStop(0.18, '#5f6978');
      g.addColorStop(0.55, '#464f5c');
      g.addColorStop(0.88, '#2d333d');
      g.addColorStop(1, '#687487'); // outer machined bevel edge
    }
    ctx.fillStyle = g;
    ctx.fill();

    const bp = patterns.get('brushed');
    if (bp) {
      ctx.fillStyle = bp;
      ctx.fill();
    }

    // Crisp recessed joint line between bolted flange segments
    ctx.strokeStyle = 'rgba(8, 10, 14, 0.72)';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Hex bolt centered on flange plate
    const bolt = engine.arena.boltPositions[i];
    if (bolt) {
      drawHexBolt(ctx, bolt.x, bolt.y, 4.1, stress > 0.65 ? (stress - 0.65) / 0.35 : 0);
    }

    ctx.restore();
  }

  // Sharp inner wear ring edge highlight
  ctx.save();
  traceArenaPath(ctx, engine);
  ctx.strokeStyle = stress > 0.72
    ? `rgba(253, 224, 71, ${0.4 + (stress - 0.72) * 1.8})`
    : isNeon
    ? 'rgba(34, 211, 238, 0.85)'
    : 'rgba(226, 232, 240, 0.42)';
  ctx.lineWidth = 2.0;
  ctx.stroke();
  ctx.restore();

  // Dynamic jagged fracture cracks propagating across ring seams as stress climbs!
  if (stress > 0.32) {
    ctx.save();
    for (const cr of engine.cracks) {
      if (stress < cr.threshold) continue;
      const intensity = Math.min(1, (stress - cr.threshold) / 0.28);
      ctx.beginPath();
      for (let k = 0; k < cr.pts.length; k++) {
        if (k === 0) ctx.moveTo(cr.pts[k].x, cr.pts[k].y);
        else ctx.lineTo(cr.pts[k].x, cr.pts[k].y);
      }
      // Dark fissure groove
      ctx.strokeStyle = '#050608';
      ctx.lineWidth = 1.6 + intensity * 2.4;
      ctx.stroke();

      // Molten stress glow inside the fracture right before burst!
      if (stress > 0.6) {
        ctx.strokeStyle = stress > 0.85 ? '#fef08a' : '#f97316';
        ctx.lineWidth = 0.8 + intensity * 1.6;
        ctx.shadowColor = '#f97316';
        ctx.shadowBlur = 10 * intensity;
        ctx.stroke();
        ctx.shadowBlur = 0;
      }
    }
    ctx.restore();
  }
}

function drawShatteredShards(ctx: CanvasRenderingContext2D, engine: CrushingPhysicsEngine): void {
  for (const sh of engine.shards) {
    ctx.save();
    ctx.translate(sh.cx, sh.cy);
    ctx.rotate(sh.angle);

    ctx.beginPath();
    for (let i = 0; i < sh.localVerts.length; i++) {
      const v = sh.localVerts[i];
      if (i === 0) ctx.moveTo(v.x, v.y);
      else ctx.lineTo(v.x, v.y);
    }
    ctx.closePath();

    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#525b68';
    ctx.fill();
    ctx.shadowBlur = 0;

    const bp = patterns.get('brushed');
    if (bp) {
      ctx.fillStyle = bp;
      ctx.fill();
    }

    // Glowing hot fractured edge
    ctx.strokeStyle = sh.hotEdge > 0.1
      ? `rgba(251, 146, 60, ${0.35 + sh.hotEdge * 0.65})`
      : '#94a3b8';
    ctx.lineWidth = 1.6 + sh.hotEdge * 1.6;
    ctx.stroke();

    if (sh.boltOffset) {
      drawHexBolt(ctx, sh.boltOffset.x, sh.boltOffset.y, 3.8, sh.hotEdge);
    }
    ctx.restore();
  }
}

function drawDecor(
  ctx: CanvasRenderingContext2D,
  d: IndustrialDecor,
  mat: (typeof RAM_MATERIALS)[number],
  matId: RamMaterialId
): void {
  switch (d.kind) {
    case 'frame-bracket': {
      ctx.save();
      ctx.translate(d.x, d.y);
      if (d.angle) ctx.rotate(d.angle);
      const x = -d.w * 0.5;
      const y = -d.h * 0.5;
      drawRoundedRect(ctx, x, y, d.w, d.h, 5);
      const g = ctx.createLinearGradient(0, y, 0, y + d.h);
      g.addColorStop(0, '#2a303c');
      g.addColorStop(0.5, '#1d222b');
      g.addColorStop(1, '#12151c');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Recessed weight slot
      if (d.w > 70 && d.h >= 20) {
        drawRoundedRect(ctx, x + 18, y + d.h * 0.3, d.w - 36, d.h * 0.4, 3);
        ctx.fillStyle = 'rgba(0,0,0,0.34)';
        ctx.fill();
      }
      if (d.bolts) {
        drawHexBolt(ctx, x + 10, y + 8, 3.2);
        drawHexBolt(ctx, x + d.w - 10, y + 8, 3.2);
        if (d.h > 24) {
          drawHexBolt(ctx, x + 10, y + d.h - 8, 3.2);
          drawHexBolt(ctx, x + d.w - 10, y + d.h - 8, 3.2);
        }
      }
      if (d.label) {
        ctx.fillStyle = 'rgba(203, 213, 225, 0.38)';
        ctx.font = '700 7.5px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(d.label, 0, 0.5);
      }
      ctx.restore();
      break;
    }

    case 'guide-rod': {
      ctx.save();
      const dx = d.x2 - d.x1;
      const dy = d.y2 - d.y1;
      const len = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      ctx.translate(d.x1, d.y1);
      ctx.rotate(ang);

      // Gleaming hardened cylindrical chrome guide shaft
      const g = ctx.createLinearGradient(0, -d.radius, 0, d.radius);
      g.addColorStop(0, '#333b48');
      g.addColorStop(0.24, '#e2ebf5');
      g.addColorStop(0.45, '#94a3b8');
      g.addColorStop(0.78, '#2b323d');
      g.addColorStop(1, '#586475');
      ctx.fillStyle = g;
      ctx.fillRect(0, -d.radius, len, d.radius * 2);
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(0, -d.radius, len, d.radius * 2);

      // Optional bronze sliding collar bushing
      if (d.collarPos !== undefined) {
        const cx = Math.max(10, Math.min(len - 10, len * d.collarPos));
        const bg = ctx.createLinearGradient(0, -d.radius * 1.45, 0, d.radius * 1.45);
        bg.addColorStop(0, '#78481d');
        bg.addColorStop(0.35, '#f0b86e');
        bg.addColorStop(0.75, '#6e3d14');
        bg.addColorStop(1, '#9c5d24');
        ctx.fillStyle = bg;
        ctx.fillRect(cx - 8, -d.radius * 1.45, 16, d.radius * 2.9);
      }
      ctx.restore();
      break;
    }

    case 'spring-coil': {
      ctx.save();
      const dx = d.x2 - d.x1;
      const dy = d.y2 - d.y1;
      const len = Math.hypot(dx, dy);
      if (len < 6) {
        ctx.restore();
        return;
      }
      const ang = Math.atan2(dy, dx);
      ctx.translate(d.x1, d.y1);
      ctx.rotate(ang);

      ctx.strokeStyle = '#181c24';
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const trace = () => {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        const segs = d.coils * 2;
        for (let i = 1; i < segs; i++) {
          const x = (i / segs) * len;
          const y = (i % 2 === 0 ? 1 : -1) * d.radius;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(len, 0);
      };
      trace();
      ctx.stroke();

      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2.1;
      trace();
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'hose': {
      ctx.save();
      const mx = (d.x1 + d.x2) * 0.5;
      const my = (d.y1 + d.y2) * 0.5 + d.sag;
      ctx.beginPath();
      ctx.moveTo(d.x1, d.y1);
      ctx.quadraticCurveTo(mx, my, d.x2, d.y2);
      ctx.strokeStyle = '#0c0e12';
      ctx.lineWidth = d.thickness + 2;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.strokeStyle = '#2b313c';
      ctx.lineWidth = d.thickness * 0.65;
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 1.1;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Brass crimps at ends
      ctx.fillStyle = '#d99a26';
      ctx.beginPath();
      ctx.arc(d.x1, d.y1, d.thickness * 0.72, 0, Math.PI * 2);
      ctx.arc(d.x2, d.y2, d.thickness * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'hydraulic-cylinder': {
      ctx.save();
      const dx = d.tipX - d.anchorX;
      const dy = d.tipY - d.anchorY;
      const totalLen = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      ctx.translate(d.anchorX, d.anchorY);
      ctx.rotate(ang);

      // 1. Gleaming triple-specular chrome piston rod extending to tip
      const rg = ctx.createLinearGradient(0, -d.rodRadius, 0, d.rodRadius);
      rg.addColorStop(0, '#363f4d');
      rg.addColorStop(0.22, '#f8fbff');
      rg.addColorStop(0.38, '#cbd5e1');
      rg.addColorStop(0.62, '#475569');
      rg.addColorStop(0.84, '#1e293b');
      rg.addColorStop(1, '#94a3b8');
      ctx.fillStyle = rg;
      ctx.fillRect(0, -d.rodRadius, totalLen, d.rodRadius * 2);
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.lineWidth = 0.9;
      ctx.strokeRect(0, -d.rodRadius, totalLen, d.rodRadius * 2);

      // 2. Heavy outer cast-iron hydraulic barrel housing
      const hLen = Math.min(d.housingLen, Math.max(24, totalLen - 4));
      const bg = ctx.createLinearGradient(0, -d.boreRadius, 0, d.boreRadius);
      bg.addColorStop(0, shadeHex(mat.secondary, -10));
      bg.addColorStop(0.25, shadeHex(mat.primary, 18));
      bg.addColorStop(0.55, mat.secondary);
      bg.addColorStop(0.9, '#171b22');
      bg.addColorStop(1, shadeHex(mat.primary, -15));

      drawRoundedRect(ctx, -4, -d.boreRadius, hLen + 4, d.boreRadius * 2, 4);
      ctx.fillStyle = bg;
      ctx.fill();
      applyMaterialTexture(ctx, matId);
      ctx.strokeStyle = 'rgba(0,0,0,0.72)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Cooling / reinforcement collar ribs
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      for (let rx = 18; rx < hLen - 16; rx += 14) {
        ctx.fillRect(rx, -d.boreRadius + 2, 3, d.boreRadius * 2 - 4);
      }

      // Front bolted flange & brass gland seal nut!
      const capG = ctx.createLinearGradient(0, -d.boreRadius - 4, 0, d.boreRadius + 4);
      capG.addColorStop(0, '#2a303b');
      capG.addColorStop(0.3, '#8c99ab');
      capG.addColorStop(0.8, '#232830');
      capG.addColorStop(1, '#4b5563');
      ctx.fillStyle = capG;
      drawRoundedRect(ctx, hLen - 10, -d.boreRadius - 3, 12, d.boreRadius * 2 + 6, 2);
      ctx.fill();
      ctx.stroke();

      // Brass hydraulic wiper seal
      const brass = ctx.createLinearGradient(0, -d.rodRadius - 5, 0, d.rodRadius + 5);
      brass.addColorStop(0, '#6b4210');
      brass.addColorStop(0.3, '#facc15');
      brass.addColorStop(0.75, '#a16207');
      brass.addColorStop(1, '#713f12');
      ctx.fillStyle = brass;
      ctx.fillRect(hLen + 2, -d.rodRadius - 4, 8, d.rodRadius * 2 + 8);

      // Pressure indicator LED bar on side of cylinder
      const p = d.pressure ?? 0.3;
      ctx.fillStyle = '#090b10';
      ctx.fillRect(10, -3.5, Math.max(12, hLen - 28), 7);
      ctx.fillStyle = p > 0.78 ? '#ef4444' : p > 0.45 ? '#f59e0b' : '#22d3ee';
      ctx.fillRect(11, -2.5, Math.max(2, (hLen - 30) * Math.min(1, p)), 5);

      // Flexible side oil hose port
      if (d.hoseSide) {
        const sy = d.hoseSide * d.boreRadius;
        ctx.fillStyle = '#eab308';
        ctx.fillRect(12, sy - (d.hoseSide > 0 ? 1 : 6), 8, 7);
        ctx.fillRect(hLen - 22, sy - (d.hoseSide > 0 ? 1 : 6), 8, 7);
        ctx.beginPath();
        ctx.moveTo(16, sy + d.hoseSide * 5);
        ctx.quadraticCurveTo(hLen * 0.45, sy + d.hoseSide * 26, hLen - 18, sy + d.hoseSide * 5);
        ctx.strokeStyle = '#14171d';
        ctx.lineWidth = 4.5;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.16)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      ctx.restore();
      break;
    }

    case 'gear-wheel': {
      ctx.save();
      ctx.translate(d.cx, d.cy);
      ctx.rotate(d.angle);

      const isBack = d.layer === 'back';
      ctx.globalAlpha = isBack ? 0.56 : 1.0;

      // Drop shadow for heavy 3D industrial depth
      if (!isBack) {
        ctx.shadowColor = 'rgba(0,0,0,0.72)';
        ctx.shadowBlur = 16;
        ctx.shadowOffsetY = 5;
      }

      // Trace authentic machined involute-style gear profile
      ctx.beginPath();
      const step = (Math.PI * 2) / d.teeth;
      for (let i = 0; i < d.teeth; i++) {
        const a = i * step;
        const a0 = a - d.toothHalfRoot;
        const a1 = a - d.toothHalfTip;
        const a2 = a + d.toothHalfTip;
        const a3 = a + d.toothHalfRoot;
        const aNext = (i + 1) * step - d.toothHalfRoot;

        const p0x = Math.cos(a0) * d.rootRadius;
        const p0y = Math.sin(a0) * d.rootRadius;
        if (i === 0) ctx.moveTo(p0x, p0y);
        else ctx.lineTo(p0x, p0y);

        ctx.lineTo(Math.cos(a1) * d.outerRadius, Math.sin(a1) * d.outerRadius);
        ctx.lineTo(Math.cos(a2) * d.outerRadius, Math.sin(a2) * d.outerRadius);
        ctx.lineTo(Math.cos(a3) * d.rootRadius, Math.sin(a3) * d.rootRadius);
        ctx.arc(0, 0, d.rootRadius, a3, aNext, false);
      }
      ctx.closePath();

      const g = ctx.createRadialGradient(-d.outerRadius * 0.25, -d.outerRadius * 0.25, d.hubRadius * 0.4, 0, 0, d.outerRadius * 1.1);
      if (isBack) {
        g.addColorStop(0, '#47505e');
        g.addColorStop(0.65, '#2b313c');
        g.addColorStop(1, '#1c2028');
      } else {
        g.addColorStop(0, shadeHex(mat.primary, 42));
        g.addColorStop(0.55, mat.primary);
        g.addColorStop(0.86, mat.secondary);
        g.addColorStop(1, mat.edge);
      }
      ctx.fillStyle = g;
      ctx.fill();
      ctx.shadowBlur = 0;
      applyMaterialTexture(ctx, matId);

      // Sharp metallic bevel outline on every tooth
      ctx.strokeStyle = isBack ? 'rgba(148,163,184,0.28)' : mat.edge;
      ctx.lineWidth = isBack ? 1.1 : 1.7;
      ctx.stroke();

      // Recessed milled inner face channel
      const webR = d.rootRadius * 0.82;
      if (webR > d.hubRadius + 6) {
        ctx.beginPath();
        ctx.arc(0, 0, webR, 0, Math.PI * 2);
        ctx.fillStyle = isBack ? 'rgba(0,0,0,0.28)' : 'rgba(10,13,18,0.42)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.16)';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Radial circular lighten holes (classic forged heavy gear look!)
        const holeOrbit = (webR + d.hubRadius) * 0.52;
        const holeR = Math.max(4, (webR - d.hubRadius) * 0.28);
        for (let h = 0; h < d.holes; h++) {
          const ha = (h / d.holes) * Math.PI * 2;
          const hx = Math.cos(ha) * holeOrbit;
          const hy = Math.sin(ha) * holeOrbit;
          ctx.beginPath();
          ctx.arc(hx, hy, holeR, 0, Math.PI * 2);
          ctx.fillStyle = '#090c11';
          ctx.fill();
          ctx.strokeStyle = 'rgba(203,213,225,0.32)';
          ctx.lineWidth = 1.3;
          ctx.stroke();
        }
      }

      // Center raised boss ring
      ctx.beginPath();
      ctx.arc(0, 0, d.hubRadius, 0, Math.PI * 2);
      ctx.fillStyle = shadeHex(mat.primary, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.restore();
      break;
    }

    case 'bearing-pivot': {
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.angle);

      // Outer shadow
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.beginPath();
      ctx.arc(1, 2, d.radius + 1.5, 0, Math.PI * 2);
      ctx.fill();

      // Outer bearing housing ring
      const og = ctx.createLinearGradient(-d.radius, -d.radius, d.radius, d.radius);
      og.addColorStop(0, '#c8d3e0');
      og.addColorStop(0.5, '#596475');
      og.addColorStop(1, '#232832');
      ctx.fillStyle = og;
      ctx.beginPath();
      ctx.arc(0, 0, d.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0d1016';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Dark raceway groove
      ctx.beginPath();
      ctx.arc(0, 0, d.radius * 0.72, 0, Math.PI * 2);
      ctx.fillStyle = '#1b2029';
      ctx.fill();

      // Inner bronze/chrome bearing cap
      const ig = ctx.createRadialGradient(-d.radius * 0.2, -d.radius * 0.2, 1, 0, 0, d.radius * 0.56);
      if (d.capStyle === 'grease') {
        ig.addColorStop(0, '#fef08a');
        ig.addColorStop(0.6, '#d97706');
        ig.addColorStop(1, '#78350f');
      } else {
        ig.addColorStop(0, '#f1f5f9');
        ig.addColorStop(0.55, '#7a8696');
        ig.addColorStop(1, '#2d3440');
      }
      ctx.fillStyle = ig;
      ctx.beginPath();
      ctx.arc(0, 0, d.radius * 0.54, 0, Math.PI * 2);
      ctx.fill();

      if (d.capStyle === 'keyed') {
        // Keyway bar shows exact rotational torque live!
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(-d.radius * 0.44, -2.1, d.radius * 0.88, 4.2);
      } else if (d.capStyle === 'hex') {
        drawHexBolt(ctx, 0, 0, d.radius * 0.42);
      }

      if (d.bolts && d.radius >= 15) {
        const br = d.radius * 0.84;
        for (let i = 0; i < d.bolts; i++) {
          const ba = (i / d.bolts) * Math.PI * 2;
          ctx.fillStyle = '#cbd5e1';
          ctx.beginPath();
          ctx.arc(Math.cos(ba) * br, Math.sin(ba) * br, 2.0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
      break;
    }

    case 'connecting-rod': {
      ctx.save();
      const dx = d.x2 - d.x1;
      const dy = d.y2 - d.y1;
      const len = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      ctx.translate(d.x1, d.y1);
      ctx.rotate(ang);

      ctx.beginPath();
      ctx.moveTo(0, -d.width1 * 0.5);
      ctx.lineTo(len, -d.width2 * 0.5);
      ctx.lineTo(len, d.width2 * 0.5);
      ctx.lineTo(0, d.width1 * 0.5);
      ctx.closePath();

      const g = ctx.createLinearGradient(0, -d.width1, 0, d.width1);
      g.addColorStop(0, '#94a3b8');
      g.addColorStop(0.5, '#475569');
      g.addColorStop(1, '#1e293b');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Forged I-beam recessed web flute
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.fillRect(14, -2.5, Math.max(8, len - 28), 5);
      ctx.restore();
      break;
    }

    case 'cam-lobe': {
      ctx.save();
      ctx.translate(d.cx, d.cy);
      ctx.rotate(d.angle);
      ctx.beginPath();
      const steps = 48;
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const lobe = Math.pow(Math.max(0, Math.cos(a * d.lobes)), 3.2);
        const rad = d.baseRadius + d.lift * lobe;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      const g = ctx.createRadialGradient(-6, -6, 2, 0, 0, d.baseRadius + d.lift);
      g.addColorStop(0, '#cbd5e1');
      g.addColorStop(0.6, '#525b68');
      g.addColorStop(1, '#1f242d');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'pressure-gauge': {
      ctx.save();
      ctx.translate(d.x, d.y);
      const r = d.radius;

      // Chrome bezel
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.beginPath();
      ctx.arc(0, 1.5, r + 2, 0, Math.PI * 2);
      ctx.fill();

      const bz = ctx.createLinearGradient(-r, -r, r, r);
      bz.addColorStop(0, '#e2e8f0');
      bz.addColorStop(0.5, '#64748b');
      bz.addColorStop(1, '#1e293b');
      ctx.fillStyle = bz;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // Dark instrument dial face
      ctx.fillStyle = '#0d1117';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
      ctx.fill();

      // Colored safe / warning / danger arc (135° to 405°)
      const startA = Math.PI * 0.75;
      const sweep = Math.PI * 1.5;
      const arcR = r * 0.65;
      ctx.lineWidth = Math.max(2, r * 0.14);

      ctx.strokeStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(0, 0, arcR, startA, startA + sweep * 0.5);
      ctx.stroke();

      ctx.strokeStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(0, 0, arcR, startA + sweep * 0.5, startA + sweep * 0.78);
      ctx.stroke();

      ctx.strokeStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, 0, arcR, startA + sweep * 0.78, startA + sweep);
      ctx.stroke();

      // Live swinging needle
      const val = Math.max(0, Math.min(1, d.value));
      const na = startA + sweep * val;
      ctx.strokeStyle = val > 0.75 ? '#ef4444' : '#f8fafc';
      ctx.lineWidth = Math.max(1.5, r * 0.09);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-Math.cos(na) * r * 0.16, -Math.sin(na) * r * 0.16);
      ctx.lineTo(Math.cos(na) * r * 0.66, Math.sin(na) * r * 0.66);
      ctx.stroke();

      // Center brass pin
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.14, 0, Math.PI * 2);
      ctx.fill();

      // Subtle glass specular crescent
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.beginPath();
      ctx.arc(-r * 0.18, -r * 0.22, r * 0.45, Math.PI * 1.05, Math.PI * 1.9);
      ctx.fill();

      ctx.restore();
      break;
    }

    case 'scissor-blade': {
      ctx.save();
      ctx.translate(d.pivotX, d.pivotY);
      ctx.rotate(d.angle);
      const s = d.side; // -1 = top blade (bulk above y=0), +1 = bottom blade (bulk below y=0)

      ctx.shadowColor = 'rgba(0,0,0,0.68)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 4;

      // Rear forged finger-bow handle
      const hLen = d.handleLen;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-hLen * 0.58, s * 10);
      ctx.lineWidth = 14;
      ctx.strokeStyle = s === -1 ? '#b45309' : '#92400e';
      ctx.lineCap = 'round';
      ctx.stroke();

      // Oval grip ring
      ctx.beginPath();
      ctx.ellipse(-hLen * 0.85, s * 22, 26, 17, s * 0.15, 0, Math.PI * 2);
      ctx.lineWidth = 9.5;
      ctx.strokeStyle = matId === 'hazard-yellow' ? '#eab308' : matId === 'crimson-anodized' ? '#dc2626' : '#334155';
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.stroke();

      // Tapered razor steel cutting blade
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(d.length, s * 1);
      ctx.quadraticCurveTo(d.length * 0.78, s * d.width * 0.96, d.length * 0.48, s * d.width * 0.96);
      ctx.lineTo(-14, s * d.width);
      ctx.closePath();

      const bg = ctx.createLinearGradient(0, 0, 0, s * d.width);
      bg.addColorStop(0, '#f8fafc'); // razor ground inner cutting bevel!
      bg.addColorStop(0.24, '#cbd5e1');
      bg.addColorStop(0.28, shadeHex(mat.primary, 18));
      bg.addColorStop(0.75, mat.secondary);
      bg.addColorStop(1, '#1e242d');
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.shadowBlur = 0;
      applyMaterialTexture(ctx, matId);

      // Razor bevel ridge highlight
      ctx.beginPath();
      ctx.moveTo(-10, s * 7.5);
      ctx.lineTo(d.length * 0.94, s * 2.5);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Outer spine border
      ctx.strokeStyle = 'rgba(15,23,42,0.75)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Engraved mark
      ctx.fillStyle = 'rgba(255,255,255,0.34)';
      ctx.font = '700 8px "JetBrains Mono", monospace';
      ctx.fillText('FORGED CR-V', d.length * 0.2, s * (d.width * 0.58) + 2.5);

      ctx.restore();
      break;
    }

    case 'hook-body': {
      ctx.save();
      ctx.translate(d.cx, d.cy);
      ctx.rotate(d.angle);
      const pts = d.points;
      if (pts.length < 2) {
        ctx.restore();
        return;
      }

      const traceHook = () => {
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i].x, pts[i].y);
        }
      };

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Drop shadow
      ctx.shadowColor = 'rgba(0,0,0,0.68)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 4;

      // Dark outer forged edge
      traceHook();
      ctx.strokeStyle = '#0f131a';
      ctx.lineWidth = d.thickness * 2 + 2.6;
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Highlight bevel shell
      traceHook();
      ctx.strokeStyle = mat.edge;
      ctx.lineWidth = d.thickness * 2;
      ctx.stroke();

      // Main heavy steel core
      traceHook();
      ctx.strokeStyle = mat.primary;
      ctx.lineWidth = d.thickness * 1.65;
      ctx.stroke();

      // Recessed milled central channel groove
      traceHook();
      ctx.strokeStyle = shadeHex(mat.secondary, -14);
      ctx.lineWidth = d.thickness * 0.72;
      ctx.stroke();

      // Hazard accent center strip if material supports stripes
      if (mat.stripe) {
        const hp = patterns.get('hazard');
        if (hp) {
          traceHook();
          ctx.strokeStyle = hp;
          ctx.lineWidth = d.thickness * 0.36;
          ctx.stroke();
        }
      }

      // Rivets at every knuckle bend!
      for (let i = 1; i < pts.length - 1; i++) {
        drawHexBolt(ctx, pts[i].x, pts[i].y, Math.max(3, d.thickness * 0.28));
      }

      ctx.restore();
      break;
    }
  }
}

function drawCollider(
  ctx: CanvasRenderingContext2D,
  c: KinematicCollider,
  mat: (typeof RAM_MATERIALS)[number],
  matId: RamMaterialId
): void {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.62)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;

  const isAnvil = c.visual.style === 'anvil' || c.visual.style === 'guard' || c.visual.style === 'cylinder-wall';
  const isBlade = c.visual.style === 'blade';

  if (c.kind === 'box') {
    const hx = c.hx!;
    const hy = c.hy!;
    ctx.translate(c.x, c.y);
    ctx.rotate(c.angle);

    drawRoundedRect(ctx, -hx, -hy, hx * 2, hy * 2, c.visual.bevel ?? 4);

    const g = ctx.createLinearGradient(-hx * 0.3, -hy, hx * 0.3, hy);
    if (isAnvil) {
      g.addColorStop(0, '#5d6675');
      g.addColorStop(0.18, '#3f4652');
      g.addColorStop(0.75, '#252a33');
      g.addColorStop(1, '#161a21');
    } else if (isBlade) {
      g.addColorStop(0, '#475569');
      g.addColorStop(0.65, '#cbd5e1');
      g.addColorStop(1, '#ffffff');
    } else {
      g.addColorStop(0, shadeHex(mat.primary, 36));
      g.addColorStop(0.22, mat.primary);
      g.addColorStop(0.78, mat.secondary);
      g.addColorStop(1, shadeHex(mat.secondary, -22));
    }
    ctx.fillStyle = g;
    ctx.fill();
    ctx.shadowBlur = 0;
    applyMaterialTexture(ctx, isAnvil ? 'cast-iron' : matId);

    // Clip inner details cleanly to chamfered box
    ctx.save();
    ctx.clip();

    // Recessed milled plate pocket for authentic industrial casting feel
    if (c.visual.recessSlot && hx > 22 && hy > 16) {
      drawRoundedRect(ctx, -hx + 10, -hy + 9, hx * 2 - 20, hy * 2 - 18, 3);
      ctx.fillStyle = 'rgba(0,0,0,0.24)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Authentic 45° safety hazard chevron stripe band on crushing jaw edge!
    if (c.visual.hazardStripe && (mat.stripe || matId === 'industrial-steel' || matId === 'hazard-yellow' || matId === 'crimson-anodized')) {
      const hp = patterns.get('hazard');
      if (hp) {
        const band = Math.min(11, Math.min(hx, hy) * 0.55);
        ctx.fillStyle = hp;
        const edge = c.visual.hazardEdge || 'bottom';
        if (edge === 'bottom') ctx.fillRect(-hx, hy - band - 3, hx * 2, band);
        else if (edge === 'top') ctx.fillRect(-hx, -hy + 3, hx * 2, band);
        else if (edge === 'right') ctx.fillRect(hx - band - 3, -hy, band, hy * 2);
        else if (edge === 'left') ctx.fillRect(-hx + 3, -hy, band, hy * 2);
        else if (edge === 'both') {
          ctx.fillRect(-hx + 2, -hy, band * 0.85, hy * 2);
          ctx.fillRect(hx - band * 0.85 - 2, -hy, band * 0.85, hy * 2);
        }
      }
    }

    // Hardened bright machined impact wear face
    if (c.visual.hazardEdge === 'bottom' || isAnvil) {
      ctx.fillStyle = 'rgba(226, 232, 240, 0.36)';
      ctx.fillRect(-hx, isAnvil ? -hy : hy - 3, hx * 2, 3);
    }
    ctx.restore();

    // Crisp outer chamfer border
    drawRoundedRect(ctx, -hx, -hy, hx * 2, hy * 2, c.visual.bevel ?? 4);
    ctx.strokeStyle = isAnvil ? '#7f8b9c' : mat.edge;
    ctx.lineWidth = matId === 'neon-cyber' ? 2.0 : 1.4;
    ctx.stroke();

    // Inner dark shadow hairline for machined depth
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // Corner forged hex bolts
    if (c.visual.bolts && hx >= 16 && hy >= 11) {
      const bx = hx - 8;
      const by = hy - 7;
      const br = Math.min(3.8, Math.min(hx, hy) * 0.24);
      drawHexBolt(ctx, -bx, -by, br);
      drawHexBolt(ctx, bx, -by, br);
      if (hy >= 18) {
        drawHexBolt(ctx, -bx, by, br);
        drawHexBolt(ctx, bx, by, br);
      }
      if (hx >= 85) {
        drawHexBolt(ctx, 0, -by, br);
        if (hy >= 18) drawHexBolt(ctx, 0, by, br);
      }
    }

    // Industrial stencil stamp text
    if (c.visual.label && hx > 28 && hy > 12) {
      ctx.fillStyle = 'rgba(241, 245, 249, 0.45)';
      ctx.font = `700 ${hx > 80 ? 9 : 7.5}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const ly = c.visual.hazardEdge === 'bottom' ? -4 : c.visual.hazardEdge === 'top' ? 4 : 0;
      ctx.fillText(c.visual.label, 0, ly);
    }
  } else if (c.kind === 'polygon' && c.verts) {
    ctx.translate(c.x, c.y);
    ctx.rotate(c.angle);

    let minY = Infinity, maxY = -Infinity, minX = Infinity, maxX = -Infinity;
    ctx.beginPath();
    for (let i = 0; i < c.verts.length; i++) {
      const v = c.verts[i];
      if (i === 0) ctx.moveTo(v.x, v.y);
      else ctx.lineTo(v.x, v.y);
      if (v.y < minY) minY = v.y;
      if (v.y > maxY) maxY = v.y;
      if (v.x < minX) minX = v.x;
      if (v.x > maxX) maxX = v.x;
    }
    ctx.closePath();

    const g = ctx.createLinearGradient(0, minY, 0, maxY);
    if (isBlade) {
      g.addColorStop(0, shadeHex(mat.secondary, -5));
      g.addColorStop(0.55, shadeHex(mat.primary, 18));
      g.addColorStop(0.84, '#cbd5e1');
      g.addColorStop(1, '#f8fafc'); // gleaming angled razor shear edge!
    } else {
      g.addColorStop(0, shadeHex(mat.primary, 28));
      g.addColorStop(1, mat.secondary);
    }
    ctx.fillStyle = g;
    ctx.fill();
    ctx.shadowBlur = 0;
    applyMaterialTexture(ctx, matId);

    if (c.visual.hazardStripe) {
      ctx.save();
      ctx.clip();
      const hp = patterns.get('hazard');
      if (hp) {
        ctx.fillStyle = hp;
        ctx.fillRect(minX, minY + 2, maxX - minX, 11);
      }
      ctx.restore();
    }

    // Ground bevel line on guillotine bottom edge
    if (isBlade && c.verts.length === 4) {
      ctx.beginPath();
      ctx.moveTo(c.verts[3].x, c.verts[3].y - 10);
      ctx.lineTo(c.verts[2].x, c.verts[2].y - 10);
      ctx.strokeStyle = 'rgba(255,255,255,0.52)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    ctx.strokeStyle = mat.edge;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    if (c.visual.bolts) {
      drawHexBolt(ctx, minX + 18, minY + 22, 4);
      drawHexBolt(ctx, maxX - 18, minY + 22, 4);
      drawHexBolt(ctx, (minX + maxX) * 0.5 - 52, minY + 22, 4);
      drawHexBolt(ctx, (minX + maxX) * 0.5 + 52, minY + 22, 4);
    }
  } else if (c.kind === 'capsule') {
    const r = c.r || 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(c.ax!, c.ay!);
    ctx.lineTo(c.bx!, c.by!);
    ctx.strokeStyle = '#0d1016';
    ctx.lineWidth = r * 2 + 2;
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.strokeStyle = isAnvil ? '#6e7888' : mat.edge;
    ctx.lineWidth = r * 2;
    ctx.stroke();

    ctx.strokeStyle = isAnvil ? '#39404b' : mat.primary;
    ctx.lineWidth = r * 1.5;
    ctx.stroke();
  } else if (c.kind === 'circle') {
    const r = c.r || 12;
    const g = ctx.createRadialGradient(c.x - r * 0.3, c.y - r * 0.3, r * 0.1, c.x, c.y, r);
    g.addColorStop(0, '#e2e8f0');
    g.addColorStop(0.5, isAnvil ? '#4b5563' : mat.primary);
    g.addColorStop(1, '#181d25');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = mat.edge;
    ctx.lineWidth = 1.3;
    ctx.stroke();
  }

  ctx.restore();
}

function drawBalls(
  ctx: CanvasRenderingContext2D,
  balls: SimBall[],
  style: BallStyleId,
  customImg?: HTMLImageElement | null
): void {
  const n = balls.length;
  const highDensity = n > 650; // lightweight crisp specular path for 1,500+ balls at locked 60 FPS!
  const hasImg = style === 'custom' && customImg && customImg.complete && customImg.naturalWidth > 0;

  for (let i = 0; i < n; i++) {
    const b = balls[i];
    const popScale = b.spawnPop < 1 ? 0.45 + 0.55 * (1 + Math.sin((b.spawnPop - 0.5) * Math.PI) * 0.55) : 1;
    const r = b.r * popScale;
    const comp = Math.min(1, b.compression);
    const isSquashed = comp > 0.025;

    ctx.save();
    ctx.translate(b.x, b.y);

    // REAL-TIME ELASTIC SQUASH DEFORMATION perpendicular to the opposing crush axis!
    if (isSquashed) {
      const axisAngle = Math.atan2(b.crushNy, b.crushNx);
      ctx.rotate(axisAngle);
      const sx = Math.max(0.52, 1 - comp * 0.46); // physically flattens between the steel jaws!
      const sy = 1 + comp * 0.38; // bulges tangentially to conserve volume!
      ctx.scale(sx, sy);
      ctx.rotate(-axisAngle);
    }

    if (hasImg && customImg) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.rotate(b.angle);
      ctx.drawImage(customImg, -r, -r, r * 2, r * 2);
      ctx.restore();
      // Glossy 3D dome overlay on photo ball
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.34)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.28, -r * 0.32, r * 0.28, r * 0.16, -0.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (style === 'pixel') {
      ctx.fillStyle = b.color;
      ctx.fillRect(-r * 0.9, -r * 0.9, r * 1.8, r * 1.8);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(-r * 0.72, -r * 0.72, r * 0.65, r * 0.4);
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = 1;
      ctx.strokeRect(-r * 0.9, -r * 0.9, r * 1.8, r * 1.8);
    } else if (highDensity) {
      // Ultra-fast high-craft sphere for 650–2,200 simultaneous balls!
      ctx.fillStyle = style === 'chrome' ? '#cbd5e1' : style === 'brass' ? '#eab308' : style === 'carbon' ? '#272e3a' : b.color;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // Subtle dark rim for crisp separation inside tight packs
      ctx.strokeStyle = style === 'neon' ? '#ffffff' : 'rgba(0,0,0,0.42)';
      ctx.lineWidth = 0.85;
      ctx.stroke();

      // Crisp specular catchlight dot
      ctx.fillStyle = style === 'glass' ? 'rgba(255,255,255,0.75)' : 'rgba(255,255,255,0.52)';
      ctx.beginPath();
      ctx.arc(-r * 0.3, -r * 0.32, Math.max(1.2, r * 0.26), 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);

      if (style === 'chrome') {
        const g = ctx.createRadialGradient(-r * 0.32, -r * 0.36, r * 0.06, 0, 0, r);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.28, '#e2e8f0');
        g.addColorStop(0.55, '#475569');
        g.addColorStop(0.82, '#1e293b');
        g.addColorStop(1, '#94a3b8');
        ctx.fillStyle = g;
        ctx.fill();
      } else if (style === 'brass') {
        const g = ctx.createRadialGradient(-r * 0.3, -r * 0.34, r * 0.08, 0, 0, r);
        g.addColorStop(0, '#fef9c3');
        g.addColorStop(0.35, '#facc15');
        g.addColorStop(0.75, '#a16207');
        g.addColorStop(1, '#451a03');
        ctx.fillStyle = g;
        ctx.fill();
      } else if (style === 'carbon') {
        const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
        g.addColorStop(0, '#64748b');
        g.addColorStop(0.45, '#1e242e');
        g.addColorStop(1, '#090b0f');
        ctx.fillStyle = g;
        ctx.fill();
      } else if (style === 'glass') {
        const g = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r);
        g.addColorStop(0, 'rgba(255,255,255,0.22)');
        g.addColorStop(0.7, 'rgba(255,255,255,0.06)');
        g.addColorStop(1, b.color);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.62)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      } else if (style === 'neon' || style === 'plasma') {
        const g = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.42, b.color);
        g.addColorStop(1, style === 'plasma' ? '#0f172a' : shadeHex(b.color, -60));
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      } else if (style === 'marble') {
        const g = ctx.createRadialGradient(-r * 0.3, -r * 0.32, r * 0.1, 0, 0, r);
        g.addColorStop(0, shadeHex(b.color, 55));
        g.addColorStop(0.65, b.color);
        g.addColorStop(1, shadeHex(b.color, -75));
        ctx.fillStyle = g;
        ctx.fill();
        // Rotating inner swirl vein
        ctx.save();
        ctx.rotate(b.angle);
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = Math.max(1.2, r * 0.22);
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.5, 0.2, 2.5);
        ctx.stroke();
        ctx.restore();
      } else {
        // glossy / candy / ceramic
        const g = ctx.createRadialGradient(-r * 0.32, -r * 0.35, r * 0.08, 0, 0, r);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(style === 'candy' ? 0.18 : 0.26, shadeHex(b.color, 45));
        g.addColorStop(0.66, b.color);
        g.addColorStop(1, shadeHex(b.color, style === 'ceramic' ? -40 : -72));
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.38)';
        ctx.lineWidth = 0.85;
        ctx.stroke();
      }

      // Studio specular window catchlight
      ctx.fillStyle = 'rgba(255,255,255,0.62)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.28, -r * 0.34, r * 0.28, r * 0.17, -0.62, 0, Math.PI * 2);
      ctx.fill();
    }

    // White-hot compression stress glow right before a ball splits!
    if (comp > 0.35) {
      const hot = (comp - 0.35) / 0.65;
      ctx.fillStyle = `rgba(255, 250, 210, ${hot * 0.58})`;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(254, 240, 138, ${0.5 + hot * 0.5})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    ctx.restore();
  }
}

function drawPinchVectors(ctx: CanvasRenderingContext2D, balls: SimBall[]): void {
  ctx.save();
  for (const b of balls) {
    if (!b.hasOpposingPair || b.compression < 0.04) continue;
    const len = b.r + 16;
    const drawArrow = (nx: number, ny: number, color: string) => {
      // Draw inward arrow pointing INTO the ball along opposing normal!
      const sx = b.x - nx * len;
      const sy = b.y - ny * len;
      const ex = b.x - nx * (b.r * 0.5);
      const ey = b.y - ny * (b.r * 0.5);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      const a = Math.atan2(ey - sy, ex - sx);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(ex - Math.cos(a - 0.55) * 6, ey - Math.sin(a - 0.55) * 6);
      ctx.lineTo(ex - Math.cos(a + 0.55) * 6, ey - Math.sin(a + 0.55) * 6);
      ctx.closePath();
      ctx.fill();
    };

    drawArrow(b.oppAx, b.oppAy, '#ef4444');
    drawArrow(b.oppBx, b.oppBy, '#22d3ee');

    ctx.fillStyle = '#fef08a';
    ctx.font = '700 8.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.round(Math.min(1, b.compression) * 100)}%`, b.x, b.y - b.r - 6);
  }
  ctx.restore();
}

function drawShockwaves(ctx: CanvasRenderingContext2D, engine: CrushingPhysicsEngine): void {
  ctx.save();
  for (const sw of engine.shockwaves) {
    const alpha = Math.max(0, sw.life / sw.maxLife);
    ctx.globalAlpha = alpha * 0.85;
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = sw.lineWidth * alpha;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawParticles(ctx: CanvasRenderingContext2D, engine: CrushingPhysicsEngine): void {
  ctx.save();
  for (const p of engine.particles) {
    const a = Math.max(0, Math.min(1, p.life / p.maxLife));
    ctx.globalAlpha = a;
    if (p.kind === 'spark') {
      const tailX = p.x - p.vx * 0.026;
      const tailY = p.y - p.vy * 0.026;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.size;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    } else if (p.kind === 'confetti') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size * 0.6, -p.size * 0.32, p.size * 1.2, p.size * 0.64);
      ctx.restore();
    } else if (p.kind === 'shard') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(0, -p.size);
      ctx.lineTo(p.size * 0.85, p.size * 0.7);
      ctx.lineTo(-p.size * 0.7, p.size * 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (p.kind === 'bubble') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.arc(p.x - p.size * 0.3, p.y - p.size * 0.3, p.size * 0.25, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'steam') {
      ctx.globalAlpha = a * 0.28;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'bolt') {
      ctx.globalAlpha = Math.min(1, a * 1.4);
      drawHexBolt(ctx, p.x, p.y, p.size, a * 0.6);
    } else if (p.kind === 'arc' && p.x2 !== undefined && p.y2 !== undefined) {
      const mx = (p.x + p.x2) * 0.5 + (Math.random() - 0.5) * 12;
      const my = (p.y + p.y2) * 0.5 + (Math.random() - 0.5) * 12;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(mx, my);
      ctx.lineTo(p.x2, p.y2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawCanvasOverlays(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  engine: CrushingPhysicsEngine,
  opts: RenderOptions
): void {
  const isLight = opts.backdrop === 'studio-light';
  const mainInk = isLight ? '#0f172a' : '#f8fafc';
  const subInk = isLight ? 'rgba(15,23,42,0.58)' : 'rgba(226,232,240,0.56)';

  ctx.save();
  ctx.textAlign = 'center';

  if (opts.mode === 'splitworks' && opts.showQuestion) {
    const target = opts.targetCount || 500;
    const rawQ = opts.questionText || '{target} topa ulaşabilecek mi?';
    const qText = rawQ.replace('{target}', target.toLocaleString('tr-TR'));
    const fSize = Math.max(15, Math.min(26, w * 0.048));

    ctx.font = `700 ${fSize}px "Chakra Petch", sans-serif`;
    ctx.fillStyle = mainInk;
    ctx.shadowColor = isLight ? 'rgba(255,255,255,0.6)' : 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = 10;
    ctx.fillText(qText, w * 0.5, Math.max(36, h * 0.068), w * 0.9);
    ctx.shadowBlur = 0;

    // Live viral counter right under question
    const displayedCount = engine.isBurst && engine.burstBallCount !== null ? engine.burstBallCount : engine.balls.length;
    const countSize = Math.max(20, Math.min(34, w * 0.065));
    ctx.font = `700 ${countSize}px "JetBrains Mono", monospace`;
    ctx.fillStyle = engine.isBurst ? '#f97316' : engine.ringStress > 0.72 ? '#facc15' : '#fbbf24';
    ctx.fillText(
      `${displayedCount.toLocaleString('tr-TR')} / ${target.toLocaleString('tr-TR')}`,
      w * 0.5,
      Math.max(68, h * 0.068 + fSize * 1.42)
    );

    if (engine.isBurst && engine.burstBallCount !== null) {
      const diff = target - engine.burstBallCount;
      const note =
        diff > 0
          ? `HALKA PATLADI · HEDEFE ${diff.toLocaleString('tr-TR')} TOP KALA!`
          : `HALKA PATLADI · HEDEF AŞILDI (+${Math.abs(diff).toLocaleString('tr-TR')})!`;
      ctx.font = `700 ${Math.max(10, fSize * 0.52)}px "JetBrains Mono", monospace`;
      ctx.fillStyle = '#fca5a5';
      ctx.fillText(note, w * 0.5, Math.max(88, h * 0.068 + fSize * 2.15));
    }
  } else if (opts.mode === 'nexus' && opts.showTitle && opts.titleText) {
    const fSize = Math.max(15, Math.min(25, w * 0.046));
    ctx.font = `700 ${fSize}px "Chakra Petch", sans-serif`;
    ctx.fillStyle = mainInk;
    ctx.shadowColor = isLight ? 'rgba(255,255,255,0.6)' : 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = 10;
    ctx.fillText(opts.titleText, w * 0.5, Math.max(38, h * 0.068), w * 0.9);
    ctx.shadowBlur = 0;

    const displayedCount = engine.isBurst && engine.burstBallCount !== null ? engine.burstBallCount : engine.balls.length;
    ctx.font = `600 ${Math.max(12, fSize * 0.62)}px "JetBrains Mono", monospace`;
    ctx.fillStyle = engine.isBurst ? '#fb923c' : '#22d3ee';
    ctx.fillText(
      `${displayedCount.toLocaleString('tr-TR')} TOP  ·  ${Math.round(engine.fillRatio * 100)}% DOLULUK`,
      w * 0.5,
      Math.max(60, h * 0.068 + fSize * 1.05)
    );
  }

  // Bottom subtle machine stencil / channel watermark
  if (opts.mode === 'splitworks' && opts.channelName) {
    ctx.font = `600 11px "JetBrains Mono", monospace`;
    ctx.fillStyle = subInk;
    ctx.fillText(opts.channelName, w * 0.5, h - 22);
    if (opts.customSubline) {
      ctx.font = `500 9.5px "JetBrains Mono", monospace`;
      ctx.fillStyle = isLight ? 'rgba(15,23,42,0.38)' : 'rgba(148,163,184,0.42)';
      ctx.fillText(opts.customSubline, w * 0.5, h - 9);
    }
  } else {
    ctx.font = `500 9.5px "JetBrains Mono", monospace`;
    ctx.fillStyle = subInk;
    ctx.fillText(engine.currentFrame.machineName, w * 0.5, h - 14);
  }

  ctx.restore();
}
