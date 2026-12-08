export interface TextureBank {
  brushedSteel: CanvasPattern | null;
  forgedIron: CanvasPattern | null;
  carbonFiber: CanvasPattern | null;
  hazardYellow: CanvasPattern | null;
  hazardRed: CanvasPattern | null;
  granite: CanvasPattern | null;
  wood: CanvasPattern | null;
  concrete: CanvasPattern | null;
  copper: CanvasPattern | null;
  diamondPlate: CanvasPattern | null;
}

function makeOffscreen(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function seededRand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let cachedBank: TextureBank | null = null;

export function getTextureBank(targetCtx: CanvasRenderingContext2D): TextureBank {
  if (cachedBank) return cachedBank;
  const rand = seededRand(421337);

  // 1. Brushed CNC Steel
  const [steelC, sCtx] = makeOffscreen(128, 128);
  const sg = sCtx.createLinearGradient(0, 0, 0, 128);
  sg.addColorStop(0, '#5f6b7a');
  sg.addColorStop(0.5, '#7c8899');
  sg.addColorStop(1, '#55606e');
  sCtx.fillStyle = sg;
  sCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 420; i++) {
    const y = rand() * 128;
    const x = rand() * 128;
    const len = 16 + rand() * 64;
    const light = rand() > 0.48;
    sCtx.strokeStyle = light ? `rgba(255,255,255,${0.04 + rand() * 0.08})` : `rgba(0,0,0,${0.05 + rand() * 0.09})`;
    sCtx.lineWidth = 0.6 + rand() * 0.8;
    sCtx.beginPath();
    sCtx.moveTo(x - len * 0.5, y);
    sCtx.lineTo(x + len * 0.5, y + (rand() - 0.5) * 0.7);
    sCtx.stroke();
  }

  // 2. Forged Cast Iron
  const [ironC, iCtx] = makeOffscreen(96, 96);
  iCtx.fillStyle = '#2c333f';
  iCtx.fillRect(0, 0, 96, 96);
  for (let i = 0; i < 700; i++) {
    const x = rand() * 96;
    const y = rand() * 96;
    const r = 0.6 + rand() * 2.1;
    iCtx.fillStyle = rand() > 0.5 ? `rgba(180,195,215,${0.03 + rand() * 0.05})` : `rgba(5,7,10,${0.12 + rand() * 0.14})`;
    iCtx.beginPath();
    iCtx.arc(x, y, r, 0, Math.PI * 2);
    iCtx.fill();
  }

  // 3. Carbon Fiber Woven Twill
  const [carbC, cCtx] = makeOffscreen(16, 16);
  cCtx.fillStyle = '#12151c';
  cCtx.fillRect(0, 0, 16, 16);
  const drawWeave = (x: number, y: number, bright: boolean) => {
    const g = cCtx.createLinearGradient(x, y, x + 8, y + 8);
    g.addColorStop(0, bright ? '#353d4b' : '#1b2029');
    g.addColorStop(0.5, bright ? '#222833' : '#141820');
    g.addColorStop(1, '#0e1116');
    cCtx.fillStyle = g;
    cCtx.fillRect(x, y, 7.5, 7.5);
  };
  drawWeave(0, 0, true);
  drawWeave(8, 0, false);
  drawWeave(0, 8, false);
  drawWeave(8, 8, true);

  // 4. Hazard Yellow/Black Industrial Stripes
  const [hazC, hCtx] = makeOffscreen(32, 32);
  hCtx.fillStyle = '#f5b400';
  hCtx.fillRect(0, 0, 32, 32);
  hCtx.fillStyle = '#14171d';
  hCtx.beginPath();
  hCtx.moveTo(-16, 32);
  hCtx.lineTo(16, 0);
  hCtx.lineTo(28, 0);
  hCtx.lineTo(-4, 32);
  hCtx.closePath();
  hCtx.fill();
  hCtx.beginPath();
  hCtx.moveTo(16, 32);
  hCtx.lineTo(48, 0);
  hCtx.lineTo(60, 0);
  hCtx.lineTo(28, 32);
  hCtx.closePath();
  hCtx.fill();
  // Subtle grime flecks
  for (let i = 0; i < 45; i++) {
    hCtx.fillStyle = `rgba(0,0,0,${rand() * 0.14})`;
    hCtx.fillRect(rand() * 32, rand() * 32, 1.5, 1.5);
  }

  // 5. Hazard Red/Black
  const [hazRC, hrCtx] = makeOffscreen(32, 32);
  hrCtx.fillStyle = '#dc2626';
  hrCtx.fillRect(0, 0, 32, 32);
  hrCtx.fillStyle = '#181014';
  hrCtx.beginPath();
  hrCtx.moveTo(-16, 32);
  hrCtx.lineTo(16, 0);
  hrCtx.lineTo(28, 0);
  hrCtx.lineTo(-4, 32);
  hrCtx.closePath();
  hrCtx.fill();
  hrCtx.beginPath();
  hrCtx.moveTo(16, 32);
  hrCtx.lineTo(48, 0);
  hrCtx.lineTo(60, 0);
  hrCtx.lineTo(28, 32);
  hrCtx.closePath();
  hrCtx.fill();

  // 6. Granite
  const [granC, gCtx] = makeOffscreen(96, 96);
  gCtx.fillStyle = '#5c5852';
  gCtx.fillRect(0, 0, 96, 96);
  const gColors = ['#292524', '#a8a29e', '#d6d3d1', '#44403c', '#78716c'];
  for (let i = 0; i < 900; i++) {
    gCtx.fillStyle = gColors[Math.floor(rand() * gColors.length)];
    gCtx.globalAlpha = 0.25 + rand() * 0.45;
    gCtx.fillRect(rand() * 96, rand() * 96, 1 + rand() * 2.5, 1 + rand() * 2.5);
  }
  gCtx.globalAlpha = 1;

  // 7. Oak Wood
  const [woodC, wCtx] = makeOffscreen(128, 128);
  wCtx.fillStyle = '#8b5a2b';
  wCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 2) {
    const wave = Math.sin(y * 0.14) * 0.5 + 0.5;
    wCtx.strokeStyle = wave > 0.5 ? 'rgba(55, 29, 10, 0.28)' : 'rgba(218, 165, 105, 0.16)';
    wCtx.lineWidth = 1 + rand() * 1.4;
    wCtx.beginPath();
    wCtx.moveTo(0, y);
    wCtx.bezierCurveTo(42, y + Math.sin(y * 0.2) * 3, 84, y - Math.cos(y * 0.18) * 3, 128, y);
    wCtx.stroke();
  }

  // 8. Industrial Concrete Floor
  const [concC, conCtx] = makeOffscreen(160, 160);
  conCtx.fillStyle = '#181b21';
  conCtx.fillRect(0, 0, 160, 160);
  for (let i = 0; i < 1200; i++) {
    conCtx.fillStyle = rand() > 0.5 ? `rgba(255,255,255,${rand() * 0.032})` : `rgba(0,0,0,${rand() * 0.075})`;
    conCtx.fillRect(rand() * 160, rand() * 160, 1 + rand() * 3, 1 + rand() * 3);
  }
  conCtx.strokeStyle = 'rgba(255,255,255,0.025)';
  conCtx.lineWidth = 1;
  conCtx.strokeRect(0.5, 0.5, 159, 159);

  // 9. Hammered Copper
  const [copC, copCtx] = makeOffscreen(96, 96);
  const cg = copCtx.createLinearGradient(0, 0, 96, 96);
  cg.addColorStop(0, '#9e4c24');
  cg.addColorStop(0.5, '#d67b48');
  cg.addColorStop(1, '#7c3919');
  copCtx.fillStyle = cg;
  copCtx.fillRect(0, 0, 96, 96);
  for (let i = 0; i < 240; i++) {
    copCtx.strokeStyle = rand() > 0.5 ? 'rgba(255,220,180,0.08)' : 'rgba(40,12,0,0.1)';
    copCtx.beginPath();
    const y = rand() * 96;
    copCtx.moveTo(0, y);
    copCtx.lineTo(96, y);
    copCtx.stroke();
  }

  // 10. Diamond Plate
  const [diaC, dCtx] = makeOffscreen(28, 28);
  dCtx.fillStyle = '#202630';
  dCtx.fillRect(0, 0, 28, 28);
  const drawLug = (cx: number, cy: number, a: number) => {
    dCtx.save();
    dCtx.translate(cx, cy);
    dCtx.rotate(a);
    dCtx.fillStyle = 'rgba(255,255,255,0.09)';
    dCtx.beginPath();
    dCtx.ellipse(0, -0.5, 4.5, 1.3, 0, 0, Math.PI * 2);
    dCtx.fill();
    dCtx.fillStyle = 'rgba(0,0,0,0.28)';
    dCtx.beginPath();
    dCtx.ellipse(0, 0.7, 4.5, 1.3, 0, 0, Math.PI * 2);
    dCtx.fill();
    dCtx.restore();
  };
  drawLug(7, 7, Math.PI / 4);
  drawLug(21, 7, -Math.PI / 4);
  drawLug(7, 21, -Math.PI / 4);
  drawLug(21, 21, Math.PI / 4);

  cachedBank = {
    brushedSteel: targetCtx.createPattern(steelC, 'repeat'),
    forgedIron: targetCtx.createPattern(ironC, 'repeat'),
    carbonFiber: targetCtx.createPattern(carbC, 'repeat'),
    hazardYellow: targetCtx.createPattern(hazC, 'repeat'),
    hazardRed: targetCtx.createPattern(hazRC, 'repeat'),
    granite: targetCtx.createPattern(granC, 'repeat'),
    wood: targetCtx.createPattern(woodC, 'repeat'),
    concrete: targetCtx.createPattern(concC, 'repeat'),
    copper: targetCtx.createPattern(copC, 'repeat'),
    diamondPlate: targetCtx.createPattern(diaC, 'repeat'),
  };
  return cachedBank;
}
