// Rust Island 3D — Giant 1200m 3-Biome Island, Sky Dome, Crisp 512px PBR Textures (16x Aniso),
// 6 Detailed Glass-Windowed Interior Radtowns, Visible 3D Armor & Rust Survivalist 3D Preview
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { MONUMENTS, OUTPOST_ZONE, OIL_RIG_ZONE } from './items.js?v=22';

export const ISLAND_SIZE = 2800; // -1400 .. +1400m (Massive 7.84 km² Rust Island!)
export const RING_ROAD_R = 780;
export const WATER_Y = 0.0;

// ==================== PROCEDURAL SCULPTED CRAGGY GRANITE ROCK GEOMETRY ====================
export function createSculptedRockGeo(seed = 1, radius = 1.0, detail = 3) {
  const rand = mulberry32(seed);
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const pos = geo.attributes.position;
  // Generate 4 random cleavage planes (real rocks fracture along flat mineral planes!)
  const planes = [];
  for (let p = 0; p < 4; p++) {
    const a = rand() * Math.PI * 2, b = (rand() - 0.35) * Math.PI;
    planes.push({
      nx: Math.cos(a) * Math.cos(b),
      ny: Math.sin(b),
      nz: Math.sin(a) * Math.cos(b),
      d: radius * (0.64 + rand() * 0.24)
    });
  }
  const p1 = rand() * 6.28, p2 = rand() * 6.28, p3 = rand() * 6.28;
  const cols = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const len = Math.hypot(x, y, z) || 1;
    const dx = x / len, dy = y / len, dz = z / len;

    // Ridged multi-octave 3D stone cragginess
    const n1 = Math.sin(dx * 3.1 + p1) * Math.cos(dy * 2.8 + p2) * Math.sin(dz * 3.3 + p3);
    const n2 = Math.abs(Math.sin(dx * 6.7 - dz * 5.9 + p2) * Math.cos(dy * 6.1 + p1));
    const n3 = Math.sin(dx * 12.5 + dy * 11.2 - dz * 13.1 + p3) * 0.055;
    let rScale = 0.90 + n1 * 0.22 + (1 - n2) * 0.14 + n3;
    x = dx * radius * rScale;
    y = dy * radius * rScale;
    z = dz * radius * rScale;

    // Apply natural cleavage facets
    for (let p = 0; p < planes.length; p++) {
      const pl = planes[p];
      const proj = x * pl.nx + y * pl.ny + z * pl.nz;
      if (proj > pl.d) {
        const push = (proj - pl.d) * 0.62;
        x -= pl.nx * push; y -= pl.ny * push; z -= pl.nz * push;
      }
    }

    // Flatten bottom naturally so rock sits firmly grounded in soil
    if (y < -radius * 0.28) y = -radius * 0.28 + (y + radius * 0.28) * 0.25;
    pos.setXYZ(i, x, y, z);

    // Subtle natural vertex AO (darker soil base, brighter weathered ridges)
    const hNorm = Math.max(0, Math.min(1, (y + radius * 0.35) / (radius * 1.35)));
    const shade = 0.62 + hNorm * 0.38 - n2 * 0.10;
    c.setRGB(shade, shade * 0.99, shade * 0.97);
    cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  return geo;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getBiomeAt(x, z) {
  const n = Math.sin(x * 0.0036) * 82;
  if (z + n < -560) return 'snow';
  if (z + n > 490)  return 'desert';
  return 'forest';
}

export function getTerrainHeight(x, z) {
  const dist = Math.hypot(x, z);
  const angle = Math.atan2(z, x);
  // Massive organic coastline ~1140..1260m radius on 2800x2800m island!
  const coastR = 1200 + Math.sin(angle * 3 + 0.6) * 58 + Math.cos(angle * 5 - 0.4) * 38 + Math.sin(angle * 7 + 1.2) * 20;
  if (dist > coastR + 85) return -7.0;

  const coastFactor = Math.max(0, Math.min(1, (coastR - dist) / 112));
  const smoothCoast = coastFactor * coastFactor * (3 - 2 * coastFactor);

  let h = -5.8 + smoothCoast * 8.8;
  const n1 = Math.sin(x * 0.0046 + 0.5) * Math.cos(z * 0.0044 - 0.3) * 16.5;
  const n2 = Math.sin(x * 0.013 - z * 0.012) * 5.2;
  const n3 = Math.sin(x * 0.042 + z * 0.039) * 1.15;
  const centerMountain = Math.max(0, 1 - dist / 920) * 13.5;
  const northPeaks = Math.max(0, (-z - 480) / 560) * (12.0 + Math.sin(x * 0.011) * 5.5);
  h += (n1 + n2 + n3 + centerMountain + northPeaks) * smoothCoast;

  // Smooth flat pads under all 7 Radtowns + Outpost Safe Zone!
  for (const mon of MONUMENTS) {
    const dm = Math.hypot(x - mon.x, z - mon.z);
    if (dm < mon.r + 30) {
      const targetH = mon.id === 'lighthouse' ? 4.4 : (mon.id === 'dome' ? 14.2 : (mon.id === 'powerplant' ? 7.6 : 6.4));
      const blend = Math.max(0, Math.min(1, (mon.r + 30 - dm) / 30));
      const s = blend * blend * (3 - 2 * blend);
      h = h * (1 - s) + targetH * s;
    }
  }
  const dOut = Math.hypot(x - OUTPOST_ZONE.x, z - OUTPOST_ZONE.z);
  if (dOut < OUTPOST_ZONE.r + 26) {
    const blend = Math.max(0, Math.min(1, (OUTPOST_ZONE.r + 26 - dOut) / 26));
    const s = blend * blend * (3 - 2 * blend);
    h = h * (1 - s) + 6.5 * s;
  }
  return h;
}

// ==================== HIGH-RES 512x512 CRISP PBR TEXTURES + 16x ANISOTROPY ====================
export function createTextureLibrary(renderer) {
  const maxAniso = Math.min(16, renderer.capabilities.getMaxAnisotropy() || 8);
  const texCache = {};
  const normCache = {};

  function configureTex(t, isColor = true) {
    if (isColor) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = maxAniso;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  }

  function makeNormal(srcCanvas, strength = 3.6) {
    const w = 256, h = 256;
    const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h;
    const tg = tmp.getContext('2d'); tg.drawImage(srcCanvas, 0, 0, w, h);
    const d = tg.getImageData(0, 0, w, h).data;
    const out = document.createElement('canvas'); out.width = w; out.height = h;
    const og = out.getContext('2d'); const oi = og.createImageData(w, h);
    const lum = (x, y) => {
      const i = (((y + h) % h) * w + ((x + w) % w)) * 4;
      return (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) / 255;
    };
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const tl = lum(x - 1, y - 1), tc = lum(x, y - 1), tr = lum(x + 1, y - 1);
        const ml = lum(x - 1, y),                          mr = lum(x + 1, y);
        const bl = lum(x - 1, y + 1), bc = lum(x, y + 1), br = lum(x + 1, y + 1);
        const dx = ((tr + 2 * mr + br) - (tl + 2 * ml + bl)) * strength * 0.5;
        const dy = ((bl + 2 * bc + br) - (tl + 2 * tc + tr)) * strength * 0.5;
        const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
        const idx = (y * w + x) * 4;
        oi.data[idx]     = ((-dx * inv) * 0.5 + 0.5) * 255;
        oi.data[idx + 1] = ((-dy * inv) * 0.5 + 0.5) * 255;
        oi.data[idx + 2] = (inv * 0.5 + 0.5) * 255;
        oi.data[idx + 3] = 255;
      }
    }
    og.putImageData(oi, 0, 0);
    return configureTex(new THREE.CanvasTexture(out), false);
  }

  function getTex(kind) {
    if (texCache[kind]) return texCache[kind];
    const S = (kind === 'terrain' || kind === 'concrete' || kind === 'brick') ? 1024 : 512;
    const c = document.createElement('canvas'); c.width = S; c.height = S;
    const g = c.getContext('2d');
    const rand = mulberry32(kind.split('').reduce((a, ch) => a * 31 + ch.charCodeAt(0), 23));

    const fineNoise = (count, size, alpha) => {
      for (let i = 0; i < count; i++) {
        g.fillStyle = rand() > 0.5 ? `rgba(255,255,255,${rand() * alpha})` : `rgba(0,0,0,${rand() * alpha})`;
        g.fillRect(rand() * S, rand() * S, size, size);
      }
    };

    if (kind === 'terrain') {
      g.fillStyle = '#cfcfc7'; g.fillRect(0, 0, S, S);
      // Multi-scale organic soil & moss blotches for rich macro+micro surface break-up
      for (let i = 0; i < 2400; i++) {
        const v = 168 + (rand() * 68 | 0);
        g.fillStyle = `rgba(${v},${v + 2},${v - 7},0.32)`;
        g.beginPath();
        g.ellipse(rand() * S, rand() * S, 6 + rand() * 18, 4 + rand() * 14, rand() * 3.14, 0, Math.PI * 2);
        g.fill();
      }
      // Crisp grass blades, pine needles & dry straw strands
      for (let i = 0; i < 12500; i++) {
        const x = rand() * S, y = rand() * S;
        const r = rand();
        g.strokeStyle = r < 0.42 ? 'rgba(46,62,36,0.46)' : (r < 0.78 ? 'rgba(246,248,236,0.34)' : 'rgba(122,102,68,0.36)');
        g.lineWidth = 1.1 + rand() * 0.9;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rand() - 0.5) * 9, y - 4 - rand() * 10); g.stroke();
      }
      // Small embedded pebbles & mineral grit
      for (let i = 0; i < 3400; i++) {
        const v = 110 + (rand() * 116 | 0);
        g.fillStyle = `rgb(${v},${v - 2},${v - 7})`;
        g.beginPath(); g.arc(rand() * S, rand() * S, 1.1 + rand() * 2.4, 0, Math.PI * 2); g.fill();
      }
      fineNoise(7500, 2, 0.16);
    } else if (kind === 'twig') {
      g.fillStyle = '#9c7840'; g.fillRect(0, 0, S, S);
      for (let i = 0; i < 420; i++) {
        const y = rand() * S;
        g.strokeStyle = i % 3 === 0 ? '#d4b06a' : (i % 3 === 1 ? '#705125' : '#4a3314');
        g.lineWidth = 2 + rand() * 3;
        g.beginPath(); g.moveTo(0, y); g.lineTo(S, y + (rand() - 0.5) * 26); g.stroke();
      }
      for (let x = 64; x < S; x += 128) {
        g.fillStyle = '#4e3616'; g.fillRect(x, 0, 14, S);
        g.fillStyle = '#bfa065'; g.fillRect(x + 3, 0, 4, S);
      }
      fineNoise(1400, 2, 0.15);
    } else if (kind === 'wood') {
      g.fillStyle = '#734824'; g.fillRect(0, 0, S, S);
      const plankH = 64;
      for (let row = 0; row < S / plankH; row++) {
        const y = row * plankH;
        const tone = (rand() * 28 - 14) | 0;
        g.fillStyle = `rgb(${132 + tone},${86 + (tone * 0.65 | 0)},${48 + (tone * 0.45 | 0)})`;
        g.fillRect(0, y + 3, S, plankH - 5);
        g.fillStyle = 'rgba(255,220,175,0.18)'; g.fillRect(0, y + 3, S, 3);
        g.fillStyle = 'rgba(22,11,4,0.72)'; g.fillRect(0, y, S, 3);
        for (let l = 0; l < 24; l++) {
          g.strokeStyle = l % 2 ? 'rgba(42,22,8,0.28)' : 'rgba(195,142,88,0.16)';
          g.lineWidth = 1.4;
          const ly = y + 5 + rand() * (plankH - 10);
          g.beginPath(); g.moveTo(0, ly); g.bezierCurveTo(S * 0.33, ly + (rand() - 0.5) * 8, S * 0.66, ly + (rand() - 0.5) * 8, S, ly); g.stroke();
        }
        const jx = ((row * 173 + 96) % (S - 80)) + 40;
        g.fillStyle = 'rgba(22,11,4,0.75)'; g.fillRect(jx, y, 3, plankH);
        [jx - 10, jx + 12].forEach((nx) => {
          [y + 14, y + plankH - 14].forEach((ny) => {
            g.fillStyle = '#262b33'; g.beginPath(); g.arc(nx, ny, 3.2, 0, Math.PI * 2); g.fill();
            g.fillStyle = '#94a3b8'; g.beginPath(); g.arc(nx - 1, ny - 1, 1.2, 0, Math.PI * 2); g.fill();
          });
        });
      }
      fineNoise(1500, 2, 0.12);
    } else if (kind === 'stone') {
      g.fillStyle = '#474c54'; g.fillRect(0, 0, S, S);
      const rowH = 64;
      for (let r = 0; r < S / rowH; r++) {
        const y = r * rowH, off = (r % 2) * 64;
        for (let x = -128; x < S + 128; x += 128) {
          const bw = 122, bh = rowH - 6, bx = x + off + 3, by = y + 3;
          const v = 122 + (rand() * 34 | 0);
          g.fillStyle = `rgb(${v},${v + 2},${v + 5})`; g.fillRect(bx, by, bw, bh);
          g.fillStyle = 'rgba(255,255,255,0.20)'; g.fillRect(bx, by, bw, 4); g.fillRect(bx, by, 4, bh);
          g.fillStyle = 'rgba(18,22,28,0.42)'; g.fillRect(bx, by + bh - 4, bw, 4); g.fillRect(bx + bw - 4, by, 4, bh);
          for (let k = 0; k < 20; k++) {
            const sv = v + (rand() > 0.5 ? 20 : -24);
            g.fillStyle = `rgba(${sv},${sv},${sv},0.45)`;
            g.fillRect(bx + 5 + rand() * (bw - 14), by + 5 + rand() * (bh - 14), 6 + rand() * 14, 3 + rand() * 8);
          }
        }
      }
      fineNoise(2200, 2, 0.16);
    } else if (kind === 'metal') {
      g.fillStyle = '#52606e'; g.fillRect(0, 0, S, S);
      for (let x = 0; x < S; x += 32) {
        const grad = g.createLinearGradient(x, 0, x + 32, 0);
        grad.addColorStop(0, '#3a4652'); grad.addColorStop(0.35, '#7c8b99');
        grad.addColorStop(0.55, '#96a6b5'); grad.addColorStop(1, '#36414d');
        g.fillStyle = grad; g.fillRect(x, 0, 32, S);
      }
      [128, 384].forEach((sy) => {
        g.fillStyle = 'rgba(12,18,26,0.72)'; g.fillRect(0, sy, S, 4);
        g.fillStyle = 'rgba(220,235,250,0.28)'; g.fillRect(0, sy + 4, S, 2);
        for (let rx = 16; rx < S; rx += 32) {
          g.fillStyle = '#1e293b'; g.beginPath(); g.arc(rx, sy - 9, 3.5, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#cbd5e1'; g.beginPath(); g.arc(rx - 1, sy - 10, 1.4, 0, Math.PI * 2); g.fill();
        }
      });
      for (let i = 0; i < 24; i++) {
        g.fillStyle = 'rgba(154,64,26,0.34)'; g.fillRect(rand() * S, rand() * S, 8 + rand() * 18, 18 + rand() * 48);
      }
      fineNoise(1800, 2, 0.14);
    } else if (kind === 'concrete') {
      g.fillStyle = '#8e9399'; g.fillRect(0, 0, S, S);
      g.strokeStyle = 'rgba(28,32,38,0.55)'; g.lineWidth = 4;
      g.strokeRect(2, 2, S - 4, S / 2 - 4); g.strokeRect(2, S / 2 + 2, S - 4, S / 2 - 4);
      g.strokeStyle = 'rgba(240,245,250,0.22)'; g.lineWidth = 2;
      g.strokeRect(6, 6, S - 12, S / 2 - 12); g.strokeRect(6, S / 2 + 6, S - 12, S / 2 - 12);
      [[64, 64], [448, 64], [64, 192], [448, 192], [64, 320], [448, 320], [64, 448], [448, 448]].forEach(([hx, hy]) => {
        g.fillStyle = '#333942'; g.beginPath(); g.arc(hx, hy, 5, 0, Math.PI * 2); g.fill();
      });
      g.strokeStyle = 'rgba(30,34,40,0.45)'; g.lineWidth = 1.6;
      for (let c0 = 0; c0 < 5; c0++) {
        let cx = rand() * S, cy = rand() * S;
        g.beginPath(); g.moveTo(cx, cy);
        for (let s = 0; s < 6; s++) { cx += (rand() - 0.5) * 44; cy += (rand() - 0.5) * 44; g.lineTo(cx, cy); }
        g.stroke();
      }
      fineNoise(2400, 2, 0.16);
    } else if (kind === 'tile_floor') {
      // Checkered weathered supermarket / gas station linoleum tiles!
      g.fillStyle = '#c8c4b8'; g.fillRect(0, 0, S, S);
      const ts = 64;
      for (let y = 0; y < S; y += ts) {
        for (let x = 0; x < S; x += ts) {
          const alt = ((x / ts + y / ts) % 2) === 0;
          const v = alt ? 198 : 132;
          const jit = (rand() * 14 - 7) | 0;
          g.fillStyle = `rgb(${v + jit},${v - 3 + jit},${v - 10 + jit})`;
          g.fillRect(x + 2, y + 2, ts - 3, ts - 3);
        }
      }
      fineNoise(2200, 2, 0.18);
    } else if (kind === 'brick') {
      g.fillStyle = '#9aa0a6'; g.fillRect(0, 0, S, S);
      const bh = 32, bw = 84;
      for (let r = 0; r < S / bh; r++) {
        const y = r * bh, off = (r % 2) * (bw / 2);
        for (let x = -bw; x < S + bw; x += bw) {
          const red = 136 + (rand() * 36 | 0);
          g.fillStyle = `rgb(${red},${56 + (rand() * 20 | 0)},${44 + (rand() * 16 | 0)})`;
          g.fillRect(x + off + 3, y + 3, bw - 5, bh - 5);
        }
      }
      fineNoise(2000, 2, 0.16);
    } else if (kind === 'asphalt') {
      g.fillStyle = '#2d3138'; g.fillRect(0, 0, S, S);
      for (let i = 0; i < 4200; i++) {
        const v = 32 + (rand() * 44 | 0);
        g.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
        g.fillRect(rand() * S, rand() * S, 2 + rand() * 3, 2 + rand() * 3);
      }
      g.strokeStyle = 'rgba(12,14,18,0.75)'; g.lineWidth = 2;
      for (let k = 0; k < 4; k++) {
        let cx = rand() * S, cy = rand() * S; g.beginPath(); g.moveTo(cx, cy);
        for (let s = 0; s < 8; s++) { cx += (rand() - 0.5) * 48; cy += (rand() - 0.5) * 48; g.lineTo(cx, cy); }
        g.stroke();
      }
    } else if (kind === 'rust_metal') {
      g.fillStyle = '#6f3e26'; g.fillRect(0, 0, S, S);
      for (let y = 0; y < S; y += 128) {
        g.fillStyle = 'rgba(20,14,10,0.55)'; g.fillRect(0, y, S, 4);
        for (let x = 24; x < S; x += 48) {
          g.fillStyle = '#291a12'; g.beginPath(); g.arc(x, y + 14, 4, 0, Math.PI * 2); g.fill();
        }
      }
      for (let i = 0; i < 65; i++) {
        g.fillStyle = i % 2 ? 'rgba(180,82,34,0.42)' : 'rgba(52,60,70,0.48)';
        g.fillRect(rand() * S, rand() * S, 16 + rand() * 64, 12 + rand() * 44);
      }
      fineNoise(2200, 2, 0.18);
    } else if (kind === 'bark') {
      g.fillStyle = '#4a311e'; g.fillRect(0, 0, S, S);
      for (let x = 0; x < S; x += 12) {
        const w = 8 + rand() * 8, v = 56 + (rand() * 38 | 0);
        g.fillStyle = `rgb(${v + 18},${v},${v - 14})`; g.fillRect(x, 0, w, S);
        g.fillStyle = 'rgba(18,10,4,0.65)'; g.fillRect(x, 0, 3, S);
      }
      for (let i = 0; i < 160; i++) {
        g.fillStyle = i % 2 ? 'rgba(20,11,5,0.55)' : 'rgba(130,96,64,0.28)';
        g.fillRect(rand() * S, rand() * S, 4 + rand() * 6, 22 + rand() * 68);
      }
      fineNoise(1600, 2, 0.16);
    } else if (kind === 'pine_needles') {
      g.fillStyle = '#1e4a27'; g.fillRect(0, 0, S, S);
      for (let i = 0; i < 2400; i++) {
        const x = rand() * S, y = rand() * S, ang = (rand() - 0.5) * 1.8 + Math.PI * 0.5, len = 10 + rand() * 18;
        g.strokeStyle = i % 3 === 0 ? '#3a7a3e' : (i % 3 === 1 ? '#15381d' : '#2a6232');
        g.lineWidth = 2.2;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len); g.stroke();
      }
    } else if (kind === 'crate_wood') {
      g.fillStyle = '#9c6a38'; g.fillRect(0, 0, S, S);
      for (let y = 0; y < S; y += 64) {
        g.fillStyle = 'rgba(38,20,8,0.65)'; g.fillRect(0, y, S, 4);
        g.fillStyle = 'rgba(255,220,165,0.16)'; g.fillRect(0, y + 4, S, 3);
      }
      g.strokeStyle = '#5c3818'; g.lineWidth = 34; g.strokeRect(17, 17, S - 34, S - 34);
      g.beginPath(); g.moveTo(28, 28); g.lineTo(S - 28, S - 28); g.stroke();
      g.fillStyle = '#334155';
      [[0,0],[S-56,0],[0,S-56],[S-56,S-56]].forEach(([bx,by]) => g.fillRect(bx, by, 56, 56));
      fineNoise(1200, 2, 0.14);
    } else if (kind === 'crate_mil') {
      g.fillStyle = '#3d5222'; g.fillRect(0, 0, S, S);
      g.strokeStyle = '#1f2e10'; g.lineWidth = 28; g.strokeRect(14, 14, S - 28, S - 28);
      for (let y = 96; y < S - 80; y += 56) {
        g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(42, y, S - 84, 14);
        g.fillStyle = 'rgba(200,230,150,0.14)'; g.fillRect(42, y + 14, S - 84, 4);
      }
      g.fillStyle = '#eab308'; g.fillRect(58, 210, S - 116, 26);
      g.fillStyle = '#1a240e'; g.font = '900 26px Consolas, monospace'; g.textAlign = 'center';
      g.fillText('MILITARY SUPPLY', S / 2, 232);
      fineNoise(1400, 2, 0.14);
    } else if (kind === 'hazmat_suit') {
      // High-res weathered yellow/black Rust Hazmat rubber suit PBR texture!
      g.fillStyle = '#eab308'; g.fillRect(0, 0, S, S);
      // Ribbed rubberized fabric seams & hazard black bands
      for (let y = 0; y < S; y += 64) {
        g.fillStyle = 'rgba(0,0,0,0.16)'; g.fillRect(0, y, S, 4);
        g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(0, y + 4, S, 3);
      }
      g.fillStyle = '#18181b'; g.fillRect(0, 210, S, 38);
      g.fillStyle = '#facc15';
      for (let x = -64; x < S + 64; x += 48) {
        g.beginPath(); g.moveTo(x, 210); g.lineTo(x + 22, 210); g.lineTo(x + 4, 248); g.lineTo(x - 18, 248); g.closePath(); g.fill();
      }
      // Dirt & grime weathering
      for (let i = 0; i < 40; i++) {
        g.fillStyle = 'rgba(60,42,18,0.18)'; g.fillRect(rand() * S, rand() * S, 12 + rand() * 34, 8 + rand() * 24);
      }
      fineNoise(1600, 2, 0.10);
    } else if (kind === 'sci_blue') {
      // Iconic Cobalt Blue Rust NPC Scientist Hazmat Suit texture!
      g.fillStyle = '#1d4ed8'; g.fillRect(0, 0, S, S);
      for (let y = 0; y < S; y += 64) {
        g.fillStyle = 'rgba(10,20,48,0.28)'; g.fillRect(0, y, S, 4);
        g.fillStyle = 'rgba(147,197,253,0.16)'; g.fillRect(0, y + 4, S, 3);
      }
      g.fillStyle = '#0f172a'; g.fillRect(0, 210, S, 34);
      g.fillStyle = '#38bdf8'; g.fillRect(0, 222, S, 8);
      fineNoise(1500, 2, 0.12);
    } else if (kind === 'hqm_armor') {
      // Heavy Armored HQM Bunker Steel Plate Texture (chamfered welded armor plates + hex bolts!)
      g.fillStyle = '#2d3748'; g.fillRect(0, 0, S, S);
      for (let r = 0; r < 2; r++) {
        for (let col = 0; col < 2; col++) {
          const px = col * 256 + 6, py = r * 256 + 6, pw = 244, ph = 244;
          const gr = g.createLinearGradient(px, py, px + pw, py + ph);
          gr.addColorStop(0, '#4a5568'); gr.addColorStop(0.5, '#374151'); gr.addColorStop(1, '#1f2937');
          g.fillStyle = gr; g.fillRect(px, py, pw, ph);
          g.strokeStyle = '#94a3b8'; g.lineWidth = 3; g.strokeRect(px + 2, py + 2, pw - 4, ph - 4);
          g.strokeStyle = '#0f172a'; g.lineWidth = 4; g.strokeRect(px, py, pw, ph);
          // Diagonal steel reinforcement bar
          g.strokeStyle = 'rgba(15,23,42,0.45)'; g.lineWidth = 14;
          g.beginPath(); g.moveTo(px + 20, py + ph - 20); g.lineTo(px + pw - 20, py + 20); g.stroke();
          // Corner heavy hex bolts
          [[px + 18, py + 18], [px + pw - 18, py + 18], [px + 18, py + ph - 18], [px + pw - 18, py + ph - 18]].forEach(([bx, by]) => {
            g.fillStyle = '#0f172a'; g.beginPath(); g.arc(bx, by, 7, 0, Math.PI * 2); g.fill();
            g.fillStyle = '#cbd5e1'; g.beginPath(); g.arc(bx - 1.5, by - 1.5, 3, 0, Math.PI * 2); g.fill();
          });
        }
      }
      fineNoise(1800, 2, 0.14);
    } else if (kind === 'granite') {
      // Natural fractured granite boulder texture with mineral grains, strata & cracks!
      g.fillStyle = '#7e8284'; g.fillRect(0, 0, S, S);
      // Layered rock strata & weathered patches
      for (let i = 0; i < 240; i++) {
        const v = 90 + (rand() * 88 | 0);
        const w = 16 + rand() * 58, hh = 10 + rand() * 34;
        g.fillStyle = `rgba(${v + (rand() * 8 | 0)},${v + (rand() * 5 | 0)},${v},0.34)`;
        g.beginPath();
        const x = rand() * S, y = rand() * S;
        g.moveTo(x, y); g.lineTo(x + w, y + (rand() - 0.5) * 14);
        g.lineTo(x + w * 0.85, y + hh); g.lineTo(x - w * 0.15, y + hh * 0.9);
        g.closePath(); g.fill();
      }
      // Sharp dark fracture cracks across granite face
      for (let i = 0; i < 65; i++) {
        let cx = rand() * S, cy = rand() * S;
        g.strokeStyle = rand() > 0.35 ? 'rgba(26,28,30,0.68)' : 'rgba(225,228,230,0.38)';
        g.lineWidth = 1.0 + rand() * 2.2;
        g.beginPath(); g.moveTo(cx, cy);
        for (let s = 0; s < 5; s++) { cx += (rand() - 0.5) * 46; cy += (rand() - 0.5) * 46; g.lineTo(cx, cy); }
        g.stroke();
      }
      // Fine quartz / mica / feldspar mineral speckles
      for (let i = 0; i < 4200; i++) {
        const p = rand();
        g.fillStyle = p < 0.33 ? 'rgba(24,26,28,0.48)' : (p < 0.66 ? 'rgba(228,232,235,0.42)' : 'rgba(130,122,110,0.38)');
        g.fillRect(rand() * S, rand() * S, 1.5 + rand() * 2.5, 1.5 + rand() * 2.5);
      }
    } else if (kind === 'crate_food') {
      // Roadside Rusty-Car Food & Scrap Provision Crate!
      g.fillStyle = '#8f6234'; g.fillRect(0, 0, S, S);
      for (let y = 0; y < S; y += 64) {
        g.fillStyle = 'rgba(34,18,6,0.68)'; g.fillRect(0, y, S, 4);
        g.fillStyle = 'rgba(255,228,178,0.16)'; g.fillRect(0, y + 4, S, 3);
      }
      g.strokeStyle = '#5c3818'; g.lineWidth = 30; g.strokeRect(15, 15, S - 30, S - 30);
      g.fillStyle = '#dc2626'; g.fillRect(46, 178, S - 92, 130);
      g.strokeStyle = '#fef3c7'; g.lineWidth = 6; g.strokeRect(54, 186, S - 108, 114);
      g.fillStyle = '#fef08a'; g.font = '900 40px Consolas, monospace'; g.textAlign = 'center';
      g.fillText('FOOD & SCRAP', S / 2, 240);
      g.fillStyle = '#ffffff'; g.font = '900 26px Consolas, monospace';
      g.fillText('ROADSIDE SUPPLY', S / 2, 278);
      fineNoise(1400, 2, 0.14);
    } else if (kind === 'car_rust') {
      // Heavily Weathered Flaking Painted Car Metal with Deep Rust Blotches & Rivets!
      g.fillStyle = '#8b4225'; g.fillRect(0, 0, S, S);
      for (let i = 0; i < 85; i++) {
        const w = 22 + rand() * 90, hh = 14 + rand() * 68;
        g.fillStyle = i % 3 === 0 ? 'rgba(182,78,30,0.52)' : (i % 3 === 1 ? 'rgba(64,46,38,0.48)' : 'rgba(130,136,142,0.34)');
        g.fillRect(rand() * S, rand() * S, w, hh);
      }
      // Rust streak drips running vertically down car doors
      for (let i = 0; i < 60; i++) {
        const dx = rand() * S, dy = rand() * S;
        g.fillStyle = 'rgba(104,34,12,0.46)';
        g.fillRect(dx, dy, 3 + rand() * 5, 28 + rand() * 95);
      }
      // Scratches & panel seams
      g.strokeStyle = 'rgba(20,16,14,0.62)'; g.lineWidth = 3;
      g.strokeRect(6, 6, S - 12, S - 12);
      g.beginPath(); g.moveTo(0, S * 0.5); g.lineTo(S, S * 0.5); g.stroke();
      fineNoise(2600, 2, 0.18);
    } else if (kind === 'asphalt_road') {
      // Crisp Paved Tarmac Highway Texture: dark aggregate asphalt, subtle tire wear, white shoulders & dashed yellow centerline!
      g.fillStyle = '#2a2f36'; g.fillRect(0, 0, S, S);
      // Asphalt gravel aggregate & micro-speckle
      for (let i = 0; i < 4500; i++) {
        const v = 26 + (rand() * 44 | 0);
        g.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
        g.fillRect(rand() * S, rand() * S, 2 + rand() * 3, 2 + rand() * 3);
      }
      // Subtle darker worn tire tracks in left & right lanes
      g.fillStyle = 'rgba(12,15,20,0.22)';
      g.fillRect(S * 0.17, 0, S * 0.10, S);
      g.fillRect(S * 0.34, 0, S * 0.10, S);
      g.fillRect(S * 0.56, 0, S * 0.10, S);
      g.fillRect(S * 0.73, 0, S * 0.10, S);
      // Weathering tar cracks
      g.strokeStyle = 'rgba(10,12,15,0.55)'; g.lineWidth = 2;
      for (let c0 = 0; c0 < 10; c0++) {
        let cx = rand() * S, cy = rand() * S;
        g.beginPath(); g.moveTo(cx, cy);
        for (let s = 0; s < 5; s++) { cx += (rand() - 0.5) * 45; cy += (rand() - 0.5) * 45; g.lineTo(cx, cy); }
        g.stroke();
      }
      // Solid weathered white shoulder lines
      g.fillStyle = 'rgba(226,232,240,0.78)';
      g.fillRect(S * 0.045, 0, S * 0.022, S);
      g.fillRect(S * 0.933, 0, S * 0.022, S);
      // Iconic Dashed Yellow Highway Centerline!
      g.fillStyle = 'rgba(250,204,21,0.88)';
      for (let y = 18; y < S; y += 96) {
        g.fillRect(S * 0.486, y, S * 0.028, 52);
      }
      fineNoise(2200, 2, 0.12);
    } else if (kind === 'desert_camo') {
      // Authentic Desert Camouflage Military Ripstop Fabric (Sand / Coyote Tan / Brown / Sage Olive)!
      g.fillStyle = '#cbb789'; g.fillRect(0, 0, S, S);
      const camoCols = ['#a68f60', '#7c643c', '#5e6540', '#dfd0a8', '#685032'];
      for (let i = 0; i < 140; i++) {
        g.fillStyle = camoCols[i % camoCols.length];
        const cx = rand() * S, cy = rand() * S;
        const rx = 24 + rand() * 68, ry = 14 + rand() * 42;
        g.beginPath();
        g.ellipse(cx, cy, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
        g.fill();
        // Wrap around edges for seamless tiling
        if (cx + rx > S) { g.beginPath(); g.ellipse(cx - S, cy, rx, ry, 0, 0, Math.PI * 2); g.fill(); }
        if (cy + ry > S) { g.beginPath(); g.ellipse(cx, cy - S, rx, ry, 0, 0, Math.PI * 2); g.fill(); }
      }
      // Subtle military ripstop fabric grid weave
      g.strokeStyle = 'rgba(40,32,18,0.12)'; g.lineWidth = 1;
      for (let k = 0; k < S; k += 8) {
        g.beginPath(); g.moveTo(k, 0); g.lineTo(k, S); g.stroke();
        g.beginPath(); g.moveTo(0, k); g.lineTo(S, k); g.stroke();
      }
      fineNoise(2200, 2, 0.10);
    } else if (kind === 'boar_fur') {
      // Coarse Wild Boar Bristle Hide Texture
      g.fillStyle = '#4a3525'; g.fillRect(0, 0, S, S);
      for (let i = 0; i < 6500; i++) {
        const x = rand() * S, y = rand() * S;
        g.strokeStyle = i % 3 === 0 ? '#2b1d13' : (i % 3 === 1 ? '#6b4f39' : '#3a281c');
        g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rand() - 0.5) * 4, y + 6 + rand() * 11); g.stroke();
      }
      fineNoise(1800, 2, 0.14);
    } else if (kind === 'bear_fur') {
      // Thick Grizzly Bear Shaggy Fur Texture
      g.fillStyle = '#3b2416'; g.fillRect(0, 0, S, S);
      for (let i = 0; i < 8200; i++) {
        const x = rand() * S, y = rand() * S;
        g.strokeStyle = i % 4 === 0 ? '#1f120a' : (i % 4 === 1 ? '#5c3a23' : (i % 4 === 2 ? '#4d2f1c' : '#734d32'));
        g.lineWidth = 1.8;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rand() - 0.5) * 5, y + 8 + rand() * 14); g.stroke();
      }
      fineNoise(2000, 2, 0.14);
    } else if (kind === 'water_norm') {
      // Smooth Per-Pixel Seamlessly Tileable Analytical Ocean Wave Normals (ZERO stair-stepping or moire!)
      const N = 256;
      const wc = document.createElement('canvas'); wc.width = N; wc.height = N;
      const wg = wc.getContext('2d');
      const img = wg.createImageData(N, N);
      const tau = Math.PI * 2;
      for (let y = 0; y < N; y++) {
        const v = (y / N) * tau;
        for (let x = 0; x < N; x++) {
          const u = (x / N) * tau;
          // Exact analytical derivatives of seamless multi-octave periodic swells & ripples
          const dx = 0.22 * 2 * Math.cos(2 * u + v)
                   - 0.14 * 3 * Math.sin(3 * u - 2 * v)
                   + 0.08 * 5 * Math.cos(5 * u + 4 * v)
                   - 0.04 * 8 * Math.sin(8 * u - 5 * v);
          const dy = 0.22 * 1 * Math.cos(2 * u + v)
                   + 0.14 * 2 * Math.sin(3 * u - 2 * v)
                   + 0.08 * 4 * Math.cos(5 * u + 4 * v)
                   + 0.04 * 5 * Math.sin(8 * u - 5 * v);
          const str = 0.28;
          const nx = -dx * str, ny = -dy * str, nz = 1.0;
          const inv = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
          const idx = (y * N + x) * 4;
          img.data[idx]     = Math.round((nx * inv * 0.5 + 0.5) * 255);
          img.data[idx + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
          img.data[idx + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255);
          img.data[idx + 3] = 255;
        }
      }
      wg.putImageData(img, 0, 0);
      const wn = configureTex(new THREE.CanvasTexture(wc), false);
      texCache[kind] = wn; normCache[kind] = wn;
      return wn;
    } else {
      g.fillStyle = '#7c8590'; g.fillRect(0, 0, S, S); fineNoise(1500, 2, 0.14);
    }

    const t = configureTex(new THREE.CanvasTexture(c), true);
    normCache[kind] = makeNormal(c, kind === 'granite' ? 5.2 : (kind === 'terrain' ? 3.4 : (kind === 'car_rust' || kind === 'rust_metal' ? 4.5 : (kind === 'desert_camo' ? 1.8 : 4.0))));
    texCache[kind] = t;
    return t;
  }

  function getNorm(kind) { if (!texCache[kind]) getTex(kind); return normCache[kind]; }
  return { getTex, getNorm, maxAniso };
}

// ==================== PROCEDURAL SUNLIT SKY PMREM ENVIRONMENT + CLOUDY SKY DOME ====================
export function createSkyEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const skyGeo = new THREE.SphereGeometry(60, 32, 20);
  const pos = skyGeo.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const cTop = new THREE.Color(0x1f5bb8);
  const cMid = new THREE.Color(0x70b2eb);
  const cHor = new THREE.Color(0xffe9cc);
  const cGnd = new THREE.Color(0x3a462c);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const ny = pos.getY(i) / 60;
    if (ny >= 0.25) tmp.copy(cMid).lerp(cTop, Math.pow((ny - 0.25) / 0.75, 0.75));
    else if (ny >= 0) tmp.copy(cHor).lerp(cMid, ny / 0.25);
    else tmp.copy(cHor).lerp(cGnd, Math.min(1, -ny * 2.8));
    cols[i * 3] = tmp.r; cols[i * 3 + 1] = tmp.g; cols[i * 3 + 2] = tmp.b;
  }
  skyGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  envScene.add(new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const sunOrb = new THREE.Mesh(new THREE.SphereGeometry(7.5, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff8dc }));
  sunOrb.position.set(36, 36, 20);
  const sunGlow = new THREE.Mesh(new THREE.SphereGeometry(14, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffd28a, transparent: true, opacity: 0.45 }));
  sunGlow.position.copy(sunOrb.position);
  envScene.add(sunOrb, sunGlow);
  const envRT = pmrem.fromScene(envScene, 0.025);
  pmrem.dispose();
  return envRT.texture;
}

export function createSkyDome() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#123a7a');
  grad.addColorStop(0.28, '#387cc7');
  grad.addColorStop(0.47, '#9cc9ed');
  grad.addColorStop(0.53, '#e2ebf2');
  grad.addColorStop(1.0, '#2a4152');
  g.fillStyle = grad; g.fillRect(0, 0, 1024, 512);
  // Crisp high-altitude painterly cloud bands & subtle cirrus streaks!
  const rand = mulberry32(88421);
  for (let i = 0; i < 86; i++) {
    const cx = rand() * 1024, cy = 78 + rand() * 165, rx = 30 + rand() * 88, ry = 5 + rand() * 16;
    g.fillStyle = `rgba(255,255,255,${0.10 + rand() * 0.22})`;
    g.beginPath(); g.ellipse(cx, cy, rx, ry, (rand() - 0.5) * 0.14, 0, Math.PI * 2); g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(1350, 32, 20),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false })
  );
  return dome;
}

// ==================== BUILD GIANT 1200m 3-BIOME ISLAND & 6 GLASS-INTERIOR RADTOWNS ====================
export function buildIslandWorld({ worldGroup, nodesGroup, worldColliders, resourceNodes, texLib, rollCrateLoot }) {
  const { getTex, getNorm } = texLib;

  function makeSignSprite(text, bg = 'rgba(14,16,20,0.88)', fg = '#fde68a') {
    const c = document.createElement('canvas'); c.width = 480; c.height = 84;
    const g = c.getContext('2d');
    g.fillStyle = bg; g.fillRect(6, 6, 468, 72);
    g.strokeStyle = fg; g.lineWidth = 4; g.strokeRect(6, 6, 468, 72);
    g.fillStyle = fg; g.font = '900 28px Inter, Segoe UI, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 240, 44);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false }));
    sp.scale.set(6.8, 1.18, 1);
    return sp;
  }

  // 1. STREAMED 8x8 SPATIAL TERRAIN CHUNKS (64 chunks of 350x350m — only nearby chunks render around the player!)
  const TERRAIN_GRID = 8;
  const CHUNK_SZ = ISLAND_SIZE / TERRAIN_GRID; // 350m per chunk
  const CHUNK_SEGS = 32;
  const cSand   = new THREE.Color(0xe6cf9a);
  const cDesert = new THREE.Color(0xd9b26f);
  const cGrass  = new THREE.Color(0x467b2f);
  const cLush   = new THREE.Color(0x2f5a21);
  const cSnow   = new THREE.Color(0xeaf2fb);
  const cRock   = new THREE.Color(0x70777f);
  const cRoad   = new THREE.Color(0x262b32);
  const tmpC    = new THREE.Color();

  const tTex = getTex('terrain').clone(); tTex.needsUpdate = true; tTex.repeat.set(65, 65); tTex.anisotropy = texLib.maxAniso;
  const tNorm = getNorm('terrain').clone(); tNorm.needsUpdate = true; tNorm.repeat.set(65, 65); tNorm.anisotropy = texLib.maxAniso;
  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true, map: tTex, normalMap: tNorm,
    normalScale: new THREE.Vector2(1.65, 1.65), roughness: 0.88, metalness: 0.04
  });

  const terrainGroup = new THREE.Group();
  const terrainChunks = [];
  const halfIsland = ISLAND_SIZE * 0.5;
  for (let gz = 0; gz < TERRAIN_GRID; gz++) {
    for (let gx = 0; gx < TERRAIN_GRID; gx++) {
      const cx = -halfIsland + (gx + 0.5) * CHUNK_SZ;
      const cz = -halfIsland + (gz + 0.5) * CHUNK_SZ;
      const geo = new THREE.PlaneGeometry(CHUNK_SZ, CHUNK_SZ, CHUNK_SEGS, CHUNK_SEGS);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position;
      const nrm = geo.attributes.normal;
      const cols = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i) + cx;
        const vz = pos.getZ(i) + cz;
        const vy = getTerrainHeight(vx, vz);
        pos.setY(i, vy);
        // Seamless analytical normal across chunk boundaries (zero lighting seams!)
        const hL = getTerrainHeight(vx - 0.8, vz), hR = getTerrainHeight(vx + 0.8, vz);
        const hD = getTerrainHeight(vx, vz - 0.8), hU = getTerrainHeight(vx, vz + 0.8);
        const nx = hL - hR, ny = 1.6, nz = hD - hU;
        const inv = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
        nrm.setXYZ(i, nx * inv, ny * inv, nz * inv);

        const d = Math.hypot(vx, vz);
        const biome = getBiomeAt(vx, vz);
        const onRingRoad = Math.abs(d - RING_ROAD_R) < 9.5 && vy > 1.5;
        const onCrossRoad = (Math.abs(vx) < 7.5 || Math.abs(vz) < 7.5) && d < RING_ROAD_R + 10 && vy > 1.5;
        const microVar = (Math.sin(vx * 0.05) * Math.cos(vz * 0.06)) * 0.055;
        if (vy < 1.8) tmpC.copy(cSand);
        else if (onRingRoad || onCrossRoad) tmpC.copy(cRoad);
        else if (vy > 24.5) tmpC.copy(biome === 'snow' ? cSnow : cRock);
        else if (biome === 'snow') tmpC.copy(cSnow).lerp(cRock, Math.max(0, Math.min(0.4, (vy - 15) / 16)));
        else if (biome === 'desert') tmpC.copy(cDesert).lerp(cSand, 0.25);
        else if (vy > 13.5) tmpC.copy(cLush);
        else tmpC.copy(cGrass).lerp(cSand, Math.max(0, 1 - (vy - 1.8) / 2.6));
        tmpC.offsetHSL(0, 0, microVar);
        cols[i * 3] = tmpC.r; cols[i * 3 + 1] = tmpC.g; cols[i * 3 + 2] = tmpC.b;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      geo.computeBoundingSphere();
      const chunkMesh = new THREE.Mesh(geo, terrainMat);
      chunkMesh.position.set(cx, 0, cz);
      chunkMesh.receiveShadow = true;
      terrainGroup.add(chunkMesh);
      terrainChunks.push({ mesh: chunkMesh, cx, cz });
    }
  }
  worldGroup.add(terrainGroup);

  // 2. Vast Animated Shimmering Ocean + 36 Drifting 3D Sky Clouds for richer atmosphere!
  const waterNorm = getTex('water_norm').clone(); waterNorm.needsUpdate = true; waterNorm.repeat.set(240, 240);
  const oceanMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(7600, 7600, 40, 40),
    new THREE.MeshStandardMaterial({
      color: 0x074b69, normalMap: waterNorm, normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.10, metalness: 0.72, envMapIntensity: 1.85, transparent: true, opacity: 0.94
    })
  );
  oceanMesh.rotation.x = -Math.PI / 2;
  oceanMesh.position.y = WATER_Y;
  worldGroup.add(oceanMesh);

  // Volumetric-style Layered 3D Clouds high in the sky!
  const cloudsGroup = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.95, metalness: 0.0, transparent: true, opacity: 0.88 });
  const cRand = mulberry32(88421);
  for (let i = 0; i < 36; i++) {
    const cg = new THREE.Group();
    const puffs = 3 + (i % 3);
    for (let p = 0; p < puffs; p++) {
      const r = 22 + cRand() * 26;
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), cloudMat);
      puff.scale.set(1.55 + cRand() * 0.7, 0.36 + cRand() * 0.16, 1.1 + cRand() * 0.5);
      puff.position.set((p - puffs / 2) * 24, (cRand() - 0.5) * 4, (cRand() - 0.5) * 16);
      cg.add(puff);
    }
    cg.position.set((cRand() - 0.5) * 3400, 165 + cRand() * 75, (cRand() - 0.5) * 3400);
    cloudsGroup.add(cg);
  }
  worldGroup.add(cloudsGroup);

  // 3. Shared Architectural PBR Materials + REAL REFLECTIVE GLASS + INTERIORS!
  const concMat  = new THREE.MeshStandardMaterial({ map: getTex('concrete'), normalMap: getNorm('concrete'), normalScale: new THREE.Vector2(1.1, 1.1), roughness: 0.82 });
  const tileMat  = new THREE.MeshStandardMaterial({ map: getTex('tile_floor'), normalMap: getNorm('tile_floor'), roughness: 0.55 });
  const brickMat = new THREE.MeshStandardMaterial({ map: getTex('brick'), normalMap: getNorm('brick'), normalScale: new THREE.Vector2(1.2, 1.2), roughness: 0.86 });
  const asphMat  = new THREE.MeshStandardMaterial({ map: getTex('asphalt'), normalMap: getNorm('asphalt'), roughness: 0.88 });
  const rustMat  = new THREE.MeshStandardMaterial({ map: getTex('rust_metal'), normalMap: getNorm('rust_metal'), normalScale: new THREE.Vector2(1.2, 1.2), roughness: 0.56, metalness: 0.58 });
  const metMat   = new THREE.MeshStandardMaterial({ map: getTex('metal'), normalMap: getNorm('metal'), normalScale: new THREE.Vector2(1.2, 1.2), roughness: 0.36, metalness: 0.74, envMapIntensity: 1.2 });
  const woodMat  = new THREE.MeshStandardMaterial({ map: getTex('wood'), normalMap: getNorm('wood'), roughness: 0.82 });
  const redMat   = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.45, metalness: 0.22 });
  const grnMat   = new THREE.MeshStandardMaterial({ color: 0x2f6a34, roughness: 0.55, metalness: 0.45 });
  const whtMat   = new THREE.MeshStandardMaterial({ map: getTex('concrete'), color: 0xebeef2, roughness: 0.55 });
  const drkMat   = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.65 });
  const ledGrn   = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
  const ledYel   = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const ledCyan  = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  // REAL TRANSLUCENT REFLECTIVE GLASS FOR ALL RADTOWN WINDOWS!
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xaadcf5, roughness: 0.06, metalness: 0.35,
    transparent: true, opacity: 0.36, envMapIntensity: 2.2, side: THREE.DoubleSide
  });

  const addBox = (x, y, z, w, h, d, mat, solid = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y + h / 2, z); m.castShadow = mat !== glassMat; m.receiveShadow = true;
    worldGroup.add(m);
    if (solid) worldColliders.push({ minX: x - w / 2, maxX: x + w / 2, minY: y, maxY: y + h, minZ: z - d / 2, maxZ: z + d / 2 });
    return m;
  };

  // Architectural Glass Window Bay (frame + mullions + reflective glass pane!)
  const addGlassWindow = (x, y, z, w, h, alongZ = false) => {
    const thick = 0.08;
    addBox(x, y, z, alongZ ? thick : w, h, alongZ ? w : thick, glassMat, true);
    // Top, bottom & center steel mullions
    addBox(x, y, z, alongZ ? 0.16 : w, 0.14, alongZ ? w : 0.16, drkMat, false);
    addBox(x, y + h - 0.14, z, alongZ ? 0.16 : w, 0.14, alongZ ? w : 0.16, drkMat, false);
    const divs = Math.max(2, Math.round(w / 2.2));
    for (let i = 0; i <= divs; i++) {
      const off = -w / 2 + (i / divs) * w;
      addBox(alongZ ? x : x + off, y, alongZ ? z + off : z, 0.12, h, 0.12, drkMat, false);
    }
  };

  // Detailed Interior Props: Recycler, Stocked Store Shelf, Checkout Desk, Server Rack, Ceiling Lamp!
  const recyclers = [];
  const addRecycler = (x, y, z) => {
    addBox(x, y, z, 1.8, 1.35, 1.2, grnMat, true);
    addBox(x, y + 1.35, z, 1.45, 0.32, 0.95, drkMat, false);
    // Spinning crusher roller inside the hopper + status LED!
    const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.2, 10), metMat);
    roller.rotation.z = Math.PI / 2; roller.position.set(x, y + 1.48, z);
    const ledMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.08), ledMat);
    led.position.set(x + 0.62, y + 0.92, z + 0.62);
    const sp = makeSignSprite('♻️ ПЕРЕРАБОТЧИК [E]', 'rgba(6,32,18,0.90)', '#4ade80');
    sp.scale.set(3.2, 0.56, 1); sp.position.set(x, y + 2.35, z);
    worldGroup.add(roller, led, sp);
    recyclers.push({
      id: 'rec_' + recyclers.length,
      x, y, z, on: false, acc: 0,
      slots: new Array(12).fill(null), // 0..5 = Input, 6..11 = Output!
      ledMat, rollerMesh: roller
    });
  };
  const addStoreShelf = (x, y, z, len = 5.4, alongZ = true) => {
    const w = alongZ ? 0.9 : len, d = alongZ ? len : 0.9;
    addBox(x, y, z, w, 2.2, d, metMat, true);
    const boxCols = [0xdc2626, 0xeab308, 0x2563eb, 0x16a34a, 0xd97706];
    for (let i = 0; i < 6; i++) {
      const off = -len / 2 + 0.5 + (i / 5) * (len - 1.0);
      const colMat = new THREE.MeshStandardMaterial({ color: boxCols[i % boxCols.length], roughness: 0.65 });
      addBox(alongZ ? x : x + off, y + 2.2, alongZ ? z + off : z, 0.45, 0.36, 0.45, colMat, false);
    }
  };
  const addDeskMonitor = (x, y, z, rotZ = false) => {
    addBox(x, y, z, rotZ ? 0.9 : 1.9, 0.85, rotZ ? 1.9 : 0.9, woodMat, true);
    addBox(x, y + 0.85, z, rotZ ? 0.12 : 0.65, 0.48, rotZ ? 0.65 : 0.12, drkMat, false);
    addBox(x + (rotZ ? 0.07 : 0), y + 0.92, z + (rotZ ? 0 : 0.07), rotZ ? 0.04 : 0.54, 0.34, rotZ ? 0.54 : 0.04, ledCyan, false);
  };
  const addServerRack = (x, y, z) => {
    addBox(x, y, z, 1.0, 2.35, 0.85, drkMat, true);
    for (let k = 0; k < 5; k++) {
      addBox(x - 0.22 + (k % 2) * 0.44, y + 0.55 + k * 0.34, z + 0.44, 0.14, 0.06, 0.04, k % 2 ? ledGrn : ledCyan, false);
    }
  };
  const addCeilingLamp = (x, y, z, color = 0xfff3d1) => {
    addBox(x, y, z, 1.6, 0.12, 0.28, ledYel, false);
    const pt = new THREE.PointLight(color, 1.55, 16);
    pt.position.set(x, y - 0.25, z);
    worldGroup.add(pt);
  };
  // Detailed Shipping Container (walkable or stacked industrial cover!) & Road Hazard Barricades!
  const addContainer = (x, y, z, colorHex = 0x991b1b, alongZ = false) => {
    const cMat = new THREE.MeshStandardMaterial({ map: getTex('metal'), normalMap: getNorm('metal'), color: colorHex, roughness: 0.48, metalness: 0.62 });
    const w = alongZ ? 2.7 : 6.4, d = alongZ ? 6.4 : 2.7;
    addBox(x, y, z, w, 2.7, d, cMat, true);
    addBox(x, y + 2.7, z, w + 0.08, 0.10, d + 0.08, drkMat, false);
  };
  const addRoadBarrier = (x, y, z, alongZ = false) => {
    const w = alongZ ? 0.55 : 2.6, d = alongZ ? 2.6 : 0.55;
    addBox(x, y, z, w, 0.95, d, concMat, true);
    addBox(x, y + 0.72, z, w + 0.04, 0.22, d + 0.04, new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.5 }), false);
  };
  const scientistSpawnPoints = [];

  // Detailed 3D Loot Crates (Wooden, Military, Elite & Roadside Food/Scrap!)
  const woodCrateMat = new THREE.MeshStandardMaterial({ map: getTex('crate_wood'), normalMap: getNorm('crate_wood'), roughness: 0.78 });
  const milCrateMat  = new THREE.MeshStandardMaterial({ map: getTex('crate_mil'),  normalMap: getNorm('crate_mil'),  roughness: 0.44, metalness: 0.44 });
  const foodCrateMat = new THREE.MeshStandardMaterial({ map: getTex('crate_food'), normalMap: getNorm('crate_food'), roughness: 0.74 });
  const eliteCrateMat = new THREE.MeshStandardMaterial({ map: getTex('hqm_armor'), color: 0x3b4858, roughness: 0.32, metalness: 0.78 });

  const spawnLootCrate = (x, y, z, military = false, elite = false, zoneType = 'radtown') => {
    const g = new THREE.Group();
    const isFood = zoneType === 'road_food';
    const isMil = !isFood && (military || elite);
    const bodyMat = isFood ? foodCrateMat : (elite ? eliteCrateMat : (isMil ? milCrateMat : woodCrateMat));
    const body = new THREE.Mesh(new THREE.BoxGeometry(isFood ? 0.96 : 1.18, isFood ? 0.58 : 0.72, isFood ? 0.72 : 0.84), bodyMat);
    body.position.y = isFood ? 0.29 : 0.36; body.castShadow = true; body.receiveShadow = true;
    const lid = new THREE.Mesh(new THREE.BoxGeometry(isFood ? 1.02 : 1.24, 0.12, isFood ? 0.78 : 0.90), isMil ? drkMat : (isFood ? redMat : rustMat));
    lid.position.y = isFood ? 0.62 : 0.76; lid.castShadow = true;
    const latchL = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.16, 0.08), metMat);
    latchL.position.set(isFood ? -0.26 : -0.32, isFood ? 0.54 : 0.66, isFood ? 0.38 : 0.44);
    const latchR = latchL.clone(); latchR.position.x = -latchL.position.x;
    const glow = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.06), new THREE.MeshBasicMaterial({ color: isFood ? 0xf97316 : (elite ? 0x38bdf8 : (isMil ? 0x4ade80 : 0xfacc15)) }));
    glow.position.set(0, isFood ? 0.54 : 0.66, isFood ? 0.38 : 0.44);
    g.add(body, lid, latchL, latchR, glow);
    g.position.set(x, y, z);
    nodesGroup.add(g);
    const nodeObj = {
      id: 'crate_' + resourceNodes.length,
      kind: isMil ? 'mil_crate' : 'crate',
      elite: Boolean(elite),
      zoneType,
      title: isFood ? '🥫 Придорожный ящик (Еда и Скрап)' : (elite ? '💎 Элитный военный ящик (Карта)' : (isMil ? '🎖️ Военный ящик РТ' : '📦 Деревянный ящик РТ')),
      x, y, z, r: 1.0, hp: 1, maxHp: 1, alive: true, respawnT: 0, mesh: g,
      slots: rollCrateLoot(isMil, elite, zoneType)
    };
    resourceNodes.push(nodeObj);
    return nodeObj;
  };

  // Physical glowing 3D Keycard Pickups on Radtown Desks (respawn every 180s!)
  const spawnKeycardPickup = (x, y, z, cardId) => {
    const col = cardId === 'card_red' ? 0xef4444 : (cardId === 'card_blue' ? 0x0ea5e9 : 0x22c55e);
    const g = new THREE.Group();
    const card = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.025, 0.21),
      new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.65, roughness: 0.25, metalness: 0.35 })
    );
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.325, 0.028, 0.055), new THREE.MeshBasicMaterial({ color: 0x0f172a }));
    stripe.position.z = -0.04;
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.16, 0.55, 10, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.28, side: THREE.DoubleSide }));
    beacon.position.y = 0.28;
    g.add(card, stripe, beacon);
    g.position.set(x, y + 0.05, z);
    nodesGroup.add(g);
    const nodeObj = {
      id: 'card_' + resourceNodes.length,
      kind: 'keycard_pickup',
      cardId,
      x, y, z, r: 0.9, hp: 1, maxHp: 1, alive: true, respawnT: 0, mesh: g
    };
    resourceNodes.push(nodeObj);
    return nodeObj;
  };

  // Fortified 3D Keycard-Locked Security Rooms with Pivoting Blast Door & Electronic Card Reader!
  const keycardDoors = [];
  const addKeycardRoom = (cx, by, cz, cardId, title, populateInside) => {
    const col = cardId === 'card_red' ? 0xef4444 : (cardId === 'card_blue' ? 0x0ea5e9 : 0x22c55e);
    const hexStr = cardId === 'card_red' ? '#fca5a5' : (cardId === 'card_blue' ? '#7dd3fc' : '#86efac');
    const W = 7.4, D = 6.6, H = 3.6;
    addBox(cx, by + 0.08, cz, W, 0.22, D, tileMat, false);
    addBox(cx, by + 0.1, cz - D / 2, W, H, 0.42, concMat, true);
    addBox(cx - W / 2, by + 0.1, cz, 0.42, H, D, concMat, true);
    addBox(cx + W / 2, by + 0.1, cz, 0.42, H, D, concMat, true);
    addBox(cx - 2.3, by + 0.1, cz + D / 2, 2.8, H, 0.42, concMat, true);
    addBox(cx + 2.3, by + 0.1, cz + D / 2, 2.8, H, 0.42, concMat, true);
    addBox(cx, by + 2.65, cz + D / 2, 2.0, 1.05, 0.42, concMat, true);
    addBox(cx, by + H + 0.1, cz, W + 0.5, 0.42, D + 0.5, rustMat, false);
    addCeilingLamp(cx, by + H - 0.1, cz, col);

    addBox(cx, by + 2.75, cz + D / 2 + 0.24, 2.4, 0.22, 0.08, new THREE.MeshBasicMaterial({ color: col }), false);
    const readerPos = { x: cx + 1.18, y: by + 1.35, z: cz + D / 2 + 0.26 };
    addBox(readerPos.x, readerPos.y - 0.2, readerPos.z, 0.26, 0.40, 0.14, drkMat, false);
    const ledMat = new THREE.MeshBasicMaterial({ color: col });
    const ledMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.10, 0.16), ledMat);
    ledMesh.position.set(readerPos.x, readerPos.y + 0.08, readerPos.z + 0.02);
    worldGroup.add(ledMesh);

    const doorPivot = new THREE.Group();
    doorPivot.position.set(cx - 0.9, by + 0.2, cz + D / 2);
    const dMat = new THREE.MeshStandardMaterial({ map: getTex('hqm_armor'), color: 0x3b4858, roughness: 0.32, metalness: 0.82 });
    const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.45, 0.18), dMat);
    doorMesh.position.set(0.9, 1.22, 0); doorMesh.castShadow = true; doorMesh.receiveShadow = true;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.16, 0.20), new THREE.MeshBasicMaterial({ color: col }));
    stripe.position.set(0.9, 1.65, 0);
    doorPivot.add(doorMesh, stripe);
    worldGroup.add(doorPivot);

    const doorCol = { minX: cx - 0.95, maxX: cx + 0.95, minY: by, maxY: by + 2.7, minZ: cz + D / 2 - 0.3, maxZ: cz + D / 2 + 0.3 };
    worldColliders.push(doorCol);

    const sign = makeSignSprite(title, 'rgba(12,16,22,0.92)', hexStr);
    sign.scale.set(5.4, 0.92, 1);
    sign.position.set(cx, by + H + 1.15, cz + D / 2);
    worldGroup.add(sign);

    const insideNodes = [];
    if (populateInside) populateInside(cx, by + 0.22, cz, insideNodes);

    keycardDoors.push({
      id: 'kdoor_' + keycardDoors.length,
      cardId, title, x: readerPos.x, y: by, z: readerPos.z,
      doorPivot, doorCol, ledMat, baseColor: col,
      open: false, timer: 0, insideNodes
    });
  };

  const monPos = (id) => MONUMENTS.find((m) => m.id === id) || { x: 0, z: 0 };

  const spawnBarrel = (x, z, isOil = false, forcedY = null) => {
    const y = forcedY !== null ? forcedY : getTerrainHeight(x, z);
    if (y < 0.8) return;
    const g = new THREE.Group();
    const bMat = new THREE.MeshStandardMaterial({
      map: getTex('metal'), normalMap: getNorm('metal'),
      color: isOil ? 0xdc2626 : 0x2258c4, roughness: 0.40, metalness: 0.58
    });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.28, 14), bMat);
    body.position.y = 0.64; body.castShadow = true; body.receiveShadow = true;
    const rib1 = new THREE.Mesh(new THREE.TorusGeometry(0.455, 0.032, 6, 16), drkMat);
    rib1.rotation.x = Math.PI / 2; rib1.position.y = 0.42;
    const rib2 = rib1.clone(); rib2.position.y = 0.88;
    g.add(body, rib1, rib2);
    if (isOil) {
      // Distinctive yellow hazard band + black fuel cap for Low-Grade Fuel Oil Barrels!
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.462, 0.462, 0.24, 14), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45, metalness: 0.2 }));
      band.position.y = 0.65;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.12, 8), drkMat);
      cap.position.set(0.22, 1.32, 0);
      g.add(band, cap);
    }
    g.position.set(x, y, z);
    nodesGroup.add(g);
    resourceNodes.push({
      id: (isOil ? 'oil_' : 'bar_') + resourceNodes.length, kind: isOil ? 'oil_barrel' : 'barrel',
      x, y, z, r: 0.65, hp: 40, maxHp: 40, alive: true, respawnT: 0, mesh: g
    });
  };

  // ==================== MONUMENT 1: 🌐 СФЕРА (THE DOME) + GLASS CONTROL BUNKER ====================
  {
    const { x: mx, z: mz } = monPos('dome'); const by = getTerrainHeight(mx, mz);
    addBox(mx, by - 0.5, mz, 48, 0.6, 48, concMat, false);
    const domeShell = new THREE.Mesh(
      new THREE.SphereGeometry(16.0, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshStandardMaterial({ map: getTex('rust_metal'), normalMap: getNorm('rust_metal'), roughness: 0.60, metalness: 0.60, side: THREE.DoubleSide })
    );
    domeShell.position.set(mx, by + 0.1, mz); domeShell.castShadow = true; domeShell.receiveShadow = true;
    const domeFrame = new THREE.Mesh(
      new THREE.IcosahedronGeometry(16.25, 2),
      new THREE.MeshBasicMaterial({ color: 0x3b1806, wireframe: true })
    );
    domeFrame.position.set(mx, by + 0.1, mz); domeFrame.scale.set(1, 0.56, 1);
    const topDeck = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.2, 0.45, 18), metMat);
    topDeck.position.set(mx, by + 16.3, mz); topDeck.castShadow = true; topDeck.receiveShadow = true;
    const corePillar = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.8, 16.0, 14), rustMat);
    corePillar.position.set(mx, by + 8.0, mz); corePillar.castShadow = true;
    worldGroup.add(domeShell, domeFrame, topDeck, corePillar);
    worldColliders.push({ minX: mx - 2.6, maxX: mx + 2.6, minY: by, maxY: by + 16, minZ: mz - 2.6, maxZ: mz + 2.6 });

    // Walkable Glass-Windowed Control Bunker right at the Dome entrance!
    const bx = mx - 14, bz = mz + 16;
    addBox(bx, by, bz, 9.6, 0.25, 7.2, tileMat, false);
    addBox(bx, by, bz - 3.4, 9.6, 3.8, 0.4, concMat, true);     // back
    addBox(bx - 4.6, by, bz, 0.4, 3.8, 7.2, concMat, true);     // left
    addBox(bx + 4.6, by, bz, 0.4, 3.8, 7.2, concMat, true);     // right
    addBox(bx - 2.9, by, bz + 3.4, 3.8, 1.1, 0.4, concMat, true); // front-left knee wall
    addGlassWindow(bx - 2.9, by + 1.1, bz + 3.4, 3.6, 2.3, false); // GLASS WINDOW!
    addBox(bx + 2.9, by, bz + 3.4, 3.8, 1.1, 0.4, concMat, true); // front-right knee wall
    addGlassWindow(bx + 2.9, by + 1.1, bz + 3.4, 3.6, 2.3, false); // GLASS WINDOW!
    addBox(bx, by + 3.8, bz, 10.2, 0.4, 7.8, rustMat, false);   // roof
    // Bunker interior props
    addDeskMonitor(bx - 2.6, by + 0.25, bz - 2.1, false);
    addServerRack(bx + 3.4, by + 0.25, bz - 2.3);
    addRecycler(bx + 1.6, by + 0.25, bz - 2.2);
    addCeilingLamp(bx, by + 3.65, bz);

    const sp = makeSignSprite('🌐 СФЕРА (☢️ РАДИАЦИЯ • 🟥 КРАСНОЕ ХРАНИЛИЩЕ)', 'rgba(20,14,10,0.88)', '#fb923c');
    sp.position.set(mx, by + 20.5, mz); worldGroup.add(sp);
    spawnLootCrate(bx - 3.2, by + 0.25, bz + 0.4, true);
    spawnLootCrate(mx - 4, by + 0.1, mz + 12, true);
    spawnLootCrate(mx + 4, by + 0.1, mz + 12, true);
    spawnLootCrate(mx,     by + 0.1, mz - 12, false);
    addKeycardRoom(mx + 14, by, mz - 14, 'card_red', '🟥 КРАСНОЕ ХРАНИЛИЩЕ (СФЕРА)', (rx, ry, rz, arr) => {
      arr.push(spawnLootCrate(rx - 2.0, ry, rz - 1.6, true, true));
      arr.push(spawnLootCrate(rx + 2.0, ry, rz - 1.6, true, true));
      arr.push(spawnLootCrate(rx,       ry, rz + 0.4, true, true));
    });
    spawnBarrel(mx - 18, mz + 20, true); spawnBarrel(mx + 18, mz + 18, false);
    spawnBarrel(mx - 18, mz - 18, false); spawnBarrel(mx + 18, mz - 18, true);
    addContainer(mx + 17, by + 0.1, mz + 8, 0x991b1b, true);
    addContainer(mx + 17, by + 2.9, mz + 8, 0x1e40af, true);
    addRoadBarrier(mx - 16, by + 0.1, mz - 14, false);
    addRoadBarrier(mx + 14, by + 0.1, mz + 20, false);
    // Upgraded Dome Industrial Pipes, Oil Tanks & Floodlight Masts!
    [-19, -15].forEach((tx) => {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 5.2, 16), rustMat);
      tank.position.set(mx + tx, by + 2.6, mz - 4); tank.castShadow = true; tank.receiveShadow = true;
      worldGroup.add(tank);
      worldColliders.push({ minX: mx + tx - 1.7, maxX: mx + tx + 1.7, minY: by, maxY: by + 5.2, minZ: mz - 5.7, maxZ: mz - 2.3 });
    });
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 14, 10), redMat);
    pipe.rotation.z = Math.PI / 2; pipe.position.set(mx - 10, by + 4.4, mz - 4); pipe.castShadow = true;
    worldGroup.add(pipe);
    [[-21, 21], [21, 21], [-21, -21], [21, -21]].forEach(([px, pz]) => {
      addBox(mx + px, by + 0.1, mz + pz, 0.35, 9.5, 0.35, drkMat, true);
      addBox(mx + px, by + 9.4, mz + pz, 1.4, 0.45, 0.55, ledYel, false);
    });
    scientistSpawnPoints.push({ x: mx + 12, z: mz + 16, homeX: mx, homeZ: mz, mon: 'Сфера' });
    scientistSpawnPoints.push({ x: mx - 16, z: mz - 8, homeX: mx, homeZ: mz, mon: 'Сфера' });
    scientistSpawnPoints.push({ x: mx + 14, z: mz - 6, homeX: mx, homeZ: mz, mon: 'Сфера' });
  }

  // ==================== MONUMENT 2: ⛽ ЗАПРАВКА OXUM — GLASS STOREFRONT + GARAGE + FUEL BARRELS ====================
  {
    const { x: mx, z: mz } = monPos('gas'); const by = getTerrainHeight(mx, mz);
    addBox(mx, by - 0.35, mz, 38, 0.45, 32, asphMat, false);
    // Fuel Canopy + 4 detailed fuel pumps
    addBox(mx - 7, by + 4.8, mz + 6, 16, 0.8, 10, redMat, false);
    addBox(mx - 7, by + 4.6, mz + 6, 15.6, 0.2, 9.6, whtMat, false);
    [[-14, 2], [0, 2], [-14, 10], [0, 10]].forEach(([ox, oz]) => addBox(mx + ox, by + 0.1, mz + oz, 0.65, 4.6, 0.65, whtMat, true));
    [[-10, 4.2], [-10, 7.8], [-4, 4.2], [-4, 7.8]].forEach(([ox, oz]) => {
      addBox(mx + ox, by + 0.1, mz + oz, 0.95, 1.85, 0.65, redMat, true);
      addBox(mx + ox, by + 1.25, mz + oz + 0.34, 0.6, 0.35, 0.05, ledCyan, false);
    });
    addCeilingLamp(mx - 7, by + 4.5, mz + 6, 0xe0f2fe);

    // Walkable Oxum's Shop + Garage Building with Tiled Floor & Real Glass Storefront!
    const sx = mx + 9, sz = mz - 3;
    addBox(sx, by + 0.1, sz, 14, 0.2, 14, tileMat, false);      // tiled interior floor
    addBox(sx, by + 0.1, sz - 6.8, 14, 4.4, 0.45, brickMat, true); // back wall
    addBox(sx + 6.8, by + 0.1, sz, 0.45, 4.4, 14, brickMat, true); // right wall
    // Left wall facing fuel canopy: WIDE GLASS STOREFRONT WINDOWS + Open Entrance Doorway!
    addBox(sx - 6.8, by + 0.1, sz - 4.4, 0.45, 1.1, 5.2, brickMat, true);
    addGlassWindow(sx - 6.8, by + 1.2, sz - 4.4, 5.0, 2.7, true);
    addBox(sx - 6.8, by + 0.1, sz + 4.4, 0.45, 1.1, 5.2, brickMat, true);
    addGlassWindow(sx - 6.8, by + 1.2, sz + 4.4, 5.0, 2.7, true);
    addBox(sx - 6.8, by + 3.9, sz, 0.5, 0.6, 14, redMat, false);
    // Front glass window bay + wide garage entrance!
    addBox(sx - 3.5, by + 0.1, sz + 6.8, 6.4, 1.1, 0.45, brickMat, true);
    addGlassWindow(sx - 3.5, by + 1.2, sz + 6.8, 6.0, 2.7, false);
    addBox(sx + 3.5, by + 3.5, sz + 6.8, 6.8, 1.0, 0.45, rustMat, false); // garage header
    // Interior partition wall separating Shop from Back Garage
    addBox(sx + 1.0, by + 0.1, sz - 2.0, 0.35, 4.2, 9.2, concMat, true);
    addBox(sx, by + 4.5, sz, 14.8, 0.45, 14.8, rustMat, false); // roof
    // Shop & Garage Interior Furniture!
    addDeskMonitor(sx - 4.2, by + 0.3, sz - 5.2, false); // checkout counter
    addStoreShelf(sx - 3.5, by + 0.3, sz + 0.8, 4.8, true);
    addStoreShelf(sx - 1.2, by + 0.3, sz + 0.8, 4.8, true);
    addRecycler(sx + 4.4, by + 0.3, sz - 5.2);           // green recycler in garage!
    addServerRack(sx + 5.6, by + 0.3, sz + 1.2);         // tool locker
    addCeilingLamp(sx - 3.0, by + 4.3, sz);
    addCeilingLamp(sx + 4.0, by + 4.3, sz - 1.0);

    const sp = makeSignSprite('⛽ ЗАПРАВКА OXUM (БЕЗ БОТОВ • 🟩 ЗЕЛЁНАЯ КАРТА)', 'rgba(20,14,10,0.88)', '#86efac');
    sp.position.set(mx, by + 8.0, mz); worldGroup.add(sp);
    // Upgraded Gas Station Price Pylon, Car Lift & Garage Tires!
    addBox(mx - 17, by + 0.1, mz + 13, 0.55, 8.2, 0.55, drkMat, true);
    addBox(mx - 17, by + 6.4, mz + 13, 3.6, 2.2, 0.45, redMat, false);
    addBox(mx - 17, by + 6.8, mz + 13.26, 2.8, 0.5, 0.06, ledYel, false);
    addBox(mx - 17, by + 6.0, mz + 13.26, 2.8, 0.4, 0.06, ledGrn, false);
    // Two-post hydraulic car lift inside garage!
    addBox(sx + 2.4, by + 0.3, sz + 1.8, 0.32, 3.2, 0.32, redMat, true);
    addBox(sx + 5.2, by + 0.3, sz + 1.8, 0.32, 3.2, 0.32, redMat, true);
    addBox(sx + 3.8, by + 3.3, sz + 1.8, 3.1, 0.25, 0.32, redMat, false);
    spawnLootCrate(sx + 4.6, by + 0.3, sz - 1.8, true, false, 'safe_rt');
    spawnLootCrate(sx - 2.4, by + 0.3, sz - 5.2, false, false, 'safe_rt');
    spawnLootCrate(sx + 4.6, by + 0.3, sz + 4.2, false, false, 'safe_rt');
    spawnLootCrate(mx - 13, by + 0.1, mz - 9, true, false, 'safe_rt');
    spawnKeycardPickup(sx - 4.2, by + 1.15, sz - 5.0, 'card_green');
    spawnBarrel(mx - 16, mz + 10, true); spawnBarrel(mx - 14, mz + 11, false); spawnBarrel(mx + 17, mz + 10, false);
    addContainer(mx - 14, by + 0.1, mz - 11, 0x166534, false);
    addRoadBarrier(mx - 16, by + 0.1, mz + 14, false);
  }

  // ==================== MONUMENT 3: 🛒 СУПЕРМАРКЕТ — GLASS WINDOWS, AISLES, OFFICE & BACKROOM ====================
  {
    const { x: mx, z: mz } = monPos('market'); const by = getTerrainHeight(mx, mz);
    addBox(mx, by - 0.35, mz, 38, 0.45, 32, asphMat, false);
    // Main Supermarket Hall with Checkered Tile Floor + Full Glass Storefront!
    addBox(mx, by + 0.1, mz, 22, 0.2, 18, tileMat, false);
    addBox(mx, by + 0.1, mz - 8.8, 22, 4.8, 0.5, concMat, true);     // back wall
    addBox(mx - 10.8, by + 0.1, mz, 0.5, 4.8, 18, brickMat, true);   // left wall
    addBox(mx + 10.8, by + 0.1, mz, 0.5, 4.8, 18, brickMat, true);   // right wall
    // Front Panoramic Glass Bays flanking wide double entrance!
    addBox(mx - 6.6, by + 0.1, mz + 8.8, 8.6, 1.0, 0.45, brickMat, true);
    addGlassWindow(mx - 6.6, by + 1.1, mz + 8.8, 8.2, 3.0, false);
    addBox(mx + 6.6, by + 0.1, mz + 8.8, 8.6, 1.0, 0.45, brickMat, true);
    addGlassWindow(mx + 6.6, by + 1.1, mz + 8.8, 8.2, 3.0, false);
    addBox(mx, by + 4.9, mz, 22.8, 0.5, 18.8, rustMat, false);
    addBox(mx, by + 5.1, mz + 9.2, 22.8, 1.4, 0.5, redMat, false);   // red fascia sign
    // Glass-Walled Manager Office in Back-Right Corner!
    addBox(mx + 5.0, by + 0.1, mz - 5.2, 0.35, 1.0, 7.0, concMat, true);
    addGlassWindow(mx + 5.0, by + 1.1, mz - 5.2, 6.6, 2.8, true);
    addDeskMonitor(mx + 8.2, by + 0.3, mz - 6.4, false);
    addServerRack(mx + 9.4, by + 0.3, mz - 3.6);
    // Backroom Recycler & 4 Stocked Store Aisles + Cashier Counters!
    addRecycler(mx - 8.4, by + 0.3, mz - 7.0);
    addStoreShelf(mx - 7.0, by + 0.3, mz - 0.5, 6.2, true);
    addStoreShelf(mx - 2.4, by + 0.3, mz - 0.5, 6.2, true);
    addStoreShelf(mx + 2.2, by + 0.3, mz - 0.5, 6.2, true);
    addDeskMonitor(mx - 4.8, by + 0.3, mz + 5.8, false);
    addDeskMonitor(mx + 4.8, by + 0.3, mz + 5.8, false);
    addCeilingLamp(mx - 5.2, by + 4.7, mz - 1.0);
    addCeilingLamp(mx + 5.2, by + 4.7, mz - 1.0);
    addCeilingLamp(mx, by + 4.7, mz + 5.0);

    const sp = makeSignSprite('🛒 СУПЕРМАРКЕТ (БЕЗ БОТОВ • 🟩 ЗЕЛЁНАЯ КАРТА)', 'rgba(20,14,10,0.88)', '#fde047');
    sp.position.set(mx, by + 8.8, mz); worldGroup.add(sp);
    // Upgraded Supermarket Rooftop HVAC Units, Back Loading Dock & Parking Lamps!
    addBox(mx - 5, by + 5.4, mz - 3, 2.6, 1.3, 2.2, metMat, false);
    addBox(mx + 4, by + 5.4, mz + 1, 2.8, 1.2, 2.4, rustMat, false);
    addBox(mx - 4, by + 0.1, mz - 11.4, 10, 0.9, 4.4, concMat, true);
    [[-16, 13], [16, 13]].forEach(([lx, lz]) => {
      addBox(mx + lx, by + 0.1, mz + lz, 0.3, 6.2, 0.3, drkMat, true);
      addCeilingLamp(mx + lx, by + 6.3, mz + lz, 0xfef3c7);
    });
    spawnLootCrate(mx + 8.0, by + 0.3, mz - 4.0, true, false, 'safe_rt');
    spawnLootCrate(mx - 4.8, by + 0.3, mz - 6.8, true, false, 'safe_rt');
    spawnLootCrate(mx, by + 0.3, mz - 0.5, false, false, 'safe_rt');
    spawnLootCrate(mx + 8.2, by + 0.3, mz + 5.5, false, false, 'safe_rt');
    spawnKeycardPickup(mx + 8.2, by + 1.15, mz - 6.1, 'card_green');
    spawnBarrel(mx - 15, mz + 12, false); spawnBarrel(mx + 15, mz + 12, true);
    addContainer(mx - 15, by + 0.1, mz - 10, 0x1d4ed8, true);
    addRoadBarrier(mx + 14, by + 0.1, mz + 13, false);
  }

  // ==================== MONUMENT 4: 📡 СПУТНИКИ — 2 DISHES + 2 GLASS RESEARCH TRAILERS ====================
  {
    const { x: mx, z: mz } = monPos('satellite'); const by = getTerrainHeight(mx, mz);
    addBox(mx, by - 0.35, mz, 46, 0.45, 42, concMat, false);
    [[-12, -8, 0.45], [12, 8, -0.5]].forEach(([ox, oz, tilt]) => {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.6, 6.2, 12), concMat);
      base.position.set(mx + ox, by + 3.1, mz + oz); base.castShadow = true; base.receiveShadow = true;
      const dish = new THREE.Mesh(
        new THREE.SphereGeometry(8.2, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.38),
        new THREE.MeshStandardMaterial({ map: getTex('metal'), color: 0xe2e8f0, roughness: 0.35, metalness: 0.58, side: THREE.DoubleSide })
      );
      dish.position.set(mx + ox, by + 8.6, mz + oz);
      dish.rotation.x = Math.PI + 0.65; dish.rotation.z = tilt; dish.castShadow = true;
      const feed = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.34, 5.2, 8), rustMat);
      feed.position.set(mx + ox, by + 10.2, mz + oz); feed.rotation.z = tilt;
      worldGroup.add(base, dish, feed);
      worldColliders.push({ minX: mx + ox - 3.2, maxX: mx + ox + 3.2, minY: by, maxY: by + 6.5, minZ: mz + oz - 3.2, maxZ: mz + oz + 3.2 });
    });

    // 2 Walkable Glass-Windowed Research Trailers with Server Racks & Radar Consoles!
    [[0, -13], [-12, 12]].forEach(([tx, tz], idx) => {
      const rx = mx + tx, rz = mz + tz;
      addBox(rx, by + 0.1, rz, 10.5, 0.2, 5.6, tileMat, false);
      addBox(rx, by + 0.1, rz - 2.6, 10.5, 3.4, 0.35, metMat, true);
      addBox(rx - 5.1, by + 0.1, rz, 0.35, 3.4, 5.6, metMat, true);
      addBox(rx + 5.1, by + 0.1, rz, 0.35, 3.4, 5.6, metMat, true);
      // Front glass observation bays flanking doorway
      addBox(rx - 3.1, by + 0.1, rz + 2.6, 4.0, 1.0, 0.35, metMat, true);
      addGlassWindow(rx - 3.1, by + 1.1, rz + 2.6, 3.8, 1.9, false);
      addBox(rx + 3.1, by + 0.1, rz + 2.6, 4.0, 1.0, 0.35, metMat, true);
      addGlassWindow(rx + 3.1, by + 1.1, rz + 2.6, 3.8, 1.9, false);
      addBox(rx, by + 3.5, rz, 11.0, 0.35, 6.0, rustMat, false);
      addServerRack(rx - 3.6, by + 0.3, rz - 1.6);
      addDeskMonitor(rx + 2.2, by + 0.3, rz - 1.5, false);
      if (idx === 0) addRecycler(rx - 0.6, by + 0.3, rz - 1.5);
      addCeilingLamp(rx, by + 3.35, rz, 0xbae6fd);
      spawnLootCrate(rx + 3.6, by + 0.3, rz + 0.4, true);
    });

    const sp = makeSignSprite('📡 СПУТНИКИ (☢️ РАДИАЦИЯ • 🟩 ЗЕЛЁНАЯ КОМНАТА)', 'rgba(20,14,10,0.88)', '#7dd3fc');
    sp.position.set(mx, by + 15.5, mz); worldGroup.add(sp);
    spawnLootCrate(mx + 14, by + 0.1, mz - 10, true);
    spawnLootCrate(mx - 14, by + 0.1, mz + 1, false);
    addKeycardRoom(mx + 12, by, mz - 14, 'card_green', '🟩 ЗЕЛЁНАЯ КОМНАТА (СПУТНИКИ)', (rx, ry, rz, arr) => {
      addDeskMonitor(rx, ry, rz - 2.0, false);
      arr.push(spawnKeycardPickup(rx + 0.5, ry + 0.90, rz - 1.9, 'card_blue'));
      arr.push(spawnLootCrate(rx - 2.0, ry, rz - 1.2, true));
      arr.push(spawnLootCrate(rx + 2.0, ry, rz - 1.2, true));
    });
    spawnBarrel(mx - 4, mz + 16, true); spawnBarrel(mx + 4, mz + 16, false);
    addContainer(mx + 17, by + 0.1, mz - 4, 0x9a3412, true);
    addRoadBarrier(mx - 16, by + 0.1, mz + 14, false);
    // Upgraded Satellite Radio Mast, Diesel Generator & Security Fence Posts!
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 1.4, 24, 4, 4, true), new THREE.MeshBasicMaterial({ color: 0xef4444, wireframe: true }));
    mast.position.set(mx - 19, by + 12, mz - 15); worldGroup.add(mast);
    const mastLed = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    mastLed.position.set(mx - 19, by + 24.3, mz - 15); worldGroup.add(mastLed);
    addBox(mx + 4, by + 0.1, mz + 15, 3.2, 1.9, 1.8, new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.45, metalness: 0.55 }), true);
    scientistSpawnPoints.push({ x: mx + 14, z: mz - 4, homeX: mx, homeZ: mz, mon: 'Спутники' });
    scientistSpawnPoints.push({ x: mx - 14, z: mz + 4, homeX: mx, homeZ: mz, mon: 'Спутники' });
  }

  // ==================== MONUMENT 5: ✈️ АЭРОДРОМ — HANGAR + GLASS CONTROL TOWER ====================
  {
    const { x: mx, z: mz } = monPos('airfield'); const by = getTerrainHeight(mx, mz);
    // Long Runway + Apron
    addBox(mx, by - 0.35, mz, 58, 0.45, 42, asphMat, false);
    for (let dx = -24; dx <= 24; dx += 8) addBox(mx + dx, by + 0.11, mz + 15, 4.5, 0.04, 0.55, whtMat, false);

    // Giant Curved Steel Hangar with Interior Props & Floodlights!
    const hx = mx - 10, hz = mz - 2;
    const hangar = new THREE.Mesh(
      new THREE.CylinderGeometry(9.6, 9.6, 24, 24, 1, true, 0, Math.PI),
      new THREE.MeshStandardMaterial({ map: getTex('metal'), normalMap: getNorm('metal'), roughness: 0.40, metalness: 0.70, side: THREE.DoubleSide })
    );
    hangar.rotation.z = Math.PI / 2; hangar.position.set(hx, by + 0.1, hz);
    hangar.castShadow = true; hangar.receiveShadow = true;
    worldGroup.add(hangar);
    addBox(hx, by + 0.1, hz - 9.4, 24, 4.5, 0.6, metMat, true);
    addBox(hx, by + 0.1, hz + 9.4, 24, 4.5, 0.6, metMat, true);
    // Hangar interior: cargo stacks, recycler, workbench, hanging floodlights
    addRecycler(hx - 8, by + 0.1, hz - 7.6);
    addDeskMonitor(hx + 6, by + 0.1, hz - 7.8, false);
    addBox(hx - 4, by + 0.1, hz + 6.8, 2.4, 1.8, 2.0, woodMat, true);
    addBox(hx + 4, by + 0.1, hz + 6.8, 2.0, 2.2, 1.8, rustMat, true);
    addCeilingLamp(hx - 5, by + 8.2, hz);
    addCeilingLamp(hx + 5, by + 8.2, hz);

    // Walkable Glass-Walled Control Tower Lobby + Panoramic Observation Deck!
    const tx = mx + 17, tz = mz - 6;
    addBox(tx, by + 0.1, tz, 9.0, 0.2, 9.0, tileMat, false);
    addBox(tx, by + 0.1, tz - 4.3, 9.0, 4.4, 0.45, concMat, true);
    addBox(tx + 4.3, by + 0.1, tz, 0.45, 4.4, 9.0, concMat, true);
    // Ground floor glass windows facing runway!
    addBox(tx - 4.3, by + 0.1, tz - 2.4, 0.45, 1.0, 4.0, concMat, true);
    addGlassWindow(tx - 4.3, by + 1.1, tz - 2.4, 3.8, 2.8, true);
    addBox(tx, by + 0.1, tz + 4.3, 9.0, 1.0, 0.45, concMat, true);
    addGlassWindow(tx, by + 1.1, tz + 4.3, 8.2, 2.8, false);
    addServerRack(tx + 3.1, by + 0.3, tz - 3.0);
    addDeskMonitor(tx - 1.0, by + 0.3, tz - 3.0, false);
    addCeilingLamp(tx, by + 4.2, tz, 0xbae6fd);
    // Upper Control Tower Shaft + 360° Panoramic Glass Deck!
    addBox(tx, by + 4.5, tz, 7.2, 7.2, 7.2, concMat, true);
    addBox(tx, by + 11.7, tz, 9.4, 0.4, 9.4, drkMat, false);
    addGlassWindow(tx, by + 12.1, tz + 4.5, 9.0, 2.8, false);
    addGlassWindow(tx, by + 12.1, tz - 4.5, 9.0, 2.8, false);
    addGlassWindow(tx - 4.5, by + 12.1, tz, 9.0, 2.8, true);
    addGlassWindow(tx + 4.5, by + 12.1, tz, 9.0, 2.8, true);
    addBox(tx, by + 14.9, tz, 10.0, 0.45, 10.0, drkMat, false);

    const sp = makeSignSprite('✈️ АЭРОДРОМ (🟩 ЗЕЛЁНАЯ И 🟦 СИНЯЯ КОМНАТЫ)', 'rgba(20,14,10,0.88)', '#4ade80');
    sp.position.set(mx, by + 18.5, mz); worldGroup.add(sp);
    spawnLootCrate(hx - 8, by + 0.1, hz + 5.0, true);
    spawnLootCrate(hx + 7, by + 0.1, hz - 5.5, true);
    spawnLootCrate(tx + 1.5, by + 0.3, tz + 1.5, true);
    spawnLootCrate(mx + 6,  by + 0.1, mz - 14, false);
    addKeycardRoom(mx - 12, by, mz - 18, 'card_green', '🟩 ЗЕЛЁНАЯ КОМНАТА (АЭРОДРОМ)', (rx, ry, rz, arr) => {
      addDeskMonitor(rx, ry, rz - 2.0, false);
      arr.push(spawnKeycardPickup(rx + 0.4, ry + 0.90, rz - 1.9, 'card_blue'));
      arr.push(spawnLootCrate(rx - 2.0, ry, rz - 1.0, true));
      arr.push(spawnLootCrate(rx + 2.0, ry, rz - 1.0, true));
    });
    addKeycardRoom(mx + 18, by, mz + 10, 'card_blue', '🟦 СИНЯЯ КОМНАТА (АЭРОДРОМ)', (rx, ry, rz, arr) => {
      addDeskMonitor(rx, ry, rz - 2.0, false);
      arr.push(spawnKeycardPickup(rx + 0.4, ry + 0.90, rz - 1.9, 'card_red'));
      arr.push(spawnLootCrate(rx - 2.0, ry, rz - 1.0, true, true));
      arr.push(spawnLootCrate(rx + 2.0, ry, rz - 1.0, true, true));
    });
    spawnBarrel(mx - 22, mz + 14, true); spawnBarrel(mx - 20, mz + 15, false); spawnBarrel(mx + 22, mz + 12, true);
    addContainer(mx - 22, by + 0.1, mz - 12, 0x166534, false);
    addContainer(mx - 22, by + 2.9, mz - 12, 0x991b1b, false);
    addContainer(mx + 4, by + 0.1, mz + 11, 0x1e40af, false);
    addRoadBarrier(mx + 14, by + 0.1, mz + 15, false);
    addRoadBarrier(mx - 14, by + 0.1, mz + 15, false);
    // Upgraded Airfield: SECOND Hangar + Crashed Cargo Plane Fuselage on Runway + Tower Radar Dish!
    const h2x = mx - 10, h2z = mz - 24;
    const hangar2 = new THREE.Mesh(
      new THREE.CylinderGeometry(8.2, 8.2, 18, 22, 1, true, 0, Math.PI),
      new THREE.MeshStandardMaterial({ map: getTex('rust_metal'), normalMap: getNorm('rust_metal'), roughness: 0.52, metalness: 0.65, side: THREE.DoubleSide })
    );
    hangar2.rotation.z = Math.PI / 2; hangar2.position.set(h2x, by + 0.1, h2z);
    hangar2.castShadow = true; hangar2.receiveShadow = true; worldGroup.add(hangar2);
    addBox(h2x, by + 0.1, h2z - 8.0, 18, 4.0, 0.55, rustMat, true);
    addBox(h2x, by + 0.1, h2z + 8.0, 18, 4.0, 0.55, rustMat, true);
    spawnLootCrate(h2x - 4, by + 0.1, h2z, true, false, 'radtown');
    // Crashed weathered transport plane on runway!
    const planeGrp = new THREE.Group();
    const fuse = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.3, 14, 14), metMat);
    fuse.rotation.z = Math.PI / 2; fuse.position.y = 1.6; fuse.castShadow = true; fuse.receiveShadow = true;
    const wing = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.28, 13.5), rustMat);
    wing.position.set(0.8, 1.8, 0); wing.rotation.x = 0.08; wing.castShadow = true;
    const tail = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.6, 0.32), redMat);
    tail.position.set(-6.0, 3.4, 0); tail.castShadow = true;
    planeGrp.add(fuse, wing, tail);
    planeGrp.position.set(mx + 2, by + 0.1, mz + 16); planeGrp.rotation.y = 0.22; planeGrp.rotation.z = -0.07;
    worldGroup.add(planeGrp);
    worldColliders.push({ minX: mx - 5, maxX: mx + 9, minY: by, maxY: by + 3.5, minZ: mz + 14.2, maxZ: mz + 17.8 });
    // Rotating radar dish atop Airfield Control Tower!
    const towerRadar = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.1, 0.28), whtMat);
    towerRadar.position.set(tx, by + 16.4, tz); towerRadar.castShadow = true;
    addBox(tx, by + 15.3, tz, 0.5, 1.1, 0.5, drkMat, false);
    worldGroup.add(towerRadar);
    scientistSpawnPoints.push({ x: mx - 6, z: mz + 13, homeX: mx, homeZ: mz, mon: 'Аэродром' });
    scientistSpawnPoints.push({ x: mx + 11, z: mz + 8, homeX: mx, homeZ: mz, mon: 'Аэродром' });
    scientistSpawnPoints.push({ x: mx - 18, z: mz - 6, homeX: mx, homeZ: mz, mon: 'Аэродром' });
  }

  // ==================== MONUMENT 6: ⚓ МАЯК — TOWER + GLASS KEEPER'S COTTAGE + WOODEN SEA PIER ====================
  let lighthouseBeam = null;
  {
    const { x: mx, z: mz } = monPos('lighthouse'); const by = getTerrainHeight(mx, mz);
    const twr = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 3.8, 24, 18), whtMat);
    twr.position.set(mx, by + 12, mz); twr.castShadow = true; twr.receiveShadow = true;
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(2.75, 3.2, 5.5, 18), redMat);
    stripe.position.set(mx, by + 13, mz);
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 2.8, 14), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    lantern.position.set(mx, by + 25.2, mz);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(2.8, 2.4, 14), redMat);
    cap.position.set(mx, by + 27.8, mz);
    lighthouseBeam = new THREE.Group();
    lighthouseBeam.position.set(mx, by + 25.2, mz);
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(7.5, 65, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    cone.rotation.z = Math.PI / 2; cone.position.x = 32;
    lighthouseBeam.add(cone);
    worldGroup.add(twr, stripe, lantern, cap, lighthouseBeam);
    worldColliders.push({ minX: mx - 3.6, maxX: mx + 3.6, minY: by, maxY: by + 24, minZ: mz - 3.6, maxZ: mz + 3.6 });

    // Walkable Glass-Windowed Lighthouse Keeper's Cottage!
    const cx = mx + 9.5, cz = mz + 2;
    addBox(cx, by + 0.1, cz, 8.8, 0.2, 7.2, woodMat, false);
    addBox(cx, by + 0.1, cz - 3.4, 8.8, 3.6, 0.38, brickMat, true);
    addBox(cx + 4.2, by + 0.1, cz, 0.38, 3.6, 7.2, brickMat, true);
    addBox(cx - 4.2, by + 0.1, cz, 0.38, 1.0, 7.2, brickMat, true);
    addGlassWindow(cx - 4.2, by + 1.1, cz, 6.2, 2.1, true); // sea-view glass window!
    addBox(cx + 2.4, by + 0.1, cz + 3.4, 4.0, 1.0, 0.38, brickMat, true);
    addGlassWindow(cx + 2.4, by + 1.1, cz + 3.4, 3.6, 2.1, false);
    addBox(cx, by + 3.7, cz, 9.4, 0.4, 7.8, rustMat, false);
    addDeskMonitor(cx + 2.2, by + 0.3, cz - 2.2, false);
    addRecycler(cx - 2.4, by + 0.3, cz - 2.3);
    addCeilingLamp(cx, by + 3.5, cz, 0xfde68a);
    // Upgraded Wooden Coastal Pier extending west + lamp posts!
    addBox(mx - 12, by - 0.1, mz + 1, 14, 0.35, 3.8, woodMat, false);
    [-6, -11, -16].forEach((px) => {
      addBox(mx + px, by - 4.5, mz - 0.6, 0.32, 5.2, 0.32, woodMat, false);
      addBox(mx + px, by - 4.5, mz + 2.6, 0.32, 5.2, 0.32, woodMat, false);
    });

    const sp = makeSignSprite('⚓ МАЯК (БЕЗ БОТОВ • 🟩 ЗЕЛЁНАЯ КАРТА)', 'rgba(20,14,10,0.88)', '#fef08a');
    sp.position.set(mx, by + 31.0, mz); worldGroup.add(sp);
    spawnLootCrate(cx - 2.0, by + 0.3, cz + 0.8, true, false, 'safe_rt');
    spawnLootCrate(cx + 2.6, by + 0.3, cz + 1.4, false, false, 'safe_rt');
    spawnLootCrate(mx + 4.8, by + 0.1, mz - 4.5, false, false, 'safe_rt');
    spawnKeycardPickup(cx + 2.2, by + 1.15, cz - 2.0, 'card_green');
    spawnBarrel(mx + 6, mz + 9, false);
    spawnBarrel(mx - 15, mz + 1, true, by + 0.25);
  }

  // ==================== MONUMENT 7 (NEW!): ⚡ ЭЛЕКТРОСТАНЦИЯ (POWER PLANT) — 2 COOLING TOWERS + TURBINE HALL + BLUE ROOM ====================
  {
    const { x: mx, z: mz } = monPos('powerplant'); const by = getTerrainHeight(mx, mz);
    // Large Concrete Industrial Yard
    addBox(mx, by - 0.45, mz, 72, 0.55, 62, concMat, false);
    addBox(mx, by + 0.12, mz + 20, 62, 0.08, 12, asphMat, false);

    // 2 Iconic Giant Hyperbolic Concrete Cooling Towers (32m tall — visible across the island!)
    const towerPts = [
      new THREE.Vector2(9.2, 0), new THREE.Vector2(8.0, 5.5), new THREE.Vector2(6.6, 13.5),
      new THREE.Vector2(5.7, 21.5), new THREE.Vector2(6.1, 27.5), new THREE.Vector2(6.9, 32.0)
    ];
    const coolingGeo = new THREE.LatheGeometry(towerPts, 24);
    const coolMat = new THREE.MeshStandardMaterial({ map: getTex('concrete'), normalMap: getNorm('concrete'), normalScale: new THREE.Vector2(1.4, 1.4), color: 0xc2c8ce, roughness: 0.86, side: THREE.DoubleSide });
    const steamMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.96, transparent: true, opacity: 0.52 });
    [[-18, -14], [12, -14]].forEach(([tx, tz]) => {
      const tower = new THREE.Mesh(coolingGeo, coolMat);
      tower.position.set(mx + tx, by + 0.1, mz + tz);
      tower.castShadow = true; tower.receiveShadow = true;
      worldGroup.add(tower);
      // Red/White aviation warning stripe near top!
      const band = new THREE.Mesh(new THREE.CylinderGeometry(6.55, 6.2, 2.2, 24, 1, true), redMat);
      band.position.set(mx + tx, by + 29.0, mz + tz); worldGroup.add(band);
      // Rising steam puffs above cooling tower
      for (let s = 0; s < 3; s++) {
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(4.4 + s * 1.3, 1), steamMat);
        puff.position.set(mx + tx + s * 1.4, by + 34.5 + s * 4.2, mz + tz - s * 1.0);
        puff.scale.set(1.2, 0.72, 1.15); worldGroup.add(puff);
      }
      worldColliders.push({ minX: mx + tx - 8.2, maxX: mx + tx + 8.2, minY: by, maxY: by + 32, minZ: mz + tz - 8.2, maxZ: mz + tz + 8.2 });
    });

    // Main Walkable Glass-Windowed Turbine Hall (26x15m) with Giant Steam Turbines & Recycler!
    const hx = mx - 8, hz = mz + 10;
    addBox(hx, by + 0.1, hz, 26, 0.25, 15, tileMat, false);
    addBox(hx, by + 0.1, hz - 7.3, 26, 7.6, 0.5, concMat, true);     // back wall
    addBox(hx - 12.8, by + 0.1, hz, 0.5, 7.6, 15, brickMat, true);   // left wall
    addBox(hx + 12.8, by + 0.1, hz, 0.5, 7.6, 15, brickMat, true);   // right wall
    // Front wall with wide double industrial doorway + huge panoramic glass bays!
    addBox(hx - 8.2, by + 0.1, hz + 7.3, 9.2, 1.4, 0.5, brickMat, true);
    addGlassWindow(hx - 8.2, by + 1.5, hz + 7.3, 8.6, 4.6, false);
    addBox(hx + 8.2, by + 0.1, hz + 7.3, 9.2, 1.4, 0.5, brickMat, true);
    addGlassWindow(hx + 8.2, by + 1.5, hz + 7.3, 8.6, 4.6, false);
    addBox(hx, by + 5.8, hz + 7.3, 7.6, 1.9, 0.5, rustMat, false);
    addBox(hx, by + 7.7, hz, 26.8, 0.55, 15.8, rustMat, false);      // roof
    // 2 Giant 3D Industrial Steam Turbines + Yellow Overhead Gantry Crane!
    [-5.5, 5.5].forEach((ox) => {
      const turb = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 5.6, 16), grnMat);
      turb.rotation.z = Math.PI / 2; turb.position.set(hx + ox, by + 2.1, hz - 1.4); turb.castShadow = true; turb.receiveShadow = true;
      const gen = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.4, 2.8), metMat);
      gen.position.set(hx + ox + 3.2, by + 1.4, hz - 1.4); gen.castShadow = true;
      worldGroup.add(turb, gen);
      worldColliders.push({ minX: hx + ox - 3.0, maxX: hx + ox + 4.3, minY: by, maxY: by + 3.4, minZ: hz - 3.0, maxZ: hz + 0.2 });
    });
    const craneMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.45, metalness: 0.45 });
    addBox(hx, by + 6.4, hz - 1.2, 24.4, 0.55, 0.85, craneMat, false);
    addDeskMonitor(hx - 9.2, by + 0.35, hz - 5.6, false);
    addServerRack(hx + 10.6, by + 0.35, hz - 5.6);
    addRecycler(hx - 10.2, by + 0.35, hz + 4.2);
    addCeilingLamp(hx - 6.5, by + 7.4, hz, 0xfef3c7);
    addCeilingLamp(hx + 6.5, by + 7.4, hz, 0xbae6fd);

    // High-Voltage Transformer Substation & Steel Power Pylon!
    const tx = mx + 22, tz = mz + 6;
    [[-3, -2], [3, -2], [0, 3]].forEach(([ox, oz]) => {
      addBox(tx + ox, by + 0.1, tz + oz, 2.8, 2.6, 2.2, metMat, true);
      [-0.7, 0.7].forEach((ix) => {
        const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 1.4, 8), whtMat);
        ins.position.set(tx + ox + ix, by + 3.4, tz + oz); worldGroup.add(ins);
      });
    });
    const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 2.6, 22, 4, 5, true), new THREE.MeshBasicMaterial({ color: 0x64748b, wireframe: true }));
    pylon.position.set(tx + 6, by + 11, tz - 12); worldGroup.add(pylon);
    addBox(tx + 6, by + 16.5, tz - 12, 9.5, 0.45, 0.45, metMat, false);
    addBox(tx + 6, by + 20.0, tz - 12, 6.8, 0.45, 0.45, metMat, false);

    // 🟦 BLUE KEYCARD ROOM AT POWER PLANT -> CONTAINS RED KEYCARD & ELITE CRATES!
    addKeycardRoom(mx + 22, by, mz + 18, 'card_blue', '🟦 СИНЯЯ КОМНАТА (ЭЛЕКТРОСТАНЦИЯ)', (rx, ry, rz, arr) => {
      addDeskMonitor(rx, ry, rz - 2.0, false);
      arr.push(spawnKeycardPickup(rx + 0.4, ry + 0.90, rz - 1.9, 'card_red'));
      arr.push(spawnLootCrate(rx - 2.0, ry, rz - 1.0, true, true, 'radtown'));
      arr.push(spawnLootCrate(rx + 2.0, ry, rz - 1.0, true, true, 'radtown'));
    });

    const sp = makeSignSprite('⚡ ЭЛЕКТРОСТАНЦИЯ (☢️ РАДИАЦИЯ • 🟦 СИНЯЯ КОМНАТА)', 'rgba(12,18,28,0.92)', '#38bdf8');
    sp.position.set(mx, by + 36.5, mz - 12); worldGroup.add(sp);
    spawnLootCrate(hx - 4.0, by + 0.35, hz + 3.8, true, false, 'radtown');
    spawnLootCrate(hx + 8.5, by + 0.35, hz + 3.2, true, false, 'radtown');
    spawnLootCrate(tx - 4.0, by + 0.1, tz - 6.0, false, false, 'radtown');
    spawnLootCrate(mx - 24, by + 0.1, mz + 16, true, false, 'radtown');
    spawnBarrel(mx - 28, mz + 20, true); spawnBarrel(mx - 26, mz + 21, false);
    spawnBarrel(mx + 12, mz + 24, true); spawnBarrel(mx + 14, mz + 23, false);
    addContainer(mx - 26, by + 0.1, mz + 8, 0x991b1b, true);
    addContainer(mx + 12, by + 0.1, mz + 14, 0x166534, false);
    addRoadBarrier(mx - 6, by + 0.1, mz + 25, false);
    addRoadBarrier(mx + 6, by + 0.1, mz + 25, false);
    scientistSpawnPoints.push({ x: mx - 14, z: mz + 21, homeX: mx, homeZ: mz + 6, mon: 'Электростанция' });
    scientistSpawnPoints.push({ x: mx + 12, z: mz + 20, homeX: mx, homeZ: mz + 6, mon: 'Электростанция' });
    scientistSpawnPoints.push({ x: mx - 2,  z: mz - 2,  homeX: mx, homeZ: mz - 4, mon: 'Электростанция' });
  }

  // ==================== SAFE ZONE: 🛡️ ПОЛНОЦЕННЫЙ АВАНПОСТ (OUTPOST — 5 ПОЛНОЦЕННЫХ ЗДАНИЙ С ИНТЕРЬЕРАМИ!) ====================
  const outpostVendors = [];
  {
    const ox = OUTPOST_ZONE.x, oz = OUTPOST_ZONE.z, by = getTerrainHeight(ox, oz);
    // Expansive Fortified Compound Concrete Plaza + Paved Cross-Streets!
    addBox(ox, by - 0.35, oz, 82, 0.45, 78, concMat, false);
    addBox(ox, by + 0.11, oz, 12, 0.08, 76, asphMat, false);
    addBox(ox, by + 0.11, oz, 76, 0.08, 12, asphMat, false);
    addBox(ox, by + 0.12, oz, 22, 0.08, 22, tileMat, false); // Central Town Square!

    // Perimeter Fortified Concrete & Steel Compound Walls (wide North & South Checkpoint Gates!)
    [[-24, -38, 32, 4.2, 0.8], [24, -38, 32, 4.2, 0.8], [-24, 38, 32, 4.2, 0.8], [24, 38, 32, 4.2, 0.8],
     [-40, 0, 0.8, 4.2, 76], [40, 0, 0.8, 4.2, 76]].forEach(([dx, dz, w, h, d]) => {
      addBox(ox + dx, by + 0.1, oz + dz, w, h, d, concMat, true);
      addBox(ox + dx, by + h + 0.1, oz + dz, w, 0.65, d, rustMat, false);
    });

    // North & South Checkpoint Archways + Glass Guard Booths + Road Barriers!
    [-38, 38].forEach((dz) => {
      addBox(ox - 7.8, by + 0.1, oz + dz, 0.9, 6.2, 0.9, grnMat, true);
      addBox(ox + 7.8, by + 0.1, oz + dz, 0.9, 6.2, 0.9, grnMat, true);
      addBox(ox, by + 5.8, oz + dz, 16.8, 1.1, 1.1, grnMat, false);
      addBox(ox, by + 5.7, oz + dz + (dz < 0 ? -0.58 : 0.58), 12.5, 0.28, 0.08, ledGrn, false);
      // Checkpoint Guard Booth beside the gate!
      const gx = ox + 10.6, gz = oz + dz + (dz < 0 ? 2.4 : -2.4);
      addBox(gx, by + 0.1, gz, 3.8, 1.1, 3.6, concMat, true);
      addGlassWindow(gx - 1.85, by + 1.2, gz, 3.2, 1.8, true);
      addGlassWindow(gx, by + 1.2, gz + (dz < 0 ? -1.75 : 1.75), 3.4, 1.8, false);
      addBox(gx, by + 3.1, gz, 4.2, 0.35, 4.0, rustMat, false);
      addRoadBarrier(ox - 10.8, by + 0.1, oz + dz + (dz < 0 ? 3.5 : -3.5), false);
    });

    // 4 Corner Guard Watchtowers with Panoramic Glass Cabins & Rooftop Security Turrets!
    [[-36, -34], [36, -34], [-36, 34], [36, 34]].forEach(([dx, dz]) => {
      addBox(ox + dx, by + 0.1, oz + dz, 4.8, 8.2, 4.8, metMat, true);
      addBox(ox + dx, by + 8.3, oz + dz, 5.6, 0.45, 5.6, drkMat, false);
      addGlassWindow(ox + dx, by + 8.75, oz + dz + 2.6, 5.0, 2.2, false);
      addGlassWindow(ox + dx, by + 8.75, oz + dz - 2.6, 5.0, 2.2, false);
      addGlassWindow(ox + dx + 2.6, by + 8.75, oz + dz, 5.0, 2.2, true);
      addGlassWindow(ox + dx - 2.6, by + 8.75, oz + dz, 5.0, 2.2, true);
      addBox(ox + dx, by + 10.95, oz + dz, 6.0, 0.4, 6.0, rustMat, false);
      // Safe Zone Security Sentry on Watchtower Roof
      addBox(ox + dx, by + 11.35, oz + dz, 0.9, 1.1, 0.9, drkMat, false);
      addBox(ox + dx, by + 12.1, oz + dz, 0.5, 0.4, 1.5, redMat, false);
    });

    // Warm Outpost Street Lamps along the Plaza & Roads!
    [[-13, -13], [13, -13], [-13, 13], [13, 13], [-24, 0], [24, 0], [0, -24], [0, 24]].forEach(([dx, dz]) => {
      addBox(ox + dx, by + 0.1, oz + dz, 0.28, 5.6, 0.28, drkMat, true);
      addCeilingLamp(ox + dx, by + 5.7, oz + dz, 0xfef3c7);
    });

    const spawnVendor = (vx, vz, shopKey, label, bodyCol, screenMat) => {
      const m = new THREE.MeshStandardMaterial({ color: bodyCol, roughness: 0.36, metalness: 0.64 });
      addBox(vx, by + 0.25, vz, 1.85, 2.55, 1.15, m, true);
      addBox(vx, by + 1.45, vz + 0.60, 1.38, 1.0, 0.08, screenMat, false);
      addBox(vx, by + 0.60, vz + 0.60, 1.38, 0.45, 0.08, drkMat, false);
      const sp = makeSignSprite(label, 'rgba(8,28,16,0.94)', '#86efac');
      sp.scale.set(4.2, 0.72, 1);
      sp.position.set(vx, by + 3.55, vz);
      worldGroup.add(sp);
      outpostVendors.push({ kind: 'shop', shopKey, label, x: vx, y: by + 0.25, z: vz });
    };

    // ===== BUILDING 1 (NW): 🔫 ОРУЖЕЙНЫЙ АРСЕНАЛ (FULL WALKABLE BRICK & GLASS GUN STORE!) =====
    {
      const bx = ox - 22, bz = oz - 21;
      addBox(bx, by + 0.1, bz, 15, 0.22, 12, tileMat, false);
      addBox(bx, by + 0.1, bz - 5.8, 15, 4.8, 0.48, brickMat, true);     // back wall
      addBox(bx - 7.3, by + 0.1, bz, 0.48, 4.8, 12, brickMat, true);     // left wall
      addBox(bx + 7.3, by + 0.1, bz, 0.48, 4.8, 12, brickMat, true);     // right wall
      // Front panoramic glass storefront facing courtyard with wide open entrance!
      addBox(bx - 4.7, by + 0.1, bz + 5.8, 5.6, 1.1, 0.48, brickMat, true);
      addGlassWindow(bx - 4.7, by + 1.2, bz + 5.8, 5.2, 2.9, false);
      addBox(bx + 4.7, by + 0.1, bz + 5.8, 5.6, 1.1, 0.48, brickMat, true);
      addGlassWindow(bx + 4.7, by + 1.2, bz + 5.8, 5.2, 2.9, false);
      addBox(bx, by + 4.1, bz + 5.8, 15.2, 0.85, 0.55, redMat, false);   // red fascia sign
      addBox(bx, by + 4.9, bz, 15.8, 0.48, 12.8, rustMat, false);        // roof
      // Interior Armory props: display counters, ammo shelves, server & Weapons Terminal!
      addStoreShelf(bx - 5.4, by + 0.32, bz - 0.8, 5.4, true);
      addStoreShelf(bx + 5.4, by + 0.32, bz - 0.8, 5.4, true);
      addDeskMonitor(bx - 3.6, by + 0.32, bz - 4.2, false);
      addServerRack(bx + 4.6, by + 0.32, bz - 4.4);
      addCeilingLamp(bx - 3.2, by + 4.7, bz, 0xfef3c7);
      addCeilingLamp(bx + 3.2, by + 4.7, bz, 0xfef3c7);
      spawnVendor(bx, bz - 4.2, 'weapons', '🔫 ОРУЖЕЙНЫЙ АРСЕНАЛ [E]', 0xb91c1c, ledYel);
      const bSign = makeSignSprite('🔫 ОРУЖЕЙНЫЙ АРСЕНАЛ', 'rgba(42,10,10,0.92)', '#fca5a5');
      bSign.scale.set(5.6, 0.9, 1); bSign.position.set(bx, by + 6.3, bz + 5.8); worldGroup.add(bSign);
    }

    // ===== BUILDING 2 (NE): 🛡️ АТЕЛЬЕ БРОНИ И СНАРЯЖЕНИЯ (CONCRETE & GLASS ARMOR OUTFITTER!) =====
    {
      const bx = ox + 22, bz = oz - 21;
      addBox(bx, by + 0.1, bz, 15, 0.22, 12, tileMat, false);
      addBox(bx, by + 0.1, bz - 5.8, 15, 4.8, 0.48, concMat, true);
      addBox(bx - 7.3, by + 0.1, bz, 0.48, 4.8, 12, concMat, true);
      addBox(bx + 7.3, by + 0.1, bz, 0.48, 4.8, 12, concMat, true);
      addBox(bx - 4.7, by + 0.1, bz + 5.8, 5.6, 1.1, 0.48, concMat, true);
      addGlassWindow(bx - 4.7, by + 1.2, bz + 5.8, 5.2, 2.9, false);
      addBox(bx + 4.7, by + 0.1, bz + 5.8, 5.6, 1.1, 0.48, concMat, true);
      addGlassWindow(bx + 4.7, by + 1.2, bz + 5.8, 5.2, 2.9, false);
      const bluFascia = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.42, metalness: 0.35 });
      addBox(bx, by + 4.1, bz + 5.8, 15.2, 0.85, 0.55, bluFascia, false);
      addBox(bx, by + 4.9, bz, 15.8, 0.48, 12.8, metMat, false);
      addStoreShelf(bx - 5.2, by + 0.32, bz - 0.6, 5.2, true);
      addStoreShelf(bx + 5.2, by + 0.32, bz - 0.6, 5.2, true);
      addDeskMonitor(bx + 3.4, by + 0.32, bz - 4.2, false);
      addServerRack(bx - 4.8, by + 0.32, bz - 4.4);
      addCeilingLamp(bx - 3.2, by + 4.7, bz, 0xbae6fd);
      addCeilingLamp(bx + 3.2, by + 4.7, bz, 0xbae6fd);
      spawnVendor(bx, bz - 4.2, 'armor', '🛡️ МАГАЗИН БРОНИ [E]', 0x1d4ed8, ledCyan);
      const bSign = makeSignSprite('🛡️ АТЕЛЬЕ БРОНИ И КОСТЮМОВ', 'rgba(10,24,48,0.92)', '#7dd3fc');
      bSign.scale.set(6.0, 0.9, 1); bSign.position.set(bx, by + 6.3, bz + 5.8); worldGroup.add(bSign);
    }

    // ===== BUILDING 3 (SE): 🏪 ТОРГОВЫЙ ДОМ И СКЛАД РЕСУРСОВ (GENERAL STORE & EXCHANGE HALL!) =====
    {
      const bx = ox + 22, bz = oz + 18;
      addBox(bx, by + 0.1, bz, 16, 0.22, 13, tileMat, false);
      addBox(bx, by + 0.1, bz + 6.3, 16, 4.8, 0.48, brickMat, true);     // south back wall
      addBox(bx - 7.8, by + 0.1, bz, 0.48, 4.8, 13, brickMat, true);
      addBox(bx + 7.8, by + 0.1, bz, 0.48, 4.8, 13, brickMat, true);
      // North front facing town square with glass windows & wide entry!
      addBox(bx - 5.0, by + 0.1, bz - 6.3, 6.0, 1.1, 0.48, brickMat, true);
      addGlassWindow(bx - 5.0, by + 1.2, bz - 6.3, 5.6, 2.9, false);
      addBox(bx + 5.0, by + 0.1, bz - 6.3, 6.0, 1.1, 0.48, brickMat, true);
      addGlassWindow(bx + 5.0, by + 1.2, bz - 6.3, 5.6, 2.9, false);
      addBox(bx, by + 4.1, bz - 6.3, 16.2, 0.85, 0.55, grnMat, false);
      addBox(bx, by + 4.9, bz, 16.8, 0.48, 13.8, rustMat, false);
      addStoreShelf(bx - 5.2, by + 0.32, bz + 0.4, 5.8, true);
      addStoreShelf(bx + 5.2, by + 0.32, bz + 0.4, 5.8, true);
      addDeskMonitor(bx - 3.6, by + 0.32, bz + 4.5, false);
      addDeskMonitor(bx + 3.6, by + 0.32, bz + 4.5, false);
      addCeilingLamp(bx - 3.5, by + 4.7, bz, 0xdcfce7);
      addCeilingLamp(bx + 3.5, by + 4.7, bz, 0xdcfce7);
      spawnVendor(bx, bz + 4.5, 'resources', '🧱 СКЛАД РЕСУРСОВ И ОБМЕН [E]', 0x15803d, ledGrn);
      const bSign = makeSignSprite('🏪 ТОРГОВЫЙ ДОМ И ОБМЕННИК', 'rgba(8,36,20,0.92)', '#86efac');
      bSign.scale.set(6.2, 0.9, 1); bSign.position.set(bx, by + 6.3, bz - 6.3); worldGroup.add(bSign);
    }

    // ===== BUILDING 4 (SW): 🛠️ ИНЖЕНЕРНЫЙ ЦЕХ И ПЕРЕРАБОТКА (WORKSHOP HANGAR: WB1 + ENG WB + RECYCLER!) =====
    {
      const bx = ox - 22, bz = oz + 18;
      addBox(bx, by + 0.1, bz, 16, 0.22, 13, concMat, false);
      addBox(bx, by + 0.1, bz + 6.3, 16, 5.4, 0.48, metMat, true);       // south wall
      addBox(bx - 7.8, by + 0.1, bz, 0.48, 5.4, 13, metMat, true);       // west wall
      addBox(bx + 7.8, by + 0.1, bz, 0.48, 1.2, 13, concMat, true);      // east glass side wall
      addGlassWindow(bx + 7.8, by + 1.3, bz, 11.4, 3.2, true);
      // North wide open industrial garage bay facing town square!
      addBox(bx - 5.4, by + 0.1, bz - 6.3, 5.0, 5.4, 0.48, metMat, true);
      addBox(bx + 5.4, by + 0.1, bz - 6.3, 5.0, 5.4, 0.48, metMat, true);
      addBox(bx, by + 4.2, bz - 6.3, 6.2, 1.2, 0.52, rustMat, false);
      addBox(bx, by + 5.5, bz, 16.8, 0.5, 13.8, rustMat, false);
      // Yellow overhead steel beam + ceiling lights + racks!
      addBox(bx, by + 4.8, bz, 15.0, 0.35, 0.45, new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.45 }), false);
      addServerRack(bx - 6.4, by + 0.32, bz - 3.6);
      addCeilingLamp(bx - 3.6, by + 5.2, bz, 0xbae6fd);
      addCeilingLamp(bx + 3.6, by + 5.2, bz, 0xfef3c7);

      // Public Workbench Level 1 inside Workshop!
      const wbx = bx - 4.4, wbz = bz + 3.8;
      addBox(wbx, by + 0.32, wbz, 2.2, 1.05, 1.1, woodMat, true);
      addBox(wbx, by + 1.37, wbz, 2.3, 0.12, 1.2, metMat, false);
      addBox(wbx - 0.6, by + 1.49, wbz, 0.45, 0.35, 0.4, drkMat, false);
      const wbSp = makeSignSprite('🛠️ ВЕРСТАК УР. 1 (ОБЩИЙ) [E]', 'rgba(12,24,38,0.92)', '#7dd3fc');
      wbSp.scale.set(4.2, 0.72, 1); wbSp.position.set(wbx, by + 2.6, wbz);
      worldGroup.add(wbSp);
      outpostVendors.push({ kind: 'workbench', tier: 1, label: '🛠️ Общий Верстак Ур. 1 (Outpost)', x: wbx, y: by + 0.32, z: wbz });

      // Public Engineering Workbench inside Workshop!
      const ex = bx + 0.4, ez = bz + 3.8;
      const engMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.40, metalness: 0.58 });
      addBox(ex, by + 0.32, ez, 2.2, 1.05, 1.1, drkMat, true);
      addBox(ex, by + 1.37, ez, 2.3, 0.14, 1.2, engMat, false);
      addBox(ex - 0.5, by + 1.51, ez - 0.15, 0.55, 0.42, 0.36, drkMat, false);
      addBox(ex - 0.5, by + 1.60, ez + 0.04, 0.42, 0.24, 0.04, ledGrn, false);
      const engSp = makeSignSprite('⚡ ИНЖЕНЕРНЫЙ ВЕРСТАК (ЭЛЕКТРИКА) [E]', 'rgba(8,26,42,0.94)', '#38bdf8');
      engSp.scale.set(4.8, 0.72, 1); engSp.position.set(ex, by + 2.65, ez);
      worldGroup.add(engSp);
      outpostVendors.push({ kind: 'eng_workbench', label: '⚡ Инженерный верстак (Outpost)', x: ex, y: by + 0.32, z: ez });

      // Public Interactive Recycler inside Workshop!
      addRecycler(bx + 4.8, by + 0.32, bz + 3.8);

      const bSign = makeSignSprite('🛠️ ИНЖЕНЕРНЫЙ ЦЕХ И ПЕРЕРАБОТКА', 'rgba(10,24,38,0.92)', '#fde047');
      bSign.scale.set(6.4, 0.9, 1); bSign.position.set(bx, by + 6.9, bz - 6.3); worldGroup.add(bSign);
    }

    // ===== BUILDING 5 (CENTER PLAZA): 🔥 ЦЕНТРАЛЬНАЯ БЕСЕДКА ВЫЖИВШИХ С КОСТРОМ И СКАМЕЙКАМИ =====
    {
      addBox(ox, by + 4.3, oz, 9.6, 0.35, 9.6, woodMat, false);
      [[-4.2, -4.2], [4.2, -4.2], [-4.2, 4.2], [4.2, 4.2]].forEach(([px, pz]) => {
        addBox(ox + px, by + 0.2, oz + pz, 0.38, 4.1, 0.38, woodMat, true);
      });
      // Cozy Safe-Zone Campfire in center of plaza!
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.22, 8, 16), concMat);
      ring.rotation.x = Math.PI / 2; ring.position.set(ox, by + 0.32, oz);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.35, 8), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
      flame.position.set(ox, by + 0.95, oz);
      const fireLight = new THREE.PointLight(0xff842b, 2.6, 24);
      fireLight.position.set(ox, by + 1.5, oz);
      worldGroup.add(ring, flame, fireLight);
      // Wooden benches around the fire!
      addBox(ox, by + 0.2, oz - 2.6, 2.8, 0.55, 0.65, woodMat, true);
      addBox(ox, by + 0.2, oz + 2.6, 2.8, 0.55, 0.65, woodMat, true);
      addBox(ox - 2.6, by + 0.2, oz, 0.65, 0.55, 2.8, woodMat, true);
      addBox(ox + 2.6, by + 0.2, oz, 0.65, 0.55, 2.8, woodMat, true);
    }

    // Decorative Shipping Containers & Flagpole
    addContainer(ox - 32, by + 0.1, oz - 3, 0x166534, true);
    addContainer(ox + 32, by + 0.1, oz - 3, 0x1e40af, true);
    const spMain = makeSignSprite('🛡️ МИРНЫЙ ГОРОД (OUTPOST • 5 ЗДАНИЙ • БЕЗ PvP)', 'rgba(6,38,20,0.94)', '#4ade80');
    spMain.scale.set(9.4, 1.35, 1);
    spMain.position.set(ox, by + 14.5, oz); worldGroup.add(spMain);
  }

  // ==================== 4. HUGE WORLD BIOME FLORA, ORES, HEMP, BARRELS & GRASS ====================
  const rand = mulberry32(20260705);
  const nearMonument = (x, z, pad = 10) =>
    MONUMENTS.some((m) => Math.hypot(x - m.x, z - m.z) < m.r + pad) ||
    Math.hypot(x - OUTPOST_ZONE.x, z - OUTPOST_ZONE.z) < OUTPOST_ZONE.r + pad;

  const barkMat = new THREE.MeshStandardMaterial({ map: getTex('bark'), normalMap: getNorm('bark'), normalScale: new THREE.Vector2(1.3, 1.3), roughness: 0.92 });
  const pineMat1 = new THREE.MeshStandardMaterial({ map: getTex('pine_needles'), normalMap: getNorm('pine_needles'), color: 0x8bc98a, roughness: 0.85 });
  const pineMat2 = new THREE.MeshStandardMaterial({ map: getTex('pine_needles'), normalMap: getNorm('pine_needles'), color: 0xa2dc9a, roughness: 0.85 });
  const snowPineMat = new THREE.MeshStandardMaterial({ map: getTex('pine_needles'), color: 0xdcebf5, roughness: 0.82 });
  const cactusMat = new THREE.MeshStandardMaterial({ color: 0x3f7a38, roughness: 0.86 });

  // Realistic Sculpted Granite Rock & Ore Materials (vertexColors + 512px fractured granite PBR!)
  const graniteMat = new THREE.MeshStandardMaterial({
    map: getTex('granite'), normalMap: getNorm('granite'), normalScale: new THREE.Vector2(1.65, 1.65),
    vertexColors: true, color: 0xbac0c4, roughness: 0.90, metalness: 0.04
  });
  const metalRockMat = new THREE.MeshStandardMaterial({
    map: getTex('granite'), normalMap: getNorm('granite'), normalScale: new THREE.Vector2(1.6, 1.6),
    vertexColors: true, color: 0x8a7262, roughness: 0.78, metalness: 0.24
  });
  const sulfurRockMat = new THREE.MeshStandardMaterial({
    map: getTex('granite'), normalMap: getNorm('granite'), normalScale: new THREE.Vector2(1.55, 1.55),
    vertexColors: true, color: 0x7a7668, roughness: 0.84, metalness: 0.08
  });
  const hqmRockMat = new THREE.MeshStandardMaterial({
    map: getTex('granite'), normalMap: getNorm('granite'), normalScale: new THREE.Vector2(1.65, 1.65),
    vertexColors: true, color: 0x5c6876, roughness: 0.72, metalness: 0.32
  });
  const sulfurVeinMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0x3a2404, roughness: 0.42, metalness: 0.14 });
  const ironVeinMat   = new THREE.MeshStandardMaterial({ color: 0xd98a4a, roughness: 0.28, metalness: 0.82 });
  const hqmVeinMat    = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x0c2d48, roughness: 0.22, metalness: 0.90 });
  const hempMat = new THREE.MeshStandardMaterial({ map: getTex('pine_needles'), color: 0x70cf52, roughness: 0.82 });

  // Pre-bake 6 distinct sculpted craggy rock boulder geometries + 4 small talus/vein chunk geometries!
  const rockMainGeos = [11, 23, 37, 53, 71, 89].map((s) => createSculptedRockGeo(s, 1.28, 3));
  const rockSideGeos = [101, 131, 163, 197].map((s) => createSculptedRockGeo(s, 0.56, 2));
  const veinChunkGeo = createSculptedRockGeo(313, 0.28, 1);

  // 1050 Harvestable Biome-Adapted Trees across the Massive 2800m Island!
  for (let i = 0; i < 1050; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = 52 + rand() * 1065;
    const tx = Math.cos(ang) * dist, tz = Math.sin(ang) * dist;
    const ty = getTerrainHeight(tx, tz);
    if (ty < 2.2 || nearMonument(tx, tz, 10) || Math.abs(dist - RING_ROAD_R) < 15) continue;
    const biome = getBiomeAt(tx, tz);
    const sc = 0.85 + rand() * 0.65;
    const g = new THREE.Group();
    if (biome === 'desert' && rand() < 0.45) {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * sc, 0.32 * sc, 3.8 * sc, 8), cactusMat);
      stem.position.y = 1.9 * sc; stem.castShadow = true;
      const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * sc, 0.20 * sc, 1.5 * sc, 7), cactusMat);
      armL.position.set(-0.55 * sc, 2.3 * sc, 0); armL.rotation.z = 0.45;
      const armR = armL.clone(); armR.position.set(0.52 * sc, 2.6 * sc, 0); armR.rotation.z = -0.45;
      g.add(stem, armL, armR);
    } else {
      const fMat1 = biome === 'snow' ? snowPineMat : pineMat1;
      const fMat2 = biome === 'snow' ? snowPineMat : pineMat2;
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.20 * sc, 0.38 * sc, 4.4 * sc, 8), barkMat);
      tr.position.y = 2.2 * sc; tr.castShadow = true; tr.receiveShadow = true;
      const c1 = new THREE.Mesh(new THREE.ConeGeometry(2.35 * sc, 3.3 * sc, 9), fMat1);
      c1.position.y = 4.0 * sc; c1.castShadow = true; c1.receiveShadow = true;
      const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.75 * sc, 2.9 * sc, 9), fMat2);
      c2.position.y = 5.7 * sc; c2.castShadow = true;
      const c3 = new THREE.Mesh(new THREE.ConeGeometry(1.15 * sc, 2.3 * sc, 8), fMat1);
      c3.position.y = 7.2 * sc; c3.castShadow = true;
      g.add(tr, c1, c2, c3);
    }
    g.position.set(tx, ty - 0.15, tz);
    g.rotation.y = rand() * Math.PI * 2;
    nodesGroup.add(g);
    resourceNodes.push({
      id: 'tree_' + i, kind: 'tree', x: tx, y: ty, z: tz, r: 0.8 * sc,
      hp: 100, maxHp: 100, alive: true, respawnT: 0, mesh: g
    });
  }

  // 520 Realistic Multi-Boulder Ore Rock Formations (Stone / Iron Ore / Sulfur Ore / Rare HQM Ore!)
  for (let i = 0; i < 520; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = 48 + rand() * 1070;
    const rx = Math.cos(ang) * dist, rz = Math.sin(ang) * dist;
    const ry = getTerrainHeight(rx, rz);
    if (ry < 1.5 || nearMonument(rx, rz, 8) || Math.abs(dist - RING_ROAD_R) < 14) continue;
    const biome = getBiomeAt(rx, rz);
    let sub;
    if (i % 10 === 9 || (biome === 'snow' && i % 5 === 4)) sub = 'hqm_ore';
    else if (i % 3 === 0) sub = 'stone_ore';
    else if (i % 3 === 1) sub = 'metal_ore';
    else sub = 'sulfur_ore';

    const mat = sub === 'stone_ore' ? graniteMat : (sub === 'metal_ore' ? metalRockMat : (sub === 'sulfur_ore' ? sulfurRockMat : hqmRockMat));
    const sc = 0.88 + rand() * 0.56;
    const g = new THREE.Group();

    // Main sculpted fractured granite boulder embedded firmly into ground
    const mainGeo = rockMainGeos[i % rockMainGeos.length];
    const mainRock = new THREE.Mesh(mainGeo, mat);
    mainRock.scale.set(sc * (1.12 + rand() * 0.25), sc * (0.76 + rand() * 0.24), sc * (1.02 + rand() * 0.22));
    mainRock.position.y = 0.42 * sc;
    mainRock.rotation.set((rand() - 0.5) * 0.22, rand() * Math.PI * 2, (rand() - 0.5) * 0.22);
    mainRock.castShadow = true; mainRock.receiveShadow = true;
    g.add(mainRock);

    // 2-3 clustered side boulders / fractured rock slabs around base so it looks like a real rock outcrop!
    const sideCount = 2 + (i % 2);
    for (let s = 0; s < sideCount; s++) {
      const sa = (s / sideCount) * Math.PI * 2 + rand() * 1.1;
      const sr = (0.72 + rand() * 0.42) * sc;
      const side = new THREE.Mesh(rockSideGeos[(i + s) % rockSideGeos.length], mat);
      const ss = sc * (0.68 + rand() * 0.46);
      side.scale.set(ss * 1.2, ss * 0.72, ss);
      side.position.set(Math.cos(sa) * sr, 0.16 * sc, Math.sin(sa) * sr);
      side.rotation.set((rand() - 0.5) * 0.4, rand() * Math.PI * 2, (rand() - 0.5) * 0.4);
      side.castShadow = true; side.receiveShadow = true;
      g.add(side);
    }

    // Embedded irregular mineral ore veins protruding from the rock cracks!
    if (sub !== 'stone_ore') {
      const vMat = sub === 'sulfur_ore' ? sulfurVeinMat : (sub === 'hqm_ore' ? hqmVeinMat : ironVeinMat);
      for (let v = 0; v < 6; v++) {
        const va = (v / 6) * Math.PI * 2 + rand() * 0.45;
        const vr = (0.58 + rand() * 0.36) * sc;
        const vein = new THREE.Mesh(veinChunkGeo, vMat);
        const vs = sc * (0.65 + rand() * 0.55);
        vein.scale.set(vs * 1.3, vs * 0.85, vs * 0.75);
        vein.position.set(Math.cos(va) * vr, (0.50 + rand() * 0.44) * sc, Math.sin(va) * vr);
        vein.rotation.set(rand() * 3, rand() * 3, rand() * 3);
        g.add(vein);
      }
    }
    g.position.set(rx, ry - 0.06, rz);
    nodesGroup.add(g);
    resourceNodes.push({
      id: 'ore_' + i, kind: sub, x: rx, y: ry, z: rz, r: 1.45 * sc,
      hp: 100, maxHp: 100, alive: true, respawnT: 0, mesh: g
    });
  }

  // 320 Collectible Hemp Bushes
  for (let i = 0; i < 320; i++) {
    const ang = rand() * Math.PI * 2, dist = 45 + rand() * 1050;
    const hx = Math.cos(ang) * dist, hz = Math.sin(ang) * dist;
    const hy = getTerrainHeight(hx, hz);
    if (hy < 1.8 || nearMonument(hx, hz, 6)) continue;
    const g = new THREE.Group();
    for (let k = 0; k < 4; k++) {
      const lf = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.0, 5), hempMat);
      lf.position.set((k - 1.5) * 0.16, 0.48, ((k % 2) - 0.5) * 0.22);
      lf.rotation.z = (k - 1.5) * 0.22; lf.castShadow = true; g.add(lf);
    }
    g.position.set(hx, hy, hz);
    nodesGroup.add(g);
    resourceNodes.push({
      id: 'hemp_' + i, kind: 'hemp', x: hx, y: hy, z: hz, r: 0.9,
      hp: 1, maxHp: 1, alive: true, respawnT: 0, mesh: g
    });
  }

  // ==================== OLD RUSTY ABANDONED CARS ALONG ROADS + BARRELS & FOOD/SCRAP CRATES! ====================
  const carRustColors = [0x9a4228, 0x5c6d75, 0x627350, 0x9c7b38, 0x7a4e42, 0x5d5752];
  const carBodyMats = carRustColors.map((col) => new THREE.MeshStandardMaterial({
    map: getTex('car_rust'), normalMap: getNorm('car_rust'), normalScale: new THREE.Vector2(1.4, 1.4),
    color: col, roughness: 0.72, metalness: 0.42
  }));
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.92, metalness: 0.06 });
  const rimRustMat = new THREE.MeshStandardMaterial({ map: getTex('rust_metal'), color: 0x824c32, roughness: 0.65, metalness: 0.58 });
  const carGlassMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.22, metalness: 0.45, transparent: true, opacity: 0.42 });

  const spawnRustyRoadCar = (cx, cz, yaw, variant = 0) => {
    const cy = getTerrainHeight(cx, cz);
    if (cy < 1.8 || nearMonument(cx, cz, 14)) return false;
    const g = new THREE.Group();
    const bMat = carBodyMats[variant % carBodyMats.length];
    const kind = variant % 3; // 0 = Sedan, 1 = Pickup Truck, 2 = Van

    // Lower chassis & bumpers
    const chassisLen = kind === 2 ? 4.8 : (kind === 1 ? 4.9 : 4.4);
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.66, chassisLen), bMat);
    chassis.position.set(0, 0.64, 0); chassis.castShadow = true; chassis.receiveShadow = true;
    g.add(chassis);

    const bumpF = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.22, 0.22), rimRustMat);
    bumpF.position.set(0, 0.42, chassisLen / 2 + 0.06); bumpF.castShadow = true;
    const bumpR = bumpF.clone(); bumpR.position.z = -chassisLen / 2 - 0.06;
    g.add(bumpF, bumpR);

    // Cabin roof + window pillars + cracked glass
    if (kind === 0) {
      // Rusty Sedan
      const cab = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.62, 2.05), bMat);
      cab.position.set(0, 1.24, -0.15); cab.castShadow = true; cab.receiveShadow = true;
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.70, 0.44, 1.65), carGlassMat);
      win.position.set(0, 1.24, -0.15);
      // Slightly popped rusty hood with dark engine block underneath!
      const hood = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.09, 1.25), bMat);
      hood.position.set(0, 1.06, 1.45); hood.rotation.x = -0.16; hood.castShadow = true;
      const eng = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.42, 0.85), drkMat);
      eng.position.set(0, 0.82, 1.42);
      g.add(cab, win, hood, eng);
    } else if (kind === 1) {
      // Rusty Pickup Truck (cab + open cargo bed)
      const cab = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.72, 1.55), bMat);
      cab.position.set(0, 1.30, 0.42); cab.castShadow = true; cab.receiveShadow = true;
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.46, 1.12), carGlassMat);
      win.position.set(0, 1.30, 0.42);
      const bedL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.46, 1.95), bMat);
      bedL.position.set(-0.88, 1.14, -1.35); bedL.castShadow = true;
      const bedR = bedL.clone(); bedR.position.x = 0.88;
      const bedB = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.44, 0.14), bMat);
      bedB.position.set(0, 1.12, -2.32); bedB.castShadow = true;
      g.add(cab, win, bedL, bedR, bedB);
    } else {
      // Abandoned Rusty Cargo Van
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.86, 1.02, 3.65), bMat);
      body.position.set(0, 1.42, -0.35); body.castShadow = true; body.receiveShadow = true;
      const wF = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.56, 0.12), carGlassMat);
      wF.position.set(0, 1.38, 1.46); wF.rotation.x = -0.18;
      g.add(body, wF);
    }

    // Broken headlights & taillights
    [-0.64, 0.64].forEach((lx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.08), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3 }));
      hl.position.set(lx, 0.72, chassisLen / 2 + 0.01);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.16, 0.08), redMat);
      tl.position.set(lx, 0.72, -chassisLen / 2 - 0.01);
      g.add(hl, tl);
    });

    // 4 Weathered Wheels (one slightly tilted like a wrecked suspension)
    [[-0.96, 1.32], [0.96, 1.32], [-0.96, -1.36], [0.96, -1.36]].forEach(([wx, wz], wi) => {
      const wGrp = new THREE.Group();
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.28, 14), tireMat);
      tire.rotation.z = Math.PI / 2; tire.castShadow = true; tire.receiveShadow = true;
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.30, 10), rimRustMat);
      rim.rotation.z = Math.PI / 2;
      wGrp.add(tire, rim);
      wGrp.position.set(wx, 0.34, wz);
      if (wi === 1) wGrp.rotation.z = 0.18;
      g.add(wGrp);
    });

    g.position.set(cx, cy - 0.04, cz);
    g.rotation.set((rand() - 0.5) * 0.05, yaw, (rand() - 0.5) * 0.06);
    worldGroup.add(g);
    worldColliders.push({ minX: cx - 1.55, maxX: cx + 1.55, minY: cy, maxY: cy + 2.0, minZ: cz - 1.55, maxZ: cz + 1.55 });

    // Spawn Roadside Loot Cluster right beside EVERY Rusty Car: Barrels + Food & Scrap Crate!
    const sideX = Math.cos(yaw), sideZ = -Math.sin(yaw);
    const fwdX = Math.sin(yaw), fwdZ = Math.cos(yaw);
    // 1. Roadside Food & Scrap Crate next to the car
    const crx = cx + sideX * 2.4 + fwdX * 0.7;
    const crz = cz + sideZ * 2.4 + fwdZ * 0.7;
    const cry = getTerrainHeight(crx, crz);
    if (cry > 1.2) spawnLootCrate(crx, cry, crz, false, false, 'road_food');
    // 2. Scrap Barrel + Red Fuel Barrel near rear/front of the car!
    spawnBarrel(cx - sideX * 2.2 - fwdX * 1.1, cz - sideZ * 2.2 - fwdZ * 1.1, false);
    if (variant % 2 === 0) {
      spawnBarrel(cx + sideX * 2.0 - fwdX * 2.1, cz + sideZ * 2.0 - fwdZ * 2.1, true);
    }
    return true;
  };

  // 34 Rusty Cars along the 780m Ring Road + 12 Rusty Cars along the Cross Roads!
  for (let i = 0; i < 34; i++) {
    const ang = (i / 34) * Math.PI * 2 + 0.04;
    const side = (i % 2 === 0 ? 7.8 : -7.8);
    const dist = RING_ROAD_R + side;
    const cx = Math.cos(ang) * dist, cz = Math.sin(ang) * dist;
    const roadYaw = -ang + (i % 2 === 0 ? 0 : Math.PI) + (rand() - 0.5) * 0.42;
    spawnRustyRoadCar(cx, cz, roadYaw, i);
  }
  for (let i = -5; i <= 5; i++) {
    if (Math.abs(i) < 2) continue;
    const d = i * 126;
    spawnRustyRoadCar(d, i % 2 === 0 ? 6.8 : -6.8, Math.PI / 2 + (rand() - 0.5) * 0.35, Math.abs(i) + 2);
    spawnRustyRoadCar(i % 2 === 0 ? -6.8 : 6.8, d, (rand() - 0.5) * 0.35, Math.abs(i) + 4);
  }

  // Extra Standalone Road Barrels along the 780m Ring Road + Cross Roads (with Red Low-Grade Fuel Oil Barrels!)
  for (let i = 0; i < 110; i++) {
    const ang = (i / 110) * Math.PI * 2 + 0.02;
    const dist = RING_ROAD_R + (i % 2 === 0 ? 13.5 : -13.5);
    const bx = Math.cos(ang) * dist, bz = Math.sin(ang) * dist;
    if (!nearMonument(bx, bz, 6)) spawnBarrel(bx, bz, i % 3 === 0);
  }
  for (let i = -9; i <= 9; i++) {
    if (Math.abs(i) < 2) continue;
    const d = i * 78;
    if (!nearMonument(d, 11.5, 6)) spawnBarrel(d, 11.5, i % 2 === 0);
    if (!nearMonument(11.5, d, 6)) spawnBarrel(11.5, d, i % 2 !== 0);
  }

  // 5. SPATIALLY CHUNKED 3D GRASS TUFTS (7,200), GRANITE BOULDERS (1,050) & CLIFF OUTCROPS (125) — ONLY LOCAL CHUNKS RENDER!
  const foliageGroup = new THREE.Group();
  const foliageChunks = [];
  const fBuckets = new Map();
  const getFBucket = (wx, wz) => {
    const ix = Math.floor((wx + halfIsland) / CHUNK_SZ);
    const iz = Math.floor((wz + halfIsland) / CHUNK_SZ);
    const key = ix + ',' + iz;
    let b = fBuckets.get(key);
    if (!b) {
      b = { cx: -halfIsland + (ix + 0.5) * CHUNK_SZ, cz: -halfIsland + (iz + 0.5) * CHUNK_SZ, grass: [], rocks: [], cliffs: [] };
      fBuckets.set(key, b);
    }
    return b;
  };
  const dummy = new THREE.Object3D();
  const gCol = new THREE.Color();

  let gi = 0;
  for (let tries = 0; tries < 13000 && gi < 7200; tries++) {
    const ang = rand() * Math.PI * 2, dist = 38 + rand() * 1085;
    const gx = Math.cos(ang) * dist, gz = Math.sin(ang) * dist;
    const gy = getTerrainHeight(gx, gz);
    const biome = getBiomeAt(gx, gz);
    if (gy < 2.2 || gy > 22.0 || biome === 'snow' || nearMonument(gx, gz, 5) || Math.abs(dist - RING_ROAD_R) < 11) continue;
    dummy.position.set(gx, gy - 0.04, gz);
    dummy.rotation.set((rand() - 0.5) * 0.25, rand() * Math.PI * 2, (rand() - 0.5) * 0.25);
    const s = 0.8 + rand() * 1.25;
    dummy.scale.set(s, s * (0.7 + rand() * 0.65), s);
    dummy.updateMatrix();
    if (biome === 'desert') gCol.setHSL(0.14 + rand() * 0.04, 0.42, 0.42 + rand() * 0.12);
    else gCol.setHSL(0.26 + (rand() - 0.5) * 0.05, 0.45, 0.30 + rand() * 0.14);
    getFBucket(gx, gz).grass.push({ m: dummy.matrix.clone(), c: gCol.clone() });
    gi++;
  }

  let ri = 0;
  for (let tries = 0; tries < 2200 && ri < 1050; tries++) {
    const ang = rand() * Math.PI * 2, dist = 36 + rand() * 1110;
    const rx = Math.cos(ang) * dist, rz = Math.sin(ang) * dist;
    const ry = getTerrainHeight(rx, rz);
    if (ry < 0.3 || nearMonument(rx, rz, 6) || Math.abs(dist - RING_ROAD_R) < 12) continue;
    dummy.position.set(rx, ry + 0.04, rz);
    dummy.rotation.set((rand() - 0.5) * 0.35, rand() * Math.PI * 2, (rand() - 0.5) * 0.35);
    const s = 0.7 + rand() * 2.2;
    dummy.scale.set(s * (1.2 + rand() * 0.4), s * (0.58 + rand() * 0.25), s * (0.95 + rand() * 0.3));
    dummy.updateMatrix();
    getFBucket(rx, rz).rocks.push(dummy.matrix.clone());
    ri++;
  }

  let ci = 0;
  for (let tries = 0; tries < 360 && ci < 125; tries++) {
    const ang = rand() * Math.PI * 2, dist = 85 + rand() * 1020;
    const cx = Math.cos(ang) * dist, cz = Math.sin(ang) * dist;
    const cy = getTerrainHeight(cx, cz);
    if (cy < 4.0 || nearMonument(cx, cz, 20) || Math.abs(dist - RING_ROAD_R) < 25) continue;
    dummy.position.set(cx, cy + 0.8, cz);
    dummy.rotation.set((rand() - 0.5) * 0.2, rand() * Math.PI * 2, (rand() - 0.5) * 0.2);
    const s = 0.9 + rand() * 1.5;
    dummy.scale.set(s * 1.35, s * (0.85 + rand() * 0.55), s * 1.15);
    dummy.updateMatrix();
    getFBucket(cx, cz).cliffs.push(dummy.matrix.clone());
    worldColliders.push({ minX: cx - 3.6 * s, maxX: cx + 3.6 * s, minY: cy - 1, maxY: cy + 4.5 * s, minZ: cz - 3.2 * s, maxZ: cz + 3.2 * s });
    ci++;
  }

  const grassGeo = new THREE.ConeGeometry(0.20, 0.58, 4);
  grassGeo.translate(0, 0.27, 0);
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x4f8435, roughness: 0.88, flatShading: true });
  const rockInstGeo = createSculptedRockGeo(909, 0.72, 2);
  const cliffGeo = createSculptedRockGeo(444, 3.8, 3);

  fBuckets.forEach((b) => {
    const grp = new THREE.Group();
    if (b.grass.length) {
      const im = new THREE.InstancedMesh(grassGeo, grassMat, b.grass.length);
      for (let i = 0; i < b.grass.length; i++) { im.setMatrixAt(i, b.grass[i].m); im.setColorAt(i, b.grass[i].c); }
      im.receiveShadow = true; grp.add(im);
    }
    if (b.rocks.length) {
      const im = new THREE.InstancedMesh(rockInstGeo, graniteMat, b.rocks.length);
      for (let i = 0; i < b.rocks.length; i++) im.setMatrixAt(i, b.rocks[i]);
      im.castShadow = true; im.receiveShadow = true; grp.add(im);
    }
    if (b.cliffs.length) {
      const im = new THREE.InstancedMesh(cliffGeo, graniteMat, b.cliffs.length);
      for (let i = 0; i < b.cliffs.length; i++) im.setMatrixAt(i, b.cliffs[i]);
      im.castShadow = true; im.receiveShadow = true; grp.add(im);
    }
    foliageGroup.add(grp);
    foliageChunks.push({ group: grp, cx: b.cx, cz: b.cz });
  });
  worldGroup.add(foliageGroup);

  const addWalkDeck = (x, y, z, w, h, d, mat) => {
    addBox(x, y - h, z, w, h, d, mat, false);
    worldColliders.push({ minX: x - w / 2, maxX: x + w / 2, minY: y - h, maxY: y, minZ: z - d / 2, maxZ: z + d / 2, walkTop: true });
  };
  const addWalkStairs = (x0, y0, z0, x1, y1, z1, width, steps, mat) => {
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps, t1 = (i + 1) / steps;
      const sx = x0 + (x1 - x0) * ((t0 + t1) * 0.5);
      const sz = z0 + (z1 - z0) * ((t0 + t1) * 0.5);
      const sy = y0 + (y1 - y0) * t1;
      const stepDx = Math.abs(x1 - x0) / steps + 0.35;
      const stepDz = Math.abs(z1 - z0) / steps + 0.35;
      const sw = Math.abs(x1 - x0) >= Math.abs(z1 - z0) ? stepDx : width;
      const sd = Math.abs(z1 - z0) > Math.abs(x1 - x0) ? stepDz : width;
      addWalkDeck(sx, sy, sz, sw, 0.28, sd, mat);
    }
  };

  // ==================== OFFSHORE MONUMENT: 🛢️ НЕФТЯНАЯ ВЫШКА (FIXED OPEN-SKY EXTERNAL STAIRS — ZERO CEILING BLOCKING!) ====================
  let oilRigLockedCrate = null;
  let oilRigBeacon = null;
  {
    const ox = OIL_RIG_ZONE.x, oz = OIL_RIG_ZONE.z;
    const dockY = 0.85, lowY = 4.6, mainY = 9.2, heliY = 13.6;
    const rigSteelMat = new THREE.MeshStandardMaterial({ map: getTex('hqm_armor'), color: 0x475569, roughness: 0.40, metalness: 0.74 });
    const rigDeckMat  = new THREE.MeshStandardMaterial({ map: getTex('metal'), normalMap: getNorm('metal'), color: 0x334155, roughness: 0.50, metalness: 0.64 });
    const rigYelMat   = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.42, metalness: 0.25 });
    const rigPipeMat  = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.36, metalness: 0.55 });

    // 4 Giant Offshore Steel Support Caissons anchored deep in the ocean!
    [[-15, -13], [15, -13], [-15, 13], [15, 13]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.7, 22, 16), rigSteelMat);
      leg.position.set(ox + lx, 1.5, oz + lz); leg.castShadow = true; leg.receiveShadow = true;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.55, 1.4, 16), rigYelMat);
      band.position.set(ox + lx, 2.0, oz + lz);
      worldGroup.add(leg, band);
      worldColliders.push({ minX: ox + lx - 2.3, maxX: ox + lx + 2.3, minY: -8, maxY: mainY, minZ: oz + lz - 2.3, maxZ: oz + lz + 2.3 });
    });

    // 1. BOAT DOCK PLATFORM (west exterior, X: ox-28..ox-19, Z: oz+6..oz+18) + OPEN-SKY EXTERNAL STAIR #1 -> LOWER DECK!
    addWalkDeck(ox - 23.5, dockY, oz + 12, 9.0, 0.8, 12.0, rigDeckMat);
    addBox(ox - 27.6, dockY - 0.1, oz + 8, 0.5, 0.8, 1.2, drkMat, false);
    addBox(ox - 27.6, dockY - 0.1, oz + 16, 0.5, 0.8, 1.2, drkMat, false);
    // Stair #1 sits COMPLETELY WEST of Lower Deck (x = ox-21.2, outside ox-19) -> ZERO ceiling above!
    addWalkStairs(ox - 21.2, dockY, oz + 8.5, ox - 21.2, lowY, oz - 2.5, 3.6, 14, rigSteelMat);
    addWalkDeck(ox - 21.0, lowY, oz - 5.2, 4.6, 0.45, 5.6, rigSteelMat); // Open landing flush with Lower Deck west edge!

    // 2. LOWER INDUSTRIAL DECK (38x34m at y=4.6m, X: ox-19..ox+19, Z: oz-17..oz+17)
    addWalkDeck(ox, lowY, oz, 38, 0.55, 34, rigDeckMat);
    // Safety railings with wide OPEN passage at West landing (Z: oz-8..oz-2.4)
    [[-18.8, -12.5, 0.3, 1.1, 9.0], [-18.8, 7.2, 0.3, 1.1, 19.6], [18.8, 0, 0.3, 1.1, 34], [0, -16.8, 38, 1.1, 0.3], [0, 16.8, 38, 1.1, 0.3]].forEach(([rx, rz, rw, rh, rd]) => {
      addBox(ox + rx, lowY, oz + rz, rw, rh, rd, rigYelMat, false);
    });
    addContainer(ox - 9, lowY, oz - 10, 0x991b1b, false);
    addContainer(ox + 11, lowY, oz + 3, 0x1e40af, false);
    addContainer(ox + 10, lowY, oz - 10, 0x166534, true);
    [-4, 2].forEach((tx) => {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 4.2, 16), rigPipeMat);
      tank.position.set(ox + tx, lowY + 2.1, oz - 11); tank.castShadow = true;
      worldGroup.add(tank);
      worldColliders.push({ minX: ox + tx - 2.0, maxX: ox + tx + 2.0, minY: lowY, maxY: lowY + 4.2, minZ: oz - 13, maxZ: oz - 9 });
    });
    spawnBarrel(ox - 13, oz + 12, true, lowY); spawnBarrel(ox - 11, oz + 10, true, lowY);
    spawnLootCrate(ox + 10, lowY, oz - 3, true, false, 'oilrig');
    spawnLootCrate(ox - 11, lowY, oz - 2, true, false, 'oilrig');

    // 3. OPEN-SKY STAIR #2 (Lower Deck 4.6m -> Main Deck 9.2m) in the OPEN SOUTH TERRACE (z = oz+12.8, completely outside Main Deck's oz+9.0 edge!)
    addWalkStairs(ox - 11, lowY, oz + 12.8, ox + 3, mainY, oz + 12.8, 3.8, 15, rigSteelMat);
    addWalkDeck(ox + 5.6, mainY, oz + 11.4, 5.6, 0.45, 5.6, rigSteelMat); // Wide balcony landing flush with Main Deck south edge!

    // 4. MAIN OPERATIONS DECK (34x25m at y=9.2m, X: ox-17..ox+17, Z: oz-16..oz+9 -> leaves 8m open south strip for Stair #2!)
    addWalkDeck(ox, mainY, oz - 3.5, 34, 0.55, 25, rigDeckMat);
    // Railings with OPEN gateway at South landing (X: ox+2.8..ox+8.4)
    [[-16.8, -3.5, 0.3, 1.1, 25], [16.8, -3.5, 0.3, 1.1, 25], [0, -15.8, 34, 1.1, 0.3], [-7.2, 8.8, 19.6, 1.1, 0.3], [12.8, 8.8, 8.4, 1.1, 0.3]].forEach(([rx, rz, rw, rh, rd]) => {
      addBox(ox + rx, mainY, oz + rz, rw, rh, rd, rigYelMat, false);
    });
    // Giant Lattice Drilling Derrick Tower + Flashing Red Aviation Beacon!
    const derrick = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 3.8, 22, 4, 4, true), new THREE.MeshBasicMaterial({ color: 0xc2410c, wireframe: true }));
    derrick.position.set(ox - 1.5, mainY + 11, oz - 11.5);
    worldGroup.add(derrick);
    oilRigBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.65, 10, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    oilRigBeacon.position.set(ox - 1.5, mainY + 22.6, oz - 11.5);
    const beaconLight = new THREE.PointLight(0xef4444, 2.2, 45);
    beaconLight.position.copy(oilRigBeacon.position);
    worldGroup.add(oilRigBeacon, beaconLight);

    // Glass-Walled Control Room on West side of Main Deck
    const cbx = ox - 10.5, cbz = oz + 2.5;
    addBox(cbx, mainY, cbz, 8.6, 0.2, 6.6, tileMat, false);
    addBox(cbx, mainY, cbz - 3.1, 8.6, 3.6, 0.38, concMat, true);
    addBox(cbx - 4.1, mainY, cbz, 0.38, 3.6, 6.6, concMat, true);
    addBox(cbx + 4.1, mainY, cbz, 0.38, 1.0, 6.6, concMat, true);
    addGlassWindow(cbx + 4.1, mainY + 1.1, cbz, 5.8, 2.2, true);
    addBox(cbx, mainY + 3.6, cbz, 9.2, 0.38, 7.2, rustMat, false);
    addDeskMonitor(cbx - 2.2, mainY + 0.2, cbz - 2.0, false);
    addRecycler(cbx + 1.8, mainY + 0.2, cbz - 2.0);
    addCeilingLamp(cbx, mainY + 3.4, cbz, 0xbae6fd);
    spawnLootCrate(cbx - 2.0, mainY + 0.2, cbz + 1.2, true, false, 'oilrig');

    // 🟥 RED KEYCARD VAULT ROOM ON NW MAIN DECK -> HOUSES THE 5-MINUTE LOCKED CHINOOK CRATE (ONLY SOURCE OF MILITARY GUNS!)
    addKeycardRoom(ox - 10.5, mainY, oz - 10.0, 'card_red', '🟥 КРАСНАЯ КОМНАТА НЕФТЯНКИ (ЯЩИК 5 МИН)', (rx, ry, rz) => {
      const cg = new THREE.Group();
      const cBody = new THREE.Mesh(
        new THREE.BoxGeometry(1.55, 0.92, 1.05),
        new THREE.MeshStandardMaterial({ map: getTex('hqm_armor'), color: 0x365314, roughness: 0.36, metalness: 0.65 })
      );
      cBody.position.y = 0.46; cBody.castShadow = true; cBody.receiveShadow = true;
      const cLid = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.16, 1.12), drkMat);
      cLid.position.y = 0.98;
      const screen = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.08), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      screen.position.set(0, 0.68, 0.54);
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.72, 6), metMat);
      ant.position.set(0.62, 1.38, -0.35);
      const topLed = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      topLed.position.set(0.62, 1.76, -0.35);
      cg.add(cBody, cLid, screen, ant, topLed);
      cg.position.set(rx, ry, rz - 0.8);
      nodesGroup.add(cg);

      oilRigLockedCrate = {
        id: 'oilrig_locked_crate',
        kind: 'locked_crate',
        title: '🔐 Заблокированный ящик Нефтянки (Военные ганы!)',
        x: rx, y: ry, z: rz - 0.8, r: 1.3,
        alive: true, hp: 1, maxHp: 1, respawnT: 0,
        state: 'locked', // 'locked' | 'hacking' | 'unlocked'
        timer: 300,      // 5 MINUTES = 300 SECONDS!
        mesh: cg, screenMat: screen.material, topLedMat: topLed.material,
        slots: null
      };
      resourceNodes.push(oilRigLockedCrate);
    });

    // 5. OPEN-SKY STAIR #3 (Main Deck 9.2m -> Helipad 13.6m) completely SOUTH of Helipad (z = oz+4.8, outside oz+2.0 edge!)
    addWalkStairs(ox - 2.0, mainY, oz + 4.8, ox + 9.5, heliY, oz + 4.8, 3.4, 14, rigSteelMat);
    addWalkDeck(ox + 11.8, heliY, oz + 3.8, 4.8, 0.45, 4.2, rigSteelMat); // Open landing flush with Helipad south edge!

    // 6. UPPER HELIPAD DECK (14x14m at y=13.6m, X: ox+3.5..ox+17.5, Z: oz-12..oz+2) with Painted Yellow 'H'!
    addWalkDeck(ox + 10.5, heliY, oz - 5.0, 14, 0.45, 14, asphMat);
    const hRing = new THREE.Mesh(new THREE.RingGeometry(4.4, 5.1, 24), new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide }));
    hRing.rotation.x = -Math.PI / 2; hRing.position.set(ox + 10.5, heliY + 0.05, oz - 5.0);
    worldGroup.add(hRing);
    addBox(ox + 8.7, heliY + 0.04, oz - 5.0, 0.65, 0.04, 4.6, rigYelMat, false);
    addBox(ox + 12.3, heliY + 0.04, oz - 5.0, 0.65, 0.04, 4.6, rigYelMat, false);
    addBox(ox + 10.5, heliY + 0.04, oz - 5.0, 3.6, 0.04, 0.65, rigYelMat, false);
    spawnLootCrate(ox + 14.8, heliY, oz - 9.5, true, false, 'oilrig');

    const spRig = makeSignSprite('🛢️ НЕФТЯНКА (🟥 КРАСНАЯ КАРТА • ЯЩИК 5:00 • ВОЕННЫЕ ГАНЫ)', 'rgba(18,10,10,0.92)', '#f87171');
    spRig.scale.set(9.2, 1.45, 1);
    spRig.position.set(ox, heliY + 12.0, oz); worldGroup.add(spRig);

    // 5 Heavy Cobalt Blue Hazmat Scientists guarding Oil Rig Decks!
    scientistSpawnPoints.push({ x: ox - 6, z: oz + 6,  homeX: ox, homeZ: oz, mon: 'Нефтянка', deckY: lowY,  patrolR: 9 });
    scientistSpawnPoints.push({ x: ox + 6, z: oz - 4,  homeX: ox, homeZ: oz, mon: 'Нефтянка', deckY: lowY,  patrolR: 9 });
    scientistSpawnPoints.push({ x: ox - 1, z: oz - 3,  homeX: ox - 1, homeZ: oz - 2, mon: 'Нефтянка', deckY: mainY, patrolR: 5 });
    scientistSpawnPoints.push({ x: ox + 5, z: oz + 1,  homeX: ox + 3, homeZ: oz - 2, mon: 'Нефтянка', deckY: mainY, patrolR: 5 });
    scientistSpawnPoints.push({ x: ox + 10.5, z: oz - 5.0, homeX: ox + 10.5, homeZ: oz - 5.0, mon: 'Нефтянка', deckY: heliY, patrolR: 4 });
  }

  // ==================== 7 DETAILED 3D COASTAL MOTORBOATS (FUEL-POWERED TO REACH OIL RIG!) ====================
  const boats = [];
  const createBoatMesh = () => {
    const g = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.32, metalness: 0.15 });
    const stripeM = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.35, metalness: 0.20 });
    const deckM   = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72, metalness: 0.25 });
    const seatM   = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.78 });
    const glassM  = new THREE.MeshPhysicalMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.45, roughness: 0.08, metalness: 0.2 });

    // Main sculpted hull + pointed bow
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.72, 4.4), hullMat);
    hull.position.set(0, 0.22, 0); hull.castShadow = true; hull.receiveShadow = true;
    const bow = new THREE.Mesh(new THREE.ConeGeometry(1.52, 1.85, 4), hullMat);
    bow.rotation.set(-Math.PI / 2, Math.PI / 4, 0); bow.scale.set(1.0, 1.0, 0.48);
    bow.position.set(0, 0.24, -3.0); bow.castShadow = true;
    const stripeL = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.16, 4.3), stripeM);
    stripeL.position.set(0, 0.42, 0);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.12, 3.9), deckM);
    floor.position.set(0, 0.46, 0.1);
    // Console, windshield, wheel, seats & outboard motor!
    const consoleB = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.72, 0.55), hullMat);
    consoleB.position.set(0, 0.85, -0.55);
    const wind = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.48, 0.08), glassM);
    wind.position.set(0, 1.30, -0.78); wind.rotation.x = -0.32;
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.03, 6, 14), drkMat);
    wheel.position.set(0, 1.05, -0.22); wheel.rotation.x = -0.4;
    const seat1 = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.34, 0.55), seatM);
    seat1.position.set(0, 0.68, 0.65);
    const seat2 = seat1.clone(); seat2.position.set(0, 0.68, -1.65);
    const motor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.85, 0.55), drkMat);
    motor.position.set(0, 0.55, 2.38);
    const prop = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.08, 8), metMat);
    prop.rotation.x = Math.PI / 2; prop.position.set(0, 0.05, 2.55);
    const navLed = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), new THREE.MeshBasicMaterial({ color: 0x4ade80 }));
    navLed.position.set(0, 1.56, -0.78);

    g.add(hull, bow, stripeL, floor, consoleB, wind, wheel, seat1, seat2, motor, prop, navLed);
    return g;
  };

  // Spawn 8 boats around the expanded 2800m island beaches (3 facing Oil Rig!) + 1 moored at Oil Rig dock!
  const boatAngles = [-0.55, -0.78, -1.05, 0.35, 1.15, 2.05, 2.85, -2.20];
  boatAngles.forEach((ang, idx) => {
    let br = 1165;
    for (let r = 1040; r <= 1340; r += 8) {
      if (getTerrainHeight(Math.cos(ang) * r, Math.sin(ang) * r) <= -0.45) { br = r + 8; break; }
    }
    const bx = Math.cos(ang) * br, bz = Math.sin(ang) * br;
    const mesh = createBoatMesh();
    mesh.position.set(bx, WATER_Y + 0.05, bz);
    mesh.rotation.y = -ang + Math.PI / 2;
    worldGroup.add(mesh);
    boats.push({ id: 'boat_' + idx, x: bx, z: bz, yaw: -ang + Math.PI / 2, speed: 0, mesh });
  });
  // Boat moored right at the redesigned Oil Rig west Boat Dock!
  {
    const bx = OIL_RIG_ZONE.x - 30.2, bz = OIL_RIG_ZONE.z + 12;
    const mesh = createBoatMesh();
    mesh.position.set(bx, WATER_Y + 0.05, bz);
    mesh.rotation.y = Math.PI * 0.75;
    worldGroup.add(mesh);
    boats.push({ id: 'boat_oilrig', x: bx, z: bz, yaw: Math.PI * 0.75, speed: 0, mesh });
  }

  // ==================== PAVED ASPHALT HIGHWAY RIBBONS (RING ROAD + CROSS HIGHWAYS WITH DASHED YELLOW LINES!) ====================
  {
    const roadTex = getTex('asphalt_road');
    const roadNorm = getNorm('asphalt_road');
    const roadMat = new THREE.MeshStandardMaterial({
      map: roadTex, normalMap: roadNorm, normalScale: new THREE.Vector2(1.0, 1.0),
      roughness: 0.84, metalness: 0.06, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
    });
    const buildRoadStrip = (pts, halfW = 5.6) => {
      if (pts.length < 2) return;
      const pos = [], uvs = [], idx = [];
      let vAcc = 0;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const prev = pts[Math.max(0, i - 1)], next = pts[Math.min(pts.length - 1, i + 1)];
        const tx = next.x - prev.x, tz = next.z - prev.z;
        const tl = Math.hypot(tx, tz) || 1;
        const nx = -tz / tl, nz = tx / tl;
        if (i > 0) vAcc += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z) / 14;
        const lx = p.x - nx * halfW, lz = p.z - nz * halfW;
        const rx = p.x + nx * halfW, rz = p.z + nz * halfW;
        const ly = Math.max(getTerrainHeight(lx, lz), getTerrainHeight(p.x, p.z) - 0.15) + 0.18;
        const ry = Math.max(getTerrainHeight(rx, rz), getTerrainHeight(p.x, p.z) - 0.15) + 0.18;
        pos.push(lx, ly, lz, rx, ry, rz);
        uvs.push(0, vAcc, 1, vAcc);
        if (i < pts.length - 1) {
          const b = i * 2;
          idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, roadMat);
      mesh.receiveShadow = true;
      worldGroup.add(mesh);
    };

    // 1. Asphalt Ring Highway (24 chunked arcs around RING_ROAD_R = 780m!)
    const ringChunks = 24, stepsPerArc = 10;
    for (let c = 0; c < ringChunks; c++) {
      const pts = [];
      for (let s = 0; s <= stepsPerArc; s++) {
        const ang = ((c * stepsPerArc + s) / (ringChunks * stepsPerArc)) * Math.PI * 2;
        const px = Math.cos(ang) * RING_ROAD_R, pz = Math.sin(ang) * RING_ROAD_R;
        pts.push({ x: px, z: pz });
      }
      buildRoadStrip(pts, 5.8);
    }
    // 2. Asphalt Cross Highways (North-South & East-West, 14 chunked segments each!)
    const crossSegs = 14, crossSpan = RING_ROAD_R * 2;
    for (let axis = 0; axis < 2; axis++) {
      for (let c = 0; c < crossSegs; c++) {
        const pts = [];
        const t0 = -RING_ROAD_R + (c / crossSegs) * crossSpan;
        const t1 = -RING_ROAD_R + ((c + 1) / crossSegs) * crossSpan;
        for (let s = 0; s <= 8; s++) {
          const v = t0 + (t1 - t0) * (s / 8);
          pts.push(axis === 0 ? { x: 0, z: v } : { x: v, z: 0 });
        }
        buildRoadStrip(pts, 5.2);
      }
    }
  }

  // ==================== 12 DRIVABLE RUST MODULAR CARS ALONG THE ASPHALT HIGHWAYS! ====================
  const cars = [];
  const carColors = [0x9a3412, 0x1e40af, 0x3f6212, 0x92400e, 0x334155, 0x7f1d1d, 0x115e59, 0x4b5563];
  const carSpots = [
    // Right near Outpost South-West Highway & along all 4 quadrants of the Asphalt Ring Road + Cross Highways!
    { x: OUTPOST_ZONE.x + 42, z: OUTPOST_ZONE.z + 52, yaw: 0.4 },
    { x: 14, z: -260, yaw: 0 },
    { x: -14, z: 280, yaw: Math.PI },
    { x: 310, z: 14, yaw: Math.PI / 2 },
    { x: -330, z: -14, yaw: -Math.PI / 2 },
    { x: Math.cos(0.45) * (RING_ROAD_R + 7), z: Math.sin(0.45) * (RING_ROAD_R + 7), yaw: -0.45 },
    { x: Math.cos(1.35) * (RING_ROAD_R + 7), z: Math.sin(1.35) * (RING_ROAD_R + 7), yaw: -1.35 },
    { x: Math.cos(2.30) * (RING_ROAD_R + 7), z: Math.sin(2.30) * (RING_ROAD_R + 7), yaw: -2.30 },
    { x: Math.cos(3.25) * (RING_ROAD_R + 7), z: Math.sin(3.25) * (RING_ROAD_R + 7), yaw: -3.25 },
    { x: Math.cos(4.15) * (RING_ROAD_R + 7), z: Math.sin(4.15) * (RING_ROAD_R + 7), yaw: -4.15 },
    { x: Math.cos(5.10) * (RING_ROAD_R + 7), z: Math.sin(5.10) * (RING_ROAD_R + 7), yaw: -5.10 },
    { x: Math.cos(5.85) * (RING_ROAD_R + 7), z: Math.sin(5.85) * (RING_ROAD_R + 7), yaw: -5.85 }
  ];
  const starterPartPool = ['car_carb_1', 'car_crank_1', 'car_piston_1', 'car_spark_1', 'car_valve_1'];
  carSpots.forEach((sp, idx) => {
    const cy = getTerrainHeight(sp.x, sp.z);
    if (cy < 1.3) return;
    const mesh = createDrivableCarMesh(carColors[idx % carColors.length], texLib);
    mesh.position.set(sp.x, cy + 0.10, sp.z);
    mesh.rotation.y = sp.yaw;
    worldGroup.add(mesh);
    // 6-slot Engine Bay & Fuel Tank: [0..4] = Engine Parts (Carb/Crank/Piston/Spark/Valve), [5] = Low Grade Fuel!
    const slots = new Array(6).fill(null);
    // Pre-install 1-2 random Tier-1 parts on roadside cars (just like real Rust!)
    const preIdx1 = idx % 5;
    slots[preIdx1] = { id: starterPartPool[preIdx1], qty: 1 };
    if (idx % 2 === 0) {
      const preIdx2 = (idx + 2) % 5;
      slots[preIdx2] = { id: starterPartPool[preIdx2], qty: 1 };
    }
    cars.push({
      id: 'car_' + idx,
      name: `Пикап Rust #${idx + 1}`,
      x: sp.x, y: cy + 0.10, z: sp.z,
      yaw: sp.yaw, speed: 0, steer: 0,
      fuelAcc: 0, hp: 500, maxHp: 500,
      headlightsOn: false,
      slots, mesh
    });
  });

  // ==================== AUTOMATIC SPATIAL CHUNKING OF ALL MONUMENTS, CARS & RESOURCE NODES (200x200m STREAMING CELLS!) ====================
  const CELL_SZ = 200;
  const keepGlobal = new Set([terrainGroup, foliageGroup, oceanMesh, cloudsGroup, ...boats.map((b) => b.mesh), ...cars.map((c) => c.mesh)]);
  const staticChunkMap = new Map();
  const tmpBox = new THREE.Box3();
  const tmpCtr = new THREE.Vector3();
  const existingChildren = [...worldGroup.children];
  for (const ch of existingChildren) {
    if (keepGlobal.has(ch)) continue;
    let cx = ch.position.x, cz = ch.position.z;
    if (cx === 0 && cz === 0) {
      tmpBox.setFromObject(ch);
      if (!tmpBox.isEmpty()) { tmpBox.getCenter(tmpCtr); cx = tmpCtr.x; cz = tmpCtr.z; }
    }
    const ix = Math.floor(cx / CELL_SZ), iz = Math.floor(cz / CELL_SZ);
    const key = ix + ',' + iz;
    let bucket = staticChunkMap.get(key);
    if (!bucket) {
      const grp = new THREE.Group();
      worldGroup.add(grp);
      bucket = { group: grp, cx: (ix + 0.5) * CELL_SZ, cz: (iz + 0.5) * CELL_SZ };
      staticChunkMap.set(key, bucket);
    }
    bucket.group.add(ch);
  }
  const staticChunks = Array.from(staticChunkMap.values());

  // Partition ALL ~700+ resource nodes (Trees, Ores, Barrels, Crates, Hemp) into 200x200m Spatial Streaming Cells!
  const nodeChunkMap = new Map();
  for (const nd of resourceNodes) {
    const ix = Math.floor(nd.x / CELL_SZ), iz = Math.floor(nd.z / CELL_SZ);
    const key = ix + ',' + iz;
    let bucket = nodeChunkMap.get(key);
    if (!bucket) {
      const grp = new THREE.Group();
      nodesGroup.add(grp);
      bucket = { key, ix, iz, group: grp, cx: (ix + 0.5) * CELL_SZ, cz: (iz + 0.5) * CELL_SZ, nodes: [] };
      nodeChunkMap.set(key, bucket);
    }
    if (nd.mesh) bucket.group.add(nd.mesh);
    bucket.nodes.push(nd);
  }
  const nodeChunks = Array.from(nodeChunkMap.values());

  return {
    oceanMesh, waterNorm, cloudsGroup, lighthouseBeam, outpostVendors, scientistSpawnPoints,
    keycardDoors, oilRigLockedCrate, oilRigBeacon, boats, cars, recyclers,
    terrainChunks, foliageChunks, staticChunks, nodeChunks, nodeChunkMap, nodeCellSize: CELL_SZ
  };
}

// ==================== SOFT SUN HALO SPRITE + DRIFTING ATMOSPHERIC PARTICLES ====================
// ==================== DETAILED 3D RAID EXPLOSIVES: UPGRADED C4, DYNAMITE BUNDLE & FLYING ROCKET ====================
export function createDetailedC4Mesh(scale = 1.0) {
  const g = new THREE.Group();
  const blockM = new THREE.MeshStandardMaterial({ color: 0xc2b280, roughness: 0.72, metalness: 0.08 });
  const strapM = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.52, metalness: 0.45 });
  const caseM  = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.76 });
  const wireR  = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 });
  const wireG  = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.4 });
  // 4 Molded C4 Plastid Bricks wrapped in 2 heavy black tactical straps!
  [-0.068, 0.068].forEach((ox) => {
    [-0.045, 0.045].forEach((oz) => {
      const br = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.082, 0.082), blockM);
      br.position.set(ox, 0, oz); br.castShadow = true; g.add(br);
    });
  });
  [-0.06, 0.06].forEach((sx) => {
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.090, 0.184), strapM);
    st.position.set(sx, 0, 0); g.add(st);
  });
  // Detonator Steel Module + Keypad + Glowing Digital Timer Screen + Blinking Armed LED + Antenna!
  const mod = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.042, 0.12), caseM);
  mod.position.set(0, 0.062, 0);
  const scrCvs = document.createElement('canvas'); scrCvs.width = 96; scrCvs.height = 48;
  const sg = scrCvs.getContext('2d');
  sg.fillStyle = '#05080f'; sg.fillRect(0, 0, 96, 48);
  sg.fillStyle = '#ef4444'; sg.font = '900 32px Consolas, monospace'; sg.textAlign = 'center'; sg.textBaseline = 'middle';
  sg.fillText('0:04', 48, 26);
  const scrTex = new THREE.CanvasTexture(scrCvs); scrTex.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.095, 0.048), new THREE.MeshBasicMaterial({ map: scrTex }));
  screen.rotation.x = -Math.PI / 2; screen.position.set(-0.015, 0.085, 0);
  const ledMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), ledMat);
  led.position.set(0.056, 0.088, -0.025);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.14, 6), caseM);
  ant.position.set(0.062, 0.145, 0.035);
  // Colored Detonator Wires arcing into plastid!
  const w1 = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0055, 6, 12, Math.PI), wireR);
  w1.position.set(-0.085, 0.055, 0.02); w1.rotation.z = 0.5;
  const w2 = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0055, 6, 12, Math.PI), wireG);
  w2.position.set(0.085, 0.055, -0.02); w2.rotation.z = -0.5;
  g.add(mod, screen, led, ant, w1, w2);
  g.scale.setScalar(scale);
  g.userData.ledMat = ledMat;
  return g;
}

export function createDynamiteBundleMesh(scale = 1.0) {
  const g = new THREE.Group();
  const stickM = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.58, metalness: 0.05 });
  const tapeM  = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.72 });
  const fuseM  = new THREE.MeshStandardMaterial({ color: 0xd6c5a3, roughness: 0.9 });
  [[0, 0], [-0.042, 0.024], [0.042, 0.024], [-0.042, -0.024], [0.042, -0.024]].forEach(([ox, oz]) => {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.24, 10), stickM);
    st.position.set(ox, 0, oz); st.castShadow = true; g.add(st);
  });
  [-0.065, 0.065].forEach((ty) => {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.028, 12), tapeM);
    band.position.y = ty; g.add(band);
  });
  const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.11, 6), fuseM);
  fuse.position.set(0.02, 0.16, 0); fuse.rotation.z = -0.35;
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  const spark = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), sparkMat);
  spark.position.set(0.045, 0.215, 0);
  g.add(fuse, spark);
  g.scale.setScalar(scale);
  g.userData.spark = spark;
  g.userData.sparkMat = sparkMat;
  return g;
}

export function createFlyingRocketMesh(mod = 'std') {
  const g = new THREE.Group();
  const tipCol = mod === 'hv' ? 0x38bdf8 : (mod === 'inc' ? 0xf97316 : 0xdc2626);
  const bodyM = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.45, metalness: 0.55 });
  const tipM  = new THREE.MeshStandardMaterial({ color: tipCol, roughness: 0.35, metalness: 0.45 });
  const finM  = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.7 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.72, 10), bodyM);
  body.rotation.x = Math.PI / 2;
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.082, 0.28, 10), tipM);
  nose.rotation.x = -Math.PI / 2; nose.position.z = -0.48;
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.52, 8), new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.88 }));
  flame.rotation.x = Math.PI / 2; flame.position.z = 0.58;
  for (let i = 0; i < 4; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.20, 0.16), finM);
    fin.rotation.z = (i * Math.PI) / 2;
    fin.position.z = 0.26;
    g.add(fin);
  }
  g.add(body, nose, flame);
  g.userData.flame = flame;
  return g;
}

export function createSunHaloSprite() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 6, 128, 128, 126);
  gr.addColorStop(0.0, 'rgba(255,255,235,1.0)');
  gr.addColorStop(0.18, 'rgba(255,244,190,0.92)');
  gr.addColorStop(0.45, 'rgba(255,212,128,0.34)');
  gr.addColorStop(1.0, 'rgba(255,180,90,0.0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  sp.scale.set(110, 110, 1);
  return sp;
}

export function createMoonSprite() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 14, 128, 128, 124);
  gr.addColorStop(0.0, 'rgba(240,248,255,1.0)');
  gr.addColorStop(0.24, 'rgba(210,232,255,0.92)');
  gr.addColorStop(0.46, 'rgba(130,180,255,0.28)');
  gr.addColorStop(1.0, 'rgba(90,140,230,0.0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  // Subtle lunar maria craters
  g.fillStyle = 'rgba(148,163,184,0.28)';
  g.beginPath(); g.arc(116, 118, 14, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(140, 134, 10, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  sp.scale.set(82, 82, 1);
  return sp;
}

export function createNightStars(count = 950) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const cols = new Float32Array(count * 3);
  const rand = mulberry32(991177);
  for (let i = 0; i < count; i++) {
    const u = rand() * Math.PI * 2;
    const v = Math.acos(0.08 + rand() * 0.92); // upper hemisphere
    const r = 1150;
    pos[i * 3]     = r * Math.sin(v) * Math.cos(u);
    pos[i * 3 + 1] = r * Math.cos(v);
    pos[i * 3 + 2] = r * Math.sin(v) * Math.sin(u);
    const tint = 0.78 + rand() * 0.22;
    cols[i * 3]     = tint;
    cols[i * 3 + 1] = tint * (0.94 + rand() * 0.06);
    cols[i * 3 + 2] = Math.min(1, tint * (0.98 + rand() * 0.12));
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const mat = new THREE.PointsMaterial({ size: 5.5, vertexColors: true, transparent: true, opacity: 0.0, fog: false, depthWrite: false });
  return new THREE.Points(geo, mat);
}

export function createAmbientParticles(count = 240) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i * 3]     = (Math.random() - 0.5) * 44;
    pos[i * 3 + 1] = Math.random() * 16;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 44;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color: 0xfff8dc, size: 0.12, transparent: true, opacity: 0.45, depthWrite: false });
  return new THREE.Points(geo, mat);
}

// ==================== VISIBLE 3D C-130 CARGO PLANE & PARACHUTE AIRDROP SUPPLY CRATE ====================
export function createCargoPlaneMesh() {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x526152, roughness: 0.52, metalness: 0.45 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.65 });
  const stripeM = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.4 });
  const glassM  = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1, metalness: 0.9 });

  // Main tubular C-130 fuselage (pointing toward -Z!)
  const fuse = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.1, 24, 14), bodyMat);
  fuse.rotation.x = Math.PI / 2; fuse.castShadow = true;
  const nose = new THREE.Mesh(new THREE.SphereGeometry(2.3, 14, 10), bodyMat);
  nose.scale.set(1, 0.95, 1.55); nose.position.set(0, -0.1, -12.0);
  const cockpit = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.1, 2.2), glassM);
  cockpit.position.set(0, 1.0, -11.4);
  const tailCone = new THREE.Mesh(new THREE.ConeGeometry(2.1, 7.5, 12), bodyMat);
  tailCone.rotation.x = Math.PI / 2; tailCone.position.set(0, 0.35, 15.6);

  // High-mounted broad transport wings + yellow wing stripes
  const wings = new THREE.Mesh(new THREE.BoxGeometry(36, 0.65, 5.2), bodyMat);
  wings.position.set(0, 1.7, -1.5); wings.castShadow = true;
  const stripeL = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.72, 5.3), stripeM);
  stripeL.position.set(-13, 1.7, -1.5);
  const stripeR = stripeL.clone(); stripeR.position.x = 13;

  // Tail fin & horizontal stabilizers
  const vTail = new THREE.Mesh(new THREE.BoxGeometry(0.55, 7.4, 4.6), bodyMat);
  vTail.position.set(0, 4.2, 14.2); vTail.rotation.x = -0.22;
  const hTail = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.45, 3.0), bodyMat);
  hTail.position.set(0, 1.6, 15.0);

  // 4 Wing-mounted turboprop engines + spinning propeller hubs!
  const props = [];
  [-11.0, -5.8, 5.8, 11.0].forEach((ex) => {
    const nac = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 3.8, 10), darkMat);
    nac.rotation.x = Math.PI / 2; nac.position.set(ex, 0.95, -3.5);
    const propGrp = new THREE.Group();
    propGrp.position.set(ex, 0.95, -5.55);
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.28, 0.10), darkMat);
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.4, 0.10), darkMat);
    propGrp.add(b1, b2);
    props.push(propGrp);
    g.add(nac, propGrp);
  });

  // Navigation wingtip lights (Red left, Green right, White strobe belly)
  const navL = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  navL.position.set(-18.0, 1.7, -1.5);
  const navR = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
  navR.position.set(18.0, 1.7, -1.5);
  const bellyStrobe = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
  bellyStrobe.position.set(0, -2.5, 0);

  g.add(fuse, nose, cockpit, tailCone, wings, stripeL, stripeR, vTail, hTail, navL, navR, bellyStrobe);
  g.userData.props = props;
  g.userData.strobe = bellyStrobe;
  return g;
}

export function createAirdropSupplyMesh(texLib) {
  const g = new THREE.Group();
  const milMat = new THREE.MeshStandardMaterial({
    map: texLib.getTex('crate_mil'), normalMap: texLib.getNorm('crate_mil'),
    color: 0x5c7238, roughness: 0.42, metalness: 0.52
  });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.72 });
  const bandMat  = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35 });

  // Heavy military airdrop supply pallet
  const pallet = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.18, 1.55), frameMat);
  pallet.position.y = 0.09; pallet.castShadow = true; pallet.receiveShadow = true;
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.58, 1.18, 1.36), milMat);
  body.position.y = 0.76; body.castShadow = true; body.receiveShadow = true;
  const strap1 = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.14, 1.42), bandMat);
  strap1.position.y = 0.76;
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), beaconMat);
  beacon.position.set(0, 1.46, 0);

  // Large Deployed Parachute Canopy + 4 Suspension Ropes (hidden once landed!)
  const chuteGrp = new THREE.Group();
  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(4.2, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
    new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.75, side: THREE.DoubleSide })
  );
  canopy.position.y = 6.6;
  const canopyBand = new THREE.Mesh(
    new THREE.SphereGeometry(4.24, 18, 8, 0, Math.PI * 2, Math.PI * 0.18, Math.PI * 0.16),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.75, side: THREE.DoubleSide })
  );
  canopyBand.position.y = 6.6;
  chuteGrp.add(canopy, canopyBand);
  const ropeMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
  [[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]].forEach(([rx, rz]) => {
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 6.2, 5), ropeMat);
    rope.position.set(rx * 0.55, 4.1, rz * 0.55);
    rope.rotation.z = rx > 0 ? -0.32 : 0.32;
    rope.rotation.x = rz > 0 ? 0.32 : -0.32;
    chuteGrp.add(rope);
  });

  // Tall Red/Orange Signal Smoke Column (visible from far across the island once landed!)
  const smokeGrp = new THREE.Group();
  const smokeMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.42, depthWrite: false });
  for (let i = 0; i < 9; i++) {
    const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.65 + i * 0.34, 1), smokeMat);
    puff.position.set(Math.sin(i * 1.1) * (0.3 + i * 0.18), 2.2 + i * 2.8, Math.cos(i * 0.9) * (0.3 + i * 0.15));
    smokeGrp.add(puff);
  }
  smokeGrp.visible = false;

  g.add(pallet, body, strap1, beacon, chuteGrp, smokeGrp);
  g.userData.chute = chuteGrp;
  g.userData.smoke = smokeGrp;
  g.userData.beaconMat = beaconMat;
  return g;
}

// ==================== REAL HAZMAT SUIT MODEL STYLING (BLUE NPC SCIENTISTS & YELLOW PLAYER HAZMAT!) ====================
function findBoneLike(root, subNames) {
  let found = null;
  const subs = subNames.map((s) => s.toLowerCase());
  root.traverse((obj) => {
    if (found) return;
    if (obj.isBone || obj.type === 'Bone') {
      const bn = (obj.name || '').toLowerCase();
      if (subs.some((k) => bn === k || bn.includes(k))) found = obj;
    }
  });
  return found;
}

export function styleHazmatRig(modelRoot, isBlueScientist = true) {
  if (!modelRoot) return;
  modelRoot.traverse((ch) => {
    if (!ch.isMesh) return;
    ch.castShadow = true;
    ch.receiveShadow = true;
    ch.frustumCulled = false;
    const nm = (ch.name || '').toLowerCase();
    const origMap = ch.material && ch.material.map ? ch.material.map : null;
    if (nm.includes('visor')) {
      ch.material = new THREE.MeshStandardMaterial({
        color: isBlueScientist ? 0x0ea5e9 : 0x1e293b,
        emissive: isBlueScientist ? 0x0369a1 : 0x090d16,
        emissiveIntensity: isBlueScientist ? 0.55 : 0.15,
        roughness: 0.08, metalness: 0.88
      });
    } else if (nm.includes('glove') || nm.includes('boot')) {
      ch.material = new THREE.MeshStandardMaterial({
        map: origMap, color: 0x334155, roughness: 0.52, metalness: 0.18
      });
    } else {
      // Main wrinkled NBC Hazmat Suit fabric (Cobalt Blue for Scientists, bright Yellow for Players!)
      ch.material = new THREE.MeshStandardMaterial({
        map: origMap,
        color: isBlueScientist ? 0x2570e8 : 0xfacc15,
        roughness: 0.44, metalness: 0.08
      });
    }
  });

  const bLArm  = findBoneLike(modelRoot, ['leftarm_09', 'leftarm']);
  const bRArm  = findBoneLike(modelRoot, ['rightarm_028', 'rightarm']);
  const bLFore = findBoneLike(modelRoot, ['leftforearm_010', 'leftforearm']);
  const bRFore = findBoneLike(modelRoot, ['rightforearm_029', 'rightforearm']);
  const bLUp   = findBoneLike(modelRoot, ['leftupleg_046', 'leftupleg']);
  const bRUp   = findBoneLike(modelRoot, ['rightupleg_050', 'rightupleg']);
  const bLLeg  = findBoneLike(modelRoot, ['leftleg_047', 'leftleg']);
  const bRLeg  = findBoneLike(modelRoot, ['rightleg_051', 'rightleg']);
  const bSpine = findBoneLike(modelRoot, ['spine2_05', 'spine2']);
  const bHandR = findBoneLike(modelRoot, ['righthand_030', 'righthand']);

  const sc = (bSpine && bSpine.position.y > 5) ? 185 : 1;

  if (isBlueScientist) {
    if (bLArm)  { bLArm.rotation.set(0.65, 0.25, 0.95); }
    if (bLFore) { bLFore.rotation.set(0.0, 0.0, 0.65); }
    if (bRArm)  { bRArm.rotation.set(0.92, -0.18, -0.95); }
    if (bRFore) { bRFore.rotation.set(0.0, 0.0, -0.45); }
  } else {
    if (bLArm)  { bLArm.rotation.set(0.08, 0.0, 1.18); }
    if (bLFore) { bLFore.rotation.set(0.0, 0.0, 0.14); }
    if (bRArm)  { bRArm.rotation.set(0.08, 0.0, -1.18); }
    if (bRFore) { bRFore.rotation.set(0.0, 0.0, -0.14); }
  }

  // Dual Oxygen Tanks mounted neatly on back (Spine2)!
  if (bSpine) {
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.65 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: isBlueScientist ? 0x38bdf8 : 0xfacc15, roughness: 0.35 });
    const pack = new THREE.Group();
    [-0.075, 0.075].forEach((tx) => {
      const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.058 * sc, 0.24 * sc, 6, 10), darkMat);
      tank.position.set(tx * sc, 0.06 * sc, -0.16 * sc);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.061 * sc, 0.061 * sc, 0.035 * sc, 10), stripeMat);
      band.position.set(tx * sc, 0.12 * sc, -0.16 * sc);
      pack.add(tank, band);
    });
    bSpine.add(pack);
  }

  // Tactical Rifle held by NPC Scientist!
  if (isBlueScientist && bHandR) {
    const gunMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.35, metalness: 0.72 });
    const gun = new THREE.Group();
    const rec = new THREE.Mesh(new THREE.BoxGeometry(0.055 * sc, 0.10 * sc, 0.52 * sc), gunMat);
    rec.position.set(0, 0.08 * sc, 0.18 * sc);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.015 * sc, 0.015 * sc, 0.36 * sc, 8), gunMat);
    bar.rotation.x = Math.PI / 2; bar.position.set(0, 0.10 * sc, 0.54 * sc);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.04 * sc, 0.16 * sc, 0.08 * sc), gunMat);
    mag.position.set(0, -0.02 * sc, 0.24 * sc); mag.rotation.x = 0.22;
    gun.add(rec, bar, mag);
    bHandR.add(gun);
  }

  modelRoot.userData.hazBones = {
    bLUp, bRUp, bLLeg, bRLeg, bLArm, bRArm,
    lUpBaseX: bLUp ? bLUp.rotation.x : 0,
    rUpBaseX: bRUp ? bRUp.rotation.x : 0,
    lLegBaseX: bLLeg ? bLLeg.rotation.x : 0,
    rLegBaseX: bRLeg ? bRLeg.rotation.x : 0
  };
}

export function styleScientistModel(modelRoot, texLib) {
  if (!modelRoot) return;
  modelRoot.traverse((ch) => {
    if (!ch.isMesh) return;
    ch.castShadow = true;
    ch.receiveShadow = true;
    ch.frustumCulled = false;
    const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
    const upgraded = mats.map((m) => {
      if (!m) return m;
      const mn = (m.name || ch.name || '').toLowerCase();
      if (mn.includes('glass') || mn.includes('visor') || mn.includes('goggle')) {
        return new THREE.MeshStandardMaterial({
          color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 0.95,
          roughness: 0.08, metalness: 0.90, envMapIntensity: 1.7
        });
      }
      const nm = m.clone();
      // Authentic Rust Cobalt-Blue Hazmat Scientist tint preserving detailed gas-mask, hood, straps & tactical rig!
      nm.color = new THREE.Color(0x4b93ff);
      if (nm.emissive) { nm.emissive = new THREE.Color(0x0a1e42); nm.emissiveIntensity = 0.28; }
      if (nm.roughness !== undefined) nm.roughness = 0.44;
      if (nm.metalness !== undefined) nm.metalness = 0.16;
      if (nm.envMapIntensity !== undefined) nm.envMapIntensity = 1.35;
      return nm;
    });
    ch.material = Array.isArray(ch.material) ? upgraded : upgraded[0];
  });

  // Mount Dual Scientist Oxygen Tanks + Hazmat Radio Pack on back (model local +Z is forward, so back is -Z)
  const packWrap = new THREE.Group();
  packWrap.position.set(0, 1.24, -0.21);
  const tankM = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.34, metalness: 0.75 });
  const cyanM = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const frameM = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55, metalness: 0.45 });
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.06), frameM);
  plate.position.set(0, 0.02, 0.03);
  packWrap.add(plate);
  [-0.082, 0.082].forEach((tx) => {
    const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.30, 6, 10), tankM);
    tank.position.set(tx, 0.02, -0.02); tank.castShadow = true;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.045, 10), cyanM);
    band.position.set(tx, 0.10, -0.02);
    const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.055, 8), frameM);
    valve.position.set(tx, 0.22, -0.02);
    packWrap.add(tank, band, valve);
  });
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.010, 0.42, 6), frameM);
  ant.position.set(-0.11, 0.36, 0);
  const antLed = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), cyanM);
  antLed.position.set(-0.11, 0.57, 0);
  packWrap.add(ant, antLed);
  modelRoot.add(packWrap);

  // Mount Tactical Scientist MP5 Submachine Gun in forward ready pose (model local +Z forward, right side is -X)
  const gunWrap = new THREE.Group();
  gunWrap.position.set(-0.15, 1.28, 0.38);
  const gM = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.30, metalness: 0.80 });
  const gripM = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.72, metalness: 0.22 });
  const rec = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.095, 0.44), gM);
  rec.castShadow = true;
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.26, 8), gM);
  bar.rotation.x = Math.PI / 2; bar.position.set(0, 0.012, 0.33);
  const sup = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.14, 8), gripM);
  sup.rotation.x = Math.PI / 2; sup.position.set(0, 0.012, 0.46);
  const mag = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.18, 0.052), gM);
  mag.position.set(0, -0.10, 0.09); mag.rotation.x = 0.24;
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.082, 0.22), gripM);
  stock.position.set(0, -0.01, -0.30);
  const laser = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), cyanM);
  laser.position.set(0.028, 0.02, 0.24);
  gunWrap.add(rec, bar, sup, mag, stock, laser);
  modelRoot.add(gunWrap);
}

// ==================== WORLD-ALIGNED ANATOMICAL 3D CLOTHING & ARMOR (100% VISIBLE & UPRIGHT ON ALL RIGS!) ====================
function findRigBone(root, names) {
  let found = null;
  const lower = names.map((n) => n.toLowerCase());
  root.traverse((obj) => {
    if (found) return;
    if (obj.isBone || obj.type === 'Bone') {
      const bn = (obj.name || '').toLowerCase();
      if (lower.includes(bn)) found = obj;
    }
  });
  return found;
}

export function mountArmorOnCharacter(modelRoot, armorSlots, texLib) {
  if (!modelRoot) return;
  const s = armorSlots || {};

  // Clean previous mounted armor nodes & restore original materials
  const toRemove = [];
  modelRoot.traverse((ch) => {
    if (ch.userData && ch.userData.isArmorMount) toRemove.push(ch);
    if (ch.isMesh && ch.userData.origMaterial) {
      ch.material = ch.userData.origMaterial;
    }
  });
  toRemove.forEach((n) => n.parent && n.parent.remove(n));

  if (modelRoot.userData && modelRoot.userData.isRealHazmat) return;

  modelRoot.updateMatrixWorld(true);
  const rootQuat = new THREE.Quaternion();
  modelRoot.getWorldQuaternion(rootQuat);

  const metTex = texLib ? texLib.getTex('metal') : null;
  const metNorm = texLib ? texLib.getNorm('metal') : null;
  const hqmTex = texLib ? texLib.getTex('hqm_armor') : null;
  const hqmNorm = texLib ? texLib.getNorm('hqm_armor') : null;
  const wdTex  = texLib ? texLib.getTex('wood') : null;
  const wdNorm = texLib ? texLib.getNorm('wood') : null;
  const hazTex   = texLib ? texLib.getTex('hazmat_suit') : null;
  const camoTex  = texLib ? texLib.getTex('desert_camo') : null;
  const camoNorm = texLib ? texLib.getNorm('desert_camo') : null;

  const matWood    = new THREE.MeshStandardMaterial({ map: wdTex, normalMap: wdNorm, normalScale: new THREE.Vector2(1.2, 1.2), color: 0xb67b40, roughness: 0.78 });
  const matBurlap  = new THREE.MeshStandardMaterial({ color: 0xd9c39a, roughness: 0.92 });
  const matLeather = new THREE.MeshStandardMaterial({ color: 0x6b3a1c, roughness: 0.62, metalness: 0.06 });
  const matSteel   = new THREE.MeshStandardMaterial({ map: hqmTex || metTex, normalMap: hqmNorm || metNorm, normalScale: new THREE.Vector2(1.1, 1.1), color: 0xaab7c4, roughness: 0.24, metalness: 0.88, envMapIntensity: 1.55 });
  const matDark    = new THREE.MeshStandardMaterial({ color: 0x1a2230, roughness: 0.42, metalness: 0.58, envMapIntensity: 1.15 });
  const matYellow  = new THREE.MeshStandardMaterial({ map: metTex, color: 0xfacc15, roughness: 0.34, metalness: 0.32, envMapIntensity: 1.25 });
  const matRed     = new THREE.MeshStandardMaterial({ map: metTex, color: 0xdc2626, roughness: 0.36, metalness: 0.36, envMapIntensity: 1.2 });
  const matBrass   = new THREE.MeshStandardMaterial({ color: 0xd99b26, roughness: 0.28, metalness: 0.88, envMapIntensity: 1.4 });
  const matCamo    = new THREE.MeshStandardMaterial({ map: camoTex, normalMap: camoNorm, normalScale: new THREE.Vector2(0.85, 0.85), roughness: 0.82, metalness: 0.04 });
  const matCoyote  = new THREE.MeshStandardMaterial({ map: camoTex, normalMap: camoNorm, normalScale: new THREE.Vector2(1.0, 1.0), color: 0xb59c6c, roughness: 0.68, metalness: 0.14 });
  const matOlive   = new THREE.MeshStandardMaterial({ color: 0x4b5320, roughness: 0.58, metalness: 0.18 });
  const matTanTrim = new THREE.MeshStandardMaterial({ color: 0x6b5a3e, roughness: 0.52, metalness: 0.22 });
  const matHaz     = new THREE.MeshStandardMaterial({ map: hazTex, color: 0xfacc15, roughness: 0.36, metalness: 0.10 });
  const matVisor   = new THREE.MeshStandardMaterial({ color: 0x07101f, roughness: 0.06, metalness: 0.92, envMapIntensity: 1.8 });

  const enableArmorShadows = (rootObj) => {
    rootObj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  };

  const bHead   = findRigBone(modelRoot, ['head']);
  const bChest  = findRigBone(modelRoot, ['spine_03', 'chest', 'spine_02', 'spine']);
  const bPelvis = findRigBone(modelRoot, ['pelvis', 'hips']);
  const bClavL  = findRigBone(modelRoot, ['clavicle_l', 'shoulder.l', 'upperarm_l', 'upperarm.l']);
  const bClavR  = findRigBone(modelRoot, ['clavicle_r', 'shoulder.r', 'upperarm_r', 'upperarm.r']);
  const bArmL   = findRigBone(modelRoot, ['upperarm_l', 'upperarm.l']);
  const bArmR   = findRigBone(modelRoot, ['upperarm_r', 'upperarm.r']);
  const bThighL = findRigBone(modelRoot, ['thigh_l', 'thigh.l', 'upperleg.l', 'upperleg_l']);
  const bThighR = findRigBone(modelRoot, ['thigh_r', 'thigh.r', 'upperleg.r', 'upperleg_r']);
  const bShinL  = findRigBone(modelRoot, ['shin_l', 'shin.l', 'lowerleg.l', 'calf_l']);
  const bShinR  = findRigBone(modelRoot, ['shin_r', 'shin.r', 'lowerleg.r', 'calf_r']);
  const bFootL  = findRigBone(modelRoot, ['foot_l', 'foot.l']);
  const bFootR  = findRigBone(modelRoot, ['foot_r', 'foot.r']);
  const bHandL  = findRigBone(modelRoot, ['hand_l', 'hand.l']);
  const bHandR  = findRigBone(modelRoot, ['hand_r', 'hand.r']);

  const attachUpright = (bone, obj, fallbackPos = [0, 0, 0]) => {
    enableArmorShadows(obj);
    const wrap = new THREE.Group();
    wrap.userData.isArmorMount = true;
    wrap.add(obj);
    if (bone) {
      const bq = new THREE.Quaternion();
      bone.getWorldQuaternion(bq);
      wrap.quaternion.copy(bq).invert().multiply(rootQuat);
      bone.add(wrap);
    } else {
      wrap.position.set(fallbackPos[0], fallbackPos[1], fallbackPos[2]);
      modelRoot.add(wrap);
    }
  };
  const attachLimb = (bone, obj, fallbackPos = [0, 0, 0]) => {
    enableArmorShadows(obj);
    obj.userData.isArmorMount = true;
    if (bone) bone.add(obj);
    else { obj.position.set(fallbackPos[0], fallbackPos[1], fallbackPos[2]); modelRoot.add(obj); }
  };

  if (s.suit && s.suit.id === 'hazmat') {
    modelRoot.traverse((ch) => {
      if (ch.isMesh && !ch.userData.isArmorMount) {
        if (!ch.userData.origMaterial) ch.userData.origMaterial = ch.material;
        ch.material = matHaz;
      }
    });
    return;
  }

  // ==================== 1. HEAD ARMOR ====================
  const headId = s.head?.id;
  if (headId === 'burlap_headwrap') {
    const hd = new THREE.Group();
    const wrapPts = [
      new THREE.Vector2(0.140, -0.02), new THREE.Vector2(0.168, 0.06),
      new THREE.Vector2(0.172, 0.16),  new THREE.Vector2(0.140, 0.24), new THREE.Vector2(0.0, 0.265)
    ];
    const wrap = new THREE.Mesh(new THREE.LatheGeometry(wrapPts, 18), matBurlap);
    const eyeOpening = new THREE.Mesh(new THREE.CylinderGeometry(0.174, 0.174, 0.055, 16, 1, true, -0.72, 1.44), matVisor);
    eyeOpening.position.set(0, 0.145, 0.008);
    const knot = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.020, 8, 18), matLeather);
    knot.rotation.x = Math.PI / 2; knot.position.set(0, 0.02, 0);
    hd.add(wrap, eyeOpening, knot);
    attachUpright(bHead, hd, [0, 1.56, 0]);
  } else if (headId === 'wood_helmet') {
    const hd = new THREE.Group();
    const domePts = [
      new THREE.Vector2(0.168, 0.02), new THREE.Vector2(0.176, 0.14),
      new THREE.Vector2(0.148, 0.23), new THREE.Vector2(0.08, 0.27), new THREE.Vector2(0.0, 0.28)
    ];
    const dome = new THREE.Mesh(new THREE.LatheGeometry(domePts, 14), matWood);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.172, 0.016, 8, 18), matDark);
    rim.rotation.x = Math.PI / 2; rim.position.set(0, 0.05, 0);
    const slit = new THREE.Mesh(new THREE.CylinderGeometry(0.178, 0.178, 0.048, 14, 1, true, -0.75, 1.5), matVisor);
    slit.position.set(0, 0.14, 0.008);
    hd.add(dome, rim, slit);
    attachUpright(bHead, hd, [0, 1.56, 0]);
  } else if (headId === 'coffee_helmet') {
    const hd = new THREE.Group();
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.172, 0.26, 20, 1, false), matSteel);
    shell.position.set(0, 0.14, 0);
    const topLip = new THREE.Mesh(new THREE.TorusGeometry(0.168, 0.016, 8, 20), matSteel);
    topLip.rotation.x = Math.PI / 2; topLip.position.set(0, 0.27, 0);
    const paintBand = new THREE.Mesh(new THREE.CylinderGeometry(0.174, 0.174, 0.048, 20, 1, true), matRed);
    paintBand.position.set(0, 0.065, 0);
    const slit = new THREE.Mesh(new THREE.CylinderGeometry(0.176, 0.176, 0.048, 16, 1, true, -0.72, 1.44), matVisor);
    slit.position.set(0, 0.15, 0.004);
    const noseBar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.065, 8), matSteel);
    noseBar.position.set(0, 0.15, 0.178);
    hd.add(shell, topLip, paintBand, slit, noseBar);
    attachUpright(bHead, hd, [0, 1.56, 0]);
  } else if (headId === 'metal_facemask') {
    const hd = new THREE.Group();
    // Forged Steel Rust Metal Facemask: sculpted face shield + brow plate + cheek guards + brass rivets + leather harness!
    const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.172, 0.152, 0.25, 22, 1, true, -1.18, 2.36), matSteel);
    shield.position.set(0, 0.13, 0.018);
    const chinGuard = new THREE.Mesh(new THREE.CylinderGeometry(0.152, 0.118, 0.065, 18, 1, true, -0.88, 1.76), matDark);
    chinGuard.position.set(0, -0.015, 0.018);
    const browRidge = new THREE.Mesh(new THREE.TorusGeometry(0.174, 0.022, 8, 20, 2.2), matDark);
    browRidge.rotation.x = Math.PI / 2; browRidge.rotation.z = Math.PI / 2 - 1.1; browRidge.position.set(0, 0.23, 0.020);
    const crownCap = new THREE.Mesh(new THREE.SphereGeometry(0.168, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), matLeather);
    crownCap.position.set(0, 0.155, 0);
    const backPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.164, 0.154, 0.18, 16, 1, true, Math.PI - 0.9, 1.8), matDark);
    backPlate.position.set(0, 0.13, -0.008);
    const eyeSlit = new THREE.Mesh(new THREE.CylinderGeometry(0.176, 0.176, 0.044, 16, 1, true, -0.74, 1.48), matVisor);
    eyeSlit.position.set(0, 0.155, 0.020);
    const noseBridge = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.075, 0.032), matSteel);
    noseBridge.position.set(0, 0.150, 0.184);
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.166, 0.018, 6, 20), matLeather);
    strap.rotation.x = Math.PI / 2; strap.position.set(0, 0.13, 0);
    // Brass rivets on temples & jaw!
    [[-0.125, 0.20, 0.12], [0.125, 0.20, 0.12], [-0.115, 0.06, 0.12], [0.115, 0.06, 0.12]].forEach(([rx, ry, rz]) => {
      const rv = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 6), matBrass);
      rv.position.set(rx, ry, rz); hd.add(rv);
    });
    hd.add(shield, chinGuard, browRidge, crownCap, backPlate, eyeSlit, noseBridge, strap);
    attachUpright(bHead, hd, [0, 1.56, 0]);
  } else if (headId === 'kevlar_helmet') {
    // MILITARY TACTICAL FAST HELMET (DESERT CAMO COVER + BALLISTIC GOGGLES + SIDE ARC RAILS + NVG SHROUD + COMMS HEADSET!)
    const hd = new THREE.Group();
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.180, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.60), matCamo);
    dome.position.set(0, 0.145, 0);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.178, 0.012, 8, 22), matOlive);
    rim.rotation.x = Math.PI / 2; rim.position.set(0, 0.095, 0);
    // Side ARC accessory rails + tactical comms headset cups
    [-0.172, 0.172].forEach((sx) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.036, 0.14), matTanTrim);
      rail.position.set(sx, 0.135, 0.01); hd.add(rail);
      const earCup = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.046, 0.034, 12), matOlive);
      earCup.rotation.z = Math.PI / 2; earCup.position.set(sx * 1.04, 0.065, -0.01); hd.add(earCup);
    });
    // Ballistic desert tactical goggles + strap
    const goggleFrame = new THREE.Mesh(new THREE.CylinderGeometry(0.184, 0.182, 0.072, 18, 1, true, -0.82, 1.64), matTanTrim);
    goggleFrame.position.set(0, 0.145, 0.014);
    const goggleLens = new THREE.Mesh(new THREE.CylinderGeometry(0.186, 0.184, 0.052, 18, 1, true, -0.74, 1.48), matVisor);
    goggleLens.position.set(0, 0.145, 0.016);
    const nvgMount = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.052, 0.044), matOlive);
    nvgMount.position.set(0, 0.222, 0.155);
    const chinStrap = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.013, 6, 18), matTanTrim);
    chinStrap.rotation.x = Math.PI / 2; chinStrap.position.set(0, 0.02, 0.01);
    hd.add(dome, rim, goggleFrame, goggleLens, nvgMount, chinStrap);
    attachUpright(bHead, hd, [0, 1.56, 0]);
  }

  // ==================== 1.5 UNDER-SHIRT LAYER (DESERT CAMO SHIRT / BURLAP SHIRT — WORN UNDER VESTS!) ====================
  const shirtId = s.shirt?.id || (s.chest?.id === 'burlap_shirt' ? 'burlap_shirt' : null);
  if (shirtId === 'mil_shirt') {
    const sh = new THREE.Group();
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.244, 0.234, 0.50, 20), matCamo);
    torso.scale.set(1.06, 1, 0.84); torso.position.set(0, -0.02, 0.01);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.162, 0.030, 8, 18), matCoyote);
    collar.rotation.x = Math.PI / 2; collar.position.set(0, 0.23, 0.01);
    sh.add(torso, collar);
    attachUpright(bChest, sh, [0, 1.24, 0]);
    [bArmL, bArmR].forEach((bA, i) => {
      const grp = new THREE.Group();
      const slv = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.080, 0.34, 14), matCamo);
      slv.position.set(0, 0.15, 0);
      const patch = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.075, 0.02), matOlive);
      patch.position.set(i === 0 ? 0.088 : -0.088, 0.10, 0);
      grp.add(slv, patch);
      attachLimb(bA, grp, [i === 0 ? 0.28 : -0.28, 1.24, 0]);
    });
  } else if (shirtId === 'burlap_shirt') {
    const ch = new THREE.Group();
    const tunic = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.235, 0.50, 20), matBurlap);
    tunic.scale.set(1.06, 1, 0.84); tunic.position.set(0, -0.02, 0.01);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.028, 8, 18), matLeather);
    collar.rotation.x = Math.PI / 2; collar.position.set(0, 0.23, 0.01);
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.238, 0.022, 6, 20), matLeather);
    belt.rotation.x = Math.PI / 2; belt.scale.set(1.06, 0.85, 1); belt.position.set(0, -0.18, 0.01);
    ch.add(tunic, collar, belt);
    attachUpright(bChest, ch, [0, 1.24, 0]);
    [bArmL, bArmR].forEach((bA, i) => {
      const slv = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.082, 0.26, 12), matBurlap);
      slv.position.set(0, 0.13, 0);
      attachLimb(bA, slv, [i === 0 ? 0.28 : -0.28, 1.24, 0]);
    });
  }

  // ==================== 2. CHEST ARMOR & PLATE CARRIERS ====================
  const chestId = s.chest?.id;
  if (chestId === 'leather_poncho') {
    const ch = new THREE.Group();
    const drape = new THREE.Mesh(new THREE.ConeGeometry(0.37, 0.52, 14, 1, true), matLeather);
    drape.position.set(0, 0.04, 0.01); drape.scale.set(1.06, 1, 0.86);
    const trim = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.026, 8, 18), matBurlap);
    trim.rotation.x = Math.PI / 2; trim.position.set(0, 0.23, 0.01);
    ch.add(drape, trim);
    attachUpright(bChest, ch, [0, 1.24, 0]);
  } else if (chestId === 'wood_chest') {
    const ch = new THREE.Group();
    const cuirass = new THREE.Mesh(new THREE.CylinderGeometry(0.252, 0.238, 0.48, 14), matWood);
    cuirass.scale.set(1.06, 1, 0.86); cuirass.position.set(0, -0.02, 0.01);
    [-0.14, 0.02, 0.16].forEach((ry) => {
      const rope = new THREE.Mesh(new THREE.TorusGeometry(0.250, 0.018, 6, 18), matLeather);
      rope.rotation.x = Math.PI / 2; rope.scale.set(1.08, 0.88, 1); rope.position.set(0, ry, 0.01);
      ch.add(rope);
    });
    ch.add(cuirass);
    attachUpright(bChest, ch, [0, 1.24, 0]);
  } else if (chestId === 'roadsign_jacket') {
    const ch = new THREE.Group();
    const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.254, 0.238, 0.50, 22), matDark);
    vest.scale.set(1.07, 1, 0.87); vest.position.set(0, -0.02, 0.01);
    const fPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.238, 0.224, 0.32, 20, 1, true, -0.84, 1.68), matYellow);
    fPlate.scale.set(1.16, 1, 0.99); fPlate.position.set(0, 0.03, 0.025);
    const fTrimTop = new THREE.Mesh(new THREE.CylinderGeometry(0.242, 0.240, 0.034, 20, 1, true, -0.84, 1.68), matDark);
    fTrimTop.scale.set(1.16, 1, 0.99); fTrimTop.position.set(0, 0.175, 0.025);
    const fTrimBot = fTrimTop.clone(); fTrimBot.position.y = -0.115;
    // Center warning diamond emblem & leather shoulder straps!
    const emblem = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.025), matDark);
    emblem.rotation.z = Math.PI / 4; emblem.position.set(0, 0.03, 0.255);
    const bPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.238, 0.224, 0.32, 20, 1, true, Math.PI - 0.84, 1.68), matRed);
    bPlate.scale.set(1.16, 1, 0.99); bPlate.position.set(0, 0.03, -0.015);
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.248, 0.026, 8, 22), matLeather);
    belt.rotation.x = Math.PI / 2; belt.scale.set(1.08, 0.88, 1); belt.position.set(0, -0.20, 0.01);
    ch.add(vest, fPlate, fTrimTop, fTrimBot, emblem, bPlate, belt);
    attachUpright(bChest, ch, [0, 1.24, 0]);
    // Roadsign shoulder plates!
    [bClavL, bClavR].forEach((bCl, idx) => {
      const pGrp = new THREE.Group();
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.045, 0.18), idx === 0 ? matYellow : matRed);
      pad.position.set(idx === 0 ? 0.16 : -0.16, 0.08, 0);
      pad.rotation.z = idx === 0 ? -0.32 : 0.32;
      pGrp.add(pad);
      attachUpright(bCl || bChest, pGrp, [idx === 0 ? 0.25 : -0.25, 1.40, 0]);
    });
  } else if (chestId === 'metal_chest') {
    const ch = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.258, 0.240, 0.52, 22), matDark);
    base.scale.set(1.08, 1, 0.88); base.position.set(0, -0.02, 0.01);
    const frontArc = new THREE.Mesh(new THREE.CylinderGeometry(0.246, 0.226, 0.40, 22, 1, true, -1.04, 2.08), matSteel);
    frontArc.scale.set(1.15, 1, 0.99); frontArc.position.set(0, 0.02, 0.028);
    const pecPlate = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.16, 0.055), matSteel);
    pecPlate.position.set(0, 0.10, 0.242);
    const backArc = new THREE.Mesh(new THREE.CylinderGeometry(0.246, 0.226, 0.40, 22, 1, true, Math.PI - 1.04, 2.08), matSteel);
    backArc.scale.set(1.15, 1, 0.99); backArc.position.set(0, 0.02, -0.018);
    const gorget = new THREE.Mesh(new THREE.TorusGeometry(0.178, 0.032, 10, 20), matSteel);
    gorget.rotation.x = Math.PI / 2; gorget.scale.set(1.14, 0.90, 1); gorget.position.set(0, 0.23, 0.01);
    // Tactical ammo pouches & buckled belt at waist!
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.252, 0.028, 8, 22), matLeather);
    belt.rotation.x = Math.PI / 2; belt.scale.set(1.08, 0.90, 1); belt.position.set(0, -0.20, 0.01);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.04), matBrass);
    buckle.position.set(0, -0.20, 0.248);
    [-0.14, 0.14].forEach((px) => {
      const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.11, 0.065), matDark);
      pouch.position.set(px, -0.17, 0.235); ch.add(pouch);
    });
    ch.add(base, frontArc, pecPlate, backArc, gorget, belt, buckle);
    attachUpright(bChest, ch, [0, 1.24, 0]);

    [bClavL, bClavR].forEach((bCl, idx) => {
      const pGrp = new THREE.Group();
      const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.148, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58), matSteel);
      pauldron.scale.set(1.14, 1.08, 1.08);
      pauldron.position.set(idx === 0 ? 0.17 : -0.17, 0.05, 0);
      pauldron.rotation.z = idx === 0 ? -0.35 : 0.35;
      const trim = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.016, 6, 18), matDark);
      trim.rotation.x = Math.PI / 2; trim.position.copy(pauldron.position); trim.position.y -= 0.01;
      pGrp.add(pauldron, trim);
      attachUpright(bCl || bChest, pGrp, [idx === 0 ? 0.27 : -0.27, 1.40, 0]);
    });
  } else if (chestId === 'kevlar_vest') {
    // MILITARY TACTICAL PLATE CARRIER (COYOTE TAN + OLIVE MOLLE + 3 RIFLE MAG POUCHES + RADIO & ANTENNA + SHOULDER PADS!)
    const ch = new THREE.Group();
    const carrier = new THREE.Mesh(new THREE.CylinderGeometry(0.262, 0.244, 0.50, 22), matCoyote);
    carrier.scale.set(1.08, 1, 0.89); carrier.position.set(0, -0.01, 0.01);
    const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.068), matTanTrim);
    frontPlate.position.set(0, 0.05, 0.236);
    const backPlate = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.068), matTanTrim);
    backPlate.position.set(0, 0.05, -0.215);
    // Olive MOLLE webbing strips across chest
    [0.14, 0.08, 0.02].forEach((my) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.022, 0.018), matOlive);
      strip.position.set(0, my, 0.272); ch.add(strip);
    });
    // Tactical Radio + Whip Antenna on left shoulder!
    const radio = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.11, 0.045), matDark);
    radio.position.set(-0.14, 0.14, 0.255);
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.005, 0.24, 6), matDark);
    ant.position.set(-0.155, 0.29, 0.252);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.182, 0.032, 10, 20), matOlive);
    collar.rotation.x = Math.PI / 2; collar.scale.set(1.14, 0.90, 1); collar.position.set(0, 0.235, 0.01);
    // 3 Front Tactical Mag Pouches + Duty Belt!
    [-0.105, 0, 0.105].forEach((px) => {
      const magP = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.14, 0.072), matCoyote);
      magP.position.set(px, -0.10, 0.258); ch.add(magP);
    });
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.256, 0.030, 8, 22), matOlive);
    belt.rotation.x = Math.PI / 2; belt.scale.set(1.09, 0.91, 1); belt.position.set(0, -0.21, 0.01);
    ch.add(carrier, frontPlate, backPlate, radio, ant, collar, belt);
    attachUpright(bChest, ch, [0, 1.24, 0]);
    [bClavL, bClavR].forEach((bCl, idx) => {
      const pGrp = new THREE.Group();
      const pad = new THREE.Mesh(new THREE.SphereGeometry(0.146, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), matCoyote);
      pad.scale.set(1.14, 1.06, 1.06);
      pad.position.set(idx === 0 ? 0.175 : -0.175, 0.05, 0);
      pad.rotation.z = idx === 0 ? -0.35 : 0.35;
      const trim = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.014, 6, 18), matOlive);
      trim.rotation.x = Math.PI / 2; trim.position.copy(pad.position); trim.position.y -= 0.012;
      pGrp.add(pad, trim);
      attachUpright(bCl || bChest, pGrp, [idx === 0 ? 0.27 : -0.27, 1.40, 0]);
    });
  }

  // ==================== 3. LEGS / ROADSIGN KILT (+ KNEE PADS!) & BURLAP PANTS ====================
  const legsId = s.legs?.id;
  if (legsId === 'roadsign_kilt') {
    const kl = new THREE.Group();
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.246, 0.030, 8, 22), matLeather);
    belt.rotation.x = Math.PI / 2; belt.scale.set(1.08, 0.88, 1); belt.position.set(0, 0.05, 0.01);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.055, 0.04), matBrass);
    buckle.position.set(0, 0.05, 0.235);
    kl.add(belt, buckle);
    const tassetMats = [matYellow, matRed, matSteel, matYellow, matSteel, matRed];
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.256, 0.285, 0.34, 12, 1, true, ang - 0.39, 0.78), tassetMats[i]);
      plate.scale.set(1.09, 1, 0.89);
      plate.position.set(0, -0.14, 0.01);
      kl.add(plate);
    }
    attachUpright(bPelvis, kl, [0, 0.90, 0]);
    // Armored Steel Knee Pads on both Shins!
    [bShinL, bShinR].forEach((bSh, i) => {
      const kp = new THREE.Group();
      const pad = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10, 0, Math.PI), matSteel);
      pad.scale.set(1.0, 1.15, 0.65); pad.position.set(0, 0.04, 0.075);
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.014, 6, 14), matDark);
      strap.rotation.x = Math.PI / 2; strap.position.set(0, 0.04, 0);
      kp.add(pad, strap);
      attachLimb(bSh, kp, [i === 0 ? 0.11 : -0.11, 0.48, 0.06]);
    });
  } else if (legsId === 'burlap_pants') {
    const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.236, 0.242, 0.22, 18), matBurlap);
    waist.scale.set(1.06, 1, 0.86); waist.position.set(0, -0.02, 0.01);
    attachUpright(bPelvis, waist, [0, 0.90, 0]);
    [bThighL, bThighR].forEach((bTh, i) => {
      const slv = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.106, 0.38, 14), matBurlap);
      slv.position.set(0, 0.18, 0);
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.014, 6, 14), matLeather);
      strap.rotation.x = Math.PI / 2; strap.position.set(0, 0.34, 0);
      const grp = new THREE.Group(); grp.add(slv, strap);
      attachLimb(bTh, grp, [i === 0 ? 0.11 : -0.11, 0.66, 0]);
    });
    [bShinL, bShinR].forEach((bSh, i) => {
      const slv = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.086, 0.34, 14), matBurlap);
      slv.position.set(0, 0.17, 0);
      attachLimb(bSh, slv, [i === 0 ? 0.11 : -0.11, 0.32, 0]);
    });
  } else if (legsId === 'kevlar_pants') {
    // MILITARY DESERT CAMO COMBAT PANTS + CARGO POCKETS + TACTICAL KNEE PADS!
    const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.244, 0.248, 0.24, 20), matCamo);
    waist.scale.set(1.08, 1, 0.88); waist.position.set(0, -0.02, 0.01);
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.246, 0.026, 8, 22), matOlive);
    belt.rotation.x = Math.PI / 2; belt.scale.set(1.08, 0.89, 1); belt.position.set(0, 0.05, 0.01);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.04), matBrass);
    buckle.position.set(0, 0.05, 0.23);
    const wg = new THREE.Group(); wg.add(waist, belt, buckle);
    attachUpright(bPelvis, wg, [0, 0.90, 0]);
    [bThighL, bThighR].forEach((bTh, i) => {
      const grp = new THREE.Group();
      const slv = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.110, 0.39, 14), matCamo);
      slv.position.set(0, 0.18, 0);
      const cargoPocket = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.18, 0.13), matCoyote);
      cargoPocket.position.set(i === 0 ? 0.115 : -0.115, 0.19, 0.02);
      grp.add(slv, cargoPocket);
      attachLimb(bTh, grp, [i === 0 ? 0.11 : -0.11, 0.66, 0]);
    });
    [bShinL, bShinR].forEach((bSh, i) => {
      const grp = new THREE.Group();
      const slv = new THREE.Mesh(new THREE.CylinderGeometry(0.106, 0.090, 0.35, 14), matCamo);
      slv.position.set(0, 0.17, 0);
      const knee = new THREE.Mesh(new THREE.SphereGeometry(0.092, 12, 10, 0, Math.PI), matTanTrim);
      knee.scale.set(1.02, 1.18, 0.68); knee.position.set(0, 0.05, 0.078);
      grp.add(slv, knee);
      attachLimb(bSh, grp, [i === 0 ? 0.11 : -0.11, 0.32, 0]);
    });
  }

  // ==================== 4. BOOTS (LEATHER & DESERT TACTICAL COMBAT BOOTS!) ====================
  if (s.feet?.id === 'boots' || s.feet?.id === 'kevlar_boots') {
    const isMil = s.feet.id === 'kevlar_boots';
    const bMat = isMil ? matCoyote : matLeather;
    const sMat = isMil ? matTanTrim : matDark;
    [bFootL, bFootR].forEach((bFt, i) => {
      const bt = new THREE.Group();
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.082, 0.20, 14), bMat);
      cuff.position.set(0, 0.06, -0.01);
      const vamp = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.145, 6, 12), bMat);
      vamp.rotation.x = Math.PI / 2; vamp.scale.set(1.06, 1, 0.82); vamp.position.set(0, -0.025, 0.06);
      const sole = new THREE.Mesh(new THREE.CapsuleGeometry(0.076, 0.155, 4, 10), sMat);
      sole.rotation.x = Math.PI / 2; sole.scale.set(1.08, 1, 0.36); sole.position.set(0, -0.068, 0.06);
      bt.add(cuff, vamp, sole);
      if (isMil) {
        const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), matOlive);
        toeCap.scale.set(1.05, 0.72, 0.9); toeCap.position.set(0, -0.03, 0.145);
        bt.add(toeCap);
      }
      attachUpright(bFt, bt, [i === 0 ? 0.12 : -0.12, 0.10, 0]);
    });
  }

  // ==================== 5. TACTICAL & MILITARY GLOVES ====================
  if (s.hands?.id === 'tact_gloves' || s.hands?.id === 'kevlar_gloves') {
    const isMil = s.hands.id === 'kevlar_gloves';
    [bHandL, bHandR].forEach((bHd, i) => {
      const gl = new THREE.Group();
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.060, 0.13, 12), isMil ? matCoyote : matDark);
      cuff.position.set(0, 0.02, 0);
      const knuckle = new THREE.Mesh(new THREE.SphereGeometry(0.070, 12, 10), isMil ? matOlive : matSteel);
      knuckle.scale.set(1.12, 0.78, 0.95); knuckle.position.set(0, 0.085, 0.01);
      gl.add(cuff, knuckle);
      attachLimb(bHd, gl, [i === 0 ? 0.32 : -0.32, 0.92, 0]);
    });
  }
}

export function buildArmorAttachments(armorSlots, texLib) {
  const g = new THREE.Group();
  mountArmorOnCharacter(g, armorSlots, texLib);
  return g;
}

// ==================== FIRST-PERSON ARMS + CUSTOM RUST TOOLS (AND CLEAN GUN HANDS!) ====================
export function buildFirstPersonHands(armorSlots, texLib = null) {
  const g = new THREE.Group();
  const s = armorSlots || {};
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xdca882, roughness: 0.72 });
  let sleeveMat = skinMat;
  if (s.suit?.id === 'hazmat') {
    sleeveMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.55, metalness: 0.08 });
  } else if (s.shirt?.id === 'mil_shirt') {
    sleeveMat = new THREE.MeshStandardMaterial({ map: texLib ? texLib.getTex('desert_camo') : null, color: texLib ? 0xffffff : 0xcbb789, roughness: 0.80 });
  } else if (s.chest?.id === 'kevlar_vest') {
    sleeveMat = new THREE.MeshStandardMaterial({ map: texLib ? texLib.getTex('desert_camo') : null, color: 0xb59c6c, roughness: 0.72 });
  } else if (s.chest?.id === 'metal_chest') {
    sleeveMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.50, metalness: 0.55 });
  } else if (s.chest?.id === 'roadsign_jacket') {
    sleeveMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72, metalness: 0.14 });
  } else if (s.chest?.id === 'leather_poncho') {
    sleeveMat = new THREE.MeshStandardMaterial({ color: 0x6b3a1c, roughness: 0.76 });
  } else if (s.chest?.id === 'wood_chest') {
    sleeveMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.82 });
  } else if (s.shirt?.id === 'burlap_shirt' || s.chest?.id === 'burlap_shirt') {
    sleeveMat = new THREE.MeshStandardMaterial({ color: 0xc9b38c, roughness: 0.88 });
  }
  const handMat = (s.hands?.id === 'tact_gloves' || s.hands?.id === 'kevlar_gloves' || s.suit?.id === 'hazmat')
    ? new THREE.MeshStandardMaterial({ color: s.hands?.id === 'kevlar_gloves' ? 0x9b875d : (s.suit?.id === 'hazmat' ? 0x1e293b : 0x26313f), roughness: 0.58 })
    : skinMat;

  const rSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.056, 0.36, 12), sleeveMat);
  rSleeve.rotation.set(1.22, 0, -0.26); rSleeve.position.set(0.32, -0.34, -0.20);
  const rHand = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.055, 6, 10), handMat);
  rHand.rotation.x = Math.PI / 2; rHand.scale.set(1.05, 1.0, 0.85);
  rHand.position.set(0.20, -0.24, -0.36);

  const lSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.054, 0.38, 12), sleeveMat);
  lSleeve.rotation.set(1.18, 0.12, 0.38); lSleeve.position.set(-0.08, -0.34, -0.28);
  const lHand = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.055, 6, 10), handMat);
  lHand.rotation.x = Math.PI / 2; lHand.scale.set(1.05, 1.0, 0.85);
  lHand.position.set(0.08, -0.24, -0.49);

  g.add(rSleeve, rHand, lSleeve, lHand);
  return g;
}

export function buildFirstPersonItemMesh(id, armorSlots, texLib) {
  const g = new THREE.Group();
  const s = armorSlots || {};
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xdca882, roughness: 0.72 });
  let sleeveMat = skinMat;
  if (s.suit?.id === 'hazmat') {
    sleeveMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.55, metalness: 0.08 });
  } else if (s.shirt?.id === 'mil_shirt') {
    sleeveMat = new THREE.MeshStandardMaterial({ map: texLib ? texLib.getTex('desert_camo') : null, color: texLib ? 0xffffff : 0xcbb789, roughness: 0.80 });
  } else if (s.chest?.id === 'kevlar_vest') {
    sleeveMat = new THREE.MeshStandardMaterial({ map: texLib ? texLib.getTex('desert_camo') : null, color: 0xb59c6c, roughness: 0.72 });
  } else if (s.chest?.id === 'metal_chest') {
    sleeveMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.50, metalness: 0.55 });
  } else if (s.chest?.id === 'roadsign_jacket') {
    sleeveMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72, metalness: 0.14 });
  } else if (s.chest?.id === 'leather_poncho') {
    sleeveMat = new THREE.MeshStandardMaterial({ color: 0x6b3a1c, roughness: 0.76 });
  } else if (s.chest?.id === 'wood_chest') {
    sleeveMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.82 });
  } else if (s.shirt?.id === 'burlap_shirt' || s.chest?.id === 'burlap_shirt') {
    sleeveMat = new THREE.MeshStandardMaterial({ color: 0xc9b38c, roughness: 0.88 });
  }
  const handMat = (s.hands?.id === 'tact_gloves' || s.hands?.id === 'kevlar_gloves' || s.suit?.id === 'hazmat')
    ? new THREE.MeshStandardMaterial({ color: s.hands?.id === 'kevlar_gloves' ? 0x9b875d : (s.suit?.id === 'hazmat' ? 0x1e293b : 0x26313f), roughness: 0.58 })
    : skinMat;

  const rArm = new THREE.Group();
  const rSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.064, 0.42, 12), sleeveMat);
  rSleeve.rotation.set(1.15, 0, -0.22); rSleeve.position.set(0.36, -0.34, -0.26);
  const rHand = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.062, 6, 10), handMat);
  rHand.rotation.x = Math.PI / 2; rHand.scale.set(1.05, 1.0, 0.85);
  rHand.position.set(0.28, -0.22, -0.45);
  rArm.add(rSleeve, rHand); g.add(rArm);

  if (id === 'bow' || id === 'plan' || id === 'c4raid' || id === 'dynamite' || id === 'rocket_launcher' || id === 'chainsaw' || id === 'jackhammer' || id === 'bandage') {
    const lSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.062, 0.42, 12), sleeveMat);
    lSleeve.rotation.set(1.12, 0, 0.25); lSleeve.position.set(-0.30, -0.34, -0.28);
    const lHand = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.062, 6, 10), handMat);
    lHand.rotation.x = Math.PI / 2; lHand.scale.set(1.05, 1.0, 0.85);
    lHand.position.set(-0.18, -0.22, -0.46);
    g.add(lSleeve, lHand);
  }

  const wd = new THREE.MeshStandardMaterial({ map: texLib.getTex('wood'), roughness: 0.84 });
  const st = new THREE.MeshStandardMaterial({ map: texLib.getTex('stone'), roughness: 0.78 });
  const mt = new THREE.MeshStandardMaterial({ map: texLib.getTex('metal'), roughness: 0.35, metalness: 0.78 });

  if (id === 'rock') {
    const rMat = new THREE.MeshStandardMaterial({ map: texLib.getTex('granite'), normalMap: texLib.getNorm('granite'), normalScale: new THREE.Vector2(1.5, 1.5), vertexColors: true, roughness: 0.88 });
    const m = new THREE.Mesh(createSculptedRockGeo(77, 0.118, 2), rMat);
    m.scale.set(1.18, 0.86, 0.96); m.position.set(0.26, -0.18, -0.49); g.add(m);
  } else if (id === 'door_wood' || id === 'door_metal' || id === 'door_garage' || id === 'door_hqm' || id === 'win_wood' || id === 'win_metal' || id === 'win_glass' || id === 'win_hqm') {
    const isWin = id.startsWith('win_');
    const dMat = (id === 'door_hqm' || id === 'win_hqm')
      ? new THREE.MeshStandardMaterial({ map: texLib.getTex('hqm_armor'), color: 0x4b5563, roughness: 0.32, metalness: 0.84 })
      : (id === 'win_glass'
        ? new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.52, roughness: 0.08, metalness: 0.25 })
        : ((id === 'door_metal' || id === 'win_metal') ? mt : wd));
    const panel = new THREE.Mesh(new THREE.BoxGeometry(isWin ? 0.24 : 0.18, isWin ? 0.18 : 0.32, 0.03), dMat);
    panel.position.set(0.24, -0.16, -0.50); panel.rotation.y = -0.35;
    g.add(panel);
  } else if (id === 'torch') {
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.46, 10), wd);
    h.position.set(0.28, -0.14, -0.49); h.rotation.x = 0.28;
    const rag = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.036, 0.10, 10), new THREE.MeshStandardMaterial({ color: 0xc9b38c, roughness: 0.9 }));
    rag.position.set(0.28, 0.05, -0.55);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.15, 8), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
    flame.position.set(0.28, 0.16, -0.57);
    g.add(h, rag, flame); g.userData.flame = flame;
  } else if (id === 'hatchet') {
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.56, 10), wd); h.position.set(0.28, -0.14, -0.50); h.rotation.x = 0.24;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.22), mt); head.position.set(0.28, 0.09, -0.54);
    g.add(h, head);
  } else if (id === 'pickaxe') {
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.60, 10), wd); h.position.set(0.28, -0.14, -0.50); h.rotation.x = 0.24;
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.055, 0.38), mt); tip.position.set(0.28, 0.11, -0.50); tip.rotation.x = 0.2;
    g.add(h, tip);
  } else if (id === 'chainsaw') {
    // Detailed 1st-Person Orange Rust Chainsaw pointing forward (-Z) with animated saw chain teeth!
    const bodyM = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.42, metalness: 0.22 });
    const blkM  = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.48, metalness: 0.62 });
    const barM  = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.26, metalness: 0.88 });
    const sawGrp = new THREE.Group();
    sawGrp.position.set(0.10, -0.22, -0.48);
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.28), bodyM);
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.08, 0.12), blkM);
    vent.position.set(0, 0.01, -0.02);
    const topBar = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.016, 8, 16, Math.PI), blkM);
    topBar.position.set(0, 0.07, -0.02); topBar.rotation.y = Math.PI / 2;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.09, 0.02), blkM);
    guard.position.set(0, 0.10, -0.13); guard.rotation.x = -0.3;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.095, 0.56), barM);
    blade.position.set(0, -0.01, -0.40);
    const tipDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.026, 12), barM);
    tipDisc.rotation.z = Math.PI / 2; tipDisc.position.set(0, -0.01, -0.68);
    const teethGrp = new THREE.Group();
    for (let i = 0; i < 8; i++) {
      const zOff = -0.16 - i * 0.068;
      const tTop = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.024, 0.022), blkM);
      tTop.position.set(0, 0.045, zOff);
      const tBot = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.024, 0.022), blkM);
      tBot.position.set(0, -0.065, zOff);
      teethGrp.add(tTop, tBot);
    }
    sawGrp.add(housing, vent, topBar, guard, blade, tipDisc, teethGrp);
    g.add(sawGrp);
    g.userData.chainTeeth = teethGrp;
  } else if (id === 'jackhammer') {
    // Detailed 1st-Person Industrial Yellow Pneumatic Jackhammer pointing forward (-Z) with vibrating chisel!
    const yelM = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.36, metalness: 0.35 });
    const blkM = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.68 });
    const stlM = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.22, metalness: 0.90 });
    const jhGrp = new THREE.Group();
    jhGrp.position.set(0.08, -0.21, -0.48);
    const tHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.42, 10), blkM);
    tHandle.rotation.z = Math.PI / 2; tHandle.position.set(0, 0.02, 0.10);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.068, 0.34, 14), yelM);
    body.rotation.x = Math.PI / 2; body.position.set(0, 0, -0.10);
    const cyl1 = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.04, 14), blkM);
    cyl1.rotation.x = Math.PI / 2; cyl1.position.set(0, 0, -0.02);
    const cyl2 = cyl1.clone(); cyl2.position.z = -0.18;
    const chuck = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.056, 0.14, 10), blkM);
    chuck.rotation.x = Math.PI / 2; chuck.position.set(0, 0, -0.33);
    const chisel = new THREE.Group();
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.34, 8), stlM);
    rod.rotation.x = Math.PI / 2; rod.position.set(0, 0, -0.52);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.11, 6), stlM);
    tip.rotation.x = -Math.PI / 2; tip.position.set(0, 0, -0.74);
    chisel.add(rod, tip);
    jhGrp.add(tHandle, body, cyl1, cyl2, chuck, chisel);
    g.add(jhGrp);
    g.userData.chisel = chisel;
  } else if (id === 'hammer') {
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.50, 10), wd); h.position.set(0.28, -0.16, -0.49); h.rotation.x = 0.22;
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.22, 12), wd); head.rotation.x = Math.PI / 2; head.position.set(0.28, 0.06, -0.48);
    g.add(h, head);
  } else if (id === 'plan') {
    const paper = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.26, 0.014), new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.6 }));
    paper.position.set(0.06, -0.20, -0.48); paper.rotation.set(-0.35, -0.12, 0.04);
    const gridLine = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.20, 0.018), new THREE.MeshBasicMaterial({ color: 0xe0f2fe, wireframe: true }));
    gridLine.position.copy(paper.position); gridLine.rotation.copy(paper.rotation);
    g.add(paper, gridLine);
  } else if (id === 'bow') {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.018, 8, 18, Math.PI * 1.05), wd);
    arc.rotation.z = -Math.PI * 0.52; arc.rotation.y = Math.PI / 2; arc.position.set(0.12, -0.12, -0.52);
    const arrow = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.58, 6), wd);
    arrow.rotation.x = Math.PI / 2; arrow.position.set(0.12, -0.12, -0.56);
    g.add(arc, arrow);
  } else if (id === 'wire_tool') {
    // 1st-person Electrician's Wire Tool (red grip + spool of yellow wire + glowing cyan probe tip!)
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.14), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 }));
    grip.position.set(0.26, -0.18, -0.48);
    const spool = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.08, 12), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 }));
    spool.rotation.z = Math.PI / 2; spool.position.set(0.26, -0.10, -0.52);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.16, 8), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    tip.rotation.x = Math.PI / 2; tip.position.set(0.26, -0.14, -0.60);
    g.add(grip, spool, tip);
  } else if (id === 'rocket_launcher') {
    // Detailed 1st-Person Military RPG Rocket Launcher!
    const tubeM = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.44, metalness: 0.52 });
    const darkM = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.38, metalness: 0.72 });
    const warM  = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.36, metalness: 0.42 });
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.92, 14), tubeM);
    tube.rotation.x = Math.PI / 2; tube.position.set(0.22, -0.14, -0.48);
    const flare = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.088, 0.16, 14), darkM);
    flare.rotation.x = Math.PI / 2; flare.position.set(0.22, -0.14, -0.02);
    const warhead = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.22, 12), warM);
    warhead.rotation.x = -Math.PI / 2; warhead.position.set(0.22, -0.14, -1.02);
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.075, 0.09), darkM);
    sight.position.set(0.15, -0.06, -0.58);
    const grip1 = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.14, 0.055), darkM);
    grip1.position.set(0.22, -0.24, -0.44); grip1.rotation.x = 0.2;
    const grip2 = grip1.clone(); grip2.position.set(0.22, -0.24, -0.66); grip2.rotation.x = -0.1;
    g.add(tube, flare, warhead, sight, grip1, grip2);
  } else if (id === 'dynamite') {
    const dyn = createDynamiteBundleMesh(0.95);
    dyn.position.set(0.08, -0.16, -0.48);
    dyn.rotation.set(0.28, -0.35, 0.18);
    g.add(dyn);
  } else if (id === 'c4raid') {
    const c4 = createDetailedC4Mesh(1.05);
    c4.position.set(0.06, -0.18, -0.48);
    c4.rotation.set(0.45, -0.22, 0.06);
    g.add(c4);
  } else if (id === 'bandage' || id === 'syringe' || id === 'food_can' || id === 'water_bottle') {
    const col = id === 'bandage' ? 0xf8fafc : (id === 'syringe' ? 0xef4444 : (id === 'food_can' ? 0xdc2626 : 0x38bdf8));
    const obj = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.15, 10), new THREE.MeshStandardMaterial({ color: col, roughness: 0.45 }));
    obj.position.set(0.25, -0.16, -0.48); g.add(obj);
  } else {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.22), wd); b.position.set(0.24, -0.18, -0.50); g.add(b);
  }
  return g;
}

// ==================== LIVE INTERACTIVE 3D CHARACTER PREVIEW FOR TAB INVENTORY ====================
export function createCharPreview3D(texLib) {
  const W = 250, H = 286;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(W, H);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.24;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.cursor = 'grab';

  const scene = new THREE.Scene();
  scene.environment = createSkyEnvironment(renderer);
  const camera = new THREE.PerspectiveCamera(34, W / H, 0.1, 20);
  camera.position.set(0, 1.02, 3.18);
  camera.lookAt(0, 0.95, 0);

  const key = new THREE.DirectionalLight(0xfff4dc, 2.75); key.position.set(2.4, 3.8, 3.2);
  key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0005;
  const rim = new THREE.DirectionalLight(0x7dd3fc, 1.55); rim.position.set(-2.6, 2.6, -2.5);
  const fill = new THREE.HemisphereLight(0xdbeafe, 0x262932, 0.78);
  scene.add(key, rim, fill);

  const ped = new THREE.Mesh(
    new THREE.CylinderGeometry(0.74, 0.82, 0.08, 28),
    new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.38, metalness: 0.72 })
  );
  ped.position.y = -0.04; ped.receiveShadow = true;
  scene.add(ped);

  const charRoot = new THREE.Group();
  scene.add(charRoot);

  let rotY = 0.22;
  let dragging = false, lastX = 0;
  let mixer = null;

  renderer.domElement.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; renderer.domElement.setPointerCapture?.(e.pointerId); });
  renderer.domElement.addEventListener('pointermove', (e) => { if (!dragging) return; rotY += (e.clientX - lastX) * 0.015; lastX = e.clientX; });
  const endDrag = () => { dragging = false; };
  renderer.domElement.addEventListener('pointerup', endDrag);
  renderer.domElement.addEventListener('pointercancel', endDrag);

  function rebuild(skinId, armorSlots, loadedModels) {
    while (charRoot.children.length) charRoot.remove(charRoot.children[0]);
    mixer = null;

    const wearHazmat = Boolean(armorSlots && armorSlots.suit && armorSlots.suit.id === 'hazmat');
    if (wearHazmat && loadedModels && loadedModels.scientist) {
      const model = SkeletonUtils.clone(loadedModels.scientist.scene);
      model.userData.isRealHazmat = true;
      styleHazmatRig(model, false);
      charRoot.add(model);
      return;
    }

    if (loadedModels && loadedModels[skinId]) {
      const gltf = loadedModels[skinId];
      const model = SkeletonUtils.clone(gltf.scene);
      model.traverse((ch) => { if (ch.isMesh) { ch.frustumCulled = false; } });
      charRoot.add(model);
      const clips = gltf.animations || [];
      const idleC = clips.find((c) => c.name.toLowerCase() === 'idle')
        || clips.find((c) => c.name.toLowerCase().includes('idle') && !c.name.toLowerCase().includes('crouch'))
        || clips[0];
      if (idleC) {
        mixer = new THREE.AnimationMixer(model);
        mixer.clipAction(idleC).play();
        mixer.update(0.01);
      }
      mountArmorOnCharacter(model, armorSlots, texLib);
    } else {
      const skinM = new THREE.MeshStandardMaterial({ color: 0xdca882, roughness: 0.68 });
      const clothM = new THREE.MeshStandardMaterial({ color: 0x8b6f47, roughness: 0.9 });
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), skinM); head.position.y = 1.64;
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.24), skinM); torso.position.y = 1.18;
      const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.085, 0.78, 10), clothM); legL.position.set(-0.11, 0.42, 0);
      const legR = legL.clone(); legR.position.x = 0.11;
      const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.058, 0.58, 10), skinM); armL.position.set(-0.30, 1.16, 0); armL.rotation.z = 0.12;
      const armR = armL.clone(); armR.position.x = 0.30; armR.rotation.z = -0.12;
      charRoot.add(head, torso, legL, legR, armL, armR);
      mountArmorOnCharacter(charRoot, armorSlots, texLib);
    }
  }

  function render(dt) {
    if (!dragging) rotY += dt * 0.40;
    charRoot.rotation.y = rotY;
    if (mixer) mixer.update(dt);
    renderer.render(scene, camera);
  }

  return { domElement: renderer.domElement, rebuild, render };
}

// ==================== DETAILED 3D WILDLIFE MODELS (WILD BOAR & GRIZZLY BEAR — ANIMATED LEGS & TUSKS/CLAWS!) ====================
export function createBoarModel(texLib) {
  const root = new THREE.Group();
  const furTex  = texLib ? texLib.getTex('boar_fur') : null;
  const furNorm = texLib ? texLib.getNorm('boar_fur') : null;
  const bodyM  = new THREE.MeshStandardMaterial({ map: furTex, normalMap: furNorm, normalScale: new THREE.Vector2(1.4, 1.4), color: 0x5c4230, roughness: 0.90 });
  const maneM  = new THREE.MeshStandardMaterial({ color: 0x23170f, roughness: 0.94 });
  const snoutM = new THREE.MeshStandardMaterial({ color: 0x8d5b4c, roughness: 0.65 });
  const hoofM  = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.45 });
  const tuskM  = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.30, metalness: 0.08 });
  const eyeM   = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.15, metalness: 0.4 });

  // Muscular barrel torso (faces +Z)
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.68, 10, 16), bodyM);
  body.rotation.x = Math.PI / 2;
  body.scale.set(0.95, 1.0, 1.12);
  body.position.set(0, 0.58, 0);
  body.castShadow = true; body.receiveShadow = true;
  root.add(body);

  // Heavy front shoulder hump & bristled spine ridge
  const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.37, 14, 12), bodyM);
  shoulder.scale.set(0.94, 1.06, 0.95);
  shoulder.position.set(0, 0.63, 0.28);
  shoulder.castShadow = true;
  root.add(shoulder);

  for (let i = 0; i < 6; i++) {
    const bristle = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.15, 5), maneM);
    bristle.position.set(0, 0.95 - i * 0.018, 0.36 - i * 0.13);
    bristle.rotation.x = -0.35;
    root.add(bristle);
  }

  // Head + Tapered Snout + Curved Ivory Tusks + Ears
  const head = new THREE.Group();
  head.position.set(0, 0.60, 0.64);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), bodyM);
  skull.scale.set(0.88, 0.92, 1.25); skull.castShadow = true;
  const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.155, 0.28, 12), bodyM);
  snout.rotation.x = Math.PI / 2 + 0.18; snout.position.set(0, -0.05, 0.25);
  const noseDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.092, 0.04, 12), snoutM);
  noseDisc.rotation.x = Math.PI / 2 + 0.18; noseDisc.position.set(0, -0.08, 0.39);
  head.add(skull, snout, noseDisc);

  [-1, 1].forEach((side) => {
    const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.18, 8), tuskM);
    tusk.position.set(side * 0.105, -0.07, 0.29);
    tusk.rotation.set(0.45, 0, -side * 0.55);
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.16, 6), maneM);
    ear.position.set(side * 0.15, 0.19, -0.04);
    ear.rotation.set(-0.2, 0, -side * 0.42);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), eyeM);
    eye.position.set(side * 0.145, 0.06, 0.12);
    head.add(tusk, ear, eye);
  });
  root.add(head);

  // 4 Articulated Legs with Hooves
  const legs = [];
  const legPos = [[-0.21, 0.42, 0.34], [0.21, 0.42, 0.34], [-0.21, 0.42, -0.34], [0.21, 0.42, -0.34]];
  legPos.forEach(([lx, ly, lz]) => {
    const piv = new THREE.Group();
    piv.position.set(lx, ly, lz);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.056, 0.36, 10), bodyM);
    upper.position.y = -0.17; upper.castShadow = true;
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.060, 0.09, 8), hoofM);
    hoof.position.y = -0.37;
    piv.add(upper, hoof);
    root.add(piv);
    legs.push(piv);
  });

  // Tail
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.015, 0.24, 6), maneM);
  tail.position.set(0, 0.62, -0.66); tail.rotation.x = -0.65;
  root.add(tail);

  root.userData.legs = legs;
  root.userData.head = head;
  root.userData.tail = tail;
  return root;
}

export function createBearModel(texLib) {
  const root = new THREE.Group();
  const furTex  = texLib ? texLib.getTex('bear_fur') : null;
  const furNorm = texLib ? texLib.getNorm('bear_fur') : null;
  const bodyM  = new THREE.MeshStandardMaterial({ map: furTex, normalMap: furNorm, normalScale: new THREE.Vector2(1.5, 1.5), color: 0x4b2e1b, roughness: 0.92 });
  const darkM  = new THREE.MeshStandardMaterial({ color: 0x1e120a, roughness: 0.85 });
  const muzzleM = new THREE.MeshStandardMaterial({ color: 0x6e472c, roughness: 0.78 });
  const clawM  = new THREE.MeshStandardMaterial({ color: 0xe7dcc6, roughness: 0.35 });
  const eyeM   = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.12, metalness: 0.5 });

  // Massive Grizzly Torso (faces +Z)
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.56, 1.12, 12, 18), bodyM);
  torso.rotation.x = Math.PI / 2;
  torso.scale.set(1.02, 1.0, 1.08);
  torso.position.set(0, 0.96, 0);
  torso.castShadow = true; torso.receiveShadow = true;
  root.add(torso);

  // Iconic Grizzly Shoulder Hump & Broad Hindquarters
  const hump = new THREE.Mesh(new THREE.SphereGeometry(0.58, 16, 14), bodyM);
  hump.scale.set(0.98, 1.05, 0.95);
  hump.position.set(0, 1.12, 0.44);
  hump.castShadow = true;
  const rump = new THREE.Mesh(new THREE.SphereGeometry(0.54, 14, 12), bodyM);
  rump.position.set(0, 0.96, -0.58);
  rump.castShadow = true;
  root.add(hump, rump);

  // Heavy Bear Head + Snout + Rounded Ears + Teeth
  const head = new THREE.Group();
  head.position.set(0, 1.10, 1.04);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 14), bodyM);
  skull.scale.set(1.02, 0.94, 1.10); skull.castShadow = true;
  const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.34), muzzleM);
  muzzle.position.set(0, -0.07, 0.30);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), darkM);
  nose.scale.set(1.15, 0.85, 0.8); nose.position.set(0, -0.02, 0.47);
  head.add(skull, muzzle, nose);

  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), bodyM);
    ear.scale.set(0.9, 1.0, 0.55);
    ear.position.set(side * 0.24, 0.27, -0.02);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), eyeM);
    eye.position.set(side * 0.16, 0.08, 0.24);
    head.add(ear, eye);
  });
  root.add(head);

  // 4 Thick Articulated Legs + Paws & Claws
  const legs = [];
  const legPos = [[-0.36, 0.72, 0.56], [0.36, 0.72, 0.56], [-0.36, 0.72, -0.56], [0.36, 0.72, -0.56]];
  legPos.forEach(([lx, ly, lz]) => {
    const piv = new THREE.Group();
    piv.position.set(lx, ly, lz);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.135, 0.66, 12), bodyM);
    leg.position.y = -0.32; leg.castShadow = true;
    const paw = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.32), darkM);
    paw.position.set(0, -0.66, 0.06);
    for (let c = -1; c <= 1; c++) {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.09, 5), clawM);
      claw.rotation.x = Math.PI / 2 + 0.25;
      claw.position.set(c * 0.065, -0.68, 0.23);
      piv.add(claw);
    }
    piv.add(leg, paw);
    root.add(piv);
    legs.push(piv);
  });

  // Short Stubby Tail
  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), bodyM);
  tail.position.set(0, 0.94, -1.08);
  root.add(tail);

  root.userData.legs = legs;
  root.userData.head = head;
  root.userData.tail = tail;
  return root;
}

// ==================== AUTHENTIC RUST HARVEST WEAKSPOT MARKERS (RED TREE 'X' & GLOWING ORE SPARKS!) ====================
export function createTreeXMarkerMesh() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  // Soft red spray-paint glow behind crisp painted X
  const rad = g.createRadialGradient(64, 64, 6, 64, 64, 58);
  rad.addColorStop(0, 'rgba(239, 68, 68, 0.55)');
  rad.addColorStop(1, 'rgba(239, 68, 68, 0)');
  g.fillStyle = rad; g.fillRect(0, 0, 128, 128);
  g.lineCap = 'round';
  // Black contrast outline
  g.strokeStyle = 'rgba(45, 5, 5, 0.85)'; g.lineWidth = 22;
  g.beginPath(); g.moveTo(26, 26); g.lineTo(102, 102); g.moveTo(102, 26); g.lineTo(26, 102); g.stroke();
  // Vivid Rust spray-paint red X
  g.strokeStyle = '#ff2a2a'; g.lineWidth = 14;
  g.beginPath(); g.moveTo(26, 26); g.lineTo(102, 102); g.moveTo(102, 26); g.lineTo(26, 102); g.stroke();
  // Bright inner spray highlight
  g.strokeStyle = '#fca5a5'; g.lineWidth = 4;
  g.beginPath(); g.moveTo(28, 28); g.lineTo(100, 100); g.moveTo(100, 28); g.lineTo(28, 100); g.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({
    map: tex, transparent: true, side: THREE.DoubleSide,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.68), mat);
  m.renderOrder = 5;
  return m;
}

export function createOreSparkMarkerMesh() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  // Radiant golden-white glint star + halo (iconic Rust ore weakspot!)
  const rad = g.createRadialGradient(64, 64, 2, 64, 64, 60);
  rad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  rad.addColorStop(0.22, 'rgba(254, 240, 138, 0.95)');
  rad.addColorStop(0.55, 'rgba(56, 189, 248, 0.55)');
  rad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  g.fillStyle = rad; g.fillRect(0, 0, 128, 128);
  // Crisp 4-point star flare
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.moveTo(64, 4); g.lineTo(74, 54); g.lineTo(124, 64); g.lineTo(74, 74);
  g.lineTo(64, 124); g.lineTo(54, 74); g.lineTo(4, 64); g.lineTo(54, 54);
  g.closePath(); g.fill();
  // Diagonal secondary flare
  g.fillStyle = 'rgba(254, 249, 195, 0.85)';
  g.beginPath();
  g.moveTo(22, 22); g.lineTo(68, 58); g.lineTo(106, 106); g.lineTo(58, 68);
  g.closePath(); g.fill();
  g.beginPath();
  g.moveTo(106, 22); g.lineTo(68, 68); g.lineTo(22, 106); g.lineTo(58, 58);
  g.closePath(); g.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const grp = new THREE.Group();
  const core = new THREE.Sprite(new THREE.SpriteMaterial({
    map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
  }));
  core.scale.set(0.82, 0.82, 1);
  grp.add(core);
  // 4 orbiting twinkling micro-sparks around the glint!
  const sparks = [];
  const spMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.95 });
  const spGeo = new THREE.SphereGeometry(0.032, 6, 5);
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Mesh(spGeo, spMat);
    grp.add(s);
    sparks.push(s);
  }
  grp.userData.core = core;
  grp.userData.sparks = sparks;
  return grp;
}

// ==================== 3D MILITARY PATROL HELICOPTER GUNSHIP & BURNING CRASH CRATES ====================
export function createPatrolHeliMesh() {
  const g = new THREE.Group();
  const hullM  = new THREE.MeshStandardMaterial({ color: 0x2c3329, roughness: 0.48, metalness: 0.54 });
  const darkM  = new THREE.MeshStandardMaterial({ color: 0x161c18, roughness: 0.36, metalness: 0.72 });
  const glassM = new THREE.MeshPhysicalMaterial({ color: 0x0f2537, roughness: 0.10, metalness: 0.78, transparent: true, opacity: 0.86 });
  const podM   = new THREE.MeshStandardMaterial({ color: 0x3f4938, roughness: 0.52, metalness: 0.44 });
  const redM   = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const lightM = new THREE.MeshBasicMaterial({ color: 0xfff7cc, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false });

  // Main Armored Fuselage (faces +Z)
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.3, 6.8), hullM);
  body.position.set(0, 0.2, 0.2); body.castShadow = true;
  const nose = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.85, 2.6), hullM);
  nose.position.set(0, -0.05, 4.5); nose.rotation.x = 0.14;
  const cockpit = new THREE.Mesh(new THREE.BoxGeometry(2.46, 1.15, 2.3), glassM);
  cockpit.position.set(0, 0.65, 3.8); cockpit.rotation.x = 0.22;
  const engineDeck = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.95, 4.2), darkM);
  engineDeck.position.set(0, 1.75, -0.3);
  const chinGun = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.20, 1.5, 8), darkM);
  chinGun.rotation.x = Math.PI / 2; chinGun.position.set(0, -0.95, 5.2);
  const flir = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), darkM);
  flir.position.set(0, -0.55, 5.85);
  g.add(body, nose, cockpit, engineDeck, chinGun, flir);

  // Stub Weapons Wings + Dual Rocket Pods + Twin Door Miniguns!
  const stubWing = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.28, 1.4), hullM);
  stubWing.position.set(0, -0.15, 0.8);
  g.add(stubWing);
  [-3.2, 3.2].forEach((sx) => {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 1.9, 10), podM);
    pod.rotation.x = Math.PI / 2; pod.position.set(sx, -0.45, 1.1);
    const podFace = new THREE.Mesh(new THREE.CircleGeometry(0.34, 10), redM);
    podFace.position.set(sx, -0.45, 2.07);
    const mini = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.7, 8), darkM);
    mini.rotation.x = Math.PI / 2; mini.position.set(sx * 0.62, -0.55, 2.0);
    g.add(pod, podFace, mini);
  });

  // Landing Skids
  [-1.35, 1.35].forEach((sx) => {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 6.2, 8), darkM);
    skid.rotation.x = Math.PI / 2; skid.position.set(sx, -1.65, 0.8);
    const st1 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.1, 6), darkM);
    st1.position.set(sx * 0.86, -1.15, 2.2); st1.rotation.z = sx > 0 ? -0.32 : 0.32;
    const st2 = st1.clone(); st2.position.z = -1.2;
    g.add(skid, st1, st2);
  });

  // Tail Boom + Vertical Fin + Horizontal Stabilizers + Blinking Red Strobe
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.66, 7.6, 10), hullM);
  boom.rotation.x = Math.PI / 2; boom.position.set(0, 0.45, -6.6);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.5, 1.5), hullM);
  fin.position.set(0, 1.45, -10.2); fin.rotation.x = -0.25;
  const hStab = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.18, 0.85), hullM);
  hStab.position.set(0, 0.55, -8.8);
  const strobeMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), strobeMat);
  strobe.position.set(0, 2.75, -10.4);
  g.add(boom, fin, hStab, strobe);

  // Spinning 4-Blade Main Rotor
  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 2.55, 0.2);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.65, 10), darkM);
  mainRotor.add(hub);
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 8.2), darkM);
    blade.rotation.y = (i * Math.PI) / 2;
    blade.position.y = 0.18;
    mainRotor.add(blade);
  }
  g.add(mainRotor);

  // Spinning Tail Rotor
  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.38, 1.85, -10.35);
  for (let i = 0; i < 2; i++) {
    const tb = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.35, 0.24), darkM);
    tb.rotation.x = (i * Math.PI) / 2;
    tailRotor.add(tb);
  }
  g.add(tailRotor);

  // Forward Searchlight Cone
  const beam = new THREE.Mesh(new THREE.ConeGeometry(4.2, 26, 12, 1, true), lightM);
  beam.rotation.x = -Math.PI / 2 - 0.52;
  beam.position.set(0, -6.5, 16.5);
  g.add(beam);

  g.userData.mainRotor = mainRotor;
  g.userData.tailRotor = tailRotor;
  g.userData.strobeMat = strobeMat;
  g.userData.beam = beam;
  return g;
}

export function createHeliCrashCrateMesh(texLib) {
  const g = new THREE.Group();
  const cMat = new THREE.MeshStandardMaterial({
    map: texLib ? texLib.getTex('hqm_armor') : null,
    color: 0x3f4f2f, roughness: 0.42, metalness: 0.62
  });
  const trimM = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.78 });
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.82, 0.96), cMat);
  box.position.y = 0.41; box.castShadow = true; box.receiveShadow = true;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.14, 1.02), trimM);
  lid.position.y = 0.86;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.10, 0.99), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
  stripe.position.y = 0.48;
  // Burning napalm flames that shrink & disappear once crate cools!
  const fireGrp = new THREE.Group();
  const fMat1 = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.85 });
  const fMat2 = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.90 });
  for (let i = 0; i < 4; i++) {
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.05, 7), i % 2 ? fMat1 : fMat2);
    fl.position.set((i - 1.5) * 0.34, 0.92 + (i % 2) * 0.14, (i % 2 ? 0.18 : -0.18));
    fireGrp.add(fl);
  }
  const smoke = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.25, 16, 8),
    new THREE.MeshBasicMaterial({ color: 0x1f2937, transparent: true, opacity: 0.42, depthWrite: false })
  );
  smoke.position.y = 8.4;
  g.add(box, lid, stripe, fireGrp, smoke);
  g.userData.fireGrp = fireGrp;
  g.userData.smoke = smoke;
  return g;
}

// ==================== HIGH-DETAIL CRASHED PATROL HELICOPTER WRECK (HARVESTABLE WITH JACKHAMMER FOR HQM!) ====================
export function createDetailedHeliWreckMesh(texLib) {
  const g = new THREE.Group();
  const hullM = new THREE.MeshStandardMaterial({
    map: texLib ? texLib.getTex('hqm_armor') : null,
    color: 0x2a3128, roughness: 0.72, metalness: 0.56
  });
  const charM = new THREE.MeshStandardMaterial({ color: 0x161413, roughness: 0.90, metalness: 0.42 });
  const steelM = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.46, metalness: 0.82 });
  const hqmCoreM = new THREE.MeshStandardMaterial({ color: 0x60a5fa, emissive: 0x1e3a8a, emissiveIntensity: 0.45, roughness: 0.28, metalness: 0.90 });
  const emberM = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  const glassM = new THREE.MeshPhysicalMaterial({ color: 0x0b1724, roughness: 0.22, metalness: 0.65, transparent: true, opacity: 0.62 });
  const stripeM = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.65, metalness: 0.30 });

  // Scorched Impact Crater Ring on ground
  const crater = new THREE.Mesh(
    new THREE.CylinderGeometry(5.6, 6.2, 0.14, 16),
    new THREE.MeshStandardMaterial({ color: 0x11100f, roughness: 0.98, metalness: 0.04 })
  );
  crater.position.y = 0.05; crater.receiveShadow = true;
  g.add(crater);

  // Main Tilted Military Gunship Fuselage (half-buried & rolled onto side!)
  const fusGrp = new THREE.Group();
  fusGrp.position.set(0, 1.05, 0);
  fusGrp.rotation.set(0.16, 0.35, 0.42);

  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(2.65, 2.05, 6.2), hullM);
  mainBody.castShadow = true; mainBody.receiveShadow = true;
  const nose = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.45, 2.45), hullM);
  nose.position.set(0, -0.22, 4.05); nose.rotation.x = 0.22; nose.castShadow = true;
  const noseCone = new THREE.Mesh(new THREE.ConeGeometry(0.92, 1.55, 6), charM);
  noseCone.rotation.x = Math.PI / 2 + 0.18; noseCone.position.set(0, -0.52, 5.55);

  // Shattered Armored Cockpit Frame & Cracked Glass Panels
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.92, 2.15), glassM);
  canopy.position.set(0, 0.56, 3.35); canopy.rotation.x = 0.34;
  const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.98, 2.2), charM);
  frameL.position.set(-0.98, 0.56, 3.35); frameL.rotation.x = 0.34;
  const frameR = frameL.clone(); frameR.position.x = 0.98;
  const cockpitGlow = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.45, 1.2), emberM);
  cockpitGlow.position.set(0, 0.22, 3.25);

  // Exposed HQM Twin-Turbine Engine Block & Exhaust Intakes (visual hint for Jackhammer HQM!)
  const engineHousing = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.88, 3.1), charM);
  engineHousing.position.set(0, 1.32, -0.25); engineHousing.castShadow = true;
  [-0.58, 0.58].forEach((tx) => {
    const turb = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.44, 2.5, 10), steelM);
    turb.rotation.x = Math.PI / 2; turb.position.set(tx, 1.36, -0.15);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.3, 8), hqmCoreM);
    core.rotation.x = Math.PI / 2; core.position.set(tx, 1.38, -0.35);
    fusGrp.add(turb, core);
  });

  // Bent Weapon Stub Wings + Scorched Rocket Pods + Broken Minigun Barrels
  [-2.15, 2.15].forEach((wx, idx) => {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.24, 1.15), hullM);
    wing.position.set(wx, 0.12, 0.55); wing.rotation.z = idx === 0 ? 0.32 : -0.58; wing.castShadow = true;
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.45, 10), charM);
    pod.rotation.x = Math.PI / 2; pod.position.set(wx * 1.18, -0.18, 0.72);
    const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 1.85, 8), steelM);
    gun.rotation.x = Math.PI / 2 + (idx === 0 ? 0.15 : -0.22); gun.position.set(wx * 0.82, -0.45, 1.45);
    fusGrp.add(wing, pod, gun);
  });

  // Twisted Landing Skids & Blasted Cargo Side Door
  [-1.25, 1.25].forEach((sx) => {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 5.2, 8), steelM);
    skid.rotation.x = Math.PI / 2 + 0.12; skid.position.set(sx, -1.25, 0.6);
    fusGrp.add(skid);
  });
  const doorAjar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.45, 1.75), hullM);
  doorAjar.position.set(1.52, -0.05, 0.15); doorAjar.rotation.set(0.2, 0.45, -0.55);

  // Bent Main Rotor Hub + Snapped Twisted Rotor Blades
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 1.15, 10), steelM);
  mast.position.set(0, 2.05, 0.25); mast.rotation.z = -0.28;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.28, 10), charM);
  hub.position.set(0.15, 2.55, 0.25);
  fusGrp.add(mainBody, nose, noseCone, canopy, frameL, frameR, cockpitGlow, engineHousing, doorAjar, mast, hub);

  for (let b = 0; b < 4; b++) {
    const ang = b * (Math.PI / 2) + 0.4;
    const len = b === 2 ? 2.4 : 4.6;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.07, len), charM);
    blade.position.set(0.15 + Math.sin(ang) * (len * 0.5), 2.45 - (b % 2) * 0.45, 0.25 + Math.cos(ang) * (len * 0.5));
    blade.rotation.set((b % 2 ? 0.28 : -0.36), ang, (b === 1 ? 0.45 : -0.22));
    blade.castShadow = true;
    fusGrp.add(blade);
  }
  g.add(fusGrp);

  // Sheared-Off Tail Boom Lying Broken Behind the Fuselage!
  const tailGrp = new THREE.Group();
  tailGrp.position.set(-2.9, 0.68, -5.2);
  tailGrp.rotation.set(-0.14, 0.72, 0.52);
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.72, 6.2, 10), hullM);
  boom.rotation.x = Math.PI / 2; boom.castShadow = true; boom.receiveShadow = true;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 0.75, 10), stripeM);
  band.rotation.x = Math.PI / 2; band.position.z = -1.6;
  const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.15, 1.35), hullM);
  vFin.position.set(0, 0.85, -2.75); vFin.rotation.x = -0.22; vFin.castShadow = true;
  const hStab = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 0.72), hullM);
  hStab.position.set(0, 0.1, -1.95);
  const tRotor = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.55, 0.22), charM);
  tRotor.position.set(0.24, 1.35, -2.85); tRotor.rotation.x = 0.65;
  tailGrp.add(boom, band, vFin, hStab, tRotor);
  g.add(tailGrp);

  // Scattered Charred Armor Plates & Glowing HQM Chunks Around Wreck!
  const debrisCoords = [[3.1, 0.14, 1.9, 0.5], [-3.4, 0.16, 2.4, -0.8], [2.4, 0.15, -3.2, 1.1], [-1.5, 0.14, 4.8, 0.3]];
  debrisCoords.forEach(([dx, dy, dz, rot], idx) => {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.14, 0.95), idx % 2 ? charM : steelM);
    plate.position.set(dx, dy, dz); plate.rotation.set(0.12, rot, 0.18); plate.castShadow = true;
    g.add(plate);
  });

  // Animated Crash Flames + Thick Dark Smoke Plume + Warm Glow!
  const fireGrp = new THREE.Group();
  const fMat1 = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.88 });
  const fMat2 = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.92 });
  [[0.4, 2.1, 0.2, 0.85, 2.2], [-0.8, 1.6, 2.4, 0.65, 1.7], [1.4, 1.1, -0.9, 0.55, 1.4], [-2.2, 0.8, -3.5, 0.45, 1.2]].forEach(([fx, fy, fz, fr, fh], i) => {
    const fl = new THREE.Mesh(new THREE.ConeGeometry(fr, fh, 7), i % 2 ? fMat2 : fMat1);
    fl.position.set(fx, fy, fz);
    fireGrp.add(fl);
  });
  const smokeCol = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, 1.0, 58, 10),
    new THREE.MeshBasicMaterial({ color: 0x111827, transparent: true, opacity: 0.48, depthWrite: false })
  );
  smokeCol.position.y = 29;
  const crashLight = new THREE.PointLight(0xff6b1a, 2.8, 22, 1.6);
  crashLight.position.set(0, 3.2, 0.8);

  g.add(fireGrp, smokeCol, crashLight);
  g.userData.fireGrp = fireGrp;
  g.userData.smoke = smokeCol;
  g.userData.crashLight = crashLight;
  return g;
}

// ==================== DETAILED 3D DRIVABLE RUST MODULAR PICKUP CAR (STEERING WHEELS + HEADLIGHTS + ENGINE HOOD!) ====================
export function createDrivableCarMesh(paintHex = 0x9a3412, texLib = null) {
  const g = new THREE.Group();
  const bodyM  = new THREE.MeshStandardMaterial({
    map: texLib ? texLib.getTex('metal') : null,
    color: paintHex, roughness: 0.44, metalness: 0.56
  });
  const frameM = new THREE.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.52, metalness: 0.70 });
  const chromeM= new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.24, metalness: 0.88 });
  const glassM = new THREE.MeshPhysicalMaterial({ color: 0x0f2537, roughness: 0.08, metalness: 0.45, transparent: true, opacity: 0.62 });
  const tireM  = new THREE.MeshStandardMaterial({ color: 0x141619, roughness: 0.88, metalness: 0.08 });
  const headMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0x991b1b });

  // Heavy Chassis Underbody (faces +Z)
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.36, 4.35), frameM);
  chassis.position.set(0, 0.54, 0); chassis.castShadow = true; chassis.receiveShadow = true;
  // Front Engine Hood + Radiator Grille + Bullbar
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.56, 1.52), bodyM);
  hood.position.set(0, 0.96, 1.38); hood.castShadow = true; hood.receiveShadow = true;
  const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, 0.62), frameM);
  scoop.position.set(0, 1.28, 1.44);
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.40, 0.08), frameM);
  grille.position.set(0, 0.92, 2.15);
  const bumperF = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.22, 0.24), frameM);
  bumperF.position.set(0, 0.58, 2.24);
  const bullbar = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.042, 6, 12, Math.PI), chromeM);
  bullbar.position.set(0, 0.72, 2.30);
  // Armored Cab + Windshield + Roof + Steering Wheel
  const cabLow = new THREE.Mesh(new THREE.BoxGeometry(1.90, 0.58, 1.48), bodyM);
  cabLow.position.set(0, 0.98, -0.02); cabLow.castShadow = true;
  const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.12, 1.36), bodyM);
  cabRoof.position.set(0, 1.94, -0.10); cabRoof.castShadow = true;
  const wind = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.70, 0.08), glassM);
  wind.position.set(0, 1.58, 0.62); wind.rotation.x = -0.32;
  const rearWin = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.58, 0.08), glassM);
  rearWin.position.set(0, 1.58, -0.74);
  // 4 Cab Pillars
  [[-0.84, 0.56], [0.84, 0.56], [-0.84, -0.72], [0.84, -0.72]].forEach(([px, pz]) => {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.74, 0.11), bodyM);
    pil.position.set(px, 1.56, pz); g.add(pil);
  });
  const steerWheel = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.032, 6, 14), frameM);
  steerWheel.position.set(-0.42, 1.32, 0.36); steerWheel.rotation.x = 0.45;

  // Rear Pickup Cargo Bed + Fuel Drum
  const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.16, 1.48), frameM);
  bedFloor.position.set(0, 0.76, -1.46);
  const bedL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.54, 1.48), bodyM);
  bedL.position.set(-0.88, 1.02, -1.46); bedL.castShadow = true;
  const bedR = bedL.clone(); bedR.position.x = 0.88;
  const bedBack = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.54, 0.14), bodyM);
  bedBack.position.set(0, 1.02, -2.14); bedBack.castShadow = true;
  const fuelDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.64, 10), new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.48, metalness: 0.45 }));
  fuelDrum.rotation.z = Math.PI / 2; fuelDrum.position.set(0.42, 1.06, -1.30);

  // Headlights & Taillights
  [-0.68, 0.68].forEach((lx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.08), headMat);
    hl.position.set(lx, 0.96, 2.16); g.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.08), tailMat);
    tl.position.set(lx, 0.96, -2.22); g.add(tl);
  });
  const headBeam = new THREE.PointLight(0xfff5d6, 0, 28, 1.4);
  headBeam.position.set(0, 1.15, 3.6);
  g.add(chassis, hood, scoop, grille, bumperF, bullbar, cabLow, cabRoof, wind, rearWin, steerWheel, bedFloor, bedL, bedR, bedBack, fuelDrum, headBeam);

  // 4 Articulated 3D Offroad Wheels (front wheels steer + all 4 wheels rotate while driving!)
  const wheelPivots = [];
  const wheelMeshes = [];
  const wPos = [[-1.02, 0.44, 1.42], [1.02, 0.44, 1.42], [-1.02, 0.44, -1.36], [1.02, 0.44, -1.36]];
  wPos.forEach(([wx, wy, wz]) => {
    const piv = new THREE.Group();
    piv.position.set(wx, wy, wz);
    const wGrp = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.34, 14), tireM);
    tire.rotation.z = Math.PI / 2; tire.castShadow = true;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.36, 10), chromeM);
    rim.rotation.z = Math.PI / 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.34, 0.07), frameM);
    wGrp.add(tire, rim, spoke);
    piv.add(wGrp);
    g.add(piv);
    wheelPivots.push(piv);
    wheelMeshes.push(wGrp);
  });

  g.userData.wheelPivots = wheelPivots;
  g.userData.wheelMeshes = wheelMeshes;
  g.userData.headMat = headMat;
  g.userData.tailMat = tailMat;
  g.userData.headBeam = headBeam;
  return g;
}
