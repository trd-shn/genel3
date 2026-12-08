import { Language, MachineMaterialId } from '../types/simulation';

const tex = {
  steel: loadTex('/textures/steel.jpg'),
  hazard: loadTex('/textures/hazard.jpg'),
  floor: loadTex('/textures/floor.jpg'),
};

function loadTex(src: string): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  const img = new Image();
  img.src = src;
  return img;
}

function ready(img: HTMLImageElement | null): img is HTMLImageElement {
  return !!img && img.complete && img.naturalWidth > 0;
}
import { CrusherSimulation, VIRTUAL_H, VIRTUAL_W } from './crusherPhysics';
import {
  BearingHubVisual,
  CapsuleArmVisual,
  CrankRodVisual,
  GearVisual,
  HydraulicCylinderVisual,
  PlatenPolygonVisual,
} from './machineDefinitions';

interface MaterialTheme {
  bodyDark: string;
  bodyMid: string;
  bodyLight: string;
  edgeHighlight: string;
  accent: string;
}

const MATERIAL_THEMES: Record<MachineMaterialId, MaterialTheme> = {
  signature_steel: {
    bodyDark: '#262d38',
    bodyMid: '#525f73',
    bodyLight: '#94a3b8',
    edgeHighlight: '#e2e8f0',
    accent: '#f59e0b',
  },
  hardened_carbon: {
    bodyDark: '#12151b',
    bodyMid: '#242a34',
    bodyLight: '#475569',
    edgeHighlight: '#64748b',
    accent: '#fb923c',
  },
  hazard_industrial: {
    bodyDark: '#451a03',
    bodyMid: '#b45309',
    bodyLight: '#fbbf24',
    edgeHighlight: '#fef3c7',
    accent: '#f59e0b',
  },
  hydraulic_red: {
    bodyDark: '#450a0a',
    bodyMid: '#b91c1c',
    bodyLight: '#f87171',
    edgeHighlight: '#fecaca',
    accent: '#ef4444',
  },
  chrome: {
    bodyDark: '#334155',
    bodyMid: '#94a3b8',
    bodyLight: '#f8fafc',
    edgeHighlight: '#ffffff',
    accent: '#38bdf8',
  },
  brass_copper: {
    bodyDark: '#422006',
    bodyMid: '#b45309',
    bodyLight: '#fcd34d',
    edgeHighlight: '#fef08a',
    accent: '#d97706',
  },
  neon_cyber: {
    bodyDark: '#0f172a',
    bodyMid: '#1e1b4b',
    bodyLight: '#38bdf8',
    edgeHighlight: '#a5f3fc',
    accent: '#22d3ee',
  },
  granite: {
    bodyDark: '#1c1917',
    bodyMid: '#44403c',
    bodyLight: '#78716c',
    edgeHighlight: '#d6d3d1',
    accent: '#a8a29e',
  },
  crystal: {
    bodyDark: '#083344',
    bodyMid: '#0e7490',
    bodyLight: '#67e8f9',
    edgeHighlight: '#ecfeff',
    accent: '#22d3ee',
  },
};

export function renderCrusherSimulation(
  ctx: CanvasRenderingContext2D,
  sim: CrusherSimulation,
  lang: Language
) {
  const { config, telemetry } = sim;
  const theme = MATERIAL_THEMES[config.machineMaterial] || MATERIAL_THEMES.signature_steel;

  ctx.save();

  // 1. Industrial Floor & Machined Backplate
  const bgGrad = ctx.createRadialGradient(sim.cx, sim.cy, 40, sim.cx, sim.cy, 520);
  bgGrad.addColorStop(0, '#131924');
  bgGrad.addColorStop(0.55, '#0c1017');
  bgGrad.addColorStop(1, '#06080c');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, VIRTUAL_W, VIRTUAL_H);
  if (ready(tex.floor)) {
    ctx.save();
    ctx.globalAlpha = 0.28;
    const pat = ctx.createPattern(tex.floor, 'repeat');
    if (pat) {
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, VIRTUAL_W, VIRTUAL_H);
    }
    ctx.restore();
  }

  // Subtle CNC coordinate floor grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.05)';
  ctx.lineWidth = 1;
  const gridStep = 36;
  ctx.beginPath();
  for (let x = 0; x <= VIRTUAL_W; x += gridStep) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, VIRTUAL_H);
  }
  for (let y = 0; y <= VIRTUAL_H; y += gridStep) {
    ctx.moveTo(0, y);
    ctx.lineTo(VIRTUAL_W, y);
  }
  ctx.stroke();

  // Apply screen shake + machine recoil
  const shakeX = (Math.random() - 0.5) * sim.screenShake + sim.frameRecoilX;
  const shakeY = (Math.random() - 0.5) * sim.screenShake + sim.frameRecoilY;
  ctx.translate(shakeX, shakeY);

  // 2. Industrial Mounting Subframe / Bedplate behind Arena
  drawIndustrialSubframe(ctx, sim, telemetry.platformIntegrity);

  // 3. Color Takeover Territory Grid (if in Takeover mode)
  if (sim.takeoverGrid) {
    const g = sim.takeoverGrid;
    const teamHex = ['#ef4444', '#3b82f6', '#f59e0b', '#10b981'];
    for (let r = 0; r < g.rows; r++) {
      for (let c = 0; c < g.cols; c++) {
        const team = g.cells[r * g.cols + c];
        ctx.fillStyle = teamHex[team] || '#334155';
        ctx.fillRect(
          g.originX + c * g.tileSize,
          g.originY + r * g.tileSize,
          g.tileSize + 0.5,
          g.tileSize + 0.5
        );
      }
    }
    // Grid border lines
    ctx.strokeStyle = 'rgba(0,0,0,0.16)';
    ctx.lineWidth = 0.7;
    ctx.strokeRect(g.originX, g.originY, g.cols * g.tileSize, g.rows * g.tileSize);

    // Spinning C in every corner (from bimball.com Color Takeover)
    if (config.takeoverCornerC) {
      const cornerCoords = [
        { x: g.originX + 28, y: g.originY + 28, cellIdx: 0 },
        { x: g.originX + g.cols * g.tileSize - 28, y: g.originY + 28, cellIdx: g.cols - 1 },
        { x: g.originX + 28, y: g.originY + g.rows * g.tileSize - 28, cellIdx: (g.rows - 1) * g.cols },
        { x: g.originX + g.cols * g.tileSize - 28, y: g.originY + g.rows * g.tileSize - 28, cellIdx: g.rows * g.cols - 1 },
      ];
      cornerCoords.forEach((cc, idx) => {
        const owner = g.cells[cc.cellIdx] ?? 0;
        const spin = sim.simTime * 2.2 * (idx % 2 === 0 ? 1 : -1);
        ctx.save();
        ctx.translate(cc.x, cc.y);
        ctx.rotate(spin);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, 16, 0.45, Math.PI * 2 - 0.45);
        ctx.stroke();
        ctx.strokeStyle = teamHex[owner] || '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.restore();
      });
    }
  }

  // 4. Arena Containment Ring / Frame (if intact)
  if (!telemetry.platformExploded) {
    drawContainmentFrame(ctx, sim, theme);
  } else {
    // Draw ghost outline of broken platform
    ctx.save();
    ctx.setLineDash([8, 8]);
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.25)';
    ctx.lineWidth = 2;
    traceArenaPath(ctx, sim);
    ctx.stroke();
    ctx.restore();
  }

  // 5. Doubler Gems (BimBall Ring Doubler)
  for (const gem of sim.gems) {
    ctx.save();
    ctx.translate(gem.x, gem.y);
    ctx.rotate(gem.angle);
    const pulse = 1 + Math.sin(gem.pulse) * 0.14;
    ctx.scale(pulse, pulse);
    ctx.shadowColor = `hsl(${gem.hue}, 95%, 62%)`;
    ctx.shadowBlur = 14;
    ctx.fillStyle = `hsl(${gem.hue}, 90%, 62%)`;
    ctx.beginPath();
    ctx.moveTo(0, -gem.r);
    ctx.lineTo(gem.r * 0.75, 0);
    ctx.lineTo(0, gem.r);
    ctx.lineTo(-gem.r * 0.75, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  // 6. Render Industrial Machine Parts (Behind & Active Layer)
  if (!telemetry.platformExploded && !sim.isTakeoverMode() && !sim.isDoublerMode() && !sim.isGrowingMode()) {
    // Pass A: Hydraulic Cylinders & Crank Rods
    for (const v of sim.machineFrame.visuals) {
      if (v.type === 'hydraulic_cylinder') drawHydraulicCylinder(ctx, v, theme);
      else if (v.type === 'crank_rod') drawCrankRod(ctx, v, theme);
    }
    // Pass B: Gears & Structural Arms & Platens
    for (const v of sim.machineFrame.visuals) {
      if (v.type === 'spur_gear') drawSpurGear(ctx, v, theme);
      else if (v.type === 'steel_arm') drawSteelArm(ctx, v, theme);
      else if (v.type === 'steel_polygon') drawSteelPolygon(ctx, v, theme);
    }
    // Pass C: Bearing Hubs & Hex Bolts on top
    for (const v of sim.machineFrame.visuals) {
      if (v.type === 'bearing_hub') drawBearingHub(ctx, v, theme);
    }
  }

  // 7. Render Balls (with trails & real squash-stretch during pinch!)
  drawBalls(ctx, sim);

  // 8. Flying Wall Shards (on Platform Explosion)
  for (const ws of sim.wallShards) {
    ctx.save();
    ctx.translate(ws.x, ws.y);
    ctx.rotate(ws.angle);
    ctx.strokeStyle = ws.color;
    ctx.lineWidth = 12;
    ctx.lineCap = 'square';
    ctx.beginPath();
    ctx.moveTo(ws.ax, ws.ay);
    ctx.lineTo(ws.bx, ws.by);
    ctx.stroke();
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // 9. Particles & Shockwaves
  for (const p of sim.particles) {
    const alpha = Math.max(0, 1 - p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.fillStyle = p.color;
    if (p.kind === 'confetti') {
      ctx.fillRect(-p.r, -p.r * 0.55, p.r * 2, p.r * 1.1);
    } else if (p.kind === 'shrapnel') {
      ctx.beginPath();
      ctx.moveTo(-p.r, -p.r);
      ctx.lineTo(p.r * 1.4, 0);
      ctx.lineTo(-p.r * 0.5, p.r);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(0, 0, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  for (const sw of sim.shockwaves) {
    const alpha = Math.max(0, 1 - sw.life / sw.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = sw.lineWidth * alpha;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 10. Optional Pinch Inspector Overlay (visual proof of 2-sided pinch rule!)
  if (config.showPinchInspector && !telemetry.platformExploded) {
    for (const pd of sim.pinchDebugs) {
      ctx.save();
      ctx.strokeStyle = pd.strain > 0.7 ? '#ef4444' : '#fbbf24';
      ctx.lineWidth = 2;
      // Normal 1 arrow
      ctx.beginPath();
      ctx.moveTo(pd.x - pd.n1x * 22, pd.y - pd.n1y * 22);
      ctx.lineTo(pd.x, pd.y);
      ctx.stroke();
      // Normal 2 arrow
      ctx.beginPath();
      ctx.moveTo(pd.x - pd.n2x * 22, pd.y - pd.n2y * 22);
      ctx.lineTo(pd.x, pd.y);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(pd.x, pd.y, 13, 0, Math.PI * 2 * Math.min(1, pd.strain));
      ctx.stroke();
      ctx.restore();
    }
  }

  ctx.restore();

  // 11. Viral HUD Overlay (Titles, Live Counter, Pressure Strip, Explosion Verdict)
  if (!config.splitScreenPreview) {
    drawOverlayHUD(ctx, sim, lang);
  } else {
    // Split screen guide divider at bottom 42%
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(0, VIRTUAL_H * 0.62, VIRTUAL_W, VIRTUAL_H * 0.38);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, VIRTUAL_H * 0.62);
    ctx.lineTo(VIRTUAL_W, VIRTUAL_H * 0.62);
    ctx.stroke();
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 14px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      lang === 'tr' ? 'BÖLÜNMÜŞ EKRAN ALT VİDEO ALANI (9:16)' : 'SPLIT-SCREEN SECONDARY VIDEO SLOT (9:16)',
      VIRTUAL_W / 2,
      VIRTUAL_H * 0.81
    );
    ctx.restore();
  }
}

function drawIndustrialSubframe(ctx: CanvasRenderingContext2D, sim: CrusherSimulation, integrity: number) {
  const r = sim.currentArenaRadius + 28;
  ctx.save();
  // Heavy octagonal mounting chassis behind the containment ring
  ctx.fillStyle = '#11161f';
  ctx.strokeStyle = integrity < 35 ? '#ef4444' : '#263142';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = sim.cx + Math.cos(a) * r;
    const y = sim.cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 8 heavy corner bolts & strain warning LEDs
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const bx = sim.cx + Math.cos(a) * (r - 12);
    const by = sim.cy + Math.sin(a) * (r - 12);
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(bx, by, 5, 0, Math.PI * 2);
    ctx.fill();
    // LED indicator
    const ledColor =
      integrity <= 0
        ? '#ef4444'
        : integrity < 45
        ? Math.sin(sim.simTime * 18 + i) > 0
          ? '#ef4444'
          : '#7f1d1d'
        : integrity < 78
        ? '#f59e0b'
        : '#0ea5e9';
    ctx.fillStyle = ledColor;
    ctx.beginPath();
    ctx.arc(sim.cx + Math.cos(a) * (r - 24), sim.cy + Math.sin(a) * (r - 24), 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function traceArenaPath(ctx: CanvasRenderingContext2D, sim: CrusherSimulation) {
  ctx.beginPath();
  if (sim.arena.isCircle) {
    ctx.arc(sim.cx, sim.cy, sim.currentArenaRadius, 0, Math.PI * 2);
  } else {
    const v = sim.arena.vertices;
    for (let i = 0; i < v.length; i++) {
      if (i === 0) ctx.moveTo(v[i].x, v[i].y);
      else ctx.lineTo(v[i].x, v[i].y);
    }
    ctx.closePath();
  }
}

function drawContainmentFrame(
  ctx: CanvasRenderingContext2D,
  sim: CrusherSimulation,
  theme: MaterialTheme
) {
  const integrity = sim.telemetry.platformIntegrity;
  const bulge = integrity < 70 ? Math.sin(sim.simTime * 35) * ((70 - integrity) / 70) * 2.2 : 0;

  ctx.save();
  if (bulge !== 0) {
    ctx.translate(sim.cx, sim.cy);
    const sc = 1 + Math.abs(bulge) * 0.008;
    ctx.scale(sc, sc);
    ctx.translate(-sim.cx, -sim.cy);
  }

  // Dark inner chamber floor
  ctx.fillStyle = 'rgba(7, 10, 15, 0.85)';
  traceArenaPath(ctx, sim);
  ctx.fill();

  // Outer thick industrial flange ring
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 18;
  traceArenaPath(ctx, sim);
  ctx.stroke();

  // Machined metallic bevel ring
  const grad = ctx.createLinearGradient(
    sim.cx - sim.currentArenaRadius,
    sim.cy - sim.currentArenaRadius,
    sim.cx + sim.currentArenaRadius,
    sim.cy + sim.currentArenaRadius
  );
  grad.addColorStop(0, theme.bodyLight);
  grad.addColorStop(0.5, theme.bodyMid);
  grad.addColorStop(1, theme.bodyDark);
  ctx.strokeStyle = integrity < 35 ? '#ef4444' : grad;
  ctx.lineWidth = 10;
  traceArenaPath(ctx, sim);
  ctx.stroke();

  // Crisp inner hardened wear-liner
  ctx.strokeStyle = integrity < 45 ? '#f97316' : theme.edgeHighlight;
  ctx.lineWidth = 2;
  traceArenaPath(ctx, sim);
  ctx.stroke();

  // Progressive glowing structural stress cracks when packing saturates!
  for (const crack of sim.stressCracks) {
    ctx.strokeStyle = `rgba(251, 146, 60, ${0.45 + crack.severity * 0.55})`;
    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = 10 * crack.severity;
    ctx.lineWidth = 1.5 + crack.severity * 2.2;
    ctx.beginPath();
    ctx.moveTo(crack.x1, crack.y1);
    ctx.lineTo(crack.mx, crack.my);
    ctx.lineTo(crack.x2, crack.y2);
    ctx.stroke();
  }

  ctx.restore();
}

function drawHydraulicCylinder(
  ctx: CanvasRenderingContext2D,
  v: HydraulicCylinderVisual,
  theme: MaterialTheme
) {
  const dx = v.headX - v.mountX;
  const dy = v.headY - v.mountY;
  const len = Math.hypot(dx, dy) || 1;
  const ang = Math.atan2(dy, dx);
  const barrelLen = Math.min(len * 0.58, 125);

  ctx.save();
  ctx.translate(v.mountX, v.mountY);
  ctx.rotate(ang);

  // Braided flexible hydraulic hose
  if (v.hasHose) {
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(12, -v.boreWidth * 0.5);
    ctx.bezierCurveTo(-15, -v.boreWidth * 1.1, -30, 10, -10, v.boreWidth * 0.65);
    ctx.stroke();
    // Brass fitting
    ctx.fillStyle = '#d97706';
    ctx.fillRect(8, -v.boreWidth * 0.6, 10, 8);
  }

  // Chrome piston rod
  const rodGrad = ctx.createLinearGradient(0, -v.rodWidth / 2, 0, v.rodWidth / 2);
  rodGrad.addColorStop(0, '#475569');
  rodGrad.addColorStop(0.32, '#f8fafc');
  rodGrad.addColorStop(0.55, '#cbd5e1');
  rodGrad.addColorStop(1, '#1e293b');
  ctx.fillStyle = rodGrad;
  ctx.fillRect(barrelLen * 0.5, -v.rodWidth / 2, Math.max(8, len - barrelLen * 0.5), v.rodWidth);

  // Heavy cylinder barrel
  const barrelGrad = ctx.createLinearGradient(0, -v.boreWidth / 2, 0, v.boreWidth / 2);
  barrelGrad.addColorStop(0, theme.bodyDark);
  barrelGrad.addColorStop(0.35, theme.bodyLight);
  barrelGrad.addColorStop(0.7, theme.bodyMid);
  barrelGrad.addColorStop(1, '#0f172a');
  ctx.fillStyle = barrelGrad;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.fillRect(0, -v.boreWidth / 2, barrelLen, v.boreWidth);
  ctx.strokeRect(0, -v.boreWidth / 2, barrelLen, v.boreWidth);

  // Cooling fins / collar rings on barrel
  ctx.fillStyle = '#0f172a';
  for (let x = 14; x < barrelLen - 16; x += 14) {
    ctx.fillRect(x, -v.boreWidth / 2 - 1, 3, v.boreWidth + 2);
  }

  // Bronze wiper seal collar at barrel nose
  ctx.fillStyle = '#d97706';
  ctx.fillRect(barrelLen - 8, -v.boreWidth * 0.44, 10, v.boreWidth * 0.88);

  // Rear clevis mount pin
  ctx.fillStyle = '#475569';
  ctx.beginPath();
  ctx.arc(0, 0, v.boreWidth * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(0, 0, v.boreWidth * 0.16, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawSpurGear(ctx: CanvasRenderingContext2D, v: GearVisual, theme: MaterialTheme) {
  ctx.save();
  ctx.translate(v.x, v.y);
  ctx.rotate(v.angle);

  const outerR = v.pitchRadius + 10;
  const rootR = v.pitchRadius - 8;
  const step = (Math.PI * 2) / v.teeth;

  // Gear tooth profile
  const grad = ctx.createRadialGradient(0, 0, v.hubRadius, 0, 0, outerR);
  grad.addColorStop(0, theme.bodyLight);
  grad.addColorStop(0.7, theme.bodyMid);
  grad.addColorStop(1, theme.bodyDark);

  ctx.fillStyle = grad;
  ctx.strokeStyle = theme.edgeHighlight;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < v.teeth; i++) {
    const a = i * step;
    const a1 = a - step * 0.32;
    const a2 = a - step * 0.16;
    const a3 = a + step * 0.16;
    const a4 = a + step * 0.32;
    if (i === 0) ctx.moveTo(Math.cos(a1) * rootR, Math.sin(a1) * rootR);
    else ctx.lineTo(Math.cos(a1) * rootR, Math.sin(a1) * rootR);
    ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    ctx.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
    ctx.lineTo(Math.cos(a4) * rootR, Math.sin(a4) * rootR);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Machined lightening cutouts
  ctx.fillStyle = '#0c1017';
  const holeDist = (v.hubRadius + rootR) * 0.52;
  const holeR = Math.max(4, (rootR - v.hubRadius) * 0.24);
  for (let i = 0; i < 5; i++) {
    const ha = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(ha) * holeDist, Math.sin(ha) * holeDist, holeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = theme.bodyDark;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  ctx.restore();
}

function drawBearingHub(ctx: CanvasRenderingContext2D, v: BearingHubVisual, theme: MaterialTheme) {
  ctx.save();
  ctx.translate(v.x, v.y);
  ctx.rotate(v.angle);

  ctx.fillStyle = theme.bodyDark;
  ctx.strokeStyle = theme.edgeHighlight;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, v.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Inner race
  ctx.fillStyle = theme.bodyMid;
  ctx.beginPath();
  ctx.arc(0, 0, v.radius * 0.55, 0, Math.PI * 2);
  ctx.fill();

  // Bolts around flange
  const bolts = v.bolts || 6;
  ctx.fillStyle = '#cbd5e1';
  for (let i = 0; i < bolts; i++) {
    const ba = (i / bolts) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(ba) * v.radius * 0.76, Math.sin(ba) * v.radius * 0.76, Math.max(1.8, v.radius * 0.11), 0, Math.PI * 2);
    ctx.fill();
  }

  // Keyway center shaft
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.arc(0, 0, v.radius * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCrankRod(ctx: CanvasRenderingContext2D, v: CrankRodVisual, theme: MaterialTheme) {
  ctx.save();
  // Connecting rod I-beam
  ctx.strokeStyle = theme.bodyLight;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(v.pinX, v.pinY);
  ctx.lineTo(v.pistonX, v.pistonY);
  ctx.stroke();

  ctx.strokeStyle = theme.bodyDark;
  ctx.lineWidth = 4;
  ctx.stroke();

  // Brass crank pin & wrist pin
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.arc(v.pinX, v.pinY, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(v.pistonX, v.pistonY, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSteelArm(ctx: CanvasRenderingContext2D, v: CapsuleArmVisual, theme: MaterialTheme) {
  ctx.save();
  ctx.lineCap = 'round';

  // Cast shadow
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = v.thickness * 2 + 4;
  ctx.beginPath();
  ctx.moveTo(v.ax + 2, v.ay + 4);
  ctx.lineTo(v.bx + 2, v.by + 4);
  ctx.stroke();

  // Metallic gradient along normal
  const dx = v.bx - v.ax;
  const dy = v.by - v.ay;
  const len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * v.thickness;
  const ny = (dx / len) * v.thickness;
  const mx = (v.ax + v.bx) * 0.5;
  const my = (v.ay + v.by) * 0.5;

  const grad = ctx.createLinearGradient(mx - nx, my - ny, mx + nx, my + ny);
  grad.addColorStop(0, theme.bodyDark);
  grad.addColorStop(0.35, theme.bodyLight);
  grad.addColorStop(0.65, theme.bodyMid);
  grad.addColorStop(1, theme.bodyDark);

  if (v.glowColor) {
    ctx.shadowColor = v.glowColor;
    ctx.shadowBlur = 12;
  }

  ctx.strokeStyle = grad;
  ctx.lineWidth = v.thickness * 2;
  ctx.beginPath();
  ctx.moveTo(v.ax, v.ay);
  ctx.lineTo(v.bx, v.by);
  ctx.stroke();

  // Center ridge bevel highlight
  ctx.shadowBlur = 0;
  ctx.strokeStyle = v.glowColor || theme.edgeHighlight;
  ctx.globalAlpha = 0.48;
  ctx.lineWidth = Math.max(1.5, v.thickness * 0.32);
  ctx.beginPath();
  ctx.moveTo(v.ax, v.ay);
  ctx.lineTo(v.bx, v.by);
  ctx.stroke();

  // Hazard wear-tip accent
  if (v.hazardTip) {
    ctx.globalAlpha = 1;
    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.arc(v.bx, v.by, v.thickness * 0.46, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSteelPolygon(ctx: CanvasRenderingContext2D, v: PlatenPolygonVisual, theme: MaterialTheme) {
  if (v.points.length < 3) return;
  ctx.save();

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of v.points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }

  const grad = ctx.createLinearGradient(minX, minY, maxX, maxY);
  grad.addColorStop(0, theme.bodyLight);
  grad.addColorStop(0.45, theme.bodyMid);
  grad.addColorStop(1, theme.bodyDark);

  ctx.beginPath();
  for (let i = 0; i < v.points.length; i++) {
    if (i === 0) ctx.moveTo(v.points[i].x, v.points[i].y);
    else ctx.lineTo(v.points[i].x, v.points[i].y);
  }
  ctx.closePath();

  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 10;
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.shadowBlur = 0;
  if (ready(tex.steel)) {
    ctx.save();
    ctx.clip();
    ctx.globalAlpha = 0.42;
    const steelPat = ctx.createPattern(tex.steel, 'repeat');
    if (steelPat) {
      ctx.fillStyle = steelPat;
      ctx.fillRect(minX - 8, minY - 8, maxX - minX + 16, maxY - minY + 16);
    }
    ctx.restore();
  }

  // Clip hazard stripes inside platen!
  if (v.hazardStripes) {
    ctx.save();
    ctx.clip();
    if (ready(tex.hazard)) {
      ctx.globalAlpha = 0.72;
      const pat = ctx.createPattern(tex.hazard, 'repeat');
      if (pat) {
        ctx.fillStyle = pat;
        ctx.fillRect(minX - 20, minY - 20, maxX - minX + 40, maxY - minY + 40);
      }
    }
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = 'rgba(245, 158, 11, 0.25)';
    const span = maxX - minX + (maxY - minY);
    for (let s = -span; s < span; s += 20) {
      ctx.beginPath();
      ctx.moveTo(minX + s, minY);
      ctx.lineTo(minX + s + 10, minY);
      ctx.lineTo(minX + s - (maxY - minY) + 10, maxY);
      ctx.lineTo(minX + s - (maxY - minY), maxY);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Beveled edge
  ctx.strokeStyle = v.isBeveledBlade ? '#f8fafc' : theme.edgeHighlight;
  ctx.lineWidth = v.isBeveledBlade ? 2.5 : 1.6;
  ctx.stroke();
  ctx.restore();
}

function drawBalls(ctx: CanvasRenderingContext2D, sim: CrusherSimulation) {
  const style = sim.config.ballStyle;
  const showTrails = sim.config.showTrails;
  const balls = sim.balls;

  // Trails
  if (showTrails) {
    for (const b of balls) {
      if (b.trail.length < 2) continue;
      ctx.save();
      ctx.strokeStyle = b.color;
      ctx.lineCap = 'round';
      for (let i = 1; i < b.trail.length; i++) {
        ctx.globalAlpha = (i / b.trail.length) * 0.38;
        ctx.lineWidth = b.r * 1.4 * (i / b.trail.length);
        ctx.beginPath();
        ctx.moveTo(b.trail[i - 1].x, b.trail[i - 1].y);
        ctx.lineTo(b.trail[i].x, b.trail[i].y);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // High-performance batched path vs shaded balls based on count
  const simplified = balls.length > 900;

  for (let i = 0; i < balls.length; i++) {
    const b = balls[i];
    ctx.save();
    ctx.translate(b.x, b.y);

    // Physical squash along pinch compression axis!
    if (b.squashAmount > 0.015) {
      const pinchAng = Math.atan2(b.squashY, b.squashX);
      ctx.rotate(pinchAng);
      ctx.scale(1 - b.squashAmount, 1 + b.squashAmount * 0.65);
      ctx.rotate(-pinchAng);
    }

    if (simplified) {
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(0, 0, b.r, 0, Math.PI * 2);
      ctx.fill();
      if (style === 'chrome_bearing' || style === 'glossy') {
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.arc(-b.r * 0.28, -b.r * 0.28, b.r * 0.28, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (style === 'chrome_bearing') {
      const grad = ctx.createRadialGradient(-b.r * 0.3, -b.r * 0.35, b.r * 0.1, 0, 0, b.r);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.35, '#cbd5e1');
      grad.addColorStop(0.75, '#475569');
      grad.addColorStop(1, '#0f172a');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, b.r, 0, Math.PI * 2);
      ctx.fill();
    } else if (style === 'neon' || style === 'plasma') {
      ctx.shadowColor = b.color;
      ctx.shadowBlur = style === 'plasma' ? 14 : 9;
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(0, 0, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, b.r * 0.42, 0, Math.PI * 2);
      ctx.fill();
    } else if (style === 'glass') {
      ctx.fillStyle = b.color;
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.arc(0, 0, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.95;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.arc(-b.r * 0.32, -b.r * 0.32, b.r * 0.22, 0, Math.PI * 2);
      ctx.fill();
    } else if (style === 'pixel') {
      ctx.fillStyle = b.color;
      ctx.fillRect(-b.r * 0.88, -b.r * 0.88, b.r * 1.76, b.r * 1.76);
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 1;
      ctx.strokeRect(-b.r * 0.88, -b.r * 0.88, b.r * 1.76, b.r * 1.76);
    } else if (style === 'matte') {
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(0, 0, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();
    } else {
      // glossy default
      const grad = ctx.createRadialGradient(-b.r * 0.32, -b.r * 0.32, b.r * 0.1, 0, 0, b.r);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.28, b.color);
      grad.addColorStop(1, '#090d14');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, b.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Pinch warning rim glow while being actively squeezed
    if (b.pinchStrain > 0.18) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, b.r + 1.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
}

function drawOverlayHUD(ctx: CanvasRenderingContext2D, sim: CrusherSimulation, lang: Language) {
  const { config, telemetry } = sim;

  ctx.save();
  // Top viral hook banner
  if (config.titleLine1) {
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 24px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 10;
  ctx.fillText(config.titleLine1, VIRTUAL_W / 2, 72);
  ctx.shadowBlur = 0;
  ctx.font = '700 11px "JetBrains Mono", monospace';
  ctx.fillStyle = '#34d399';
  ctx.fillText(
    lang === 'tr' ? 'SIKIŞMADAN PATLAMAZ · ÇİFT YÜZEY KURALI' : 'NO POP WITHOUT A REAL PINCH',
    VIRTUAL_W / 2,
    48
  );
  }
  if (config.titleLine2) {
    ctx.fillStyle = '#fbbf24';
    ctx.font = '700 17px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(config.titleLine2, VIRTUAL_W / 2, 102);
  }

  // Live Counter + Goal Progress Badge
  if (config.showCounter) {
    const countLabel = sim.isTakeoverMode()
      ? `${telemetry.crushCount} ${lang === 'tr' ? 'KARE ELE GEÇİRİLDİ' : 'TILES CAPTURED'}`
      : `${telemetry.ballCount.toLocaleString()} / ${config.targetGoal.toLocaleString()}`;

    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.strokeStyle = telemetry.platformExploded ? '#ef4444' : '#334155';
    ctx.lineWidth = 1.5;
    const pillW = 240;
    const pillH = 38;
    const px = VIRTUAL_W / 2 - pillW / 2;
    const py = 122;
    ctx.beginPath();
    ctx.roundRect(px, py, pillW, pillH, 8);
    ctx.fill();
    ctx.stroke();

    // Fill progress bar inside counter pill
    const pct = Math.min(1, telemetry.ballCount / Math.max(1, config.targetGoal));
    ctx.fillStyle = telemetry.platformExploded ? 'rgba(239, 68, 68, 0.32)' : 'rgba(245, 158, 11, 0.25)';
    ctx.fillRect(px + 2, py + 2, (pillW - 4) * pct, pillH - 4);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 16px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(countLabel, VIRTUAL_W / 2, py + 24);
  }

  // Timer & Packing Stress bar at bottom of arena
  if (config.showTimer) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    const stressPct = Math.round(Math.min(100, telemetry.packingRatio * 100));
    ctx.fillText(
      `T+${telemetry.elapsedTime.toFixed(1)}s  ·  ${lang === 'tr' ? 'DOLULUK' : 'PACK'}: ${stressPct}%  ·  ${Math.round(telemetry.wallPressureMPa)} MPa`,
      VIRTUAL_W / 2,
      VIRTUAL_H - 120
    );
  }

  // Takeover live team percentage bar
  if (sim.isTakeoverMode() && telemetry.teamShares) {
    const barW = 360;
    const barH = 14;
    const bx = VIRTUAL_W / 2 - barW / 2;
    const by = VIRTUAL_H - 155;
    let curX = bx;
    for (const ts of telemetry.teamShares) {
      const w = (ts.pct / 100) * barW;
      ctx.fillStyle = ts.color;
      ctx.fillRect(curX, by, w, barH);
      curX += w;
    }
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx, by, barW, barH);
  }

  // Platform Explosion Banner
  if (telemetry.platformExploded) {
    const delta = config.targetGoal - (telemetry.explosionBallCount || telemetry.ballCount);
    const deltaText =
      sim.isTakeoverMode() && telemetry.winnerTeam
        ? `${telemetry.winnerTeam.toUpperCase()} ${lang === 'tr' ? 'KAZANDI!' : 'WINS!'}`
        : delta > 0
        ? lang === 'tr'
          ? `PLATFORM PATLADI · ${telemetry.explosionBallCount?.toLocaleString()} TOP (${delta} KALA!)`
          : `PLATFORM SHATTERED · ${telemetry.explosionBallCount?.toLocaleString()} BALLS (${delta} SHORT!)`
        : lang === 'tr'
        ? `PLATFORM PATLADI · ${telemetry.explosionBallCount?.toLocaleString()} TOP!`
        : `PLATFORM SHATTERED · ${telemetry.explosionBallCount?.toLocaleString()} BALLS!`;

    ctx.fillStyle = 'rgba(127, 29, 29, 0.9)';
    ctx.strokeStyle = '#f87171';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(VIRTUAL_W / 2 - 215, VIRTUAL_H - 96, 430, 42, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fef2f2';
    ctx.font = '800 14px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(deltaText, VIRTUAL_W / 2, VIRTUAL_H - 70);
  }

  // Watermark
  if (config.showWatermark && config.watermarkText) {
    ctx.fillStyle = 'rgba(226, 232, 240, 0.45)';
    ctx.font = '600 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(config.watermarkText, VIRTUAL_W / 2, VIRTUAL_H - 26);
  }

  ctx.restore();
}
