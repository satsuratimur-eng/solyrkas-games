// Rust Island 3D — High-Detail 512px PBR Textures (Max Anisotropy), PMREM Sky Env, 3D World, Visible 3D Armor & Tab 3D Character Preview
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { MONUMENTS } from './items.js?v=3';

export const ISLAND_SIZE = 400;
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

export function getTerrainHeight(x, z) {
  const dist = Math.hypot(x, z);
  const angle = Math.atan2(z, x);
  const coastR = 166 + Math.sin(angle * 3 + 0.6) * 11 + Math.cos(angle * 5 - 0.4) * 7;
  if (dist > coastR + 18) return -4.5;

  const coastFactor = Math.max(0, Math.min(1, (coastR - dist) / 28));
  const smoothCoast = coastFactor * coastFactor * (3 - 2 * coastFactor);

  let h = -3.8 + smoothCoast * 6.2;
  const n1 = Math.sin(x * 0.026 + 0.5) * Math.cos(z * 0.024 - 0.3) * 5.2;
  const n2 = Math.sin(x * 0.062 - z * 0.055) * 1.9;
  const n3 = Math.sin(x * 0.14 + z * 0.11) * 0.35;
  const centerRise = Math.max(0, 1 - dist / 135) * 5.5;
  h += (n1 + n2 + n3 + centerRise) * smoothCoast;

  for (const mon of MONUMENTS) {
    const dm = Math.hypot(x - mon.x, z - mon.z);
    if (dm < mon.r + 14) {
      const targetH = mon.id === 'lighthouse' ? 3.8 : (mon.id === 'dome' ? 7.2 : 4.2);
      const blend = Math.max(0, Math.min(1, (mon.r + 14 - dm) / 14));
      const s = blend * blend * (3 - 2 * blend);
      h = h * (1 - s) + targetH * s;
    }
  }
  return h;
}

// ==================== HIGH-RES 512x512 CRISP PBR TEXTURES + MAX ANISOTROPY ====================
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
        // 3x3 Sobel kernel for crisp normal ridges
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
    const rand = mulberry32(kind.split('').reduce((a, ch) => a * 31 + ch.charCodeAt(0), 17));

    const fineNoise = (count, size, alpha) => {
      for (let i = 0; i < count; i++) {
        const bright = rand() > 0.5;
        g.fillStyle = bright ? `rgba(255,255,255,${rand() * alpha})` : `rgba(0,0,0,${rand() * alpha})`;
        g.fillRect(rand() * S, rand() * S, size, size);
      }
    };

    if (kind === 'terrain') {
      // Razor-sharp micro-detail ground texture (grass blades + fine gravel + soil grit — NO blurry blobs!)
      g.fillStyle = '#cfcfca'; g.fillRect(0, 0, S, S);
      // Subtle soil variation
      for (let i = 0; i < 650; i++) {
        const v = 188 + (rand() * 44 | 0);
        g.fillStyle = `rgba(${v},${v},${v - 4},0.32)`;
        g.fillRect(rand() * S, rand() * S, 6 + rand() * 14, 6 + rand() * 14);
      }
      // Crisp grass blade strokes & gravel flecks
      for (let i = 0; i < 2800; i++) {
        const x = rand() * S, y = rand() * S;
        const dark = rand() > 0.45;
        g.strokeStyle = dark ? 'rgba(62,74,52,0.38)' : 'rgba(244,248,236,0.32)';
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + (rand() - 0.5) * 6, y - 4 - rand() * 7);
        g.stroke();
      }
      // Sharp tiny pebbles
      for (let i = 0; i < 650; i++) {
        const v = 135 + (rand() * 85 | 0);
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
      // Cross bindings
      for (let x = 64; x < S; x += 128) {
        g.fillStyle = '#4e3616'; g.fillRect(x, 0, 14, S);
        g.fillStyle = '#bfa065'; g.fillRect(x + 3, 0, 4, S);
      }
      fineNoise(1400, 2, 0.15);
    } else if (kind === 'wood') {
      // Crisp Rust wooden planks with bevels, grain fibers, knots & nail heads!
      g.fillStyle = '#734824'; g.fillRect(0, 0, S, S);
      const plankH = 64;
      for (let row = 0; row < S / plankH; row++) {
        const y = row * plankH;
        const tone = (rand() * 28 - 14) | 0;
        g.fillStyle = `rgb(${132 + tone},${86 + (tone * 0.65 | 0)},${48 + (tone * 0.45 | 0)})`;
        g.fillRect(0, y + 3, S, plankH - 5);
        // Top highlight & bottom shadow bevel
        g.fillStyle = 'rgba(255,220,175,0.18)'; g.fillRect(0, y + 3, S, 3);
        g.fillStyle = 'rgba(22,11,4,0.72)'; g.fillRect(0, y, S, 3);
        // Wood grain streaks
        for (let l = 0; l < 24; l++) {
          g.strokeStyle = l % 2 ? 'rgba(42,22,8,0.28)' : 'rgba(195,142,88,0.16)';
          g.lineWidth = 1.4;
          const ly = y + 5 + rand() * (plankH - 10);
          g.beginPath(); g.moveTo(0, ly); g.bezierCurveTo(S * 0.33, ly + (rand() - 0.5) * 8, S * 0.66, ly + (rand() - 0.5) * 8, S, ly); g.stroke();
        }
        // Plank joint & nail heads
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
      // Crisp chiseled ashlar masonry blocks with deep mortar seams & bevel highlights
      g.fillStyle = '#474c54'; g.fillRect(0, 0, S, S);
      const rowH = 64;
      for (let r = 0; r < S / rowH; r++) {
        const y = r * rowH;
        const off = (r % 2) * 64;
        for (let x = -128; x < S + 128; x += 128) {
          const bw = 122, bh = rowH - 6;
          const bx = x + off + 3, by = y + 3;
          const v = 122 + (rand() * 34 | 0);
          g.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
          g.fillRect(bx, by, bw, bh);
          // Bevel highlight top/left, shadow bottom/right
          g.fillStyle = 'rgba(255,255,255,0.20)'; g.fillRect(bx, by, bw, 4); g.fillRect(bx, by, 4, bh);
          g.fillStyle = 'rgba(18,22,28,0.42)'; g.fillRect(bx, by + bh - 4, bw, 4); g.fillRect(bx + bw - 4, by, 4, bh);
          // Stone chisel texture
          for (let k = 0; k < 22; k++) {
            const sv = v + (rand() > 0.5 ? 20 : -24);
            g.fillStyle = `rgba(${sv},${sv},${sv},0.45)`;
            g.fillRect(bx + 5 + rand() * (bw - 14), by + 5 + rand() * (bh - 14), 6 + rand() * 14, 3 + rand() * 8);
          }
        }
      }
      fineNoise(2200, 2, 0.16);
    } else if (kind === 'metal') {
      // Sharp corrugated galvanized sheet metal with rivets, seams & weathering
      g.fillStyle = '#52606e'; g.fillRect(0, 0, S, S);
      for (let x = 0; x < S; x += 32) {
        const grad = g.createLinearGradient(x, 0, x + 32, 0);
        grad.addColorStop(0, '#3a4652');
        grad.addColorStop(0.35, '#7c8b99');
        grad.addColorStop(0.55, '#96a6b5');
        grad.addColorStop(1, '#36414d');
        g.fillStyle = grad;
        g.fillRect(x, 0, 32, S);
      }
      // Horizontal plate seam + rivets
      [128, 384].forEach((sy) => {
        g.fillStyle = 'rgba(12,18,26,0.72)'; g.fillRect(0, sy, S, 4);
        g.fillStyle = 'rgba(220,235,250,0.28)'; g.fillRect(0, sy + 4, S, 2);
        for (let rx = 16; rx < S; rx += 32) {
          g.fillStyle = '#1e293b'; g.beginPath(); g.arc(rx, sy - 9, 3.5, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#cbd5e1'; g.beginPath(); g.arc(rx - 1, sy - 10, 1.4, 0, Math.PI * 2); g.fill();
        }
      });
      // Realistic rust streaks
      for (let i = 0; i < 26; i++) {
        const rx = rand() * S, ry = rand() * S;
        g.fillStyle = 'rgba(154,64,26,0.34)';
        g.fillRect(rx, ry, 8 + rand() * 18, 18 + rand() * 48);
      }
      fineNoise(1800, 2, 0.14);
    } else if (kind === 'concrete') {
      g.fillStyle = '#8e9399'; g.fillRect(0, 0, S, S);
      // Architectural poured concrete panels + tie rod holes
      g.strokeStyle = 'rgba(28,32,38,0.55)'; g.lineWidth = 4;
      g.strokeRect(2, 2, S - 4, S / 2 - 4); g.strokeRect(2, S / 2 + 2, S - 4, S / 2 - 4);
      g.strokeStyle = 'rgba(240,245,250,0.22)'; g.lineWidth = 2;
      g.strokeRect(6, 6, S - 12, S / 2 - 12); g.strokeRect(6, S / 2 + 6, S - 12, S / 2 - 12);
      [[64, 64], [448, 64], [64, 192], [448, 192], [64, 320], [448, 320], [64, 448], [448, 448]].forEach(([hx, hy]) => {
        g.fillStyle = '#333942'; g.beginPath(); g.arc(hx, hy, 5, 0, Math.PI * 2); g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.2)'; g.lineWidth = 1.5; g.stroke();
      });
      // Subtle hairline cracks
      g.strokeStyle = 'rgba(30,34,40,0.45)'; g.lineWidth = 1.6;
      for (let c0 = 0; c0 < 5; c0++) {
        let cx = rand() * S, cy = rand() * S;
        g.beginPath(); g.moveTo(cx, cy);
        for (let s = 0; s < 6; s++) { cx += (rand() - 0.5) * 44; cy += (rand() - 0.5) * 44; g.lineTo(cx, cy); }
        g.stroke();
      }
      fineNoise(2400, 2, 0.16);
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
        const w = 8 + rand() * 8;
        const v = 56 + (rand() * 38 | 0);
        g.fillStyle = `rgb(${v + 18},${v},${v - 14})`;
        g.fillRect(x, 0, w, S);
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
        const x = rand() * S, y = rand() * S;
        const ang = (rand() - 0.5) * 1.8 + Math.PI * 0.5;
        const len = 10 + rand() * 18;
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
      // Heavy frame & diagonal brace
      g.strokeStyle = '#5c3818'; g.lineWidth = 34; g.strokeRect(17, 17, S - 34, S - 34);
      g.beginPath(); g.moveTo(28, 28); g.lineTo(S - 28, S - 28); g.stroke();
      // Metal corner brackets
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
      // Yellow military stencil stripe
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
          g.fillStyle = `rgb(${v},${v},${v})`;
          g.fillRect(x, y, 8, 8);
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

  function getNorm(kind) {
    if (!texCache[kind]) getTex(kind);
    return normCache[kind];
  }

  return { getTex, getNorm, maxAniso };
}

// ==================== PROCEDURAL SUNLIT SKY PMREM ENVIRONMENT ====================
export function createSkyEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const skyGeo = new THREE.SphereGeometry(60, 24, 16);
  const pos = skyGeo.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const cTop = new THREE.Color(0x3a7bd5);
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

// ==================== BUILD HIGH-DETAIL 3D RUST ISLAND & 6 RADTOWNS ====================
export function buildIslandWorld({ worldGroup, nodesGroup, worldColliders, resourceNodes, texLib, rollCrateLoot }) {
  const { getTex, getNorm } = texLib;

  function makeSignSprite(text, bg = 'rgba(14,16,20,0.88)', fg = '#fde68a') {
    const c = document.createElement('canvas'); c.width = 440; c.height = 84;
    const g = c.getContext('2d');
    g.fillStyle = bg; g.fillRect(6, 6, 428, 72);
    g.strokeStyle = fg; g.lineWidth = 4; g.strokeRect(6, 6, 428, 72);
    g.fillStyle = fg; g.font = '900 30px Inter, Segoe UI, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 220, 44);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false }));
    sp.scale.set(5.2, 1.0, 1);
    return sp;
  }

  // 1. Crisp 150x150 Sculpted Island Terrain with 76x76 Micro-Detail Texture & 16x Anisotropy!
  const segs = 148;
  const tGeo = new THREE.PlaneGeometry(ISLAND_SIZE, ISLAND_SIZE, segs, segs);
  tGeo.rotateX(-Math.PI / 2);
  const pos = tGeo.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const cSand  = new THREE.Color(0xdcc692);
  const cGrass = new THREE.Color(0x527d37);
  const cLush  = new THREE.Color(0x41682d);
  const cRock  = new THREE.Color(0x82847e);
  const cRoad  = new THREE.Color(0x917858);
  const tmpC   = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i), vz = pos.getZ(i);
    const vy = getTerrainHeight(vx, vz);
    pos.setY(i, vy);
    const d = Math.hypot(vx, vz);
    const onRingRoad = Math.abs(d - 102) < 4.8 && vy > 1.2;
    const onCrossRoad = (Math.abs(vx) < 4.0 || Math.abs(vz) < 4.0) && d < 104 && vy > 1.2;
    const microVar = (Math.sin(vx * 0.17) * Math.cos(vz * 0.19)) * 0.06;
    if (vy < 1.35) tmpC.copy(cSand);
    else if (onRingRoad || onCrossRoad) tmpC.copy(cRoad);
    else if (vy > 9.4) tmpC.copy(cRock);
    else if (vy > 6.0) tmpC.copy(cLush);
    else tmpC.copy(cGrass).lerp(cSand, Math.max(0, 1 - (vy - 1.35) / 1.7));
    tmpC.offsetHSL(0, 0, microVar);
    cols[i * 3] = tmpC.r; cols[i * 3 + 1] = tmpC.g; cols[i * 3 + 2] = tmpC.b;
  }
  tGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  tGeo.computeVertexNormals();

  const tTex = getTex('terrain').clone(); tTex.needsUpdate = true; tTex.repeat.set(76, 76); tTex.anisotropy = texLib.maxAniso;
  const tNorm = getNorm('terrain').clone(); tNorm.needsUpdate = true; tNorm.repeat.set(76, 76); tNorm.anisotropy = texLib.maxAniso;
  const terrain = new THREE.Mesh(
    tGeo,
    new THREE.MeshStandardMaterial({
      vertexColors: true, map: tTex, normalMap: tNorm,
      normalScale: new THREE.Vector2(1.15, 1.15), roughness: 0.90, metalness: 0.02
    })
  );
  terrain.receiveShadow = true;
  worldGroup.add(terrain);

  // 2. Crisp Animated Normal-Mapped Ocean!
  const waterNorm = getTex('water_norm').clone(); waterNorm.needsUpdate = true; waterNorm.repeat.set(60, 60);
  const oceanMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1100, 1100, 32, 32),
    new THREE.MeshStandardMaterial({
      color: 0x0b5d7a, normalMap: waterNorm, normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.12, metalness: 0.65, envMapIntensity: 1.35, transparent: true, opacity: 0.90
    })
  );
  oceanMesh.rotation.x = -Math.PI / 2;
  oceanMesh.position.y = WATER_Y;
  worldGroup.add(oceanMesh);

  // 3. Shared High-Contrast Monument Materials
  const concMat = new THREE.MeshStandardMaterial({ map: getTex('concrete'), normalMap: getNorm('concrete'), normalScale: new THREE.Vector2(1.1, 1.1), roughness: 0.82 });
  const rustMat = new THREE.MeshStandardMaterial({ map: getTex('rust_metal'), normalMap: getNorm('rust_metal'), normalScale: new THREE.Vector2(1.2, 1.2), roughness: 0.56, metalness: 0.58 });
  const metMat  = new THREE.MeshStandardMaterial({ map: getTex('metal'), normalMap: getNorm('metal'), normalScale: new THREE.Vector2(1.2, 1.2), roughness: 0.38, metalness: 0.72, envMapIntensity: 1.15 });
  const redMat  = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.48, metalness: 0.18 });
  const whtMat  = new THREE.MeshStandardMaterial({ map: getTex('concrete'), color: 0xebeef2, roughness: 0.55 });
  const drkMat  = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.65 });

  const addMonBox = (x, y, z, w, h, d, mat, solid = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y + h / 2, z); m.castShadow = true; m.receiveShadow = true;
    worldGroup.add(m);
    if (solid) worldColliders.push({ minX: x - w / 2, maxX: x + w / 2, minY: y, maxY: y + h, minZ: z - d / 2, maxZ: z + d / 2 });
    return m;
  };

  // Detailed 3D Loot Crates with real persisted inventory slots!
  const woodCrateMat = new THREE.MeshStandardMaterial({ map: getTex('crate_wood'), normalMap: getNorm('crate_wood'), roughness: 0.80 });
  const milCrateMat  = new THREE.MeshStandardMaterial({ map: getTex('crate_mil'),  normalMap: getNorm('crate_mil'),  roughness: 0.46, metalness: 0.42 });

  const spawnLootCrate = (x, y, z, military = false) => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.72, 0.84), military ? milCrateMat : woodCrateMat);
    body.position.y = 0.36; body.castShadow = true; body.receiveShadow = true;
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.13, 0.90), military ? drkMat : rustMat);
    lid.position.y = 0.76; lid.castShadow = true;
    // Latches + glowing indicator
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

  const spawnBarrel = (x, z, red = false) => {
    const y = getTerrainHeight(x, z);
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

  // --- MONUMENT 1: 🌐 СФЕРА (THE DOME) ---
  {
    const mx = 0, mz = -6, by = getTerrainHeight(mx, mz);
    addMonBox(mx, by - 0.5, mz, 36, 0.6, 36, concMat, false);
    const domeShell = new THREE.Mesh(
      new THREE.SphereGeometry(14.5, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.54),
      new THREE.MeshStandardMaterial({ map: getTex('rust_metal'), normalMap: getNorm('rust_metal'), roughness: 0.62, metalness: 0.58, side: THREE.DoubleSide })
    );
    domeShell.position.set(mx, by + 0.1, mz); domeShell.castShadow = true; domeShell.receiveShadow = true;
    const domeFrame = new THREE.Mesh(
      new THREE.IcosahedronGeometry(14.75, 2),
      new THREE.MeshBasicMaterial({ color: 0x3b1806, wireframe: true })
    );
    domeFrame.position.set(mx, by + 0.1, mz); domeFrame.scale.set(1, 0.55, 1);
    const topDeck = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.6, 0.4, 18), metMat);
    topDeck.position.set(mx, by + 14.8, mz); topDeck.castShadow = true; topDeck.receiveShadow = true;
    const sp = makeSignSprite('🌐 СФЕРА (РТ • ТОП ЛУТ)', 'rgba(20,14,10,0.88)', '#fb923c');
    sp.position.set(mx, by + 18.2, mz);
    worldGroup.add(domeShell, domeFrame, topDeck, sp);
    spawnLootCrate(mx - 4, by + 0.1, mz + 12, true);
    spawnLootCrate(mx + 4, by + 0.1, mz + 12, true);
    spawnLootCrate(mx,     by + 0.1, mz - 12, false);
    spawnBarrel(mx - 14, mz + 14, true); spawnBarrel(mx + 14, mz + 14, false);
    spawnBarrel(mx - 14, mz - 14, false); spawnBarrel(mx + 14, mz - 14, true);
  }

  // --- MONUMENT 2: ⛽ ЗАПРАВКА OXUM ---
  {
    const mx = -78, mz = -68, by = getTerrainHeight(mx, mz);
    addMonBox(mx, by - 0.4, mz, 30, 0.5, 24, concMat, false);
    addMonBox(mx - 5, by + 4.4, mz + 4, 14, 0.7, 9, redMat, false);
    [[-11,0.5],[1,0.5],[-11,7.5],[1,7.5]].forEach(([ox, oz]) => addMonBox(mx + ox, by, mz + oz, 0.6, 4.4, 0.6, whtMat, true));
    [-8, -2].forEach((ox) => addMonBox(mx + ox, by, mz + 4, 0.9, 1.7, 0.7, redMat, true));
    addMonBox(mx + 8, by, mz - 5, 10, 4.2, 0.6, concMat, true);
    addMonBox(mx + 13, by, mz, 0.6, 4.2, 10, concMat, true);
    addMonBox(mx + 3, by, mz - 2.5, 0.6, 4.2, 5, concMat, true);
    addMonBox(mx + 8, by + 4.2, mz, 10.6, 0.45, 10.6, rustMat, false);
    const sp = makeSignSprite('⛽ ЗАПРАВКА OXUM (РТ)', 'rgba(20,14,10,0.88)', '#fca5a5');
    sp.position.set(mx, by + 7.2, mz);
    worldGroup.add(sp);
    spawnLootCrate(mx + 9, by + 0.1, mz - 2, true);
    spawnLootCrate(mx + 6, by + 0.1, mz + 2, false);
    spawnLootCrate(mx - 10, by + 0.1, mz - 6, false);
    spawnBarrel(mx - 14, mz + 8, true); spawnBarrel(mx - 12, mz + 9, false); spawnBarrel(mx + 14, mz + 7, false);
  }

  // --- MONUMENT 3: 🛒 СУПЕРМАРКЕТ ---
  {
    const mx = 84, mz = -62, by = getTerrainHeight(mx, mz);
    addMonBox(mx, by - 0.4, mz, 30, 0.5, 24, concMat, false);
    addMonBox(mx, by, mz - 7, 18, 4.6, 0.7, concMat, true);
    addMonBox(mx - 9, by, mz, 0.7, 4.6, 14, concMat, true);
    addMonBox(mx + 9, by, mz, 0.7, 4.6, 14, concMat, true);
    addMonBox(mx, by + 4.6, mz, 18.8, 0.5, 14.8, rustMat, false);
    addMonBox(mx, by + 4.8, mz + 7.4, 18.8, 1.3, 0.5, redMat, false);
    addMonBox(mx - 4, by, mz - 1, 1.0, 2.0, 6.5, metMat, true);
    addMonBox(mx + 4, by, mz - 1, 1.0, 2.0, 6.5, metMat, true);
    const sp = makeSignSprite('🛒 СУПЕРМАРКЕТ (РТ)', 'rgba(20,14,10,0.88)', '#fde047');
    sp.position.set(mx, by + 7.8, mz);
    worldGroup.add(sp);
    spawnLootCrate(mx, by + 0.1, mz - 4.5, true);
    spawnLootCrate(mx - 6.5, by + 0.1, mz - 4.5, false);
    spawnLootCrate(mx + 6.5, by + 0.1, mz + 5, false);
    spawnBarrel(mx - 12, mz + 8, false); spawnBarrel(mx + 12, mz + 8, true);
  }

  // --- MONUMENT 4: 📡 СПУТНИКИ ---
  {
    const mx = -88, mz = 68, by = getTerrainHeight(mx, mz);
    addMonBox(mx, by - 0.4, mz, 36, 0.5, 32, concMat, false);
    [[-9, -6, 0.45], [9, 6, -0.5]].forEach(([ox, oz, tilt]) => {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.2, 5.5, 12), concMat);
      base.position.set(mx + ox, by + 2.75, mz + oz); base.castShadow = true; base.receiveShadow = true;
      const dish = new THREE.Mesh(
        new THREE.SphereGeometry(7.2, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.36),
        new THREE.MeshStandardMaterial({ map: getTex('metal'), color: 0xe2e8f0, roughness: 0.36, metalness: 0.55, side: THREE.DoubleSide })
      );
      dish.position.set(mx + ox, by + 7.8, mz + oz);
      dish.rotation.x = Math.PI + 0.65; dish.rotation.z = tilt; dish.castShadow = true;
      const feed = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 4.8, 8), rustMat);
      feed.position.set(mx + ox, by + 9.2, mz + oz); feed.rotation.z = tilt;
      worldGroup.add(base, dish, feed);
      worldColliders.push({ minX: mx + ox - 2.8, maxX: mx + ox + 2.8, minY: by, maxY: by + 6, minZ: mz + oz - 2.8, maxZ: mz + oz + 2.8 });
    });
    addMonBox(mx, by, mz - 10, 8, 3.2, 4.2, rustMat, true);
    const sp = makeSignSprite('📡 СПУТНИКИ (РТ)', 'rgba(20,14,10,0.88)', '#7dd3fc');
    sp.position.set(mx, by + 13.5, mz);
    worldGroup.add(sp);
    spawnLootCrate(mx, by + 0.1, mz - 6.5, true);
    spawnLootCrate(mx - 12, by + 0.1, mz + 8, false);
    spawnLootCrate(mx + 12, by + 0.1, mz - 8, true);
    spawnBarrel(mx - 4, mz + 12, true); spawnBarrel(mx + 4, mz + 12, false);
  }

  // --- MONUMENT 5: ✈️ АЭРОДРОМ ---
  {
    const mx = 82, mz = 72, by = getTerrainHeight(mx, mz);
    addMonBox(mx, by - 0.35, mz, 44, 0.4, 34, drkMat, false);
    const hangar = new THREE.Mesh(
      new THREE.CylinderGeometry(8.5, 8.5, 20, 22, 1, true, 0, Math.PI),
      new THREE.MeshStandardMaterial({ map: getTex('metal'), normalMap: getNorm('metal'), roughness: 0.42, metalness: 0.68, side: THREE.DoubleSide })
    );
    hangar.rotation.z = Math.PI / 2; hangar.position.set(mx - 8, by + 0.1, mz);
    hangar.castShadow = true; hangar.receiveShadow = true;
    worldGroup.add(hangar);
    addMonBox(mx - 8, by, mz - 8.4, 20, 4.2, 0.6, metMat, true);
    addMonBox(mx - 8, by, mz + 8.4, 20, 4.2, 0.6, metMat, true);
    addMonBox(mx + 14, by, mz - 6, 6.5, 11.5, 6.5, concMat, true);
    addMonBox(mx + 14, by + 11.5, mz - 6, 7.6, 2.8, 7.6, drkMat, false);
    const sp = makeSignSprite('✈️ АЭРОДРОМ (РТ • ВОЕН. ЛУТ)', 'rgba(20,14,10,0.88)', '#4ade80');
    sp.position.set(mx, by + 16.5, mz);
    worldGroup.add(sp);
    spawnLootCrate(mx - 8, by + 0.1, mz - 5.5, true);
    spawnLootCrate(mx - 8, by + 0.1, mz + 5.5, true);
    spawnLootCrate(mx + 14, by + 0.1, mz + 2, false);
    spawnLootCrate(mx + 6,  by + 0.1, mz - 12, false);
    spawnBarrel(mx - 18, mz + 12, true); spawnBarrel(mx - 16, mz + 13, false); spawnBarrel(mx + 18, mz + 10, true);
  }

  // --- MONUMENT 6: ⚓ МАЯК ---
  let lighthouseBeam = null;
  {
    const mx = -144, mz = -8, by = getTerrainHeight(mx, mz);
    const twr = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.6, 22, 18), whtMat);
    twr.position.set(mx, by + 11, mz); twr.castShadow = true; twr.receiveShadow = true;
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(2.65, 3.05, 5.2, 18), redMat);
    stripe.position.set(mx, by + 12, mz);
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 2.8, 14), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    lantern.position.set(mx, by + 23.2, mz);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(2.6, 2.2, 14), redMat);
    cap.position.set(mx, by + 25.6, mz);
    lighthouseBeam = new THREE.Group();
    lighthouseBeam.position.set(mx, by + 23.2, mz);
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(5.5, 42, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    cone.rotation.z = Math.PI / 2; cone.position.x = 21;
    lighthouseBeam.add(cone);
    const sp = makeSignSprite('⚓ МАЯК (РТ)', 'rgba(20,14,10,0.88)', '#fef08a');
    sp.position.set(mx, by + 28.5, mz);
    worldGroup.add(twr, stripe, lantern, cap, lighthouseBeam, sp);
    worldColliders.push({ minX: mx - 3.5, maxX: mx + 3.5, minY: by, maxY: by + 22, minZ: mz - 3.5, maxZ: mz + 3.5 });
    spawnLootCrate(mx + 5.5, getTerrainHeight(mx + 5.5, mz), mz, false);
    spawnLootCrate(mx + 5.5, getTerrainHeight(mx + 5.5, mz + 4), mz + 4, true);
    spawnBarrel(mx + 8, mz - 4, false);
  }

  // 4. Deterministic Rich Foliage, Crisp Textured Trees, Crystal-Veined Ores, Grass Tufts & Coastal Rocks!
  const rand = mulberry32(20260702);
  const nearMonument = (x, z, pad = 6) => MONUMENTS.some((m) => Math.hypot(x - m.x, z - m.z) < m.r + pad);

  const barkMat = new THREE.MeshStandardMaterial({ map: getTex('bark'), normalMap: getNorm('bark'), normalScale: new THREE.Vector2(1.3, 1.3), roughness: 0.92 });
  const pineMat1 = new THREE.MeshStandardMaterial({ map: getTex('pine_needles'), normalMap: getNorm('pine_needles'), color: 0x8bc98a, roughness: 0.85 });
  const pineMat2 = new THREE.MeshStandardMaterial({ map: getTex('pine_needles'), normalMap: getNorm('pine_needles'), color: 0xa2dc9a, roughness: 0.85 });
  const stoneMat = new THREE.MeshStandardMaterial({ map: getTex('stone'), normalMap: getNorm('stone'), color: 0xb2bac2, roughness: 0.84 });
  const metalOreMat = new THREE.MeshStandardMaterial({ map: getTex('stone'), normalMap: getNorm('stone'), color: 0x9c7258, roughness: 0.52, metalness: 0.48 });
  const sulfurOreMat = new THREE.MeshStandardMaterial({ map: getTex('stone'), normalMap: getNorm('stone'), color: 0xe6cb46, roughness: 0.65, metalness: 0.15 });
  const sulfurCrysMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0x422006, roughness: 0.3, metalness: 0.2 });
  const metalVeinMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.85 });
  const hempMat = new THREE.MeshStandardMaterial({ map: getTex('pine_needles'), color: 0x70cf52, roughness: 0.82 });

  // 145 Detailed 3-Tier Conifer Trees (textured bark + 3 needle tiers!)
  for (let i = 0; i < 145; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = 24 + rand() * 126;
    const tx = Math.cos(ang) * dist, tz = Math.sin(ang) * dist;
    const ty = getTerrainHeight(tx, tz);
    if (ty < 1.6 || nearMonument(tx, tz, 4) || Math.abs(dist - 102) < 5.5) continue;
    const sc = 0.84 + rand() * 0.56;
    const g = new THREE.Group();
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.20 * sc, 0.38 * sc, 4.2 * sc, 8), barkMat);
    tr.position.y = 2.1 * sc; tr.castShadow = true; tr.receiveShadow = true;
    const c1 = new THREE.Mesh(new THREE.ConeGeometry(2.3 * sc, 3.2 * sc, 9), pineMat1);
    c1.position.y = 3.8 * sc; c1.castShadow = true; c1.receiveShadow = true;
    const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.75 * sc, 2.9 * sc, 9), pineMat2);
    c2.position.y = 5.5 * sc; c2.castShadow = true;
    const c3 = new THREE.Mesh(new THREE.ConeGeometry(1.15 * sc, 2.3 * sc, 8), pineMat1);
    c3.position.y = 7.0 * sc; c3.castShadow = true;
    g.add(tr, c1, c2, c3);
    g.position.set(tx, ty - 0.15, tz);
    g.rotation.y = rand() * Math.PI * 2;
    nodesGroup.add(g);
    resourceNodes.push({
      id: 'tree_' + i, kind: 'tree', x: tx, y: ty, z: tz, r: 0.78 * sc,
      hp: 100, maxHp: 100, alive: true, respawnT: 0, mesh: g
    });
  }

  // 76 Detailed Ore Boulders with metallic & golden sulfur crystal outcrops!
  for (let i = 0; i < 76; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = 20 + rand() * 135;
    const rx = Math.cos(ang) * dist, rz = Math.sin(ang) * dist;
    const ry = getTerrainHeight(rx, rz);
    if (ry < 1.2 || nearMonument(rx, rz, 3)) continue;
    const sub = i % 3 === 0 ? 'stone_ore' : (i % 3 === 1 ? 'metal_ore' : 'sulfur_ore');
    const mat = sub === 'stone_ore' ? stoneMat : (sub === 'metal_ore' ? metalOreMat : sulfurOreMat);
    const sc = 0.85 + rand() * 0.5;
    const g = new THREE.Group();
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.18 * sc, 1), mat);
    rock.scale.set(1.22, 0.78, 1.05);
    rock.position.y = 0.55 * sc;
    rock.castShadow = true; rock.receiveShadow = true;
    g.add(rock);
    if (sub !== 'stone_ore') {
      const vMat = sub === 'sulfur_ore' ? sulfurCrysMat : metalVeinMat;
      for (let v = 0; v < 4; v++) {
        const va = (v / 4) * Math.PI * 2 + rand() * 0.6;
        const vein = new THREE.Mesh(new THREE.OctahedronGeometry(0.28 * sc, 0), vMat);
        vein.position.set(Math.cos(va) * 0.72 * sc, 0.78 * sc + rand() * 0.22, Math.sin(va) * 0.65 * sc);
        vein.rotation.set(rand(), rand(), rand());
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

  // 55 Collectible Hemp Bushes
  for (let i = 0; i < 55; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = 24 + rand() * 130;
    const hx = Math.cos(ang) * dist, hz = Math.sin(ang) * dist;
    const hy = getTerrainHeight(hx, hz);
    if (hy < 1.4 || nearMonument(hx, hz, 2)) continue;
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

  // 28 Road Scrap Barrels
  for (let i = 0; i < 28; i++) {
    const ang = (i / 28) * Math.PI * 2 + 0.11;
    const dist = 97 + (i % 2 === 0 ? 9.5 : -9.5);
    const bx = Math.cos(ang) * dist, bz = Math.sin(ang) * dist;
    if (!nearMonument(bx, bz, 2)) spawnBarrel(bx, bz, i % 4 === 0);
  }

  // 5. 1,400 Instanced 3D Grass Tufts + 220 Scenic Coastal/Forest Rocks (1 draw call each — crisp ground detail!)
  const grassGeo = new THREE.ConeGeometry(0.18, 0.52, 4);
  grassGeo.translate(0, 0.24, 0);
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x4f8335, roughness: 0.88, flatShading: true });
  const grassInst = new THREE.InstancedMesh(grassGeo, grassMat, 1400);
  const dummy = new THREE.Object3D();
  const gCol = new THREE.Color();
  let gi = 0;
  for (let tries = 0; tries < 2400 && gi < 1400; tries++) {
    const ang = rand() * Math.PI * 2, dist = 18 + rand() * 136;
    const gx = Math.cos(ang) * dist, gz = Math.sin(ang) * dist;
    const gy = getTerrainHeight(gx, gz);
    if (gy < 1.65 || gy > 9.0 || nearMonument(gx, gz, 2) || Math.abs(dist - 102) < 5.2) continue;
    dummy.position.set(gx, gy - 0.04, gz);
    dummy.rotation.set((rand() - 0.5) * 0.25, rand() * Math.PI * 2, (rand() - 0.5) * 0.25);
    const s = 0.75 + rand() * 1.15;
    dummy.scale.set(s, s * (0.7 + rand() * 0.6), s);
    dummy.updateMatrix();
    grassInst.setMatrixAt(gi, dummy.matrix);
    gCol.setHSL(0.26 + (rand() - 0.5) * 0.05, 0.44, 0.30 + rand() * 0.14);
    grassInst.setColorAt(gi, gCol);
    gi++;
  }
  grassInst.count = gi;
  grassInst.receiveShadow = true;
  worldGroup.add(grassInst);

  const rockInstGeo = new THREE.DodecahedronGeometry(0.42, 0);
  const rockInst = new THREE.InstancedMesh(rockInstGeo, stoneMat, 220);
  let ri = 0;
  for (let tries = 0; tries < 500 && ri < 220; tries++) {
    const ang = rand() * Math.PI * 2, dist = 16 + rand() * 145;
    const rx = Math.cos(ang) * dist, rz = Math.sin(ang) * dist;
    const ry = getTerrainHeight(rx, rz);
    if (ry < 0.3 || nearMonument(rx, rz, 2)) continue;
    dummy.position.set(rx, ry + 0.08, rz);
    dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    const s = 0.55 + rand() * 1.6;
    dummy.scale.set(s * 1.3, s * 0.62, s);
    dummy.updateMatrix();
    rockInst.setMatrixAt(ri, dummy.matrix);
    ri++;
  }
  rockInst.count = ri;
  rockInst.receiveShadow = true;
  worldGroup.add(rockInst);

  return { oceanMesh, waterNorm, lighthouseBeam };
}

// ==================== VISIBLE 3D ARMOR ATTACHMENTS (ON CHARACTER IN WORLD + IN TAB 3D PREVIEW!) ====================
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

  // Full-body Hazmat Suit overrides visual armor look!
  if (s.suit && s.suit.id === 'hazmat') {
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), matHaz);
    hood.position.set(0, 1.64, 0.01);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.14, 0.14), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.85 }));
    visor.position.set(0, 1.65, 0.15);
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.38, 10), matDark);
    tank.position.set(0, 1.18, -0.22);
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.62, 0.32), matHaz);
    torso.position.set(0, 1.18, 0);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.51, 0.08, 0.33), matDark);
    strip.position.set(0, 0.94, 0);
    g.add(hood, visor, tank, torso, strip);
    return g;
  }

  // HEAD ARMOR
  const headId = s.head?.id;
  if (headId === 'burlap_headwrap') {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.20, 12, 10), matBurlap);
    m.position.set(0, 1.65, 0); g.add(m);
  } else if (headId === 'wood_helmet') {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.21, 0.28, 10), matWood);
    m.position.set(0, 1.66, 0);
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.06), matDark);
    slit.position.set(0, 1.65, 0.18);
    g.add(m, slit);
  } else if (headId === 'coffee_helmet') {
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.195, 0.31, 14), matSteel);
    can.position.set(0, 1.66, 0);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.022, 6, 16), matSteel);
    rim.rotation.x = Math.PI / 2; rim.position.set(0, 1.81, 0);
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.055, 0.06), matDark);
    slit.position.set(0, 1.66, 0.18);
    g.add(can, rim, slit);
  } else if (headId === 'metal_facemask') {
    const mask = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.26), matSteel);
    mask.position.set(0, 1.66, 0.05);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.07, 0.28), matDark);
    brow.position.set(0, 1.76, 0.05);
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.04), new THREE.MeshBasicMaterial({ color: 0x090d14 }));
    eyeL.position.set(-0.07, 1.67, 0.18);
    const eyeR = eyeL.clone(); eyeR.position.x = 0.07;
    g.add(mask, brow, eyeL, eyeR);
  }

  // CHEST ARMOR
  const chestId = s.chest?.id;
  if (chestId === 'burlap_shirt') {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.56, 0.28), matBurlap);
    m.position.set(0, 1.18, 0); g.add(m);
  } else if (chestId === 'wood_chest') {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.56, 0.31), matWood);
    m.position.set(0, 1.18, 0); g.add(m);
  } else if (chestId === 'roadsign_jacket') {
    const vest = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.56, 0.31), matDark);
    vest.position.set(0, 1.18, 0);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.04), matYellow);
    sign.position.set(0, 1.21, 0.16); sign.rotation.z = Math.PI / 4;
    const backSign = sign.clone(); backSign.position.z = -0.16;
    g.add(vest, sign, backSign);
  } else if (chestId === 'metal_chest') {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.58, 0.33), matSteel);
    plate.position.set(0, 1.18, 0);
    const pL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.20, 0.26), matSteel);
    pL.position.set(-0.33, 1.38, 0);
    const pR = pL.clone(); pR.position.x = 0.33;
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.32, 0.36), matDark);
    core.position.set(0, 1.20, 0);
    g.add(plate, pL, pR, core);
  }

  // LEGS / KILT
  const legsId = s.legs?.id;
  if (legsId === 'roadsign_kilt') {
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.09, 0.30), matBoot);
    belt.position.set(0, 0.87, 0);
    const k1 = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.34, 0.04), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45, metalness: 0.4 }));
    k1.position.set(-0.15, 0.70, 0.15);
    const k2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, 0.04), matYellow);
    k2.position.set(0, 0.69, 0.16);
    const k3 = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.34, 0.04), matSteel);
    k3.position.set(0.15, 0.70, 0.15);
    g.add(belt, k1, k2, k3);
  } else if (legsId === 'burlap_pants') {
    [-0.12, 0.12].forEach((ox) => {
      const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.62, 8), matBurlap);
      lg.position.set(ox, 0.52, 0); g.add(lg);
    });
  }

  // BOOTS
  if (s.feet?.id === 'boots') {
    [-0.12, 0.12].forEach((ox) => {
      const bt = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.26), matBoot);
      bt.position.set(ox, 0.12, 0.03); g.add(bt);
    });
  }

  // TACTICAL GLOVES
  if (s.hands?.id === 'tact_gloves') {
    [-0.32, 0.32].forEach((ox) => {
      const gl = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.12), matDark);
      gl.position.set(ox, 0.90, 0.05); g.add(gl);
    });
  }

  return g;
}

// ==================== FIRST-PERSON ARMS + CUSTOM RUST TOOLS (REFLECTS EQUIPPED ARMOR!) ====================
export function buildFirstPersonItemMesh(id, armorSlots, texLib) {
  const g = new THREE.Group();
  const s = armorSlots || {};
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xdca882, roughness: 0.72 });
  let sleeveCol = 0x3b4856;
  if (s.suit?.id === 'hazmat') sleeveCol = 0xeab308;
  else if (s.chest?.id === 'metal_chest') sleeveCol = 0x64748b;
  else if (s.chest?.id === 'roadsign_jacket') sleeveCol = 0x334155;
  else if (s.chest?.id === 'wood_chest') sleeveCol = 0x8b5a2b;
  else if (s.chest?.id === 'burlap_shirt') sleeveCol = 0xc9b38c;
  const sleeveMat = new THREE.MeshStandardMaterial({ color: sleeveCol, roughness: 0.75, metalness: s.chest?.id === 'metal_chest' ? 0.55 : 0.08 });
  const handMat = (s.hands?.id === 'tact_gloves' || s.suit?.id === 'hazmat')
    ? new THREE.MeshStandardMaterial({ color: s.suit?.id === 'hazmat' ? 0x1e293b : 0x26313f, roughness: 0.65 })
    : skinMat;

  // Crisp Right Forearm + Hand holding the tool!
  const rArm = new THREE.Group();
  const rSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.42, 10), sleeveMat);
  rSleeve.rotation.set(1.15, 0, -0.22);
  rSleeve.position.set(0.36, -0.34, -0.26);
  const rHand = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.12), handMat);
  rHand.position.set(0.28, -0.22, -0.45);
  rArm.add(rSleeve, rHand);
  g.add(rArm);

  // Left supporting arm for bow / plan / two-handed items
  if (id === 'bow' || id === 'plan' || id === 'c4raid' || id === 'bandage') {
    const lSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.065, 0.42, 10), sleeveMat);
    lSleeve.rotation.set(1.12, 0, 0.25);
    lSleeve.position.set(-0.30, -0.34, -0.28);
    const lHand = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.12), handMat);
    lHand.position.set(-0.18, -0.22, -0.46);
    g.add(lSleeve, lHand);
  }

  const wd = new THREE.MeshStandardMaterial({ map: texLib.getTex('wood'), roughness: 0.84 });
  const st = new THREE.MeshStandardMaterial({ map: texLib.getTex('stone'), roughness: 0.78 });
  const mt = new THREE.MeshStandardMaterial({ map: texLib.getTex('metal'), roughness: 0.35, metalness: 0.78 });

  if (id === 'rock') {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.115, 1), st);
    m.scale.set(1.15, 0.88, 1.0); m.position.set(0.26, -0.18, -0.49);
    g.add(m);
  } else if (id === 'torch') {
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.46, 10), wd);
    h.position.set(0.28, -0.14, -0.49); h.rotation.x = 0.28;
    const rag = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.036, 0.10, 10), new THREE.MeshStandardMaterial({ color: 0xc9b38c, roughness: 0.9 }));
    rag.position.set(0.28, 0.05, -0.55);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.15, 8), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
    flame.position.set(0.28, 0.16, -0.57);
    g.add(h, rag, flame);
    g.userData.flame = flame;
  } else if (id === 'hatchet') {
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.56, 10), wd);
    h.position.set(0.28, -0.14, -0.50); h.rotation.x = 0.24;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.22), mt);
    head.position.set(0.28, 0.09, -0.54);
    g.add(h, head);
  } else if (id === 'pickaxe') {
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.60, 10), wd);
    h.position.set(0.28, -0.14, -0.50); h.rotation.x = 0.24;
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.055, 0.38), mt);
    tip.position.set(0.28, 0.11, -0.50); tip.rotation.x = 0.2;
    g.add(h, tip);
  } else if (id === 'hammer') {
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.50, 10), wd);
    h.position.set(0.28, -0.16, -0.49); h.rotation.x = 0.22;
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.22, 12), wd);
    head.rotation.x = Math.PI / 2; head.position.set(0.28, 0.06, -0.48);
    g.add(h, head);
  } else if (id === 'plan') {
    const paper = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.26, 0.014), new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.6 }));
    paper.position.set(0.06, -0.20, -0.48); paper.rotation.set(-0.35, -0.12, 0.04);
    const gridLine = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.20, 0.018), new THREE.MeshBasicMaterial({ color: 0xe0f2fe, wireframe: true }));
    gridLine.position.copy(paper.position); gridLine.rotation.copy(paper.rotation);
    g.add(paper, gridLine);
  } else if (id === 'bow') {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.018, 8, 18, Math.PI * 1.05), wd);
    arc.rotation.z = -Math.PI * 0.52; arc.rotation.y = Math.PI / 2;
    arc.position.set(0.12, -0.12, -0.52);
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
    obj.position.set(0.25, -0.16, -0.48);
    g.add(obj);
  } else {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.22), wd);
    b.position.set(0.24, -0.18, -0.50);
    g.add(b);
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
  renderer.toneMappingExposure = 1.25;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.cursor = 'grab';

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, W / H, 0.1, 20);
  camera.position.set(0, 1.08, 3.35);
  camera.lookAt(0, 0.96, 0);

  // Crisp 3-Point Studio Lighting!
  const key = new THREE.DirectionalLight(0xfff5e0, 2.2); key.position.set(2.5, 3.8, 3.0);
  const rim = new THREE.DirectionalLight(0x60a5fa, 1.3); rim.position.set(-2.5, 2.5, -2.5);
  const fill = new THREE.HemisphereLight(0xdbeafe, 0x262932, 0.9);
  scene.add(key, rim, fill);

  // Turntable Pedestal
  const ped = new THREE.Mesh(
    new THREE.CylinderGeometry(0.72, 0.80, 0.08, 24),
    new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.45, metalness: 0.65 })
  );
  ped.position.y = -0.04;
  scene.add(ped);

  const charRoot = new THREE.Group();
  scene.add(charRoot);

  let rotY = 0.25;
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
      model.scale.setScalar(0.95);
      model.traverse((ch) => { if (ch.isMesh) { ch.frustumCulled = false; } });
      charRoot.add(model);
      const clips = gltf.animations || [];
      const standingClips = clips.filter((c) => {
        const n = c.name.toLowerCase();
        return !n.includes('crouch') && !n.includes('duck') && !n.includes('die') && !n.includes('death') && !n.includes('swim');
      });
      const idleC = standingClips.find((c) => c.name.toLowerCase().includes('idle_lower'))
        || standingClips.find((c) => c.name.toLowerCase().includes('idle'))
        || standingClips.find((c) => c.name.toLowerCase().includes('stand'))
        || standingClips[0] || clips[0];
      if (idleC) {
        mixer = new THREE.AnimationMixer(model);
        mixer.clipAction(idleC).play();
      }
    } else {
      // Crisp stylized human survivor mannequin while .glb loads
      const skinM = new THREE.MeshStandardMaterial({ color: 0xdca882, roughness: 0.68 });
      const clothM = new THREE.MeshStandardMaterial({ color: 0x3f4c5c, roughness: 0.85 });
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), skinM); head.position.y = 1.64;
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.24), clothM); torso.position.y = 1.18;
      const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.085, 0.78, 10), clothM); legL.position.set(-0.11, 0.42, 0);
      const legR = legL.clone(); legR.position.x = 0.11;
      const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.058, 0.58, 10), skinM); armL.position.set(-0.30, 1.16, 0); armL.rotation.z = 0.12;
      const armR = armL.clone(); armR.position.x = 0.30; armR.rotation.z = -0.12;
      charRoot.add(head, torso, legL, legR, armL, armR);
    }

    // Mount all 3D equipped armor pieces right on the preview character!
    const armorGroup = buildArmorAttachments(armorSlots, texLib);
    charRoot.add(armorGroup);
  }

  function render(dt) {
    if (!dragging) rotY += dt * 0.42;
    charRoot.rotation.y = rotY;
    if (mixer) mixer.update(dt);
    renderer.render(scene, camera);
  }

  return { domElement: renderer.domElement, rebuild, render };
}
