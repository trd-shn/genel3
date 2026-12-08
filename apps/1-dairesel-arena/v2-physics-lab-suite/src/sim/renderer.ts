import { getMachineMeta, getRamStyle } from './catalog';
import { BASE_ARENA_RADIUS, PhysicsWorld } from './physics';
import { getTextureBank, TextureBank } from './textures';
import {
  ArcBodyVisual,
  Ball,
  GearVisual,
  GuideRailVisual,
  HoseVisual,
  Particle,
  PistonVisual,
  PivotCapVisual,
  PolygonPlateVisual,
  RamStyleMeta,
  Vec2,
} from './types';

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function getStylePattern(bank: TextureBank, pattern: RamStyleMeta['pattern']): CanvasPattern | null {
  switch (pattern) {
    case 'steel':
      return bank.steel;
    case 'cast':
      return bank.cast;
    case 'carbon':
      return bank.carbon;
    case 'granite':
      return bank.granite;
    case 'wood':
      return bank.wood;
    case 'hazard':
      return bank.hazard;
    default:
      return null;
  }
}

export class IndustrialRenderer {
  private ballImg: HTMLImageElement | null = null;
  private ballImgSrc: string | null = null;
  private bgImg: HTMLImageElement | null = null;
  private bgImgSrc: string | null = null;

  /** Compute active world-to-canvas transform so canvas clicks map accurately into simulation coords */
  public getViewportTransform(
    canvasW: number,
    canvasH: number,
    world: PhysicsWorld
  ): { cx: number; cy: number; scale: number } {
    const padRadius = BASE_ARENA_RADIUS * (world.config.showHydraulics ? 1.54 : 1.24);
    const minDim = Math.min(canvasW * 0.94, canvasH * 0.9);
    const scale = minDim / (padRadius * 2);
    return {
      cx: canvasW * 0.5,
      cy: canvasH * 0.5 + (world.config.showHookBanner ? canvasH * 0.045 : world.config.videoTitle ? canvasH * 0.03 : 0),
      scale: world.config.showHookBanner ? scale * 0.94 : scale,
    };
  }

  private syncImages(world: PhysicsWorld) {
    const bSrc = world.config.customBallImage;
    if (bSrc !== this.ballImgSrc) {
      this.ballImgSrc = bSrc;
      if (bSrc) {
        const img = new Image();
        img.src = bSrc;
        this.ballImg = img;
      } else {
        this.ballImg = null;
      }
    }
    const bgSrc = world.config.customBackdropImage;
    if (bgSrc !== this.bgImgSrc) {
      this.bgImgSrc = bgSrc;
      if (bgSrc) {
        const img = new Image();
        img.src = bgSrc;
        this.bgImg = img;
      } else {
        this.bgImg = null;
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D, cssW: number, cssH: number, world: PhysicsWorld, timeNow: number) {
    this.syncImages(world);
    const bank = getTextureBank(ctx);
    const cfg = world.config;
    const ramStyle = getRamStyle(cfg.ramStyle);
    const arenaStyle = getRamStyle(cfg.arenaStyle);
    const mf = world.machineFrame;
    const R = world.arena.radius;

    ctx.save();

    // 1. Industrial workshop backdrop
    this.drawBackdrop(ctx, cssW, cssH, world, bank);

    // 2. Camera transform with authentic impact recoil shake
    const { cx, cy, scale } = this.getViewportTransform(cssW, cssH, world);
    const shakeMag = world.cameraShake + (world.stressLevel > 0.65 && !world.breached ? (world.stressLevel - 0.65) * 4.5 : 0);
    const sx = shakeMag > 0.05 ? (Math.random() - 0.5) * 2 * shakeMag * scale : 0;
    const sy = shakeMag > 0.05 ? (Math.random() - 0.5) * 2 * shakeMag * scale : 0;

    ctx.save();
    ctx.translate(cx + sx, cy + sy);
    ctx.scale(scale, scale);

    // 3. Recessed machine test-bay mounting bed & subtle overhead spotlight pool
    this.drawWorkshopMountingBed(ctx, R, world);

    // 4. Arena interior cavity floor (machined recessed drum with circular sweep wear marks)
    if (!world.breached) {
      this.drawArenaFloor(ctx, world, bank);
    } else {
      // Faint scorched blast ring on workshop floor after chamber shatters!
      this.drawScorchMark(ctx, R);
    }

    // 5. Rear external braided hydraulic hoses & mounting stanchions
    if (cfg.showHydraulics) {
      for (const hose of mf.hoses) {
        if (hose.layer !== 'front') this.drawHydraulicHose(ctx, hose);
      }
      for (const piston of mf.pistons) {
        this.drawHydraulicPiston(ctx, piston, ramStyle, bank);
      }
    }

    // 6. Linear chrome guide rails & pillow-block carriages
    for (const rail of mf.rails) {
      this.drawGuideRail(ctx, rail);
    }

    // 7. Background gears & backing plates
    for (const plate of mf.plates) {
      if (plate.layer === 'back') this.drawPlate(ctx, plate, ramStyle, bank, cfg.showHazardStripes, world.slamFlash);
    }
    for (const gear of mf.gears) {
      if (gear.layer !== 'front') this.drawGear(ctx, gear, bank);
    }

    // 8. Soft ambient ball shadows + Bouncing / Squashing Balls!
    this.drawBalls(ctx, world, bank, timeNow);

    // 9. Main moving forged-steel machine plates & curved sickle arcs
    for (const plate of mf.plates) {
      if (plate.layer !== 'back' && plate.layer !== 'front') {
        this.drawPlate(ctx, plate, ramStyle, bank, cfg.showHazardStripes, world.slamFlash);
      }
    }
    for (const arc of mf.arcs) {
      this.drawArcBody(ctx, arc, ramStyle, bank, cfg.showHazardStripes, world.slamFlash);
    }
    for (const plate of mf.plates) {
      if (plate.layer === 'front') {
        this.drawPlate(ctx, plate, ramStyle, bank, cfg.showHazardStripes, world.slamFlash);
      }
    }

    // 10. Front gears & grease-sealed pivot bearing caps with status LEDs
    for (const gear of mf.gears) {
      if (gear.layer === 'front') this.drawGear(ctx, gear, bank);
    }
    for (const pivot of mf.pivots) {
      this.drawPivotCap(ctx, pivot, ramStyle, timeNow);
    }

    if (cfg.showHydraulics) {
      for (const hose of mf.hoses) {
        if (hose.layer === 'front') this.drawHydraulicHose(ctx, hose);
      }
    }

    // 11. Heavy bolted industrial Arena Containment Flange OR Shattered Flying Steel Chunks!
    if (!world.breached) {
      this.drawArenaFlange(ctx, world, arenaStyle, bank, timeNow);
    } else {
      this.drawWallChunks(ctx, world, arenaStyle, bank);
    }

    // 12. Shockwaves & Crush VFX Particles (sparks, steam, rivets, confetti, plasma, etc.)
    this.drawShockwaves(ctx, world);
    this.drawParticles(ctx, world.particles);

    // 13. Optional True Pinch Vector Inspection Overlay
    if (cfg.showPinchOverlay && !world.breached) {
      this.drawPinchOverlay(ctx, world.balls);
    }

    ctx.restore(); // end world transform

    // 14. Brief white-amber blast flash vignette on explosion or heavy jaw slam
    if (world.flashAlpha > 0.01) {
      const fg = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.max(cssW, cssH) * 0.72);
      fg.addColorStop(0, `rgba(255, 245, 210, ${world.flashAlpha * 0.78})`);
      fg.addColorStop(0.55, `rgba(245, 158, 11, ${world.flashAlpha * 0.35})`);
      fg.addColorStop(1, `rgba(239, 68, 68, ${world.flashAlpha * 0.14})`);
      ctx.fillStyle = fg;
      ctx.fillRect(0, 0, cssW, cssH);
    }

    // 15. Subtle red overpressure strobe vignette when integrity is critically low!
    if (!world.breached && world.stressLevel > 0.72) {
      const pulse = (Math.sin(timeNow * 14) * 0.5 + 0.5) * ((world.stressLevel - 0.72) / 0.28);
      const vg = ctx.createRadialGradient(cx, cy, Math.min(cssW, cssH) * 0.25, cx, cy, Math.max(cssW, cssH) * 0.72);
      vg.addColorStop(0, 'rgba(239, 68, 68, 0)');
      vg.addColorStop(1, `rgba(220, 38, 38, ${pulse * 0.26})`);
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, cssW, cssH);
    }

    // 16. Corner physical Bourdon Analog Pressure Gauge (mounted right into workshop frame)
    if (cfg.showAnalogGauge && cssW >= 280) {
      this.drawAnalogGauge(ctx, cssW, cssH, world, timeNow);
    }

    // 17. Splitworks viral hook question + live target counter (Rule 10!) OR simple video title
    if (cfg.showHookBanner) {
      this.drawSplitworksHook(ctx, cssW, cssH, world);
    } else if (cfg.videoTitle.trim().length > 0) {
      this.drawVideoTitle(ctx, cssW, cssH, cfg.videoTitle.trim());
    }

    // 17b. Optional channel watermark stamp at lower edge of video frame
    if (cfg.channelWatermark.trim().length > 0) {
      this.drawChannelWatermark(ctx, cssW, cssH, cfg.channelWatermark.trim(), cfg.useSeed ? cfg.seed : null);
    }

    // 18. Crisp industrial breach banner stamp right after explosion
    if (world.breached && !cfg.showHookBanner) {
      this.drawBreachStamp(ctx, cssW, cssH, world);
    }

    ctx.restore();
  }

  private drawBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number, world: PhysicsWorld, bank: TextureBank) {
    const mode = world.config.backdrop;
    if (mode === 'custom-image' && this.bgImg && this.bgImg.complete && this.bgImg.naturalWidth > 0) {
      const iw = this.bgImg.naturalWidth;
      const ih = this.bgImg.naturalHeight;
      const sc = Math.max(w / iw, h / ih);
      ctx.drawImage(this.bgImg, (w - iw * sc) * 0.5, (h - ih * sc) * 0.5, iw * sc, ih * sc);
      ctx.fillStyle = 'rgba(8, 10, 14, 0.36)';
      ctx.fillRect(0, 0, w, h);
      return;
    }

    if (mode === 'studio-black') {
      ctx.fillStyle = '#050608';
      ctx.fillRect(0, 0, w, h);
      return;
    }

    if (mode === 'blueprint-cnc') {
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
      bg.addColorStop(0, '#0f2540');
      bg.addColorStop(1, '#071222');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
      ctx.lineWidth = 1;
      const step = 32;
      ctx.beginPath();
      for (let x = (w * 0.5) % step; x < w; x += step) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
      }
      for (let y = (h * 0.5) % step; y < h; y += step) {
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();
      return;
    }

    if (mode === 'diamond-plate' && bank.diamondPlate) {
      ctx.fillStyle = bank.diamondPlate;
      ctx.fillRect(0, 0, w, h);
    } else if (mode === 'concrete-bay' && bank.concrete) {
      ctx.fillStyle = bank.concrete;
      ctx.fillRect(0, 0, w, h);
    } else if (mode === 'foundry-dark') {
      const g = ctx.createRadialGradient(w * 0.5, h * 0.38, 10, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
      g.addColorStop(0, '#271b16');
      g.addColorStop(0.55, '#130e0d');
      g.addColorStop(1, '#080606');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      if (bank.cast) {
        ctx.fillStyle = bank.cast;
        ctx.fillRect(0, 0, w, h);
      }
    } else {
      // Default: 'workshop-steel' — moody overhead-lit CNC hydraulic test cell
      const g = ctx.createRadialGradient(w * 0.5, h * 0.36, 12, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
      g.addColorStop(0, '#212834');
      g.addColorStop(0.5, '#12161e');
      g.addColorStop(1, '#080a0e');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      // Subtle machined floor plate seams
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.028)';
      ctx.lineWidth = 1;
      const gStep = 64;
      ctx.beginPath();
      for (let x = (w * 0.5) % gStep; x < w; x += gStep) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
      }
      for (let y = (h * 0.5) % gStep; y < h; y += gStep) {
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();

      if (bank.steel) {
        ctx.save();
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = bank.steel;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }
    }

    // Overhead directional factory spotlight & perimeter vignette for strong 3D depth
    const vig = ctx.createRadialGradient(w * 0.5, h * 0.44, Math.min(w, h) * 0.14, w * 0.5, h * 0.5, Math.max(w, h) * 0.74);
    vig.addColorStop(0, 'rgba(220, 232, 255, 0.055)');
    vig.addColorStop(0.52, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(0, 0, 0, 0.62)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }

  private drawWorkshopMountingBed(ctx: CanvasRenderingContext2D, R: number, world: PhysicsWorld) {
    if (world.config.backdrop === 'studio-black') return;

    // Precision laser-etched outer calibration ring around the heavy rig
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.09)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([6, 10]);
    ctx.beginPath();
    ctx.arc(0, 0, R * 1.28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Degree tick marks every 15°
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.beginPath();
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const r0 = R * 1.25;
      const r1 = R * (i % 6 === 0 ? 1.33 : 1.29);
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    }
    ctx.stroke();

    // 4 heavy structural floor mounting gusset feet behind the ring
    if (world.config.showHydraulics) {
      const feet = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
      for (const a of feet) {
        ctx.save();
        ctx.rotate(a);
        ctx.fillStyle = '#151921';
        ctx.strokeStyle = '#2d3645';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(R * 0.92, -22, R * 0.29, 44, 5);
        ctx.fill();
        ctx.stroke();
        this.drawHexBolt(ctx, R * 1.13, -11, 5.2, '#64748b');
        this.drawHexBolt(ctx, R * 1.13, 11, 5.2, '#64748b');
        ctx.restore();
      }
    }
    ctx.restore();
  }

  private drawArenaFloor(ctx: CanvasRenderingContext2D, world: PhysicsWorld, bank: TextureBank) {
    const pts = world.arena.innerPoints;
    const R = world.arena.radius;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();

    // Recessed dark machined drum cavity so colorful balls pop with huge contrast!
    const g = ctx.createRadialGradient(-R * 0.15, -R * 0.2, R * 0.05, 0, 0, R * 1.05);
    if (world.config.backdrop === 'studio-black') {
      g.addColorStop(0, '#090b0f');
      g.addColorStop(1, '#030406');
    } else {
      g.addColorStop(0, '#131720');
      g.addColorStop(0.75, '#0b0e14');
      g.addColorStop(1, '#06080b');
    }
    ctx.fillStyle = g;
    ctx.fill();

    ctx.clip();

    if (world.config.backdrop !== 'studio-black') {
      // Subtle cast iron grain
      if (bank.cast) {
        ctx.globalAlpha = 0.45;
        ctx.fillStyle = bank.cast;
        ctx.fillRect(-R * 1.3, -R * 1.3, R * 2.6, R * 2.6);
        ctx.globalAlpha = 1;
      }

      // Authentic concentric machined sweep wear rings inside drum floor
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.028)';
      ctx.lineWidth = 1;
      for (let rad = R * 0.22; rad < R * 0.95; rad += R * 0.18) {
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Faint crosshairs etched in center of anvil floor
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.07)';
      ctx.beginPath();
      ctx.moveTo(-R * 0.9, 0);
      ctx.lineTo(R * 0.9, 0);
      ctx.moveTo(0, -R * 0.9);
      ctx.lineTo(0, R * 0.9);
      ctx.stroke();
    }

    // Subtle inner wall ambient occlusion shadow ring
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.72)';
    ctx.lineWidth = 22;
    ctx.stroke();

    // Subtle thermal warning inner glow when chamber pressure spikes
    if (world.stressLevel > 0.35) {
      const a = (world.stressLevel - 0.35) * 0.38;
      ctx.strokeStyle = world.stressLevel > 0.75 ? `rgba(239, 68, 68, ${a})` : `rgba(245, 158, 11, ${a * 0.8})`;
      ctx.lineWidth = 14 + world.stressLevel * 18;
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawScorchMark(ctx: CanvasRenderingContext2D, R: number) {
    ctx.save();
    const g = ctx.createRadialGradient(0, 0, R * 0.55, 0, 0, R * 1.35);
    g.addColorStop(0, 'rgba(10, 12, 16, 0.75)');
    g.addColorStop(0.68, 'rgba(35, 18, 8, 0.45)');
    g.addColorStop(0.82, 'rgba(0, 0, 0, 0.65)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, R * 1.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawHydraulicHose(ctx: CanvasRenderingContext2D, h: HoseVisual) {
    const mx = (h.x1 + h.x2) * 0.5;
    const my = (h.y1 + h.y2) * 0.5 + h.sag;
    const w = h.width ?? 6;

    ctx.save();
    ctx.lineCap = 'round';
    // Drop shadow
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = w + 4;
    ctx.beginPath();
    ctx.moveTo(h.x1 + 3, h.y1 + 5);
    ctx.quadraticCurveTo(mx + 3, my + 6, h.x2 + 3, h.y2 + 5);
    ctx.stroke();

    // Outer dark braided neoprene hose
    ctx.strokeStyle = '#181c22';
    ctx.lineWidth = w + 1.5;
    ctx.beginPath();
    ctx.moveTo(h.x1, h.y1);
    ctx.quadraticCurveTo(mx, my, h.x2, h.y2);
    ctx.stroke();

    // Braided steel sheen thread pattern
    ctx.strokeStyle = '#3b4454';
    ctx.lineWidth = w * 0.62;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(h.x1, h.y1);
    ctx.quadraticCurveTo(mx, my, h.x2, h.y2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Top specular highlight filament
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(h.x1, h.y1 - 1);
    ctx.quadraticCurveTo(mx, my - 1.5, h.x2, h.y2 - 1);
    ctx.stroke();

    // Machined brass hex flare fittings at both ends
    for (const [fx, fy] of [
      [h.x1, h.y1],
      [h.x2, h.y2],
    ]) {
      ctx.fillStyle = '#c28c2c';
      ctx.strokeStyle = '#4a3107';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(fx, fy, w * 0.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(fx - 1.2, fy - 1.2, w * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawHydraulicPiston(ctx: CanvasRenderingContext2D, p: PistonVisual, style: RamStyleMeta, bank: TextureBank) {
    const dx = p.headX - p.baseX;
    const dy = p.headY - p.baseY;
    const dist = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);
    const bLen = Math.min(p.barrelLength, Math.max(12, dist - 4));

    ctx.save();
    ctx.translate(p.baseX, p.baseY);
    ctx.rotate(angle);

    // Shadow under cylinder & rod
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, -p.barrelRadius + 5, bLen + 4, p.barrelRadius * 2);
    ctx.fillRect(bLen, -p.rodRadius + 4, Math.max(0, dist - bLen), p.rodRadius * 2);

    // 1. Gleaming mirror-chrome telescoping piston rod
    if (dist > bLen - 2) {
      const rodGrad = ctx.createLinearGradient(0, -p.rodRadius, 0, p.rodRadius);
      rodGrad.addColorStop(0, '#3a424f');
      rodGrad.addColorStop(0.22, '#cbd5e1');
      rodGrad.addColorStop(0.38, '#ffffff');
      rodGrad.addColorStop(0.55, '#94a3b8');
      rodGrad.addColorStop(0.82, '#272d38');
      rodGrad.addColorStop(1, '#475569');
      ctx.fillStyle = rodGrad;
      ctx.fillRect(bLen - 4, -p.rodRadius, dist - bLen + 6, p.rodRadius * 2);
      ctx.strokeStyle = 'rgba(15,23,42,0.7)';
      ctx.lineWidth = 1;
      ctx.strokeRect(bLen - 4, -p.rodRadius, dist - bLen + 6, p.rodRadius * 2);
    }

    // 2. Heavy cast-iron hydraulic cylinder barrel
    const barGrad = ctx.createLinearGradient(0, -p.barrelRadius, 0, p.barrelRadius);
    barGrad.addColorStop(0, style.dark);
    barGrad.addColorStop(0.24, style.light);
    barGrad.addColorStop(0.45, style.base);
    barGrad.addColorStop(0.85, '#13171e');
    barGrad.addColorStop(1, style.dark);

    ctx.fillStyle = barGrad;
    ctx.beginPath();
    ctx.roundRect(-8, -p.barrelRadius, bLen + 8, p.barrelRadius * 2, 4);
    ctx.fill();

    if (bank.cast) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(-8, -p.barrelRadius, bLen + 8, p.barrelRadius * 2, 4);
      ctx.clip();
      ctx.fillStyle = bank.cast;
      ctx.fillRect(-8, -p.barrelRadius, bLen + 8, p.barrelRadius * 2);
      ctx.restore();
    }

    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-4, -p.barrelRadius + 2.5);
    ctx.lineTo(bLen - 2, -p.barrelRadius + 2.5);
    ctx.stroke();

    ctx.strokeStyle = '#090b0f';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-8, -p.barrelRadius, bLen + 8, p.barrelRadius * 2, 4);
    ctx.stroke();

    // Cooling ribs / structural tie-rings along barrel
    const ribs = p.ribs ?? 0;
    for (let r = 1; r <= ribs; r++) {
      const rx = (bLen * r) / (ribs + 1);
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(rx - 2.5, -p.barrelRadius - 1.5, 5, p.barrelRadius * 2 + 3);
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(rx - 1, -p.barrelRadius - 1, 1.5, p.barrelRadius * 2 + 2);
    }

    // End rear anchor cap & front gland collar with wiper seal
    if (p.hasFlange) {
      // Rear flange plate
      ctx.fillStyle = '#262d38';
      ctx.strokeStyle = '#0a0c10';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-14, -p.barrelRadius * 1.28, 12, p.barrelRadius * 2.56, 3);
      ctx.fill();
      ctx.stroke();

      // Front bolted gland collar
      ctx.fillStyle = '#333c4b';
      ctx.beginPath();
      ctx.roundRect(bLen - 10, -p.barrelRadius * 1.18, 13, p.barrelRadius * 2.36, 2);
      ctx.fill();
      ctx.stroke();

      // Black nitrile rubber dust wiper seal gripping chrome rod
      ctx.fillStyle = '#0f1217';
      ctx.fillRect(bLen + 2, -p.rodRadius * 1.24, 7, p.rodRadius * 2.48);

      // Brass pressure relief valve port on barrel flank
      ctx.fillStyle = '#d49b2a';
      ctx.fillRect(bLen * 0.25, -p.barrelRadius - 5, 9, 5);
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(bLen * 0.25 + 2, -p.barrelRadius - 4, 2, 3);

      // Collar bolts
      if (p.barrelRadius > 18) {
        this.drawHexBolt(ctx, bLen - 3.5, -p.barrelRadius * 0.86, 3.2, '#cbd5e1');
        this.drawHexBolt(ctx, bLen - 3.5, p.barrelRadius * 0.86, 3.2, '#cbd5e1');
      }
    }

    ctx.restore();
  }

  private drawGuideRail(ctx: CanvasRenderingContext2D, r: GuideRailVisual) {
    const dx = r.x2 - r.x1;
    const dy = r.y2 - r.y1;
    const len = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);
    const hw = r.width * 0.5;

    ctx.save();
    ctx.translate(r.x1, r.y1);
    ctx.rotate(ang);

    const g = ctx.createLinearGradient(0, -hw, 0, hw);
    g.addColorStop(0, '#1e242d');
    g.addColorStop(0.28, '#94a3b8');
    g.addColorStop(0.45, '#e2e8f0');
    g.addColorStop(0.78, '#334155');
    g.addColorStop(1, '#0f131a');
    ctx.fillStyle = g;
    ctx.fillRect(0, -hw, len, r.width);
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 1;
    ctx.strokeRect(0, -hw, len, r.width);

    // Sliding ball-bearing pillow-block carriages
    if (r.carriagePositions) {
      for (const t of r.carriagePositions) {
        const cx = t * len;
        ctx.fillStyle = '#2d3543';
        ctx.strokeStyle = '#090b0f';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(cx - 14, -hw * 1.9, 28, r.width * 1.9, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(cx - 11, -hw * 1.45, 22, 2.5);
        this.drawHexBolt(ctx, cx - 7, 0, 2.4, '#cbd5e1');
        this.drawHexBolt(ctx, cx + 7, 0, 2.4, '#cbd5e1');
      }
    }
    ctx.restore();
  }

  private drawGear(ctx: CanvasRenderingContext2D, g: GearVisual, bank: TextureBank) {
    const { x, y, radius, teeth, angle, tone = 'steel', spokes = 0 } = g;
    const outerR = radius;
    const rootR = radius * 0.83;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    // Drop shadow
    ctx.save();
    ctx.translate(3, 5);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.arc(0, 0, rootR + 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Involute-style trapezoidal gear tooth profile
    ctx.beginPath();
    const step = (Math.PI * 2) / teeth;
    for (let i = 0; i < teeth; i++) {
      const a0 = i * step;
      const a1 = a0 + step * 0.18;
      const a2 = a0 + step * 0.34;
      const a3 = a0 + step * 0.62;
      const a4 = a0 + step * 0.78;
      if (i === 0) ctx.moveTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
      else ctx.lineTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
      ctx.lineTo(Math.cos(a1) * rootR, Math.sin(a1) * rootR);
      ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
      ctx.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
      ctx.lineTo(Math.cos(a4) * rootR, Math.sin(a4) * rootR);
    }
    ctx.closePath();

    const grad = ctx.createRadialGradient(-outerR * 0.25, -outerR * 0.25, outerR * 0.08, 0, 0, outerR);
    if (tone === 'bronze') {
      grad.addColorStop(0, '#e0ac68');
      grad.addColorStop(0.55, '#9d6a2e');
      grad.addColorStop(1, '#4c300f');
    } else if (tone === 'dark') {
      grad.addColorStop(0, '#4c5563');
      grad.addColorStop(0.6, '#272c35');
      grad.addColorStop(1, '#12151b');
    } else {
      grad.addColorStop(0, '#cbd5e1');
      grad.addColorStop(0.55, '#6c7788');
      grad.addColorStop(1, '#2b313c');
    }
    ctx.fillStyle = grad;
    ctx.fill();

    if (bank.steel) {
      ctx.save();
      ctx.clip();
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = bank.steel;
      ctx.fillRect(-outerR, -outerR, outerR * 2, outerR * 2);
      ctx.restore();
    }

    ctx.strokeStyle = 'rgba(0,0,0,0.68)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Recessed machined inner web
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, rootR * 0.84, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.arc(0, 0, rootR * 0.78, 0, Math.PI * 2);
    ctx.fill();

    // Drilled circular lightening holes (classic heavy industrial spur gear look!)
    if (spokes > 0 && rootR > 22) {
      const holeRing = rootR * 0.52;
      const holeR = Math.min(rootR * 0.2, (Math.PI * holeRing) / (spokes * 1.6));
      for (let s = 0; s < spokes; s++) {
        const a = (s / spokes) * Math.PI * 2;
        const hx = Math.cos(a) * holeRing;
        const hy = Math.sin(a) * holeRing;
        ctx.fillStyle = '#0c0f14';
        ctx.beginPath();
        ctx.arc(hx, hy, holeR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.18)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  private drawPlate(
    ctx: CanvasRenderingContext2D,
    plate: PolygonPlateVisual,
    style: RamStyleMeta,
    bank: TextureBank,
    showHazard: boolean,
    slamFlash: number
  ) {
    const pts = plate.points;
    if (pts.length < 3) return;

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }

    const trace = () => {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
    };

    ctx.save();

    // Heavy realistic contact shadow on chamber floor
    ctx.save();
    ctx.translate(4, 7);
    trace();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    ctx.fill();
    ctx.restore();

    // Optional neon bloom for neon styles
    if (style.neonGlow) {
      ctx.shadowColor = style.neonGlow;
      ctx.shadowBlur = 18;
    }

    // Directional metallic gradient across plate bounds
    const grad = ctx.createLinearGradient(minX, minY, maxX, maxY);
    if (plate.tint === 'chrome') {
      grad.addColorStop(0, '#e2e8f0');
      grad.addColorStop(0.32, '#ffffff');
      grad.addColorStop(0.65, '#8a96a8');
      grad.addColorStop(1, '#39414f');
    } else if (plate.tint === 'dark') {
      grad.addColorStop(0, '#3b424f');
      grad.addColorStop(0.5, '#222730');
      grad.addColorStop(1, '#0f1217');
    } else if (plate.tint === 'secondary') {
      grad.addColorStop(0, style.base);
      grad.addColorStop(0.42, style.light);
      grad.addColorStop(0.85, style.dark);
      grad.addColorStop(1, '#0e1116');
    } else {
      grad.addColorStop(0, style.light);
      grad.addColorStop(0.38, style.base);
      grad.addColorStop(0.88, style.dark);
      grad.addColorStop(1, '#0f1318');
    }

    trace();
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.shadowBlur = 0;

    // Clipped internal surface textures, bevels, OSHA hazard bands & stencil codes
    ctx.save();
    trace();
    ctx.clip();

    const pat = plate.tint === 'chrome' ? bank.steel : getStylePattern(bank, style.pattern);
    if (pat) {
      ctx.globalAlpha = style.pattern === 'hazard' ? 0.92 : 0.72;
      ctx.fillStyle = pat;
      ctx.fillRect(minX - 4, minY - 4, maxX - minX + 8, maxY - minY + 8);
      ctx.globalAlpha = 1;
    }

    if (style.glassy) {
      const gg = ctx.createLinearGradient(minX, minY, maxX, maxY);
      gg.addColorStop(0, 'rgba(255,255,255,0.45)');
      gg.addColorStop(0.45, 'rgba(255,255,255,0.05)');
      gg.addColorStop(0.55, 'rgba(255,255,255,0.28)');
      gg.addColorStop(1, 'rgba(0,0,0,0.18)');
      ctx.fillStyle = gg;
      ctx.fillRect(minX, minY, maxX - minX, maxY - minY);
    }

    // Worn yellow-black OSHA safety hazard strips along designated flank edges
    if (showHazard && plate.hazardEdgeIndices && bank.hazardSmall && style.pattern !== 'hazard' && !style.neonGlow) {
      ctx.strokeStyle = bank.hazardSmall;
      ctx.lineWidth = 11;
      for (const idx of plate.hazardEdgeIndices) {
        const a = pts[idx % pts.length];
        const b = pts[(idx + 1) % pts.length];
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }

    // Subtle specular chamfer inner rim (top-left bright, bottom-right shaded)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 3.2;
    ctx.save();
    ctx.translate(1.2, 1.2);
    trace();
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.lineWidth = 3;
    ctx.save();
    ctx.translate(-1.2, -1.2);
    trace();
    ctx.stroke();
    ctx.restore();

    // Industrial stamped serial stencil (e.g. '500 TON PRESS', '400T-L')
    if (plate.label && maxX - minX > 44 && maxY - minY > 24) {
      const cx = (minX + maxX) * 0.5;
      const cy = (minY + maxY) * 0.5;
      ctx.save();
      ctx.translate(cx, cy);
      if (maxY - minY > (maxX - minX) * 1.6) ctx.rotate(-Math.PI * 0.5);
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
      ctx.fillText(plate.label, 1, 1);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.fillText(plate.label, 0, 0);
      ctx.restore();
    }

    ctx.restore(); // end clip

    // Crisp outer machined edge stroke
    trace();
    ctx.strokeStyle = style.neonGlow ? style.edge : 'rgba(10, 13, 18, 0.9)';
    ctx.lineWidth = style.neonGlow ? 2.2 : 1.7;
    ctx.stroke();

    // Hardened gleaming chrome striker face edges (glows hot on jaw lock slam!)
    if (plate.strikerEdgeIndices) {
      for (const idx of plate.strikerEdgeIndices) {
        const a = pts[idx % pts.length];
        const b = pts[(idx + 1) % pts.length];
        ctx.strokeStyle = slamFlash > 0.15 ? `rgba(255, 240, 185, ${0.65 + slamFlash * 0.35})` : style.edge;
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }

    // Rivets & Hex Bolts
    if (plate.bolts) {
      for (const b of plate.bolts) {
        this.drawHexBolt(ctx, b.x, b.y, 4.1, style.bolt);
      }
    }

    ctx.restore();
  }

  private drawArcBody(
    ctx: CanvasRenderingContext2D,
    arc: ArcBodyVisual,
    style: RamStyleMeta,
    bank: TextureBank,
    showHazard: boolean,
    slamFlash: number
  ) {
    const { cx, cy, radius, thickness, startAngle, endAngle } = arc;
    const hw = thickness * 0.5;
    const rOut = radius + hw;
    const rIn = Math.max(2, radius - hw);

    const traceArc = () => {
      ctx.beginPath();
      ctx.arc(cx, cy, rOut, startAngle, endAngle, false);
      ctx.arc(cx + Math.cos(endAngle) * radius, cy + Math.sin(endAngle) * radius, hw, endAngle, endAngle + Math.PI, false);
      ctx.arc(cx, cy, rIn, endAngle, startAngle, true);
      ctx.arc(cx + Math.cos(startAngle) * radius, cy + Math.sin(startAngle) * radius, hw, startAngle + Math.PI, startAngle + Math.PI * 2, false);
      ctx.closePath();
    };

    ctx.save();

    // Contact shadow
    ctx.save();
    ctx.translate(4, 7);
    traceArc();
    ctx.fillStyle = 'rgba(0,0,0,0.46)';
    ctx.fill();
    ctx.restore();

    if (style.neonGlow) {
      ctx.shadowColor = style.neonGlow;
      ctx.shadowBlur = 16;
    }

    const grad = ctx.createRadialGradient(cx - radius * 0.25, cy - radius * 0.25, rIn * 0.3, cx, cy, rOut);
    if (arc.tint === 'secondary') {
      grad.addColorStop(0, style.base);
      grad.addColorStop(0.55, style.light);
      grad.addColorStop(1, style.dark);
    } else {
      grad.addColorStop(0, style.light);
      grad.addColorStop(0.55, style.base);
      grad.addColorStop(1, style.dark);
    }

    traceArc();
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.shadowBlur = 0;

    // Clipped metal pattern & subtle hazard spine
    ctx.save();
    traceArc();
    ctx.clip();
    const pat = getStylePattern(bank, style.pattern);
    if (pat) {
      ctx.globalAlpha = style.pattern === 'hazard' ? 0.9 : 0.65;
      ctx.fillStyle = pat;
      ctx.fillRect(cx - rOut - 4, cy - rOut - 4, (rOut + 4) * 2, (rOut + 4) * 2);
      ctx.globalAlpha = 1;
    }
    if (showHazard && arc.hazard && bank.hazardSmall && !style.neonGlow && style.pattern !== 'hazard') {
      ctx.strokeStyle = bank.hazardSmall;
      ctx.lineWidth = hw * 0.58;
      ctx.beginPath();
      ctx.arc(cx, cy, radius + hw * 0.52, startAngle + 0.14, endAngle - 0.14, false);
      ctx.stroke();
    }
    ctx.restore();

    // Outer border
    traceArc();
    ctx.strokeStyle = style.neonGlow ? style.edge : 'rgba(8,10,14,0.9)';
    ctx.lineWidth = style.neonGlow ? 2 : 1.6;
    ctx.stroke();

    // Machined gleaming inner/outer hardened steel striker edge
    ctx.strokeStyle = slamFlash > 0.2 ? `rgba(255, 240, 190, ${0.65 + slamFlash * 0.35})` : style.edge;
    ctx.lineWidth = 2.4;
    if (arc.strikerSide === 'inner' || arc.strikerSide === 'both') {
      ctx.beginPath();
      ctx.arc(cx, cy, rIn + 1.2, startAngle + 0.05, endAngle - 0.05, false);
      ctx.stroke();
    }
    if (arc.strikerSide === 'outer' || arc.strikerSide === 'both') {
      ctx.beginPath();
      ctx.arc(cx, cy, rOut - 1.2, startAngle + 0.05, endAngle - 0.05, false);
      ctx.stroke();
    }

    // Perimeter rivets along curved hook spine
    const bc = arc.boltsCount ?? 0;
    for (let i = 1; i <= bc; i++) {
      const a = startAngle + ((endAngle - startAngle) * i) / (bc + 1);
      this.drawHexBolt(ctx, cx + Math.cos(a) * radius, cy + Math.sin(a) * radius, Math.min(3.8, hw * 0.34), style.bolt);
    }

    ctx.restore();
  }

  private drawPivotCap(ctx: CanvasRenderingContext2D, p: PivotCapVisual, style: RamStyleMeta, timeNow: number) {
    ctx.save();
    ctx.translate(p.x, p.y);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.arc(2, 3, p.radius + 1, 0, Math.PI * 2);
    ctx.fill();

    // Outer housing collar
    const g = ctx.createRadialGradient(-p.radius * 0.3, -p.radius * 0.3, p.radius * 0.1, 0, 0, p.radius);
    if (p.style === 'pin') {
      g.addColorStop(0, '#fde68a');
      g.addColorStop(0.55, '#b47b21');
      g.addColorStop(1, '#4a2f06');
    } else {
      g.addColorStop(0, '#94a3b8');
      g.addColorStop(0.5, '#3b4454');
      g.addColorStop(1, '#14181f');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#090b0f';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Inner bearing race
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius * 0.72, 0, Math.PI * 2);
    ctx.stroke();

    // Rotating socket bolt circle
    const bCount = p.bolts ?? 0;
    if (bCount > 0) {
      ctx.save();
      ctx.rotate(p.angle);
      for (let i = 0; i < bCount; i++) {
        const a = (i / bCount) * Math.PI * 2;
        this.drawHexBolt(ctx, Math.cos(a) * p.radius * 0.54, Math.sin(a) * p.radius * 0.54, Math.max(2, p.radius * 0.13), style.bolt);
      }
      ctx.restore();
    }

    // Center cap or active status LED lamp
    if (p.ledColor) {
      const pulse = 0.8 + Math.sin(timeNow * 8) * 0.2;
      ctx.fillStyle = '#0c0f14';
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.shadowColor = p.ledColor;
      ctx.shadowBlur = 12 * pulse;
      ctx.fillStyle = p.ledColor;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 0.19, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath();
      ctx.arc(-p.radius * 0.06, -p.radius * 0.06, p.radius * 0.06, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.style !== 'pin') {
      ctx.fillStyle = '#c28b2c';
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawHexBolt(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
    // Washer recess
    ctx.fillStyle = 'rgba(0,0,0,0.52)';
    ctx.beginPath();
    ctx.arc(x + 0.6, y + 0.8, r * 1.18, 0, Math.PI * 2);
    ctx.fill();

    // 6-sided hex head
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // Specular crown dot
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.arc(x - r * 0.24, y - r * 0.24, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawBalls(ctx: CanvasRenderingContext2D, world: PhysicsWorld, bank: TextureBank, timeNow: number) {
    const balls = world.balls;
    const style = world.config.ballStyle;
    const n = balls.length;
    const fastMode = n > 650; // Keeps 1,200+ balls locked at silky 60 FPS!

    // Batch light drop shadows for grounded 3D weight (skip at ultra-high density for crisp speed)
    if (!fastMode) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const b = balls[i];
        const r = b.r * b.popIn;
        ctx.moveTo(b.x + 2.5 + r, b.y + 3.5);
        ctx.arc(b.x + 2.5, b.y + 3.5, r, 0, Math.PI * 2);
      }
      ctx.fill();
    }

    const customReady = style === 'custom-image' && this.ballImg && this.ballImg.complete && this.ballImg.naturalWidth > 0;

    for (let i = 0; i < n; i++) {
      const b = balls[i];
      const r = b.r * b.popIn;
      const isSquashed = b.squashRatio < 0.985;

      ctx.save();
      ctx.translate(b.x, b.y);

      // REAL-TIME VOLUME-CONSERVING PINCH SQUASH DEFORMATION!
      if (isSquashed) {
        ctx.rotate(b.squashAxis);
        const sx = clamp(b.squashRatio, 0.34, 1.0);
        const sy = Math.min(1.48, 1 / Math.sqrt(sx));
        ctx.scale(sx, sy);
        ctx.rotate(-b.squashAxis);
      }

      if (customReady && this.ballImg) {
        ctx.save();
        ctx.rotate(b.rotation * 0.45);
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(this.ballImg, -r, -r, r * 2, r * 2);
        ctx.restore();
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
      } else if (style === 'pixel') {
        const q = Math.max(2.5, r * 0.36);
        ctx.fillStyle = b.color;
        ctx.fillRect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7);
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.fillRect(-r * 0.6, -r * 0.6, q, q);
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(-r * 0.85, r * 0.48, r * 1.7, q * 0.8);
        ctx.strokeStyle = '#090b0f';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7);
      } else if (style === 'matte' || fastMode) {
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.34)';
        ctx.beginPath();
        ctx.arc(-r * 0.3, -r * 0.3, r * 0.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.42)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
      } else if (style === 'steel-bearing' || style === 'chrome' || style === 'gold') {
        const g = ctx.createRadialGradient(-r * 0.34, -r * 0.36, r * 0.06, 0, 0, r);
        if (style === 'gold') {
          g.addColorStop(0, '#fffbeb');
          g.addColorStop(0.28, '#fde047');
          g.addColorStop(0.68, '#b45309');
          g.addColorStop(1, '#451a03');
        } else if (style === 'chrome') {
          g.addColorStop(0, '#ffffff');
          g.addColorStop(0.26, '#e2e8f0');
          g.addColorStop(0.55, b.color);
          g.addColorStop(0.86, '#1e293b');
          g.addColorStop(1, '#64748b');
        } else {
          // Machined steel ball-bearing tinted slightly by color palette
          g.addColorStop(0, '#ffffff');
          g.addColorStop(0.32, '#cbd5e1');
          g.addColorStop(0.68, '#475569');
          g.addColorStop(1, '#0f172a');
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();

        if (style === 'steel-bearing') {
          ctx.globalAlpha = 0.26;
          ctx.fillStyle = b.color;
          ctx.fill();
          ctx.globalAlpha = 1;
        }
        // Sharp studio rim reflection crescent
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.78, Math.PI * 0.15, Math.PI * 0.55);
        ctx.stroke();
      } else if (style === 'glass') {
        const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
        g.addColorStop(0, 'rgba(255,255,255,0.65)');
        g.addColorStop(0.45, `${b.color}55`);
        g.addColorStop(0.85, `${b.color}cc`);
        g.addColorStop(1, 'rgba(255,255,255,0.55)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.62)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath();
        ctx.ellipse(-r * 0.32, -r * 0.34, r * 0.28, r * 0.16, -0.6, 0, Math.PI * 2);
        ctx.fill();
      } else if (style === 'neon') {
        ctx.save();
        if (n < 280) {
          ctx.shadowColor = b.color;
          ctx.shadowBlur = 12;
        }
        ctx.fillStyle = '#0c1017';
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = b.color;
        ctx.lineWidth = Math.max(2.2, r * 0.26);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = 0.75;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (style === 'plasma') {
        const pulse = 0.75 + Math.sin(timeNow * 10 + b.seed) * 0.25;
        const g = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.38 * pulse + 0.1, b.accentColor);
        g.addColorStop(0.78, b.color);
        g.addColorStop(1, '#090b10');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
      } else if (style === 'marble') {
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fillStyle = b.color;
        ctx.fill();
        ctx.clip();
        ctx.rotate(b.rotation);
        ctx.strokeStyle = b.accentColor;
        ctx.lineWidth = r * 0.42;
        ctx.globalAlpha = 0.7;
        ctx.beginPath();
        ctx.moveTo(-r * 1.2, -r * 0.4);
        ctx.bezierCurveTo(-r * 0.3, r * 0.6, r * 0.3, -r * 0.8, r * 1.2, r * 0.3);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = r * 0.16;
        ctx.stroke();
        ctx.restore();
        const g = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.05, 0, 0, r);
        g.addColorStop(0, 'rgba(255,255,255,0.55)');
        g.addColorStop(0.55, 'rgba(0,0,0,0)');
        g.addColorStop(1, 'rgba(0,0,0,0.45)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
      } else if (style === 'wood') {
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fillStyle = '#9c6b3d';
        ctx.fill();
        ctx.clip();
        ctx.rotate(b.rotation);
        if (bank.wood) {
          ctx.fillStyle = bank.wood;
          ctx.fillRect(-r, -r, r * 2, r * 2);
        }
        ctx.restore();
        const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
        g.addColorStop(0, 'rgba(255,240,210,0.3)');
        g.addColorStop(1, 'rgba(20,10,2,0.52)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Default: 'glossy' — crisp high-contrast NexusBoxLab signature acrylic sphere
        const g = ctx.createRadialGradient(-r * 0.32, -r * 0.34, r * 0.08, 0, 0, r);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.24, b.color);
        g.addColorStop(0.84, b.color);
        g.addColorStop(1, 'rgba(0,0,0,0.55)');
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = g;
        ctx.fill();

        // Crisp glossy highlight pill
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.beginPath();
        ctx.ellipse(-r * 0.3, -r * 0.34, r * 0.27, r * 0.16, -0.68, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(0, 0, 0, 0.38)';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // PRE-RUPTURE INCANDESCENT STRESS FLASH (only when physically pinched between opposing steel!)
      if (b.crushProgress > 0.06 || b.pinchIntensity > 0.32) {
        const heat = clamp(Math.max(b.crushProgress, (b.pinchIntensity - 0.28) * 0.9), 0, 1);
        ctx.fillStyle = `rgba(255, 252, 230, ${heat * 0.78})`;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(255, 190, 60, ${heat * 0.95})`;
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  private drawPinchOverlay(ctx: CanvasRenderingContext2D, balls: Ball[]) {
    ctx.save();
    for (const b of balls) {
      if (!b.debugNormalA || !b.debugNormalB) continue;
      const len = b.r * 1.45;
      const drawArrow = (n: Vec2, color: string) => {
        const sx = b.x - n.x * len;
        const sy = b.y - n.y * len;
        const ex = b.x - n.x * (b.r * 0.25);
        const ey = b.y - n.y * (b.r * 0.25);
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(ex, ey, 3, 0, Math.PI * 2);
        ctx.fill();
      };
      const col = b.crushProgress > 0.05 ? '#ef4444' : '#f59e0b';
      drawArrow(b.debugNormalA, col);
      drawArrow(b.debugNormalB, col);
    }
    ctx.restore();
  }

  private drawArenaFlange(
    ctx: CanvasRenderingContext2D,
    world: PhysicsWorld,
    style: RamStyleMeta,
    bank: TextureBank,
    timeNow: number
  ) {
    const arena = world.arena;
    const inner = arena.innerPoints;
    const outer = arena.outerPoints;
    const R = arena.radius;
    const stress = world.stressLevel;

    ctx.save();

    // Physical high-frequency flange vibration when nearing explosion!
    if (stress > 0.52) {
      const vib = Math.pow((stress - 0.52) / 0.48, 2) * 3.8;
      ctx.translate(Math.sin(timeNow * 78) * vib, Math.cos(timeNow * 91) * vib);
    }

    const traceCollar = () => {
      ctx.beginPath();
      ctx.moveTo(outer[0].x, outer[0].y);
      for (let i = 1; i < outer.length; i++) ctx.lineTo(outer[i].x, outer[i].y);
      ctx.closePath();
      ctx.moveTo(inner[0].x, inner[0].y);
      for (let i = inner.length - 1; i >= 0; i--) ctx.lineTo(inner[i].x, inner[i].y);
      ctx.closePath();
    };

    // Deep drop shadow around heavy collar
    ctx.save();
    ctx.translate(0, 8);
    traceCollar();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
    ctx.fill('evenodd');
    ctx.restore();

    if (style.neonGlow) {
      ctx.shadowColor = style.neonGlow;
      ctx.shadowBlur = 22;
    }

    // Heavy machined cast-iron / steel annular gradient
    const g = ctx.createLinearGradient(-R, -R, R, R);
    g.addColorStop(0, style.light);
    g.addColorStop(0.32, style.base);
    g.addColorStop(0.7, style.dark);
    g.addColorStop(1, style.base);

    traceCollar();
    ctx.fillStyle = g;
    ctx.fill('evenodd');
    ctx.shadowBlur = 0;

    // Clipped metallic texture & hazard corner bands
    ctx.save();
    traceCollar();
    ctx.clip('evenodd');
    const pat = getStylePattern(bank, style.pattern);
    if (pat) {
      ctx.globalAlpha = style.pattern === 'hazard' ? 0.92 : 0.72;
      ctx.fillStyle = pat;
      ctx.fillRect(-R * 1.4, -R * 1.4, R * 2.8, R * 2.8);
      ctx.globalAlpha = 1;
    }

    // Subtle radial orange-red thermal overheat glow pulsing through flange as breach nears
    if (stress > 0.45) {
      const pulse = 0.7 + Math.sin(timeNow * (6 + stress * 18)) * 0.3;
      const heatAlpha = ((stress - 0.45) / 0.55) * 0.5 * pulse;
      ctx.fillStyle = `rgba(239, 68, 68, ${heatAlpha})`;
      ctx.fillRect(-R * 1.4, -R * 1.4, R * 2.8, R * 2.8);
    }

    // 4 subtle diagonal safety hazard accent bands on outer collar
    if (world.config.showHazardStripes && bank.hazardSmall && !style.neonGlow && style.pattern !== 'hazard') {
      ctx.globalAlpha = 0.88;
      ctx.fillStyle = bank.hazardSmall;
      for (const a of [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75]) {
        ctx.save();
        ctx.rotate(a);
        ctx.fillRect(R * 0.72, -14, R * 0.58, 28);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore(); // end clip

    // Outer steel flange edge stroke
    ctx.beginPath();
    ctx.moveTo(outer[0].x, outer[0].y);
    for (let i = 1; i < outer.length; i++) ctx.lineTo(outer[i].x, outer[i].y);
    ctx.closePath();
    ctx.strokeStyle = style.neonGlow ? style.edge : 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Hardened gleaming machined inner wear-liner (high contrast frame!)
    ctx.beginPath();
    ctx.moveTo(inner[0].x, inner[0].y);
    for (let i = 1; i < inner.length; i++) ctx.lineTo(inner[i].x, inner[i].y);
    ctx.closePath();
    ctx.strokeStyle =
      stress > 0.78
        ? `rgba(255, ${Math.round(220 - (stress - 0.78) * 600)}, 110, 0.96)`
        : style.edge;
    ctx.lineWidth = 3.2;
    ctx.stroke();

    // Perimeter hex bolts & washers
    if (world.config.arenaStyle !== 'classic-white' || world.config.showHydraulics) {
      for (const b of arena.bolts) {
        this.drawHexBolt(ctx, b.x, b.y, 4.2, style.bolt);
      }
    }

    // Progressive branching STRUCTURAL FRACTURE CRACKS across the steel ring!
    if (stress > 0.45) {
      for (const crack of arena.cracks) {
        if (stress < crack.severity * 0.86) continue;
        const intensity = clamp((stress - crack.severity * 0.86) / 0.25, 0.15, 1);
        const pts = crack.points;

        // Glowing hot fracture core
        ctx.save();
        ctx.strokeStyle = `rgba(255, ${Math.round(210 - intensity * 120)}, 50, ${intensity * 0.9})`;
        ctx.lineWidth = crack.width * (1.4 + intensity * 1.4);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.shadowColor = '#f97316';
        ctx.shadowBlur = 8 * intensity;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.stroke();

        // Dark razor rift line
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#090606';
        ctx.lineWidth = crack.width * 0.7;
        ctx.stroke();
        ctx.restore();
      }
    }

    // Engraved industrial manufacturer serial plate on bottom collar
    if (world.config.showHydraulics && world.config.backdrop !== 'studio-black') {
      const meta = getMachineMeta(world.config.machineId);
      const plateY = R + arena.flangeThickness * 1.48;
      ctx.fillStyle = '#12161d';
      ctx.strokeStyle = '#3b4557';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(-84, plateY - 10, 168, 20, 3);
      ctx.fill();
      ctx.stroke();
      this.drawHexBolt(ctx, -76, plateY, 2.2, '#94a3b8');
      this.drawHexBolt(ctx, 76, plateY, 2.2, '#94a3b8');
      ctx.font = '600 9.5px "JetBrains Mono", monospace';
      ctx.fillStyle = stress > 0.72 ? '#fbbf24' : '#94a3b8';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${meta.serialCode} // MAX 450 BAR`, 0, plateY + 0.5);
    }

    ctx.restore();
  }

  private drawWallChunks(ctx: CanvasRenderingContext2D, world: PhysicsWorld, style: RamStyleMeta, bank: TextureBank) {
    const pat = getStylePattern(bank, style.pattern);
    for (const ch of world.wallChunks) {
      ctx.save();
      ctx.translate(ch.x, ch.y);
      ctx.rotate(ch.angle);

      const trace = () => {
        ctx.beginPath();
        ctx.moveTo(ch.points[0].x, ch.points[0].y);
        for (let i = 1; i < ch.points.length; i++) ctx.lineTo(ch.points[i].x, ch.points[i].y);
        ctx.closePath();
      };

      // Shadow
      ctx.save();
      ctx.translate(5, 8);
      trace();
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fill();
      ctx.restore();

      trace();
      ctx.fillStyle = style.base;
      ctx.fill();

      ctx.save();
      trace();
      ctx.clip();
      if (pat) {
        ctx.globalAlpha = 0.7;
        ctx.fillStyle = pat;
        ctx.fillRect(-50, -50, 100, 100);
        ctx.globalAlpha = 1;
      }
      if (ch.hasHazard && bank.hazardSmall && world.config.showHazardStripes) {
        ctx.fillStyle = bank.hazardSmall;
        ctx.fillRect(-10, -40, 20, 80);
      }
      ctx.restore();

      // Hot glowing torn weld edge!
      trace();
      if (ch.glow > 0.05) {
        ctx.strokeStyle = `rgba(255, ${Math.round(140 + ch.glow * 100)}, 40, ${0.4 + ch.glow * 0.6})`;
        ctx.lineWidth = 2.6;
      } else {
        ctx.strokeStyle = style.edge;
        ctx.lineWidth = 1.4;
      }
      ctx.stroke();

      for (const b of ch.boltPos) {
        this.drawHexBolt(ctx, b.x, b.y, 3.8, style.bolt);
      }
      ctx.restore();
    }
  }

  private drawShockwaves(ctx: CanvasRenderingContext2D, world: PhysicsWorld) {
    for (const sw of world.shockwaves) {
      ctx.save();
      ctx.globalAlpha = clamp(sw.alpha, 0, 1);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = sw.lineWidth * (1 - sw.life / sw.maxLife * 0.6);
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]) {
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (p.alpha <= 0.01) continue;
      ctx.save();
      ctx.globalAlpha = clamp(p.alpha, 0, 1);

      switch (p.kind) {
        case 'spark': {
          const tail = 0.032;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.size;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * tail, p.y - p.vy * tail);
          ctx.stroke();
          break;
        }
        case 'confetti': {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size, -p.size * 0.45, p.size * 2, p.size * 0.9);
          break;
        }
        case 'bubble': {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.65)';
          ctx.beginPath();
          ctx.arc(p.x - p.size * 0.3, p.y - p.size * 0.3, p.size * 0.25, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'smoke':
        case 'steam': {
          const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, p.size);
          g.addColorStop(0, p.color);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'laser': {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 2.6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - Math.cos(p.angle) * p.size * 2.2, p.y - Math.sin(p.angle) * p.size * 2.2);
          ctx.stroke();
          break;
        }
        case 'crystal': {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.moveTo(0, -p.size);
          ctx.lineTo(p.size * 0.55, 0);
          ctx.lineTo(0, p.size);
          ctx.lineTo(-p.size * 0.55, 0);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.75)';
          ctx.lineWidth = 0.8;
          ctx.stroke();
          break;
        }
        case 'star': {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          for (let k = 0; k < 10; k++) {
            const a = (k / 10) * Math.PI * 2;
            const rad = k % 2 === 0 ? p.size : p.size * 0.42;
            if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
            else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
          }
          ctx.closePath();
          ctx.fill();
          break;
        }
        case 'flame': {
          const g = ctx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, p.size);
          g.addColorStop(0, '#fffbeb');
          g.addColorStop(0.45, p.color);
          g.addColorStop(1, 'rgba(220,38,38,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'electric': {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 1.9;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          const midX = p.x - Math.cos(p.angle) * p.size + (Math.random() - 0.5) * 9;
          const midY = p.y - Math.sin(p.angle) * p.size + (Math.random() - 0.5) * 9;
          const endX = p.x - Math.cos(p.angle) * p.size * 2;
          const endY = p.y - Math.sin(p.angle) * p.size * 2;
          ctx.lineTo(midX, midY);
          ctx.lineTo(endX, endY);
          ctx.stroke();
          break;
        }
        case 'rivet': {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.fillStyle = '#cbd5e1';
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1;
          ctx.fillRect(-p.size * 0.5, -p.size * 0.5, p.size, p.size);
          ctx.strokeRect(-p.size * 0.5, -p.size * 0.5, p.size, p.size);
          break;
        }
        default: {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  /** Realistic physical Bourdon Analog Pressure Gauge mounted in the top-right corner */
  private drawAnalogGauge(ctx: CanvasRenderingContext2D, w: number, h: number, world: PhysicsWorld, timeNow: number) {
    const r = clamp(Math.min(w, h) * 0.088, 34, 52);
    const gx = w - r - 18;
    const gy = r + 18;

    ctx.save();
    ctx.translate(gx, gy);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.58)';
    ctx.beginPath();
    ctx.arc(2, 4, r + 4, 0, Math.PI * 2);
    ctx.fill();

    // Brushed chrome bezel
    const bez = ctx.createLinearGradient(-r, -r, r, r);
    bez.addColorStop(0, '#cbd5e1');
    bez.addColorStop(0.35, '#475569');
    bez.addColorStop(0.7, '#1e242d');
    bez.addColorStop(1, '#94a3b8');
    ctx.fillStyle = bez;
    ctx.beginPath();
    ctx.arc(0, 0, r + 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#090b0f';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Dark matte instrument dial face
    const dial = ctx.createRadialGradient(0, -r * 0.2, 2, 0, 0, r);
    dial.addColorStop(0, '#191f28');
    dial.addColorStop(1, '#090c10');
    ctx.fillStyle = dial;
    ctx.beginPath();
    ctx.arc(0, 0, r - 1.5, 0, Math.PI * 2);
    ctx.fill();

    const startA = Math.PI * 0.78;
    const sweepA = Math.PI * 1.44;
    const maxBar = 550;

    // Color-coded pressure arcs (Green / Amber / Critical Red)
    const drawArcBand = (fromFrac: number, toFrac: number, color: string) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.77, startA + sweepA * fromFrac, startA + sweepA * toFrac);
      ctx.stroke();
    };
    drawArcBand(0, 0.55, '#10b981');
    drawArcBand(0.55, 0.78, '#f59e0b');
    drawArcBand(0.78, 1.0, '#ef4444');

    // Fine graduation ticks
    for (let i = 0; i <= 22; i++) {
      const f = i / 22;
      const a = startA + sweepA * f;
      const major = i % 4 === 0;
      const r0 = r * (major ? 0.58 : 0.67);
      const r1 = r * 0.84;
      ctx.strokeStyle = f > 0.78 ? '#fca5a5' : 'rgba(226,232,240,0.72)';
      ctx.lineWidth = major ? 1.5 : 0.8;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.stroke();
    }

    // Stenciled digital readout inside lower half of dial
    const barVal = Math.round(world.displayPressureBar);
    ctx.font = `700 ${Math.round(r * 0.27)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = world.breached ? '#ef4444' : barVal > 410 ? '#f87171' : barVal > 290 ? '#fbbf24' : '#e2e8f0';
    ctx.fillText(world.breached ? 'ERR' : `${barVal}`, 0, r * 0.36);

    ctx.font = `600 ${Math.round(r * 0.16)}px "JetBrains Mono", monospace`;
    ctx.fillStyle = '#64748b';
    ctx.fillText('BAR', 0, r * 0.58);

    // Warning LED dot on upper dial
    const crit = !world.breached && world.stressLevel > 0.65;
    const warn = !world.breached && world.stressLevel > 0.35;
    const ledOn = world.breached
      ? Math.sin(timeNow * 16) > 0
      : crit
      ? Math.sin(timeNow * 18) > 0
      : warn;
    const ledCol = world.breached || crit ? '#ef4444' : warn ? '#f59e0b' : '#10b981';
    ctx.save();
    if (ledOn) {
      ctx.shadowColor = ledCol;
      ctx.shadowBlur = 8;
    }
    ctx.fillStyle = ledOn ? ledCol : '#1f2937';
    ctx.beginPath();
    ctx.arc(0, -r * 0.36, Math.max(2.6, r * 0.075), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Physically trembling red Bourdon needle
    const jitter =
      !world.breached && world.stressLevel > 0.45
        ? Math.sin(timeNow * 64) * 0.045 * world.stressLevel + (Math.random() - 0.5) * 0.03 * world.stressLevel
        : 0;
    const frac = clamp(world.displayPressureBar / maxBar + jitter, 0, 1.03);
    const nAng = startA + sweepA * frac;
    ctx.save();
    ctx.rotate(nAng);
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(-r * 0.18, -2);
    ctx.lineTo(r * 0.78, -0.7);
    ctx.lineTo(r * 0.78, 0.7);
    ctx.lineTo(-r * 0.18, 2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Brass center needle cap
    ctx.fillStyle = '#d49b2a';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#090b0f';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Subtle glass dome glare crescent
    const glare = ctx.createLinearGradient(-r, -r, r * 0.4, r * 0.3);
    glare.addColorStop(0, 'rgba(255,255,255,0.22)');
    glare.addColorStop(0.5, 'rgba(255,255,255,0.03)');
    glare.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glare;
    ctx.beginPath();
    ctx.arc(0, 0, r - 2, Math.PI * 0.95, Math.PI * 1.92);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  private drawVideoTitle(ctx: CanvasRenderingContext2D, w: number, h: number, title: string) {
    ctx.save();
    const fontSize = clamp(Math.round(w * 0.044), 18, 34);
    ctx.font = `700 ${fontSize}px "Chakra Petch", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const y = Math.max(24, h * 0.055);
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(5, 7, 10, 0.85)';
    ctx.strokeText(title, w * 0.5, y, w * 0.86);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(title, w * 0.5, y, w * 0.86);
    ctx.restore();
  }

  /** Splitworks signature Rule-10 viral hook question & live count readout */
  private drawSplitworksHook(ctx: CanvasRenderingContext2D, w: number, h: number, world: PhysicsWorld) {
    const cfg = world.config;
    const question = cfg.hookQuestion.trim() || `${cfg.hookTargetCount} topa ulaşabilir mi?`;
    const count = world.breached ? world.peakBalls : world.balls.length;
    const target = Math.max(10, cfg.hookTargetCount);
    const diff = target - count;

    ctx.save();
    const topY = Math.max(16, h * 0.038);
    const qSize = clamp(Math.round(w * 0.036), 14, 24);
    ctx.font = `700 ${qSize}px "Chakra Petch", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(5, 7, 10, 0.9)';
    ctx.strokeText(question, w * 0.5, topY, w * 0.68);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(question, w * 0.5, topY, w * 0.68);

    const numY = topY + qSize + 6;
    const numSize = clamp(Math.round(w * 0.042), 18, 30);
    ctx.font = `700 ${numSize}px "JetBrains Mono", monospace`;
    const counterText = `${count.toLocaleString('tr-TR')} / ${target.toLocaleString('tr-TR')}`;
    ctx.strokeText(counterText, w * 0.5, numY, w * 0.68);
    ctx.fillStyle = world.breached ? '#f87171' : count >= target * 0.85 ? '#fbbf24' : '#fdba74';
    ctx.fillText(counterText, w * 0.5, numY, w * 0.68);

    if (world.breached) {
      const subY = numY + numSize + 5;
      const verdict =
        diff > 0
          ? `HALKA PATLADI • ${diff} TOP KALA (${world.breachTime.toFixed(1)}s)`
          : `HEDEF AŞILDI & HALKA PATLADI (${world.breachTime.toFixed(1)}s)`;
      ctx.font = '700 11.5px "JetBrains Mono", monospace';
      const tw = ctx.measureText(verdict).width + 24;
      ctx.fillStyle = 'rgba(28, 10, 12, 0.9)';
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect((w - tw) * 0.5, subY, tw, 24, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fecaca';
      ctx.textBaseline = 'middle';
      ctx.fillText(verdict, w * 0.5, subY + 12);
    }
    ctx.restore();
  }

  private drawChannelWatermark(ctx: CanvasRenderingContext2D, w: number, h: number, name: string, seed: number | null) {
    ctx.save();
    ctx.font = '600 11.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = 'rgba(226, 232, 240, 0.42)';
    const label = seed !== null ? `${name}  •  SEED #${seed}` : name;
    ctx.fillText(label, w - 16, h - 66);
    ctx.restore();
  }

  private drawBreachStamp(ctx: CanvasRenderingContext2D, w: number, h: number, world: PhysicsWorld) {
    ctx.save();
    const pw = Math.min(340, w * 0.86);
    const ph = 52;
    const x = (w - pw) * 0.5;
    const y = h * 0.1;

    ctx.fillStyle = 'rgba(18, 8, 9, 0.88)';
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, pw, ph, 6);
    ctx.fill();
    ctx.stroke();

    ctx.font = '700 15px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#fca5a5';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('AŞIRI BASINÇ // HAZNE PATLADI!', w * 0.5, y + 19);

    ctx.font = '500 11px "JetBrains Mono", monospace';
    ctx.fillStyle = '#e2e8f0';
    const sub = world.config.autoRestart
      ? `PEAK: ${world.peakBalls} TOP  •  YENİDEN: ${Math.max(0, world.restartCountdown).toFixed(1)}s`
      : `PEAK: ${world.peakBalls} TOP  •  EZİLEN: ${world.totalCrushed}  •  [R] SIFIRLA`;
    ctx.fillText(sub, w * 0.5, y + 38);
    ctx.restore();
  }
}
