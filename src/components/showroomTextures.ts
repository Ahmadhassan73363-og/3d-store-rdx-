import * as THREE from 'three';

function canvas2d(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  return { canvas, ctx };
}

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

export function makeWoodTexture() {
  const { canvas, ctx } = canvas2d(512, 512);
  const rand = seeded(19);

  const base = ctx.createLinearGradient(0, 0, 512, 0);
  base.addColorStop(0, '#241a13');
  base.addColorStop(0.22, '#39281c');
  base.addColorStop(0.52, '#2c1e15');
  base.addColorStop(0.78, '#3b2a1e');
  base.addColorStop(1, '#201711');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 512);

  // Long, softly wavering grain lines.
  for (let i = 0; i < 210; i += 1) {
    const x = rand() * 512;
    const width = 0.45 + rand() * 2.4;
    const alpha = 0.025 + rand() * 0.1;
    const drift = (rand() - 0.5) * 24;
    ctx.beginPath();
    ctx.strokeStyle =
      rand() > 0.45
        ? `rgba(8, 5, 3, ${alpha})`
        : `rgba(128, 92, 58, ${alpha * 0.75})`;
    ctx.lineWidth = width;
    ctx.moveTo(x, -10);
    for (let y = 0; y <= 522; y += 26) {
      const wobble = Math.sin(y * 0.017 + i) * 4.5 + drift * (y / 512);
      ctx.lineTo(x + wobble, y);
    }
    ctx.stroke();
  }

  // Fine pore speckle.
  for (let i = 0; i < 5200; i += 1) {
    const x = rand() * 512;
    const y = rand() * 512;
    const a = 0.02 + rand() * 0.06;
    ctx.fillStyle = rand() > 0.5 ? `rgba(5, 3, 2, ${a})` : `rgba(153, 112, 70, ${a})`;
    ctx.fillRect(x, y, 0.8 + rand() * 1.2, 0.8 + rand() * 2.2);
  }

  // Subtle architectural expansion-joint grid lines for real polished concrete scale.
  ctx.strokeStyle = 'rgba(14, 13, 12, 0.42)';
  ctx.lineWidth = 2.5;
  for (let p = 0; p <= 512; p += 256) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(512, p);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function makeConcreteTexture() {
  const { canvas, ctx } = canvas2d(512, 512);
  const rand = seeded(41);
  ctx.fillStyle = '#3b3a37';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 9000; i += 1) {
    const x = rand() * 512;
    const y = rand() * 512;
    const light = rand() > 0.5;
    const a = 0.015 + rand() * 0.075;
    ctx.fillStyle = light ? `rgba(196, 193, 183, ${a})` : `rgba(8, 8, 8, ${a})`;
    const size = 0.7 + rand() * 2.6;
    ctx.fillRect(x, y, size, size);
  }

  // Broad cloudy patches from a handful of soft radial washes.
  for (let i = 0; i < 22; i += 1) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 40 + rand() * 150;
    const grade = ctx.createRadialGradient(x, y, 0, x, y, r);
    const light = rand() > 0.5;
    grade.addColorStop(0, light ? 'rgba(180,176,166,0.055)' : 'rgba(0,0,0,0.06)');
    grade.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grade;
    ctx.fillRect(0, 0, 512, 512);
  }

  // Subtle architectural expansion-joint grid lines for real polished concrete scale.
  ctx.strokeStyle = 'rgba(14, 13, 12, 0.42)';
  ctx.lineWidth = 2.5;
  for (let p = 0; p <= 512; p += 256) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(512, p);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function makeLabelTexture(index: number, colorway: string, price: string) {
  const { canvas, ctx } = canvas2d(640, 256);
  ctx.fillStyle = '#11100e';
  ctx.fillRect(0, 0, 640, 256);

  ctx.strokeStyle = 'rgba(198, 164, 102, 0.72)';
  ctx.lineWidth = 3;
  ctx.strokeRect(12, 12, 616, 232);

  ctx.fillStyle = '#c6a466';
  ctx.font = '600 38px "Segoe UI", Arial, sans-serif';
  ctx.fillText(String(index + 1).padStart(2, '0'), 38, 78);

  ctx.fillStyle = '#efe9dc';
  ctx.font = '700 50px "Segoe UI", Arial, sans-serif';
  ctx.fillText(colorway.toUpperCase(), 38, 145);

  ctx.fillStyle = '#a7a196';
  ctx.font = '500 28px "Segoe UI", Arial, sans-serif';
  ctx.fillText('PRO FIGHT GLOVE', 38, 190);

  ctx.fillStyle = '#c6a466';
  ctx.font = '600 42px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(price, 598, 145);
  ctx.textAlign = 'left';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function makeBrandTexture() {
  const { canvas, ctx } = canvas2d(1024, 512);
  const bg = ctx.createLinearGradient(0, 0, 1024, 512);
  bg.addColorStop(0, '#12100d');
  bg.addColorStop(0.5, '#191612');
  bg.addColorStop(1, '#0d0c0a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 512);

  ctx.strokeStyle = 'rgba(196, 159, 95, 0.55)';
  ctx.lineWidth = 4;
  ctx.strokeRect(30, 30, 964, 452);

  ctx.fillStyle = '#d8b575';
  ctx.font = '800 232px "Arial Black", "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RDX', 512, 268);

  ctx.fillStyle = '#a39d91';
  ctx.font = '600 36px "Segoe UI", Arial, sans-serif';
  ctx.letterSpacing = '14px';
  ctx.fillText('SPORT LINES', 512, 340);
  ctx.letterSpacing = '0px';

  ctx.fillStyle = '#6e675c';
  ctx.font = '500 24px "Segoe UI", Arial, sans-serif';
  ctx.fillText('THE GLOVE COLLECTION', 512, 406);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
