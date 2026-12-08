export interface TextureBank {
  steel: CanvasPattern | null;
  cast: CanvasPattern | null;
  carbon: CanvasPattern | null;
  granite: CanvasPattern | null;
  wood: CanvasPattern | null;
  hazard: CanvasPattern | null;
  hazardSmall: CanvasPattern | null;
  diamondPlate: CanvasPattern | null;
  concrete: CanvasPattern | null;
  steelCanvas: HTMLCanvasElement;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let cachedBank: TextureBank | null = null;

export function getTextureBank(targetCtx: CanvasRenderingContext2D): TextureBank {
  if (cachedBank) return cachedBank;

  // 1. Brushed Stainless Steel overlay (alpha-blended hairlines + micro-scratches)
  const [steelC, sCtx] = makeCanvas(128, 128);
  const r1 = seededRand(101);
  sCtx.clearRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y++) {
    const bright = r1() > 0.5;
    const alpha = 0.025 + r1() * 0.065;
    sCtx.fillStyle = bright ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha * 1.15})`;
    sCtx.fillRect(0, y, 128, 1);
  }
  // Fine horizontal machining streaks
  for (let i = 0; i < 60; i++) {
    const y = r1() * 128;
    const x = r1() * 128;
    const w = 16 + r1() * 48;
    sCtx.strokeStyle = r1() > 0.45 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.09)';
    sCtx.lineWidth = 0.7;
    sCtx.beginPath();
    sCtx.moveTo(x, y);
    sCtx.lineTo(x + w, y + (r1() - 0.5) * 0.6);
    sCtx.stroke();
  }
  // A few authentic workshop micro-scuffs
  for (let i = 0; i < 10; i++) {
    const x = r1() * 128;
    const y = r1() * 128;
    const a = (r1() - 0.5) * 1.1;
    const len = 8 + r1() * 18;
    sCtx.strokeStyle = 'rgba(255,255,255,0.06)';
    sCtx.lineWidth = 0.6;
    sCtx.beginPath();
    sCtx.moveTo(x, y);
    sCtx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    sCtx.stroke();
  }

  // 2. Hammered Cast Iron grain overlay
  const [castC, cCtx] = makeCanvas(96, 96);
  const r2 = seededRand(202);
  for (let i = 0; i < 900; i++) {
    const x = r2() * 96;
    const y = r2() * 96;
    const sz = 0.8 + r2() * 2.1;
    const light = r2() > 0.52;
    cCtx.fillStyle = light
      ? `rgba(255,255,255,${0.02 + r2() * 0.045})`
      : `rgba(0,0,0,${0.03 + r2() * 0.075})`;
    cCtx.fillRect(x, y, sz, sz);
  }
  for (let i = 0; i < 24; i++) {
    const x = r2() * 96;
    const y = r2() * 96;
    const rad = 2 + r2() * 5;
    cCtx.fillStyle = r2() > 0.5 ? 'rgba(255,255,255,0.022)' : 'rgba(0,0,0,0.045)';
    cCtx.beginPath();
    cCtx.arc(x, y, rad, 0, Math.PI * 2);
    cCtx.fill();
  }

  // 3. Carbon Fiber diagonal twill weave
  const [carbC, cbCtx] = makeCanvas(16, 16);
  cbCtx.fillStyle = 'rgba(0,0,0,0.28)';
  cbCtx.fillRect(0, 0, 16, 16);
  for (let y = 0; y < 16; y += 4) {
    for (let x = 0; x < 16; x += 8) {
      const shift = (y / 4) * 2;
      const gx = (x + shift) % 16;
      const g = cbCtx.createLinearGradient(gx, y, gx + 4, y + 4);
      g.addColorStop(0, 'rgba(255,255,255,0.16)');
      g.addColorStop(0.5, 'rgba(255,255,255,0.04)');
      g.addColorStop(1, 'rgba(0,0,0,0.22)');
      cbCtx.fillStyle = g;
      cbCtx.fillRect(gx, y, 4, 4);
      if (gx + 4 > 16) cbCtx.fillRect(0, y, gx + 4 - 16, 4);
    }
  }

  // 4. Granite mineral speckle
  const [granC, gCtx] = makeCanvas(96, 96);
  const r4 = seededRand(404);
  for (let i = 0; i < 1200; i++) {
    const x = r4() * 96;
    const y = r4() * 96;
    const s = 1 + r4() * 2.5;
    const v = r4();
    if (v > 0.72) gCtx.fillStyle = 'rgba(240,242,245,0.14)';
    else if (v < 0.35) gCtx.fillStyle = 'rgba(15,17,20,0.2)';
    else gCtx.fillStyle = 'rgba(130,130,125,0.08)';
    gCtx.fillRect(x, y, s, s);
  }

  // 5. Oiled Oak Wood grain
  const [woodC, wCtx] = makeCanvas(128, 64);
  const r5 = seededRand(505);
  for (let y = 0; y < 64; y++) {
    const wave = Math.sin(y * 0.42) * 0.5 + 0.5;
    wCtx.fillStyle =
      wave > 0.5
        ? `rgba(255,220,160,${0.03 + wave * 0.05})`
        : `rgba(30,14,4,${0.06 + (1 - wave) * 0.1})`;
    wCtx.fillRect(0, y, 128, 1);
  }
  for (let i = 0; i < 18; i++) {
    const y = r5() * 64;
    wCtx.strokeStyle = 'rgba(35,16,5,0.16)';
    wCtx.lineWidth = 0.8 + r5() * 1.2;
    wCtx.beginPath();
    wCtx.moveTo(0, y);
    wCtx.bezierCurveTo(40, y + (r5() - 0.5) * 6, 88, y + (r5() - 0.5) * 6, 128, y);
    wCtx.stroke();
  }

  // 6. Worn OSHA Yellow-Black Diagonal Hazard Stripes (standard)
  const [hazC, hCtx] = makeCanvas(32, 32);
  hCtx.fillStyle = '#e5a10a';
  hCtx.fillRect(0, 0, 32, 32);
  hCtx.fillStyle = '#15181d';
  hCtx.beginPath();
  hCtx.moveTo(-8, 32);
  hCtx.lineTo(16, 8);
  hCtx.lineTo(16, -8);
  hCtx.lineTo(-8, 16);
  hCtx.closePath();
  hCtx.fill();
  hCtx.beginPath();
  hCtx.moveTo(8, 40);
  hCtx.lineTo(40, 8);
  hCtx.lineTo(40, -8);
  hCtx.lineTo(8, 24);
  hCtx.closePath();
  hCtx.fill();
  // Slight industrial wear scuffing on hazard paint
  const r6 = seededRand(606);
  for (let i = 0; i < 65; i++) {
    hCtx.fillStyle = r6() > 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,245,200,0.08)';
    hCtx.fillRect(r6() * 32, r6() * 32, 1.5, 1.5);
  }

  // 7. Compact Hazard Stripes for thin crushing edges
  const [hazSC, hsCtx] = makeCanvas(18, 18);
  hsCtx.fillStyle = '#eba70c';
  hsCtx.fillRect(0, 0, 18, 18);
  hsCtx.strokeStyle = '#14171c';
  hsCtx.lineWidth = 6.2;
  hsCtx.beginPath();
  hsCtx.moveTo(-6, 18);
  hsCtx.lineTo(18, -6);
  hsCtx.moveTo(3, 27);
  hsCtx.lineTo(27, 3);
  hsCtx.stroke();
  hsCtx.fillStyle = 'rgba(0,0,0,0.08)';
  for (let i = 0; i < 22; i++) {
    hsCtx.fillRect(r6() * 18, r6() * 18, 1, 1);
  }

  // 8. Diamond-Tread Steel Floor Plate
  const [diaC, dCtx] = makeCanvas(48, 48);
  dCtx.fillStyle = '#11151b';
  dCtx.fillRect(0, 0, 48, 48);
  const drawLug = (cx: number, cy: number, angle: number) => {
    dCtx.save();
    dCtx.translate(cx, cy);
    dCtx.rotate(angle);
    dCtx.fillStyle = '#1c222c';
    dCtx.beginPath();
    dCtx.ellipse(0, 0, 6.5, 2.0, 0, 0, Math.PI * 2);
    dCtx.fill();
    dCtx.fillStyle = 'rgba(255,255,255,0.055)';
    dCtx.beginPath();
    dCtx.ellipse(-0.6, -0.5, 5.2, 0.9, 0, 0, Math.PI * 2);
    dCtx.fill();
    dCtx.restore();
  };
  drawLug(12, 12, Math.PI / 4);
  drawLug(36, 12, -Math.PI / 4);
  drawLug(12, 36, -Math.PI / 4);
  drawLug(36, 36, Math.PI / 4);

  // 9. Concrete Industrial Test Bay
  const [concC, cnCtx] = makeCanvas(160, 160);
  const r9 = seededRand(909);
  cnCtx.fillStyle = '#14171c';
  cnCtx.fillRect(0, 0, 160, 160);
  for (let i = 0; i < 1600; i++) {
    const x = r9() * 160;
    const y = r9() * 160;
    cnCtx.fillStyle = r9() > 0.5 ? 'rgba(255,255,255,0.022)' : 'rgba(0,0,0,0.055)';
    cnCtx.fillRect(x, y, 1 + r9() * 2.5, 1 + r9() * 2.5);
  }
  cnCtx.strokeStyle = 'rgba(255,255,255,0.025)';
  cnCtx.lineWidth = 1;
  cnCtx.strokeRect(0.5, 0.5, 159, 159);

  cachedBank = {
    steel: targetCtx.createPattern(steelC, 'repeat'),
    cast: targetCtx.createPattern(castC, 'repeat'),
    carbon: targetCtx.createPattern(carbC, 'repeat'),
    granite: targetCtx.createPattern(granC, 'repeat'),
    wood: targetCtx.createPattern(woodC, 'repeat'),
    hazard: targetCtx.createPattern(hazC, 'repeat'),
    hazardSmall: targetCtx.createPattern(hazSC, 'repeat'),
    diamondPlate: targetCtx.createPattern(diaC, 'repeat'),
    concrete: targetCtx.createPattern(concC, 'repeat'),
    steelCanvas: steelC,
  };
  return cachedBank;
}
