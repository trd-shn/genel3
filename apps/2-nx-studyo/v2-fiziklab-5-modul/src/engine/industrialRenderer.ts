import type {
  Ball,
  HydraulicCylinder,
  MachineCapsule,
  MachineDecorativePlate,
  MachinePivotPin,
  Particle,
  SimConfig,
  SpurGear,
  WallShard,
} from '../types/sim';
import { BASE_ARENA_RADIUS } from './arenaShapes';
import type { PhysicsSimulation } from './physicsEngine';
import { getTextureBank, type TextureBank } from './textures';

export interface RenderAssets {
  ballImage: HTMLImageElement | null;
  backdropImage: HTMLImageElement | null;
}

function drawHexBolt(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, angle = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Washer recessed shadow
  ctx.fillStyle = 'rgba(0,0,0,0.52)';
  ctx.beginPath();
  ctx.arc(0.6, 0.9, r * 1.24, 0, Math.PI * 2);
  ctx.fill();

  // Outer hex head
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  const g = ctx.createLinearGradient(-r, -r, r, r);
  g.addColorStop(0, '#cbd5e1');
  g.addColorStop(0.5, '#64748b');
  g.addColorStop(1, '#1e293b');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 0.7;
  ctx.stroke();

  // Inner hex socket hole
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.44, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSpurGear(ctx: CanvasRenderingContext2D, gear: SpurGear, textures: TextureBank) {
  const { x, y, radius, teeth, angle, colorVariant = 'steel', hasHubCap } = gear;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  const outerR = radius * 1.12;
  const rootR = radius * 0.9;
  const step = (Math.PI * 2) / teeth;

  // Drop shadow
  ctx.save();
  ctx.translate(3, 5);
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.beginPath();
  ctx.arc(0, 0, outerR * 0.98, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Involute-style trapezoidal gear teeth
  ctx.beginPath();
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.16;
    const a2 = a0 + step * 0.34;
    const a3 = a0 + step * 0.56;
    const a4 = a0 + step * 0.74;
    if (i === 0) ctx.moveTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
    else ctx.lineTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
    ctx.lineTo(Math.cos(a1) * rootR, Math.sin(a1) * rootR);
    ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    ctx.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
    ctx.lineTo(Math.cos(a4) * rootR, Math.sin(a4) * rootR);
  }
  ctx.closePath();

  const grad = ctx.createLinearGradient(-outerR, -outerR, outerR, outerR);
  if (colorVariant === 'brass') {
    grad.addColorStop(0, '#f6d365');
    grad.addColorStop(0.45, '#b7822a');
    grad.addColorStop(1, '#5c3c0c');
  } else if (colorVariant === 'dark') {
    grad.addColorStop(0, '#475569');
    grad.addColorStop(0.5, '#1e293b');
    grad.addColorStop(1, '#090d16');
  } else {
    grad.addColorStop(0, '#cbd5e1');
    grad.addColorStop(0.48, '#64748b');
    grad.addColorStop(1, '#1e293b');
  }
  ctx.fillStyle = grad;
  ctx.fill();

  if (textures.brushedSteel && colorVariant !== 'brass') {
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = textures.brushedSteel;
    ctx.fill();
    ctx.restore();
  }

  ctx.strokeStyle = colorVariant === 'brass' ? 'rgba(255,245,200,0.45)' : 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Recessed machined inner web
  ctx.fillStyle = colorVariant === 'brass' ? 'rgba(65,40,8,0.45)' : 'rgba(8,12,20,0.46)';
  ctx.beginPath();
  ctx.arc(0, 0, rootR * 0.78, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Weight-relief punched circular holes
  const holeCount = radius > 34 ? 6 : 4;
  const holeDist = rootR * 0.52;
  const holeR = rootR * 0.16;
  if (holeR > 2.5) {
    for (let h = 0; h < holeCount; h++) {
      const ha = (h / holeCount) * Math.PI * 2;
      const hx = Math.cos(ha) * holeDist;
      const hy = Math.sin(ha) * holeDist;
      ctx.fillStyle = '#090c12';
      ctx.beginPath();
      ctx.arc(hx, hy, holeR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  }

  // Center bearing collar
  ctx.fillStyle = colorVariant === 'brass' ? '#92611b' : '#334155';
  ctx.beginPath();
  ctx.arc(0, 0, rootR * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.stroke();

  if (hasHubCap) {
    drawHexBolt(ctx, 0, 0, Math.max(4, rootR * 0.2), 0);
  }
  ctx.restore();
}

function drawPivotPin(ctx: CanvasRenderingContext2D, pin: MachinePivotPin) {
  ctx.save();
  ctx.translate(pin.x, pin.y);
  ctx.rotate(pin.angle);

  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.arc(1.2, 1.8, pin.radius * 1.15, 0, Math.PI * 2);
  ctx.fill();

  const g = ctx.createRadialGradient(-pin.radius * 0.3, -pin.radius * 0.3, 1, 0, 0, pin.radius);
  if (pin.style === 'bronze') {
    g.addColorStop(0, '#fde68a');
    g.addColorStop(0.55, '#b45309');
    g.addColorStop(1, '#451a03');
  } else if (pin.style === 'chrome') {
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.5, '#94a3b8');
    g.addColorStop(1, '#1e293b');
  } else {
    g.addColorStop(0, '#94a3b8');
    g.addColorStop(0.6, '#334155');
    g.addColorStop(1, '#0f172a');
  }
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, pin.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  if (pin.style === 'bolted' && pin.radius >= 8) {
    const bCount = 4;
    for (let i = 0; i < bCount; i++) {
      const a = (i / bCount) * Math.PI * 2 + Math.PI / 4;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * pin.radius * 0.56, Math.sin(a) * pin.radius * 0.56, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Grease nipple center dot
  ctx.fillStyle = pin.style === 'bronze' ? '#451a03' : '#f59e0b';
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(2, pin.radius * 0.24), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHydraulicCylinder(
  ctx: CanvasRenderingContext2D,
  cyl: HydraulicCylinder,
  textures: TextureBank,
  showFullDetail: boolean
) {
  const dx = cyl.headX - cyl.anchorX;
  const dy = cyl.headY - cyl.anchorY;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) return;
  const ang = Math.atan2(dy, dx);

  // Flexible braided black hydraulic hose (catenary Bezier)
  if (showFullDetail && cyl.showHose) {
    const sag = cyl.hoseSag ?? 30;
    const nx = -Math.sin(ang);
    const ny = Math.cos(ang);
    const p1x = cyl.anchorX + Math.cos(ang) * (cyl.barrelLength * 0.25) + nx * cyl.barrelRadius;
    const p1y = cyl.anchorY + Math.sin(ang) * (cyl.barrelLength * 0.25) + ny * cyl.barrelRadius;
    const p2x = cyl.anchorX + Math.cos(ang) * (cyl.barrelLength * 0.85) + nx * cyl.barrelRadius;
    const p2y = cyl.anchorY + Math.sin(ang) * (cyl.barrelLength * 0.85) + ny * cyl.barrelRadius;
    const flex = 1 + cyl.pressure * 0.28;
    const c1x = p1x + nx * sag * flex - Math.cos(ang) * 16;
    const c1y = p1y + ny * sag * flex - Math.sin(ang) * 16;
    const c2x = p2x + nx * sag * 0.72 * flex + Math.cos(ang) * 12;
    const c2y = p2y + ny * sag * 0.72 * flex + Math.sin(ang) * 12;

    ctx.save();
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p1x + 2, p1y + 3);
    ctx.bezierCurveTo(c1x + 2, c1y + 3, c2x + 2, c2y + 3, p2x + 2, p2y + 3);
    ctx.stroke();

    ctx.strokeStyle = '#181c24';
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(p1x, p1y);
    ctx.bezierCurveTo(c1x, c1y, c2x, c2y, p2x, p2y);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(148,163,184,0.28)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([2.5, 2.5]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Brass banjo fittings
    for (const [fx, fy] of [
      [p1x, p1y],
      [p2x, p2y],
    ]) {
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.arc(fx, fy, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 0.7;
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.save();
  ctx.translate(cyl.anchorX, cyl.anchorY);
  ctx.rotate(ang);

  const bLen = Math.min(cyl.barrelLength, dist * 0.92);
  const br = cyl.barrelRadius;
  const rr = cyl.rodRadius;

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.fillRect(0, -br + 4, bLen + 6, br * 2);
  ctx.fillRect(bLen, -rr + 3, dist - bLen, rr * 2);

  // Mirror-finish CHROME piston rod sliding out
  const rodGrad = ctx.createLinearGradient(0, -rr, 0, rr);
  rodGrad.addColorStop(0, '#475569');
  rodGrad.addColorStop(0.22, '#f8fafc');
  rodGrad.addColorStop(0.4, '#ffffff');
  rodGrad.addColorStop(0.58, '#94a3b8');
  rodGrad.addColorStop(0.82, '#334155');
  rodGrad.addColorStop(1, '#0f172a');
  ctx.fillStyle = rodGrad;
  ctx.fillRect(bLen - 2, -rr, Math.max(0, dist - bLen + 4), rr * 2);
  ctx.strokeStyle = 'rgba(15,23,42,0.7)';
  ctx.lineWidth = 0.9;
  ctx.strokeRect(bLen - 2, -rr, Math.max(0, dist - bLen + 4), rr * 2);

  // Clevis mounting collar at head
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(dist - 8, -rr * 1.45, 9, rr * 2.9);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.strokeRect(dist - 8, -rr * 1.45, 9, rr * 2.9);

  // Main painted dark industrial hydraulic barrel
  const barGrad = ctx.createLinearGradient(0, -br, 0, br);
  barGrad.addColorStop(0, '#1e2430');
  barGrad.addColorStop(0.22, '#475263');
  barGrad.addColorStop(0.42, '#333c4b');
  barGrad.addColorStop(0.78, '#171c24');
  barGrad.addColorStop(1, '#090b10');
  ctx.fillStyle = barGrad;
  ctx.beginPath();
  ctx.roundRect(-8, -br, bLen + 8, br * 2, 3);
  ctx.fill();

  if (textures.forgedIron) {
    ctx.save();
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = textures.forgedIron;
    ctx.fill();
    ctx.restore();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = 1;
  ctx.stroke();

  if (showFullDetail) {
    // External steel tie-rods along cylinder barrel
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-4, -br * 0.86);
    ctx.lineTo(bLen + 2, -br * 0.86);
    ctx.moveTo(-4, br * 0.86);
    ctx.lineTo(bLen + 2, br * 0.86);
    ctx.stroke();

    // Oil-seal bronze gland nut & rubber wiper rings at rod exit
    const glandGrad = ctx.createLinearGradient(0, -br * 1.08, 0, br * 1.08);
    glandGrad.addColorStop(0, '#78350f');
    glandGrad.addColorStop(0.35, '#fbbf24');
    glandGrad.addColorStop(0.7, '#b45309');
    glandGrad.addColorStop(1, '#451a03');
    ctx.fillStyle = glandGrad;
    ctx.fillRect(bLen - 7, -br * 1.08, 10, br * 2.16);
    ctx.fillStyle = '#090b0f';
    ctx.fillRect(bLen + 3, -rr * 1.24, 4, rr * 2.48);

    // Anchor manifold flange block with hex bolts
    ctx.fillStyle = '#242b38';
    ctx.fillRect(-14, -br * 1.25, 16, br * 2.5);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.strokeRect(-14, -br * 1.25, 16, br * 2.5);
    drawHexBolt(ctx, -6, -br * 0.82, Math.max(2.3, br * 0.2), 0);
    drawHexBolt(ctx, -6, br * 0.82, Math.max(2.3, br * 0.2), 0);

    // Live Hydraulic Pressure LED Indicator Pip
    const ledColor =
      cyl.status === 'slam'
        ? '#ef4444'
        : cyl.status === 'extend'
        ? '#f59e0b'
        : cyl.status === 'retract'
        ? '#10b981'
        : '#38bdf8';
    ctx.fillStyle = ledColor;
    ctx.shadowColor = ledColor;
    ctx.shadowBlur = cyl.status === 'slam' ? 10 : 5;
    ctx.beginPath();
    ctx.arc(bLen * 0.24, 0, Math.max(2.2, br * 0.19), 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Tiny pressure gauge stencil line
    if (cyl.label && br >= 11) {
      ctx.fillStyle = 'rgba(226,232,240,0.48)';
      ctx.font = '700 7px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cyl.label, bLen * 0.58, 0.5);
    }
  }

  ctx.restore();
}

function getRamFillStyle(
  ctx: CanvasRenderingContext2D,
  config: SimConfig,
  textures: TextureBank,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
  time: number
): string | CanvasGradient | CanvasPattern {
  if (config.ramColorMode === 'solid') return config.ramColor;
  if (config.ramColorMode === 'gradient') {
    const g = ctx.createLinearGradient(minX, minY, maxX, maxY);
    g.addColorStop(0, config.ramColor);
    g.addColorStop(1, config.ramAccentColor);
    return g;
  }
  if (config.ramColorMode === 'animated') {
    const h1 = (time * 65) % 360;
    const h2 = (h1 + 90) % 360;
    const g = ctx.createLinearGradient(minX, minY, maxX, maxY);
    g.addColorStop(0, `hsl(${h1}, 82%, 54%)`);
    g.addColorStop(1, `hsl(${h2}, 82%, 44%)`);
    return g;
  }

  // Authentic material rendering for all 18 Ram Styles!
  const g = ctx.createLinearGradient(minX, minY, maxX, maxY);
  switch (config.ramStyle) {
    case 'signature-steel':
      g.addColorStop(0, '#8d99a8');
      g.addColorStop(0.28, '#667282');
      g.addColorStop(0.62, '#475261');
      g.addColorStop(1, '#262d38');
      return g;
    case 'cat-hazard':
      g.addColorStop(0, '#fde047');
      g.addColorStop(0.35, '#eab308');
      g.addColorStop(0.75, '#ca8a04');
      g.addColorStop(1, '#713f12');
      return g;
    case 'forged-iron':
      g.addColorStop(0, '#4b5563');
      g.addColorStop(0.45, '#2b313c');
      g.addColorStop(1, '#11141a');
      return g;
    case 'carbon-fiber':
      return textures.carbonFiber || '#1e222b';
    case 'brushed-chrome':
      g.addColorStop(0, '#f8fafc');
      g.addColorStop(0.25, '#cbd5e1');
      g.addColorStop(0.5, '#ffffff');
      g.addColorStop(0.78, '#64748b');
      g.addColorStop(1, '#334155');
      return g;
    case 'titanium':
      g.addColorStop(0, '#a1a1aa');
      g.addColorStop(0.45, '#6b6d7c');
      g.addColorStop(0.8, '#3f3f4e');
      g.addColorStop(1, '#27272f');
      return g;
    case 'copper':
      return textures.copper || '#c26a3d';
    case 'gold':
      g.addColorStop(0, '#fef08a');
      g.addColorStop(0.32, '#eab308');
      g.addColorStop(0.62, '#a16207');
      g.addColorStop(1, '#422006');
      return g;
    case 'military-olive':
      g.addColorStop(0, '#6b775b');
      g.addColorStop(0.5, '#4b5540');
      g.addColorStop(1, '#242a1e');
      return g;
    case 'granite':
      return textures.granite || '#57534e';
    case 'wood':
      return textures.wood || '#8b5a2b';
    case 'crystal':
      g.addColorStop(0, 'rgba(224,242,254,0.92)');
      g.addColorStop(0.5, 'rgba(56,189,248,0.68)');
      g.addColorStop(1, 'rgba(2,132,199,0.88)');
      return g;
    case 'neon':
      g.addColorStop(0, '#083344');
      g.addColorStop(0.5, '#0e7490');
      g.addColorStop(1, '#164e63');
      return g;
    case 'plasma':
      g.addColorStop(0, '#3b0764');
      g.addColorStop(0.5, '#7e22ce');
      g.addColorStop(1, '#1d4ed8');
      return g;
    case 'magma':
      g.addColorStop(0, '#450a0a');
      g.addColorStop(0.5, '#b91c1c');
      g.addColorStop(1, '#ea580c');
      return g;
    case 'frost':
      g.addColorStop(0, '#f0f9ff');
      g.addColorStop(0.45, '#93c5fd');
      g.addColorStop(1, '#2563eb');
      return g;
    case 'porcelain':
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.6, '#e2e8f0');
      g.addColorStop(1, '#94a3b8');
      return g;
    case 'holo': {
      const h = (time * 55) % 360;
      g.addColorStop(0, `hsl(${h}, 78%, 68%)`);
      g.addColorStop(0.5, `hsl(${(h + 120) % 360}, 78%, 58%)`);
      g.addColorStop(1, `hsl(${(h + 240) % 360}, 78%, 62%)`);
      return g;
    }
  }
}

function getRamTextureOverlay(config: SimConfig, textures: TextureBank): { pat: CanvasPattern | null; alpha: number } {
  if (config.ramColorMode !== 'metal') return { pat: textures.brushedSteel, alpha: 0.16 };
  switch (config.ramStyle) {
    case 'signature-steel':
    case 'brushed-chrome':
    case 'titanium':
      return { pat: textures.brushedSteel, alpha: 0.34 };
    case 'forged-iron':
    case 'military-olive':
      return { pat: textures.forgedIron, alpha: 0.42 };
    case 'cat-hazard':
      return { pat: textures.brushedSteel, alpha: 0.18 };
    default:
      return { pat: null, alpha: 0 };
  }
}

function drawCapsuleIndustrial(
  ctx: CanvasRenderingContext2D,
  cap: MachineCapsule,
  config: SimConfig,
  textures: TextureBank,
  time: number
) {
  const dx = cap.x2 - cap.x1;
  const dy = cap.y2 - cap.y1;
  const len = Math.hypot(dx, dy);
  const ang = Math.atan2(dy, dx);
  const r = cap.r;

  ctx.save();
  ctx.translate(cap.x1, cap.y1);
  ctx.rotate(ang);

  // Depth drop shadow onto chamber floor
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath();
  ctx.roundRect(-r + 3, -r + 5, len + r * 2, r * 2, r);
  ctx.fill();

  // Main rounded capsule steel body
  ctx.beginPath();
  ctx.roundRect(-r, -r, len + r * 2, r * 2, r);
  ctx.fillStyle = getRamFillStyle(ctx, config, textures, 0, -r, 0, r, time);
  ctx.fill();

  const ov = getRamTextureOverlay(config, textures);
  if (ov.pat) {
    ctx.save();
    ctx.globalAlpha = ov.alpha;
    ctx.fillStyle = ov.pat;
    ctx.fill();
    ctx.restore();
  }

  // Top-left studio specular highlight strip
  ctx.strokeStyle =
    config.ramStyle === 'neon'
      ? '#22d3ee'
      : config.ramStyle === 'plasma'
      ? '#c084fc'
      : config.ramStyle === 'magma'
      ? '#fb923c'
      : 'rgba(255,255,255,0.34)';
  ctx.lineWidth = config.ramStyle === 'neon' ? 2.4 : 1.5;
  if (config.ramStyle === 'neon' || config.ramStyle === 'plasma') {
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = 12;
  }
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Inner machined CNC lightening flute on straight arms/sticks
  if (config.industrialDetail && len > r * 2.2 && r >= 8 && (cap.partRole === 'arm' || cap.partRole === 'stick' || cap.partRole === 'jaw')) {
    const slotW = len - r * 0.9;
    const slotH = r * 0.56;
    if (slotW > 14) {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.roundRect(r * 0.45, -slotH * 0.5, slotW, slotH, slotH * 0.5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  }

  // Hazard warning collar on crushing tips/feet
  if (config.industrialDetail && cap.showHazard && textures.hazardYellow && r >= 9 && len > 8) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-r + 1.5, -r + 1.5, len + r * 2 - 3, r * 2 - 3, r - 1.5);
    ctx.clip();
    ctx.fillStyle = textures.hazardYellow;
    ctx.globalAlpha = config.ramStyle === 'neon' || config.ramStyle === 'crystal' ? 0.16 : 0.88;
    const stripW = Math.min(14, len * 0.32 + 4);
    ctx.fillRect(len - stripW * 0.3, -r, stripW, r * 2);
    ctx.restore();
  }

  // Hex bolts
  if (config.industrialDetail && cap.showBolts && len > 18 && r >= 8) {
    drawHexBolt(ctx, len * 0.22, 0, Math.max(2.6, r * 0.26), 0);
    drawHexBolt(ctx, len * 0.78, 0, Math.max(2.6, r * 0.26), 0);
  }

  // Industrial stencil code
  if (config.industrialDetail && cap.stencilText && len > 50 && r >= 10) {
    ctx.fillStyle = config.ramStyle === 'cat-hazard' ? 'rgba(20,20,25,0.72)' : 'rgba(241,245,249,0.52)';
    ctx.font = `700 ${Math.min(10, Math.floor(r * 0.65))}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cap.stencilText, len * 0.5, 0.5);
  }

  // Bottom shadow edge crease
  ctx.strokeStyle = 'rgba(0,0,0,0.48)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(0, r - 0.8);
  ctx.lineTo(len, r - 0.8);
  ctx.stroke();

  ctx.restore();
}

function drawDecorativePlate(
  ctx: CanvasRenderingContext2D,
  pl: MachineDecorativePlate,
  config: SimConfig,
  textures: TextureBank,
  time: number
) {
  const pts = pl.points;
  if (pts.length < 3) return;

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  let cx = 0, cy = 0;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
    cx += p.x;
    cy += p.y;
  }
  cx /= pts.length;
  cy /= pts.length;

  ctx.save();

  // Heavy multi-pass cast drop shadow
  ctx.beginPath();
  ctx.moveTo(pts[0].x + 4, pts[0].y + 7);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x + 4, pts[i].y + 7);
  ctx.closePath();
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fill();

  // Base plate path
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();

  ctx.fillStyle = getRamFillStyle(ctx, config, textures, minX, minY, maxX, maxY, time);
  ctx.fill();

  const ov = getRamTextureOverlay(config, textures);
  if (ov.pat) {
    ctx.save();
    ctx.globalAlpha = ov.alpha;
    ctx.fillStyle = ov.pat;
    ctx.fill();
    ctx.restore();
  }

  // Recessed machined inner CNC pocket
  if (config.industrialDetail && pl.hasPocket) {
    ctx.save();
    ctx.clip();
    ctx.beginPath();
    const shrink = 0.72;
    for (let i = 0; i < pts.length; i++) {
      const px = cx + (pts[i].x - cx) * shrink;
      const py = cy + (pts[i].y - cy) * shrink;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }

  // Diagonal hazard stripe strip along the active crushing contact face!
  if (config.industrialDetail && pl.hasHazardEdge && textures.hazardYellow) {
    const [i0, i1] = pl.hasHazardEdge;
    const a = pts[i0 % pts.length];
    const b = pts[i1 % pts.length];
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = textures.hazardYellow;
    ctx.lineWidth = 13;
    ctx.globalAlpha = config.ramStyle === 'neon' || config.ramStyle === 'crystal' ? 0.25 : 0.92;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();

    // Knurled steel wear plate edge
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
  }

  // Impact slam heat flash along jaw face
  if (pl.impactHeat && pl.impactHeat > 0.02 && pl.hasHazardEdge) {
    const [i0, i1] = pl.hasHazardEdge;
    const a = pts[i0 % pts.length];
    const b = pts[i1 % pts.length];
    ctx.save();
    ctx.strokeStyle = `rgba(251, 191, 36, ${pl.impactHeat * 0.95})`;
    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = 18 * pl.impactHeat;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
  }

  // 3D Chamfered outer bevel stroke (top-left bright, bottom-right dark)
  const bevGrad = ctx.createLinearGradient(minX, minY, maxX, maxY);
  if (config.ramStyle === 'neon') {
    bevGrad.addColorStop(0, '#67e8f9');
    bevGrad.addColorStop(1, '#22d3ee');
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 14;
  } else if (config.ramStyle === 'plasma') {
    bevGrad.addColorStop(0, '#e879f9');
    bevGrad.addColorStop(1, '#38bdf8');
    ctx.shadowColor = '#a855f7';
    ctx.shadowBlur = 14;
  } else {
    bevGrad.addColorStop(0, 'rgba(255,255,255,0.62)');
    bevGrad.addColorStop(0.5, 'rgba(148,163,184,0.22)');
    bevGrad.addColorStop(1, 'rgba(2,6,23,0.85)');
  }
  ctx.strokeStyle = bevGrad;
  ctx.lineWidth = config.ramStyle === 'neon' ? 2.5 : 2.1;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Inner sharp micro-bevel outline
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 0.9;
  ctx.stroke();

  // Hex socket bolts
  if (config.industrialDetail && pl.bolts) {
    for (const b of pl.bolts) {
      drawHexBolt(ctx, b.x, b.y, b.r ?? 3.8, 0.25);
    }
  }

  // Stamped industrial stencil serial code
  if (config.industrialDetail && pl.stencil) {
    ctx.save();
    ctx.translate(pl.stencil.x, pl.stencil.y);
    ctx.rotate(pl.stencil.angle);
    ctx.fillStyle = config.ramStyle === 'cat-hazard' || config.ramStyle === 'porcelain'
      ? 'rgba(15,23,42,0.72)'
      : 'rgba(241,245,249,0.56)';
    ctx.font = `700 ${pl.stencil.size ?? 9}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pl.stencil.text, 0, 0);
    ctx.restore();
  }

  ctx.restore();
}

function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cx: number,
  cy: number,
  scale: number,
  config: SimConfig,
  textures: TextureBank,
  backdropImg: HTMLImageElement | null
) {
  if (backdropImg && backdropImg.complete && backdropImg.naturalWidth > 0) {
    const imgRatio = backdropImg.naturalWidth / backdropImg.naturalHeight;
    const canRatio = w / h;
    let dw = w, dh = h, dx = 0, dy = 0;
    if (imgRatio > canRatio) {
      dh = h;
      dw = h * imgRatio;
      dx = (w - dw) * 0.5;
    } else {
      dw = w;
      dh = w / imgRatio;
      dy = (h - dh) * 0.5;
    }
    ctx.drawImage(backdropImg, dx, dy, dw, dh);
    ctx.fillStyle = 'rgba(6, 9, 14, 0.52)';
    ctx.fillRect(0, 0, w, h);
    return;
  }

  switch (config.backdropStyle) {
    case 'pure-black': {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, w, h);
      break;
    }
    case 'dark-studio': {
      const rg = ctx.createRadialGradient(cx, cy - 40 * scale, 20, cx, cy, Math.max(w, h) * 0.68);
      rg.addColorStop(0, '#171c26');
      rg.addColorStop(0.6, '#0b0e14');
      rg.addColorStop(1, '#040508');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, w, h);
      break;
    }
    case 'concrete': {
      ctx.fillStyle = textures.concrete || '#181b21';
      ctx.fillRect(0, 0, w, h);
      const vg = ctx.createRadialGradient(cx, cy, 120 * scale, cx, cy, Math.max(w, h) * 0.7);
      vg.addColorStop(0, 'rgba(255,255,255,0.03)');
      vg.addColorStop(1, 'rgba(0,0,0,0.72)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, w, h);
      break;
    }
    case 'blueprint': {
      ctx.fillStyle = '#07192d';
      ctx.fillRect(0, 0, w, h);
      const step = Math.max(18, 28 * scale);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.09)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = cx % step; x < w; x += step) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
      }
      for (let y = cy % step; y < h; y += step) {
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.18)';
      ctx.beginPath();
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, h);
      ctx.moveTo(0, cy);
      ctx.lineTo(w, cy);
      ctx.stroke();
      break;
    }
    case 'neon-grid': {
      ctx.fillStyle = '#05040d';
      ctx.fillRect(0, 0, w, h);
      const step = Math.max(22, 34 * scale);
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = cx % step; x < w; x += step) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
      }
      for (let y = cy % step; y < h; y += step) {
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();
      const ng = ctx.createRadialGradient(cx, cy, 40, cx, cy, Math.max(w, h) * 0.55);
      ng.addColorStop(0, 'rgba(34, 211, 238, 0.09)');
      ng.addColorStop(1, 'rgba(0,0,0,0.75)');
      ctx.fillStyle = ng;
      ctx.fillRect(0, 0, w, h);
      break;
    }
    case 'factory-workshop':
    default: {
      // Heavy machined factory bay floor + overhead spotlight + calibration ring
      ctx.fillStyle = textures.diamondPlate || '#11151d';
      ctx.fillRect(0, 0, w, h);
      const spot = ctx.createRadialGradient(cx, cy - 30 * scale, 20, cx, cy, Math.max(w, h) * 0.65);
      spot.addColorStop(0, 'rgba(38, 46, 61, 0.68)');
      spot.addColorStop(0.45, 'rgba(13, 16, 23, 0.84)');
      spot.addColorStop(1, 'rgba(4, 6, 10, 0.96)');
      ctx.fillStyle = spot;
      ctx.fillRect(0, 0, w, h);

      // Subtle architectural mounting ring ticks outside arena
      const tickR = (BASE_ARENA_RADIUS * config.arenaScale + config.arenaWallThickness + 34) * scale;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, tickR, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        const major = i % 3 === 0;
        const r1 = tickR - (major ? 7 : 3);
        const r2 = tickR + (major ? 7 : 3);
        ctx.strokeStyle = major ? 'rgba(245, 158, 11, 0.25)' : 'rgba(148, 163, 184, 0.1)';
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
        ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
        ctx.stroke();
      }
      // Subtle steel girder diagonal anchor lines
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
      ctx.lineWidth = 1;
      for (const a of [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2]) {
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * tickR, Math.sin(a) * tickR);
        ctx.lineTo(Math.cos(a) * (tickR + 240 * scale), Math.sin(a) * (tickR + 240 * scale));
        ctx.stroke();
      }
      ctx.restore();
      break;
    }
  }
}

function drawArenaChamberFloor(
  ctx: CanvasRenderingContext2D,
  sim: PhysicsSimulation,
  textures: TextureBank
) {
  const verts = sim.arena.vertices;
  if (verts.length < 3) return;
  const R = BASE_ARENA_RADIUS * sim.config.arenaScale;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(verts[0].x, verts[0].y);
  for (let i = 1; i < verts.length; i++) ctx.lineTo(verts[i].x, verts[i].y);
  ctx.closePath();

  if (sim.config.backdropStyle === 'pure-black') {
    ctx.fillStyle = '#050608';
    ctx.fill();
  } else {
    const fg = ctx.createRadialGradient(0, -R * 0.15, R * 0.08, 0, 0, R * 1.15);
    fg.addColorStop(0, '#141923');
    fg.addColorStop(0.75, '#0b0e14');
    fg.addColorStop(1, '#040508');
    ctx.fillStyle = fg;
    ctx.fill();

    if (sim.config.industrialDetail && textures.concrete) {
      ctx.save();
      ctx.clip();
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = textures.concrete;
      ctx.fillRect(-R * 1.4, -R * 1.4, R * 2.8, R * 2.8);

      // Subtle machined concentric measurement grooves on chamber bed
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(148,163,184,0.06)';
      ctx.lineWidth = 1;
      for (const frac of [0.35, 0.65, 0.9]) {
        ctx.beginPath();
        ctx.arc(0, 0, R * frac, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(-R * 1.2, 0);
      ctx.lineTo(R * 1.2, 0);
      ctx.moveTo(0, -R * 1.2);
      ctx.lineTo(0, R * 1.2);
      ctx.stroke();

      // Subtle danger red ambient floor glow during critical overpressure!
      if (sim.wallStress > 70 && sim.phase !== 'bursting') {
        const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.02);
        const alpha = ((sim.wallStress - 70) / 30) * (0.14 + pulse * 0.12);
        const dg = ctx.createRadialGradient(0, 0, R * 0.25, 0, 0, R * 1.1);
        dg.addColorStop(0, 'rgba(239,68,68,0)');
        dg.addColorStop(1, `rgba(239,68,68,${alpha})`);
        ctx.fillStyle = dg;
        ctx.fillRect(-R * 1.4, -R * 1.4, R * 2.8, R * 2.8);
      }
      ctx.restore();
    }
  }
  ctx.restore();
}

function drawIntactArenaFrame(
  ctx: CanvasRenderingContext2D,
  sim: PhysicsSimulation,
  textures: TextureBank
) {
  const { arena, config } = sim;
  const verts = arena.vertices;
  const norms = arena.normals;
  const n = verts.length;
  const thick = config.arenaWallThickness;
  const isCrit = sim.phase === 'critical';
  const critJitter = isCrit ? 2.2 : sim.wallStress > 75 ? (sim.wallStress - 75) / 25 * 1.1 : 0;

  // Build displaced inner & outer vertex rings reflecting real outward ball pressure!
  const inner: { x: number; y: number }[] = new Array(n);
  const outer: { x: number; y: number }[] = new Array(n);

  for (let i = 0; i < n; i++) {
    const p = verts[i];
    const nPrev = norms[(i - 1 + n) % n];
    const nCurr = norms[i];
    let ox = -(nPrev.x + nCurr.x);
    let oy = -(nPrev.y + nCurr.y);
    const ol = Math.hypot(ox, oy) || 1;
    ox /= ol;
    oy /= ol;

    const defl = arena.segDeflection[i] * 0.85 + (critJitter > 0 ? Math.sin(i * 4.7 + performance.now() * 0.06) * critJitter : 0);
    inner[i] = { x: p.x + ox * defl, y: p.y + oy * defl };
    outer[i] = { x: p.x + ox * (thick + defl), y: p.y + oy * (thick + defl) };
  }

  ctx.save();

  // Outer drop shadow
  ctx.beginPath();
  ctx.moveTo(outer[0].x, outer[0].y + 8);
  for (let i = 1; i < n; i++) ctx.lineTo(outer[i].x, outer[i].y + 8);
  ctx.closePath();
  ctx.moveTo(inner[0].x, inner[0].y);
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(inner[i].x, inner[i].y);
  ctx.closePath();
  ctx.fillStyle = 'rgba(0,0,0,0.62)';
  ctx.fill('evenodd');

  // Outer heavy structural gusset ribs (bolted steel / hazard armor)
  if (config.industrialDetail && (config.arenaWallStyle === 'bolted-steel' || config.arenaWallStyle === 'hazard-armor')) {
    const ribEvery = Math.max(4, Math.floor(n / 12));
    for (let i = 0; i < n; i += ribEvery) {
      const i2 = (i + 1) % n;
      const p1 = outer[i];
      const p2 = outer[i2];
      const nrm = norms[i];
      const ribH = 8.5;
      ctx.fillStyle = '#252c38';
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(p2.x - nrm.x * ribH, p2.y - nrm.y * ribH);
      ctx.lineTo(p1.x - nrm.x * ribH, p1.y - nrm.y * ribH);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  }

  // Main containment ring body (evenodd annulus polygon)
  ctx.beginPath();
  ctx.moveTo(outer[0].x, outer[0].y);
  for (let i = 1; i < n; i++) ctx.lineTo(outer[i].x, outer[i].y);
  ctx.closePath();
  ctx.moveTo(inner[0].x, inner[0].y);
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(inner[i].x, inner[i].y);
  ctx.closePath();

  const R = arena.boundingRadius + thick;
  const rg = ctx.createLinearGradient(-R, -R, R, R);
  switch (config.arenaWallStyle) {
    case 'hazard-armor':
      ctx.fillStyle = textures.hazardYellow || '#eab308';
      break;
    case 'concrete-steel':
      ctx.fillStyle = textures.granite || '#57534e';
      break;
    case 'carbon-ring':
      ctx.fillStyle = textures.carbonFiber || '#1e222b';
      break;
    case 'glass-tank':
      rg.addColorStop(0, 'rgba(224,242,254,0.55)');
      rg.addColorStop(0.5, 'rgba(56,189,248,0.28)');
      rg.addColorStop(1, 'rgba(186,230,253,0.48)');
      ctx.fillStyle = rg;
      break;
    case 'neon-frame':
      rg.addColorStop(0, '#0f172a');
      rg.addColorStop(1, '#1e293b');
      ctx.fillStyle = rg;
      break;
    case 'bolted-steel':
    default:
      rg.addColorStop(0, '#94a3b8');
      rg.addColorStop(0.35, '#475569');
      rg.addColorStop(0.7, '#334155');
      rg.addColorStop(1, '#1e293b');
      ctx.fillStyle = rg;
      break;
  }
  ctx.fill('evenodd');

  if (config.arenaWallStyle === 'bolted-steel' && textures.brushedSteel) {
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = textures.brushedSteel;
    ctx.fill('evenodd');
    ctx.restore();
  }

  // BimBall Color Takeover: ezilen topların rengi duvar segmentlerine boyanır
  const segCols = sim.arena.segColors;
  if (segCols.some((c) => c !== null)) {
    ctx.save();
    for (let i = 0; i < n; i++) {
      const col = segCols[i];
      if (!col) continue;
      const a = inner[i];
      const b = inner[(i + 1) % n];
      const oa = outer[i];
      const ob = outer[(i + 1) % n];
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(ob.x, ob.y);
      ctx.lineTo(oa.x, oa.y);
      ctx.closePath();
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.92;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Stress heatmap glow tint along heavily loaded wall segments
  for (let i = 0; i < n; i++) {
    const st = arena.segStress[i];
    if (st > 0.25 || isCrit) {
      const a = inner[i];
      const b = inner[(i + 1) % n];
      const heat = isCrit ? Math.min(1, 0.55 + st * 0.45) : Math.min(0.85, (st - 0.25) * 0.65);
      ctx.strokeStyle =
        heat > 0.55 || isCrit
          ? `rgba(239, 68, 68, ${heat})`
          : `rgba(251, 191, 36, ${heat * 0.85})`;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }

  // Inner machined wear-liner rim stroke
  ctx.beginPath();
  ctx.moveTo(inner[0].x, inner[0].y);
  for (let i = 1; i < n; i++) ctx.lineTo(inner[i].x, inner[i].y);
  ctx.closePath();
  if (config.arenaWallStyle === 'neon-frame') {
    ctx.strokeStyle = isCrit ? '#ef4444' : '#22d3ee';
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = 16;
    ctx.lineWidth = 3;
  } else {
    ctx.strokeStyle = isCrit ? '#fca5a5' : 'rgba(241,245,249,0.78)';
    ctx.lineWidth = 2.2;
  }
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Outer flange rim stroke
  ctx.beginPath();
  ctx.moveTo(outer[0].x, outer[0].y);
  for (let i = 1; i < n; i++) ctx.lineTo(outer[i].x, outer[i].y);
  ctx.closePath();
  ctx.strokeStyle =
    config.arenaWallStyle === 'neon-frame'
      ? isCrit
        ? '#ef4444'
        : '#38bdf8'
      : 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Bolted seam lines + 3D hex bolts spaced evenly around the containment flange!
  if (config.industrialDetail && config.arenaWallStyle !== 'glass-tank') {
    const seamCount = 24;
    for (let s = 0; s < seamCount; s++) {
      const idx = Math.floor((s / seamCount) * n);
      const pin = inner[idx];
      const pout = outer[idx];
      // Segment seam groove
      if (s % 2 === 0) {
        ctx.strokeStyle = 'rgba(0,0,0,0.48)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(pin.x, pin.y);
        ctx.lineTo(pout.x, pout.y);
        ctx.stroke();
      } else if (thick >= 13) {
        const mx = (pin.x + pout.x) * 0.5;
        const my = (pin.y + pout.y) * 0.5;
        drawHexBolt(ctx, mx, my, Math.min(4.2, thick * 0.21), s * 0.4);
      }
    }
  }

  // Live glowing spiderweb structural fractures during high pressure!
  for (const crack of sim.wallCracks) {
    const idx = crack.segIndex % n;
    const pIn = inner[idx];
    const pOut = outer[idx];
    const sev = crack.severity;
    const mx = pIn.x + (pOut.x - pIn.x) * (0.48 * sev + 0.25);
    const my = pIn.y + (pOut.y - pIn.y) * (0.48 * sev + 0.25);
    const dirA = Math.atan2(pOut.y - pIn.y, pOut.x - pIn.x);

    ctx.save();
    ctx.strokeStyle = isCrit ? '#ff4d2e' : '#fbbf24';
    ctx.shadowColor = isCrit ? '#ef4444' : '#f59e0b';
    ctx.shadowBlur = 10 * sev;
    ctx.lineWidth = 1.6 + sev * 1.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pIn.x, pIn.y);
    ctx.lineTo(mx + Math.cos(dirA + 0.45) * 3, my + Math.sin(dirA + 0.45) * 3);
    ctx.lineTo(pIn.x + (pOut.x - pIn.x) * sev, pIn.y + (pOut.y - pIn.y) * sev);
    for (const ba of crack.branchAngles) {
      const bLen = thick * 0.65 * sev;
      ctx.moveTo(mx, my);
      ctx.lineTo(mx + Math.cos(dirA + ba) * bLen, my + Math.sin(dirA + ba) * bLen);
    }
    ctx.stroke();

    // Hot white fracture core
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function drawWallShard(
  ctx: CanvasRenderingContext2D,
  sh: WallShard,
  config: SimConfig,
  textures: TextureBank
) {
  ctx.save();
  ctx.translate(sh.cx, sh.cy);
  ctx.rotate(sh.angle);

  ctx.beginPath();
  ctx.moveTo(sh.points[0].x, sh.points[0].y);
  for (let i = 1; i < sh.points.length; i++) ctx.lineTo(sh.points[i].x, sh.points[i].y);
  ctx.closePath();

  // Drop shadow
  ctx.save();
  ctx.translate(4, 7);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fill();
  ctx.restore();

  if (config.arenaWallStyle === 'hazard-armor' && textures.hazardYellow) {
    ctx.fillStyle = textures.hazardYellow;
  } else if (config.arenaWallStyle === 'carbon-ring' && textures.carbonFiber) {
    ctx.fillStyle = textures.carbonFiber;
  } else if (config.arenaWallStyle === 'glass-tank') {
    ctx.fillStyle = 'rgba(186,230,253,0.65)';
  } else {
    ctx.fillStyle = '#475569';
  }
  ctx.fill();

  ctx.strokeStyle = sh.glow > 0.08 ? `rgba(251, 146, 60, ${0.4 + sh.glow * 0.6})` : 'rgba(226,232,240,0.55)';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  if (sh.hasBolt && config.industrialDetail) {
    drawHexBolt(ctx, 0, 0, Math.min(3.8, sh.thickness * 0.2), 0);
  }
  ctx.restore();
}

function drawBall(
  ctx: CanvasRenderingContext2D,
  b: Ball,
  config: SimConfig,
  ballImg: HTMLImageElement | null,
  fastMode: boolean
) {
  const r = b.r * b.birthScale;
  if (r < 1) return;

  // Motion trail
  if (config.ballTrails && b.trail.length > 1) {
    ctx.save();
    for (let i = 0; i < b.trail.length - 1; i++) {
      const tp = b.trail[i];
      const frac = (i + 1) / b.trail.length;
      ctx.globalAlpha = frac * 0.24;
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(tp.x, tp.y, r * (0.45 + frac * 0.45), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.save();
  ctx.translate(b.x, b.y);

  // TRUE PHYSICAL ELASTIC SQUASH DEFORMATION along the exact opposing pinch axis!
  const sq = b.squashAmount;
  if (sq > 0.01) {
    const sqAngle = Math.atan2(b.squashAxisY, b.squashAxisX);
    ctx.rotate(sqAngle);
    const sx = Math.max(0.46, 1 - sq);
    const sy = 1 + sq * 0.72; // volume/area-preserving sideways bulge!
    ctx.scale(sx, sy);
    ctx.rotate(-sqAngle);
  }

  // Subtle drop shadow when ball count moderate
  if (!fastMode) {
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.beginPath();
    ctx.arc(1.2, 2.0, r * 1.02, 0, Math.PI * 2);
    ctx.fill();
  }

  // Custom user photo / logo masked onto every ball (authentic NexusBoxLab feature!)
  if (ballImg && ballImg.complete && ballImg.naturalWidth > 0) {
    ctx.save();
    ctx.rotate(b.angle * 0.35);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(ballImg, -r, -r, r * 2, r * 2);
    ctx.restore();

    // Subtle glassy rim over custom photo
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  } else if (fastMode && config.ballStyle !== 'pixel') {
    // High-density 450+ ball optimized crisp shaded sphere
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.38)';
    ctx.beginPath();
    ctx.arc(-r * 0.28, -r * 0.28, r * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    switch (config.ballStyle) {
      case 'steel-bearing': {
        const g = ctx.createRadialGradient(-r * 0.32, -r * 0.32, r * 0.08, 0, 0, r);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.28, '#cbd5e1');
        g.addColorStop(0.62, b.color);
        g.addColorStop(0.9, '#1e293b');
        g.addColorStop(1, '#0f172a');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath();
        ctx.ellipse(-r * 0.34, -r * 0.34, r * 0.26, r * 0.14, -Math.PI / 4, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'glass': {
        const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
        g.addColorStop(0, 'rgba(255,255,255,0.55)');
        g.addColorStop(0.55, 'rgba(255,255,255,0.08)');
        g.addColorStop(1, b.color);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath();
        ctx.ellipse(-r * 0.32, -r * 0.36, r * 0.28, r * 0.13, -0.7, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'marble': {
        ctx.save();
        ctx.rotate(b.angle);
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fillStyle = b.color;
        ctx.fill();
        ctx.clip();
        ctx.strokeStyle = b.secondaryColor;
        ctx.lineWidth = r * 0.36;
        ctx.globalAlpha = 0.65;
        ctx.beginPath();
        ctx.moveTo(-r, -r * 0.3);
        ctx.bezierCurveTo(-r * 0.2, r * 0.6, r * 0.2, -r * 0.6, r, r * 0.3);
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.beginPath();
        ctx.arc(-r * 0.32, -r * 0.32, r * 0.24, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'neon': {
        ctx.fillStyle = '#090d16';
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 2.6;
        ctx.shadowColor = b.color;
        ctx.shadowBlur = 10;
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.fillStyle = b.color;
        ctx.globalAlpha = 0.38;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        break;
      }
      case 'carbon': {
        ctx.save();
        ctx.rotate(b.angle);
        ctx.fillStyle = '#181c24';
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fillRect(-r * 0.45, -r * 0.45, r * 0.42, r * 0.42);
        ctx.fillRect(0.03 * r, 0.03 * r, r * 0.42, r * 0.42);
        ctx.restore();
        break;
      }
      case 'pixel': {
        const s = Math.max(2, Math.floor(r * 0.55));
        ctx.fillStyle = b.color;
        ctx.fillRect(-r + 1, -r + 1, r * 2 - 2, r * 2 - 2);
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.fillRect(-r + 2, -r + 2, s, s);
        ctx.strokeStyle = 'rgba(0,0,0,0.6)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(-r + 1, -r + 1, r * 2 - 2, r * 2 - 2);
        break;
      }
      case 'matte': {
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.28)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        break;
      }
      case 'gold-orb': {
        const g = ctx.createRadialGradient(-r * 0.35, -r * 0.35, 1, 0, 0, r);
        g.addColorStop(0, '#fefce8');
        g.addColorStop(0.28, '#fde047');
        g.addColorStop(0.68, '#ca8a04');
        g.addColorStop(1, '#422006');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'rubber': {
        ctx.save();
        ctx.rotate(b.angle);
        const g = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r);
        g.addColorStop(0, b.secondaryColor);
        g.addColorStop(0.65, b.color);
        g.addColorStop(1, '#0f172a');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-r * 0.78, 0);
        ctx.lineTo(r * 0.78, 0);
        ctx.stroke();
        ctx.restore();
        break;
      }
      case 'plasma': {
        const g = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.45, b.color);
        g.addColorStop(1, b.secondaryColor);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'crystal': {
        ctx.save();
        ctx.rotate(b.angle * 0.6);
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const px = Math.cos(a) * r;
          const py = Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        const g = ctx.createLinearGradient(-r, -r, r, r);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.4, b.color);
        g.addColorStop(1, '#0f172a');
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.restore();
        break;
      }
      case 'emoji': {
        const EMOJIS = ['🍊', '🍋', '🍉', '🍇', '🍓', '🥝', '🍑', '🍒', '🔥', '⭐', '💎', '🎈', '🍀', '🌈', '⚡', '🎯'];
        ctx.fillStyle = '#0b0e14';
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = `${Math.floor(r * 1.5)}px serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(EMOJIS[b.id % EMOJIS.length], 0, r * 0.08);
        ctx.strokeStyle = 'rgba(255,255,255,0.4)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }
      case 'glossy':
      default: {
        const g = ctx.createRadialGradient(-r * 0.34, -r * 0.34, r * 0.08, 0, 0, r);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.24, b.secondaryColor);
        g.addColorStop(0.65, b.color);
        g.addColorStop(1, 'rgba(0,0,0,0.52)');
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = g;
        ctx.globalAlpha = 0.88;
        ctx.fill();
        ctx.globalAlpha = 1;
        // Crisp specular pill highlight
        ctx.fillStyle = 'rgba(255,255,255,0.72)';
        ctx.beginPath();
        ctx.ellipse(-r * 0.3, -r * 0.34, r * 0.28, r * 0.15, -Math.PI / 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.32)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }
    }
  }

  // SQUEEZE STRESS HEAT GLOW (proves visually ball is actively compressed right before bursting!)
  if (config.showStressGlow && b.squeezeStrain > 0.06) {
    const s = Math.min(1, b.squeezeStrain);
    ctx.strokeStyle = s > 0.65 ? '#ffffff' : '#fbbf24';
    ctx.lineWidth = 1.6 + s * 2.4;
    ctx.globalAlpha = 0.4 + s * 0.6;
    ctx.beginPath();
    ctx.arc(0, 0, r + 1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `rgba(255,255,255,${s * 0.55})`;
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  ctx.restore();

  // Optional Physics Debug Contact Normal Arrows (`D` key!)
  if (config.showDebugNormals && b.debugContacts.length > 0) {
    for (const ct of b.debugContacts) {
      ctx.save();
      ctx.strokeStyle = b.debugPinched ? '#ef4444' : '#22c55e';
      ctx.lineWidth = b.debugPinched ? 2.4 : 1.5;
      const len = 14 + ct.pen * 3;
      ctx.beginPath();
      ctx.moveTo(ct.cx, ct.cy);
      ctx.lineTo(ct.cx + ct.nx * len, ct.cy + ct.ny * len);
      ctx.stroke();
      ctx.fillStyle = ctx.strokeStyle;
      ctx.beginPath();
      ctx.arc(ct.cx, ct.cy, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    if (b.debugPinched) {
      ctx.save();
      ctx.fillStyle = '#fef08a';
      ctx.font = '700 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${Math.round(b.squeezeStrain * 100)}%`, b.x, b.y - r - 5);
      ctx.restore();
    }
  }
}

function drawParticle(ctx: CanvasRenderingContext2D, p: Particle) {
  const progress = p.life / p.maxLife;
  const fade = Math.max(0, 1 - progress);
  ctx.save();
  ctx.globalAlpha = p.alpha * fade;

  switch (p.kind) {
    case 'ring': {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1.2, (1 - progress) * 7);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'spark': {
      const sp = Math.hypot(p.vx, p.vy);
      const tail = Math.min(18, Math.max(4, sp * 0.032));
      const a = Math.atan2(p.vy, p.vx);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.size;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - Math.cos(a) * tail, p.y - Math.sin(a) * tail);
      ctx.stroke();
      break;
    }
    case 'confetti': {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size * 0.6, -p.size * 0.32, p.size * 1.2, p.size * 0.64);
      break;
    }
    case 'bubble': {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.arc(p.x - p.size * 0.3, p.y - p.size * 0.3, p.size * 0.22, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'smoke': {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'shard': {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(p.size, 0);
      ctx.lineTo(-p.size * 0.6, p.size * 0.55);
      ctx.lineTo(-p.size * 0.4, -p.size * 0.6);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'bolt': {
      drawHexBolt(ctx, p.x, p.y, p.size, p.angle);
      break;
    }
    case 'star': {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const rad = i % 2 === 0 ? p.size : p.size * 0.4;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'pixel': {
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
      break;
    }
    case 'laser': {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - Math.cos(p.angle) * p.size, p.y - Math.sin(p.angle) * p.size);
      ctx.stroke();
      break;
    }
    case 'splat': {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.6 + fade * 0.4), 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }
  ctx.restore();
}

export function renderSimulation(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  sim: PhysicsSimulation,
  assets: RenderAssets,
  dragLaunch?: { x: number; y: number; curX: number; curY: number } | null
): { cx: number; cy: number; worldScale: number } {
  const textures = getTextureBank(ctx);
  const { config, machineFrame: mf } = sim;

  const isSplit = config.splitScreenPreview;
  const cx = width * 0.5;
  const cy = isSplit ? height * 0.72 : height * 0.5;
  const minDim = isSplit ? Math.min(width, height * 0.56) : Math.min(width, height);
  // Fit arena + external hydraulic cylinder housings comfortably with crisp visual scale
  const worldSpan = (BASE_ARENA_RADIUS * config.arenaScale + 92) * 2;
  const worldScale = (minDim * 0.94) / worldSpan;

  ctx.save();
  // 1. Backdrop
  drawBackdrop(ctx, width, height, cx, cy, worldScale, config, textures, assets.backdropImage);

  // Split-screen upper half preview guide (authentic NexusBoxLab feature!)
  if (isSplit) {
    ctx.save();
    ctx.fillStyle = 'rgba(12, 16, 24, 0.78)';
    ctx.fillRect(0, 0, width, height * 0.44);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(0, height * 0.44);
    ctx.lineTo(width, height * 0.44);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(226,232,240,0.45)';
    ctx.font = '600 13px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BÖLÜNMÜŞ EKRAN — ÜST VİDEO ALANI', width * 0.5, height * 0.22);
    ctx.restore();
  }

  // 2. Transform into arena world space (with screen shake!)
  ctx.translate(cx + sim.shakeX * worldScale, cy + sim.shakeY * worldScale);
  ctx.scale(worldScale, worldScale);

  // 3. Recessed chamber floor (fades after shatter)
  if (sim.phase !== 'bursting') {
    drawArenaChamberFloor(ctx, sim, textures);
  } else {
    ctx.save();
    ctx.globalAlpha = Math.max(0.15, 0.55 - sim.burstTimer * 0.14);
    drawArenaChamberFloor(ctx, sim, textures);
    ctx.restore();
  }

  // 4. Background meshing gears (layer -1)
  for (const g of mf.gears) {
    if (g.layer < 0) drawSpurGear(ctx, g, textures);
  }

  // 5. External hydraulic cylinders & braided hoses (drawn beneath rams & frame flanges)
  for (const cyl of mf.cylinders) {
    drawHydraulicCylinder(ctx, cyl, textures, config.industrialDetail);
  }

  // 6. Layer 0 machine components (fixed anvil sticks, backing gears)
  for (const g of mf.gears) {
    if (g.layer === 0) drawSpurGear(ctx, g, textures);
  }
  for (const c of mf.capsules) {
    if ((c.layer ?? 1) === 0) {
      const covered = c.partRole === 'backplate' && mf.plates.some((pl) => pl.groupId === c.groupId);
      if (!covered) drawCapsuleIndustrial(ctx, c, config, textures, sim.elapsedSec);
    }
  }
  for (const pl of mf.plates) {
    if (pl.layer === 0) drawDecorativePlate(ctx, pl, config, textures, sim.elapsedSec);
  }

  // 7. Render ALL Balls! (Above floor/backing gears, below top hub caps so they feel truly seated inside the press!)
  const fastMode = sim.balls.length > 420;
  for (let i = 0; i < sim.balls.length; i++) {
    drawBall(ctx, sim.balls[i], config, assets.ballImage, fastMode);
  }

  // 8. Machine active jaws, hooks, arms & chamfered CNC plates (layered 1 -> 3 for interlocking scissor depth!)
  for (const layerIdx of [1, 2, 3]) {
    for (const c of mf.capsules) {
      if ((c.layer ?? 1) === layerIdx) {
        // Avoid double-drawing flat capsule rims directly behind plates if it's purely a hook arc backed by arc plate
        const coveredByPlate =
          (c.partRole === 'hook' ||
            c.partRole === 'platen' ||
            c.partRole === 'fork' ||
            c.partRole === 'pipe' ||
            c.partRole === 'jaw' ||
            c.partRole === 'backplate') &&
          mf.plates.some((pl) => pl.groupId === c.groupId);
        if (!coveredByPlate) {
          drawCapsuleIndustrial(ctx, c, config, textures, sim.elapsedSec);
        }
      }
    }
    for (const pl of mf.plates) {
      if (pl.layer === layerIdx) {
        drawDecorativePlate(ctx, pl, config, textures, sim.elapsedSec);
      }
    }
    for (const g of mf.gears) {
      if (g.layer === layerIdx) drawSpurGear(ctx, g, textures);
    }
  }

  // 9. Pivot pins & bronze bushings on top
  for (const pn of mf.pins) {
    drawPivotPin(ctx, pn);
  }

  // 10. Arena containment frame (either intact with cracks & stress heatmap, OR exploding rigid wall shards!)
  if (sim.phase !== 'bursting') {
    drawIntactArenaFrame(ctx, sim, textures);
  } else {
    for (const sh of sim.wallShards) {
      drawWallShard(ctx, sh, config, textures);
    }
  }

  // 11. Particles (sparks, confetti, shockwaves, steam, glass shards, flying hex bolts)
  for (let i = 0; i < sim.particles.length; i++) {
    drawParticle(ctx, sim.particles[i]);
  }

  // 12. Interactive ball-launch aim indicator when user drags on canvas
  if (dragLaunch) {
    ctx.save();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(dragLaunch.x, dragLaunch.y);
    ctx.lineTo(dragLaunch.curX, dragLaunch.curY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.35)';
    ctx.beginPath();
    ctx.arc(dragLaunch.x, dragLaunch.y, config.ballRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();

  // 13. Brief explosive shockwave flash screen pulse when platform shatters
  if (sim.burstFlash > 0.01) {
    ctx.save();
    ctx.fillStyle = `rgba(255, 240, 200, ${sim.burstFlash * 0.36})`;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // 13b. Soru kancası (Splitworks "2100'e ulaşacak mı?" / BimBall "Will it reach 1024?")
  if (!isSplit && config.showQuestion && config.questionText.trim()) {
    ctx.save();
    const qFont = Math.max(18, Math.min(40, width * 0.055));
    ctx.font = `700 ${qFont}px "Space Grotesk", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const qy = Math.max(18, cy - (BASE_ARENA_RADIUS * config.arenaScale + 108) * worldScale - qFont * 1.15);
    const label = `${config.questionText}  —  ${sim.balls.length.toLocaleString('tr-TR')} / ${config.questionTarget.toLocaleString('tr-TR')}`;
    ctx.fillStyle = 'rgba(0,0,0,0.68)';
    const qw = ctx.measureText(label).width;
    ctx.beginPath();
    ctx.roundRect(cx - qw * 0.5 - 14, qy - 8, qw + 28, qFont * 1.5, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(245,158,11,0.55)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(label, cx + 1, qy + 1);
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(label, cx, qy);
    ctx.restore();
  }

  // 14. Optional Video Overlay Title & Minimal Counter (for rendered TikTok/Reels/Shorts!)
  if (!isSplit && config.showTitle && config.titleText.trim()) {
    ctx.save();
    const fontSize = Math.max(16, Math.min(34, width * 0.048));
    ctx.font = `700 ${fontSize}px "Space Grotesk", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const ty = Math.max(22, cy - (BASE_ARENA_RADIUS * config.arenaScale + 104) * worldScale - fontSize * 1.1);
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillText(config.titleText, cx + 2, ty + 2);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(config.titleText, cx, ty);
    ctx.restore();
  }

  if (!isSplit && config.showCanvasCounter) {
    ctx.save();
    const badgeY = Math.min(height - 28, cy + (BASE_ARENA_RADIUS * config.arenaScale + config.arenaWallThickness + 46) * worldScale);
    const label =
      sim.phase === 'bursting'
        ? `💥 PATLADI!  •  ${sim.balls.length} TOP`
        : sim.phase === 'critical'
        ? `⚠ AŞIRI BASINÇ  •  ${sim.balls.length} TOP  (${Math.min(100, Math.round(sim.fillPercent))}%)`
        : `TOP: ${sim.balls.length}   •   DOLULUK: ${Math.min(100, Math.round(sim.fillPercent))}%`;

    ctx.font = '700 13px "JetBrains Mono", monospace';
    const tw = ctx.measureText(label).width;
    const padX = 14;
    const bh = 26;
    ctx.fillStyle =
      sim.phase === 'bursting'
        ? 'rgba(185, 28, 28, 0.88)'
        : sim.phase === 'critical'
        ? 'rgba(217, 119, 6, 0.9)'
        : 'rgba(9, 12, 18, 0.72)';
    ctx.beginPath();
    ctx.roundRect(cx - tw * 0.5 - padX, badgeY - bh * 0.5, tw + padX * 2, bh, 6);
    ctx.fill();
    ctx.strokeStyle =
      sim.phase === 'bursting'
        ? 'rgba(254, 202, 202, 0.65)'
        : sim.phase === 'critical'
        ? 'rgba(254, 240, 138, 0.7)'
        : 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, badgeY + 0.5);
    ctx.restore();
  }

  return { cx, cy, worldScale };
}
