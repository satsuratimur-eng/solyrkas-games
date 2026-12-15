// Rust Island 3D — Giant 1200m 3-Biome Island, Sky Dome, Crisp 512px PBR Textures (16x Aniso),
// 6 Detailed Glass-Windowed Interior Radtowns, Visible 3D Armor & Rust Survivalist 3D Preview
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { MONUMENTS, OUTPOST_ZONE, OIL_RIG_ZONE, HARBOR_DOCK, ROAD_LINKS, distToRoadNetwork } from './items.js?v=34';

export const ISLAND_SIZE = 8800; // -4400 .. +4400m (10x Larger — Massive 77.4 km² Rust Island!)
export const RING_ROAD_R = 2450;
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
  const n = Math.sin(x * 0.0012) * 240;
  if (z + n < -1650) return 'snow';
  if (z + n > 1450)  return 'desert';
  return 'forest';
}

export function getTerrainHeight(x, z) {
  const dist = Math.hypot(x, z);
  const angle = Math.atan2(z, x);
  // Massive 10x organic coastline ~3620..3940m radius on 8800x8800m island!
  const coastR = 3780 + Math.sin(angle * 3 + 0.6) * 180 + Math.cos(angle * 5 - 0.4) * 115 + Math.sin(angle * 7 + 1.2) * 60;
  if (dist > coastR + 240) return -7.0;

  const coastFactor = Math.max(0, Math.min(1, (coastR - dist) / 310));
  const smoothCoast = coastFactor * coastFactor * (3 - 2 * coastFactor);

  let h = -5.8 + smoothCoast * 9.0;
  const n1 = Math.sin(x * 0.0016 + 0.5) * Math.cos(z * 0.0015 - 0.3) * 19.5;
  const n2 = Math.sin(x * 0.0046 - z * 0.0042) * 6.4;
  const n3 = Math.sin(x * 0.015 + z * 0.014) * 1.4;
  const centerMountain = Math.max(0, 1 - dist / 2850) * 15.0;
  const northPeaks = Math.max(0, (-z - 1450) / 1750) * (14.5 + Math.sin(x * 0.0038) * 6.5);
  h += (n1 + n2 + n3 + centerMountain + northPeaks) * smoothCoast;

  // Smooth flat pads under all 10 Radtowns + Outpost Safe Zone + Deep Harbor Shipping Basin!
  for (const mon of MONUMENTS) {
    if (mon.id === 'harbor') continue;
    const dm = Math.hypot(x - mon.x, z - mon.z);
    if (dm < mon.r + 36) {
      const targetH = mon.id === 'lighthouse' ? 4.4 : (mon.id === 'dome' ? 14.2 : (mon.id === 'launch_site' ? 8.2 : (mon.id === 'powerplant' || mon.id === 'trainyard' ? 7.6 : 6.4)));
      const blend = Math.max(0, Math.min(1, (mon.r + 36 - dm) / 36));
      const s = blend * blend * (3 - 2 * blend);
      h = h * (1 - s) + targetH * s;
    }
  }
  // Harbor coastal yard (flat 3.0m on west land side) + deep shipping channel (-6.2m east of x=3812) for Cargo Ship docking!
  if (x > 3620 && x < 4120 && Math.abs(z) < 115) {
    const zBlend = Math.max(0, Math.min(1, (115 - Math.abs(z)) / 35));
    const zs = zBlend * zBlend * (3 - 2 * zBlend);
    if (x <= 3802) {
      const xBlend = Math.max(0, Math.min(1, (x - 3620) / 48));
      const s = xBlend * xBlend * (3 - 2 * xBlend) * zs;
      h = h * (1 - s) + 3.0 * s;
    } else {
      const t = Math.max(0, Math.min(1, (x - 3802) / 28));
      const ts = t * t * (3 - 2 * t);
      const wantH = 3.0 * (1 - ts) + (-6.2) * ts;
      h = h * (1 - zs) + wantH * zs;
    }
  }
  const dOut = Math.hypot(x - OUTPOST_ZONE.x, z - OUTPOST_ZONE.z);
  if (dOut < OUTPOST_ZONE.r + 30) {
    const blend = Math.max(0, Math.min(1, (OUTPOST_ZONE.r + 30 - dOut) / 30));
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

  // 1. STREAMED 16x16 SPATIAL TERRAIN CHUNKS (256 chunks of 550x550m across 10x Map — only nearby chunks render!)
  const TERRAIN_GRID = 16;
  const CHUNK_SZ = ISLAND_SIZE / TERRAIN_GRID; // 550m per chunk
  const CHUNK_SEGS = 18;
  const cSand   = new THREE.Color(0xe6cf9a);
  const cDesert = new THREE.Color(0xd9b26f);
  const cGrass  = new THREE.Color(0x467b2f);
  const cLush   = new THREE.Color(0x2f5a21);
  const cSnow   = new THREE.Color(0xeaf2fb);
  const cRock   = new THREE.Color(0x70777f);
  const cRoad   = new THREE.Color(0x262b32);
  const tmpC    = new THREE.Color();

  const tTex = getTex('terrain').clone(); tTex.needsUpdate = true; tTex.repeat.set(95, 95); tTex.anisotropy = texLib.maxAniso;
  const tNorm = getNorm('terrain').clone(); tNorm.needsUpdate = true; tNorm.repeat.set(95, 95); tNorm.anisotropy = texLib.maxAniso;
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
        const onAnyRoad = distToRoadNetwork(vx, vz, RING_ROAD_R) < 9.8 && vy > 1.5;
        const microVar = (Math.sin(vx * 0.05) * Math.cos(vz * 0.06)) * 0.055;
        if (vy < 1.8) tmpC.copy(cSand);
        else if (onAnyRoad) tmpC.copy(cRoad);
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

  // 2. Vast Physical Clearcoat Animated Shimmering Ocean (18x18km for 10x Map & Cargo Ship!) + 60 Volumetric 3D Sky Clouds!
  const waterNorm = getTex('water_norm').clone(); waterNorm.needsUpdate = true; waterNorm.repeat.set(620, 620);
  const oceanMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(18000, 18000, 64, 64),
    new THREE.MeshPhysicalMaterial({
      color: 0x064463, normalMap: waterNorm, normalScale: new THREE.Vector2(0.88, 0.88),
      roughness: 0.07, metalness: 0.22, clearcoat: 1.0, clearcoatRoughness: 0.06,
      reflectivity: 1.0, envMapIntensity: 2.35, transparent: true, opacity: 0.94
    })
  );
  oceanMesh.rotation.x = -Math.PI / 2;
  oceanMesh.position.y = WATER_Y;
  worldGroup.add(oceanMesh);

  // Volumetric-style Layered 3D Clouds high in the sky across the 10x Island!
  const cloudsGroup = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.95, metalness: 0.0, transparent: true, opacity: 0.88 });
  const cRand = mulberry32(88421);
  for (let i = 0; i < 60; i++) {
    const cg = new THREE.Group();
    const puffs = 3 + (i % 3);
    for (let p = 0; p < puffs; p++) {
      const r = 28 + cRand() * 34;
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), cloudMat);
      puff.scale.set(1.55 + cRand() * 0.7, 0.36 + cRand() * 0.16, 1.1 + cRand() * 0.5);
      puff.position.set((p - puffs / 2) * 28, (cRand() - 0.5) * 4, (cRand() - 0.5) * 18);
      cg.add(puff);
    }
    cg.position.set((cRand() - 0.5) * 9600, 180 + cRand() * 85, (cRand() - 0.5) * 9600);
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

  const addBox = (x, y, z, w, h, d, mat, solid = true, solidTop = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y + h / 2, z); m.castShadow = mat !== glassMat; m.receiveShadow = true;
    worldGroup.add(m);
    if (solid) worldColliders.push({ minX: x - w / 2, maxX: x + w / 2, minY: y, maxY: y + h, minZ: z - d / 2, maxZ: z + d / 2, solidTop: Boolean(solidTop) });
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
  // Detailed Corrugated 3D Shipping Container (100% solid walls + walkable roof, corner castings, steel ribs & cargo doors!)
  const addContainer = (x, y, z, colorHex = 0x991b1b, alongZ = false) => {
    const cMat = new THREE.MeshStandardMaterial({ map: getTex('metal'), normalMap: getNorm('metal'), color: colorHex, roughness: 0.50, metalness: 0.58 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.72 });
    const w = alongZ ? 2.7 : 6.4, h = 2.75, d = alongZ ? 6.4 : 2.7;
    const grp = new THREE.Group();
    const core = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), cMat);
    core.position.y = h / 2; core.castShadow = true; core.receiveShadow = true;
    grp.add(core);
    // Top & bottom structural corner rails
    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.12, d + 0.08), trimMat);
    roofCap.position.y = h + 0.04; roofCap.castShadow = true; roofCap.receiveShadow = true;
    const baseCap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.12, d + 0.08), trimMat);
    baseCap.position.y = 0.06;
    grp.add(roofCap, baseCap);
    // 4 Vertical Steel Corner Posts
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, h + 0.08, 0.16), trimMat);
      post.position.set(sx * (w / 2 - 0.04), h / 2, sz * (d / 2 - 0.04));
      grp.add(post);
    });
    // Vertical Corrugated Steel Side Ribs + Double End Cargo Door Locking Bars
    const longLen = 6.4, ribCount = 8;
    for (let i = 0; i < ribCount; i++) {
      const off = -longLen / 2 + 0.55 + (i / (ribCount - 1)) * (longLen - 1.1);
      if (alongZ) {
        [-w / 2 - 0.03, w / 2 + 0.03].forEach((rx) => {
          const rib = new THREE.Mesh(new THREE.BoxGeometry(0.06, h - 0.32, 0.18), cMat);
          rib.position.set(rx, h / 2, off); grp.add(rib);
        });
      } else {
        [-d / 2 - 0.03, d / 2 + 0.03].forEach((rz) => {
          const rib = new THREE.Mesh(new THREE.BoxGeometry(0.18, h - 0.32, 0.06), cMat);
          rib.position.set(off, h / 2, rz); grp.add(rib);
        });
      }
    }
    // End Double Cargo Door Vertical Steel Locking Rods + Center Seam
    [-0.42, -0.14, 0.14, 0.42].forEach((bo) => {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, h - 0.28, 6), metMat);
      if (alongZ) rod.position.set(bo * 1.4, h / 2, d / 2 + 0.05);
      else rod.position.set(w / 2 + 0.05, h / 2, bo * 1.4);
      grp.add(rod);
    });
    grp.position.set(x, y, z);
    worldGroup.add(grp);
    worldColliders.push({
      minX: x - w / 2 - 0.04, maxX: x + w / 2 + 0.04,
      minY: y, maxY: y + h + 0.10,
      minZ: z - d / 2 - 0.04, maxZ: z + d / 2 + 0.04,
      solidTop: true
    });
  };
  const addRoadBarrier = (x, y, z, alongZ = false) => {
    const w = alongZ ? 0.55 : 2.6, d = alongZ ? 2.6 : 0.55;
    addBox(x, y, z, w, 0.95, d, concMat, true);
    addBox(x, y + 0.72, z, w + 0.04, 0.22, d + 0.04, new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.5 }), false);
  };
  // ==================== HIGH-DETAIL 3D MONUMENT INTERIOR & EXTERIOR PROPS ====================
  const addCargoPallet = (x, y, z) => {
    addBox(x, y, z, 1.55, 0.16, 1.35, woodMat, false);
    addBox(x - 0.30, y + 0.16, z - 0.18, 0.74, 0.68, 0.72, woodCrateMat, true);
    addBox(x + 0.36, y + 0.16, z + 0.18, 0.64, 0.54, 0.64, milCrateMat, true);
    addBox(x - 0.12, y + 0.84, z - 0.10, 0.62, 0.46, 0.56, rustMat, false);
  };
  const addLockerBank = (x, y, z, alongZ = false) => {
    const w = alongZ ? 0.62 : 2.1, d = alongZ ? 2.1 : 0.62;
    const lkM = new THREE.MeshStandardMaterial({ map: getTex('metal'), color: 0x3f5468, roughness: 0.48, metalness: 0.62 });
    addBox(x, y, z, w, 2.15, d, lkM, true);
    for (let i = -1; i <= 1; i++) {
      const ox = alongZ ? 0.32 : i * 0.66;
      const oz = alongZ ? i * 0.66 : 0.32;
      addBox(x + ox, y + 1.68, z + oz, alongZ ? 0.04 : 0.42, 0.16, alongZ ? 0.42 : 0.04, drkMat, false);
      addBox(x + ox, y + 1.10, z + oz, alongZ ? 0.05 : 0.08, 0.14, alongZ ? 0.08 : 0.05, metMat, false);
    }
  };
  const addControlConsole = (x, y, z, alongZ = false) => {
    const w = alongZ ? 0.95 : 2.8, d = alongZ ? 2.8 : 0.95;
    addBox(x, y, z, w, 0.92, d, drkMat, true);
    addBox(x, y + 0.92, z, alongZ ? 0.65 : 2.6, 0.36, alongZ ? 2.6 : 0.65, metMat, false);
    [-0.75, 0, 0.75].forEach((off, idx) => {
      const mx = alongZ ? x : x + off, mz = alongZ ? z + off : z;
      addBox(mx, y + 1.28, mz, alongZ ? 0.10 : 0.64, 0.46, alongZ ? 0.64 : 0.10, drkMat, false);
      addBox(mx + (alongZ ? 0.06 : 0), y + 1.34, mz + (alongZ ? 0 : 0.06), alongZ ? 0.03 : 0.54, 0.34, alongZ ? 0.54 : 0.03, idx === 1 ? ledGrn : (idx === 0 ? ledCyan : ledYel), false);
    });
  };
  const addCoolerFridge = (x, y, z, alongZ = false) => {
    const w = alongZ ? 0.85 : 2.2, d = alongZ ? 2.2 : 0.85;
    addBox(x, y, z, w, 2.25, d, whtMat, true);
    addBox(x + (alongZ ? 0.44 : 0), y + 0.45, z + (alongZ ? 0 : 0.44), alongZ ? 0.06 : 1.85, 1.48, alongZ ? 1.85 : 0.06, glassMat, false);
    addBox(x + (alongZ ? 0.36 : 0), y + 1.98, z + (alongZ ? 0 : 0.36), alongZ ? 0.12 : 1.75, 0.16, alongZ ? 1.75 : 0.12, ledCyan, false);
  };
  const addToolCabinet = (x, y, z) => {
    addBox(x, y, z, 1.25, 1.15, 0.68, redMat, true);
    [0.24, 0.52, 0.80].forEach((dy) => addBox(x, y + dy, z + 0.35, 1.04, 0.06, 0.04, whtMat, false));
    addBox(x, y + 1.15, z, 1.28, 0.06, 0.72, drkMat, false);
  };
  const addBunkBed = (x, y, z, alongZ = false) => {
    const w = alongZ ? 1.05 : 2.15, d = alongZ ? 2.15 : 1.05;
    const matM = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 });
    [[-w / 2 + 0.08, -d / 2 + 0.08], [w / 2 - 0.08, -d / 2 + 0.08], [-w / 2 + 0.08, d / 2 - 0.08], [w / 2 - 0.08, d / 2 - 0.08]].forEach(([px, pz]) => {
      addBox(x + px, y, z + pz, 0.10, 1.85, 0.10, metMat, false);
    });
    addBox(x, y + 0.42, z, w - 0.12, 0.22, d - 0.12, matM, true);
    addBox(x, y + 1.38, z, w - 0.12, 0.22, d - 0.12, matM, false);
    addBox(x - (alongZ ? 0 : 0.68), y + 0.64, z - (alongZ ? 0.68 : 0), alongZ ? 0.68 : 0.42, 0.12, alongZ ? 0.42 : 0.68, whtMat, false);
  };
  const addOverheadPipe = (x, y, z, len, alongZ = false, colHex = 0xb91c1c) => {
    const pM = new THREE.MeshStandardMaterial({ color: colHex, roughness: 0.44, metalness: 0.62 });
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, len, 8), pM);
    if (alongZ) pipe.rotation.x = Math.PI / 2;
    else pipe.rotation.z = Math.PI / 2;
    pipe.position.set(x, y, z);
    worldGroup.add(pipe);
  };
  const addFuelTanker = (x, y, z, alongZ = false) => {
    const grp = new THREE.Group();
    const tnM = new THREE.MeshStandardMaterial({ map: getTex('metal'), color: 0xd1d5db, roughness: 0.36, metalness: 0.68 });
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.22, 7.6, 14), tnM);
    tank.rotation.z = Math.PI / 2; tank.position.set(0, 2.05, 0); tank.castShadow = true; tank.receiveShadow = true;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 1.2, 14), redMat);
    band.rotation.z = Math.PI / 2; band.position.set(0, 2.05, 0);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.42, 2.2), drkMat);
    frame.position.set(0, 0.82, 0); frame.castShadow = true;
    grp.add(tank, band, frame);
    [-2.8, -1.6, 2.4].forEach((wx) => {
      [-1.05, 1.05].forEach((wz) => {
        const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.30, 10), drkMat);
        wh.rotation.x = Math.PI / 2; wh.position.set(wx, 0.46, wz); grp.add(wh);
      });
    });
    grp.position.set(x, y, z);
    if (alongZ) grp.rotation.y = Math.PI / 2;
    worldGroup.add(grp);
    const hx = alongZ ? 1.4 : 4.2, hz = alongZ ? 4.2 : 1.4;
    worldColliders.push({ minX: x - hx, maxX: x + hx, minY: y, maxY: y + 3.3, minZ: z - hz, maxZ: z + hz, solidTop: true });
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
    // Bunker interior props (upgraded control console, lockers, pallets & overhead piping!)
    addDeskMonitor(bx - 2.6, by + 0.25, bz - 2.1, false);
    addControlConsole(bx - 0.2, by + 0.25, bz - 2.4, false);
    addLockerBank(bx - 3.9, by + 0.25, bz + 0.4, true);
    addCargoPallet(bx + 2.8, by + 0.25, bz + 1.2);
    addOverheadPipe(bx, by + 3.35, bz - 1.4, 8.8, false, 0xb91c1c);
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
    // Shop & Garage Interior Furniture (upgraded illuminated coolers, tool chest, lockers & pallets!)
    addDeskMonitor(sx - 4.2, by + 0.3, sz - 5.2, false); // checkout counter
    addCoolerFridge(sx - 0.6, by + 0.3, sz - 5.9, false);
    addToolCabinet(sx + 5.6, by + 0.3, sz - 2.8);
    addCargoPallet(sx + 2.6, by + 0.3, sz - 5.0);
    addOverheadPipe(sx + 3.8, by + 4.1, sz - 2.0, 11.5, true, 0xeab308);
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
    // Backroom Recycler, Glass Cooler Fridges, Lockers, Pallets & Stocked Store Aisles!
    addRecycler(mx - 8.4, by + 0.3, mz - 7.0);
    addCoolerFridge(mx - 3.8, by + 0.3, mz - 7.9, false);
    addCoolerFridge(mx + 0.4, by + 0.3, mz - 7.9, false);
    addLockerBank(mx + 9.8, by + 0.3, mz - 6.8, true);
    addCargoPallet(mx - 9.0, by + 0.3, mz + 3.2);
    addOverheadPipe(mx, by + 4.45, mz - 4.0, 20.4, false, 0x64748b);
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
      addControlConsole(rx + 1.8, by + 0.3, rz - 1.6, false);
      addLockerBank(rx - 4.3, by + 0.3, rz + 0.5, true);
      if (idx === 0) addRecycler(rx - 0.6, by + 0.3, rz - 1.5);
      else addCargoPallet(rx - 1.2, by + 0.3, rz - 1.3);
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
    worldColliders.push({ minX: mx - 20.4, maxX: mx - 17.6, minY: by, maxY: by + 10, minZ: mz - 16.4, maxZ: mz - 13.6 });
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
    // Hangar interior: cargo pallets, mechanic tool chests, lockers, recycler, fuel tanker & overhead pipes!
    addRecycler(hx - 8, by + 0.1, hz - 7.6);
    addToolCabinet(hx - 2, by + 0.1, hz - 7.8);
    addLockerBank(hx + 2, by + 0.1, hz - 8.0, false);
    addCargoPallet(hx - 7, by + 0.1, hz + 6.5);
    addCargoPallet(hx + 8, by + 0.1, hz + 6.5);
    addOverheadPipe(hx, by + 7.6, hz - 3.0, 22.0, false, 0xeab308);
    addFuelTanker(mx + 6, by + 0.1, mz + 3.5, false);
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
    addBunkBed(cx + 2.2, by + 0.3, cz + 1.2, false);
    addLockerBank(cx - 0.4, by + 0.3, cz - 2.6, false);
    addCargoPallet(cx - 2.6, by + 0.3, cz + 1.8);
    addRecycler(cx - 2.4, by + 0.3, cz - 2.3);
    addCeilingLamp(cx, by + 3.5, cz, 0xfde68a);
    // Upgraded Wooden Coastal Pier extending west + lamp posts (walkable top)!
    addBox(mx - 12, by - 0.1, mz + 1, 14, 0.35, 3.8, woodMat, false);
    worldColliders.push({ minX: mx - 19, maxX: mx - 5, minY: by - 0.4, maxY: by + 0.25, minZ: mz - 0.9, maxZ: mz + 2.9, walkTop: true });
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
    addControlConsole(hx - 4.2, by + 0.35, hz - 6.0, false);
    addControlConsole(hx + 4.2, by + 0.35, hz - 6.0, false);
    addToolCabinet(hx + 8.6, by + 0.35, hz - 5.6);
    addLockerBank(hx - 11.6, by + 0.35, hz + 0.2, true);
    addCargoPallet(hx + 10.2, by + 0.35, hz + 4.4);
    addOverheadPipe(hx, by + 6.9, hz - 4.2, 24.4, false, 0xb91c1c);
    addOverheadPipe(hx, by + 6.9, hz + 3.4, 24.4, false, 0x0284c7);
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
    worldColliders.push({ minX: tx + 3.6, maxX: tx + 8.4, minY: by, maxY: by + 10, minZ: tz - 14.4, maxZ: tz - 9.6 });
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

  // ===== RADTOWN #8 (NEW!): 🚀 КОСМОДРОМ (LAUNCH SITE — ROCKET ON PAD, GANTRY TOWER, ASSEMBLY HANGAR & RED VAULT!) =====
  {
    const { x: mx, z: mz } = monPos('launch_site');
    const by = getTerrainHeight(mx, mz);
    // Massive Reinforced Concrete Launch Complex Apron
    addBox(mx, by - 0.35, mz, 96, 0.5, 92, concMat, false);
    addBox(mx, by + 0.14, mz + 26, 16, 0.10, 38, asphMat, false);
    // Concrete Blast Deflector Launch Pad (North-East)
    const lx = mx + 22, lz = mz - 18;
    addBox(lx, by + 0.1, lz, 24, 2.2, 24, concMat, true);
    addBox(lx, by + 2.3, lz, 20, 0.35, 20, drkMat, false);
    // Towering 3D Multi-Stage Space Rocket Standing on the Pad!
    const rOrg = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.52, metalness: 0.35 });
    const coreStage = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.5, 22, 16), whtMat);
    coreStage.position.set(lx, by + 14.5, lz); coreStage.castShadow = true; worldGroup.add(coreStage);
    const fuelBand = new THREE.Mesh(new THREE.CylinderGeometry(2.42, 2.42, 7.5, 16), rOrg);
    fuelBand.position.set(lx, by + 11.5, lz); worldGroup.add(fuelBand);
    const noseCone = new THREE.Mesh(new THREE.ConeGeometry(2.3, 7.5, 16), whtMat);
    noseCone.position.set(lx, by + 29.2, lz); noseCone.castShadow = true; worldGroup.add(noseCone);
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.32, 4.2, 8), redMat);
    spire.position.set(lx, by + 34.8, lz); worldGroup.add(spire);
    // 4 Side Solid Rocket Boosters + Engine Nozzles + Solid Rocket Collider!
    worldColliders.push({ minX: lx - 4.3, maxX: lx + 4.3, minY: by + 2.2, maxY: by + 35, minZ: lz - 4.3, maxZ: lz + 4.3, solidTop: false });
    [[3.3, 0], [-3.3, 0], [0, 3.3], [0, -3.3]].forEach(([bx, bz]) => {
      const bst = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.02, 14.5, 12), whtMat);
      bst.position.set(lx + bx, by + 10.2, lz + bz); bst.castShadow = true; worldGroup.add(bst);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.92, 2.4, 12), redMat);
      cap.position.set(lx + bx, by + 18.6, lz + bz); worldGroup.add(cap);
      const noz = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.6, 10), drkMat);
      noz.position.set(lx + bx, by + 2.9, lz + bz); worldGroup.add(noz);
    });
    // Tall Red-and-White Steel Gantry Launch Tower Beside Rocket!
    const gx = lx + 9.2, gz = lz;
    for (let lv = 0; lv < 7; lv++) {
      const ly = by + 2.3 + lv * 4.4;
      const mCol = lv % 2 === 0 ? redMat : whtMat;
      [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]].forEach(([cx, cz]) => {
        addBox(gx + cx, ly, gz + cz, 0.42, 4.4, 0.42, mCol, lv === 0);
      });
      addBox(gx, ly + 4.2, gz, 5.2, 0.28, 5.2, drkMat, false);
    }
    addBox(gx - 3.6, by + 24.5, gz, 5.2, 0.45, 1.4, redMat, false); // Umbilical Swing Arm!
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    beacon.position.set(gx, by + 34.0, gz); worldGroup.add(beacon);

    // Main Rocket Assembly Building (Cobalt/Concrete Hangar, West Side) with Glass Windows & Crane!
    const hx = mx - 20, hz = mz - 6;
    addBox(hx, by + 0.1, hz, 30, 0.25, 24, tileMat, false);
    addBox(hx, by + 0.1, hz - 11.8, 30, 11.5, 0.65, concMat, true);
    addBox(hx - 14.8, by + 0.1, hz, 0.65, 11.5, 24, concMat, true);
    addBox(hx + 14.8, by + 0.1, hz, 0.65, 3.2, 24, concMat, true);
    addGlassWindow(hx + 14.8, by + 3.4, hz, 18, 4.5, true);
    addBox(hx + 14.8, by + 8.0, hz, 0.65, 3.6, 24, metMat, false);
    addBox(hx - 9.5, by + 0.1, hz + 11.8, 11, 11.5, 0.65, concMat, true);
    addBox(hx + 9.5, by + 0.1, hz + 11.8, 11, 11.5, 0.65, concMat, true);
    addBox(hx, by + 7.2, hz + 11.8, 8.6, 4.4, 0.72, redMat, false);
    addBox(hx, by + 11.6, hz, 31.2, 0.65, 25.2, rustMat, false);
    addBox(hx, by + 9.4, hz, 28, 0.55, 0.65, new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.4 }), false);
    addServerRack(hx - 12.2, by + 0.35, hz - 8.5);
    addServerRack(hx - 10.2, by + 0.35, hz - 8.5);
    addControlConsole(hx - 4.0, by + 0.35, hz - 9.2, false);
    addControlConsole(hx + 3.6, by + 0.35, hz - 9.2, false);
    addLockerBank(hx - 13.4, by + 0.35, hz + 2.0, true);
    addToolCabinet(hx + 11.8, by + 0.35, hz - 2.5);
    addCargoPallet(hx - 10.5, by + 0.35, hz + 6.8);
    addCargoPallet(hx + 10.5, by + 0.35, hz + 6.8);
    addOverheadPipe(hx, by + 10.4, hz - 5.5, 28.0, false, 0xb91c1c);
    addOverheadPipe(hx, by + 10.4, hz + 5.5, 28.0, false, 0xeab308);
    addFuelTanker(lx - 15.5, by + 0.1, lz - 6, true);
    addDeskMonitor(hx + 10.2, by + 0.35, hz - 8.8, false);
    addCeilingLamp(hx - 6.5, by + 11.2, hz, 0xfef3c7);
    addCeilingLamp(hx + 6.5, by + 11.2, hz, 0xbae6fd);

    // Twin Cryogenic Liquid-Fuel Silos + Public Recycler
    [-8, 0].forEach((sz) => {
      const silo = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 11.5, 14), whtMat);
      silo.position.set(mx - 36, by + 5.8, mz + 16 + sz * 1.1); silo.castShadow = true; worldGroup.add(silo);
      worldColliders.push({ minX: mx - 39.5, maxX: mx - 32.5, minY: by, maxY: by + 12, minZ: mz + 12.5 + sz * 1.1, maxZ: mz + 19.5 + sz * 1.1 });
    });
    addRecycler(mx - 12, by + 0.15, mz + 24);

    // 🟥 RED KEYCARD VAULT AT LAUNCH SITE -> 3 ELITE CRATES!
    addKeycardRoom(mx + 18, by, mz + 22, 'card_red', '🟥 КРАСНОЕ ХРАНИЛИЩЕ (КОСМОДРОМ)', (rx, ry, rz, arr) => {
      addServerRack(rx - 2.6, ry, rz - 2.2);
      addDeskMonitor(rx + 2.4, ry, rz - 2.2, false);
      arr.push(spawnLootCrate(rx - 2.0, ry, rz - 0.6, true, true, 'radtown'));
      arr.push(spawnLootCrate(rx,       ry, rz - 0.6, true, true, 'radtown'));
      arr.push(spawnLootCrate(rx + 2.0, ry, rz - 0.6, true, true, 'radtown'));
    });

    const sp = makeSignSprite('🚀 КОСМОДРОМ (☢️ РАДИАЦИЯ • 🟥 КРАСНОЕ ХРАНИЛИЩЕ)', 'rgba(32,12,12,0.94)', '#f87171');
    sp.position.set(mx, by + 39, mz - 12); worldGroup.add(sp);
    spawnLootCrate(hx - 6, by + 0.35, hz + 2, true, false, 'radtown');
    spawnLootCrate(hx + 6, by + 0.35, hz - 3, true, false, 'radtown');
    spawnLootCrate(lx - 13, by + 0.1, lz + 10, true, false, 'radtown');
    spawnLootCrate(mx - 22, by + 0.1, mz + 26, false, false, 'radtown');
    spawnBarrel(mx - 6, mz + 32, true); spawnBarrel(mx - 4, mz + 33, false);
    spawnBarrel(mx + 10, mz + 34, true); spawnBarrel(mx + 12, mz + 35, false);
    addContainer(mx - 4, by + 0.1, mz + 14, 0x991b1b, true);
    addContainer(mx + 6, by + 0.1, mz + 6, 0x1e40af, false);
    scientistSpawnPoints.push({ x: mx - 4,  z: mz + 24, homeX: mx, homeZ: mz + 12, mon: 'Космодром' });
    scientistSpawnPoints.push({ x: mx + 14, z: mz + 6,  homeX: mx + 12, homeZ: mz, mon: 'Космодром' });
    scientistSpawnPoints.push({ x: hx,      z: hz + 14, homeX: hx, homeZ: hz + 6, mon: 'Космодром' });
    scientistSpawnPoints.push({ x: mx + 26, z: mz + 18, homeX: mx + 18, homeZ: mz + 14, mon: 'Космодром' });
  }

  // ===== RADTOWN #9 (NEW!): 🚂 Ж/Д ДЕПО (TRAIN YARD — LOCOMOTIVES, BOXCARS, REPAIR DEPOT, CONTROL TOWER & BLUE ROOM!) =====
  {
    const { x: mx, z: mz } = monPos('trainyard');
    const by = getTerrainHeight(mx, mz);
    addBox(mx, by - 0.35, mz, 86, 0.5, 76, concMat, false);

    // Parallel Twin Steel Railroad Tracks with Wooden Sleepers!
    [-12, 6].forEach((tz) => {
      addBox(mx, by + 0.12, mz + tz - 1.1, 78, 0.14, 0.18, metMat, false);
      addBox(mx, by + 0.12, mz + tz + 1.1, 78, 0.14, 0.18, metMat, false);
      for (let rx = -36; rx <= 36; rx += 3.0) {
        addBox(mx + rx, by + 0.08, mz + tz, 0.45, 0.10, 3.0, woodMat, false);
      }
    });

    // Helper: Detailed 3D Rusted Diesel Locomotive & Freight Boxcar!
    const addTrainCar = (tx, tz, isLoco = false, colHex = 0x7c2d12) => {
      const cM = new THREE.MeshStandardMaterial({ map: getTex('rust_metal'), color: colHex, roughness: 0.65, metalness: 0.52 });
      const len = isLoco ? 15.5 : 13.5;
      addBox(tx, by + 0.72, tz, len, 0.42, 3.1, drkMat, true); // heavy chassis
      if (isLoco) {
        addBox(tx - 3.2, by + 1.14, tz, 8.2, 2.35, 2.75, cM, true);  // long diesel engine hood
        addBox(tx + 3.6, by + 1.14, tz, 4.4, 3.35, 3.05, cM, true);  // raised driver cab
        addGlassWindow(tx + 5.85, by + 2.8, tz, 2.4, 1.1, true);
        addBox(tx - 6.8, by + 3.45, tz, 0.65, 1.1, 0.65, drkMat, false); // exhaust stack
        addBox(tx - 7.6, by + 0.65, tz, 0.75, 0.85, 3.0, redMat, false); // front cowcatcher bumper
        addBox(tx - 7.4, by + 2.6, tz, 0.18, 0.55, 0.55, ledYel, false); // headlight
      } else {
        addBox(tx, by + 1.14, tz, len - 0.6, 3.15, 2.95, cM, true);  // freight boxcar body
        addBox(tx, by + 4.30, tz, len - 0.2, 0.22, 3.15, rustMat, false);
      }
      // Bogie Steel Wheels
      [-4.6, -2.8, 2.8, 4.6].forEach((wx) => {
        [-1.35, 1.35].forEach((wz) => {
          const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.22, 10), metMat);
          wh.rotation.x = Math.PI / 2; wh.position.set(tx + wx, by + 0.52, tz + wz); worldGroup.add(wh);
        });
      });
    };
    addTrainCar(mx - 14, mz + 6, true, 0x991b1b);
    addTrainCar(mx + 3,  mz + 6, false, 0x1e3a8a);
    addTrainCar(mx + 20, mz + 6, false, 0x3f6212);
    addTrainCar(mx + 18, mz - 12, true, 0x854d0e);

    // Big Steel Locomotive Repair Depot Hangar (North-West, straddling track!)
    const dx = mx - 14, dz = mz - 12;
    addBox(dx, by + 0.1, dz - 7.8, 28, 8.2, 0.55, metMat, true);
    addBox(dx, by + 0.1, dz + 7.8, 28, 8.2, 0.55, metMat, true);
    addBox(dx, by + 8.3, dz, 29.0, 0.55, 16.6, rustMat, false);
    addBox(dx, by + 6.9, dz, 26.5, 0.45, 0.55, new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.4 }), false);
    addCeilingLamp(dx - 7, by + 8.0, dz, 0xfef3c7);
    addCeilingLamp(dx + 7, by + 8.0, dz, 0xfef3c7);
    addToolCabinet(dx - 11.5, by + 0.15, dz - 5.8);
    addToolCabinet(dx + 9.5, by + 0.15, dz - 5.8);
    addLockerBank(dx + 2.0, by + 0.15, dz - 6.6, false);
    addCargoPallet(dx - 11.0, by + 0.15, dz + 5.6);
    addCargoPallet(dx + 9.5, by + 0.15, dz + 5.6);
    addOverheadPipe(dx, by + 7.4, dz - 4.6, 26.5, false, 0xb91c1c);
    addRecycler(dx - 6, by + 0.15, dz - 5.2);

    // 2-Story Switch Control Tower + Water Tower (South)
    const tx = mx - 24, tz = mz + 22;
    addBox(tx, by + 0.1, tz, 9.2, 5.2, 8.2, brickMat, true);
    addGlassWindow(tx, by + 5.3, tz - 4.0, 7.6, 2.4, false);
    addGlassWindow(tx, by + 5.3, tz + 4.0, 7.6, 2.4, false);
    addBox(tx, by + 7.8, tz, 10.2, 0.45, 9.2, rustMat, false);
    // Tall Steel Railway Water Tower
    const wtx = mx + 26, wtz = mz - 22;
    [[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]].forEach(([px, pz]) => addBox(wtx + px, by + 0.1, wtz + pz, 0.42, 9.5, 0.42, drkMat, true));
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 4.6, 14), rustMat);
    tank.position.set(wtx, by + 11.8, wtz); tank.castShadow = true; worldGroup.add(tank);
    const roofC = new THREE.Mesh(new THREE.ConeGeometry(4.0, 2.2, 14), drkMat);
    roofC.position.set(wtx, by + 15.2, wtz); worldGroup.add(roofC);

    // 🟦 BLUE KEYCARD ROOM AT TRAIN YARD -> RED KEYCARD + ELITE CRATES!
    addKeycardRoom(mx + 14, by, mz + 22, 'card_blue', '🟦 СИНЯЯ КОМНАТА (Ж/Д ДЕПО)', (rx, ry, rz, arr) => {
      addDeskMonitor(rx, ry, rz - 2.0, false);
      arr.push(spawnKeycardPickup(rx + 0.5, ry + 0.90, rz - 1.9, 'card_red'));
      arr.push(spawnLootCrate(rx - 2.0, ry, rz - 1.0, true, true, 'radtown'));
      arr.push(spawnLootCrate(rx + 2.0, ry, rz - 1.0, true, true, 'radtown'));
    });

    const sp = makeSignSprite('🚂 Ж/Д ДЕПО (☢️ РАДИАЦИЯ • 🟦 СИНЯЯ КОМНАТА)', 'rgba(20,24,34,0.94)', '#7dd3fc');
    sp.position.set(mx, by + 19.5, mz); worldGroup.add(sp);
    spawnLootCrate(dx + 4, by + 0.15, dz - 5.2, true, false, 'radtown');
    spawnLootCrate(dx - 8, by + 0.15, dz + 5.2, true, false, 'radtown');
    spawnLootCrate(mx - 4, by + 0.1, mz + 16, false, false, 'radtown');
    spawnLootCrate(mx + 26, by + 0.1, mz + 14, true, false, 'radtown');
    spawnKeycardPickup(tx + 5.2, by + 0.85, tz, 'card_green');
    spawnBarrel(mx - 12, mz + 24, true); spawnBarrel(mx - 10, mz + 25, false);
    spawnBarrel(mx + 4, mz - 24, true);  spawnBarrel(mx + 6, mz - 23, false);
    scientistSpawnPoints.push({ x: mx - 6,  z: mz + 14, homeX: mx, homeZ: mz + 8, mon: 'Ж/Д Депо' });
    scientistSpawnPoints.push({ x: mx + 12, z: mz - 2,  homeX: mx + 8, homeZ: mz - 4, mon: 'Ж/Д Депо' });
    scientistSpawnPoints.push({ x: mx - 18, z: mz - 4,  homeX: mx - 14, homeZ: mz - 10, mon: 'Ж/Д Депо' });
  }

  // ===== RADTOWN #10 (NEW!): ⚓ МОРСКОЙ ПОРТ (HARBOR — CARGO SHIP BERTH, GANTRY CRANES, WAREHOUSE, GREEN ROOM & BOAT DOCK!) =====
  {
    const { x: mx, z: mz } = monPos('harbor'); // x=3740, z=0
    const by = 3.0;
    const pierY = HARBOR_DOCK.pierY; // 3.15
    const pierEdgeX = HARBOR_DOCK.pierEdgeX; // 3848
    const craneBlu = new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.44, metalness: 0.62 });
    const craneYel = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.42, metalness: 0.45 });

    // 1. Concrete Terminal Yard (x: 3684..3804, z: -48..+48) + Concrete Deep-Water Pier Jetty (x: 3800..3848, z: -46..+46)!
    addBox(mx, by - 0.30, mz, 118, 0.45, 96, concMat, false);
    addBox(3824, pierY - 3.6, mz, 48, 3.6, 92, concMat, false);
    worldColliders.push({ minX: 3798, maxX: pierEdgeX, minY: -2, maxY: pierY, minZ: -46, maxZ: 46, walkTop: true });
    // Yellow Safety Quay Edge Stripe + Black Rubber Marine Fenders + Iron Mooring Bollards along Berth Wall (x=3848)!
    addBox(pierEdgeX - 0.45, pierY + 0.02, mz, 0.9, 0.08, 91, craneYel, false);
    for (let bz = -38; bz <= 38; bz += 12) {
      addBox(pierEdgeX + 0.35, pierY - 1.4, bz, 0.7, 2.2, 1.4, drkMat, false);
      const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.72, 10), drkMat);
      bol.position.set(pierEdgeX - 1.3, pierY + 0.36, bz); worldGroup.add(bol);
    }
    // Concrete Support Pilings beneath Pier over Harbor Basin
    for (let px = 3808; px <= 3844; px += 12) {
      for (let pz = -42; pz <= 42; pz += 14) {
        const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.75, 9.5, 8), concMat);
        pil.position.set(px, pierY - 4.8, pz); worldGroup.add(pil);
      }
    }

    // 2. Two Towering 24m Blue-and-Yellow Port Container Gantry Cranes Overhanging the Cargo Ship Berth!
    [-22, 22].forEach((cz) => {
      const cx = 3832;
      [[-5.5, -5.5], [5.5, -5.5], [-5.5, 5.5], [5.5, 5.5]].forEach(([lx, lz]) => {
        addBox(cx + lx, pierY, cz + lz, 0.85, 19.5, 0.85, craneBlu, true);
      });
      // Upper Bridge Girder + Long Boom Arm Extending Out Over Docked Cargo Ship (x: 3818..3866)!
      addBox(cx + 8, pierY + 19.5, cz, 48, 1.6, 4.2, craneBlu, false);
      addBox(cx + 8, pierY + 21.2, cz, 46, 0.5, 0.8, craneYel, false);
      addBox(cx + 12, pierY + 17.6, cz, 3.8, 2.2, 3.4, craneYel, false); // operator trolley cab
      // Hanging Spreader Frame & Steel Cables
      [-1.1, 1.1].forEach((ox) => {
        const cab = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 9.0, 6), drkMat);
        cab.position.set(cx + 12 + ox, pierY + 13.0, cz); worldGroup.add(cab);
      });
      addBox(cx + 12, pierY + 8.4, cz, 3.4, 0.45, 5.2, craneYel, false);
      addCeilingLamp(cx + 12, pierY + 17.2, cz, 0xfef3c7);
    });

    // 3. Large Port Cargo Warehouse (West Side of Terminal) with Interior Crates & Glass Office!
    const wx = mx - 18, wz = -22;
    addBox(wx, by + 0.1, wz, 26, 0.25, 18, tileMat, false);
    addBox(wx, by + 0.1, wz - 8.8, 26, 7.6, 0.55, brickMat, true);
    addBox(wx - 12.8, by + 0.1, wz, 0.55, 7.6, 18, brickMat, true);
    addBox(wx + 12.8, by + 0.1, wz, 0.55, 2.2, 18, brickMat, true);
    addGlassWindow(wx + 12.8, by + 2.4, wz, 13.5, 3.0, true);
    addBox(wx + 12.8, by + 5.5, wz, 0.55, 2.2, 18, metMat, false);
    addBox(wx - 7.8, by + 0.1, wz + 8.8, 10.2, 7.6, 0.55, brickMat, true);
    addBox(wx + 7.8, by + 0.1, wz + 8.8, 10.2, 7.6, 0.55, brickMat, true);
    addBox(wx, by + 5.2, wz + 8.8, 6.2, 2.5, 0.62, craneBlu, false);
    addBox(wx, by + 7.7, wz, 27.2, 0.55, 19.2, rustMat, false);
    addStoreShelf(wx - 10.5, by + 0.35, wz - 1.5, 7.0, true);
    addCargoPallet(wx - 5.0, by + 0.35, wz - 5.2);
    addCargoPallet(wx + 1.5, by + 0.35, wz - 5.2);
    addLockerBank(wx - 11.4, by + 0.35, wz + 4.8, true);
    addToolCabinet(wx + 9.8, by + 0.35, wz + 4.6);
    addControlConsole(wx + 5.5, by + 0.35, wz - 6.6, false);
    addOverheadPipe(wx, by + 6.9, wz - 3.2, 24.4, false, 0x0284c7);
    addDeskMonitor(wx + 8.5, by + 0.35, wz - 6.2, false);
    addCeilingLamp(wx - 5.5, by + 7.3, wz, 0xfef3c7);
    addCeilingLamp(wx + 5.5, by + 7.3, wz, 0xbae6fd);

    // 4. Harbor Master Control Tower + Public Recycler + 🟩 Green Keycard Room (Blue Card Inside!)
    const tx = mx + 22, tz = -34;
    addBox(tx, by + 0.1, tz, 9.0, 6.4, 8.0, concMat, true);
    addGlassWindow(tx + 4.45, by + 6.5, tz, 6.6, 2.6, true);
    addGlassWindow(tx, by + 6.5, tz + 3.95, 7.4, 2.6, false);
    addBox(tx, by + 9.2, tz, 9.8, 0.45, 8.8, craneBlu, false);
    const portBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
    portBeacon.position.set(tx, by + 10.4, tz); worldGroup.add(portBeacon);

    addRecycler(mx + 14, by + 0.15, 28);
    addKeycardRoom(mx - 14, by, 24, 'card_green', '🟩 ЗЕЛЁНАЯ КОМНАТА (ПОРТ)', (rx, ry, rz, arr) => {
      addDeskMonitor(rx, ry, rz - 2.0, false);
      arr.push(spawnKeycardPickup(rx + 0.4, ry + 0.90, rz - 1.9, 'card_blue'));
      arr.push(spawnLootCrate(rx - 1.9, ry, rz - 0.8, true, false, 'safe_rt'));
      arr.push(spawnLootCrate(rx + 1.9, ry, rz - 0.8, false, false, 'safe_rt'));
    });

    // Stacked Colorful Port Shipping Containers, Floodlight Poles, Crates & Barrels!
    addContainer(mx + 18, by + 0.1, 4, 0x991b1b, false);
    addContainer(mx + 18, by + 3.2, 4, 0x1e40af, false);
    addContainer(mx + 26, by + 0.1, 14, 0x166534, true);
    addContainer(mx + 44, pierY, -6, 0xb45309, true);
    addContainer(mx + 44, pierY, 34, 0x1e3a8a, true);
    [[-34, 0], [56, -40], [56, 40], [10, -40]].forEach(([lx, lz]) => {
      addBox(mx + lx, by + 0.1, lz, 0.35, 9.5, 0.35, drkMat, true);
      addCeilingLamp(mx + lx, by + 9.7, lz, 0xfef3c7);
    });

    spawnLootCrate(wx - 4, by + 0.35, wz + 2, true, false, 'safe_rt');
    spawnLootCrate(wx + 6, by + 0.35, wz + 2, false, false, 'safe_rt');
    spawnLootCrate(3818, pierY, -14, false, false, 'safe_rt');
    spawnLootCrate(3818, pierY, 18, true, false, 'safe_rt');
    spawnBarrel(mx + 4, 10, true); spawnBarrel(mx + 6, 11, false);
    spawnBarrel(3812, -28, true);  spawnBarrel(3814, -27, false);

    const sp = makeSignSprite('⚓ МОРСКОЙ ПОРТ (ПРИЧАЛ ДЛЯ КАРГО • 🟩 ЗЕЛЁНАЯ КОМНАТА)', 'rgba(8,30,48,0.94)', '#38bdf8');
    sp.scale.set(10.8, 1.4, 1);
    sp.position.set(3815, pierY + 24.5, 0); worldGroup.add(sp);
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

      // Public Repair Bench inside Workshop!
      const rbx = bx - 4.4, rbz = bz - 0.6;
      const repTopM = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.42, metalness: 0.56 });
      addBox(rbx, by + 0.32, rbz, 2.0, 0.98, 1.0, drkMat, true);
      addBox(rbx, by + 1.30, rbz, 2.1, 0.14, 1.08, repTopM, false);
      addBox(rbx - 0.55, by + 1.44, rbz - 0.12, 0.36, 0.28, 0.32, metMat, false);
      const repSp = makeSignSprite('🔧 РЕМОНТНЫЙ ВЕРСТАК (ОБЩИЙ) [E]', 'rgba(38,12,12,0.94)', '#fca5a5');
      repSp.scale.set(4.6, 0.72, 1); repSp.position.set(rbx, by + 2.55, rbz);
      worldGroup.add(repSp);
      outpostVendors.push({ kind: 'repair_bench', label: '🔧 Ремонтный верстак (Outpost)', x: rbx, y: by + 0.32, z: rbz });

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

    // Decorative Shipping Containers, Outpost Radio Comms Tower, Striped Awnings, Sandbag Barricades, Water Well & Parked Military Supply Truck!
    addContainer(ox - 32, by + 0.1, oz - 3, 0x166534, true);
    addContainer(ox + 32, by + 0.1, oz - 3, 0x1e40af, true);
    addContainer(ox - 32, by + 3.2, oz - 3, 0x991b1b, true); // Double-stacked cargo container!

    // Striped Colorful Storefront Awnings + Wooden Supply Pallets outside each shop!
    const awnRed = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.72 });
    const awnBlu = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.72 });
    const awnGrn = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.72 });
    const sandM  = new THREE.MeshStandardMaterial({ color: 0xa1885e, roughness: 0.92 });
    [[ox - 22, oz - 14.0, awnRed], [ox + 22, oz - 14.0, awnBlu], [ox + 22, oz + 10.6, awnGrn]].forEach(([ax, az, aMat]) => {
      const aw = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.18, 2.4), aMat);
      aw.position.set(ax, by + 3.65, az); aw.rotation.x = az < oz ? 0.24 : -0.24; aw.castShadow = true; worldGroup.add(aw);
      // Supply Crates & Pallet beside storefront
      addBox(ax - 6.8, by + 0.15, az + (az < oz ? 1.2 : -1.2), 1.6, 0.22, 1.4, woodMat, false);
      addBox(ax - 6.8, by + 0.37, az + (az < oz ? 1.2 : -1.2), 1.2, 0.85, 1.0, rustMat, true);
    });

    // Sandbag Bunkers & Striped Checkpoint Barrier Arms at North & South Gates!
    [-34, 34].forEach((dz) => {
      [-9.5, 9.5].forEach((sx) => {
        addBox(ox + sx, by + 0.12, oz + dz, 3.2, 0.95, 1.0, sandM, true);
        addBox(ox + sx, by + 1.05, oz + dz, 2.6, 0.45, 0.8, sandM, false);
      });
      const arm = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.16, 0.16), redMat);
      arm.position.set(ox - 3.6, by + 1.35, oz + dz + (dz < 0 ? -1.4 : 1.4));
      arm.rotation.z = 0.22; worldGroup.add(arm);
    });

    // Tall 22m Outpost Radio Communications Mast + Dish + Blinking Red Aviation Light!
    {
      const rx = ox + 32, rz = oz + 8;
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 1.55, 22, 4, 6, true), new THREE.MeshBasicMaterial({ color: 0x94a3b8, wireframe: true }));
      mast.position.set(rx, by + 11.1, rz); worldGroup.add(mast);
      worldColliders.push({ minX: rx - 1.6, maxX: rx + 1.6, minY: by, maxY: by + 12, minZ: rz - 1.6, maxZ: rz + 1.6 });
      const dish = new THREE.Mesh(new THREE.ConeGeometry(1.85, 0.75, 14), whtMat);
      dish.rotation.set(Math.PI / 2 - 0.3, 0.6, 0); dish.position.set(rx - 0.8, by + 17.5, rz - 0.8); worldGroup.add(dish);
      const topLed = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      topLed.position.set(rx, by + 22.3, rz); worldGroup.add(topLed);
    }

    // Outpost Stone Water Well / Fountain + Parked Military Cargo Truck inside Courtyard!
    {
      const wx = ox, wz = oz - 16;
      const well = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.55, 1.05, 12), concMat);
      well.position.set(wx, by + 0.62, wz); well.castShadow = true; worldGroup.add(well);
      worldColliders.push({ minX: wx - 1.5, maxX: wx + 1.5, minY: by, maxY: by + 1.2, minZ: wz - 1.5, maxZ: wz + 1.5, solidTop: true });
      worldColliders.push({ minX: ox - 1.1, maxX: ox + 1.1, minY: by, maxY: by + 0.7, minZ: oz - 1.1, maxZ: oz + 1.1, solidTop: false });
      const waterDisk = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, 0.08, 12), new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.15, metalness: 0.4 }));
      waterDisk.position.set(wx, by + 1.05, wz); worldGroup.add(waterDisk);
      addBox(wx - 1.35, by + 0.1, wz, 0.22, 2.7, 0.22, woodMat, true);
      addBox(wx + 1.35, by + 0.1, wz, 0.22, 2.7, 0.22, woodMat, true);
      const wRoof = new THREE.Mesh(new THREE.ConeGeometry(2.15, 1.05, 4), rustMat);
      wRoof.rotation.y = Math.PI / 4; wRoof.position.set(wx, by + 3.25, wz); worldGroup.add(wRoof);

      // Parked Outpost Armored Cargo Truck (West side of courtyard)
      const tx = ox - 11.5, tz = oz - 4.5;
      const trkM = new THREE.MeshStandardMaterial({ color: 0x365314, roughness: 0.62, metalness: 0.35 });
      addBox(tx, by + 0.72, tz, 2.5, 0.45, 6.2, drkMat, true);
      addBox(tx, by + 1.18, tz + 1.9, 2.35, 1.65, 2.0, trkM, true);
      addGlassWindow(tx, by + 2.0, tz + 2.95, 2.0, 0.72, false);
      addBox(tx, by + 1.18, tz - 1.2, 2.45, 2.1, 3.8, new THREE.MeshStandardMaterial({ color: 0x4d5c38, roughness: 0.85 }), true);
    }

    const spMain = makeSignSprite('🛡️ МИРНЫЙ ГОРОД (OUTPOST • БЕЗ PvP • МАГАЗИНЫ И ВЕРСТАКИ)', 'rgba(6,38,20,0.94)', '#4ade80');
    spMain.scale.set(10.2, 1.4, 1);
    spMain.position.set(ox, by + 15.5, oz); worldGroup.add(spMain);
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

  // 2350 Harvestable Lush Biome-Adapted Trees (Pines, Deciduous Broadleaf Oaks/Birches & Desert Cacti!) across the 10x Island!
  const oakMat1 = new THREE.MeshStandardMaterial({ map: getTex('pine_needles'), normalMap: getNorm('pine_needles'), color: 0x4d9a3e, roughness: 0.84 });
  const oakMat2 = new THREE.MeshStandardMaterial({ map: getTex('pine_needles'), normalMap: getNorm('pine_needles'), color: 0x74b84a, roughness: 0.84 });
  const birchBarkMat = new THREE.MeshStandardMaterial({ map: getTex('bark'), color: 0xd6d3c8, roughness: 0.88 });
  for (let i = 0; i < 2350; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = 115 + rand() * 3480;
    const tx = Math.cos(ang) * dist, tz = Math.sin(ang) * dist;
    const ty = getTerrainHeight(tx, tz);
    if (ty < 2.1 || nearMonument(tx, tz, 14) || distToRoadNetwork(tx, tz, RING_ROAD_R) < 14) continue;
    const biome = getBiomeAt(tx, tz);
    const sc = 0.82 + rand() * 0.72;
    const g = new THREE.Group();
    if (biome === 'desert' && rand() < 0.48) {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * sc, 0.32 * sc, 3.8 * sc, 8), cactusMat);
      stem.position.y = 1.9 * sc; stem.castShadow = true;
      const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * sc, 0.20 * sc, 1.5 * sc, 7), cactusMat);
      armL.position.set(-0.55 * sc, 2.3 * sc, 0); armL.rotation.z = 0.45;
      const armR = armL.clone(); armR.position.set(0.52 * sc, 2.6 * sc, 0); armR.rotation.z = -0.45;
      g.add(stem, armL, armR);
    } else if (biome === 'forest' && rand() < 0.38) {
      // Lush Deciduous Oak / Birch Broadleaf Tree!
      const isBirch = rand() < 0.45;
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.20 * sc, 0.36 * sc, 4.2 * sc, 8), isBirch ? birchBarkMat : barkMat);
      tr.position.y = 2.1 * sc; tr.castShadow = true; tr.receiveShadow = true;
      const lm = isBirch ? oakMat2 : oakMat1;
      const cr1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.15 * sc, 1), lm);
      cr1.position.set(0, 4.9 * sc, 0); cr1.scale.set(1.15, 0.92, 1.10); cr1.castShadow = true; cr1.receiveShadow = true;
      const cr2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.55 * sc, 1), oakMat2);
      cr2.position.set(0.95 * sc, 4.2 * sc, 0.65 * sc); cr2.castShadow = true;
      const cr3 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45 * sc, 1), oakMat1);
      cr3.position.set(-0.85 * sc, 4.4 * sc, -0.55 * sc); cr3.castShadow = true;
      g.add(tr, cr1, cr2, cr3);
    } else {
      const fMat1 = biome === 'snow' ? snowPineMat : pineMat1;
      const fMat2 = biome === 'snow' ? snowPineMat : pineMat2;
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * sc, 0.44 * sc, 5.2 * sc, 9), barkMat);
      tr.position.y = 2.6 * sc; tr.castShadow = true; tr.receiveShadow = true;
      const c1 = new THREE.Mesh(new THREE.ConeGeometry(2.65 * sc, 2.7 * sc, 11), fMat1);
      c1.position.y = 3.5 * sc; c1.castShadow = true; c1.receiveShadow = true;
      const c2 = new THREE.Mesh(new THREE.ConeGeometry(2.15 * sc, 2.6 * sc, 11), fMat2);
      c2.position.y = 5.0 * sc; c2.castShadow = true; c2.receiveShadow = true;
      const c3 = new THREE.Mesh(new THREE.ConeGeometry(1.55 * sc, 2.4 * sc, 10), fMat1);
      c3.position.y = 6.4 * sc; c3.castShadow = true;
      const c4 = new THREE.Mesh(new THREE.ConeGeometry(0.95 * sc, 2.0 * sc, 9), fMat2);
      c4.position.y = 7.7 * sc; c4.castShadow = true;
      g.add(tr, c1, c2, c3, c4);
    }
    g.position.set(tx, ty - 0.15, tz);
    g.rotation.y = rand() * Math.PI * 2;
    nodesGroup.add(g);
    resourceNodes.push({
      id: 'tree_' + i, kind: 'tree', x: tx, y: ty, z: tz, r: 0.8 * sc,
      hp: 100, maxHp: 100, alive: true, respawnT: 0, mesh: g
    });
  }

  // 820 Realistic Multi-Boulder Ore Rock Formations (Stone / Iron Ore / Sulfur Ore / Rare HQM Ore!)
  for (let i = 0; i < 820; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = 110 + rand() * 3480;
    const rx = Math.cos(ang) * dist, rz = Math.sin(ang) * dist;
    const ry = getTerrainHeight(rx, rz);
    if (ry < 1.5 || nearMonument(rx, rz, 10) || distToRoadNetwork(rx, rz, RING_ROAD_R) < 14) continue;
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

  // 460 Collectible Hemp Bushes across the 10x Island!
  for (let i = 0; i < 460; i++) {
    const ang = rand() * Math.PI * 2, dist = 110 + rand() * 3420;
    const hx = Math.cos(ang) * dist, hz = Math.sin(ang) * dist;
    const hy = getTerrainHeight(hx, hz);
    if (hy < 1.8 || nearMonument(hx, hz, 8)) continue;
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

  // 420 WILD FOREST FARMING PLANTS (CORN, MILLET & PUMPKINS — GATHER [E] FOR CROPS + SEEDS!)
  const cornStalkM = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.80 });
  const cornEarM   = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.52 });
  const milletHeadM= new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.65 });
  const pumpkinM   = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.56 });
  const vineLeafM  = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.82 });
  for (let i = 0; i < 560; i++) {
    const ang = rand() * Math.PI * 2, dist = 120 + rand() * 3380;
    const fx = Math.cos(ang) * dist, fz = Math.sin(ang) * dist;
    if (getBiomeAt(fx, fz) !== 'forest') continue;
    const fy = getTerrainHeight(fx, fz);
    if (fy < 2.2 || fy > 22.0 || nearMonument(fx, fz, 10) || distToRoadNetwork(fx, fz, RING_ROAD_R) < 13) continue;
    const cType = i % 3 === 0 ? 'wild_corn' : (i % 3 === 1 ? 'wild_millet' : 'wild_pumpkin');
    const g = new THREE.Group();
    if (cType === 'wild_corn') {
      for (let k = 0; k < 3; k++) {
        const ox = (k - 1) * 0.24, oz = (k % 2 ? 0.14 : -0.14);
        const st = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.055, 1.55, 6), cornStalkM);
        st.position.set(ox, 0.78, oz); st.castShadow = true;
        const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.24, 4, 7), cornEarM);
        ear.position.set(ox + 0.08, 0.92, oz); ear.rotation.z = -0.35;
        const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.12), vineLeafM);
        leaf.position.set(ox - 0.12, 0.65, oz); leaf.rotation.z = 0.4;
        g.add(st, ear, leaf);
      }
    } else if (cType === 'wild_millet') {
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        const st = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.032, 1.15, 5), cornStalkM);
        st.position.set(Math.cos(a) * 0.20, 0.56, Math.sin(a) * 0.20); st.rotation.z = Math.cos(a) * 0.18;
        const hd = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.24, 4, 6), milletHeadM);
        hd.position.set(Math.cos(a) * 0.28, 1.10, Math.sin(a) * 0.28); hd.rotation.z = Math.cos(a) * 0.36;
        g.add(st, hd);
      }
    } else {
      const p1 = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), pumpkinM);
      p1.scale.set(1.15, 0.78, 1.15); p1.position.set(0, 0.26, 0); p1.castShadow = true;
      const p2 = new THREE.Mesh(new THREE.SphereGeometry(0.24, 9, 7), pumpkinM);
      p2.scale.set(1.12, 0.80, 1.12); p2.position.set(0.42, 0.20, 0.22);
      const stm = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.16, 6), vineLeafM);
      stm.position.set(0, 0.54, 0);
      const l1 = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.05, 0.36), vineLeafM);
      l1.position.set(-0.34, 0.05, -0.20); l1.rotation.y = 0.6;
      g.add(p1, p2, stm, l1);
    }
    g.position.set(fx, fy, fz);
    nodesGroup.add(g);
    resourceNodes.push({
      id: cType + '_' + i, kind: cType, x: fx, y: fy, z: fz, r: 1.0,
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
    const halfX = Math.abs(Math.cos(yaw)) * 1.05 + Math.abs(Math.sin(yaw)) * (chassisLen * 0.52);
    const halfZ = Math.abs(Math.sin(yaw)) * 1.05 + Math.abs(Math.cos(yaw)) * (chassisLen * 0.52);
    worldColliders.push({ minX: cx - halfX, maxX: cx + halfX, minY: cy, maxY: cy + 1.85, minZ: cz - halfZ, maxZ: cz + halfZ, solidTop: true });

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

  // ~420+ Abandoned Rusty Cars (5x MORE FREQUENT!) along the Ring Highway + ALL 16 Monument Connector Highways (every ~80-85m, each with Food/Scrap Crate & Barrels!)
  let rustyCarIdx = 0;
  for (let i = 0; i < 190; i++) {
    const ang = (i / 190) * Math.PI * 2 + 0.01;
    const side = (i % 2 === 0 ? 8.2 : -8.2);
    const dist = RING_ROAD_R + side;
    const cx = Math.cos(ang) * dist, cz = Math.sin(ang) * dist;
    const roadYaw = -ang + (i % 2 === 0 ? 0 : Math.PI) + (rand() - 0.5) * 0.44;
    spawnRustyRoadCar(cx, cz, roadYaw, rustyCarIdx++);
  }
  for (let li = 0; li < ROAD_LINKS.length; li++) {
    const lk = ROAD_LINKS[li];
    const dx = lk.x1 - lk.x0, dz = lk.z1 - lk.z0;
    const len = Math.hypot(dx, dz);
    if (len < 120) continue;
    const nx = -dz / len, nz = dx / len;
    const yawBase = Math.atan2(dx, dz);
    const count = Math.max(1, Math.floor(len / 85));
    for (let k = 1; k <= count; k++) {
      const f = k / (count + 1);
      const side = ((rustyCarIdx % 2 === 0 ? 1 : -1) * ((lk.halfW || 5.4) + 2.6));
      const cx = lk.x0 + dx * f + nx * side;
      const cz = lk.z0 + dz * f + nz * side;
      const yaw = yawBase + (rustyCarIdx % 2 === 0 ? 0 : Math.PI) + (rand() - 0.5) * 0.42;
      spawnRustyRoadCar(cx, cz, yaw, rustyCarIdx++);
    }
  }

  // Extra Standalone Road Barrels along the 2450m Ring Road + Cross Roads (with Red Low-Grade Fuel Oil Barrels!)
  for (let i = 0; i < 180; i++) {
    const ang = (i / 180) * Math.PI * 2 + 0.01;
    const dist = RING_ROAD_R + (i % 2 === 0 ? 14.0 : -14.0);
    const bx = Math.cos(ang) * dist, bz = Math.sin(ang) * dist;
    if (!nearMonument(bx, bz, 8)) spawnBarrel(bx, bz, i % 3 === 0);
  }
  for (let i = -14; i <= 14; i++) {
    if (Math.abs(i) < 2) continue;
    const d = i * 165;
    if (!nearMonument(d, 12.0, 8)) spawnBarrel(d, 12.0, i % 2 === 0);
    if (!nearMonument(12.0, d, 8)) spawnBarrel(12.0, d, i % 2 !== 0);
  }

  // 5. SPATIALLY CHUNKED DENSE LUSH VEGETATION (48,000 GRASS + 14,000 BUSHES/FERNS + 12,000 FOREST GROVE TREES + 8,000 WILDFLOWERS!)
  const foliageGroup = new THREE.Group();
  const foliageChunks = [];
  const fBuckets = new Map();
  const getFBucket = (wx, wz) => {
    const ix = Math.floor((wx + halfIsland) / CHUNK_SZ);
    const iz = Math.floor((wz + halfIsland) / CHUNK_SZ);
    const key = ix + ',' + iz;
    let b = fBuckets.get(key);
    if (!b) {
      b = { cx: -halfIsland + (ix + 0.5) * CHUNK_SZ, cz: -halfIsland + (iz + 0.5) * CHUNK_SZ, grass: [], bushes: [], flowers: [], groveTrunks: [], groveCrowns: [], rocks: [], cliffs: [] };
      fBuckets.set(key, b);
    }
    return b;
  };
  const dummy = new THREE.Object3D();
  const gCol = new THREE.Color();

  let gi = 0;
  for (let tries = 0; tries < 75000 && gi < 48000; tries++) {
    const ang = rand() * Math.PI * 2, dist = 85 + Math.sqrt(rand()) * 3560;
    const gx = Math.cos(ang) * dist, gz = Math.sin(ang) * dist;
    const gy = getTerrainHeight(gx, gz);
    const biome = getBiomeAt(gx, gz);
    if (gy < 1.8 || gy > 26.0 || biome === 'snow' || nearMonument(gx, gz, 8) || distToRoadNetwork(gx, gz, RING_ROAD_R) < 12) continue;
    dummy.position.set(gx, gy - 0.04, gz);
    dummy.rotation.set((rand() - 0.5) * 0.25, rand() * Math.PI * 2, (rand() - 0.5) * 0.25);
    const s = 0.95 + rand() * 1.55;
    dummy.scale.set(s, s * (0.85 + rand() * 0.78), s);
    dummy.updateMatrix();
    if (biome === 'desert') gCol.setHSL(0.13 + rand() * 0.05, 0.44, 0.40 + rand() * 0.14);
    else gCol.setHSL(0.25 + (rand() - 0.5) * 0.06, 0.50, 0.28 + rand() * 0.16);
    getFBucket(gx, gz).grass.push({ m: dummy.matrix.clone(), c: gCol.clone() });
    gi++;
  }

  // 14,000 Dense Forest Shrubs, Ferns & Desert Sagebrush Bushes (uniformly covering the huge 8800m island!)
  let bi = 0;
  for (let tries = 0; tries < 24000 && bi < 14000; tries++) {
    const ang = rand() * Math.PI * 2, dist = 90 + Math.sqrt(rand()) * 3540;
    const bx = Math.cos(ang) * dist, bz = Math.sin(ang) * dist;
    const by = getTerrainHeight(bx, bz);
    const biome = getBiomeAt(bx, bz);
    if (by < 1.9 || by > 25.5 || nearMonument(bx, bz, 10) || distToRoadNetwork(bx, bz, RING_ROAD_R) < 13) continue;
    dummy.position.set(bx, by + 0.12, bz);
    dummy.rotation.set((rand() - 0.5) * 0.18, rand() * Math.PI * 2, (rand() - 0.5) * 0.18);
    const s = 0.85 + rand() * 1.35;
    dummy.scale.set(s * (1.18 + rand() * 0.35), s * (0.72 + rand() * 0.38), s * (1.08 + rand() * 0.35));
    dummy.updateMatrix();
    if (biome === 'snow') gCol.setHSL(0.54, 0.22, 0.74 + rand() * 0.12);
    else if (biome === 'desert') gCol.setHSL(0.18 + rand() * 0.05, 0.34, 0.36 + rand() * 0.10);
    else gCol.setHSL(0.27 + (rand() - 0.5) * 0.08, 0.54, 0.22 + rand() * 0.16);
    getFBucket(bx, bz).bushes.push({ m: dummy.matrix.clone(), c: gCol.clone() });
    bi++;
  }

  // 12,000 Instanced Scenic Forest Grove Pines & Woodland Saplings (massive lush horizon & dense Rust forest feel at 60 FPS!)
  let ti = 0;
  for (let tries = 0; tries < 24000 && ti < 12000; tries++) {
    const ang = rand() * Math.PI * 2, dist = 105 + Math.sqrt(rand()) * 3480;
    const tx = Math.cos(ang) * dist, tz = Math.sin(ang) * dist;
    const ty = getTerrainHeight(tx, tz);
    const biome = getBiomeAt(tx, tz);
    if (ty < 2.2 || ty > 25.5 || biome === 'desert' || nearMonument(tx, tz, 16) || distToRoadNetwork(tx, tz, RING_ROAD_R) < 15) continue;
    const s = 0.75 + rand() * 1.15;
    dummy.position.set(tx, ty - 0.10, tz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    const b = getFBucket(tx, tz);
    b.groveTrunks.push(dummy.matrix.clone());
    if (biome === 'snow') gCol.setHSL(0.55, 0.24, 0.80 + rand() * 0.10);
    else gCol.setHSL(0.28 + (rand() - 0.5) * 0.06, 0.46, 0.24 + rand() * 0.14);
    b.groveCrowns.push({ m: dummy.matrix.clone(), c: gCol.clone() });
    ti++;
  }

  // 8,000 Colorful Forest Meadow Wildflower Clusters!
  const flowerHues = [0.14, 0.08, 0.78, 0.94, 0.56];
  let fi = 0;
  for (let tries = 0; tries < 18000 && fi < 8000; tries++) {
    const ang = rand() * Math.PI * 2, dist = 100 + Math.sqrt(rand()) * 3480;
    const fx = Math.cos(ang) * dist, fz = Math.sin(ang) * dist;
    const fy = getTerrainHeight(fx, fz);
    if (fy < 2.1 || fy > 23.0 || getBiomeAt(fx, fz) !== 'forest' || nearMonument(fx, fz, 10) || distToRoadNetwork(fx, fz, RING_ROAD_R) < 13) continue;
    dummy.position.set(fx, fy + 0.14, fz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    const s = 0.75 + rand() * 0.95;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    gCol.setHSL(flowerHues[fi % flowerHues.length] + (rand() - 0.5) * 0.04, 0.82, 0.62 + rand() * 0.14);
    getFBucket(fx, fz).flowers.push({ m: dummy.matrix.clone(), c: gCol.clone() });
    fi++;
  }

  let ri = 0;
  for (let tries = 0; tries < 3600 && ri < 1800; tries++) {
    const ang = rand() * Math.PI * 2, dist = 90 + rand() * 3540;
    const rx = Math.cos(ang) * dist, rz = Math.sin(ang) * dist;
    const ry = getTerrainHeight(rx, rz);
    if (ry < 0.3 || nearMonument(rx, rz, 8) || distToRoadNetwork(rx, rz, RING_ROAD_R) < 13) continue;
    dummy.position.set(rx, ry + 0.04, rz);
    dummy.rotation.set((rand() - 0.5) * 0.35, rand() * Math.PI * 2, (rand() - 0.5) * 0.35);
    const s = 0.7 + rand() * 2.2;
    dummy.scale.set(s * (1.2 + rand() * 0.4), s * (0.58 + rand() * 0.25), s * (0.95 + rand() * 0.3));
    dummy.updateMatrix();
    getFBucket(rx, rz).rocks.push(dummy.matrix.clone());
    if (s >= 0.95) {
      const rRad = 0.64 * s;
      worldColliders.push({ minX: rx - rRad, maxX: rx + rRad, minY: ry - 0.5, maxY: ry + 0.62 * s, minZ: rz - rRad, maxZ: rz + rRad, solidTop: true });
    }
    ri++;
  }

  let ci = 0;
  for (let tries = 0; tries < 700 && ci < 240; tries++) {
    const ang = rand() * Math.PI * 2, dist = 160 + rand() * 3280;
    const cx = Math.cos(ang) * dist, cz = Math.sin(ang) * dist;
    const cy = getTerrainHeight(cx, cz);
    if (cy < 4.0 || nearMonument(cx, cz, 24) || distToRoadNetwork(cx, cz, RING_ROAD_R) < 22) continue;
    dummy.position.set(cx, cy + 0.8, cz);
    dummy.rotation.set((rand() - 0.5) * 0.2, rand() * Math.PI * 2, (rand() - 0.5) * 0.2);
    const s = 0.9 + rand() * 1.5;
    dummy.scale.set(s * 1.35, s * (0.85 + rand() * 0.55), s * 1.15);
    dummy.updateMatrix();
    getFBucket(cx, cz).cliffs.push(dummy.matrix.clone());
    worldColliders.push({ minX: cx - 3.6 * s, maxX: cx + 3.6 * s, minY: cy - 1, maxY: cy + 4.5 * s, minZ: cz - 3.2 * s, maxZ: cz + 3.2 * s });
    ci++;
  }

  // REALISTIC ORGANIC MULTI-BLADE GRASS, RADIATING FERN BUSHES & 4-TIER CONIFER PINE GEOMETRIES (ZERO PRIMITIVE PYRAMIDS!)
  const createRealisticGrassGeo = () => {
    const pos = [], nrm = [], col = [], idx = [];
    const blades = 6;
    for (let b = 0; b < blades; b++) {
      const a = (b / blades) * Math.PI * 2 + (b % 2) * 0.28;
      const ca = Math.cos(a), sa = Math.sin(a);
      const px = -sa, pz = ca;
      const h = 0.42 + (b % 3) * 0.14;
      const w = 0.055;
      const lean = 0.16 + (b % 2) * 0.09;
      const off = 0.06;
      const bx = ca * off, bz = sa * off;
      const base = b * 5;
      // 5 vertices per curved blade: rootL, rootR, midL, midR, tip
      pos.push(
        bx - px * w, 0.0, bz - pz * w,
        bx + px * w, 0.0, bz + pz * w,
        bx + ca * (lean * 0.45) - px * (w * 0.65), h * 0.52, bz + sa * (lean * 0.45) - pz * (w * 0.65),
        bx + ca * (lean * 0.45) + px * (w * 0.65), h * 0.52, bz + sa * (lean * 0.45) + pz * (w * 0.65),
        bx + ca * lean, h, bz + sa * lean
      );
      for (let k = 0; k < 5; k++) nrm.push(ca * 0.35, 0.90, sa * 0.35);
      // Root-to-tip AO gradient (dark earthy roots -> sunlit bright tips!)
      col.push(
        0.52, 0.58, 0.46,  0.52, 0.58, 0.46,
        0.84, 0.90, 0.78,  0.84, 0.90, 0.78,
        1.10, 1.14, 0.96
      );
      idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    return geo;
  };

  const createRealisticBushGeo = () => {
    const pos = [], nrm = [], col = [], idx = [];
    const fronds = 8;
    for (let f = 0; f < fronds; f++) {
      const a = (f / fronds) * Math.PI * 2 + (f % 2) * 0.18;
      const ca = Math.cos(a), sa = Math.sin(a);
      const px = -sa, pz = ca;
      const len = 0.75 + (f % 3) * 0.22;
      const hMid = 0.48 + (f % 2) * 0.22;
      const hTip = 0.24 + (f % 3) * 0.14;
      const w = 0.28;
      const base = f * 5;
      pos.push(
        -px * 0.08, 0.05, -pz * 0.08,
         px * 0.08, 0.05,  pz * 0.08,
        ca * (len * 0.55) - px * w, hMid, sa * (len * 0.55) - pz * w,
        ca * (len * 0.55) + px * w, hMid, sa * (len * 0.55) + pz * w,
        ca * len, hTip, sa * len
      );
      for (let k = 0; k < 5; k++) nrm.push(ca * 0.3, 0.92, sa * 0.3);
      col.push(
        0.48, 0.54, 0.44,  0.48, 0.54, 0.44,
        0.86, 0.94, 0.80,  0.86, 0.94, 0.80,
        1.04, 1.10, 0.92
      );
      idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    return geo;
  };

  const createRealisticPineGeo = () => {
    const pos = [], uvs = [], col = [], idx = [];
    const tiers = [
      { yBot: 2.0, yTop: 4.9, rBot: 2.65, segs: 12, shade: 0.72 },
      { yBot: 3.6, yTop: 6.4, rBot: 2.15, segs: 12, shade: 0.86 },
      { yBot: 5.1, yTop: 7.7, rBot: 1.55, segs: 10, shade: 0.98 },
      { yBot: 6.5, yTop: 9.0, rBot: 0.92, segs: 8,  shade: 1.10 }
    ];
    let vOff = 0;
    tiers.forEach((tr) => {
      const tipIdx = vOff;
      pos.push(0, tr.yTop, 0);
      uvs.push(0.5, 1.0);
      col.push(tr.shade * 1.06, tr.shade * 1.10, tr.shade * 0.98);
      vOff++;
      for (let i = 0; i <= tr.segs; i++) {
        const a = (i / tr.segs) * Math.PI * 2;
        // Organic scalloped conifer bough radius variation!
        const jitter = (i % 2 === 0 ? 1.08 : 0.84);
        const r = tr.rBot * jitter;
        const droop = (i % 2 === 0 ? -0.22 : 0.08);
        pos.push(Math.cos(a) * r, tr.yBot + droop, Math.sin(a) * r);
        uvs.push(i / tr.segs * 3, 0);
        col.push(tr.shade * 0.82, tr.shade * 0.88, tr.shade * 0.78);
        vOff++;
      }
      for (let i = 0; i < tr.segs; i++) {
        idx.push(tipIdx, tipIdx + 1 + i + 1, tipIdx + 1 + i);
      }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  };

  const grassGeo = createRealisticGrassGeo();
  const grassMat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.82, side: THREE.DoubleSide });
  const bushGeo = createRealisticBushGeo();
  const bushMat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.84, side: THREE.DoubleSide });
  const flowerGeo = new THREE.OctahedronGeometry(0.16, 1);
  flowerGeo.translate(0, 0.24, 0);
  const flowerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.58 });
  const groveTrunkGeo = new THREE.CylinderGeometry(0.15, 0.38, 5.2, 8);
  groveTrunkGeo.translate(0, 2.6, 0);
  const groveCrownGeo = createRealisticPineGeo();
  const groveCrownMat = new THREE.MeshStandardMaterial({ map: getTex('pine_needles'), normalMap: getNorm('pine_needles'), color: 0xffffff, vertexColors: true, roughness: 0.84, side: THREE.DoubleSide });
  const rockInstGeo = createSculptedRockGeo(909, 0.72, 2);
  const cliffGeo = createSculptedRockGeo(444, 3.8, 3);

  fBuckets.forEach((b) => {
    const grp = new THREE.Group();
    if (b.grass.length) {
      const im = new THREE.InstancedMesh(grassGeo, grassMat, b.grass.length);
      for (let i = 0; i < b.grass.length; i++) { im.setMatrixAt(i, b.grass[i].m); im.setColorAt(i, b.grass[i].c); }
      im.receiveShadow = true; grp.add(im);
    }
    if (b.bushes.length) {
      const im = new THREE.InstancedMesh(bushGeo, bushMat, b.bushes.length);
      for (let i = 0; i < b.bushes.length; i++) { im.setMatrixAt(i, b.bushes[i].m); im.setColorAt(i, b.bushes[i].c); }
      im.castShadow = true; im.receiveShadow = true; grp.add(im);
    }
    if (b.groveTrunks.length) {
      const trIm = new THREE.InstancedMesh(groveTrunkGeo, barkMat, b.groveTrunks.length);
      const crIm = new THREE.InstancedMesh(groveCrownGeo, groveCrownMat, b.groveCrowns.length);
      for (let i = 0; i < b.groveTrunks.length; i++) {
        trIm.setMatrixAt(i, b.groveTrunks[i]);
        crIm.setMatrixAt(i, b.groveCrowns[i].m);
        crIm.setColorAt(i, b.groveCrowns[i].c);
      }
      trIm.castShadow = true; trIm.receiveShadow = true;
      crIm.castShadow = true; crIm.receiveShadow = true;
      grp.add(trIm, crIm);
    }
    if (b.flowers.length) {
      const im = new THREE.InstancedMesh(flowerGeo, flowerMat, b.flowers.length);
      for (let i = 0; i < b.flowers.length; i++) { im.setMatrixAt(i, b.flowers[i].m); im.setColorAt(i, b.flowers[i].c); }
      grp.add(im);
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
      addBox(ox + rx, lowY, oz + rz, rw, rh, rd, rigYelMat, true, false);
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
      addBox(ox + rx, mainY, oz + rz, rw, rh, rd, rigYelMat, true, false);
    });
    // Giant Lattice Drilling Derrick Tower + Flashing Red Aviation Beacon!
    const derrick = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 3.8, 22, 4, 4, true), new THREE.MeshBasicMaterial({ color: 0xc2410c, wireframe: true }));
    derrick.position.set(ox - 1.5, mainY + 11, oz - 11.5);
    worldGroup.add(derrick);
    worldColliders.push({ minX: ox - 4.4, maxX: ox + 1.4, minY: mainY, maxY: mainY + 18, minZ: oz - 14.4, maxZ: oz - 8.6 });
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

  // ==================== 13 UPGRADED 3D RHIB TACTICAL MOTORBOATS (TO REACH OIL RIG & BOARD CARGO SHIP!) ====================
  const boats = [];
  const createBoatMesh = () => {
    const g = new THREE.Group();
    const hullMat  = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.30, metalness: 0.22 });
    const tubeMat  = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.62, metalness: 0.14 });
    const stripeM  = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.34, metalness: 0.22 });
    const deckM    = new THREE.MeshStandardMaterial({ map: getTex('metal'), color: 0x334155, roughness: 0.68, metalness: 0.45 });
    const chromeM  = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.22, metalness: 0.90 });
    const seatM    = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.74 });
    const glassM   = new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.48, roughness: 0.08, metalness: 0.28 });

    // Sculpted Deep-V Fiberglass Hull + Raised Bow Nose
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.74, 4.9), hullMat);
    hull.position.set(0, 0.22, 0.15); hull.castShadow = true; hull.receiveShadow = true;
    const keel = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.26, 4.7), drkMat);
    keel.position.set(0, -0.10, 0.10);
    const bow = new THREE.Mesh(new THREE.ConeGeometry(1.56, 2.2, 4), hullMat);
    bow.rotation.set(-Math.PI / 2, Math.PI / 4, 0); bow.scale.set(1.0, 1.0, 0.46);
    bow.position.set(0, 0.28, -3.35); bow.castShadow = true;
    const floor = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.12, 4.4), deckM);
    floor.position.set(0, 0.48, 0.15);

    // Inflatable RHIB Rubber Side Pontoons + Bow Collar + Orange Safety Patches!
    [-1.18, 1.18].forEach((sx) => {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 4.85, 12), tubeMat);
      tube.rotation.x = Math.PI / 2; tube.position.set(sx, 0.50, 0.25); tube.castShadow = true;
      const capB = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.85, 12), tubeMat);
      capB.rotation.x = Math.PI / 2; capB.position.set(sx, 0.50, 3.05);
      const patch = new THREE.Mesh(new THREE.CylinderGeometry(0.335, 0.335, 0.95, 12), stripeM);
      patch.rotation.x = Math.PI / 2; patch.position.set(sx, 0.50, -0.95);
      // White Grab-Rope Line Along Pontoon
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 3.8, 6), hullMat);
      rope.rotation.x = Math.PI / 2; rope.position.set(sx * 1.18, 0.68, 0.2);
      g.add(tube, capB, patch, rope);
    });
    const bowTube = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.30, 10, 18, Math.PI), tubeMat);
    bowTube.rotation.x = Math.PI / 2; bowTube.rotation.z = Math.PI;
    bowTube.position.set(0, 0.54, -2.18); bowTube.castShadow = true;

    // Stainless Steel Center Console + Windshield + Radar Arch + Nav Lights + Gauges!
    const consoleB = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.92, 0.72), hullMat);
    consoleB.position.set(0, 0.96, -0.45); consoleB.castShadow = true;
    const dash = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.26, 0.06), new THREE.MeshBasicMaterial({ color: 0x0ea5e9 }));
    dash.position.set(0, 1.24, -0.08);
    const wind = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.58, 0.07), glassM);
    wind.position.set(0, 1.56, -0.74); wind.rotation.x = -0.34;
    const grabRail = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.032, 6, 14, Math.PI), chromeM);
    grabRail.position.set(0, 1.48, -0.78);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.032, 6, 14), chromeM);
    wheel.position.set(-0.22, 1.16, -0.02); wheel.rotation.x = -0.42;
    const throttle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.24, 6), redMat);
    throttle.position.set(0.32, 1.22, -0.05); throttle.rotation.x = -0.3;

    // Stern Radar A-Frame Arch + Red/Green Port/Starboard Nav Lights!
    const archL = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.75, 8), chromeM);
    archL.position.set(-0.92, 1.38, 1.92); archL.rotation.z = -0.14;
    const archR = archL.clone(); archR.position.x = 0.92; archR.rotation.z = 0.14;
    const archTop = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.10, 0.28), chromeM);
    archTop.position.set(0, 2.22, 1.92);
    const navW = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
    navW.position.set(0, 2.36, 1.92);
    const navL = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 6), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    navL.position.set(-0.84, 2.26, 1.92);
    const navR = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 6), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
    navR.position.set(0.84, 2.26, 1.92);

    // Cushioned Bench Seats + Red Marine Fuel Can + Detailed Outboard Engine!
    const seat1 = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.36, 0.56), seatM); seat1.position.set(0, 0.72, 0.78);
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.42, 0.14), seatM); seatBack.position.set(0, 1.02, 1.02);
    const seat2 = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.34, 0.56), seatM); seat2.position.set(0, 0.70, -1.78);
    const fuelCan = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.26), redMat); fuelCan.position.set(-0.62, 0.75, 1.65);
    const motorCowling = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.62, 0.72), drkMat); motorCowling.position.set(0, 0.92, 2.68);
    const motorLeg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.95, 0.34), metMat); motorLeg.position.set(0, 0.32, 2.68);
    const prop = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 8), chromeM);
    prop.rotation.x = Math.PI / 2; prop.position.set(0, -0.05, 2.90);

    g.add(hull, keel, bow, floor, bowTube, consoleB, dash, wind, grabRail, wheel, throttle, archL, archR, archTop, navW, navL, navR, seat1, seatBack, seat2, fuelCan, motorCowling, motorLeg, prop);
    return g;
  };

  // Spawn 12 RHIB boats around the massive 8800m island beaches (4 facing Oil Rig!) + 1 moored at Oil Rig dock!
  const boatAngles = [-0.45, -0.62, -0.82, -1.05, 0.08, 0.58, 1.12, 1.68, 2.24, 2.82, -2.45, -1.72];
  boatAngles.forEach((ang, idx) => {
    let br = 3760;
    for (let r = 3450; r <= 4120; r += 12) {
      if (getTerrainHeight(Math.cos(ang) * r, Math.sin(ang) * r) <= -0.45) { br = r + 10; break; }
    }
    const bx = Math.cos(ang) * br, bz = Math.sin(ang) * br;
    const mesh = createBoatMesh();
    mesh.position.set(bx, WATER_Y + 0.05, bz);
    mesh.rotation.y = -ang + Math.PI / 2;
    worldGroup.add(mesh);
    boats.push({ id: 'boat_' + idx, x: bx, z: bz, yaw: -ang + Math.PI / 2, speed: 0, mesh });
  });
  // Boat moored right at the Oil Rig west Boat Dock + 2 RHIB Boats Moored at Harbor South Dock!
  {
    const bx = OIL_RIG_ZONE.x - 30.2, bz = OIL_RIG_ZONE.z + 12;
    const mesh = createBoatMesh();
    mesh.position.set(bx, WATER_Y + 0.05, bz);
    mesh.rotation.y = Math.PI * 0.75;
    worldGroup.add(mesh);
    boats.push({ id: 'boat_oilrig', x: bx, z: bz, yaw: Math.PI * 0.75, speed: 0, mesh });
  }
  [[3820, 52, Math.PI], [3836, 52, Math.PI]].forEach(([bx, bz, byaw], idx) => {
    const mesh = createBoatMesh();
    mesh.position.set(bx, WATER_Y + 0.05, bz);
    mesh.rotation.y = byaw;
    worldGroup.add(mesh);
    boats.push({ id: 'boat_harbor_' + idx, x: bx, z: bz, yaw: byaw, speed: 0, mesh });
  });

  // ==================== FIXED VISIBLE PAVED ASPHALT HIGHWAY NETWORK (CONNECTING ALL 10 LAND RTs + OUTPOST + ROADSIDE BOTS!) ====================
  {
    const roadTex = getTex('asphalt_road');
    const roadNorm = getNorm('asphalt_road');
    const roadMat = new THREE.MeshStandardMaterial({
      map: roadTex, normalMap: roadNorm, normalScale: new THREE.Vector2(1.0, 1.0),
      roughness: 0.82, metalness: 0.06, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4
    });
    const poleWoodM = new THREE.MeshStandardMaterial({ map: getTex('bark'), color: 0x6b4a2b, roughness: 0.90 });

    // Upward-wound 3-vertex cross-section (Left, Center, Right) ribbon hugging terrain cleanly with ZERO culling or hill-poke!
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
        const cy = getTerrainHeight(p.x, p.z);
        const ly = Math.max(getTerrainHeight(lx, lz), cy - 0.12) + 0.24;
        const my = Math.max(cy, (ly + Math.max(getTerrainHeight(rx, rz), cy - 0.12) + 0.24) * 0.5 - 0.10) + 0.28;
        const ry = Math.max(getTerrainHeight(rx, rz), cy - 0.12) + 0.24;
        pos.push(lx, ly, lz, p.x, my, p.z, rx, ry, rz);
        uvs.push(0, vAcc, 0.5, vAcc, 1, vAcc);
        if (i < pts.length - 1) {
          const b = i * 3;
          // Correct CCW upward-facing winding (+Y normals!)
          idx.push(
            b, b + 1, b + 3,  b + 1, b + 4, b + 3,
            b + 1, b + 2, b + 4,  b + 2, b + 5, b + 4
          );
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

    const addRoadPole = (px, pz, nx, nz) => {
      const py = getTerrainHeight(px, pz);
      if (py < 1.4 || nearMonument(px, pz, 8)) return;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 7.6, 6), poleWoodM);
      pole.position.set(px, py + 3.7, pz); pole.castShadow = true;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 0.14), poleWoodM);
      arm.position.set(px, py + 7.1, pz);
      arm.rotation.y = Math.atan2(nx, nz);
      worldGroup.add(pole, arm);
    };

    // 1. Complete Asphalt Ring Highway (120 compact terrain-hugging arcs around RING_ROAD_R = 2450m!)
    const ringChunks = 120, stepsPerArc = 10;
    for (let c = 0; c < ringChunks; c++) {
      const pts = [];
      for (let s = 0; s <= stepsPerArc; s++) {
        const ang = ((c * stepsPerArc + s) / (ringChunks * stepsPerArc)) * Math.PI * 2;
        pts.push({ x: Math.cos(ang) * RING_ROAD_R, z: Math.sin(ang) * RING_ROAD_R });
      }
      buildRoadStrip(pts, 6.2);
      if (c % 2 === 0) {
        const ang = ((c + 0.5) / ringChunks) * Math.PI * 2;
        addRoadPole(Math.cos(ang) * (RING_ROAD_R + 8.2), Math.sin(ang) * (RING_ROAD_R + 8.2), Math.cos(ang), Math.sin(ang));
      }
    }

    // 2. ALL 16 Connected Monument Highways & Coast-to-Coast Cross Highways (Every single RT except Offshore Oil Rig!)
    for (let li = 0; li < ROAD_LINKS.length; li++) {
      const lk = ROAD_LINKS[li];
      const totalLen = Math.hypot(lk.x1 - lk.x0, lk.z1 - lk.z0);
      const chunks = Math.max(1, Math.ceil(totalLen / 95));
      const nx = -(lk.z1 - lk.z0) / (totalLen || 1), nz = (lk.x1 - lk.x0) / (totalLen || 1);
      for (let c = 0; c < chunks; c++) {
        const f0 = c / chunks, f1 = (c + 1) / chunks;
        const pts = [];
        for (let s = 0; s <= 10; s++) {
          const f = f0 + (f1 - f0) * (s / 10);
          pts.push({ x: lk.x0 + (lk.x1 - lk.x0) * f, z: lk.z0 + (lk.z1 - lk.z0) * f });
        }
        buildRoadStrip(pts, lk.halfW || 5.4);
        if (c % 2 === 1) {
          const fm = (f0 + f1) * 0.5;
          const mx = lk.x0 + (lk.x1 - lk.x0) * fm + nx * ((lk.halfW || 5.4) + 2.4);
          const mz = lk.z0 + (lk.z1 - lk.z0) * fm + nz * ((lk.halfW || 5.4) + 2.4);
          addRoadPole(mx, mz, nx, nz);
        }
      }
    }

    // 3. 24 HOSTILE ROADSIDE PATROL SCIENTISTS (guarding highways, rusty roadside cars & monument junctions — safely outside Outpost!)
    const roadBotSpots = [
      // Ring Highway Patrol Bots (12 around the ring)
      ...Array.from({ length: 12 }, (_, k) => {
        const a = (k / 12) * Math.PI * 2 + 0.14;
        return { x: Math.cos(a) * (RING_ROAD_R + 5.5), z: Math.sin(a) * (RING_ROAD_R + 5.5) };
      }),
      // Cross Highways & Monument Connector Road Patrol Bots (12 guarding key junctions!)
      { x: 0, z: -1250 }, { x: 0, z: -1950 }, { x: 0, z: 680 },
      { x: -950, z: 0 }, { x: 1050, z: 0 }, { x: 2980, z: 0 }, { x: -2850, z: -38 },
      { x: -1760, z: -180 }, { x: 1980, z: -620 }, { x: -1020, z: 1550 }, { x: 1080, z: 1580 }, { x: 1350, z: -2200 }
    ];
    roadBotSpots.forEach((p) => {
      if (getTerrainHeight(p.x, p.z) < 2.0) return;
      if (Math.hypot(p.x - OUTPOST_ZONE.x, p.z - OUTPOST_ZONE.z) < OUTPOST_ZONE.r + 120) return;
      if (nearMonument(p.x, p.z, 26)) return;
      scientistSpawnPoints.push({ x: p.x, z: p.z, homeX: p.x, homeZ: p.z, mon: 'Дорога', patrolR: 13 });
    });
  }

  // ==================== 20 DRIVABLE RUST MODULAR CARS ALONG THE 10x ASPHALT HIGHWAYS! ====================
  const cars = [];
  const carColors = [0x9a3412, 0x1e40af, 0x3f6212, 0x92400e, 0x334155, 0x7f1d1d, 0x115e59, 0x4b5563];
  const carSpots = [
    // Right near Outpost & along all quadrants of the massive 2450m Asphalt Ring Road + Cross Highways!
    { x: OUTPOST_ZONE.x + 48, z: OUTPOST_ZONE.z + 62, yaw: 0.4 },
    { x: 14, z: -780, yaw: 0 },
    { x: -14, z: 820, yaw: Math.PI },
    { x: 14, z: -1750, yaw: 0 },
    { x: -14, z: 1920, yaw: Math.PI },
    { x: 860, z: 14, yaw: Math.PI / 2 },
    { x: -920, z: -14, yaw: -Math.PI / 2 },
    { x: 1850, z: 14, yaw: Math.PI / 2 },
    { x: -1820, z: -14, yaw: -Math.PI / 2 },
    ...Array.from({ length: 11 }, (_, k) => {
      const a = (k / 11) * Math.PI * 2 + 0.25;
      return { x: Math.cos(a) * (RING_ROAD_R + 7.5), z: Math.sin(a) * (RING_ROAD_R + 7.5), yaw: -a };
    })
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

// ==================== HEAVY ARMORED ELITE SCIENTIST (OIL RIG & CARGO SHIP — DARK PLATE ARMOR + RED VISOR + M249 LMG!) ====================
export function styleHeavyScientistModel(modelRoot, texLib) {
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
          color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 1.25,
          roughness: 0.06, metalness: 0.92, envMapIntensity: 1.85
        });
      }
      const nm = m.clone();
      // Intimidating Obsidian-Gunmetal Heavy Ballistic Suit (distinct from blue regular Scientists!)
      nm.color = new THREE.Color(0x2d333d);
      if (nm.emissive) { nm.emissive = new THREE.Color(0x28060a); nm.emissiveIntensity = 0.24; }
      if (nm.roughness !== undefined) nm.roughness = 0.38;
      if (nm.metalness !== undefined) nm.metalness = 0.42;
      if (nm.envMapIntensity !== undefined) nm.envMapIntensity = 1.45;
      return nm;
    });
    ch.material = Array.isArray(ch.material) ? upgraded : upgraded[0];
  });

  const armorM  = new THREE.MeshStandardMaterial({ map: texLib ? texLib.getTex('hqm_armor') : null, color: 0x1e242c, roughness: 0.32, metalness: 0.82 });
  const crimM   = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.42, metalness: 0.48 });
  const redLedM = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const darkM   = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.65 });

  // Heavy Ballistic Plate Carrier (Front & Back) + Armored Shoulder Pauldrons + Glowing Red Visor Strip!
  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.36, 0.10), armorM);
  chestPlate.position.set(0, 1.24, 0.16); chestPlate.castShadow = true;
  const chestStripe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.055, 0.115), crimM);
  chestStripe.position.set(0, 1.32, 0.16);
  const visorGlow = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.068, 0.06), redLedM);
  visorGlow.position.set(0, 1.63, 0.145);
  [-0.25, 0.25].forEach((sx) => {
    const paul = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.22), armorM);
    paul.position.set(sx, 1.40, 0.01); paul.rotation.z = sx < 0 ? 0.24 : -0.24; paul.castShadow = true;
    const pBand = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.04, 0.23), crimM);
    pBand.position.set(sx, 1.36, 0.01); pBand.rotation.z = sx < 0 ? 0.24 : -0.24;
    modelRoot.add(paul, pBand);
  });
  modelRoot.add(chestPlate, chestStripe, visorGlow);

  // Heavy Armored Ammo-Feed Backpack + Dual Crimson Cylinders + Tactical Beacon Antenna!
  const packWrap = new THREE.Group();
  packWrap.position.set(0, 1.22, -0.23);
  const packBox = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.18), armorM);
  packBox.castShadow = true;
  const packTrim = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.07, 0.19), crimM);
  packTrim.position.y = 0.10;
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.52, 6), darkM);
  ant.position.set(-0.14, 0.42, 0);
  const antLed = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 6), redLedM);
  antLed.position.set(-0.14, 0.68, 0);
  packWrap.add(packBox, packTrim, ant, antLed);
  modelRoot.add(packWrap);

  // Heavy M249 SAW Light Machine Gun (Box Ammo Drum, Ventilated Barrel Shroud, Bipod & Red Tactical Laser!)
  const gunWrap = new THREE.Group();
  gunWrap.position.set(-0.16, 1.26, 0.42);
  const rec = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.13, 0.56), darkM); rec.castShadow = true;
  const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.085, 0.34), armorM);
  shroud.position.set(0, 0.015, 0.40);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.50, 8), darkM);
  barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.015, 0.52);
  const boxMag = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.17, 0.15), new THREE.MeshStandardMaterial({ color: 0x365314, roughness: 0.65, metalness: 0.35 }));
  boxMag.position.set(-0.02, -0.11, 0.06);
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.11, 0.26), darkM);
  stock.position.set(0, -0.01, -0.36);
  const laser = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), redLedM);
  laser.position.set(0.044, 0.02, 0.42);
  gunWrap.add(rec, shroud, barrel, boxMag, stock, laser);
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
  } else if (id === 'hose_tool') {
    // 1st-person Plumbing Hose Tool (coiled glossy cyan water hose + brass connector nozzle!)
    const hoseM = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.34, metalness: 0.22 });
    const brassM = new THREE.MeshStandardMaterial({ color: 0xca8a04, roughness: 0.32, metalness: 0.85 });
    const coil1 = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.022, 8, 16), hoseM);
    coil1.position.set(0.24, -0.16, -0.48); coil1.rotation.y = 0.45;
    const coil2 = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.020, 8, 16), hoseM);
    coil2.position.set(0.27, -0.14, -0.51); coil2.rotation.y = 0.45;
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.026, 0.18, 8), brassM);
    nozzle.rotation.x = Math.PI / 2; nozzle.position.set(0.25, -0.10, -0.62);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.020, 8, 8), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    tip.position.set(0.25, -0.10, -0.71);
    g.add(coil1, coil2, nozzle, tip);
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

// ==================== HIGH-DETAIL 3D DRIVABLE RUST OFF-ROAD PICKUP TRUCK (UPGRADED EXTERIOR, CAB INTERIOR, ROOF RACK, SPARE TIRE & WINCH!) ====================
export function createDrivableCarMesh(paintHex = 0x9a3412, texLib = null) {
  const g = new THREE.Group();
  const bodyM  = new THREE.MeshStandardMaterial({
    map: texLib ? texLib.getTex('metal') : null,
    color: paintHex, roughness: 0.38, metalness: 0.54
  });
  const trimM  = new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.58, metalness: 0.64 });
  const frameM = new THREE.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.50, metalness: 0.72 });
  const chromeM= new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.20, metalness: 0.92 });
  const glassM = new THREE.MeshPhysicalMaterial({ color: 0x0f293e, roughness: 0.06, metalness: 0.45, transparent: true, opacity: 0.58 });
  const seatM  = new THREE.MeshStandardMaterial({ color: 0x3b2f26, roughness: 0.85 });
  const tireM  = new THREE.MeshStandardMaterial({ color: 0x141619, roughness: 0.90, metalness: 0.08 });
  const amberM = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xcbd5e1 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0x991b1b });

  // Reinforced Ladder-Frame Chassis + Running Boards + Rear Bumper + Twin Exhausts
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.34, 4.65), frameM);
  chassis.position.set(0, 0.56, 0); chassis.castShadow = true; chassis.receiveShadow = true;
  [-1.02, 1.02].forEach((sx) => {
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 1.65), trimM);
    step.position.set(sx, 0.44, -0.02); g.add(step);
  });
  const bumperR = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.24, 0.24), frameM);
  bumperR.position.set(0, 0.58, -2.36);
  [-0.56, 0.56].forEach((ex) => {
    const exh = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.55, 8), chromeM);
    exh.rotation.x = Math.PI / 2; exh.position.set(ex, 0.44, -2.35); g.add(exh);
  });

  // Sculpted Front Hood + Raised Turbo Scoop + 5-Slat Radiator Grille + Heavy Bullbar + Tow Winch!
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.90, 0.58, 1.58), bodyM);
  hood.position.set(0, 1.00, 1.44); hood.castShadow = true; hood.receiveShadow = true;
  const hoodTop = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.10, 1.42), bodyM);
  hoodTop.position.set(0, 1.30, 1.40); hoodTop.rotation.x = 0.06;
  const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.16, 0.68), trimM);
  scoop.position.set(0, 1.38, 1.46);
  const grilleBg = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.44, 0.08), trimM);
  grilleBg.position.set(0, 0.96, 2.24);
  for (let gx = -0.44; gx <= 0.45; gx += 0.22) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.40, 0.10), chromeM);
    slat.position.set(gx, 0.96, 2.25); g.add(slat);
  }
  const bumperF = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.28, 0.28), frameM);
  bumperF.position.set(0, 0.60, 2.34);
  const winch = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.46, 10), chromeM);
  winch.rotation.z = Math.PI / 2; winch.position.set(0, 0.72, 2.42);
  const bullbar = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.046, 6, 14, Math.PI), chromeM);
  bullbar.position.set(0, 0.74, 2.42);

  // Sculpted Wheel-Arch Fender Flares
  [[-0.98, 1.46], [0.98, 1.46], [-0.98, -1.42], [0.98, -1.42]].forEach(([fx, fz]) => {
    const arch = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 1.06), trimM);
    arch.position.set(fx, 1.06, fz); g.add(arch);
  });

  // Armored Pickup Cab + Sloped Windshield + Wipers + Side Mirrors + Interior Seats + Roof Lightbar!
  const cabLow = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.62, 1.54), bodyM);
  cabLow.position.set(0, 1.02, -0.02); cabLow.castShadow = true;
  const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(1.80, 0.13, 1.38), bodyM);
  cabRoof.position.set(0, 2.02, -0.10); cabRoof.castShadow = true;
  const wind = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.76, 0.07), glassM);
  wind.position.set(0, 1.64, 0.64); wind.rotation.x = -0.34;
  const rearWin = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.62, 0.07), glassM);
  rearWin.position.set(0, 1.64, -0.76);
  [[-0.86, 0.58], [0.86, 0.58], [-0.86, -0.74], [0.86, -0.74]].forEach(([px, pz]) => {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.80, 0.12), bodyM);
    pil.position.set(px, 1.62, pz); g.add(pil);
  });
  // Side-View Mirrors & Door Handles
  [-1.08, 1.08].forEach((mx) => {
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.15, 0.10), trimM);
    mir.position.set(mx, 1.38, 0.50); g.add(mir);
    const hnd = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.20), chromeM);
    hnd.position.set(mx * 0.92, 1.14, -0.22); g.add(hnd);
  });
  // Interior Dashboard, Twin Bucket Seats & Steering Wheel
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.28, 0.36), trimM); dash.position.set(0, 1.24, 0.48);
  [-0.44, 0.44].forEach((sx) => {
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.68, 0.48), seatM);
    st.position.set(sx, 1.34, -0.28); g.add(st);
  });
  const steerWheel = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.032, 6, 14), frameM);
  steerWheel.position.set(-0.44, 1.38, 0.34); steerWheel.rotation.x = 0.45;

  // Roof Off-Road Lightbar + 4 LED Spotlights + Roll Bar Behind Cab!
  const roofBar = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.08, 0.12), trimM);
  roofBar.position.set(0, 2.16, 0.36);
  [-0.52, -0.18, 0.18, 0.52].forEach((lx) => {
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.10, 8), headMat);
    lamp.rotation.x = Math.PI / 2; lamp.position.set(lx, 2.18, 0.44); g.add(lamp);
  });
  const rollBar = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.055, 6, 14, Math.PI), trimM);
  rollBar.position.set(0, 1.28, -0.92);

  // Rear Pickup Cargo Bed + Spare Off-Road Wheel + Red Jerrycan + Steel Toolbox!
  const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(1.90, 0.16, 1.56), frameM); bedFloor.position.set(0, 0.78, -1.52);
  const bedL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.58, 1.56), bodyM); bedL.position.set(-0.90, 1.06, -1.52); bedL.castShadow = true;
  const bedR = bedL.clone(); bedR.position.x = 0.90;
  const bedBack = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.58, 0.14), bodyM); bedBack.position.set(0, 1.06, -2.24); bedBack.castShadow = true;
  const spareTire = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.24, 12), tireM);
  spareTire.rotation.x = 0.45; spareTire.position.set(-0.36, 1.12, -1.48);
  const fuelDrum = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.48, 0.22), new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.44, metalness: 0.42 }));
  fuelDrum.position.set(0.56, 1.10, -1.24);
  const tbox = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.34, 0.42), chromeM);
  tbox.position.set(0.42, 1.04, -1.82);

  // Headlights + Amber Turn Signals + Glowing Dual Taillights!
  [-0.76, 0.76].forEach((lx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.20, 0.08), headMat); hl.position.set(lx, 1.00, 2.25); g.add(hl);
    const sig = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.10, 0.08), amberM); sig.position.set(lx * 1.12, 0.84, 2.25); g.add(sig);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.22, 0.08), tailMat); tl.position.set(lx, 1.02, -2.32); g.add(tl);
  });
  const headBeam = new THREE.PointLight(0xfff5d6, 0, 34, 1.35);
  headBeam.position.set(0, 1.25, 4.0);
  g.add(chassis, bumperR, hood, hoodTop, scoop, grilleBg, bumperF, winch, bullbar, cabLow, cabRoof, wind, rearWin, dash, steerWheel, roofBar, rollBar, bedFloor, bedL, bedR, bedBack, spareTire, fuelDrum, tbox, headBeam);

  // 4 High-Detail Articulated 3D Off-Road Wheels (Deep Treads + 5-Lug Alloy Rims + Brake Caliper!)
  const wheelPivots = [];
  const wheelMeshes = [];
  const wPos = [[-1.04, 0.48, 1.46], [1.04, 0.48, 1.46], [-1.04, 0.48, -1.42], [1.04, 0.48, -1.42]];
  wPos.forEach(([wx, wy, wz]) => {
    const piv = new THREE.Group();
    piv.position.set(wx, wy, wz);
    const wGrp = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.36, 16), tireM);
    tire.rotation.z = Math.PI / 2; tire.castShadow = true;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.38, 12), chromeM);
    rim.rotation.z = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.41, 8), trimM);
    hub.rotation.z = Math.PI / 2;
    const sp1 = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.44, 0.065), frameM);
    const sp2 = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.065, 0.44), frameM);
    wGrp.add(tire, rim, hub, sp1, sp2);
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

// ==================== ULTRA-DETAILED 3D RUST CARGO SHIP (78m FREIGHTER + CRANES + 3-TIER BRIDGE + SOLID CORRUGATED CONTAINERS!) ====================
export function createCargoShipMesh(texLib) {
  const g = new THREE.Group();
  const localColliders = [];
  const addLocalBox = (cx, yBase, cz, w, h, d, mat, solid = true, solidTop = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(cx, yBase + h / 2, cz);
    m.castShadow = true; m.receiveShadow = true;
    g.add(m);
    if (solid) {
      localColliders.push({
        minX: cx - w / 2, maxX: cx + w / 2,
        minY: yBase, maxY: yBase + h,
        minZ: cz - d / 2, maxZ: cz + d / 2,
        solidTop: Boolean(solidTop)
      });
    }
    return m;
  };

  const redHullM  = new THREE.MeshStandardMaterial({ map: texLib ? texLib.getTex('rust_metal') : null, color: 0x8b1d1d, roughness: 0.72, metalness: 0.36 });
  const darkHullM = new THREE.MeshStandardMaterial({ map: texLib ? texLib.getTex('metal') : null, normalMap: texLib ? texLib.getNorm('metal') : null, color: 0x1e293b, roughness: 0.56, metalness: 0.62 });
  const deckM     = new THREE.MeshStandardMaterial({ map: texLib ? texLib.getTex('concrete') : null, color: 0x3b4858, roughness: 0.80, metalness: 0.38 });
  const hatchM    = new THREE.MeshStandardMaterial({ map: texLib ? texLib.getTex('rust_metal') : null, color: 0x5c3626, roughness: 0.68, metalness: 0.52 });
  const whiteM    = new THREE.MeshStandardMaterial({ map: texLib ? texLib.getTex('concrete') : null, color: 0xe2e8f0, roughness: 0.48, metalness: 0.22 });
  const creamM    = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.54, metalness: 0.28 });
  const rustM     = new THREE.MeshStandardMaterial({ map: texLib ? texLib.getTex('rust_metal') : null, color: 0x7c4327, roughness: 0.72, metalness: 0.50 });
  const steelM    = new THREE.MeshStandardMaterial({ map: texLib ? texLib.getTex('metal') : null, color: 0x475569, roughness: 0.46, metalness: 0.72 });
  const darkTrimM = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.55, metalness: 0.70 });
  const yelM      = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.42, metalness: 0.38 });
  const lifeboatM = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.38, metalness: 0.25 });
  const glassM    = new THREE.MeshPhysicalMaterial({ color: 0x0c4a6e, roughness: 0.08, metalness: 0.55, transparent: true, opacity: 0.72 });
  const redLedM   = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const grnLedM   = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  const lampLedM  = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
  const contCols  = [0x991b1b, 0x1d4ed8, 0x15803d, 0xb45309, 0x334155, 0x0f766e];

  // 1. Massive 78m Layered Armored Steel Hull (+Z = Bow / Forward, Main Deck Top = y 4.75m)
  const lowHull = new THREE.Mesh(new THREE.BoxGeometry(17.6, 2.8, 63), redHullM);
  lowHull.position.set(0, 0.7, -2); lowHull.castShadow = true; lowHull.receiveShadow = true;
  const plimsoll = new THREE.Mesh(new THREE.BoxGeometry(18.0, 0.34, 63.6), whiteM);
  plimsoll.position.set(0, 2.15, -2);
  const upHull = new THREE.Mesh(new THREE.BoxGeometry(18.2, 2.45, 64), darkHullM);
  upHull.position.set(0, 3.45, -2); upHull.castShadow = true; upHull.receiveShadow = true;
  // Exterior Horizontal Steel Rub-Rails & Vertical Hull Frame Ribs
  [-9.18, 9.18].forEach((sx) => {
    const rub = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 62), darkTrimM);
    rub.position.set(sx, 4.45, -2); g.add(rub);
    for (let hz = -30; hz <= 28; hz += 7.2) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.3, 0.28), steelM);
      rib.position.set(sx, 3.45, hz); g.add(rib);
    }
  });
  // Painted Hull Lettering Sign Plates ("CARGO-07") on Both Sides!
  const hullCvs = document.createElement('canvas'); hullCvs.width = 512; hullCvs.height = 96;
  const hg = hullCvs.getContext('2d');
  hg.fillStyle = '#1e293b'; hg.fillRect(0, 0, 512, 96);
  hg.fillStyle = '#f8fafc'; hg.font = '900 54px Impact, Arial Black, sans-serif'; hg.textAlign = 'center'; hg.textBaseline = 'middle';
  hg.fillText('COBALT CARGO-07', 256, 52);
  const hullTex = new THREE.CanvasTexture(hullCvs); hullTex.colorSpace = THREE.SRGBColorSpace;
  const hullSignM = new THREE.MeshStandardMaterial({ map: hullTex, roughness: 0.65, metalness: 0.35 });
  [-9.14, 9.14].forEach((sx) => {
    const hs = new THREE.Mesh(new THREE.PlaneGeometry(13.5, 2.1), hullSignM);
    hs.position.set(sx, 3.45, 20);
    hs.rotation.y = sx < 0 ? -Math.PI / 2 : Math.PI / 2;
    g.add(hs);
  });

  // Tapered Armored Bow Section (+Z) + Raised Bow Forecastle Deck (y = 5.65m)!
  const bowLow = new THREE.Mesh(new THREE.ConeGeometry(12.6, 16.5, 4), redHullM);
  bowLow.rotation.set(Math.PI / 2, Math.PI / 4, 0); bowLow.scale.set(1.0, 1.0, 0.30);
  bowLow.position.set(0, 1.35, 37.8);
  const bowUp = new THREE.Mesh(new THREE.ConeGeometry(13.0, 17.0, 4), darkHullM);
  bowUp.rotation.set(Math.PI / 2, Math.PI / 4, 0); bowUp.scale.set(1.0, 1.0, 0.24);
  bowUp.position.set(0, 3.60, 37.8);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(17.9, 0.32, 65), deckM);
  deck.position.set(0, 4.59, -1); deck.receiveShadow = true;

  // Raised Bow Forecastle Platform + Anchor Winches + Twin Bow Anchors + Hawsepipes + Bow Mast!
  addLocalBox(0, 4.75, 32.8, 12.6, 0.90, 7.6, darkHullM, true, true);
  // Forecastle Access Steps (center rear of forecastle)
  addLocalBox(0, 4.75, 28.5, 2.8, 0.45, 1.0, steelM, true, true);
  [-3.2, 3.2].forEach((ax) => {
    // Heavy Yellow Anchor Windlass Winch + Steel Chain Drum
    addLocalBox(ax, 5.65, 33.4, 1.5, 0.95, 1.3, yelM, true, true);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 1.8, 10), darkTrimM);
    drum.rotation.z = Math.PI / 2; drum.position.set(ax, 6.18, 33.4); g.add(drum);
    // Exterior Hanging Iron Anchor on Hull Bow
    const anch = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.45, 0.72), darkTrimM);
    anch.position.set(ax * 2.15, 3.3, 33.5); anch.rotation.z = ax < 0 ? 0.2 : -0.2; g.add(anch);
    // Bollard Mooring Pair on Forecastle
    const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.65, 8), darkTrimM);
    bol.position.set(ax * 1.65, 5.95, 30.8); g.add(bol);
  });

  // 1.5. Raised Corrugated Cargo Hold Hatch Covers + Yellow Safety Deck Walkway Stripes!
  [19.0, 5.0, -8.0].forEach((hz) => {
    addLocalBox(0, 4.75, hz, 12.4, 0.38, 10.6, hatchM, false, false);
    // Yellow safety border framing around each cargo hold hatch
    addLocalBox(0, 4.76, hz - 5.45, 12.8, 0.05, 0.22, yelM, false, false);
    addLocalBox(0, 4.76, hz + 5.45, 12.8, 0.05, 0.22, yelM, false, false);
  });
  // Central Main Tactical Corridor Yellow Walkway Lines
  [-1.9, 1.9].forEach((wx) => {
    addLocalBox(wx, 4.76, 4.5, 0.14, 0.04, 46, yelM, false, false);
  });

  // 1.8. Detailed Stanchion Deck Railings (WITH WIDE OPEN GAPS at Harbor Gangways z=±12 & Sea Ladders z=10,-12!)
  const addRailSegment = (rx, z0, z1, solid = true) => {
    const len = z1 - z0;
    const cz = (z0 + z1) * 0.5;
    // Lower kickplate + Mid bar + Top yellow handrail + vertical stanchion posts!
    addLocalBox(rx, 4.75, cz, 0.16, 0.32, len, darkHullM, solid, false);
    const midBar = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.09, len), steelM);
    midBar.position.set(rx, 5.42, cz); g.add(midBar);
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, len), yelM);
    topBar.position.set(rx, 5.88, cz); g.add(topBar);
    const posts = Math.max(2, Math.round(len / 3.4));
    for (let i = 0; i <= posts; i++) {
      const pz = z0 + (i / posts) * len;
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.15, 0.11), darkTrimM);
      p.position.set(rx, 5.33, pz); g.add(p);
    }
    if (solid) {
      localColliders.push({ minX: rx - 0.20, maxX: rx + 0.20, minY: 4.75, maxY: 5.95, minZ: z0, maxZ: z1, solidTop: false });
    }
  };
  // Port side (-X, faces Harbor Pier!): leave WIDE open gaps at z=-14.2..-9.8 and z=+9.6..+14.2 for Gangways & Ladders!
  addRailSegment(-8.85, -31.0, -14.4, true);
  addRailSegment(-8.85,  -9.6,   8.8, true);
  addRailSegment(-8.85,  14.4,  29.5, true);
  // Starboard side (+X): leave open gaps at sea ladders z=-12 and z=+10
  addRailSegment( 8.85, -31.0, -13.4, true);
  addRailSegment( 8.85, -10.6,   8.6, true);
  addRailSegment( 8.85,  11.4,  29.5, true);
  // Stern railing behind bridge
  addLocalBox(0, 4.75, -32.8, 17.6, 1.15, 0.22, darkHullM, true, false);

  // 2. Port & Starboard Yellow Boarding Ladders Hanging Down to Water (climbable from Boats [E]!)
  [[-9.25, 10], [9.25, 10], [-9.25, -12], [9.25, -12]].forEach(([lx, lz]) => {
    const lad = new THREE.Group();
    const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 5.4, 0.12), yelM); s1.position.set(0, 2.4, -0.35);
    const s2 = s1.clone(); s2.position.z = 0.35;
    lad.add(s1, s2);
    for (let r = 0; r < 9; r++) {
      const rung = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.72), yelM);
      rung.position.set(0, 0.3 + r * 0.56, 0); lad.add(rung);
    }
    lad.position.set(lx, 0.1, lz);
    g.add(lad);
  });

  // 2.5. Retractable Steel Harbor Gangway Boarding Bridges (lowered on Port side -X when Cargo Ship docks at Harbor!)
  const gangways = new THREE.Group();
  [-12, 12].forEach((gz) => {
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.24, 4.4), steelM);
    ramp.position.set(-10.8, 4.02, gz); ramp.rotation.z = 0.28; ramp.castShadow = true; ramp.receiveShadow = true;
    const rL = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.98, 0.14), yelM); rL.position.set(-10.8, 4.58, gz - 2.1); rL.rotation.z = 0.28;
    const rR = rL.clone(); rR.position.z = gz + 2.1;
    // Anti-slip deck cleats along gangway
    for (let k = -2; k <= 2; k++) {
      const cl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 4.0), darkTrimM);
      cl.position.set(-10.8 + k * 1.0, 4.16 + k * 0.28, gz); cl.rotation.z = 0.28;
      gangways.add(cl);
    }
    gangways.add(ramp, rL, rR);
  });
  gangways.visible = false;
  g.add(gangways);
  g.userData.gangways = gangways;

  // 3. 10 ULTRA-DETAILED SOLID CORRUGATED 3D SHIPPING CONTAINERS (Corner Castings, Side Ribs, Locking Rods & SOLID COLLIDERS!)
  const addCargoContainer = (cx, yBase, cz, ci) => {
    const w = 3.2, h = 2.90, d = 9.2;
    const cm = new THREE.MeshStandardMaterial({ map: texLib ? texLib.getTex('metal') : null, normalMap: texLib ? texLib.getNorm('metal') : null, color: contCols[ci % contCols.length], roughness: 0.50, metalness: 0.52 });
    const cg = new THREE.Group();
    const core = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), cm);
    core.position.y = h / 2; core.castShadow = true; core.receiveShadow = true;
    cg.add(core);
    // Heavy Structural Steel Frame Top/Bottom + 4 Corner Castings
    const topFrame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.14, d + 0.08), darkTrimM);
    topFrame.position.y = h - 0.02; topFrame.castShadow = true; topFrame.receiveShadow = true;
    const botFrame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.14, d + 0.08), darkTrimM);
    botFrame.position.y = 0.07;
    cg.add(topFrame, botFrame);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, h + 0.06, 0.18), darkTrimM);
      post.position.set(sx * (w / 2 - 0.05), h / 2, sz * (d / 2 - 0.05));
      cg.add(post);
    });
    // Vertical Corrugated Steel Side Panels (both X sides)
    for (let i = 0; i < 10; i++) {
      const oz = -d / 2 + 0.65 + (i / 9) * (d - 1.3);
      [-w / 2 - 0.03, w / 2 + 0.03].forEach((rx) => {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.06, h - 0.34, 0.22), cm);
        rib.position.set(rx, h / 2, oz); cg.add(rib);
      });
    }
    // White Shipping Identification Stripe + Double End Cargo Door Vertical Locking Rods
    [-w / 2 - 0.04, w / 2 + 0.04].forEach((rx) => {
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.24, 3.2), whiteM);
      st.position.set(rx, h * 0.72, 1.8); cg.add(st);
    });
    [-0.9, -0.35, 0.35, 0.9].forEach((bx) => {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, h - 0.32, 6), steelM);
      rod.position.set(bx, h / 2, d / 2 + 0.05); cg.add(rod);
    });
    cg.position.set(cx, yBase, cz);
    g.add(cg);
    localColliders.push({
      minX: cx - w / 2 - 0.06, maxX: cx + w / 2 + 0.06,
      minY: yBase, maxY: yBase + h + 0.06,
      minZ: cz - d / 2 - 0.06, maxZ: cz + d / 2 + 0.06,
      solidTop: true
    });
  };
  const contLayout = [
    [-5.2, 4.75,  19, 1], [ 5.2, 4.75,  19, 0],
    [-5.2, 7.68,  19, 2],
    [-5.4, 4.75,   5, 3], [ 5.4, 4.75,   5, 1],
    [ 5.4, 7.68,   5, 4],
    [-5.2, 4.75,  -8, 0], [ 5.2, 4.75,  -8, 2],
    [-5.2, 7.68,  -8, 5], [ 0.0, 4.75,  -2, 4]
  ];
  contLayout.forEach(([cx, cy, cz, ci]) => addCargoContainer(cx, cy, cz, ci));

  // 3.5. TWO TALL YELLOW DECK CARGO CRANES (DERRICKS) WITH GLASS OPERATOR CABS, BOOMS & HOIST HOOKS!
  [12.0, -14.8].forEach((cz, ci) => {
    const crx = ci === 0 ? 6.4 : -6.4;
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, 6.2, 12), yelM);
    ped.position.set(crx, 7.85, cz); ped.castShadow = true; ped.receiveShadow = true;
    const house = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.4, 3.2), yelM);
    house.position.set(crx, 12.1, cz); house.castShadow = true;
    const cabWin = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.2, 0.14), glassM);
    cabWin.position.set(crx, 12.2, cz + 1.64);
    const boom = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.85, 14.5), yelM);
    boom.position.set(crx + (ci === 0 ? -1.8 : 1.8), 16.5, cz + 4.8);
    boom.rotation.set(-0.52, ci === 0 ? -0.25 : 0.25, 0); boom.castShadow = true;
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 8.0, 6), darkTrimM);
    cable.position.set(crx + (ci === 0 ? -3.4 : 3.4), 16.2, cz + 10.6);
    const hook = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.65, 0.35), darkTrimM);
    hook.position.set(crx + (ci === 0 ? -3.4 : 3.4), 12.1, cz + 10.6);
    g.add(ped, house, cabWin, boom, cable, hook);
    localColliders.push({ minX: crx - 1.35, maxX: crx + 1.35, minY: 4.75, maxY: 13.5, minZ: cz - 1.35, maxZ: cz + 1.35, solidTop: false });
  });

  // 4. TOWERING 3-TIER WHITE STERN BRIDGE SUPERSTRUCTURE (Doors, Portholes, Bridge Wings, Lifeboats, Twin Funnels & Radar!)
  // Tier 1: Crew Deckhouse (y: 4.75..10.25)
  addLocalBox(0, 4.75, -24.8, 14.8, 5.5, 11.4, whiteM, true, true);
  // Armored Steel Watertight Bulkhead Doors & Glowing Portholes on Front Face (z = -19.05)
  [-4.8, 4.8].forEach((dx) => {
    addLocalBox(dx, 4.85, -19.05, 1.35, 2.35, 0.16, darkHullM, false, false);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.035, 6, 10), yelM);
    handle.position.set(dx + 0.35, 5.95, -18.92); g.add(handle);
  });
  [-5.2, -2.6, 0, 2.6, 5.2].forEach((px) => {
    const portFrame = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.07, 6, 12), darkTrimM);
    portFrame.position.set(px, 8.4, -19.04);
    const portGlass = new THREE.Mesh(new THREE.CircleGeometry(0.34, 10), glassM);
    portGlass.position.set(px, 8.4, -19.02);
    g.add(portFrame, portGlass);
  });
  // Tier 1 Balcony Catwalk & White Safety Railing around Front
  addLocalBox(0, 10.25, -18.6, 15.6, 0.24, 1.8, steelM, false, true);
  addLocalBox(0, 10.49, -17.75, 15.6, 1.0, 0.12, whiteM, false, false);

  // Tier 2: Operations Deck (y: 10.25..14.45) + 2 BRIGHT ORANGE ENCLOSED LIFEBOATS IN DAVIT CRADLES!
  addLocalBox(0, 10.25, -25.0, 12.4, 4.2, 9.2, creamM, true, true);
  [-7.4, 7.4].forEach((lx) => {
    // Steel Davit Arms
    [-1.4, 1.4].forEach((dz) => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.22, 0.22), darkTrimM);
      arm.position.set(lx * 0.92, 11.4, -24.8 + dz); g.add(arm);
    });
    // Enclosed Orange Marine Lifeboat Pod!
    const lb = new THREE.Mesh(new THREE.CapsuleGeometry(0.82, 3.2, 6, 10), lifeboatM);
    lb.rotation.x = Math.PI / 2; lb.position.set(lx, 12.1, -24.8); lb.castShadow = true;
    const lbWin = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.35, 1.4), glassM);
    lbWin.position.set(lx, 12.65, -24.4);
    g.add(lb, lbWin);
  });

  // Tier 3: Panoramic Captain's Bridge + Extended Side Bridge Wings (18.4m wide!) + Framed Tinted Glass!
  addLocalBox(0, 14.45, -24.2, 18.6, 3.4, 6.4, whiteM, true, true);
  addLocalBox(0, 17.85, -24.2, 19.2, 0.35, 7.0, darkHullM, false, true);
  // Panoramic Forward & Side Tinted Bridge Windows with Vertical Steel Mullions!
  const bridgeWinF = new THREE.Mesh(new THREE.BoxGeometry(17.4, 1.65, 0.18), glassM);
  bridgeWinF.position.set(0, 16.45, -20.94); g.add(bridgeWinF);
  for (let mx = -7.5; mx <= 7.5; mx += 2.5) {
    const mul = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.75, 0.24), darkTrimM);
    mul.position.set(mx, 16.45, -20.92); g.add(mul);
  }
  // Port (Red) & Starboard (Green) Bridge Wing Navigation Lights + Deck Floodlights!
  const portNav = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), redLedM); portNav.position.set(-9.4, 17.5, -21.2);
  const stbdNav = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), grnLedM); stbdNav.position.set( 9.4, 17.5, -21.2);
  [-5.5, 5.5].forEach((fx) => {
    const fl = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.35, 0.24), lampLedM);
    fl.position.set(fx, 14.2, -20.95); g.add(fl);
  });

  // Twin Red-and-Black Exhaust Smokestacks + White Radar Mast + Satellite Radome + Spinning Radar Scanner!
  [-2.6, 2.6].forEach((fx) => {
    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.45, 5.8, 12), redHullM);
    funnel.position.set(fx, 20.6, -26.8); funnel.castShadow = true;
    const fBand = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.24, 0.85, 12), yelM);
    fBand.position.set(fx, 22.1, -26.8);
    const fTop = new THREE.Mesh(new THREE.CylinderGeometry(1.10, 1.10, 1.25, 12), darkTrimM);
    fTop.position.set(fx, 23.6, -26.8);
    g.add(funnel, fBand, fTop);
  });
  const radarMast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 6.2, 8), whiteM);
  radarMast.position.set(0, 21.1, -23.0);
  const crossYard = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.22, 0.22), whiteM);
  crossYard.position.set(0, 22.4, -23.0);
  const radome = new THREE.Mesh(new THREE.SphereGeometry(0.95, 12, 10), whiteM);
  radome.position.set(-3.8, 19.0, -23.2);
  const radarBar = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.38, 0.32), yelM);
  radarBar.position.set(0, 23.9, -23.0);
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const beacon1 = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), beaconMat); beacon1.position.set(0, 24.8, -23.0);
  const bowMast = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.36, 9.8, 8), whiteM); bowMast.position.set(0, 10.4, 34.8);
  const bowYard = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.18, 0.18), whiteM); bowYard.position.set(0, 13.6, 34.8);
  const beacon2 = new THREE.Mesh(new THREE.SphereGeometry(0.46, 8, 8), beaconMat); beacon2.position.set(0, 15.5, 34.8);
  const shipSmoke = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, 1.2, 26, 8),
    new THREE.MeshBasicMaterial({ color: 0x1e293b, transparent: true, opacity: 0.34, depthWrite: false })
  );
  shipSmoke.position.set(0, 36.5, -28.5);
  const wake = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 44),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.26, side: THREE.DoubleSide, depthWrite: false })
  );
  wake.rotation.x = -Math.PI / 2; wake.position.set(0, 0.14, -47);

  g.add(lowHull, plimsoll, upHull, bowLow, bowUp, deck, portNav, stbdNav, radarMast, crossYard, radome, radarBar, beacon1, bowMast, bowYard, beacon2, shipSmoke, wake);

  // 5. 4 Locked Chinook Crates Mounted Right on the Cargo Ship Deck (3:00 Hack Timer Each + Solid Crate Colliders!)
  const crateDefs = [
    { id: 'cg_bow',  label: 'Нос Карго',        lx:  0.0, ly: 4.75, lz:  26.5 },
    { id: 'cg_port', label: 'Левый борт Карго', lx: -0.2, ly: 4.75, lz:  12.0 },
    { id: 'cg_stbd', label: 'Центр Карго',      lx:  0.2, ly: 4.75, lz: -14.5 },
    { id: 'cg_strn', label: 'Корма Карго',      lx: -4.8, ly: 4.75, lz: -16.5 }
  ];
  const crateVisuals = [];
  crateDefs.forEach((cd) => {
    const cg = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.25, 1.35), new THREE.MeshStandardMaterial({ map: texLib ? texLib.getTex('hqm_armor') : null, color: 0x334155, roughness: 0.40, metalness: 0.65 }));
    body.position.y = 0.625; body.castShadow = true; body.receiveShadow = true;
    const lid = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.14, 1.42), darkTrimM);
    lid.position.y = 1.28;
    const screenMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const scr = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.40, 0.06), screenMat); scr.position.set(0, 0.85, 0.69);
    const topLedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), topLedMat); led.position.set(0, 1.54, 0);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.35, 6), rustM); pole.position.set(0, 1.38, 0);
    cg.add(body, lid, scr, pole, led);
    cg.position.set(cd.lx, cd.ly, cd.lz);
    g.add(cg);
    localColliders.push({
      minX: cd.lx - 1.08, maxX: cd.lx + 1.08,
      minY: cd.ly, maxY: cd.ly + 1.35,
      minZ: cd.lz - 0.72, maxZ: cd.lz + 0.72,
      solidTop: true
    });
    crateVisuals.push({ ...cd, mesh: cg, screenMat, topLedMat });
  });

  g.userData.radarBar = radarBar;
  g.userData.beaconMat = beaconMat;
  g.userData.shipSmoke = shipSmoke;
  g.userData.crateVisuals = crateVisuals;
  g.userData.localColliders = localColliders;
  return g;
}
