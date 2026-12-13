// Rust Island 3D — Giant 1200m 3-Biome Island, Sky Dome, Crisp 512px PBR Textures (16x Aniso),
// 6 Detailed Glass-Windowed Interior Radtowns, Visible 3D Armor & Rust Survivalist 3D Preview
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { MONUMENTS } from './items.js?v=4';

export const ISLAND_SIZE = 1200; // -600 .. +600m (9x larger area than before!)
export const WATER_Y = 0.0;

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
  const n = Math.sin(x * 0.008) * 38;
  if (z + n < -245) return 'snow';
  if (z + n > 210)  return 'desert';
  return 'forest';
}

export function getTerrainHeight(x, z) {
  const dist = Math.hypot(x, z);
  const angle = Math.atan2(z, x);
  // Vast organic coastline ~485..535m radius
  const coastR = 508 + Math.sin(angle * 3 + 0.6) * 28 + Math.cos(angle * 5 - 0.4) * 18 + Math.sin(angle * 7 + 1.2) * 9;
  if (dist > coastR + 42) return -6.5;

  const coastFactor = Math.max(0, Math.min(1, (coastR - dist) / 56));
  const smoothCoast = coastFactor * coastFactor * (3 - 2 * coastFactor);

  let h = -5.5 + smoothCoast * 8.2;
  const n1 = Math.sin(x * 0.0095 + 0.5) * Math.cos(z * 0.009 - 0.3) * 11.5;
  const n2 = Math.sin(x * 0.024 - z * 0.021) * 3.8;
  const n3 = Math.sin(x * 0.06 + z * 0.055) * 0.85;
  const centerMountain = Math.max(0, 1 - dist / 410) * 9.5;
  const northPeaks = Math.max(0, (-z - 220) / 260) * (7.5 + Math.sin(x * 0.02) * 3.5);
  h += (n1 + n2 + n3 + centerMountain + northPeaks) * smoothCoast;

  // Smooth flat pads under each of the 6 Radtowns!
  for (const mon of MONUMENTS) {
    const dm = Math.hypot(x - mon.x, z - mon.z);
    if (dm < mon.r + 22) {
      const targetH = mon.id === 'lighthouse' ? 4.2 : (mon.id === 'dome' ? 12.0 : 5.8);
      const blend = Math.max(0, Math.min(1, (mon.r + 22 - dm) / 22));
      const s = blend * blend * (3 - 2 * blend);
      h = h * (1 - s) + targetH * s;
    }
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

  function makeNormal(srcCanvas, strength = 3.2) {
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
    const S = 512;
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
      g.fillStyle = '#d0d0cb'; g.fillRect(0, 0, S, S);
      for (let i = 0; i < 700; i++) {
        const v = 186 + (rand() * 48 | 0);
        g.fillStyle = `rgba(${v},${v},${v - 4},0.34)`;
        g.fillRect(rand() * S, rand() * S, 6 + rand() * 14, 6 + rand() * 14);
      }
      for (let i = 0; i < 3000; i++) {
        const x = rand() * S, y = rand() * S;
        g.strokeStyle = rand() > 0.45 ? 'rgba(58,70,48,0.40)' : 'rgba(248,250,240,0.34)';
        g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rand() - 0.5) * 6, y - 4 - rand() * 7); g.stroke();
      }
      for (let i = 0; i < 700; i++) {
        const v = 135 + (rand() * 88 | 0);
        g.fillStyle = `rgb(${v},${v - 2},${v - 6})`;
        g.fillRect(rand() * S, rand() * S, 2 + rand() * 3, 2 + rand() * 3);
      }
      fineNoise(2200, 2, 0.14);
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
    } else if (kind === 'water_norm') {
      g.fillStyle = '#808080'; g.fillRect(0, 0, S, S);
      for (let y = 0; y < S; y += 8) {
        for (let x = 0; x < S; x += 8) {
          const w1 = Math.sin(x * 0.049 + Math.sin(y * 0.036) * 2.0);
          const w2 = Math.cos(y * 0.073 - x * 0.024);
          const v = Math.floor(128 + (w1 + w2) * 52);
          g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 8, 8);
        }
      }
      const wn = makeNormal(c, 3.8);
      texCache[kind] = wn; normCache[kind] = wn;
      return wn;
    } else {
      g.fillStyle = '#7c8590'; g.fillRect(0, 0, S, S); fineNoise(1500, 2, 0.14);
    }

    const t = configureTex(new THREE.CanvasTexture(c), true);
    normCache[kind] = makeNormal(c, kind === 'terrain' ? 2.4 : 3.4);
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
  const skyGeo = new THREE.SphereGeometry(60, 24, 16);
  const pos = skyGeo.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const cTop = new THREE.Color(0x2d6bc4);
  const cHor = new THREE.Color(0xdbeeff);
  const cGnd = new THREE.Color(0x4b5d3b);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const ny = pos.getY(i) / 60;
    if (ny >= 0) tmp.copy(cHor).lerp(cTop, Math.pow(ny, 0.65));
    else tmp.copy(cHor).lerp(cGnd, Math.min(1, -ny * 2.4));
    cols[i * 3] = tmp.r; cols[i * 3 + 1] = tmp.g; cols[i * 3 + 2] = tmp.b;
  }
  skyGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  envScene.add(new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const sunOrb = new THREE.Mesh(new THREE.SphereGeometry(6, 12, 10), new THREE.MeshBasicMaterial({ color: 0xfff4c2 }));
  sunOrb.position.set(35, 36, 20);
  envScene.add(sunOrb);
  const envRT = pmrem.fromScene(envScene, 0.03);
  pmrem.dispose();
  return envRT.texture;
}

export function createSkyDome() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#1e5099');
  grad.addColorStop(0.42, '#5c9cd9');
  grad.addColorStop(0.54, '#c7dff2');
  grad.addColorStop(1.0, '#3a556a');
  g.fillStyle = grad; g.fillRect(0, 0, 512, 256);
  // Crisp painterly high-altitude cloud bands!
  const rand = mulberry32(88421);
  for (let i = 0; i < 48; i++) {
    const cx = rand() * 512, cy = 42 + rand() * 76, rx = 18 + rand() * 44, ry = 4 + rand() * 10;
    g.fillStyle = `rgba(255,255,255,${0.12 + rand() * 0.22})`;
    g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(480, 24, 16),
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

  // 1. Giant 200x200 Sculpted 3-Biome Island Terrain (Snow North / Forest Center / Desert South + Roads!)
  const segs = 196;
  const tGeo = new THREE.PlaneGeometry(ISLAND_SIZE, ISLAND_SIZE, segs, segs);
  tGeo.rotateX(-Math.PI / 2);
  const pos = tGeo.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const cSand   = new THREE.Color(0xdec894);
  const cDesert = new THREE.Color(0xd4b072);
  const cGrass  = new THREE.Color(0x4f7b35);
  const cLush   = new THREE.Color(0x3c622a);
  const cSnow   = new THREE.Color(0xe6eef6);
  const cRock   = new THREE.Color(0x7c807c);
  const cRoad   = new THREE.Color(0x8a7254);
  const tmpC    = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i), vz = pos.getZ(i);
    const vy = getTerrainHeight(vx, vz);
    pos.setY(i, vy);
    const d = Math.hypot(vx, vz);
    const biome = getBiomeAt(vx, vz);
    const onRingRoad = Math.abs(d - 340) < 6.5 && vy > 1.5;
    const onCrossRoad = (Math.abs(vx) < 5.5 || Math.abs(vz) < 5.5) && d < 345 && vy > 1.5;
    const microVar = (Math.sin(vx * 0.08) * Math.cos(vz * 0.09)) * 0.05;

    if (vy < 1.8) tmpC.copy(cSand);
    else if (onRingRoad || onCrossRoad) tmpC.copy(cRoad);
    else if (vy > 19.5) tmpC.copy(biome === 'snow' ? cSnow : cRock);
    else if (biome === 'snow') tmpC.copy(cSnow).lerp(cRock, Math.max(0, Math.min(0.4, (vy - 12) / 14)));
    else if (biome === 'desert') tmpC.copy(cDesert).lerp(cSand, 0.25);
    else if (vy > 11.0) tmpC.copy(cLush);
    else tmpC.copy(cGrass).lerp(cSand, Math.max(0, 1 - (vy - 1.8) / 2.6));

    tmpC.offsetHSL(0, 0, microVar);
    cols[i * 3] = tmpC.r; cols[i * 3 + 1] = tmpC.g; cols[i * 3 + 2] = tmpC.b;
  }
  tGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  tGeo.computeVertexNormals();

  const tTex = getTex('terrain').clone(); tTex.needsUpdate = true; tTex.repeat.set(210, 210); tTex.anisotropy = texLib.maxAniso;
  const tNorm = getNorm('terrain').clone(); tNorm.needsUpdate = true; tNorm.repeat.set(210, 210); tNorm.anisotropy = texLib.maxAniso;
  const terrain = new THREE.Mesh(
    tGeo,
    new THREE.MeshStandardMaterial({
      vertexColors: true, map: tTex, normalMap: tNorm,
      normalScale: new THREE.Vector2(1.15, 1.15), roughness: 0.90, metalness: 0.02
    })
  );
  terrain.receiveShadow = true;
  worldGroup.add(terrain);

  // 2. Vast Animated Shimmering Ocean!
  const waterNorm = getTex('water_norm').clone(); waterNorm.needsUpdate = true; waterNorm.repeat.set(160, 160);
  const oceanMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2600, 2600, 32, 32),
    new THREE.MeshStandardMaterial({
      color: 0x0b5d7a, normalMap: waterNorm, normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.12, metalness: 0.65, envMapIntensity: 1.4, transparent: true, opacity: 0.92
    })
  );
  oceanMesh.rotation.x = -Math.PI / 2;
  oceanMesh.position.y = WATER_Y;
  worldGroup.add(oceanMesh);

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
  const addRecycler = (x, y, z) => {
    addBox(x, y, z, 1.8, 1.35, 1.2, grnMat, true);
    addBox(x, y + 1.35, z, 1.4, 0.35, 0.9, drkMat, false);
    addBox(x + 0.6, y + 0.9, z + 0.62, 0.25, 0.25, 0.06, ledGrn, false);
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

  // Detailed 3D Loot Crates
  const woodCrateMat = new THREE.MeshStandardMaterial({ map: getTex('crate_wood'), normalMap: getNorm('crate_wood'), roughness: 0.78 });
  const milCrateMat  = new THREE.MeshStandardMaterial({ map: getTex('crate_mil'),  normalMap: getNorm('crate_mil'),  roughness: 0.44, metalness: 0.44 });

  const spawnLootCrate = (x, y, z, military = false) => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.72, 0.84), military ? milCrateMat : woodCrateMat);
    body.position.y = 0.36; body.castShadow = true; body.receiveShadow = true;
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.13, 0.90), military ? drkMat : rustMat);
    lid.position.y = 0.76; lid.castShadow = true;
    const latchL = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.18, 0.08), metMat);
    latchL.position.set(-0.32, 0.66, 0.44);
    const latchR = latchL.clone(); latchR.position.x = 0.32;
    const glow = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, 0.06), new THREE.MeshBasicMaterial({ color: military ? 0x4ade80 : 0xfacc15 }));
    glow.position.set(0, 0.66, 0.44);
    g.add(body, lid, latchL, latchR, glow);
    g.position.set(x, y, z);
    nodesGroup.add(g);
    resourceNodes.push({
      id: 'crate_' + resourceNodes.length,
      kind: military ? 'mil_crate' : 'crate',
      title: military ? '🎖️ Военный ящик РТ' : '📦 Деревянный ящик РТ',
      x, y, z, r: 1.0, hp: 1, maxHp: 1, alive: true, respawnT: 0, mesh: g,
      slots: rollCrateLoot(military)
    });
  };

  const spawnBarrel = (x, z, red = false, forcedY = null) => {
    const y = forcedY !== null ? forcedY : getTerrainHeight(x, z);
    if (y < 0.8) return;
    const g = new THREE.Group();
    const bMat = new THREE.MeshStandardMaterial({
      map: getTex('metal'), normalMap: getNorm('metal'),
      color: red ? 0xc82323 : 0x2258c4, roughness: 0.42, metalness: 0.58
    });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.28, 14), bMat);
    body.position.y = 0.64; body.castShadow = true; body.receiveShadow = true;
    const rib1 = new THREE.Mesh(new THREE.TorusGeometry(0.455, 0.03, 6, 16), drkMat);
    rib1.rotation.x = Math.PI / 2; rib1.position.y = 0.42;
    const rib2 = rib1.clone(); rib2.position.y = 0.88;
    g.add(body, rib1, rib2);
    g.position.set(x, y, z);
    nodesGroup.add(g);
    resourceNodes.push({
      id: 'bar_' + resourceNodes.length, kind: 'barrel',
      x, y, z, r: 0.65, hp: 40, maxHp: 40, alive: true, respawnT: 0, mesh: g
    });
  };

  // ==================== MONUMENT 1: 🌐 СФЕРА (THE DOME — 0, -45) + GLASS CONTROL BUNKER ====================
  {
    const mx = 0, mz = -45, by = getTerrainHeight(mx, mz);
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

    const sp = makeSignSprite('🌐 СФЕРА (РТ • ТОП ЛУТ)', 'rgba(20,14,10,0.88)', '#fb923c');
    sp.position.set(mx, by + 20.5, mz); worldGroup.add(sp);
    spawnLootCrate(bx - 3.2, by + 0.25, bz + 0.4, true);
    spawnLootCrate(mx - 4, by + 0.1, mz + 12, true);
    spawnLootCrate(mx + 4, by + 0.1, mz + 12, true);
    spawnLootCrate(mx,     by + 0.1, mz - 12, false);
    spawnBarrel(mx - 18, mz + 20, true); spawnBarrel(mx + 18, mz + 18, false);
    spawnBarrel(mx - 18, mz - 18, false); spawnBarrel(mx + 18, mz - 18, true);
  }

  // ==================== MONUMENT 2: ⛽ ЗАПРАВКА OXUM (-265, -215) — GLASS STOREFRONT + GARAGE + INTERIOR ====================
  {
    const mx = -265, mz = -215, by = getTerrainHeight(mx, mz);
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

    const sp = makeSignSprite('⛽ ЗАПРАВКА OXUM (РТ • СТЕКЛА + ИНТЕРЬЕР)', 'rgba(20,14,10,0.88)', '#fca5a5');
    sp.position.set(mx, by + 8.0, mz); worldGroup.add(sp);
    spawnLootCrate(sx + 4.6, by + 0.3, sz - 1.8, true);
    spawnLootCrate(sx - 2.4, by + 0.3, sz - 5.2, false);
    spawnLootCrate(sx + 4.6, by + 0.3, sz + 4.2, false);
    spawnLootCrate(mx - 13, by + 0.1, mz - 9, true);
    spawnBarrel(mx - 16, mz + 10, true); spawnBarrel(mx - 14, mz + 11, false); spawnBarrel(mx + 17, mz + 10, false);
  }

  // ==================== MONUMENT 3: 🛒 СУПЕРМАРКЕТ (275, -200) — GLASS WINDOWS, AISLES, OFFICE & BACKROOM ====================
  {
    const mx = 275, mz = -200, by = getTerrainHeight(mx, mz);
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

    const sp = makeSignSprite('🛒 СУПЕРМАРКЕТ (РТ • ВИТРИНЫ + ОФИС)', 'rgba(20,14,10,0.88)', '#fde047');
    sp.position.set(mx, by + 8.8, mz); worldGroup.add(sp);
    spawnLootCrate(mx + 8.0, by + 0.3, mz - 4.0, true);  // inside glass manager office!
    spawnLootCrate(mx - 4.8, by + 0.3, mz - 6.8, true);  // backroom
    spawnLootCrate(mx, by + 0.3, mz - 0.5, false);       // middle aisle
    spawnLootCrate(mx + 8.2, by + 0.3, mz + 5.5, false);
    spawnBarrel(mx - 15, mz + 12, false); spawnBarrel(mx + 15, mz + 12, true);
  }

  // ==================== MONUMENT 4: 📡 СПУТНИКИ (-285, 235) — 2 DISHES + 2 GLASS RESEARCH TRAILERS ====================
  {
    const mx = -285, mz = 235, by = getTerrainHeight(mx, mz);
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

    const sp = makeSignSprite('📡 СПУТНИКИ (РТ • БУНКЕРЫ + СЕРВЕРЫ)', 'rgba(20,14,10,0.88)', '#7dd3fc');
    sp.position.set(mx, by + 15.5, mz); worldGroup.add(sp);
    spawnLootCrate(mx + 14, by + 0.1, mz - 10, true);
    spawnLootCrate(mx - 14, by + 0.1, mz + 1, false);
    spawnBarrel(mx - 4, mz + 16, true); spawnBarrel(mx + 4, mz + 16, false);
  }

  // ==================== MONUMENT 5: ✈️ АЭРОДРОМ (280, 245) — HANGAR + GLASS CONTROL TOWER ====================
  {
    const mx = 280, mz = 245, by = getTerrainHeight(mx, mz);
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

    const sp = makeSignSprite('✈️ АЭРОДРОМ (РТ • АНГАР + ВЫШКА)', 'rgba(20,14,10,0.88)', '#4ade80');
    sp.position.set(mx, by + 18.5, mz); worldGroup.add(sp);
    spawnLootCrate(hx - 8, by + 0.1, hz + 5.0, true);
    spawnLootCrate(hx + 7, by + 0.1, hz - 5.5, true);
    spawnLootCrate(tx + 1.5, by + 0.3, tz + 1.5, true); // inside glass tower lobby!
    spawnLootCrate(mx + 6,  by + 0.1, mz - 14, false);
    spawnBarrel(mx - 22, mz + 14, true); spawnBarrel(mx - 20, mz + 15, false); spawnBarrel(mx + 22, mz + 12, true);
  }

  // ==================== MONUMENT 6: ⚓ МАЯК (-455, -15) — TOWER + GLASS KEEPER'S COTTAGE + PIER ====================
  let lighthouseBeam = null;
  {
    const mx = -455, mz = -15, by = getTerrainHeight(mx, mz);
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
    addStoreShelf(cx - 2.6, by + 0.3, cz - 2.4, 2.6, false);
    addCeilingLamp(cx, by + 3.5, cz, 0xfde68a);

    const sp = makeSignSprite('⚓ МАЯК (РТ • ДОМ СМОТРИТЕЛЯ)', 'rgba(20,14,10,0.88)', '#fef08a');
    sp.position.set(mx, by + 31.0, mz); worldGroup.add(sp);
    spawnLootCrate(cx - 2.0, by + 0.3, cz + 0.8, true);
    spawnLootCrate(cx + 2.6, by + 0.3, cz + 1.4, false);
    spawnLootCrate(mx + 4.8, by + 0.1, mz - 4.5, false);
    spawnBarrel(mx + 6, mz + 9, false);
  }

  // ==================== 4. HUGE WORLD BIOME FLORA, ORES, HEMP, BARRELS & GRASS ====================
  const rand = mulberry32(20260705);
  const nearMonument = (x, z, pad = 10) => MONUMENTS.some((m) => Math.hypot(x - m.x, z - m.z) < m.r + pad);

  const barkMat = new THREE.MeshStandardMaterial({ map: getTex('bark'), normalMap: getNorm('bark'), normalScale: new THREE.Vector2(1.3, 1.3), roughness: 0.92 });
  const pineMat1 = new THREE.MeshStandardMaterial({ map: getTex('pine_needles'), normalMap: getNorm('pine_needles'), color: 0x8bc98a, roughness: 0.85 });
  const pineMat2 = new THREE.MeshStandardMaterial({ map: getTex('pine_needles'), normalMap: getNorm('pine_needles'), color: 0xa2dc9a, roughness: 0.85 });
  const snowPineMat = new THREE.MeshStandardMaterial({ map: getTex('pine_needles'), color: 0xdcebf5, roughness: 0.82 });
  const cactusMat = new THREE.MeshStandardMaterial({ color: 0x3f7a38, roughness: 0.86 });
  const stoneMat = new THREE.MeshStandardMaterial({ map: getTex('stone'), normalMap: getNorm('stone'), color: 0xb2bac2, roughness: 0.84 });
  const metalOreMat = new THREE.MeshStandardMaterial({ map: getTex('stone'), normalMap: getNorm('stone'), color: 0x9c7258, roughness: 0.52, metalness: 0.48 });
  const sulfurOreMat = new THREE.MeshStandardMaterial({ map: getTex('stone'), normalMap: getNorm('stone'), color: 0xe6cb46, roughness: 0.65, metalness: 0.15 });
  const sulfurCrysMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0x422006, roughness: 0.3, metalness: 0.2 });
  const metalVeinMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.85 });
  const hempMat = new THREE.MeshStandardMaterial({ map: getTex('pine_needles'), color: 0x70cf52, roughness: 0.82 });

  // 460 Harvestable Biome-Adapted Trees (Snow Pines / Forest Pines / Desert Palms & Cacti!)
  for (let i = 0; i < 460; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = 36 + rand() * 445;
    const tx = Math.cos(ang) * dist, tz = Math.sin(ang) * dist;
    const ty = getTerrainHeight(tx, tz);
    if (ty < 2.2 || nearMonument(tx, tz, 6) || Math.abs(dist - 340) < 8.5) continue;
    const biome = getBiomeAt(tx, tz);
    const sc = 0.85 + rand() * 0.62;
    const g = new THREE.Group();
    if (biome === 'desert' && rand() < 0.45) {
      // Giant Saguaro Cactus (harvestable for wood/fiber!)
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

  // 230 Ore Boulders (Stone / Metal / Sulfur)
  for (let i = 0; i < 230; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = 34 + rand() * 448;
    const rx = Math.cos(ang) * dist, rz = Math.sin(ang) * dist;
    const ry = getTerrainHeight(rx, rz);
    if (ry < 1.5 || nearMonument(rx, rz, 5)) continue;
    const sub = i % 3 === 0 ? 'stone_ore' : (i % 3 === 1 ? 'metal_ore' : 'sulfur_ore');
    const mat = sub === 'stone_ore' ? stoneMat : (sub === 'metal_ore' ? metalOreMat : sulfurOreMat);
    const sc = 0.85 + rand() * 0.55;
    const g = new THREE.Group();
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.22 * sc, 1), mat);
    rock.scale.set(1.22, 0.78, 1.05); rock.position.y = 0.55 * sc;
    rock.castShadow = true; rock.receiveShadow = true;
    g.add(rock);
    if (sub !== 'stone_ore') {
      const vMat = sub === 'sulfur_ore' ? sulfurCrysMat : metalVeinMat;
      for (let v = 0; v < 4; v++) {
        const va = (v / 4) * Math.PI * 2 + rand() * 0.6;
        const vein = new THREE.Mesh(new THREE.OctahedronGeometry(0.28 * sc, 0), vMat);
        vein.position.set(Math.cos(va) * 0.72 * sc, 0.78 * sc + rand() * 0.22, Math.sin(va) * 0.65 * sc);
        g.add(vein);
      }
    }
    g.position.set(rx, ry, rz);
    g.rotation.y = rand() * Math.PI * 2;
    nodesGroup.add(g);
    resourceNodes.push({
      id: 'ore_' + i, kind: sub, x: rx, y: ry, z: rz, r: 1.25 * sc,
      hp: 100, maxHp: 100, alive: true, respawnT: 0, mesh: g
    });
  }

  // 150 Collectible Hemp Bushes
  for (let i = 0; i < 150; i++) {
    const ang = rand() * Math.PI * 2, dist = 34 + rand() * 440;
    const hx = Math.cos(ang) * dist, hz = Math.sin(ang) * dist;
    const hy = getTerrainHeight(hx, hz);
    if (hy < 1.8 || nearMonument(hx, hz, 3)) continue;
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

  // 76 Road Scrap Barrels along the 340m Ring Road!
  for (let i = 0; i < 76; i++) {
    const ang = (i / 76) * Math.PI * 2 + 0.08;
    const dist = 334 + (i % 2 === 0 ? 12 : -12);
    const bx = Math.cos(ang) * dist, bz = Math.sin(ang) * dist;
    if (!nearMonument(bx, bz, 4)) spawnBarrel(bx, bz, i % 4 === 0);
  }

  // 5. 3,600 Instanced 3D Grass Tufts + 480 Scenic Rocks across the Giant Island!
  const grassGeo = new THREE.ConeGeometry(0.20, 0.56, 4);
  grassGeo.translate(0, 0.26, 0);
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x528838, roughness: 0.88, flatShading: true });
  const grassInst = new THREE.InstancedMesh(grassGeo, grassMat, 3600);
  const dummy = new THREE.Object3D();
  const gCol = new THREE.Color();
  let gi = 0;
  for (let tries = 0; tries < 6000 && gi < 3600; tries++) {
    const ang = rand() * Math.PI * 2, dist = 28 + rand() * 455;
    const gx = Math.cos(ang) * dist, gz = Math.sin(ang) * dist;
    const gy = getTerrainHeight(gx, gz);
    const biome = getBiomeAt(gx, gz);
    if (gy < 2.2 || gy > 18.0 || biome === 'snow' || nearMonument(gx, gz, 3) || Math.abs(dist - 340) < 7.5) continue;
    dummy.position.set(gx, gy - 0.04, gz);
    dummy.rotation.set((rand() - 0.5) * 0.25, rand() * Math.PI * 2, (rand() - 0.5) * 0.25);
    const s = 0.8 + rand() * 1.25;
    dummy.scale.set(s, s * (0.7 + rand() * 0.65), s);
    dummy.updateMatrix();
    grassInst.setMatrixAt(gi, dummy.matrix);
    if (biome === 'desert') gCol.setHSL(0.14 + rand() * 0.04, 0.42, 0.42 + rand() * 0.12);
    else gCol.setHSL(0.26 + (rand() - 0.5) * 0.05, 0.45, 0.30 + rand() * 0.14);
    grassInst.setColorAt(gi, gCol);
    gi++;
  }
  grassInst.count = gi; grassInst.receiveShadow = true;
  worldGroup.add(grassInst);

  const rockInstGeo = new THREE.DodecahedronGeometry(0.55, 0);
  const rockInst = new THREE.InstancedMesh(rockInstGeo, stoneMat, 480);
  let ri = 0;
  for (let tries = 0; tries < 1000 && ri < 480; tries++) {
    const ang = rand() * Math.PI * 2, dist = 25 + rand() * 475;
    const rx = Math.cos(ang) * dist, rz = Math.sin(ang) * dist;
    const ry = getTerrainHeight(rx, rz);
    if (ry < 0.3 || nearMonument(rx, rz, 3)) continue;
    dummy.position.set(rx, ry + 0.08, rz);
    dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    const s = 0.6 + rand() * 1.9;
    dummy.scale.set(s * 1.35, s * 0.62, s);
    dummy.updateMatrix();
    rockInst.setMatrixAt(ri, dummy.matrix);
    ri++;
  }
  rockInst.count = ri; rockInst.receiveShadow = true;
  worldGroup.add(rockInst);

  return { oceanMesh, waterNorm, lighthouseBeam };
}

// ==================== VISIBLE 3D ARMOR ATTACHMENTS (ALIGNED TO 1.80m RUST SURVIVOR RIG!) ====================
export function buildArmorAttachments(armorSlots, texLib) {
  const g = new THREE.Group();
  const s = armorSlots || {};
  const metTex = texLib ? texLib.getTex('metal') : null;
  const wdTex  = texLib ? texLib.getTex('wood') : null;

  const matWood   = new THREE.MeshStandardMaterial({ map: wdTex, color: 0xa6703c, roughness: 0.85 });
  const matBurlap = new THREE.MeshStandardMaterial({ color: 0xcab48a, roughness: 0.94 });
  const matSteel  = new THREE.MeshStandardMaterial({ map: metTex, color: 0x7b8a99, roughness: 0.35, metalness: 0.78 });
  const matDark   = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.5 });
  const matYellow = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.42, metalness: 0.15 });
  const matHaz    = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.38, metalness: 0.12 });
  const matBoot   = new THREE.MeshStandardMaterial({ color: 0x6b3a18, roughness: 0.78 });

  if (s.suit && s.suit.id === 'hazmat') {
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.20, 14, 12), matHaz); hood.position.set(0, 1.66, 0.01);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.13, 0.14), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.85 })); visor.position.set(0, 1.67, 0.14);
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.38, 10), matDark); tank.position.set(0, 1.22, -0.22);
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.60, 0.30), matHaz); torso.position.set(0, 1.22, 0);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.08, 0.31), matDark); strip.position.set(0, 0.96, 0);
    g.add(hood, visor, tank, torso, strip);
    return g;
  }

  const headId = s.head?.id;
  if (headId === 'burlap_headwrap') {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.185, 12, 10), matBurlap); m.position.set(0, 1.66, 0); g.add(m);
  } else if (headId === 'wood_helmet') {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.20, 0.26, 10), matWood); m.position.set(0, 1.67, 0);
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.055, 0.06), matDark); slit.position.set(0, 1.66, 0.17);
    g.add(m, slit);
  } else if (headId === 'coffee_helmet') {
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.185, 0.29, 14), matSteel); can.position.set(0, 1.67, 0);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.02, 6, 16), matSteel); rim.rotation.x = Math.PI / 2; rim.position.set(0, 1.81, 0);
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.06), matDark); slit.position.set(0, 1.67, 0.17);
    g.add(can, rim, slit);
  } else if (headId === 'metal_facemask') {
    const mask = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.29, 0.24), matSteel); mask.position.set(0, 1.67, 0.04);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.065, 0.26), matDark); brow.position.set(0, 1.76, 0.04);
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.038, 0.04), new THREE.MeshBasicMaterial({ color: 0x090d14 })); eyeL.position.set(-0.065, 1.68, 0.16);
    const eyeR = eyeL.clone(); eyeR.position.x = 0.065;
    g.add(mask, brow, eyeL, eyeR);
  }

  const chestId = s.chest?.id;
  if (chestId === 'burlap_shirt') {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.54, 0.28), matBurlap); m.position.set(0, 1.22, 0); g.add(m);
  } else if (chestId === 'wood_chest') {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.54, 0.30), matWood); m.position.set(0, 1.22, 0); g.add(m);
  } else if (chestId === 'roadsign_jacket') {
    const vest = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.54, 0.30), matDark); vest.position.set(0, 1.22, 0);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.04), matYellow); sign.position.set(0, 1.25, 0.155); sign.rotation.z = Math.PI / 4;
    const backSign = sign.clone(); backSign.position.z = -0.155;
    g.add(vest, sign, backSign);
  } else if (chestId === 'metal_chest') {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.56, 0.32), matSteel); plate.position.set(0, 1.22, 0);
    const pL = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.19, 0.25), matSteel); pL.position.set(-0.31, 1.40, 0);
    const pR = pL.clone(); pR.position.x = 0.31;
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.30, 0.35), matDark); core.position.set(0, 1.24, 0);
    g.add(plate, pL, pR, core);
  }

  const legsId = s.legs?.id;
  if (legsId === 'roadsign_kilt') {
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.085, 0.28), matBoot); belt.position.set(0, 0.90, 0);
    const k1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.32, 0.04), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45, metalness: 0.4 })); k1.position.set(-0.14, 0.73, 0.145);
    const k2 = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.34, 0.04), matYellow); k2.position.set(0, 0.72, 0.155);
    const k3 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.32, 0.04), matSteel); k3.position.set(0.14, 0.73, 0.145);
    g.add(belt, k1, k2, k3);
  } else if (legsId === 'burlap_pants') {
    [-0.11, 0.11].forEach((ox) => {
      const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.09, 0.62, 8), matBurlap); lg.position.set(ox, 0.54, 0); g.add(lg);
    });
  }

  if (s.feet?.id === 'boots') {
    [-0.11, 0.11].forEach((ox) => {
      const bt = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.23, 0.25), matBoot); bt.position.set(ox, 0.12, 0.03); g.add(bt);
    });
  }
  if (s.hands?.id === 'tact_gloves') {
    [-0.30, 0.30].forEach((ox) => {
      const gl = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.13, 0.11), matDark); gl.position.set(ox, 0.92, 0.05); g.add(gl);
    });
  }
  return g;
}

// ==================== FIRST-PERSON ARMS + CUSTOM RUST TOOLS ====================
export function buildFirstPersonItemMesh(id, armorSlots, texLib) {
  const g = new THREE.Group();
  const s = armorSlots || {};
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xdca882, roughness: 0.72 });
  let sleeveCol = 0xdca882; // Bare Rust survivor arms when no chest armor is worn!
  let hasSleeve = false;
  if (s.suit?.id === 'hazmat') { sleeveCol = 0xeab308; hasSleeve = true; }
  else if (s.chest?.id === 'metal_chest') { sleeveCol = 0x64748b; hasSleeve = true; }
  else if (s.chest?.id === 'roadsign_jacket') { sleeveCol = 0x334155; hasSleeve = true; }
  else if (s.chest?.id === 'wood_chest') { sleeveCol = 0x8b5a2b; hasSleeve = true; }
  else if (s.chest?.id === 'burlap_shirt') { sleeveCol = 0xc9b38c; hasSleeve = true; }
  const sleeveMat = hasSleeve
    ? new THREE.MeshStandardMaterial({ color: sleeveCol, roughness: 0.75, metalness: s.chest?.id === 'metal_chest' ? 0.55 : 0.08 })
    : skinMat;
  const handMat = (s.hands?.id === 'tact_gloves' || s.suit?.id === 'hazmat')
    ? new THREE.MeshStandardMaterial({ color: s.suit?.id === 'hazmat' ? 0x1e293b : 0x26313f, roughness: 0.65 })
    : skinMat;

  const rArm = new THREE.Group();
  const rSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.064, 0.42, 10), sleeveMat);
  rSleeve.rotation.set(1.15, 0, -0.22); rSleeve.position.set(0.36, -0.34, -0.26);
  const rHand = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.088, 0.12), handMat);
  rHand.position.set(0.28, -0.22, -0.45);
  rArm.add(rSleeve, rHand); g.add(rArm);

  if (id === 'bow' || id === 'plan' || id === 'c4raid' || id === 'bandage') {
    const lSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.062, 0.42, 10), sleeveMat);
    lSleeve.rotation.set(1.12, 0, 0.25); lSleeve.position.set(-0.30, -0.34, -0.28);
    const lHand = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.088, 0.12), handMat);
    lHand.position.set(-0.18, -0.22, -0.46);
    g.add(lSleeve, lHand);
  }

  const wd = new THREE.MeshStandardMaterial({ map: texLib.getTex('wood'), roughness: 0.84 });
  const st = new THREE.MeshStandardMaterial({ map: texLib.getTex('stone'), roughness: 0.78 });
  const mt = new THREE.MeshStandardMaterial({ map: texLib.getTex('metal'), roughness: 0.35, metalness: 0.78 });

  if (id === 'rock') {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.115, 1), st);
    m.scale.set(1.15, 0.88, 1.0); m.position.set(0.26, -0.18, -0.49); g.add(m);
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
  } else if (id === 'c4raid') {
    const c4 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.16), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 }));
    c4.position.set(0.08, -0.18, -0.48);
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.035, 0.06), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    led.position.set(0.08, -0.11, -0.48);
    g.add(c4, led);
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
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.22;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.cursor = 'grab';

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, W / H, 0.1, 20);
  camera.position.set(0, 1.04, 3.45);
  camera.lookAt(0, 0.94, 0);

  const key = new THREE.DirectionalLight(0xfff5e0, 2.3); key.position.set(2.5, 3.8, 3.0);
  const rim = new THREE.DirectionalLight(0x60a5fa, 1.3); rim.position.set(-2.5, 2.5, -2.5);
  const fill = new THREE.HemisphereLight(0xdbeafe, 0x262932, 0.95);
  scene.add(key, rim, fill);

  const ped = new THREE.Mesh(
    new THREE.CylinderGeometry(0.72, 0.80, 0.08, 24),
    new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.45, metalness: 0.65 })
  );
  ped.position.y = -0.04;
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
      }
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
    }

    const armorGroup = buildArmorAttachments(armorSlots, texLib);
    charRoot.add(armorGroup);
  }

  function render(dt) {
    if (!dragging) rotY += dt * 0.40;
    charRoot.rotation.y = rotY;
    if (mixer) mixer.update(dt);
    renderer.render(scene, camera);
  }

  return { domElement: renderer.domElement, rebuild, render };
}
