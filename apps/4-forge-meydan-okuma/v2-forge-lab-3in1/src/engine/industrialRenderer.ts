import { ALL_MACHINES } from '../data/catalog';
import { ArenaData, ArenaShard } from './arenaGeometry';
import { MachineCollider, MachineFixture } from './machineDefs';
import { PhysicsSimulation, SimBall } from './physicsEngine';
import { RamMaterialId, SimConfig } from '../types/studio';

interface TextureBank {
  brushedSteel: CanvasPattern | null;
  castIron: CanvasPattern | null;
  hazard: CanvasPattern | null;
  carbon: CanvasPattern | null;
  diamond: CanvasPattern | null;
  copper: CanvasPattern | null;
  granite: CanvasPattern | null;
  molten: CanvasPattern | null;
}

export class IndustrialRenderer {
  private tex: TextureBank | null = null;
  private customBallImg: HTMLImageElement | null = null;
  private customBallUrl: string | null = null;
  private customBgImg: HTMLImageElement | null = null;
  private customBgUrl: string | null = null;

  private ensureTextures(ctx: CanvasRenderingContext2D): TextureBank {
    if (this.tex) return this.tex;

    const make = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => {
      const off = document.createElement('canvas');
      off.width = w;
      off.height = h;
      const oc = off.getContext('2d');
      if (oc) draw(oc);
      return ctx.createPattern(off, 'repeat');
    };

    // 1. Brushed CNC Steel
    const brushedSteel = make(128, 128, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 128);
      g.addColorStop(0, '#7c8798');
      g.addColorStop(0.28, '#a6b0c0');
      g.addColorStop(0.55, '#646f80');
      g.addColorStop(0.82, '#8d97a7');
      g.addColorStop(1, '#7c8798');
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 420; i++) {
        const y = (i * 29) % 128;
        const x = (i * 53) % 128;
        const len = 18 + (i % 45);
        c.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.085)' : 'rgba(10,14,22,0.11)';
        c.fillRect(x, y, len, 1);
      }
      // Subtle vertical machining micro-seam
      c.fillStyle = 'rgba(255,255,255,0.04)';
      c.fillRect(64, 0, 1, 128);
    });

    // 2. Cast Dark Foundry Iron
    const castIron = make(96, 96, (c) => {
      c.fillStyle = '#2d333d';
      c.fillRect(0, 0, 96, 96);
      for (let i = 0; i < 650; i++) {
        const x = (i * 37 + 11) % 96;
        const y = (i * 61 + 23) % 96;
        c.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.16)';
        c.fillRect(x, y, 2, 2);
      }
    });

    // 3. Worn Safety Hazard Chevrons (amber + matte charcoal)
    const hazard = make(32, 32, (c) => {
      c.fillStyle = '#eab308';
      c.fillRect(0, 0, 32, 32);
      c.fillStyle = '#181a20';
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(16, 0);
      c.lineTo(0, 16);
      c.closePath();
      c.fill();
      c.beginPath();
      c.moveTo(32, 0);
      c.lineTo(32, 16);
      c.lineTo(16, 32);
      c.lineTo(0, 32);
      c.closePath();
      c.fill();
      // Subtle scuff grain
      for (let i = 0; i < 45; i++) {
        c.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.14)';
        c.fillRect((i * 19) % 32, (i * 11) % 32, 5, 1);
      }
    });

    // 4. 2x2 Carbon Fiber Weave
    const carbon = make(16, 16, (c) => {
      c.fillStyle = '#13161b';
      c.fillRect(0, 0, 16, 16);
      c.fillStyle = '#242933';
      c.fillRect(0, 0, 8, 4);
      c.fillRect(8, 8, 8, 4);
      c.fillStyle = '#1c2029';
      c.fillRect(8, 4, 8, 4);
      c.fillRect(0, 12, 8, 4);
      c.fillStyle = 'rgba(255,255,255,0.06)';
      c.fillRect(0, 0, 8, 1);
      c.fillRect(8, 8, 8, 1);
    });

    // 5. Industrial Diamond Tread Plate (dark bay floorplate)
    const diamond = make(40, 40, (c) => {
      c.fillStyle = '#0e1116';
      c.fillRect(0, 0, 40, 40);
      const drawLug = (x: number, y: number, ang: number) => {
        c.save();
        c.translate(x, y);
        c.rotate(ang);
        c.fillStyle = 'rgba(255,255,255,0.038)';
        c.beginPath();
        c.ellipse(0, -0.5, 6.5, 1.8, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = 'rgba(0,0,0,0.35)';
        c.beginPath();
        c.ellipse(0, 0.9, 6.5, 1.5, 0, 0, Math.PI * 2);
        c.fill();
        c.restore();
      };
      drawLug(10, 10, Math.PI * 0.25);
      drawLug(30, 10, -Math.PI * 0.25);
      drawLug(10, 30, -Math.PI * 0.25);
      drawLug(30, 30, Math.PI * 0.25);
    });

    // 6. Brushed Copper / Bronze
    const copper = make(96, 96, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 96);
      g.addColorStop(0, '#925329');
      g.addColorStop(0.35, '#d48a4c');
      g.addColorStop(0.65, '#783f1c');
      g.addColorStop(1, '#925329');
      c.fillStyle = g;
      c.fillRect(0, 0, 96, 96);
      for (let i = 0; i < 240; i++) {
        c.fillStyle = i % 2 === 0 ? 'rgba(255,235,205,0.08)' : 'rgba(30,10,0,0.12)';
        c.fillRect((i * 31) % 96, (i * 19) % 96, 22, 1);
      }
    });

    // 7. Granite Quarry Stone
    const granite = make(64, 64, (c) => {
      c.fillStyle = '#4c4945';
      c.fillRect(0, 0, 64, 64);
      const cols = ['#292524', '#78716c', '#a8a29e', '#1c1917', '#57534e'];
      for (let i = 0; i < 480; i++) {
        c.fillStyle = cols[i % cols.length];
        c.fillRect((i * 29) % 64, (i * 47) % 64, 2 + (i % 2), 2);
      }
    });

    // 8. Molten Forged Iron
    const molten = make(96, 96, (c) => {
      c.fillStyle = '#251c1d';
      c.fillRect(0, 0, 96, 96);
      for (let i = 0; i < 380; i++) {
        c.fillStyle = i % 11 === 0 ? 'rgba(251,146,60,0.22)' : i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.22)';
        c.fillRect((i * 43) % 96, (i * 23) % 96, 3, 2);
      }
    });

    this.tex = { brushedSteel, castIron, hazard, carbon, diamond, copper, granite, molten };
    return this.tex;
  }

  private syncCustomImages(config: SimConfig) {
    if (config.customBallImageUrl !== this.customBallUrl) {
      this.customBallUrl = config.customBallImageUrl;
      if (this.customBallUrl) {
        const img = new Image();
        img.src = this.customBallUrl;
        img.onload = () => {
          this.customBallImg = img;
        };
      } else {
        this.customBallImg = null;
      }
    }
    if (config.customBackdropImageUrl !== this.customBgUrl) {
      this.customBgUrl = config.customBackdropImageUrl;
      if (this.customBgUrl) {
        const img = new Image();
        img.src = this.customBgUrl;
        img.onload = () => {
          this.customBgImg = img;
        };
      } else {
        this.customBgImg = null;
      }
    }
  }

  private getMaterialFill(mat: RamMaterialId, tex: TextureBank): string | CanvasPattern {
    switch (mat) {
      case 'brushed_steel':
      case 'hazard_steel':
        return tex.brushedSteel || '#8490a2';
      case 'cast_iron':
        return tex.castIron || '#2e3540';
      case 'carbon_fiber':
        return tex.carbon || '#181b22';
      case 'copper_bronze':
        return tex.copper || '#b87039';
      case 'neon_titanium':
        return tex.castIron || '#1e293b';
      case 'granite':
        return tex.granite || '#57534e';
      case 'molten_iron':
        return tex.molten || '#2b1e1f';
    }
  }

  public render(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    sim: PhysicsSimulation,
    config: SimConfig
  ) {
    const tex = this.ensureTextures(ctx);
    this.syncCustomImages(config);

    // 1. Workshop Test-Cell Backdrop
    this.drawBackdrop(ctx, width, height, config, tex, sim);

    // Compute world-to-screen transform keeping the 212px-radius ring framed richly
    const isPortrait = height > width * 1.25;
    const minDim = Math.min(width, height);
    const scale = isPortrait ? (width * 0.87) / 500 : (minDim * 0.83) / 520;
    const centerX = width * 0.5 + sim.shakeX * scale;
    const centerY = height * (isPortrait ? 0.545 : 0.51) + sim.shakeY * scale;

    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.scale(scale, scale);

    // 2. Heavy Structural Strut Brackets anchoring the chamber to the factory frame
    this.drawBayMountBrackets(ctx, sim.arena, tex, sim);

    // 3. Recessed Interior Steel Test Chamber Floor (only shadowed inside when intact, subtle plate when shattered)
    this.drawArenaInterior(ctx, sim.arena, tex, sim, config);

    // 4. Back-layer industrial machine fixtures (hydraulic rods, hoses, guide rails, connecting linkages)
    for (const f of sim.pose.fixtures) {
      if (f.layer === 'back') {
        this.drawFixture(ctx, f, tex, config.ramMaterial, sim.impactHeat);
      }
    }

    // 5. Active Physics Balls (drawn with realistic squash, lighting, or custom logo!)
    this.drawBalls(ctx, sim.balls, config);

    // 6. Machine Solid Colliders (Rams, Anvils, Shear Blades, Hooks, Fixed Pins)
    for (const c of sim.pose.colliders) {
      if (!c.hideDefaultDraw) {
        this.drawCollider(ctx, c, tex, config.ramMaterial, sim.impactHeat);
      }
    }

    // 7. Front-layer industrial machine fixtures (heavy cylinders, gear wheels, pivot bearings, cam lobes)
    for (const f of sim.pose.fixtures) {
      if (f.layer === 'front') {
        this.drawFixture(ctx, f, tex, config.ramMaterial, sim.impactHeat);
      }
    }

    // 8. Thick Bolted Steel Containment Flange (intact with cracks/bulge/LEDs, OR flying shards!)
    if (!sim.shattered) {
      this.drawArenaFlange(ctx, sim.arena, tex, sim, config);
    } else {
      this.drawShatterShards(ctx, sim.shards, tex);
    }

    // 9. Flying Sheared Hex Bolts
    this.drawFlyingBolts(ctx, sim.arena);

    // 10. Expanding Shockwaves & Ballistic Particles (Sparks, Steam, Confetti, Paint, Plasma)
    this.drawShockwavesAndParticles(ctx, sim);

    // 11. Optional Opposing-Pinch Force Vector Debug Overlay
    if (config.showPinchVectors) {
      this.drawPinchDebugVectors(ctx, sim.balls);
    }

    // 12. Embedded Analog Mechanical Pressure Dial attached to lower-right corner of test rig
    if (config.showIndustrialGauges && !sim.shattered) {
      this.drawAnalogPressureDial(
        ctx,
        isPortrait ? 184 : 236,
        isPortrait ? 242 : 185,
        36,
        sim.wallPressureMpa,
        config.wallStrength,
        sim.integrityPct
      );
    }

    ctx.restore();

    // 13. Impact Blast White/Amber Flash on Shatter
    if (sim.flashAlpha > 0.005) {
      ctx.save();
      const fg = ctx.createRadialGradient(
        centerX,
        centerY,
        20,
        centerX,
        centerY,
        Math.max(width, height) * 0.72
      );
      fg.addColorStop(0, `rgba(255, 245, 210, ${sim.flashAlpha})`);
      fg.addColorStop(0.5, `rgba(245, 158, 11, ${sim.flashAlpha * 0.45})`);
      fg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = fg;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    // 14. Viral 9:16 Video Question / Live Counter / Channel Watermark (burned right into exported video!)
    if (config.showViralOverlay) {
      this.drawViralOverlay(ctx, width, height, sim, config, isPortrait);
    }
  }

  private drawBackdrop(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    config: SimConfig,
    tex: TextureBank,
    sim: PhysicsSimulation
  ) {
    if (this.customBgImg) {
      const s = Math.max(w / this.customBgImg.width, h / this.customBgImg.height);
      const dw = this.customBgImg.width * s;
      const dh = this.customBgImg.height * s;
      ctx.drawImage(this.customBgImg, (w - dw) * 0.5, (h - dh) * 0.5, dw, dh);
      ctx.fillStyle = 'rgba(8, 10, 14, 0.58)';
      ctx.fillRect(0, 0, w, h);
      return;
    }

    if (config.backdrop === 'factory_bay') {
      ctx.fillStyle = tex.diamond || '#0d1015';
      ctx.fillRect(0, 0, w, h);
      // Warm-cool overhead workshop key spotlight
      const spot = ctx.createRadialGradient(w * 0.5, h * 0.34, 20, w * 0.5, h * 0.52, Math.max(w, h) * 0.72);
      spot.addColorStop(0, 'rgba(148, 163, 184, 0.14)');
      spot.addColorStop(0.45, 'rgba(15, 23, 42, 0.35)');
      spot.addColorStop(1, 'rgba(4, 6, 9, 0.92)');
      ctx.fillStyle = spot;
      ctx.fillRect(0, 0, w, h);
    } else if (config.backdrop === 'concrete_cell') {
      ctx.fillStyle = tex.granite || '#272624';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(10, 10, 11, 0.72)';
      ctx.fillRect(0, 0, w, h);
      const spot = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.65);
      spot.addColorStop(0, 'rgba(255, 248, 235, 0.08)');
      spot.addColorStop(1, 'rgba(0,0,0,0.85)');
      ctx.fillStyle = spot;
      ctx.fillRect(0, 0, w, h);
    } else if (config.backdrop === 'blueprint') {
      ctx.fillStyle = '#071426';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.11)';
      ctx.lineWidth = 1;
      const step = 28;
      ctx.beginPath();
      for (let x = 0; x < w; x += step) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
      }
      for (let y = 0; y < h; y += step) {
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();
    } else if (config.backdrop === 'ember_forge') {
      const g = ctx.createRadialGradient(w * 0.5, h * 0.65, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
      g.addColorStop(0, '#3b150e');
      g.addColorStop(0.5, '#190b0b');
      g.addColorStop(1, '#070405');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    } else {
      // obsidian
      const g = ctx.createRadialGradient(w * 0.5, h * 0.48, 10, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
      g.addColorStop(0, '#13161e');
      g.addColorStop(1, '#050608');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }

    // Subtle red emergency warning ambient glow when chamber integrity < 40%!
    if (!sim.shattered && sim.integrityPct < 45) {
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.016);
      const sev = (45 - sim.integrityPct) / 45;
      ctx.fillStyle = `rgba(220, 38, 38, ${sev * pulse * 0.14})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  private drawBayMountBrackets(
    ctx: CanvasRenderingContext2D,
    arena: ArenaData,
    tex: TextureBank,
    sim: PhysicsSimulation
  ) {
    // 4 heavy steel anchor girders radiating behind the flange to give real factory test-cell weight
    const angles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
    const r = arena.radius + 14;
    ctx.save();
    ctx.globalAlpha = sim.shattered ? 0.35 : 0.92;
    for (const a of angles) {
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = tex.castIron || '#222730';
      ctx.strokeStyle = '#090b0f';
      ctx.lineWidth = 2;
      ctx.fillRect(r - 4, -18, 66, 36);
      ctx.strokeRect(r - 4, -18, 66, 36);
      // Machined top edge highlight
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(r - 2, -17, 62, 2.5);
      // Two mount bolts
      this.drawHexBolt(ctx, r + 24, -8, 4.5, 0);
      this.drawHexBolt(ctx, r + 24, 8, 4.5, 0.4);
      this.drawHexBolt(ctx, r + 46, 0, 5.2, 0.2);
      ctx.restore();
    }

    // Subtle industrial gantry floor line at bottom (where shattered balls bounce!)
    if (sim.shattered) {
      ctx.fillStyle = '#141820';
      ctx.fillRect(-520, 445, 1040, 80);
      ctx.fillStyle = tex.hazard || '#f59e0b';
      ctx.fillRect(-520, 445, 1040, 7);
    }
    ctx.restore();
  }

  private traceArenaInnerPath(ctx: CanvasRenderingContext2D, arena: ArenaData, extraOffset = 0) {
    const segs = arena.segments;
    const n = segs.length;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const s = segs[i];
      const sp = segs[(i - 1 + n) % n];
      const ox = -(s.nx + sp.nx);
      const oy = -(s.ny + sp.ny);
      const len = Math.hypot(ox, oy) || 1;
      const b = (s.bulge + sp.bulge) * 0.5 + extraOffset;
      const px = s.ax + (ox / len) * b;
      const py = s.ay + (oy / len) * b;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  private drawArenaInterior(
    ctx: CanvasRenderingContext2D,
    arena: ArenaData,
    _tex: TextureBank,
    sim: PhysicsSimulation,
    config: SimConfig
  ) {
    ctx.save();
    this.traceArenaInnerPath(ctx, arena, 1);

    if (!sim.shattered) {
      const bg = ctx.createRadialGradient(-40, -60, 15, 0, 0, arena.radius * 1.25);
      bg.addColorStop(0, '#161b24');
      bg.addColorStop(0.72, '#0c0f15');
      bg.addColorStop(1, '#06080c');
      ctx.fillStyle = bg;
      ctx.fill();

      // Subtle concentric machined backplate milling rings inside the drum!
      ctx.clip();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.028)';
      ctx.lineWidth = 1;
      for (let rr = 48; rr <= 220; rr += 38) {
        ctx.beginPath();
        ctx.arc(0, 0, rr, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Subtle crosshair registration marks
      ctx.beginPath();
      ctx.moveTo(-arena.radius, 0);
      ctx.lineTo(arena.radius, 0);
      ctx.moveTo(0, -arena.radius);
      ctx.lineTo(0, arena.radius);
      ctx.stroke();

      // Faint stenciled serial code on recessed steel backplate
      const meta = ALL_MACHINES.find((m) => m.id === config.machineId);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.075)';
      ctx.font = '700 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${meta?.code || 'CELL-01'} // MAX ${config.wallStrength} MPa`, 0, -154);
      ctx.fillText(`SEED #${config.seed}`, 0, 174);

      // Deep inner rim ambient occlusion shadow
      this.traceArenaInnerPath(ctx, arena, 2);
      ctx.strokeStyle = 'rgba(0,0,0,0.75)';
      ctx.lineWidth = 16;
      ctx.stroke();
    } else {
      // Torn recessed ghost bay silhouette after explosion
      ctx.fillStyle = 'rgba(7, 9, 13, 0.55)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawArenaFlange(
    ctx: CanvasRenderingContext2D,
    arena: ArenaData,
    tex: TextureBank,
    sim: PhysicsSimulation,
    config: SimConfig
  ) {
    const thick = arena.flangeThickness;
    const segs = arena.segments;
    const n = segs.length;

    ctx.save();
    // Outer drop shadow behind thick bolted flange
    ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 8;

    // Even-odd compound ring/polygon flange fill
    ctx.beginPath();
    // Outer contour
    for (let i = 0; i < n; i++) {
      const s = segs[i];
      const sp = segs[(i - 1 + n) % n];
      const ox = -(s.nx + sp.nx);
      const oy = -(s.ny + sp.ny);
      const len = Math.hypot(ox, oy) || 1;
      const b = (s.bulge + sp.bulge) * 0.5 + thick;
      const px = s.ax + (ox / len) * b;
      const py = s.ay + (oy / len) * b;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    // Inner cutout (reverse order)
    for (let i = n - 1; i >= 0; i--) {
      const s = segs[i];
      const sp = segs[(i - 1 + n) % n];
      const ox = -(s.nx + sp.nx);
      const oy = -(s.ny + sp.ny);
      const len = Math.hypot(ox, oy) || 1;
      const b = (s.bulge + sp.bulge) * 0.5;
      const px = s.ax + (ox / len) * b;
      const py = s.ay + (oy / len) * b;
      if (i === n - 1) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();

    ctx.fillStyle = tex.brushedSteel || '#7b8794';
    ctx.fill('evenodd');

    // Clear shadow for detail passes
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    // Subtle directional overhead metallic sheen over flange
    const sheen = ctx.createLinearGradient(-arena.radius, -arena.radius, arena.radius, arena.radius);
    sheen.addColorStop(0, 'rgba(255,255,255,0.22)');
    sheen.addColorStop(0.38, 'rgba(255,255,255,0.02)');
    sheen.addColorStop(0.7, 'rgba(0,0,0,0.28)');
    sheen.addColorStop(1, 'rgba(15,23,42,0.45)');
    ctx.fillStyle = sheen;
    ctx.fill('evenodd');

    // Warning heat tint when overpressure drains integrity!
    if (sim.integrityPct < 98) {
      const heat = Math.min(1, (100 - sim.integrityPct) / 100);
      ctx.fillStyle = `rgba(239, 68, 68, ${heat * 0.24})`;
      ctx.fill('evenodd');
    }

    // Inner hardened-steel liner bevel ring
    this.traceArenaInnerPath(ctx, arena, 2.5);
    ctx.strokeStyle = sim.integrityPct < 55 ? '#fb923c' : '#cbd5e1';
    ctx.lineWidth = 3.2;
    ctx.stroke();

    // Inner razor contact lip
    this.traceArenaInnerPath(ctx, arena, 0);
    ctx.strokeStyle = '#0b0e13';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Outer perimeter machined dark edge
    this.traceArenaInnerPath(ctx, arena, thick);
    ctx.strokeStyle = '#090b0f';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Outer subtle highlight rim
    this.traceArenaInnerPath(ctx, arena, thick - 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Segment radial stress glow + progressive JAGGED STEEL CRACKS!
    for (let i = 0; i < n; i++) {
      const s = segs[i];
      const outX = -s.nx;
      const outY = -s.ny;
      // Local high-stress amber band on inner liner
      if (s.stress > 0.6 && sim.fillRatio > 0.45) {
        const a = Math.min(0.85, (s.stress - 0.5) * 0.25);
        ctx.strokeStyle = sim.integrityPct < 45 ? `rgba(239,68,68,${a})` : `rgba(245,158,11,${a})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(s.ax + outX * (s.bulge + 2), s.ay + outY * (s.bulge + 2));
        ctx.lineTo(s.bx + outX * (s.bulge + 2), s.by + outY * (s.bulge + 2));
        ctx.stroke();
      }

      // Draw jagged stress fracture across flange when cracked!
      if (s.crackLevel > 0.08) {
        const len = thick * Math.min(1.05, 0.28 + s.crackLevel * 0.85);
        const sx = s.midX + outX * s.bulge;
        const sy = s.midY + outY * s.bulge;
        const zig1 = ((i % 2 === 0 ? 1 : -1) * 4.2) * s.crackLevel;
        const zig2 = ((i % 2 === 0 ? -1 : 1) * 5.0) * s.crackLevel;

        // Glowing hot fracture core
        ctx.strokeStyle = s.crackLevel > 0.55 ? '#fef08a' : '#fb923c';
        ctx.lineWidth = 1.2 + s.crackLevel * 2.2;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + outX * (len * 0.36) + s.tx * zig1, sy + outY * (len * 0.36) + s.ty * zig1);
        ctx.lineTo(sx + outX * (len * 0.68) + s.tx * zig2, sy + outY * (len * 0.68) + s.ty * zig2);
        ctx.lineTo(sx + outX * len + s.tx * (zig1 * 0.5), sy + outY * len + s.ty * (zig1 * 0.5));
        ctx.stroke();

        // Dark crack chasm line
        ctx.strokeStyle = '#090a0d';
        ctx.lineWidth = 0.9 + s.crackLevel * 1.1;
        ctx.stroke();

        // Secondary branch crack at deep damage
        if (s.crackLevel > 0.5) {
          ctx.strokeStyle = '#f97316';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(sx + outX * (len * 0.42) + s.tx * zig1, sy + outY * (len * 0.42) + s.ty * zig1);
          ctx.lineTo(sx + outX * (len * 0.78) - s.tx * zig1 * 2.1, sy + outY * (len * 0.78) - s.ty * zig1 * 2.1);
          ctx.stroke();
        }
      }
    }

    // Embedded 4-quadrant Industrial Warning Hazard Arcs & LED Status Diodes
    const isCritical = sim.integrityPct < 35;
    const isWarn = sim.integrityPct < 98 || sim.fillRatio >= 0.56;
    const ledBlink = isCritical ? (Math.sin(performance.now() * 0.025) > 0 ? 1 : 0.2) : 1;
    const ledColor = isCritical ? '#ef4444' : isWarn ? '#f59e0b' : '#10b981';

    // Draw flange hex bolts (or empty threaded socket hole if sheared off!)
    for (let i = 0; i < arena.bolts.length; i++) {
      const bolt = arena.bolts[i];
      const seg = segs[bolt.segIdx];
      const bx = seg.midX - seg.nx * (thick * 0.55 + seg.bulge);
      const by = seg.midY - seg.ny * (thick * 0.55 + seg.bulge);
      if (bolt.intact) {
        bolt.x = bx;
        bolt.y = by;
        this.drawHexBolt(ctx, bx, by, 4.7, bolt.rot);
      } else {
        // Dark torn empty threaded hole where bolt snapped off!
        ctx.fillStyle = '#050608';
        ctx.beginPath();
        ctx.arc(bx, by, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }

      // Every 7th slot gets an embedded miniature pressure telemetry LED diode
      if (i % 7 === 0) {
        const lx = seg.midX - seg.nx * (thick * 0.85 + seg.bulge);
        const ly = seg.midY - seg.ny * (thick * 0.85 + seg.bulge);
        ctx.save();
        ctx.globalAlpha = ledBlink;
        ctx.fillStyle = ledColor;
        ctx.shadowColor = ledColor;
        ctx.shadowBlur = isWarn ? 10 : 5;
        ctx.beginPath();
        ctx.arc(lx, ly, 2.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Subtle curved stencil on top/bottom of steel flange if ring
    if (arena.isCircle && config.showIndustrialGauges) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.font = '700 7.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        `INT ${Math.round(sim.integrityPct)}%`,
        0,
        arena.radius + thick * 0.54 + segs[Math.floor(n * 0.25)].bulge
      );
    }

    ctx.restore();
  }

  private drawShatterShards(ctx: CanvasRenderingContext2D, shards: ArenaShard[], tex: TextureBank) {
    for (const sh of shards) {
      if (sh.alpha <= 0.01) continue;
      ctx.save();
      ctx.globalAlpha = sh.alpha;
      ctx.translate(sh.x, sh.y);
      ctx.rotate(sh.rot);
      ctx.beginPath();
      for (let i = 0; i < sh.pts.length; i++) {
        const p = sh.pts[i];
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.closePath();
      ctx.fillStyle = sh.hasStripe ? (tex.brushedSteel || '#8894a6') : (tex.castIron || '#3a424f');
      ctx.fill();
      ctx.strokeStyle = sh.heat > 0.15 ? `rgba(251, 146, 60, ${sh.heat})` : '#0b0e13';
      ctx.lineWidth = sh.heat > 0.15 ? 2.4 : 1.8;
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawFlyingBolts(ctx: CanvasRenderingContext2D, arena: ArenaData) {
    for (const bolt of arena.bolts) {
      if (bolt.intact || bolt.alpha <= 0.02) continue;
      ctx.save();
      ctx.globalAlpha = bolt.alpha;
      this.drawHexBolt(ctx, bolt.x, bolt.y, 5.2, bolt.rot);
      ctx.restore();
    }
  }

  private drawFixture(
    ctx: CanvasRenderingContext2D,
    f: MachineFixture,
    tex: TextureBank,
    ramMat: RamMaterialId,
    heat: number
  ) {
    ctx.save();
    if (f.kind === 'hose' && f.x2 !== undefined && f.y2 !== undefined) {
      const w = f.width || 8;
      const mx = (f.x1 + f.x2) * 0.5 + (f.x1 < 0 ? -24 : 24);
      const my = (f.y1 + f.y2) * 0.5 + 14;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#0b0d11';
      ctx.lineWidth = w + 3;
      ctx.beginPath();
      ctx.moveTo(f.x1, f.y1);
      ctx.quadraticCurveTo(mx, my, f.x2, f.y2);
      ctx.stroke();

      ctx.strokeStyle = '#272c35';
      ctx.lineWidth = w;
      ctx.stroke();

      // Braided sheen highlight
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = w * 0.28;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Brass crimp collar at cylinder end
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.arc(f.x2, f.y2, w * 0.72, 0, Math.PI * 2);
      ctx.fill();
    } else if (f.kind === 'piston_rod' && f.x2 !== undefined && f.y2 !== undefined) {
      const dx = f.x2 - f.x1;
      const dy = f.y2 - f.y1;
      const len = Math.hypot(dx, dy);
      if (len < 1) {
        ctx.restore();
        return;
      }
      const ang = Math.atan2(dy, dx);
      const w = f.width || 24;
      ctx.translate(f.x1, f.y1);
      ctx.rotate(ang);

      // Gleaming cylindrical mirror-chrome piston rod gradient!
      const cg = ctx.createLinearGradient(0, -w * 0.5, 0, w * 0.5);
      cg.addColorStop(0, '#334155');
      cg.addColorStop(0.18, '#e2e8f0');
      cg.addColorStop(0.32, '#ffffff');
      cg.addColorStop(0.55, '#64748b');
      cg.addColorStop(0.82, '#cbd5e1');
      cg.addColorStop(1, '#1e293b');
      ctx.fillStyle = cg;
      ctx.fillRect(0, -w * 0.5, len, w);
      ctx.strokeStyle = '#090b0f';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(0, -w * 0.5, len, w);

      // Brass/rubber hydraulic oil wiper seal collar near base
      ctx.fillStyle = '#d97706';
      ctx.fillRect(len - 8, -w * 0.58, 7, w * 1.16);
      ctx.strokeRect(len - 8, -w * 0.58, 7, w * 1.16);
    } else if (f.kind === 'cylinder' && f.x2 !== undefined && f.y2 !== undefined) {
      const dx = f.x2 - f.x1;
      const dy = f.y2 - f.y1;
      const len = Math.hypot(dx, dy) || 20;
      const ang = Math.atan2(dy, dx);
      const w = f.width || 60;
      ctx.translate(f.x1, f.y1);
      ctx.rotate(ang);

      ctx.shadowColor = 'rgba(0,0,0,0.65)';
      ctx.shadowBlur = 12;

      // Cast-iron / gunmetal cylindrical barrel
      const bg = ctx.createLinearGradient(0, -w * 0.5, 0, w * 0.5);
      bg.addColorStop(0, '#181c23');
      bg.addColorStop(0.25, '#475569');
      bg.addColorStop(0.45, '#64748b');
      bg.addColorStop(0.75, '#1e242d');
      bg.addColorStop(1, '#0c0f14');
      ctx.fillStyle = bg;
      ctx.fillRect(0, -w * 0.5, len, w);
      ctx.shadowBlur = 0;

      ctx.strokeStyle = '#07090c';
      ctx.lineWidth = 2.2;
      ctx.strokeRect(0, -w * 0.5, len, w);

      // Heavy bolted gland flange cap at output end
      ctx.fillStyle = tex.hazard || '#f59e0b';
      ctx.fillRect(len - 13, -w * 0.56, 13, w * 1.12);
      ctx.strokeRect(len - 13, -w * 0.56, 13, w * 1.12);

      // Dark rubber wiper seal ring
      ctx.fillStyle = '#0f1217';
      ctx.fillRect(len - 2, -w * 0.36, 6, w * 0.72);

      // Tie-rod bolts along cylinder sides
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(4, -w * 0.44, len - 18, 3);
      ctx.fillRect(4, w * 0.44 - 3, len - 18, 3);

      // Stamped industrial tonnage plate
      if (f.label && len > 42) {
        ctx.save();
        ctx.translate(len * 0.44, 0);
        ctx.rotate(-ang);
        ctx.fillStyle = 'rgba(10, 13, 18, 0.85)';
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 1;
        const pw = Math.max(44, f.label.length * 7.2);
        ctx.fillRect(-pw * 0.5, -8.5, pw, 17);
        ctx.strokeRect(-pw * 0.5, -8.5, pw, 17);
        ctx.fillStyle = '#fde68a';
        ctx.font = '700 8.5px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(f.label, 0, 0.5);
        ctx.restore();
      }
    } else if (f.kind === 'guide_rail' && f.x2 !== undefined && f.y2 !== undefined) {
      const dx = f.x2 - f.x1;
      const dy = f.y2 - f.y1;
      const len = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      const w = f.width || 12;
      ctx.translate(f.x1, f.y1);
      ctx.rotate(ang);
      const rg = ctx.createLinearGradient(0, -w * 0.5, 0, w * 0.5);
      rg.addColorStop(0, '#1e242d');
      rg.addColorStop(0.35, '#94a3b8');
      rg.addColorStop(0.65, '#475569');
      rg.addColorStop(1, '#11151c');
      ctx.fillStyle = rg;
      ctx.fillRect(0, -w * 0.5, len, w);
      ctx.strokeStyle = '#090b0f';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(0, -w * 0.5, len, w);
    } else if (f.kind === 'linkage' && f.x2 !== undefined && f.y2 !== undefined) {
      const dx = f.x2 - f.x1;
      const dy = f.y2 - f.y1;
      const len = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      const w = f.width || 16;
      ctx.translate(f.x1, f.y1);
      ctx.rotate(ang);
      // Forged I-beam connecting rod
      ctx.fillStyle = tex.brushedSteel || '#94a3b8';
      ctx.strokeStyle = '#090b0f';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-w * 0.4, -w * 0.5, len + w * 0.8, w, w * 0.5);
      ctx.fill();
      ctx.stroke();
      // Recessed central flute
      ctx.fillStyle = '#1e2530';
      ctx.fillRect(w * 0.5, -w * 0.2, Math.max(0, len - w), w * 0.4);
      // Bronze end bushings
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.arc(0, 0, w * 0.32, 0, Math.PI * 2);
      ctx.arc(len, 0, w * 0.32, 0, Math.PI * 2);
      ctx.fill();
    } else if (f.kind === 'housing' && f.x2 !== undefined && f.y2 !== undefined) {
      const dx = f.x2 - f.x1;
      const dy = f.y2 - f.y1;
      const len = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      const w = f.width || 24;
      ctx.translate(f.x1, f.y1);
      ctx.rotate(ang);
      ctx.fillStyle = tex.castIron || '#262d37';
      ctx.strokeStyle = '#090b0f';
      ctx.lineWidth = 2;
      ctx.fillRect(0, -w * 0.5, len, w);
      ctx.strokeRect(0, -w * 0.5, len, w);
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      ctx.fillRect(2, -w * 0.5 + 1.5, len - 4, 2);
      this.drawHexBolt(ctx, 10, 0, 3.8, 0);
      this.drawHexBolt(ctx, len - 10, 0, 3.8, 0.5);
      if (f.label) {
        ctx.fillStyle = 'rgba(226,232,240,0.45)';
        ctx.font = '700 8px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(f.label, len * 0.5, 0.5);
      }
    } else if (f.kind === 'spring' && f.x2 !== undefined && f.y2 !== undefined) {
      const dx = f.x2 - f.x1;
      const dy = f.y2 - f.y1;
      const len = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      const w = f.width || 20;
      ctx.translate(f.x1, f.y1);
      ctx.rotate(ang);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 3.5;
      ctx.lineJoin = 'round';
      const coils = 9;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      for (let i = 1; i <= coils; i++) {
        const x = (i / (coils + 1)) * len;
        const y = i % 2 === 0 ? -w * 0.5 : w * 0.5;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(len, 0);
      ctx.stroke();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1;
      ctx.stroke();
    } else if (f.kind === 'cam_lobe') {
      const r = f.radius || 20;
      const ang = f.angle || 0;
      ctx.translate(f.x1, f.y1);
      ctx.rotate(ang);
      ctx.fillStyle = tex.brushedSteel || '#94a3b8';
      ctx.strokeStyle = '#090b0f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(r * 0.28, 0, r * 0.92, r * 0.68, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (f.kind === 'bearing') {
      const r = f.radius || 22;
      const ang = f.angle || 0;
      ctx.translate(f.x1, f.y1);
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 10;

      // Outer bolted race housing
      const og = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 2, 0, 0, r);
      og.addColorStop(0, '#cbd5e1');
      og.addColorStop(0.55, '#475569');
      og.addColorStop(1, '#1e242e');
      ctx.fillStyle = og;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#090b0f';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Inner bronze seal ring
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = Math.max(2, r * 0.12);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
      ctx.stroke();

      // Rotating center shaft with bolts
      ctx.rotate(ang);
      ctx.fillStyle = '#181d25';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.44, 0, Math.PI * 2);
      ctx.fill();

      const boltCount = r > 24 ? 6 : 4;
      for (let i = 0; i < boltCount; i++) {
        const ba = (i / boltCount) * Math.PI * 2;
        this.drawHexBolt(ctx, Math.cos(ba) * r * 0.78, Math.sin(ba) * r * 0.78, Math.max(2.3, r * 0.11), ba);
      }

      // Keyway slot
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(-r * 0.26, -2, r * 0.52, 4);

      if (f.label && r >= 22) {
        ctx.rotate(-ang);
        ctx.fillStyle = '#fde68a';
        ctx.font = `700 ${Math.round(r * 0.28)}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(f.label, 0, 0.5);
      }
    } else if (f.kind === 'gear_wheel') {
      const rOut = f.radius || 80;
      const rIn = f.innerRadius || 54;
      const teeth = f.teeth || 10;
      const ang = f.angle || 0;
      ctx.translate(f.x1, f.y1);
      ctx.rotate(ang);

      ctx.shadowColor = 'rgba(0,0,0,0.65)';
      ctx.shadowBlur = 14;

      // Exact involute-style trapezoidal forged steel gear silhouette
      ctx.beginPath();
      const step = (Math.PI * 2) / teeth;
      for (let i = 0; i < teeth; i++) {
        const a0 = i * step;
        const a1 = a0 - step * 0.25;
        const a2 = a0 - step * 0.155;
        const a3 = a0 + step * 0.155;
        const a4 = a0 + step * 0.25;
        if (i === 0) ctx.moveTo(Math.cos(a1) * rIn, Math.sin(a1) * rIn);
        else ctx.lineTo(Math.cos(a1) * rIn, Math.sin(a1) * rIn);
        ctx.lineTo(Math.cos(a2) * rOut, Math.sin(a2) * rOut);
        ctx.lineTo(Math.cos(a3) * rOut, Math.sin(a3) * rOut);
        ctx.lineTo(Math.cos(a4) * rIn, Math.sin(a4) * rIn);
      }
      ctx.closePath();

      ctx.fillStyle = this.getMaterialFill(ramMat, tex);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Radial brushed sheen
      const gg = ctx.createRadialGradient(-rIn * 0.25, -rIn * 0.25, 4, 0, 0, rOut);
      gg.addColorStop(0, 'rgba(255,255,255,0.22)');
      gg.addColorStop(0.55, 'rgba(255,255,255,0.0)');
      gg.addColorStop(1, 'rgba(0,0,0,0.34)');
      ctx.fillStyle = gg;
      ctx.fill();

      // Tooth hardening edge + subtle friction heat glow!
      ctx.strokeStyle = heat > 0.25 ? `rgba(251,146,60,${0.35 + heat * 0.5})` : '#0b0e13';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Recessed inner web ring
      ctx.fillStyle = '#1c222b';
      ctx.beginPath();
      ctx.arc(0, 0, rIn * 0.78, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Hazard warning ring strip when hazard_steel material is active
      if (ramMat === 'hazard_steel') {
        ctx.strokeStyle = tex.hazard || '#f59e0b';
        ctx.lineWidth = Math.max(4, rIn * 0.13);
        ctx.beginPath();
        ctx.arc(0, 0, rIn * 0.86, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 5 machined lightening weight-reduction bores
      const holeCount = 5;
      for (let i = 0; i < holeCount; i++) {
        const ha = (i / holeCount) * Math.PI * 2;
        const hx = Math.cos(ha) * (rIn * 0.52);
        const hy = Math.sin(ha) * (rIn * 0.52);
        ctx.fillStyle = '#090c10';
        ctx.beginPath();
        ctx.arc(hx, hy, rIn * 0.16, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.14)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      // Forged center axle boss + bolts
      ctx.fillStyle = tex.brushedSteel || '#94a3b8';
      ctx.beginPath();
      ctx.arc(0, 0, rIn * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#090b0f';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Amber bronze collar
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.arc(0, 0, rIn * 0.14, 0, Math.PI * 2);
      ctx.fill();
      // Keyway notch
      ctx.fillStyle = '#090b0f';
      ctx.fillRect(-3, -rIn * 0.14, 6, rIn * 0.1);
    }
    ctx.restore();
  }

  private drawCollider(
    ctx: CanvasRenderingContext2D,
    c: MachineCollider,
    tex: TextureBank,
    ramMat: RamMaterialId,
    heat: number
  ) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.angle);

    ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 5;

    const isAnvil = c.role === 'anvil' || c.role === 'pin';
    const baseFill = isAnvil ? (tex.castIron || '#2b323d') : this.getMaterialFill(ramMat, tex);

    if (c.kind === 'disc') {
      const r = c.r;
      const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 2, 0, 0, r);
      g.addColorStop(0, '#cbd5e1');
      g.addColorStop(0.5, '#475569');
      g.addColorStop(1, '#11161f');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = ramMat === 'neon_titanium' ? '#22d3ee' : '#090b0f';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      // Hardened brass center dowel
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
      this.drawHexBolt(ctx, 0, 0, r * 0.25, c.angle);
      ctx.restore();
      return;
    }

    if (c.kind === 'capsule') {
      const hw = c.hw;
      const r = c.r;
      ctx.beginPath();
      ctx.roundRect(-hw - r, -r, (hw + r) * 2, r * 2, r);
      ctx.fillStyle = baseFill;
      ctx.fill();
      ctx.shadowBlur = 0;

      // Cylindrical metallic reflection across curved forged hook/pipe!
      const cg = ctx.createLinearGradient(0, -r, 0, r);
      cg.addColorStop(0, 'rgba(255,255,255,0.3)');
      cg.addColorStop(0.32, 'rgba(255,255,255,0.05)');
      cg.addColorStop(0.75, 'rgba(0,0,0,0.34)');
      cg.addColorStop(1, 'rgba(0,0,0,0.52)');
      ctx.fillStyle = cg;
      ctx.fill();

      // Hazard collar tips on active crushing end
      if (ramMat === 'hazard_steel' && c.stripes && c.stripes !== 'none') {
        ctx.save();
        ctx.clip();
        ctx.fillStyle = tex.hazard || '#f59e0b';
        if (c.stripes === 'right' || c.stripes === 'both') {
          ctx.fillRect(hw - 12, -r, 12, r * 2);
        }
        ctx.restore();
      }

      ctx.strokeStyle =
        ramMat === 'neon_titanium'
          ? '#22d3ee'
          : ramMat === 'molten_iron'
          ? `rgba(251, 146, 60, ${0.65 + heat * 0.35})`
          : '#090b0f';
      ctx.lineWidth = ramMat === 'neon_titanium' ? 2.4 : 2.1;
      ctx.stroke();

      // Rivet pins at segment joints
      if (r >= 10) {
        this.drawHexBolt(ctx, -hw, 0, Math.min(4.2, r * 0.27), 0);
        this.drawHexBolt(ctx, hw, 0, Math.min(4.2, r * 0.27), 0.5);
      }

      if (c.label && hw > 35) {
        ctx.fillStyle = '#f8fafc';
        ctx.font = '700 8.5px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(c.label, 0, 0.5);
      }
      ctx.restore();
      return;
    }

    // OBB — Heavy CNC-machined steel block, hydraulic press platen, anvil, or shear blade!
    const hw = c.hw;
    const hh = c.hh;
    const w = hw * 2;
    const h = hh * 2;
    const cham = Math.min(4.5, hw * 0.15, hh * 0.18);

    ctx.beginPath();
    ctx.moveTo(-hw + cham, -hh);
    ctx.lineTo(hw - cham, -hh);
    ctx.lineTo(hw, -hh + cham);
    ctx.lineTo(hw, hh - cham);
    ctx.lineTo(hw - cham, hh);
    ctx.lineTo(-hw + cham, hh);
    ctx.lineTo(-hw, hh - cham);
    ctx.lineTo(-hw, -hh + cham);
    ctx.closePath();

    ctx.fillStyle = baseFill;
    ctx.fill();
    ctx.shadowBlur = 0;

    // 3D Overhead metallic lighting sheen
    const lg = ctx.createLinearGradient(0, -hh, 0, hh);
    lg.addColorStop(0, 'rgba(255,255,255,0.24)');
    lg.addColorStop(0.35, 'rgba(255,255,255,0.03)');
    lg.addColorStop(0.72, 'rgba(0,0,0,0.24)');
    lg.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = lg;
    ctx.fill();

    // Recessed interior forged pocket for massive blocks
    if (w > 85 && h > 32) {
      ctx.fillStyle = 'rgba(8, 12, 18, 0.22)';
      ctx.fillRect(-hw + 12, -hh + 8, w - 24, h - 16);
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1;
      ctx.strokeRect(-hw + 12, -hh + 8, w - 24, h - 16);
    }

    // Worn safety hazard stripes along industrial rams & anvils!
    const showHazard =
      ramMat === 'hazard_steel' || (isAnvil && c.stripes && c.stripes !== 'none');
    if (showHazard && c.stripes && c.stripes !== 'none') {
      const sh = Math.min(11, Math.max(5.5, Math.min(w, h) * 0.24));
      ctx.save();
      ctx.clip();
      ctx.fillStyle = tex.hazard || '#f59e0b';
      if (c.stripes === 'bottom' || c.stripes === 'both') {
        ctx.fillRect(-hw, hh - sh, w, sh);
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(-hw, hh - sh, w, 1.2);
      }
      if (c.stripes === 'top' || c.stripes === 'both') {
        ctx.fillStyle = tex.hazard || '#f59e0b';
        ctx.fillRect(-hw, -hh, w, sh);
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(-hw, -hh + sh - 1.2, w, 1.2);
      }
      if (c.stripes === 'left') {
        ctx.fillRect(-hw, -hh, sh, h);
      }
      if (c.stripes === 'right') {
        ctx.fillRect(hw - sh, -hh, sh, h);
      }
      ctx.restore();
    }

    // Hardened gleaming bevel edge for shear blades (Scissors & Guillotine!)
    if (c.role === 'blade') {
      const edgeY = c.id === 'blade_bot' ? -hh : hh - 7;
      const bg = ctx.createLinearGradient(0, edgeY, 0, edgeY + 7);
      bg.addColorStop(0, '#f8fafc');
      bg.addColorStop(0.5, '#cbd5e1');
      bg.addColorStop(1, '#475569');
      ctx.fillStyle = bg;
      ctx.fillRect(-hw + 2, edgeY, w - 4, 7);
    }

    // Bright worn friction lip + subtle orange heat glow on active crushing edge!
    if (c.active && c.crushEdge) {
      const glow = ramMat === 'molten_iron' ? 0.85 : heat * 0.72;
      ctx.fillStyle = glow > 0.12 ? `rgba(251, 146, 60, ${glow})` : 'rgba(226, 232, 240, 0.35)';
      if (c.crushEdge === 'bottom') ctx.fillRect(-hw + 3, hh - 3, w - 6, 3);
      else if (c.crushEdge === 'top') ctx.fillRect(-hw + 3, -hh, w - 6, 3);
      else if (c.crushEdge === 'left') ctx.fillRect(-hw, -hh + 3, 3, h - 6);
      else if (c.crushEdge === 'right') ctx.fillRect(hw - 3, -hh + 3, 3, h - 6);
    }

    // Crisp outer dark border + neon titanium glow if selected
    ctx.strokeStyle =
      ramMat === 'neon_titanium' && !isAnvil
        ? '#22d3ee'
        : ramMat === 'molten_iron' && !isAnvil
        ? '#fb923c'
        : '#080a0e';
    ctx.lineWidth = ramMat === 'neon_titanium' && !isAnvil ? 2.4 : 2.1;
    ctx.stroke();

    // Inner bright top-left machined chamfer highlight
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-hw + cham, hh - 2);
    ctx.lineTo(-hw + 1.5, -hh + cham);
    ctx.lineTo(hw - cham, -hh + 1.5);
    ctx.stroke();

    // Hex bolts embedded along face
    if (c.bolts && c.bolts > 0 && w > 28 && h > 16) {
      const br = Math.min(3.8, Math.min(w, h) * 0.14);
      const padX = Math.min(12, hw * 0.35);
      const padY = Math.min(9, hh * 0.36);
      if (w >= h) {
        const cols = Math.max(2, Math.ceil(c.bolts / 2));
        for (let i = 0; i < cols; i++) {
          const t = cols === 1 ? 0.5 : i / (cols - 1);
          const bx = -hw + padX + t * (w - padX * 2);
          this.drawHexBolt(ctx, bx, -hh + padY, br, i * 0.4);
          if (h > 30 && c.stripes !== 'bottom') {
            this.drawHexBolt(ctx, bx, hh - padY, br, i * 0.7);
          }
        }
      } else {
        const rows = Math.max(2, Math.ceil(c.bolts / 2));
        for (let i = 0; i < rows; i++) {
          const t = rows === 1 ? 0.5 : i / (rows - 1);
          const by = -hh + padY + t * (h - padY * 2);
          this.drawHexBolt(ctx, 0, by, br, i * 0.5);
        }
      }
    }

    // Stenciled industrial metal name badge
    if (c.label && w > 48 && h > 22) {
      ctx.save();
      if (h > w * 1.4) ctx.rotate(-Math.PI * 0.5);
      ctx.fillStyle = 'rgba(9, 12, 17, 0.72)';
      const bw = Math.min(Math.max(w, h) - 18, c.label.length * 6.5 + 10);
      ctx.fillRect(-bw * 0.5, -6.5, bw, 13);
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(-bw * 0.5, -6.5, bw, 13);
      ctx.fillStyle = isAnvil ? '#94a3b8' : '#f1f5f9';
      ctx.font = '700 8px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(c.label, 0, 0.5);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawHexBolt(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    // Socket recess shadow
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.arc(0.4, 0.6, r * 1.15, 0, Math.PI * 2);
    ctx.fill();

    // Machined hex nut head
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = '#94a3b8';
    ctx.fill();
    ctx.strokeStyle = '#11151c';
    ctx.lineWidth = 0.9;
    ctx.stroke();

    // Inner Allen socket dimple
    ctx.fillStyle = '#1e2530';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
    // Specular glint
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.arc(-r * 0.25, -r * 0.25, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawBalls(ctx: CanvasRenderingContext2D, balls: SimBall[], config: SimConfig) {
    const n = balls.length;
    const style = config.ballStyle;
    const highCount = n > 750;
    const hasCustomImg = this.customBallImg !== null;

    for (let i = 0; i < n; i++) {
      const b = balls[i];
      const r = b.r;
      const deformed = b.squash > 0.025;

      ctx.save();
      ctx.translate(b.x, b.y);
      if (deformed) {
        ctx.rotate(b.squashAngle);
        // Volume-preserving physical compression along exact pinch axis!
        const sx = Math.max(0.52, 1 - b.squash);
        const sy = 1 / Math.sqrt(sx);
        ctx.scale(sx, sy);
        ctx.rotate(-b.squashAngle);
      }

      if (hasCustomImg && this.customBallImg) {
        ctx.rotate(b.angle);
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(this.customBallImg, -r, -r, r * 2, r * 2);
        // Subtle glossy dome shading over custom photo
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.beginPath();
        ctx.arc(-r * 0.28, -r * 0.28, r * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.45)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(0, 0, r - 0.5, 0, Math.PI * 2);
        ctx.stroke();
      } else if (style === 'pixel_block') {
        ctx.fillStyle = b.color;
        ctx.fillRect(-r * 0.88, -r * 0.88, r * 1.76, r * 1.76);
        ctx.fillStyle = 'rgba(255,255,255,0.38)';
        ctx.fillRect(-r * 0.88, -r * 0.88, r * 1.76, r * 0.36);
        ctx.fillRect(-r * 0.88, -r * 0.88, r * 0.36, r * 1.76);
        ctx.strokeStyle = 'rgba(0,0,0,0.55)';
        ctx.lineWidth = 0.8;
        ctx.strokeRect(-r * 0.88, -r * 0.88, r * 1.76, r * 1.76);
      } else if (highCount) {
        // Ultra-fast high-count crisp metallic/glossy shading (maintains 60 FPS even at 1,800+ balls!)
        ctx.fillStyle = style === 'chrome_bearing' ? '#cbd5e1' : b.color;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();

        // Dark underside rim
        ctx.strokeStyle = 'rgba(0,0,0,0.45)';
        ctx.lineWidth = 0.75;
        ctx.stroke();

        // Crisp specular dot
        ctx.fillStyle = 'rgba(255,255,255,0.68)';
        ctx.beginPath();
        ctx.arc(-r * 0.3, -r * 0.32, Math.max(1.1, r * 0.28), 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Rich spherical studio rendering
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);

        if (style === 'chrome_bearing') {
          const g = ctx.createRadialGradient(-r * 0.35, -r * 0.38, r * 0.08, 0, 0, r);
          g.addColorStop(0, '#ffffff');
          g.addColorStop(0.28, '#e2e8f0');
          g.addColorStop(0.62, b.color);
          g.addColorStop(0.88, '#1e293b');
          g.addColorStop(1, '#64748b');
          ctx.fillStyle = g;
          ctx.fill();
        } else if (style === 'glass_crystal') {
          const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.05, 0, 0, r);
          g.addColorStop(0, 'rgba(255,255,255,0.85)');
          g.addColorStop(0.45, b.color + '88');
          g.addColorStop(0.85, b.color + 'cc');
          g.addColorStop(1, '#ffffffaa');
          ctx.fillStyle = g;
          ctx.fill();
        } else if (style === 'neon_core') {
          ctx.fillStyle = '#0f172a';
          ctx.fill();
          ctx.strokeStyle = b.color;
          ctx.lineWidth = Math.max(1.5, r * 0.28);
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
          ctx.fill();
        } else if (style === 'marble_stone') {
          ctx.fillStyle = b.color;
          ctx.fill();
          ctx.save();
          ctx.clip();
          ctx.rotate(b.angle);
          ctx.strokeStyle = 'rgba(255,255,255,0.45)';
          ctx.lineWidth = Math.max(1, r * 0.22);
          ctx.beginPath();
          ctx.moveTo(-r, -r * 0.3);
          ctx.quadraticCurveTo(0, r * 0.4, r, -r * 0.2);
          ctx.stroke();
          ctx.restore();
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          ctx.beginPath();
          ctx.arc(-r * 0.3, -r * 0.3, r * 0.26, 0, Math.PI * 2);
          ctx.fill();
        } else if (style === 'hazard_orb') {
          ctx.fillStyle = b.color;
          ctx.fill();
          ctx.save();
          ctx.clip();
          ctx.rotate(b.angle);
          ctx.fillStyle = 'rgba(15,18,24,0.65)';
          ctx.fillRect(-r, -r * 0.22, r * 2, r * 0.44);
          ctx.restore();
          ctx.fillStyle = 'rgba(255,255,255,0.52)';
          ctx.beginPath();
          ctx.arc(-r * 0.3, -r * 0.32, r * 0.24, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // glossy_candy (iconic crisp Splitworks / NexusBoxLab shading)
          const g = ctx.createRadialGradient(-r * 0.32, -r * 0.35, r * 0.08, 0, 0, r * 1.06);
          g.addColorStop(0, '#ffffff');
          g.addColorStop(0.24, b.color);
          g.addColorStop(0.84, b.color);
          g.addColorStop(1, 'rgba(6, 8, 12, 0.82)');
          ctx.fillStyle = g;
          ctx.fill();
        }

        // Subtle crisp outline so dense packed clusters read individually!
        if (style !== 'neon_core') {
          ctx.strokeStyle = 'rgba(0, 0, 0, 0.48)';
          ctx.lineWidth = Math.max(0.7, r * 0.11);
          ctx.stroke();
        }
      }

      // Authentic compression strain glow right as a ball is physically squeezed flat before splitting!
      if (b.strain > 0.22) {
        ctx.fillStyle = `rgba(255, 245, 200, ${Math.min(0.75, b.strain * 0.65)})`;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.birthFlash > 0.15) {
        ctx.strokeStyle = `rgba(255,255,255,${b.birthFlash * 0.8})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, r * (1 + (1 - b.birthFlash) * 0.35), 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  private drawShockwavesAndParticles(ctx: CanvasRenderingContext2D, sim: PhysicsSimulation) {
    // Shockwaves
    for (const sw of sim.shockwaves) {
      const a = 1 - sw.life / sw.maxLife;
      ctx.save();
      ctx.globalAlpha = a * 0.85;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = sw.lineWidth;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Particles
    for (const p of sim.particles) {
      const u = p.life / p.maxLife;
      const alpha = 1 - u;
      ctx.save();
      if (p.kind === 'spark' || p.kind === 'plasma') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.px - p.vx * 0.012, p.py - p.vy * 0.012);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      } else if (p.kind === 'steam') {
        ctx.globalAlpha = alpha * 0.24;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'confetti') {
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size, -p.size * 0.45, p.size * 2, p.size * 0.9);
      } else {
        ctx.globalAlpha = alpha * 0.9;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 - u * 0.4), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  /**
   * Debug overlay visually proving our STRICT physics rule:
   * shows bright red/cyan opposing compression normal vectors (dot <= -0.45) on squeezed balls!
   */
  private drawPinchDebugVectors(ctx: CanvasRenderingContext2D, balls: SimBall[]) {
    ctx.save();
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      if (!b.dbgActive) continue;
      const len = b.r + 12;
      // Highlight squeezed ball ring
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r + 2.5, 0, Math.PI * 2);
      ctx.stroke();

      // Contact normal A (incoming arrow)
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(b.x - b.dbgNx1 * len, b.y - b.dbgNy1 * len);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      // Opposing contact normal B
      ctx.strokeStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(b.x - b.dbgNx2 * len, b.y - b.dbgNy2 * len);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * Embedded mechanical brass-bezel analog MPa pressure gauge mounted beside the chamber!
   */
  private drawAnalogPressureDial(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    mpa: number,
    maxMpa: number,
    integrity: number
  ) {
    ctx.save();
    ctx.translate(x, y);

    // Outer steel bezel
    const bz = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 4, 0, 0, r);
    bz.addColorStop(0, '#94a3b8');
    bz.addColorStop(0.7, '#334155');
    bz.addColorStop(1, '#0f172a');
    ctx.fillStyle = bz;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#07090c';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Dark dial face
    ctx.fillStyle = '#0b0e14';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2);
    ctx.fill();

    // Scale arcs (green -> amber -> red danger zone)
    const start = Math.PI * 0.75;
    const sweep = Math.PI * 1.5;
    const drawArc = (f0: number, f1: number, col: string) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.68, start + sweep * f0, start + sweep * f1);
      ctx.stroke();
    };
    drawArc(0, 0.5, '#10b981');
    drawArc(0.5, 0.78, '#f59e0b');
    drawArc(0.78, 1.0, '#ef4444');

    // Ticks
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 10; i++) {
      const a = start + (i / 10) * sweep;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55);
      ctx.lineTo(Math.cos(a) * r * 0.74, Math.sin(a) * r * 0.74);
      ctx.stroke();
    }

    // Needle
    const ratio = Math.max(0, Math.min(1.06, mpa / Math.max(40, maxMpa)));
    const jitter = integrity < 55 ? (Math.random() - 0.5) * 0.08 : 0;
    const na = start + sweep * ratio + jitter;
    ctx.strokeStyle = ratio > 0.75 ? '#ef4444' : '#f59e0b';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-Math.cos(na) * r * 0.2, -Math.sin(na) * r * 0.2);
    ctx.lineTo(Math.cos(na) * r * 0.62, Math.sin(na) * r * 0.62);
    ctx.stroke();

    // Pivot cap
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
    ctx.fill();

    // Digital MPa readout
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 8px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.round(mpa)}`, 0, r * 0.44);
    ctx.fillStyle = '#64748b';
    ctx.font = '600 6px "JetBrains Mono", monospace';
    ctx.fillText('MPa', 0, r * 0.62);

    ctx.restore();
  }

  private drawViralOverlay(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    sim: PhysicsSimulation,
    config: SimConfig,
    isPortrait: boolean
  ) {
    ctx.save();
    const topPad = isPortrait ? h * 0.065 : h * 0.045;
    const headlineSize = isPortrait ? Math.max(16, Math.round(w * 0.052)) : Math.max(15, Math.round(Math.min(w, h) * 0.036));
    const headline = config.headlineText.replace('{goal}', config.targetBallGoal.toLocaleString('tr-TR'));

    // Crisp drop-shadowed viral hook question (Splitworks Rule #10!)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = `700 ${headlineSize}px "Space Grotesk", sans-serif`;
    ctx.shadowColor = 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(headline, w * 0.5, topPad);

    // Large tabular live ball count & goal readout
    const countSize = isPortrait ? Math.max(26, Math.round(w * 0.088)) : Math.max(22, Math.round(Math.min(w, h) * 0.054));
    const countY = topPad + headlineSize + (isPortrait ? 10 : 6);
    const displayCount = sim.shattered && sim.shatterBallCount !== null ? sim.shatterBallCount : sim.balls.length;
    ctx.font = `700 ${countSize}px "JetBrains Mono", monospace`;
    ctx.fillStyle = sim.shattered ? '#f59e0b' : sim.integrityPct < 35 ? '#fb7185' : '#ffffff';
    ctx.fillText(`${displayCount.toLocaleString('tr-TR')}`, w * 0.5, countY);

    // Compact progress line toward goal
    const barW = isPortrait ? w * 0.54 : Math.min(260, w * 0.34);
    const barY = countY + countSize + 4;
    const frac = Math.min(1, displayCount / Math.max(1, config.targetBallGoal));
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.roundRect((w - barW) * 0.5, barY, barW, 4.5, 999);
    ctx.fill();
    ctx.fillStyle = sim.shattered ? '#ef4444' : '#f59e0b';
    ctx.beginPath();
    ctx.roundRect((w - barW) * 0.5, barY, Math.max(4, barW * frac), 4.5, 999);
    ctx.fill();

    // Subtle channel watermark near bottom of vertical frame
    if (config.watermark.trim()) {
      ctx.fillStyle = 'rgba(226, 232, 240, 0.42)';
      ctx.font = `600 ${isPortrait ? 12 : 11}px "JetBrains Mono", monospace`;
      ctx.textBaseline = 'bottom';
      ctx.fillText(config.watermark.trim(), w * 0.5, h - (isPortrait ? 22 : 16));
    }

    ctx.restore();
  }
}
