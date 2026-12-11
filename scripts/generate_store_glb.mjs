import fs from 'node:fs';
import path from 'node:path';
import { createCanvas, ImageData, loadImage } from '@napi-rs/canvas';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';

// Node.js shims required by Three.js GLTFExporter binary PNG serialization
globalThis.ImageData = ImageData;
globalThis.FileReader = class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((buf) => {
      this.result = buf;
      this.onloadend?.();
    });
  }
};
globalThis.document = {
  createElement(tag) {
    if (tag === 'canvas') {
      const c = createCanvas(256, 256);
      c.toBlob = (cb, type) => {
        const buf = c.toBuffer(type || 'image/png');
        cb(new Blob([buf], { type: type || 'image/png' }));
      };
      return c;
    }
    return {};
  },
};

function makeTexCanvas(w, h) {
  const c = createCanvas(w, h);
  return [c, c.getContext('2d')];
}

/**
 * Converts a @napi-rs/canvas into a THREE.DataTexture with vertical row flip
 * so glTF (flipY = false) displays textures right-side-up in Three.js GLTFLoader.
 */
function canvasToDataTexture(canvas, isColor = true, repeatX = 1, repeatY = 1) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  const src = ctx.getImageData(0, 0, w, h).data;
  const flipped = new Uint8Array(src.length);
  const rowBytes = w * 4;

  for (let y = 0; y < h; y++) {
    const srcOffset = (h - 1 - y) * rowBytes;
    const dstOffset = y * rowBytes;
    flipped.set(src.subarray(srcOffset, srcOffset + rowBytes), dstOffset);
  }

  const tex = new THREE.DataTexture(flipped, w, h, THREE.RGBAFormat);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Converts a grayscale height canvas into a true glTF 2.0 tangent-space normalMap DataTexture.
 * Uses core glTF normalTexture instead of bumpMap so Three.js GLTFLoader renders crisp 3D surface relief.
 */
function heightCanvasToNormalTexture(heightCanvas, strength = 2.5, repeatX = 1, repeatY = 1) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const ctx = heightCanvas.getContext('2d');
  const src = ctx.getImageData(0, 0, w, h).data;

  // Flip rows vertically to match glTF flipY = false
  const heightArr = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const srcRow = h - 1 - y;
    for (let x = 0; x < w; x++) {
      heightArr[y * w + x] = src[(srcRow * w + x) * 4] / 255.0;
    }
  }

  const normalBytes = new Uint8Array(w * h * 4);
  const sample = (x, y) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return heightArr[wy * w + wx];
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = sample(x + 1, y) - sample(x - 1, y);
      const dy = sample(x, y + 1) - sample(x, y - 1);

      let nx = -dx * strength;
      let ny = dy * strength;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz);
      nx /= len;
      ny /= len;
      nz /= len;

      const idx = (y * w + x) * 4;
      normalBytes[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      normalBytes[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      normalBytes[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      normalBytes[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(normalBytes, w, h, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------------------
// 1. Realistic Architectural PBR Texture + Normal Map Builders
// ---------------------------------------------------------------------------
function buildTiledFloorMaps() {
  const size = 512;
  const [aC, aCtx] = makeTexCanvas(size, size);
  const [hC, hCtx] = makeTexCanvas(size, size);

  // Realistic medium-dark charcoal slate/concrete retail floor tiles (prevents white blowout!)
  aCtx.fillStyle = '#363b44';
  aCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#d8d8d8';
  hCtx.fillRect(0, 0, size, size);

  const tilesPerAxis = 2;
  const tileSize = size / tilesPerAxis;

  // Per-tile tonal variation + subtle stone mottling
  for (let ty = 0; ty < tilesPerAxis; ty++) {
    for (let tx = 0; tx < tilesPerAxis; tx++) {
      const shadeOffset = ((tx + ty * 2) % 3) * 4 - 4;
      const base = 54 + shadeOffset;
      aCtx.fillStyle = `rgb(${base}, ${base + 4}, ${base + 11})`;
      aCtx.fillRect(tx * tileSize + 3, ty * tileSize + 3, tileSize - 6, tileSize - 6);
    }
  }

  // Concrete aggregate & subtle mineral grain
  for (let i = 0; i < 6500; i++) {
    const x = ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1 * size;
    const y = ((Math.sin(i * 78.233) * 19341.123) % 1 + 1) % 1 * size;
    const r = 1 + (i % 4);
    aCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(10,12,16,0.08)';
    aCtx.fillRect(x, y, r, r);

    hCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
    hCtx.fillRect(x, y, r, r);
  }

  // Soft polished trowel streaks
  for (let i = 0; i < 45; i++) {
    const x = ((Math.sin(i * 31.7) * 9123.4) % 1 + 1) % 1 * size;
    const y = ((Math.sin(i * 63.1) * 4521.9) % 1 + 1) % 1 * size;
    const w = 28 + (i % 40);
    aCtx.fillStyle = 'rgba(255,255,255,0.025)';
    aCtx.fillRect(x, y, w, 4);
  }

  // Crisp bevelled grout seams
  aCtx.strokeStyle = '#1b1e24';
  aCtx.lineWidth = 6;
  hCtx.strokeStyle = '#202020';
  hCtx.lineWidth = 8;

  for (let p = 0; p <= size; p += tileSize) {
    aCtx.beginPath(); aCtx.moveTo(p, 0); aCtx.lineTo(p, size); aCtx.stroke();
    aCtx.beginPath(); aCtx.moveTo(0, p); aCtx.lineTo(size, p); aCtx.stroke();
    hCtx.beginPath(); hCtx.moveTo(p, 0); hCtx.lineTo(p, size); hCtx.stroke();
    hCtx.beginPath(); hCtx.moveTo(0, p); hCtx.lineTo(size, p); hCtx.stroke();
  }

  return {
    map: canvasToDataTexture(aC, true, 7, 13),
    normalMap: heightCanvasToNormalTexture(hC, 3.0, 7, 13),
  };
}

function buildPerforatedVaultMaps() {
  // Architectural cobalt-slate perforated acoustic panels with visible panel joints & 3D holes
  const size = 512;
  const [aC, aCtx] = makeTexCanvas(size, size);
  const [hC, hCtx] = makeTexCanvas(size, size);

  const grad = aCtx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#1e5288');
  grad.addColorStop(0.5, '#235e99');
  grad.addColorStop(1, '#1a4978');
  aCtx.fillStyle = grad;
  aCtx.fillRect(0, 0, size, size);

  hCtx.fillStyle = '#dcdcdc';
  hCtx.fillRect(0, 0, size, size);

  // Brushed vertical grain
  for (let x = 0; x < size; x += 2) {
    aCtx.fillStyle = x % 4 === 0 ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.025)';
    aCtx.fillRect(x, 0, 1, size);
  }

  // Architectural panel seams
  aCtx.strokeStyle = 'rgba(8, 24, 46, 0.55)';
  aCtx.lineWidth = 4;
  hCtx.strokeStyle = '#383838';
  hCtx.lineWidth = 5;
  for (let p = 0; p <= size; p += 128) {
    aCtx.beginPath(); aCtx.moveTo(p, 0); aCtx.lineTo(p, size); aCtx.stroke();
    aCtx.beginPath(); aCtx.moveTo(0, p); aCtx.lineTo(size, p); aCtx.stroke();
    hCtx.beginPath(); hCtx.moveTo(p, 0); hCtx.lineTo(p, size); hCtx.stroke();
    hCtx.beginPath(); hCtx.moveTo(0, p); hCtx.lineTo(size, p); hCtx.stroke();
  }

  // Crisp acoustic perforation holes
  for (let y = 10; y < size; y += 20) {
    for (let x = 10; x < size; x += 20) {
      aCtx.fillStyle = 'rgba(7, 22, 42, 0.72)';
      aCtx.beginPath();
      aCtx.arc(x, y, 3.4, 0, Math.PI * 2);
      aCtx.fill();

      hCtx.fillStyle = '#181818';
      hCtx.beginPath();
      hCtx.arc(x, y, 3.8, 0, Math.PI * 2);
      hCtx.fill();
    }
  }

  return {
    map: canvasToDataTexture(aC, true, 9, 6),
    normalMap: heightCanvasToNormalTexture(hC, 3.2, 9, 6),
  };
}

function buildSlatwallMaps() {
  const [c, ctx] = makeTexCanvas(512, 512);
  const [hc, hCtx] = makeTexCanvas(512, 512);

  // Realistic matte charcoal-ash slatwall with aluminum channel grooves
  ctx.fillStyle = '#cfd5df';
  ctx.fillRect(0, 0, 512, 512);
  hCtx.fillStyle = '#e0e0e0';
  hCtx.fillRect(0, 0, 512, 512);

  // Subtle horizontal wood-composite grain
  for (let y = 0; y < 512; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(0,0,0,0.03)' : 'rgba(255,255,255,0.03)';
    ctx.fillRect(0, y, 512, 1);
  }

  for (let y = 0; y < 512; y += 32) {
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, y, 512, 6);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, y + 6, 512, 2);

    hCtx.fillStyle = '#141414';
    hCtx.fillRect(0, y, 512, 7);
  }
  return {
    map: canvasToDataTexture(c, true, 3, 4),
    normalMap: heightCanvasToNormalTexture(hc, 3.5, 3, 4),
  };
}

function buildOakWoodMaps() {
  const [c, ctx] = makeTexCanvas(512, 256);
  const [hc, hCtx] = makeTexCanvas(512, 256);
  ctx.fillStyle = '#9c7349';
  ctx.fillRect(0, 0, 512, 256);
  hCtx.fillStyle = '#c8c8c8';
  hCtx.fillRect(0, 0, 512, 256);

  for (let y = 0; y < 256; y += 2) {
    const shade = Math.sin(y * 0.28) * 10 + Math.cos(y * 0.09) * 8;
    ctx.fillStyle = shade > 0 ? 'rgba(255,235,205,0.12)' : 'rgba(55,30,10,0.16)';
    ctx.fillRect(0, y, 512, 2);
    hCtx.fillStyle = shade > 0 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.12)';
    hCtx.fillRect(0, y, 512, 2);
  }

  // Plank seams
  ctx.strokeStyle = 'rgba(45,25,8,0.45)';
  ctx.lineWidth = 3;
  hCtx.strokeStyle = '#303030';
  hCtx.lineWidth = 4;
  for (let y = 64; y < 256; y += 64) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke();
    hCtx.beginPath(); hCtx.moveTo(0, y); hCtx.lineTo(512, y); hCtx.stroke();
  }

  return {
    map: canvasToDataTexture(c, true, 2, 1),
    normalMap: heightCanvasToNormalTexture(hc, 2.2, 2, 1),
  };
}

function buildArchitecturalStoneMaps() {
  // Warm matte architectural stone/plaster texture for arches & counters (prevents sterile white shine)
  const [c, ctx] = makeTexCanvas(512, 512);
  const [hc, hCtx] = makeTexCanvas(512, 512);
  ctx.fillStyle = '#d3d7df';
  ctx.fillRect(0, 0, 512, 512);
  hCtx.fillStyle = '#cccccc';
  hCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4800; i++) {
    const x = ((Math.sin(i * 19.31) * 61231.1) % 1 + 1) % 1 * 512;
    const y = ((Math.sin(i * 71.13) * 23149.7) % 1 + 1) % 1 * 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(60,70,85,0.06)';
    ctx.fillRect(x, y, 2, 2);
    hCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
    hCtx.fillRect(x, y, 2, 2);
  }
  return {
    map: canvasToDataTexture(c, true, 2, 2),
    normalMap: heightCanvasToNormalTexture(hc, 1.5, 2, 2),
  };
}

function buildLeatherNormalMap() {
  const [c, ctx] = makeTexCanvas(256, 256);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4000; i++) {
    const x = ((Math.sin(i * 45.164) * 91823.12) % 1 + 1) % 1 * 256;
    const y = ((Math.sin(i * 91.721) * 48271.55) % 1 + 1) % 1 * 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.arc(x, y, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  return heightCanvasToNormalTexture(c, 2.4, 3, 3);
}

function buildFabricTexture(baseHex, stripeHex) {
  const [c, ctx] = makeTexCanvas(256, 256);
  const [hc, hCtx] = makeTexCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  hCtx.fillStyle = '#b8b8b8';
  hCtx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 4) {
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(0, y, 256, 1);
    hCtx.fillStyle = '#e0e0e0';
    hCtx.fillRect(0, y, 256, 1);
  }
  for (let x = 0; x < 256; x += 4) {
    ctx.fillStyle = 'rgba(0,0,0,0.05)';
    ctx.fillRect(x, 0, 1, 256);
    hCtx.fillStyle = '#909090';
    hCtx.fillRect(x, 0, 1, 256);
  }
  if (stripeHex) {
    ctx.fillStyle = stripeHex;
    ctx.fillRect(0, 118, 256, 18);
  }
  return {
    map: canvasToDataTexture(c, true, 3, 3),
    normalMap: heightCanvasToNormalTexture(hc, 1.8, 3, 3),
  };
}

function buildRDXHeaderTexture(subtitle = 'COMBAT SPORTS') {
  const [c, ctx] = makeTexCanvas(1024, 256);
  ctx.fillStyle = '#111318';
  ctx.fillRect(0, 0, 1024, 256);

  const grad = ctx.createLinearGradient(0, 0, 1024, 256);
  grad.addColorStop(0, 'rgba(255,255,255,0.06)');
  grad.addColorStop(0.6, 'rgba(255,255,255,0.01)');
  grad.addColorStop(1, 'rgba(220,38,38,0.26)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 256);

  ctx.fillStyle = '#dc2626';
  ctx.fillRect(42, 212, 940, 14);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 134px sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('RDX', 68, 122);

  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.moveTo(410, 82);
  ctx.quadraticCurveTo(560, 145, 720, 74);
  ctx.quadraticCurveTo(560, 118, 410, 106);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#e4e4e7';
  ctx.font = '700 32px sans-serif';
  ctx.fillText(subtitle, 418, 166);

  return canvasToDataTexture(c, true, 1, 1);
}

function buildSportLinesPortalTexture() {
  const [c, ctx] = makeTexCanvas(1024, 384);
  const bg = ctx.createLinearGradient(0, 0, 1024, 384);
  bg.addColorStop(0, '#9fb312');
  bg.addColorStop(0.5, '#b2c716');
  bg.addColorStop(1, '#94a80f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 384);

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 12;
  ctx.strokeRect(18, 18, 988, 348);

  ctx.fillStyle = '#111827';
  ctx.fillRect(362, 54, 300, 78);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(362, 122, 300, 10);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('RDX PRO', 512, 92);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 108px sans-serif';
  ctx.fillText('SPORT LINES', 512, 232);

  ctx.fillStyle = '#111827';
  ctx.font = '800 30px sans-serif';
  ctx.fillText('VIRTUAL FLAGSHIP SHOWROOM', 512, 318);

  return canvasToDataTexture(c, true, 1, 1);
}

function buildCampaignMuralTexture() {
  const [c, ctx] = makeTexCanvas(1024, 640);
  const grad = ctx.createLinearGradient(0, 0, 1024, 640);
  grad.addColorStop(0, '#cbd5e1');
  grad.addColorStop(0.55, '#94a3b8');
  grad.addColorStop(1, '#64748b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 640);

  ctx.fillStyle = '#1d4f82';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(420, 0);
  ctx.lineTo(260, 640);
  ctx.lineTo(0, 640);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.moveTo(390, 0);
  ctx.lineTo(445, 0);
  ctx.lineTo(285, 640);
  ctx.lineTo(230, 640);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(690, 210, 64, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(620, 285, 140, 220);
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(580, 315, 52, 0, Math.PI * 2);
  ctx.arc(800, 290, 52, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 84px sans-serif';
  ctx.fillText('RDX', 54, 150);
  ctx.fillStyle = '#d9f99d';
  ctx.font = '800 34px sans-serif';
  ctx.fillText('APEX SERIES', 54, 215);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 24px sans-serif';
  ctx.fillText('BUILT FOR', 54, 480);
  ctx.fillText('CHAMPIONS', 54, 514);

  ctx.fillStyle = '#0f172a';
  ctx.font = '900 44px sans-serif';
  ctx.fillText('TRAIN HARDER.', 480, 575);

  return canvasToDataTexture(c, true, 1, 1);
}

function buildProductBoxTexture(accent = '#dc2626', label = 'PRO BOXING') {
  const [c, ctx] = makeTexCanvas(512, 512);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, 512, 512);

  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, 512, 130);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 130, 512, 22);
  ctx.fillRect(0, 460, 512, 52);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 82px sans-serif';
  ctx.fillText('RDX', 36, 92);

  ctx.fillStyle = '#111827';
  ctx.font = '800 34px sans-serif';
  ctx.fillText(label, 36, 216);

  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(36, 248, 440, 174);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.strokeRect(36, 248, 440, 174);

  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(256, 335, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PRO', 256, 345);
  ctx.textAlign = 'left';

  return canvasToDataTexture(c, true, 1, 1);
}

function buildHeavyBagTexture() {
  const [c, ctx] = makeTexCanvas(512, 512);
  ctx.fillStyle = '#18181b';
  ctx.fillRect(0, 0, 512, 512);

  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 168, 512, 176);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 94px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RDX', 256, 274);

  ctx.font = '700 24px sans-serif';
  ctx.fillStyle = '#fef2f2';
  ctx.fillText('KARA SERIES · MAYA HIDE', 256, 320);

  return canvasToDataTexture(c, true, 1, 1);
}

function buildRingSkirtTexture() {
  const [c, ctx] = makeTexCanvas(1024, 256);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 1024, 256);

  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, 1024, 24);
  ctx.fillRect(0, 232, 1024, 24);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 94px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('RDX  ·  PRO COMBAT ARENA', 512, 130);

  return canvasToDataTexture(c, true, 1, 1);
}

// ---------------------------------------------------------------------------
// 2. Sculpted 3D Gear & Apparel Builders
// ---------------------------------------------------------------------------
function createBoxingGloveGeometry() {
  const geo = new THREE.SphereGeometry(0.115, 28, 22);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    v.y *= 1.32;
    v.x *= 0.96;
    v.z *= 0.92;
    if (v.y > 0) {
      const t = Math.min(1, v.y / 0.145);
      v.x *= 1 - t * 0.28;
      v.z *= 1 - t * 0.24;
    }
    if (v.y < 0.02 && v.z > 0) {
      v.z += 0.028 * Math.cos((v.y / 0.14) * Math.PI * 0.5);
    }
    if (v.y < -0.05) {
      v.z -= (-v.y - 0.05) * 0.24;
    }
    if (v.z < -0.02 && v.y < 0.04 && v.y > -0.08) {
      v.z += 0.018;
    }
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

function buildSculptedGlovePair({ primaryColor, secondaryColor, cuffColor = '#18181b', leatherNormal, isHero = false }) {
  const group = new THREE.Group();
  const primaryMat = new THREE.MeshStandardMaterial({
    color: primaryColor,
    roughness: 0.44,
    metalness: 0.04,
    normalMap: leatherNormal,
    normalScale: new THREE.Vector2(0.75, -0.75),
  });
  const secondaryMat = new THREE.MeshStandardMaterial({
    color: secondaryColor,
    roughness: 0.4,
    metalness: 0.06,
    normalMap: leatherNormal,
    normalScale: new THREE.Vector2(0.65, -0.65),
  });
  const cuffMat = new THREE.MeshStandardMaterial({ color: cuffColor, roughness: 0.52 });
  const pipingMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.38 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.88, roughness: 0.22 });

  const hookCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.25, -0.11),
    new THREE.Vector3(0, 0.25, 0.05),
    new THREE.Vector3(0, 0.28, 0.085),
  ]);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(hookCurve, 12, 0.006, 8, false), chromeMat));

  const fistGeo = createBoxingGloveGeometry();
  const thumbCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.068, 0.07, -0.01),
    new THREE.Vector3(0.088, 0.01, 0.038),
    new THREE.Vector3(0.072, -0.055, 0.052),
  ]);
  const thumbGeo = new THREE.TubeGeometry(thumbCurve, 12, 0.029, 12, false);

  [-0.105, 0.105].forEach((xOff, idx) => {
    const glove = new THREE.Group();
    glove.position.set(xOff, 0.01, 0.02);
    glove.rotation.set(0.15, idx === 0 ? 0.18 : -0.18, idx === 0 ? 0.06 : -0.06);
    if (idx === 1) glove.scale.x = -1;

    const fist = new THREE.Mesh(fistGeo, primaryMat);
    fist.castShadow = true;
    glove.add(fist);

    const strikePanel = new THREE.Mesh(
      new THREE.SphereGeometry(0.088, 20, 16, 0, Math.PI * 2, 0.4, 1.4),
      secondaryMat
    );
    strikePanel.position.set(0, -0.005, 0.036);
    strikePanel.scale.set(0.88, 0.92, 0.65);
    glove.add(strikePanel);

    const thumb = new THREE.Mesh(thumbGeo, primaryMat);
    thumb.castShadow = true;
    glove.add(thumb);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.066, 0.115, 20), cuffMat);
    cuff.position.set(0, 0.14, -0.008);
    glove.add(cuff);

    const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.064, 0.038, 20), pipingMat);
    strap.position.set(0, 0.132, -0.008);
    glove.add(strap);

    if (isHero) {
      const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.006, 8, 24), pipingMat);
      collarRing.rotation.x = Math.PI / 2;
      collarRing.position.set(0, 0.086, -0.006);
      glove.add(collarRing);
    }
    group.add(glove);
  });

  return group;
}

function buildSculptedHeadgear(leatherNormal) {
  const group = new THREE.Group();
  const shellMat = new THREE.MeshStandardMaterial({
    color: '#1e2026',
    roughness: 0.5,
    metalness: 0.08,
    normalMap: leatherNormal,
    normalScale: new THREE.Vector2(0.8, -0.8),
  });
  const padMat = new THREE.MeshStandardMaterial({ color: '#2b2d36', roughness: 0.46 });
  const redMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.38 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.85, roughness: 0.24 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 0.022, 24), padMat);
  base.position.y = -0.18;
  group.add(base);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.18, 16), chromeMat);
  stem.position.y = -0.085;
  group.add(stem);

  const shell = new THREE.Mesh(
    new THREE.CylinderGeometry(0.135, 0.128, 0.25, 28, 1, true, Math.PI * 0.22, Math.PI * 1.56),
    shellMat
  );
  shell.material.side = THREE.DoubleSide;
  shell.position.y = 0.04;
  shell.castShadow = true;
  group.add(shell);

  const crown = new THREE.Mesh(
    new THREE.SphereGeometry(0.135, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.45),
    shellMat
  );
  crown.position.y = 0.12;
  crown.scale.set(0.98, 0.65, 1.02);
  group.add(crown);

  const brow = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.03, 12, 24, Math.PI * 0.9), padMat);
  brow.rotation.set(Math.PI / 2 + 0.12, 0, Math.PI * 0.05);
  brow.position.set(0, 0.135, 0.02);
  group.add(brow);

  [-1, 1].forEach((side) => {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.115, 0.075), padMat);
    cheek.position.set(side * 0.078, 0.01, 0.098);
    cheek.rotation.set(0.08, side * -0.42, side * 0.08);
    group.add(cheek);

    const ear = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.014, 10, 18), shellMat);
    ear.rotation.y = Math.PI / 2;
    ear.position.set(side * 0.132, 0.03, -0.01);
    group.add(ear);
  });

  const badge = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.024, 0.016), redMat);
  badge.position.set(0, 0.145, 0.134);
  group.add(badge);

  return group;
}

function buildSculptedShinGuards(leatherNormal) {
  const group = new THREE.Group();
  const shellMat = new THREE.MeshStandardMaterial({
    color: '#1b1d24',
    roughness: 0.45,
    normalMap: leatherNormal,
    normalScale: new THREE.Vector2(0.75, -0.75),
  });
  const ridgeMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.38 });
  const standMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.6, roughness: 0.32 });

  const standBase = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.025, 0.24), standMat);
  standBase.position.y = -0.26;
  group.add(standBase);

  [-0.09, 0.09].forEach((xOff, idx) => {
    const leg = new THREE.Group();
    leg.position.set(xOff, 0, 0);
    leg.rotation.set(-0.14, idx === 0 ? 0.14 : -0.14, 0);

    const shin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.064, 0.045, 0.39, 18, 1, false, -Math.PI * 0.48, Math.PI * 0.96),
      shellMat
    );
    shin.castShadow = true;
    leg.add(shin);

    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.32, 0.024), ridgeMat);
    ridge.position.set(0, 0.01, 0.048);
    leg.add(ridge);

    const instep = new THREE.Mesh(new THREE.BoxGeometry(0.094, 0.125, 0.034), shellMat);
    instep.position.set(0, -0.215, 0.072);
    instep.rotation.x = 0.65;
    leg.add(instep);

    group.add(leg);
  });

  return group;
}

function buildSculptedHoodieBust(fabricMaps, accentColor = '#dc2626') {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    map: fabricMaps.map,
    normalMap: fabricMaps.normalMap,
    normalScale: new THREE.Vector2(0.6, -0.6),
    roughness: 0.88,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.55 });
  const standMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.7, roughness: 0.28 });

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.155, 0.48, 20), mat);
  torso.scale.set(1.15, 1, 0.62);
  torso.position.y = 0.28;
  torso.castShadow = true;
  group.add(torso);

  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.19, 18, 14), mat);
  shoulders.scale.set(1.25, 0.55, 0.62);
  shoulders.position.y = 0.5;
  group.add(shoulders);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.035, 10, 20), mat);
  collar.rotation.x = Math.PI / 2 - 0.15;
  collar.position.set(0, 0.58, -0.02);
  group.add(collar);

  [-1, 1].forEach((side) => {
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.048, 0.42, 14), mat);
    sleeve.position.set(side * 0.24, 0.34, 0.01);
    sleeve.rotation.z = side * -0.26;
    sleeve.castShadow = true;
    group.add(sleeve);
  });

  const zip = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.42, 0.02), trimMat);
  zip.position.set(0, 0.28, 0.11);
  group.add(zip);

  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 12), standMat);
  stand.position.y = 0.02;
  group.add(stand);

  return group;
}

function buildHeavyBagAssembly(bagTex, leatherNormal) {
  const group = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.9, roughness: 0.22 });
  const bagMat = new THREE.MeshStandardMaterial({
    map: bagTex,
    roughness: 0.48,
    normalMap: leatherNormal,
    normalScale: new THREE.Vector2(0.7, -0.7),
  });
  const capMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.55 });

  const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 16), steelMat);
  mount.position.y = 0.68;
  group.add(mount);

  [
    [0.14, 0.14],
    [-0.14, 0.14],
    [0.14, -0.14],
    [-0.14, -0.14],
  ].forEach(([cx, cz]) => {
    for (let l = 0; l < 6; l++) {
      const t = l / 5;
      const link = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.0045, 6, 12), steelMat);
      link.position.set(cx * t, 0.62 - t * 0.42, cz * t);
      link.rotation.y = l % 2 === 0 ? 0 : Math.PI / 2;
      group.add(link);
    }
  });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.225, 1.48, 28), bagMat);
  body.position.y = -0.58;
  body.castShadow = true;
  group.add(body);

  const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.228, 0.228, 0.09, 28), capMat);
  topCap.position.y = 0.12;
  group.add(topCap);

  const botCap = new THREE.Mesh(new THREE.CylinderGeometry(0.228, 0.228, 0.09, 28), capMat);
  botCap.position.y = -1.28;
  group.add(botCap);

  return group;
}

// ---------------------------------------------------------------------------
// 3. Realistic Textured Showroom Assembly
// ---------------------------------------------------------------------------
async function generateStoreGLB() {
  const scene = new THREE.Scene();
  scene.name = 'RDX_Virtual_Store_Scene';

  const floorMaps = buildTiledFloorMaps();
  const vaultMaps = buildPerforatedVaultMaps();
  const slatMaps = buildSlatwallMaps();
  const oakMaps = buildOakWoodMaps();
  const stoneMaps = buildArchitecturalStoneMaps();
  const leatherNormal = buildLeatherNormalMap();
  const whiteHoodieMaps = buildFabricTexture('#cbd5e1', '#dc2626');
  const charcoalHoodieMaps = buildFabricTexture('#334155', '#a3b816');
  const rdxHeaderCombat = buildRDXHeaderTexture('COMBAT SPORTS');
  const rdxHeaderStealth = buildRDXHeaderTexture('STEALTH SERIES');
  const portalTex = buildSportLinesPortalTexture();
  const muralTex = buildCampaignMuralTexture();
  const boxRedTex = buildProductBoxTexture('#dc2626', 'PRO GLOVES');
  const boxDarkTex = buildProductBoxTexture('#1d4f82', 'STEALTH MMA');
  const bagTex = buildHeavyBagTexture();
  const ringSkirtTex = buildRingSkirtTexture();

  // Calibrated Realistic PBR Materials (No blown-out white glare!)
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorMaps.map,
    normalMap: floorMaps.normalMap,
    normalScale: new THREE.Vector2(1.1, -1.1),
    roughness: 0.46,
    metalness: 0.05,
  });
  const vaultMat = new THREE.MeshStandardMaterial({
    map: vaultMaps.map,
    normalMap: vaultMaps.normalMap,
    normalScale: new THREE.Vector2(1.2, -1.2),
    roughness: 0.65,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const matteArchMat = new THREE.MeshStandardMaterial({
    map: stoneMaps.map,
    normalMap: stoneMaps.normalMap,
    normalScale: new THREE.Vector2(0.5, -0.5),
    roughness: 0.62,
    metalness: 0.04,
  });
  const voltAccentMat = new THREE.MeshStandardMaterial({
    color: '#9db316',
    roughness: 0.45,
    metalness: 0.05,
  });
  const crimsonAccentMat = new THREE.MeshStandardMaterial({ color: '#c81e1e', roughness: 0.42 });
  const slatMat = new THREE.MeshStandardMaterial({
    map: slatMaps.map,
    normalMap: slatMaps.normalMap,
    normalScale: new THREE.Vector2(1.2, -1.2),
    roughness: 0.58,
  });
  const oakMat = new THREE.MeshStandardMaterial({
    map: oakMaps.map,
    normalMap: oakMaps.normalMap,
    normalScale: new THREE.Vector2(0.8, -0.8),
    roughness: 0.6,
  });
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.82, roughness: 0.24 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.55, roughness: 0.4 });
  const ledWhiteMat = new THREE.MeshStandardMaterial({
    color: '#f8fafc',
    emissive: '#e2e8f0',
    emissiveIntensity: 1.15,
    roughness: 0.25,
  });

  // --- Realistic Slate-Tiled Showroom Floor ---
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 22), floorMat);
  floor.name = 'Store_Floor';
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  [-1.35, 1.35].forEach((xStrip) => {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 18.5), voltAccentMat);
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(xStrip, 0.003, -0.5);
    scene.add(strip);
  });

  // --- Vaulted Perforated Blue Semi-Circle Barrel-Vault Roof ---
  // CylinderGeometry axis is Y; rotating x = PI/2 aligns axis along Z and maps
  // theta in [0.5*PI, 1.5*PI] directly to the overhead (+Y) semi-circle arc!
  const vaultRadius = 5.45;
  const vault = new THREE.Mesh(
    new THREE.CylinderGeometry(vaultRadius, vaultRadius, 22.4, 48, 1, true, Math.PI * 0.5, Math.PI),
    vaultMat
  );
  vault.name = 'Store_Vaulted_Ceiling';
  vault.rotation.x = Math.PI / 2;
  vault.position.set(0, 1.2, -0.4);
  vault.receiveShadow = true;
  scene.add(vault);

  // Left wall full length
  const leftLowerWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.8, 22.4), vaultMat);
  leftLowerWall.name = 'Wall_Left';
  leftLowerWall.position.set(-5.45, 1.4, -0.4);
  leftLowerWall.receiveShadow = true;
  scene.add(leftLowerWall);

  // Right wall split around the Signature Glove Room Doorway (Z = -1.5 to +1.5 left open!)
  const rightWallFront = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.0, 9.2), vaultMat);
  rightWallFront.name = 'Wall_Right_Front';
  rightWallFront.position.set(5.45, 1.5, 6.1);
  rightWallFront.receiveShadow = true;
  scene.add(rightWallFront);

  const rightWallBack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.0, 9.8), vaultMat);
  rightWallBack.name = 'Wall_Right_Back';
  rightWallBack.position.set(5.45, 1.5, -6.4);
  rightWallBack.receiveShadow = true;
  scene.add(rightWallBack);

  const rightDoorHeader = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.4, 3.2), vaultMat);
  rightDoorHeader.name = 'Wall_Right_DoorHeader';
  rightDoorHeader.position.set(5.45, 3.5, 0.0);
  scene.add(rightDoorHeader);

  // Back & Front Entrance Full-Height Enclosure Walls (seal up into semi-circle apex Y=6.65)
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(11.4, 7.0), vaultMat);
  backWall.name = 'Wall_Back';
  backWall.position.set(0, 3.5, -11.2);
  scene.add(backWall);

  const frontWall = new THREE.Mesh(new THREE.PlaneGeometry(11.4, 7.0), vaultMat);
  frontWall.name = 'Wall_Front_Entrance';
  frontWall.rotation.y = Math.PI;
  frontWall.position.set(0, 3.5, 10.4);
  scene.add(frontWall);

  // Architectural Glass Entrance Doors behind the viewer on the Front Wall (so 360° look-back looks real!)
  const entranceDoorFrame = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.9, 0.2), darkMetalMat);
  entranceDoorFrame.position.set(0, 1.45, 10.28);
  scene.add(entranceDoorFrame);
  const entranceGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(2.8, 2.65),
    new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.15, metalness: 0.4 })
  );
  entranceGlass.rotation.y = Math.PI;
  entranceGlass.position.set(0, 1.38, 10.17);
  scene.add(entranceGlass);

  // Studio Lighting Mounted Along the Semi-Circle Barrel-Vault Roof
  // 1) Twin continuous curved-vault LED linear light bars
  [-1.65, 1.65].forEach((xLed, idx) => {
    const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.05, 19.6), ledWhiteMat);
    ledStrip.name = `Ceiling_LED_Strip_${idx}`;
    ledStrip.position.set(xLed, 6.28, -0.4);
    scene.add(ledStrip);
  });
  // 2) Center studio softbox light panels + overhead studio track spot cans
  [6.0, 2.2, -1.8, -5.8].forEach((zPanel, pIdx) => {
    const softboxHousing = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 1.8), darkMetalMat);
    softboxHousing.name = `Studio_Softbox_${pIdx}`;
    softboxHousing.position.set(0, 6.45, zPanel);
    scene.add(softboxHousing);

    const diffuser = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 1.64), ledWhiteMat);
    diffuser.rotation.x = Math.PI / 2;
    diffuser.position.set(0, 6.39, zPanel);
    scene.add(diffuser);
  });

  [-2.6, 2.6].forEach((xTrack, tIdx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 18.5), darkMetalMat);
    rail.position.set(xTrack, 5.75, -0.4);
    scene.add(rail);

    [5.2, 2.6, 0.0, -2.6, -5.2, -7.8].forEach((zSpot, sIdx) => {
      const can = new THREE.Group();
      can.name = `Arena_Studio_Spot_${tIdx}_${sIdx}`;
      can.position.set(xTrack, 5.62, zSpot);
      can.rotation.set(0.18, 0, tIdx === 0 ? -0.35 : 0.35);

      const yoke = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.14, 0.03), darkMetalMat);
      yoke.position.y = 0.1;
      can.add(yoke);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.22, 14), darkMetalMat);
      can.add(barrel);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.062, 14), ledWhiteMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.y = -0.112;
      can.add(lens);
      scene.add(can);
    });
  });

  // Sculptural Semi-Circle Architectural Arch Ribs + Glowing White LED Ring Tubes
  [5.4, 2.2, -2.2, -5.8].forEach((zArch, idx) => {
    const archGroup = new THREE.Group();
    archGroup.name = `Vault_Arch_${idx}`;
    archGroup.position.set(0, 1.2, zArch);

    const rib = new THREE.Mesh(
      new THREE.TorusGeometry(5.12, 0.16, 12, 48, Math.PI),
      matteArchMat
    );
    rib.castShadow = true;
    rib.receiveShadow = true;
    archGroup.add(rib);

    const glowRing = new THREE.Mesh(
      new THREE.TorusGeometry(4.95, 0.04, 8, 48, Math.PI),
      ledWhiteMat
    );
    archGroup.add(glowRing);

    [-1, 1].forEach((side) => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.3, 0.24), matteArchMat);
      wing.position.set(side * 5.02, -0.05, 0);
      wing.rotation.z = side * -0.1;
      wing.receiveShadow = true;
      archGroup.add(wing);

      const accentEdge = new THREE.Mesh(
        new THREE.BoxGeometry(0.07, 2.25, 0.26),
        idx % 2 === 0 ? voltAccentMat : crimsonAccentMat
      );
      accentEdge.position.set(side * 4.8, -0.05, 0);
      accentEdge.rotation.z = side * -0.1;
      archGroup.add(accentEdge);
    });

    scene.add(archGroup);
  });

  // --- Central Backlit "SPORT LINES · RDX" Portal Lightbox ---
  const portalGroup = new THREE.Group();
  portalGroup.name = 'Portal_SportLines_Sign';
  portalGroup.position.set(0, 3.35, -5.6);

  const portalFrame = new THREE.Mesh(new THREE.BoxGeometry(2.85, 1.05, 0.18), matteArchMat);
  portalGroup.add(portalFrame);
  const portalFace = new THREE.Mesh(
    new THREE.PlaneGeometry(2.68, 0.92),
    new THREE.MeshStandardMaterial({
      map: portalTex,
      emissive: '#ffffff',
      emissiveMap: portalTex,
      emissiveIntensity: 0.42,
      roughness: 0.35,
    })
  );
  portalFace.position.z = 0.095;
  portalGroup.add(portalFace);

  [-1.1, 1.1].forEach((rx) => {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.5, 8), chromeMat);
    rod.position.set(rx, 1.1, 0);
    portalGroup.add(rod);
  });
  scene.add(portalGroup);

  // --- Left Architectural Counter & Sculpted Hoodie Busts ---
  const leftCounter = new THREE.Group();
  leftCounter.name = 'Left_Apparel_Counter';
  leftCounter.position.set(-3.35, 0, 4.4);
  leftCounter.rotation.y = 0.22;

  const ctrBase = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.2, 2.5), matteArchMat);
  ctrBase.position.y = 0.1;
  ctrBase.castShadow = true;
  ctrBase.receiveShadow = true;
  leftCounter.add(ctrBase);

  const ctrCove = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.58, 2.15), voltAccentMat);
  ctrCove.position.set(0.05, 0.49, 0);
  leftCounter.add(ctrCove);

  const ctrTop = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.14, 2.6), matteArchMat);
  ctrTop.position.y = 0.85;
  ctrTop.castShadow = true;
  ctrTop.receiveShadow = true;
  leftCounter.add(ctrTop);

  const ctrLed = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.03, 2.5), ledWhiteMat);
  ctrLed.position.set(0.6, 0.77, 0);
  leftCounter.add(ctrLed);

  const hoodie1 = buildSculptedHoodieBust(whiteHoodieMaps, '#dc2626');
  hoodie1.name = 'RDX_Apex_Hoodie_Mesh';
  hoodie1.position.set(0.08, 0.94, 0.45);
  hoodie1.rotation.y = Math.PI / 2 - 0.15;
  leftCounter.add(hoodie1);

  const hoodie2 = buildSculptedHoodieBust(charcoalHoodieMaps, '#9db316');
  hoodie2.position.set(0.08, 0.94, -0.55);
  hoodie2.rotation.y = Math.PI / 2 - 0.15;
  leftCounter.add(hoodie2);
  scene.add(leftCounter);

  // --- Left Wall Angled Shelf + Mounted Focus Paddles + Sconce Lamps ---
  const leftShelfGroup = new THREE.Group();
  leftShelfGroup.name = 'Left_Wall_Sconce_Display';
  leftShelfGroup.position.set(-4.55, 2.5, 4.3);
  leftShelfGroup.rotation.y = Math.PI / 2;

  const angledShelf = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.06, 0.35), voltAccentMat);
  angledShelf.rotation.z = 0.18;
  leftShelfGroup.add(angledShelf);

  [-0.85, -0.25, 0.35, 0.95].forEach((px, i) => {
    const paddle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.03, 20),
      i % 2 === 0 ? matteArchMat : crimsonAccentMat
    );
    paddle.rotation.x = Math.PI / 2;
    paddle.position.set(px, 0.32 + px * 0.18, 0.04);
    leftShelfGroup.add(paddle);

    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.24, 10), darkMetalMat);
    handle.position.set(px, 0.12 + px * 0.18, 0.04);
    leftShelfGroup.add(handle);
  });

  [-0.75, 0.05, 0.85].forEach((lx) => {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.28, 8), voltAccentMat);
    arm.rotation.x = Math.PI / 2;
    arm.position.set(lx, -0.25 + lx * 0.18, 0.14);
    leftShelfGroup.add(arm);

    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.14, 16, 1, true), voltAccentMat);
    shade.position.set(lx, -0.32 + lx * 0.18, 0.26);
    shade.rotation.x = -0.3;
    leftShelfGroup.add(shade);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), ledWhiteMat);
    bulb.position.set(lx, -0.36 + lx * 0.18, 0.26);
    leftShelfGroup.add(bulb);
  });
  scene.add(leftShelfGroup);

  // --- Right Wall Campaign Mural + Hero RDX Glove Pedestal ---
  const muralGroup = new THREE.Group();
  muralGroup.name = 'Right_Campaign_Screen';
  muralGroup.position.set(4.55, 2.15, 4.15);
  muralGroup.rotation.y = -Math.PI / 2 - 0.12;

  const muralBezel = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.0, 0.12), darkMetalMat);
  muralGroup.add(muralBezel);
  const muralFace = new THREE.Mesh(
    new THREE.PlaneGeometry(3.04, 1.84),
    new THREE.MeshStandardMaterial({
      map: muralTex,
      roughness: 0.42,
    })
  );
  muralFace.position.z = 0.065;
  muralGroup.add(muralFace);
  scene.add(muralGroup);

  const mascotGroup = new THREE.Group();
  mascotGroup.name = 'Right_Hero_Glove_Sculpture';
  mascotGroup.position.set(3.25, 0, 4.5);
  mascotGroup.rotation.y = -0.55;

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 0.22, 24), matteArchMat);
  plinth.position.y = 0.11;
  plinth.receiveShadow = true;
  mascotGroup.add(plinth);
  const plinthRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.025, 8, 28), voltAccentMat);
  plinthRing.rotation.x = Math.PI / 2;
  plinthRing.position.y = 0.22;
  mascotGroup.add(plinthRing);

  const giantGlove = new THREE.Mesh(
    createBoxingGloveGeometry(),
    new THREE.MeshStandardMaterial({
      color: '#a3b816',
      roughness: 0.36,
      metalness: 0.08,
      normalMap: leatherNormal,
      normalScale: new THREE.Vector2(0.8, -0.8),
    })
  );
  giantGlove.scale.set(3.4, 3.4, 3.4);
  giantGlove.position.set(0, 0.72, 0);
  giantGlove.castShadow = true;
  mascotGroup.add(giantGlove);
  scene.add(mascotGroup);

  // --- Center Aisle Retail Gondolas (Matte Stone + Slatwall + Oak + RDX Headers) ---
  function addLuxuryGondola(name, pos, rotY, headerTex, boxTex) {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(...pos);
    g.rotation.y = rotY;

    const base = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.22, 1.66), darkMetalMat);
    base.position.y = 0.11;
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);

    const baseLed = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.03, 1.68), voltAccentMat);
    baseLed.position.y = 0.225;
    g.add(baseLed);

    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.78, 1.52), slatMat);
    spine.position.y = 1.12;
    spine.castShadow = true;
    spine.receiveShadow = true;
    g.add(spine);

    [-0.78, 0.78].forEach((zU) => {
      const upright = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.28, 0.06), darkMetalMat);
      upright.position.set(0, 1.16, zU);
      upright.castShadow = true;
      g.add(upright);
    });

    const headerBox = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 1.64), darkMetalMat);
    headerBox.position.y = 2.15;
    g.add(headerBox);

    const headerMat = new THREE.MeshStandardMaterial({
      map: headerTex,
      roughness: 0.36,
    });
    const hFront = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 0.3), headerMat);
    hFront.position.set(0.095, 2.15, 0);
    hFront.rotation.y = Math.PI / 2;
    const hBack = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 0.3), headerMat);
    hBack.position.set(-0.095, 2.15, 0);
    hBack.rotation.y = -Math.PI / 2;
    g.add(hFront, hBack);

    [0.48, 0.96].forEach((yShelf) => {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.038, 1.48), oakMat);
      shelf.position.set(0.22, yShelf, 0);
      shelf.castShadow = true;
      shelf.receiveShadow = true;
      g.add(shelf);
    });

    const bMat = new THREE.MeshStandardMaterial({ map: boxTex, roughness: 0.45 });
    [-0.45, 0, 0.45].forEach((zOff) => {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.28, 0.34), bMat);
      box.position.set(0.22, 0.64, zOff);
      box.castShadow = true;
      g.add(box);
    });
    [-0.38, 0.38].forEach((zOff) => {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.26, 0.34), bMat);
      box.position.set(0.22, 1.11, zOff);
      box.castShadow = true;
      g.add(box);
    });

    scene.add(g);
    return g;
  }

  addLuxuryGondola('Gondola_Boxing', [-1.95, 0, 3.25], 0, rdxHeaderCombat, boxRedTex);
  const heroProGloves = buildSculptedGlovePair({
    primaryColor: '#e2e8f0',
    secondaryColor: '#dc2626',
    cuffColor: '#18181b',
    leatherNormal,
    isHero: true,
  });
  heroProGloves.name = 'RDX_Pro_Fight_Gloves_Mesh';
  heroProGloves.position.set(-1.55, 1.52, 3.25);
  heroProGloves.rotation.y = Math.PI / 2;
  scene.add(heroProGloves);

  const secGloves1 = buildSculptedGlovePair({
    primaryColor: '#18181b',
    secondaryColor: '#ef4444',
    leatherNormal,
  });
  secGloves1.position.set(-1.55, 1.52, 2.75);
  secGloves1.rotation.y = Math.PI / 2;
  scene.add(secGloves1);

  addLuxuryGondola('Gondola_MMA', [1.95, 0, 1.95], Math.PI, rdxHeaderStealth, boxDarkTex);
  const heroHeadgear = buildSculptedHeadgear(leatherNormal);
  heroHeadgear.name = 'RDX_Stealth_Headgear_Mesh';
  heroHeadgear.position.set(1.55, 1.54, 1.95);
  heroHeadgear.rotation.y = -Math.PI / 2;
  scene.add(heroHeadgear);

  const secHeadgear = buildSculptedHeadgear(leatherNormal);
  secHeadgear.position.set(1.55, 1.54, 2.4);
  secHeadgear.rotation.y = -Math.PI / 2;
  scene.add(secHeadgear);

  addLuxuryGondola('Gondola_Training', [-1.95, 0, -1.85], 0, rdxHeaderCombat, boxRedTex);
  const heroApexGloves = buildSculptedGlovePair({
    primaryColor: '#dc2626',
    secondaryColor: '#18181b',
    cuffColor: '#111114',
    leatherNormal,
    isHero: true,
  });
  heroApexGloves.name = 'RDX_Apex_Training_Gloves_Mesh';
  heroApexGloves.position.set(-1.55, 1.5, -1.85);
  heroApexGloves.rotation.y = Math.PI / 2;
  scene.add(heroApexGloves);

  const secGloves2 = buildSculptedGlovePair({
    primaryColor: '#b91c1c',
    secondaryColor: '#e2e8f0',
    leatherNormal,
  });
  secGloves2.position.set(-1.55, 1.5, -2.35);
  secGloves2.rotation.y = Math.PI / 2;
  scene.add(secGloves2);

  addLuxuryGondola('Gondola_Protection', [1.95, 0, -3.85], Math.PI, rdxHeaderStealth, boxDarkTex);
  const heroShinGuards = buildSculptedShinGuards(leatherNormal);
  heroShinGuards.name = 'RDX_Kara_Shin_Guards_Mesh';
  heroShinGuards.position.set(1.55, 1.42, -3.85);
  heroShinGuards.rotation.y = -Math.PI / 2;
  scene.add(heroShinGuards);

  // --- Back Arena: Heavy Bags & Elevated Pro Boxing Ring ---
  const leftBag = buildHeavyBagAssembly(bagTex, leatherNormal);
  leftBag.name = 'RDX_Heavy_Bag_Left';
  leftBag.position.set(-2.35, 2.25, -7.2);
  scene.add(leftBag);

  const rightBag = buildHeavyBagAssembly(bagTex, leatherNormal);
  rightBag.name = 'RDX_Heavy_Bag_Right';
  rightBag.position.set(2.35, 2.25, -7.2);
  scene.add(rightBag);

  const ring = new THREE.Group();
  ring.name = 'Pro_Boxing_Ring';
  ring.position.set(0, 0, -8.7);

  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(3.8, 0.72, 3.1),
    new THREE.MeshStandardMaterial({ map: ringSkirtTex, roughness: 0.55 })
  );
  deck.position.y = 0.36;
  deck.castShadow = true;
  deck.receiveShadow = true;
  ring.add(deck);

  const canvasMat = new THREE.Mesh(
    new THREE.BoxGeometry(3.55, 0.04, 2.85),
    new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.8 })
  );
  canvasMat.position.y = 0.74;
  canvasMat.receiveShadow = true;
  ring.add(canvasMat);

  [
    [-1.72, -1.36, '#dc2626'],
    [1.72, 1.36, '#2563eb'],
    [-1.72, 1.36, '#e2e8f0'],
    [1.72, -1.36, '#e2e8f0'],
  ].forEach(([cx, cz, col]) => {
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.065, 1.18, 16),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.42 })
    );
    post.position.set(cx, 1.28, cz);
    post.castShadow = true;
    ring.add(post);
  });

  [
    { y: 1.02, color: '#2563eb' },
    { y: 1.3, color: '#e2e8f0' },
    { y: 1.58, color: '#dc2626' },
  ].forEach((rope) => {
    const ropeMat = new THREE.MeshStandardMaterial({ color: rope.color, roughness: 0.4 });
    [-1.36, 1.36].forEach((zOff) => {
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 3.44, 10), ropeMat);
      r.position.set(0, rope.y, zOff);
      r.rotation.z = Math.PI / 2;
      ring.add(r);
    });
    [-1.72, 1.72].forEach((xOff) => {
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 2.72, 10), ropeMat);
      r.position.set(xOff, rope.y, 0);
      r.rotation.x = Math.PI / 2;
      ring.add(r);
    });
  });

  scene.add(ring);

  // --- HOTSPOT_* Anchor Nodes ---
  const hotspots = [
    {
      id: 'rdx-pro-fight-gloves',
      name: 'RDX PRO FIGHT GLOVES',
      category: 'BOXING',
      price: '$79.99',
      numericPrice: 79.99,
      rating: 4.9,
      reviews: 124,
      specs: 'Premium Cowhide | Multi-Layer Gel Foam | Ergonomic Thumb-Lock',
      features: [
        'Premium Cowhide Leather Shell',
        'Multi-Layer Gel Impact Padding',
        'Quick-EZ Hook & Loop Wrist Lock',
      ],
      sizes: ['10 oz', '12 oz', '14 oz', '16 oz'],
      defaultSize: '14 oz',
      threePosition: [-1.55, 1.52, 3.25],
      cameraOffset: [1.35, 0.05, 0.75],
      waypointIndex: 1,
    },
    {
      id: 'rdx-stealth-headgear',
      name: 'RDX STEALTH HEADGEAR',
      category: 'MMA GEAR',
      price: '$64.99',
      numericPrice: 64.99,
      rating: 4.8,
      reviews: 89,
      specs: 'Matte Finish | Gel Tech Impact Absorption | Reinforced Cheek Guard',
      features: [
        'Matte Maya Hide ConvEX Leather',
        'Gel Tech Shock Dispersion',
        'Quick-EZ Dual Buckle Fit',
      ],
      sizes: ['S', 'M', 'L', 'XL'],
      defaultSize: 'L',
      threePosition: [1.55, 1.54, 0.85],
      cameraOffset: [-1.35, 0.05, 0.75],
      waypointIndex: 2,
    },
    {
      id: 'rdx-apex-training-gloves',
      name: 'RDX APEX TRAINING GLOVES',
      category: 'TRAINING',
      price: '$69.99',
      numericPrice: 69.99,
      rating: 4.9,
      reviews: 152,
      specs: 'High-Density Foam | Breathable Mesh Palm | Hook-and-Loop Strap',
      features: [
        'Quadro-Dome High-Density Foam',
        'Ventilated CoolX Mesh Palm',
        'Dual-Cross Wrist Stabilization',
      ],
      sizes: ['10 oz', '12 oz', '14 oz', '16 oz'],
      defaultSize: '12 oz',
      threePosition: [-1.55, 1.5, -1.85],
      cameraOffset: [1.35, 0.05, 0.75],
      waypointIndex: 3,
    },
    {
      id: 'rdx-kara-shin-guards',
      name: 'RDX KARA SHIN GUARDS',
      category: 'PROTECTION',
      price: '$59.99',
      numericPrice: 59.99,
      rating: 4.8,
      reviews: 96,
      specs: 'Maya Hide Leather | Supremo-Shock Foam | Dual Strap Security',
      features: [
        'Contoured Anatomically Curved Shell',
        'Supremo-Shock Foam Padding',
        'QD-1 Sweat-Wicking Inner Lining',
      ],
      sizes: ['S', 'M', 'L', 'XL'],
      defaultSize: 'M',
      threePosition: [1.55, 1.42, -3.85],
      cameraOffset: [-1.35, 0.08, 0.75],
      waypointIndex: 4,
    },
    {
      id: 'rdx-pro-training-hoodie',
      name: 'RDX APEX TECH HOODIE',
      category: 'APPAREL',
      price: '$54.99',
      numericPrice: 54.99,
      rating: 4.7,
      reviews: 64,
      specs: '4-Way Stretch Fleece | Moisture-Wicking | Athletic Tapered Cut',
      features: [
        '4-Way Stretch Performance Blend',
        'Breathable Underarm Gussets',
        'Zippered Training Pockets',
      ],
      sizes: ['S', 'M', 'L', 'XL'],
      defaultSize: 'L',
      threePosition: [-3.1, 1.32, 4.75],
      cameraOffset: [1.65, 0.15, 1.15],
      waypointIndex: 1,
    },
    {
      id: 'rdx-heavy-punching-bag',
      name: 'RDX KARA HEAVY BAG 5FT',
      category: 'HEAVY BAGS',
      price: '$149.99',
      numericPrice: 149.99,
      rating: 4.9,
      reviews: 218,
      specs: '5ft Filled Maya Hide | 4-Chain Swivel Mount | Anti-Swing Loop',
      features: [
        'Zero-Tear Maya Hide Leather',
        '4-Strand Heavy Duty Steel Chain',
        'Bottom Tethered D-Ring Anchor',
      ],
      sizes: ['4 ft (25 kg)', '5 ft (35 kg)', '6 ft (45 kg)'],
      defaultSize: '5 ft (35 kg)',
      threePosition: [-2.35, 1.58, -7.2],
      cameraOffset: [1.55, 0.05, 1.45],
      waypointIndex: 5,
    },
  ];

  hotspots.forEach((h) => {
    const anchor = new THREE.Object3D();
    anchor.name = `HOTSPOT_${h.id}`;
    anchor.position.set(...h.threePosition);
    scene.add(anchor);
  });

  const outModelsDir = path.resolve('public/models');
  const outDataDir = path.resolve('public/data');
  fs.mkdirSync(outModelsDir, { recursive: true });
  fs.mkdirSync(outDataDir, { recursive: true });

  const glbPath = path.join(outModelsDir, 'virtual_store_optimized.glb');
  const hotspotsPath = path.join(outDataDir, 'hotspots.json');

  const exporter = new GLTFExporter();
  const arrayBuffer = await new Promise((resolve, reject) => {
    exporter.parse(
      scene,
      (res) => resolve(res),
      (err) => reject(err),
      { binary: true }
    );
  });

  const buf = Buffer.from(arrayBuffer);
  fs.writeFileSync(glbPath, buf);
  fs.writeFileSync(hotspotsPath, JSON.stringify(hotspots, null, 2));

  const jsonLen = buf.readUInt32LE(12);
  const gltf = JSON.parse(buf.toString('utf8', 20, 20 + jsonLen));
  const binStart = 20 + jsonLen + 8;
  let nonBlankCount = 0;
  for (let i = 0; i < (gltf.images?.length || 0); i++) {
    const bv = gltf.bufferViews[gltf.images[i].bufferView];
    const pngBuf = buf.subarray(binStart + bv.byteOffset, binStart + bv.byteOffset + bv.byteLength);
    const img = await loadImage(pngBuf);
    const c = createCanvas(img.width, img.height);
    c.getContext('2d').drawImage(img, 0, 0);
    const px = c.getContext('2d').getImageData(Math.floor(img.width / 2), Math.floor(img.height / 2), 1, 1).data;
    if (px[3] > 0 && px[0] + px[1] + px[2] > 0) nonBlankCount++;
  }

  const sizeMB = (arrayBuffer.byteLength / (1024 * 1024)).toFixed(2);
  console.log(
    `Generated ${glbPath} (${sizeMB} MB), ${gltf.images?.length} images (${nonBlankCount} verified non-blank), ${hotspots.length} hotspots`
  );
}

generateStoreGLB().catch((err) => {
  console.error(err);
  process.exit(1);
});
