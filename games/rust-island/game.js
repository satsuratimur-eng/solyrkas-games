// Rust Island 3D — Main Engine: Unified Rust Inventory (Tab), Visual Craft, Loot Containers (E), 3D Character & Armor, 15-Player Online Server (0 Bots)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  SURVIVOR_SKINS, ARMOR_SLOT_DEFS, CAR_ENGINE_SLOTS, ITEMS, CRAFT_TABS, CRAFT_LIST, DOOR_DEFS, WINDOW_DEFS,
  BUILD_PIECES, BUILD_TIERS, MONUMENTS, OUTPOST_ZONE, OIL_RIG_ZONE, HARBOR_DOCK, ROAD_LINKS, OUTPOST_SHOPS, OUTPOST_SELL_OFFERS,
  rollCrateLoot, rollOilRigCrateLoot, rollAirdropLoot, rollHeliCrateLoot, rollScientistLoot, rollHeavyScientistLoot, getRecycleYield, getRepairCost, getItemSvg, getArmorSlotPlaceholderSvg
} from './items.js?v=34';
import {
  ISLAND_SIZE, RING_ROAD_R, WATER_Y, getTerrainHeight, getBiomeAt,
  createTextureLibrary, createSkyEnvironment, createSkyDome, buildIslandWorld,
  createSunHaloSprite, createMoonSprite, createNightStars, createAmbientParticles, createCargoPlaneMesh, createAirdropSupplyMesh,
  createDetailedC4Mesh, createDynamiteBundleMesh, createFlyingRocketMesh,
  createBoarModel, createBearModel, createTreeXMarkerMesh, createOreSparkMarkerMesh,
  createPatrolHeliMesh, createHeliCrashCrateMesh, createDetailedHeliWreckMesh, createCargoShipMesh,
  mountArmorOnCharacter, styleHazmatRig, styleScientistModel, styleHeavyScientistModel, buildFirstPersonHands, buildFirstPersonItemMesh, createCharPreview3D
} from './graphics.js?v=34';

(function () {
  // ==================== CONSTANTS & SINGLE GLOBAL SERVER (MAX 15 REAL PLAYERS, ZERO BOTS!) ====================
  const SAVE_KEY = 'solyrkas_rust3d_save_v2';
  const SERVER_TOPIC = 'solyrkas_rust_global_srv_v1';
  const MAX_PLAYERS = 15;
  const MQTT_BROKERS = [
    'wss://broker.emqx.io:8084/mqtt',
    'wss://broker.hivemq.com:8884/mqtt'
  ];
  const GRID_STEP = 3.2;
  const TC_RADIUS = 26;
  const STRUCTURAL_KINDS = new Set(['foundation', 'tri_foundation', 'wall', 'doorway', 'window', 'floor', 'tri_floor', 'stairs']);
  const ELECTRIC_KINDS = new Set(['windmill', 'solar_panel', 'battery', 'splitter', 'elec_switch', 'ceiling_light', 'auto_turret', 'water_pump', 'water_purifier', 'sprinkler']);
  const WATER_KINDS = new Set(['water_pump', 'water_purifier', 'sprinkler']);

  const IS_TOUCH_HW = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0) || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  const IS_MOBILE_HW = IS_TOUCH_HW && Math.min(window.screen.width || window.innerWidth, window.screen.height || window.innerHeight) < 960;
  const GFX_PRESETS = {
    ultra:  { id: 'ultra',  name: 'Ультра HD', dpr: 2.0,  shadow: 4096, far: 920,  span: 84, streamR: 680, fogD: 0.00072 },
    high:   { id: 'high',   name: 'Высокая',   dpr: 1.75, shadow: 2048, far: 740,  span: 72, streamR: 540, fogD: 0.00095 },
    medium: { id: 'medium', name: 'Средняя',   dpr: 1.35, shadow: 1024, far: 560,  span: 62, streamR: 420, fogD: 0.00125 },
    low:    { id: 'low',    name: 'Низкая',    dpr: 1.0,  shadow: 512,  far: 400,  span: 50, streamR: 310, fogD: 0.00175 }
  };

  // ==================== AUDIO ENGINE ====================
  const SOUND_URLS = {
    ak47: '../strike-force/sounds/ak47.wav',
    m4a1s: '../strike-force/sounds/m4a1s.wav',
    nova: '../strike-force/sounds/nova.wav',
    deagle: '../strike-force/sounds/deagle.wav',
    awp: '../strike-force/sounds/awp.wav',
    mp9: '../strike-force/sounds/mp9.wav',
    hit: '../strike-force/sounds/hit.wav',
    headshot: '../strike-force/sounds/headshot.wav',
    death: '../strike-force/sounds/death.wav',
    step1: '../strike-force/sounds/step1.wav',
    step2: '../strike-force/sounds/step2.wav',
    explode: '../strike-force/sounds/explode.wav',
    clipin: '../strike-force/sounds/clipin.wav',
    boltpull: '../strike-force/sounds/boltpull.wav'
  };

  class RustAudio {
    constructor() { this.ctx = null; this.master = null; this.bufs = {}; this.noiseBuf = null; this.on = true; this.stepT = false; }
    init() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.72;
        this.master.connect(this.ctx.destination);
        const sr = this.ctx.sampleRate;
        const nb = this.ctx.createBuffer(1, Math.floor(sr * 1.2), sr);
        const ch = nb.getChannelData(0);
        for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
        this.noiseBuf = nb;
        Object.entries(SOUND_URLS).forEach(([k, u]) => {
          fetch(u).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject())).then((ab) => this.ctx.decodeAudioData(ab)).then((b) => { this.bufs[k] = b; }).catch(() => {});
        });
      }
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    }
    play(key, vol = 0.75, rate = 1.0) {
      if (!this.on || !this.ctx || !this.bufs[key]) return;
      try {
        const src = this.ctx.createBufferSource();
        src.buffer = this.bufs[key]; src.playbackRate.value = rate;
        const g = this.ctx.createGain(); g.gain.value = vol;
        src.connect(g); g.connect(this.master); src.start();
      } catch (e) {}
    }
    tone(f0, f1, dur, type = 'triangle', vol = 0.14, delay = 0) {
      if (!this.on || !this.ctx) return;
      try {
        const now = this.ctx.currentTime + delay;
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = type; o.frequency.setValueAtTime(Math.max(25, f0), now);
        o.frequency.exponentialRampToValueAtTime(Math.max(25, f1), now + dur);
        g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
        o.connect(g); g.connect(this.master); o.start(now); o.stop(now + dur + 0.02);
      } catch (e) {}
    }
    noise(dur, filterType = 'bandpass', f0 = 1000, f1 = 600, q = 1.4, vol = 0.25, delay = 0) {
      if (!this.on || !this.ctx || !this.noiseBuf) return;
      try {
        const now = this.ctx.currentTime + delay;
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        const flt = this.ctx.createBiquadFilter();
        flt.type = filterType; flt.Q.value = q;
        flt.frequency.setValueAtTime(Math.max(40, f0), now);
        flt.frequency.exponentialRampToValueAtTime(Math.max(40, f1), now + dur);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(vol, now);
        g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
        src.connect(flt); flt.connect(g); g.connect(this.master);
        src.start(now, Math.random() * 0.5, dur + 0.02);
      } catch (e) {}
    }
    shoot(key, dist = 0) {
      const att = dist <= 1 ? 1.0 : Math.max(0.06, 1 / (1 + dist * 0.032));
      if (key && this.bufs[key]) this.play(key, 0.85 * att, 0.96 + Math.random() * 0.08);
      else { this.noise(0.14, 'lowpass', 1800, 220, 0.8, 0.35 * att); this.tone(180, 52, 0.12, 'sawtooth', 0.22 * att); }
    }
    chopWood() {
      const j = 0.9 + Math.random() * 0.2;
      this.tone(135 * j, 52, 0.095, 'triangle', 0.34);
      this.noise(0.065, 'bandpass', 1350 * j, 520, 2.2, 0.42);
      this.noise(0.09, 'highpass', 2400, 1400, 0.9, 0.16, 0.03);
    }
    mineRock() {
      const j = 0.92 + Math.random() * 0.16;
      this.tone(2450 * j, 1980 * j, 0.16, 'sine', 0.15);
      this.tone(3680 * j, 3100 * j, 0.12, 'triangle', 0.10);
      this.noise(0.085, 'bandpass', 2600, 950, 1.8, 0.36);
      this.tone(180, 75, 0.07, 'triangle', 0.20);
    }
    smashBarrel() {
      const j = 0.92 + Math.random() * 0.16;
      this.tone(245 * j, 165 * j, 0.22, 'sawtooth', 0.14);
      this.tone(410 * j, 290 * j, 0.18, 'square', 0.08);
      this.tone(860 * j, 620 * j, 0.16, 'triangle', 0.12);
      this.noise(0.14, 'bandpass', 1900, 650, 2.0, 0.38);
    }
    buildPlace() {
      this.tone(150, 60, 0.10, 'triangle', 0.30);
      this.noise(0.07, 'bandpass', 980, 360, 1.5, 0.32);
      this.noise(0.04, 'bandpass', 2400, 1600, 2.5, 0.22, 0.055);
    }
    upgrade(tier = 1) {
      if (tier >= 3) {
        this.tone(540, 380, 0.22, 'triangle', 0.18);
        this.tone(1280, 920, 0.16, 'sine', 0.14);
        this.noise(0.10, 'bandpass', 3200, 1400, 2.4, 0.34);
        this.noise(0.05, 'highpass', 3500, 2200, 1.2, 0.20, 0.09);
      } else if (tier === 2) {
        this.tone(125, 48, 0.15, 'triangle', 0.34);
        this.noise(0.13, 'lowpass', 1100, 260, 1.2, 0.42);
        this.noise(0.06, 'bandpass', 1800, 900, 1.8, 0.24, 0.08);
      } else {
        this.tone(160, 68, 0.10, 'triangle', 0.28);
        this.noise(0.07, 'bandpass', 1200, 480, 1.8, 0.32);
        this.tone(680, 440, 0.06, 'triangle', 0.14, 0.07);
        this.noise(0.05, 'bandpass', 2200, 1100, 2.0, 0.26, 0.07);
      }
    }
    craft() {
      this.noise(0.12, 'bandpass', 1400, 800, 1.4, 0.22);
      this.tone(920, 1180, 0.09, 'triangle', 0.12, 0.04);
      this.tone(1380, 1620, 0.12, 'sine', 0.10, 0.11);
    }
    loot() {
      this.noise(0.11, 'bandpass', 1100, 620, 1.2, 0.24);
      this.tone(620, 880, 0.08, 'sine', 0.10, 0.03);
    }
    equip() {
      this.noise(0.09, 'bandpass', 850, 420, 1.1, 0.24);
      this.tone(360, 490, 0.05, 'triangle', 0.10, 0.02);
    }
    eat() {
      [0, 0.14, 0.28].forEach((d) => {
        this.noise(0.08, 'bandpass', 1650 + Math.random() * 400, 600, 1.8, 0.32, d);
        this.tone(190, 95, 0.05, 'triangle', 0.12, d);
      });
    }
    drink() {
      [0, 0.13, 0.26].forEach((d, i) => {
        this.tone(240 + i * 35, 520 + i * 40, 0.09, 'sine', 0.16, d);
        this.noise(0.07, 'bandpass', 720, 1250, 3.0, 0.18, d);
      });
    }
    bandage() {
      this.noise(0.22, 'bandpass', 1600, 900, 1.5, 0.24);
      this.noise(0.18, 'bandpass', 1300, 750, 1.4, 0.20, 0.20);
    }
    syringe() {
      this.tone(1400, 980, 0.04, 'square', 0.08);
      this.noise(0.24, 'highpass', 3200, 1800, 1.2, 0.22, 0.04);
      this.tone(520, 880, 0.14, 'sine', 0.12, 0.14);
    }
    buy() {
      this.tone(1480, 1520, 0.09, 'sine', 0.14);
      this.tone(2120, 2180, 0.14, 'sine', 0.14, 0.07);
      this.noise(0.06, 'bandpass', 3400, 2200, 2.5, 0.18, 0.03);
    }
    research() {
      this.noise(0.14, 'bandpass', 2200, 1100, 1.6, 0.20);
      this.tone(440, 440, 0.14, 'triangle', 0.14, 0.04);
      this.tone(554, 554, 0.16, 'triangle', 0.14, 0.14);
      this.tone(659, 659, 0.22, 'sine', 0.16, 0.24);
      this.tone(880, 880, 0.28, 'sine', 0.15, 0.34);
    }
    torch() { this.noise(0.22, 'lowpass', 950, 280, 1.2, 0.28); }
    door() {
      this.tone(140, 88, 0.14, 'sawtooth', 0.12);
      this.noise(0.12, 'bandpass', 720, 320, 2.2, 0.26);
      this.tone(110, 52, 0.08, 'triangle', 0.22, 0.10);
    }
    bow() {
      this.tone(175, 82, 0.15, 'triangle', 0.22);
      this.noise(0.18, 'bandpass', 2400, 620, 1.8, 0.28, 0.02);
    }
    geiger() { this.noise(0.014, 'highpass', 3600, 2800, 1.0, 0.16); }
    recycle() {
      this.tone(115, 72, 0.24, 'sawtooth', 0.16);
      this.noise(0.28, 'bandpass', 1400, 520, 2.2, 0.20, 0.04);
      this.tone(240, 150, 0.14, 'square', 0.08, 0.14);
    }
    boarGrunt() {
      this.tone(145, 78, 0.19, 'sawtooth', 0.20);
      this.noise(0.16, 'bandpass', 540, 240, 2.8, 0.22, 0.02);
      this.tone(110, 62, 0.12, 'triangle', 0.16, 0.12);
    }
    bearRoar() {
      this.tone(92, 46, 0.44, 'sawtooth', 0.28);
      this.tone(132, 64, 0.36, 'sawtooth', 0.18, 0.04);
      this.noise(0.42, 'bandpass', 420, 150, 2.0, 0.32, 0.02);
    }
    harvestFlesh() {
      this.noise(0.12, 'bandpass', 1180, 380, 1.9, 0.32);
      this.tone(165, 72, 0.09, 'triangle', 0.22, 0.01);
    }
    chainsaw() {
      this.tone(128, 102, 0.14, 'sawtooth', 0.14);
      this.noise(0.14, 'bandpass', 920, 480, 2.2, 0.24);
    }
    jackhammer() {
      this.tone(96, 54, 0.08, 'square', 0.16);
      this.noise(0.10, 'bandpass', 1850, 720, 2.0, 0.26, 0.01);
      this.tone(720, 480, 0.05, 'triangle', 0.12, 0.02);
    }
    emptyClick() {
      this.tone(920, 480, 0.032, 'square', 0.12);
      this.noise(0.025, 'highpass', 2400, 1200, 1.5, 0.14);
    }
    shipHorn() {
      this.tone(92, 86, 1.45, 'sawtooth', 0.24);
      this.tone(138, 132, 1.40, 'triangle', 0.18, 0.03);
      this.noise(1.2, 'lowpass', 240, 140, 1.2, 0.12, 0.05);
    }
    sweetSpotWood(combo = 1) {
      const f = 320 + Math.min(8, combo) * 42;
      this.tone(f, f * 1.18, 0.11, 'triangle', 0.22);
      this.noise(0.08, 'bandpass', 1450, 620, 1.8, 0.24);
    }
    sweetSpotOre(combo = 1) {
      const f = 820 + Math.min(8, combo) * 115;
      this.tone(f, f * 1.06, 0.16, 'sine', 0.24);
      this.tone(f * 1.5, f * 1.54, 0.12, 'triangle', 0.14, 0.01);
    }
    heliRotor(vol = 0.25) {
      this.tone(58, 36, 0.10, 'triangle', vol * 0.65);
      this.noise(0.09, 'lowpass', 320, 140, 1.4, vol * 0.55);
    }
    heliMinigun() {
      for (let i = 0; i < 4; i++) {
        this.noise(0.045, 'bandpass', 1400, 620, 1.8, 0.22, i * 0.055);
        this.tone(180, 75, 0.04, 'sawtooth', 0.16, i * 0.055);
      }
    }
    heliAlarm() {
      this.tone(740, 520, 0.28, 'sawtooth', 0.20);
      this.tone(740, 520, 0.28, 'sawtooth', 0.20, 0.34);
    }
    carStart() {
      this.tone(90, 145, 0.16, 'sawtooth', 0.16);
      this.tone(110, 195, 0.22, 'sawtooth', 0.18, 0.14);
      this.noise(0.18, 'lowpass', 480, 220, 1.6, 0.20, 0.08);
    }
    carEngine(rpm = 0.5) {
      const f = 54 + rpm * 78;
      this.tone(f, f * 0.94, 0.12, 'sawtooth', 0.085);
      this.noise(0.10, 'lowpass', 360 + rpm * 420, 180, 1.4, 0.09);
    }
    carHorn() {
      this.tone(392, 392, 0.32, 'sawtooth', 0.20);
      this.tone(494, 494, 0.32, 'sawtooth', 0.18);
    }
    step() { this.stepT = !this.stepT; this.play(this.stepT ? 'step1' : 'step2', 0.28, 0.92 + Math.random() * 0.16); }
  }
  const sfx = new RustAudio();

  // ==================== THREE.JS CRISP PBR RENDERER, PMREM ENV & FOLLOWING SHADOWS ====================
  let save = {
    name: 'Survivor_' + Math.floor(100 + Math.random() * 899),
    skin: 'rust_survivor',
    gfx: IS_MOBILE_HW ? 'medium' : 'ultra',
    touch: 'auto',
    blueprints: {}
  };
  try { const p = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}'); save = Object.assign(save, p); } catch (e) {}
  if (!save.blueprints || typeof save.blueprints !== 'object') save.blueprints = {};
  if (!SURVIVOR_SKINS.some((s) => s.id === save.skin)) save.skin = 'rust_survivor';
  function persistSave() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }
  let activeGfx = GFX_PRESETS[save.gfx] || (IS_MOBILE_HW ? GFX_PRESETS.medium : GFX_PRESETS.ultra);
  function isTouchOn() { return save.touch === 'on' || (save.touch !== 'off' && IS_TOUCH_HW); }

  const viewport = document.getElementById('viewport');
  const renderer = new THREE.WebGLRenderer({ antialias: !IS_MOBILE_HW, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, activeGfx.dpr));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = IS_MOBILE_HW ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.24;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  viewport.appendChild(renderer.domElement);

  const texLib = createTextureLibrary(renderer);
  const { getTex, getNorm } = texLib;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x6da9e4);
  scene.environment = createSkyEnvironment(renderer);
  scene.fog = new THREE.FogExp2(0x9bc4e6, activeGfx.fogD || 0.00072);
  const skyDome = createSkyDome();
  scene.add(skyDome);

  const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.03, Math.max(activeGfx.far, 1800));
  scene.add(camera);

  // CINEMATIC WEBGL2 POST-PROCESSING PIPELINE (UnrealBloom + ACES Filmic OutputPass on High/Ultra!)
  let composer = null;
  let bloomPass = null;
  try {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.28, 0.48, 0.90);
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());
  } catch (e) {
    composer = null;
  }
  function useBloomPost() {
    return Boolean(composer && !IS_MOBILE_HW && (save.gfx === 'ultra' || save.gfx === 'high' || !save.gfx));
  }

  // ULTRA-REALISTIC LIGHTING & 4K TEXEL-SNAPPED SOFT SHADOWS + DYNAMIC MOONLIGHT!
  const maxTexSz = renderer.capabilities.maxTextureSize || 2048;
  const initShadowSz = Math.min(activeGfx.shadow, maxTexSz);
  const hemiLight = new THREE.HemisphereLight(0x8ec5ff, 0x3b3528, 0.44);
  const sunLight = new THREE.DirectionalLight(0xfff2d2, 2.95);
  sunLight.position.set(125, 165, 85);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(initShadowSz, initShadowSz);
  sunLight.shadow.radius = 2.0;
  sunLight.shadow.camera.near = 6;
  sunLight.shadow.camera.far = 390;
  let shadowSpan = activeGfx.span || 84;
  sunLight.shadow.camera.left = -shadowSpan;
  sunLight.shadow.camera.right = shadowSpan;
  sunLight.shadow.camera.top = shadowSpan;
  sunLight.shadow.camera.bottom = -shadowSpan;
  sunLight.shadow.bias = -0.00018;
  sunLight.shadow.normalBias = 0.032;
  const fillLight = new THREE.DirectionalLight(0x7ab4f5, 0.30);
  fillLight.position.set(-100, 65, -90);
  scene.add(hemiLight, sunLight, sunLight.target, fillLight);

  function applyGfxPreset() {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, activeGfx.dpr));
    camera.far = Math.max(activeGfx.far || 720, 1550);
    camera.updateProjectionMatrix();
    if (scene.fog && activeGfx.fogD) scene.fog.density = activeGfx.fogD;
    const shSz = Math.min(activeGfx.shadow, maxTexSz);
    shadowSpan = activeGfx.span || 72;
    sunLight.shadow.camera.left = -shadowSpan;
    sunLight.shadow.camera.right = shadowSpan;
    sunLight.shadow.camera.top = shadowSpan;
    sunLight.shadow.camera.bottom = -shadowSpan;
    sunLight.shadow.camera.updateProjectionMatrix();
    if (sunLight.shadow.mapSize.width !== shSz) {
      sunLight.shadow.mapSize.set(shSz, shSz);
      if (sunLight.shadow.map) { sunLight.shadow.map.dispose(); sunLight.shadow.map = null; }
    }
    if (typeof updateWorldStreaming === 'function') updateWorldStreaming(state.pos.x, state.pos.z, true);
  }

  const torchLight = new THREE.PointLight(0xff8c2b, 0, 16);
  torchLight.position.set(0.2, -0.1, -0.6);
  camera.add(torchLight);

  const sunDisc = createSunHaloSprite();
  scene.add(sunDisc);
  const moonDisc = createMoonSprite();
  scene.add(moonDisc);
  const nightStars = createNightStars(950);
  scene.add(nightStars);
  const flashLight = new THREE.PointLight(0xffb85c, 0, 26, 1.5);
  scene.add(flashLight);
  let flashTimer = 0;
  const ambientParticles = createAmbientParticles(240);
  scene.add(ambientParticles);

  const worldGroup = new THREE.Group(); scene.add(worldGroup);
  const nodesGroup = new THREE.Group(); scene.add(nodesGroup);
  const buildsGroup = new THREE.Group(); scene.add(buildsGroup);
  const wiresGroup = new THREE.Group(); scene.add(wiresGroup);
  const airdropGroup = new THREE.Group(); scene.add(airdropGroup);
  const playersGroup = new THREE.Group(); scene.add(playersGroup);
  const fxGroup = new THREE.Group(); scene.add(fxGroup);

  const worldColliders = [];
  const resourceNodes = [];
  const lootBags = {};

  const {
    oceanMesh, waterNorm, cloudsGroup, lighthouseBeam, outpostVendors, scientistSpawnPoints,
    keycardDoors, oilRigLockedCrate, oilRigBeacon, boats, cars, recyclers,
    terrainChunks, foliageChunks, staticChunks, nodeChunks, nodeChunkMap, nodeCellSize
  } = buildIslandWorld({
    worldGroup, nodesGroup, worldColliders, resourceNodes, texLib, rollCrateLoot
  });

  // ==================== SPATIAL HASH COLLIDERS & LOCAL CHUNK STREAMING ENGINE (ONLY RENDERS PLAYER'S AREA!) ====================
  const COL_CELL = 64;
  const COL_PAD = 1.4; // Pad cell registration so entities never miss a collider across a 64m grid boundary!
  const colliderGrid = new Map();
  for (let i = 0; i < worldColliders.length; i++) {
    const c = worldColliders[i];
    const x0 = Math.floor((c.minX - COL_PAD) / COL_CELL), x1 = Math.floor((c.maxX + COL_PAD) / COL_CELL);
    const z0 = Math.floor((c.minZ - COL_PAD) / COL_CELL), z1 = Math.floor((c.maxZ + COL_PAD) / COL_CELL);
    for (let ix = x0; ix <= x1; ix++) {
      for (let iz = z0; iz <= z1; iz++) {
        const k = ix + ',' + iz;
        let arr = colliderGrid.get(k);
        if (!arr) { arr = []; colliderGrid.set(k, arr); }
        arr.push(c);
      }
    }
  }
  function getNearbyColliders(x, z) {
    return colliderGrid.get(Math.floor(x / COL_CELL) + ',' + Math.floor(z / COL_CELL)) || [];
  }

  // ==================== 3D RAY-AABB LINE-OF-SIGHT OCCLUSION (STOPS SHOOTING THROUGH WALLS, FLOORS & HILLS!) ====================
  function segmentIntersectsAABB(x0, y0, z0, dx, dy, dz, b) {
    if (!b || b.minY === undefined || b.maxY === undefined || b.minY > b.maxY) return false;
    let tmin = 0.025, tmax = 0.975;
    if (Math.abs(dx) < 1e-6) {
      if (x0 < b.minX || x0 > b.maxX) return false;
    } else {
      const inv = 1 / dx;
      let t1 = (b.minX - x0) * inv, t2 = (b.maxX - x0) * inv;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      if (t1 > tmin) tmin = t1;
      if (t2 < tmax) tmax = t2;
      if (tmax < tmin) return false;
    }
    if (Math.abs(dy) < 1e-6) {
      if (y0 < b.minY || y0 > b.maxY) return false;
    } else {
      const inv = 1 / dy;
      let t1 = (b.minY - y0) * inv, t2 = (b.maxY - y0) * inv;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      if (t1 > tmin) tmin = t1;
      if (t2 < tmax) tmax = t2;
      if (tmax < tmin) return false;
    }
    if (Math.abs(dz) < 1e-6) {
      if (z0 < b.minZ || z0 > b.maxZ) return false;
    } else {
      const inv = 1 / dz;
      let t1 = (b.minZ - z0) * inv, t2 = (b.maxZ - z0) * inv;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      if (t1 > tmin) tmin = t1;
      if (t2 < tmax) tmax = t2;
      if (tmax < tmin) return false;
    }
    return tmax >= tmin;
  }

  function hasLineOfSight(x0, y0, z0, x1, y1, z1) {
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 0.8) return true;

    const minX = Math.min(x0, x1), maxX = Math.max(x0, x1);
    const minZ = Math.min(z0, z1), maxZ = Math.max(z0, z1);

    // 1. Check world monument walls, Oil Rig decks/walls, rocks & keycard security doors via spatial hash!
    const cx0 = Math.floor(minX / COL_CELL), cx1 = Math.floor(maxX / COL_CELL);
    const cz0 = Math.floor(minZ / COL_CELL), cz1 = Math.floor(maxZ / COL_CELL);
    for (let ix = cx0; ix <= cx1; ix++) {
      for (let iz = cz0; iz <= cz1; iz++) {
        const arr = colliderGrid.get(ix + ',' + iz);
        if (!arr) continue;
        for (let i = 0; i < arr.length; i++) {
          const c = arr[i];
          if (c.isStairs) continue;
          if (segmentIntersectsAABB(x0, y0, z0, dx, dy, dz, c)) return false;
        }
      }
    }

    // 2. Check player-built walls, roofs, foundations, closed doors & fortified windows!
    if (typeof worldPieces !== 'undefined') {
      const pieces = Object.values(worldPieces);
      for (let i = 0; i < pieces.length; i++) {
        const p = pieces[i];
        if (p.x < minX - 5 || p.x > maxX + 5 || p.z < minZ - 5 || p.z > maxZ + 5) continue;
        const cols = p.colliders;
        if (!cols || !cols.length) continue;
        for (let j = 0; j < cols.length; j++) {
          const c = cols[j];
          if (c.isStairs) continue;
          if (segmentIntersectsAABB(x0, y0, z0, dx, dy, dz, c)) return false;
        }
      }
    }

    // 2.5. Check Cargo Ship local-space solid containers, bridge & cranes!
    if (typeof cargoShip !== 'undefined' && cargoShip.active && cargoShipMesh && cargoShipMesh.userData.localColliders) {
      if (maxX >= cargoShip.x - 52 && minX <= cargoShip.x + 52 && maxZ >= cargoShip.z - 52 && minZ <= cargoShip.z + 52) {
        const l0 = worldToCargoLocal(x0, z0), l1 = worldToCargoLocal(x1, z1);
        const ldx = l1.lx - l0.lx, ldz = l1.lz - l0.lz;
        const cCols = cargoShipMesh.userData.localColliders;
        for (let i = 0; i < cCols.length; i++) {
          const b = cCols[i];
          if (b.maxY - b.minY < 1.25) continue; // Low railings allow shooting over them!
          if (segmentIntersectsAABB(l0.lx, y0, l0.lz, ldx, dy, ldz, b)) return false;
        }
      }
    }

    // 3. Check terrain hills & ridges along the ray!
    const horiz = Math.hypot(dx, dz);
    const steps = Math.min(28, Math.max(4, Math.ceil(horiz / 5.5)));
    for (let s = 1; s <= steps; s++) {
      const f = s / (steps + 1);
      const sx = x0 + dx * f, sy = y0 + dy * f, sz = z0 + dz * f;
      if (getTerrainHeight(sx, sz) > sy + 0.18) return false;
    }
    return true;
  }

  function getNearbyResourceNodes(x, z, r = 55) {
    const cs = nodeCellSize || 200;
    const x0 = Math.floor((x - r) / cs), x1 = Math.floor((x + r) / cs);
    const z0 = Math.floor((z - r) / cs), z1 = Math.floor((z + r) / cs);
    const out = [];
    for (let ix = x0; ix <= x1; ix++) {
      for (let iz = z0; iz <= z1; iz++) {
        const b = nodeChunkMap.get(ix + ',' + iz);
        if (b) for (let i = 0; i < b.nodes.length; i++) out.push(b.nodes[i]);
      }
    }
    return out;
  }

  let lastStreamX = 1e9, lastStreamZ = 1e9, streamTickAcc = 0;
  function updateWorldStreaming(px, pz, force = false) {
    if (!force && Math.hypot(px - lastStreamX, pz - lastStreamZ) < 10) return;
    lastStreamX = px; lastStreamZ = pz;
    const R = activeGfx.streamR || 540;
    const terrainR = R + 600;
    const foliageR = Math.min(R + 240, 660);
    const staticR  = R + 220;
    const nodeR    = Math.min(R + 150, 480);
    const entityR  = Math.min(R + 90, 460);

    for (let i = 0; i < terrainChunks.length; i++) {
      const ch = terrainChunks[i];
      ch.mesh.visible = Math.abs(ch.cx - px) < terrainR && Math.abs(ch.cz - pz) < terrainR;
    }
    for (let i = 0; i < foliageChunks.length; i++) {
      const ch = foliageChunks[i];
      ch.group.visible = Math.abs(ch.cx - px) < foliageR && Math.abs(ch.cz - pz) < foliageR;
    }
    for (let i = 0; i < staticChunks.length; i++) {
      const ch = staticChunks[i];
      ch.group.visible = Math.abs(ch.cx - px) < staticR && Math.abs(ch.cz - pz) < staticR;
    }
    for (let i = 0; i < nodeChunks.length; i++) {
      const ch = nodeChunks[i];
      ch.group.visible = Math.abs(ch.cx - px) < nodeR && Math.abs(ch.cz - pz) < nodeR;
    }
    // Stream player buildings, boats, scientists, wild animals & loot bags by distance!
    if (typeof worldPieces !== 'undefined') {
      Object.values(worldPieces).forEach((p) => {
        if (p.mesh) p.mesh.visible = Math.hypot(p.x - px, p.z - pz) < entityR;
      });
    }
    if (typeof boats !== 'undefined') {
      for (let i = 0; i < boats.length; i++) {
        if (boats[i].mesh) boats[i].mesh.visible = Math.hypot(boats[i].x - px, boats[i].z - pz) < staticR;
      }
    }
    if (typeof cars !== 'undefined') {
      for (let i = 0; i < cars.length; i++) {
        if (cars[i].mesh) cars[i].mesh.visible = (state.activeCar === cars[i]) || Math.hypot(cars[i].x - px, cars[i].z - pz) < staticR;
      }
    }
    if (typeof scientists !== 'undefined') {
      for (let i = 0; i < scientists.length; i++) {
        const sc = scientists[i];
        if (sc.mesh) sc.mesh.visible = sc.alive && Math.hypot(sc.x - px, sc.z - pz) < entityR;
      }
    }
    if (typeof animals !== 'undefined') {
      for (let i = 0; i < animals.length; i++) {
        const a = animals[i];
        if (a.mesh) a.mesh.visible = (a.state !== 'respawning') && Math.hypot(a.x - px, a.z - pz) < entityR;
      }
    }
    if (typeof lootBags !== 'undefined') {
      Object.values(lootBags).forEach((b) => {
        if (b.mesh) b.mesh.visible = Math.hypot(b.x - px, b.z - pz) < entityR;
      });
    }
  }

  // ==================== AUTHENTIC RUST HARVEST WEAKSPOTS (RED TREE 'X' & GLOWING ORE SPARKS!) ====================
  const treeXMarker = createTreeXMarkerMesh();
  treeXMarker.visible = false;
  scene.add(treeXMarker);
  const oreSparkMarker = createOreSparkMarkerMesh();
  oreSparkMarker.visible = false;
  scene.add(oreSparkMarker);
  let weakspotCombo = 0;
  let lastWeakspotNodeId = null;
  let chainsawFuelHits = 0;

  const isOreNodeKind = (k) => k === 'stone_ore' || k === 'metal_ore' || k === 'sulfur_ore' || k === 'hqm_ore';

  function ensureNodeWeakspot(nd, px, pz) {
    if (nd.wsAng === undefined) {
      nd.wsAng = Math.atan2(px - nd.x, pz - nd.z);
      nd.wsY = nd.kind === 'tree' ? 1.35 : 0.72;
    }
  }

  function getNodeWeakspotPos(nd) {
    const rad = nd.kind === 'tree' ? ((nd.r || 0.42) + 0.08) : ((nd.r || 1.05) * 0.92);
    return {
      x: nd.x + Math.sin(nd.wsAng || 0) * rad,
      y: nd.y + (nd.wsY || (nd.kind === 'tree' ? 1.35 : 0.72)),
      z: nd.z + Math.cos(nd.wsAng || 0) * rad
    };
  }

  function shiftNodeWeakspot(nd, px, pz) {
    const toPlayer = Math.atan2(px - nd.x, pz - nd.z);
    // Shift by ~30-50 degrees around the trunk/rock while staying near player's side like real Rust!
    const dir = (Math.random() < 0.5 ? -1 : 1);
    let nextAng = (nd.wsAng !== undefined ? nd.wsAng : toPlayer) + dir * (0.48 + Math.random() * 0.36);
    let diff = Math.atan2(Math.sin(nextAng - toPlayer), Math.cos(nextAng - toPlayer));
    if (Math.abs(diff) > 1.25) nextAng = toPlayer + (Math.random() - 0.5) * 1.1;
    nd.wsAng = nextAng;
    nd.wsY = nd.kind === 'tree' ? (1.02 + Math.random() * 0.78) : (0.52 + Math.random() * 0.52);
  }

  function updateHarvestWeakspots(dt, now) {
    if (state.phase !== 'playing' || state.dead || state.activeBoat) {
      treeXMarker.visible = false; oreSparkMarker.visible = false; return;
    }
    const px = state.pos.x, pz = state.pos.z;
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    const near = getNearbyResourceNodes(px, pz, 16);
    let bestTree = null, bestTreeScore = 1e9;
    let bestOre = null, bestOreScore = 1e9;
    for (let i = 0; i < near.length; i++) {
      const nd = near[i];
      if (!nd.alive) continue;
      if (nd.kind !== 'tree' && !isOreNodeKind(nd.kind)) continue;
      const dx = nd.x - px, dz = nd.z - pz;
      const dist = Math.hypot(dx, dz);
      if (dist > 14.5) continue;
      const dot = (dx * fwd.x + dz * fwd.z) / Math.max(0.01, dist);
      if (dot < 0.35) continue;
      const score = dist - dot * 3.8;
      if (nd.kind === 'tree' && score < bestTreeScore) { bestTreeScore = score; bestTree = nd; }
      else if (isOreNodeKind(nd.kind) && score < bestOreScore) { bestOreScore = score; bestOre = nd; }
    }

    if (bestTree) {
      ensureNodeWeakspot(bestTree, px, pz);
      const wp = getNodeWeakspotPos(bestTree);
      treeXMarker.position.set(wp.x, wp.y, wp.z);
      treeXMarker.rotation.set(0, bestTree.wsAng, 0);
      const pulse = 0.94 + Math.sin(now * 0.009) * 0.09;
      treeXMarker.scale.setScalar(pulse);
      treeXMarker.visible = true;
    } else treeXMarker.visible = false;

    if (bestOre) {
      ensureNodeWeakspot(bestOre, px, pz);
      const wp = getNodeWeakspotPos(bestOre);
      oreSparkMarker.position.set(wp.x, wp.y, wp.z);
      const spPulse = 0.85 + Math.sin(now * 0.014) * 0.24;
      if (oreSparkMarker.userData.core) oreSparkMarker.userData.core.scale.set(0.84 * spPulse, 0.84 * spPulse, 1);
      const sps = oreSparkMarker.userData.sparks;
      if (sps) {
        for (let i = 0; i < sps.length; i++) {
          const ang = now * 0.0055 + i * (Math.PI / 2);
          const rad = 0.20 + Math.sin(now * 0.012 + i) * 0.08;
          sps[i].position.set(Math.cos(ang) * rad, Math.sin(ang * 1.4) * rad, Math.sin(ang) * rad);
        }
      }
      oreSparkMarker.visible = true;
    } else oreSparkMarker.visible = false;
  }

  // Live 3D Character Preview for Tab Inventory!
  const charPreview3D = createCharPreview3D(texLib);

  // ==================== READY-MADE 3D .GLB MODELS LOADER (9 UNIQUE GUN MODELS!) ====================
  const gltfLoader = new GLTFLoader();
  const loadedModels = {};
  const MODEL_URLS = {
    rust_survivor:  './models/rust_survivor.glb',
    rust_raider:    './models/rust_raider.glb',
    rust_scavenger: './models/rust_scavenger.glb',
    scientist:            './models/rust_scientist.glb',
    scientist_npc:        '../strike-force/models/ct_sas.glb',
    heavy_scientist_npc:  '../strike-force/models/ct_gign.glb',
    // All 9 firearms have their OWN distinct 3D .glb model!
    gun_revolver:   './models/weapons/gun_revolver.glb',
    gun_shotgun:    '../strike-force/models/w_nova.glb',
    gun_smg:        '../strike-force/models/w_mp9.glb',
    gun_ak47:       '../strike-force/models/w_ak47.glb',
    gun_bolt:       './models/weapons/gun_bolt.glb',
    gun_m4:         '../strike-force/models/w_m4a1.glb',
    gun_mp5:        './models/weapons/gun_mp5.glb',
    gun_m249:       './models/weapons/gun_m249.glb',
    gun_l96:        '../strike-force/models/w_awp.glb'
  };
  const loadingSet = new Set();
  function ensureModel(key, onDone) {
    if (!key || !MODEL_URLS[key]) return;
    if (loadedModels[key]) { if (onDone) onDone(loadedModels[key]); return; }
    if (loadingSet.has(key)) return;
    loadingSet.add(key);
    gltfLoader.load(MODEL_URLS[key], (gltf) => {
      if (key === 'scientist') {
        // Auto-normalize Real Hazmat Suit GLB to exact 1.82m height with feet grounded at y=0!
        gltf.scene.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(gltf.scene);
        const sz = new THREE.Vector3(); box.getSize(sz);
        const ctr = new THREE.Vector3(); box.getCenter(ctr);
        if (sz.y > 0.01) {
          const s = 1.82 / sz.y;
          gltf.scene.scale.multiplyScalar(s);
          gltf.scene.position.set(-ctr.x * s, -box.min.y * s, -ctr.z * s);
        }
      }
      loadedModels[key] = gltf;
      if (onDone) onDone(gltf);
      if (key === getCurItem()?.glb) rebuildViewmodel();
      if (key === save.skin || key === 'scientist') {
        rebuildLocalCharacter();
        charPreview3D.rebuild(save.skin, state.armorSlots, loadedModels);
      }
      if (key === 'scientist_npc' || key === 'heavy_scientist_npc') rebuildAllScientistMeshes();
      Object.values(remotePlayers).forEach((rp) => {
        if (!rp.hasRealModel && rp.skin === key) upgradeRemoteMesh(rp);
      });
    }, undefined, () => {});
  }
  SURVIVOR_SKINS.forEach((s) => ensureModel(s.id));
  ensureModel('scientist');
  ensureModel('scientist_npc');
  ensureModel('heavy_scientist_npc');

  // ==================== UNIFIED SLOT-BASED PLAYER & WORLD STATE ====================
  const myId = 'rust_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
  const state = {
    phase: 'menu',
    modalOpen: true,
    invOpen: false,
    mapOpen: false,
    chatOpen: false,
    pointerLocked: false,
    thirdPerson: false,
    hp: 100, hunger: 100, water: 100, rad: 0,
    pos: new THREE.Vector3(0, 6, 152),
    vel: new THREE.Vector3(),
    yaw: 0, pitch: 0,
    onGround: false,
    aiming: false,
    swingT: 0,
    recoilT: 0,
    activeBoat: null,
    boatFuelAcc: 0,
    activeCar: null,
    carSoundAcc: 0,
    adminUnlocked: false,
    godMode: false,
    shakeT: 0,
    ammoChoice: { ammo_pistol: 'ammo_pistol', ammo_buckshot: 'ammo_buckshot', ammo_rifle: 'ammo_rifle', ammo_rocket: 'ammo_rocket' },
    reloading: false,
    reloadT: 0,
    reloadDur: 0,
    reloadSlot: -1,
    reloadTargetAmmo: null,
    reloadBoltPlayed: false,
    fireCd: 0,
    stepAcc: 0,
    geigerAcc: 0,
    smeltAcc: 0,
    decayAcc: 0,
    decayCycle: 0,
    // REAL RUST SLOT INVENTORY: 24 Main + 6 Hotbar + 6 Armor Slots!
    inv: new Array(24).fill(null),
    hotbar: new Array(6).fill(null),
    armorSlots: { head: null, shirt: null, chest: null, legs: null, feet: null, hands: null, suit: null },
    curSlot: 0,
    buildIdx: 0,
    buildRot: 0,
    teamId: null,
    pendingInvite: null,
    // Inventory UI state
    craftCat: 'all',
    selectedRef: null,
    activeContainer: null
  };

  // AUTHENTIC RUST NAKED BEACH SPAWN: ONLY ROCK & TORCH!
  function resetStarterInventory() {
    state.inv = new Array(24).fill(null);
    state.hotbar = [
      { id: 'rock', qty: 1 },
      { id: 'torch', qty: 1 },
      null,
      null,
      null,
      null
    ];
    state.armorSlots = { head: null, shirt: null, chest: null, legs: null, feet: null, hands: null, suit: null };
    state.curSlot = 0;
  }
  resetStarterInventory();

  const worldPieces = {};
  const remotePlayers = {};
  const serverPresence = {};
  const teams = {};
  const activeFx = [];

  // ==================== INVENTORY HELPERS ====================
  function getCurSlotObj() { return state.hotbar[state.curSlot] || null; }
  function getCurItem() { const s = getCurSlotObj(); return s ? ITEMS[s.id] : null; }

  function countItem(id) {
    let total = 0;
    for (const s of state.inv) if (s && s.id === id) total += s.qty;
    for (const s of state.hotbar) if (s && s.id === id) total += s.qty;
    return total;
  }

  function addItemToList(list, id, qty) {
    const it = ITEMS[id];
    if (!it || qty <= 0) return 0;
    const maxS = it.stack || 1;
    let rem = qty;
    if (maxS > 1) {
      for (let i = 0; i < list.length && rem > 0; i++) {
        if (list[i] && list[i].id === id && list[i].qty < maxS) {
          const take = Math.min(rem, maxS - list[i].qty);
          list[i].qty += take; rem -= take;
        }
      }
    }
    for (let i = 0; i < list.length && rem > 0; i++) {
      if (!list[i]) {
        const put = Math.min(rem, maxS);
        const rec = { id, qty: put };
        if (it.maxDur) { rec.dur = it.maxDur; rec.maxDur = it.maxDur; }
        list[i] = rec;
        rem -= put;
      }
    }
    return rem;
  }

  // ==================== TOOL & WEAPON CONDITION / DURABILITY ENGINE ====================
  function ensureSlotDur(slotObj) {
    if (!slotObj) return null;
    const it = ITEMS[slotObj.id];
    if (!it || !it.maxDur) return null;
    if (slotObj.maxDur === undefined) slotObj.maxDur = it.maxDur;
    if (slotObj.dur === undefined) slotObj.dur = slotObj.maxDur;
    return slotObj;
  }

  function wearSlotDurability(slotObj, amount = 1) {
    if (!slotObj || amount <= 0) return;
    const it = ITEMS[slotObj.id];
    if (!it || !it.maxDur) return;
    ensureSlotDur(slotObj);
    const prev = slotObj.dur;
    slotObj.dur = Math.max(0, slotObj.dur - amount);
    if (prev > 0 && slotObj.dur <= 0) {
      sfx.emptyClick();
      addToast(`🔧 ${it.name} СЛОМАН (0%)! Почините на Ремонтном верстаке [E]!`, 'red', it.id);
    } else if (prev > it.maxDur * 0.15 && slotObj.dur <= it.maxDur * 0.15) {
      addToast(`⚠️ ${it.name} почти изношен (${Math.round((slotObj.dur / it.maxDur) * 100)}%) — скоро понадобится Ремонтный верстак!`, '', it.id);
    }
  }

  function renderDurBarHtml(slotObj) {
    if (!slotObj) return '';
    const it = ITEMS[slotObj.id];
    if (!it || !it.maxDur) return '';
    ensureSlotDur(slotObj);
    const baseMax = it.maxDur;
    const curPct = Math.max(0, Math.min(100, (slotObj.dur / baseMax) * 100));
    const capLossPct = Math.max(0, Math.min(80, ((baseMax - slotObj.maxDur) / baseMax) * 100));
    const col = curPct > 50 ? '#4ade80' : (curPct > 20 ? '#facc15' : '#ef4444');
    const brokenTag = slotObj.dur <= 0 ? `<div class="slot-broken-tag">🔧 0%</div>` : '';
    return `<div class="dur-track">${capLossPct > 1 ? `<div class="dur-cap" style="height:${capLossPct.toFixed(1)}%;"></div>` : ''}<div class="dur-fill" style="height:${curPct.toFixed(1)}%;background:${col};"></div></div>${brokenTag}`;
  }

  function addItem(id, qty = 1, preferHotbar = false) {
    let rem = qty;
    if (preferHotbar) {
      rem = addItemToList(state.hotbar, id, rem);
      rem = addItemToList(state.inv, id, rem);
    } else {
      rem = addItemToList(state.inv, id, rem);
      rem = addItemToList(state.hotbar, id, rem);
    }
    return rem;
  }

  function consumeItem(id, qty) {
    let rem = qty;
    const drain = (list) => {
      for (let i = 0; i < list.length && rem > 0; i++) {
        if (list[i] && list[i].id === id) {
          const take = Math.min(rem, list[i].qty);
          list[i].qty -= take; rem -= take;
          if (list[i].qty <= 0) list[i] = null;
        }
      }
    };
    drain(state.inv);
    drain(state.hotbar);
    return rem === 0;
  }

  function getArmorStats() {
    let bullet = 0, melee = 0, rad = 0;
    if (state.armorSlots.suit && ITEMS[state.armorSlots.suit.id]?.prot) {
      const p = ITEMS[state.armorSlots.suit.id].prot;
      bullet += p.bullet; melee += p.melee; rad += p.rad;
    }
    for (const k of ['head', 'shirt', 'chest', 'legs', 'feet', 'hands']) {
      const s = state.armorSlots[k];
      if (s && ITEMS[s.id]?.prot) {
        const p = ITEMS[s.id].prot;
        bullet += p.bullet; melee += p.melee; rad += p.rad;
      }
    }
    return {
      bullet: Math.min(85, bullet),
      melee:  Math.min(85, melee),
      rad:    Math.min(100, rad)
    };
  }

  function getArmorNetSummary() {
    const out = {};
    for (const d of ARMOR_SLOT_DEFS) {
      if (state.armorSlots[d.key]) out[d.key] = state.armorSlots[d.key].id;
    }
    return out;
  }

  function addToast(text, cls = '', itemId = null) {
    const feed = document.getElementById('toast-feed');
    const el = document.createElement('div');
    el.className = 'toast-line ' + cls;
    el.innerHTML = (itemId ? `<span class="toast-ico">${getItemSvg(itemId)}</span>` : '') + `<span>${escapeHtml(text)}</span>`;
    feed.prepend(el);
    while (feed.children.length > 6) feed.lastChild.remove();
    setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 220); }, 3400);
  }

  // ==================== LOCAL 3D CHARACTER (3RD PERSON + VISIBLE ARMOR) & 1ST PERSON ARMS ====================
  const vmRoot = new THREE.Group();
  camera.add(vmRoot);
  let vmObj = null;

  const localCharGroup = new THREE.Group();
  scene.add(localCharGroup);
  let localCharMixer = null, localCharActions = null, localCharAnim = 'idle';

  function rebuildLocalCharacter() {
    while (localCharGroup.children.length) localCharGroup.remove(localCharGroup.children[0]);
    localCharMixer = null; localCharActions = null; localCharAnim = 'idle';
    localCharGroup.userData.hazModel = null;

    const wearHazmat = Boolean(state.armorSlots && state.armorSlots.suit && state.armorSlots.suit.id === 'hazmat');
    if (wearHazmat && loadedModels.scientist) {
      const model = SkeletonUtils.clone(loadedModels.scientist.scene);
      model.userData.isRealHazmat = true;
      styleHazmatRig(model, false);
      model.rotation.y = Math.PI;
      localCharGroup.add(model);
      localCharGroup.userData.hazModel = model;
      localCharGroup.visible = state.thirdPerson && state.phase === 'playing';
      return;
    }

    if (loadedModels[save.skin]) {
      const gltf = loadedModels[save.skin];
      const model = SkeletonUtils.clone(gltf.scene);
      model.rotation.y = Math.PI;
      model.scale.setScalar(0.95);
      model.traverse((ch) => { if (ch.isMesh) { ch.castShadow = true; ch.receiveShadow = true; ch.frustumCulled = false; } });
      localCharGroup.add(model);
      const clips = gltf.animations || [];
      const findC = (ns) => {
        const stand = clips.filter((c) => { const n = c.name.toLowerCase(); return !n.includes('crouch') && !n.includes('duck') && !n.includes('die') && !n.includes('death'); });
        const pool = stand.length ? stand : clips;
        for (const n of ns) { const f = pool.find((c) => c.name.toLowerCase().includes(n)); if (f) return f; }
        return pool[0] || null;
      };
      const idleC = findC(['idle_lower', 'idle']);
      const runC  = findC(['a_runn', 'run', 'walk']);
      localCharMixer = new THREE.AnimationMixer(model);
      localCharActions = {
        idle: idleC ? localCharMixer.clipAction(idleC) : null,
        run:  runC  ? localCharMixer.clipAction(runC)  : null
      };
      if (localCharActions.idle) {
        localCharActions.idle.play();
        localCharMixer.update(0.01); // Evaluate pose BEFORE mounting upright bone-aligned armor!
      }
      mountArmorOnCharacter(model, state.armorSlots, texLib);
    } else {
      ensureModel(save.skin);
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.30, 0.92, 6, 12), new THREE.MeshStandardMaterial({ color: 0x3b4856, roughness: 0.8 }));
      body.position.y = 0.92; body.castShadow = true;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), new THREE.MeshStandardMaterial({ color: 0xdca882, roughness: 0.7 }));
      head.position.y = 1.64; head.castShadow = true;
      localCharGroup.add(body, head);
      mountArmorOnCharacter(localCharGroup, state.armorSlots, texLib);
    }
    localCharGroup.visible = false;
  }

  let vmGunPivot = null;
  function rebuildViewmodel() {
    while (vmRoot.children.length) vmRoot.remove(vmRoot.children[0]);
    vmObj = null; vmGunPivot = null;
    const item = getCurItem();
    if (!item) return;
    if (item.glb && loadedModels[item.glb]) {
      const wrap = new THREE.Group();
      const clone = SkeletonUtils.clone(loadedModels[item.glb].scene);
      clone.updateMatrixWorld(true);
      clone.traverse((ch) => {
        if (ch.isMesh) {
          ch.frustumCulled = false;
          ch.castShadow = false;
          ch.receiveShadow = false;
        }
      });
      // Center EXACTLY on bounding-box midpoint BEFORE scaling so ZERO weapons ever clip or vanish!
      const box = new THREE.Box3().setFromObject(clone);
      const sz = new THREE.Vector3(); box.getSize(sz);
      const ctr = new THREE.Vector3(); box.getCenter(ctr);
      const maxD = Math.max(sz.x, sz.y, sz.z) || 1;
      const sc = (item.vmScale || 0.78) / maxD;

      const centered = new THREE.Group();
      clone.position.set(-ctr.x, -ctr.y, -ctr.z);
      centered.add(clone);
      centered.scale.setScalar(sc);
      centered.rotation.y = item.vmRotY !== undefined ? item.vmRotY : Math.PI;

      const pivot = new THREE.Group();
      pivot.add(centered);
      pivot.position.set(0.20, -0.20, -0.52);

      // Pair every unique 3D gun cleanly with our survivor's hands & armor sleeves!
      const hands = buildFirstPersonHands(state.armorSlots, texLib);
      wrap.add(hands, pivot);
      vmRoot.add(wrap);
      vmObj = wrap;
      vmGunPivot = pivot;
    } else {
      if (item.glb) ensureModel(item.glb);
      vmObj = buildFirstPersonItemMesh(item.id, state.armorSlots, texLib);
      vmRoot.add(vmObj);
    }
    vmRoot.visible = true;
  }

  function onArmorChanged() {
    rebuildLocalCharacter();
    rebuildViewmodel();
    charPreview3D.rebuild(save.skin, state.armorSlots, loadedModels);
    updateHUD();
  }

  // ==================== RUST 3.2m GRID BUILDING SYSTEM ====================
  const ghostMatOk = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.42, depthWrite: false });
  const ghostMatNo = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.45, depthWrite: false });
  const ghostGroup = new THREE.Group();
  scene.add(ghostGroup);
  let ghostSnap = null;

  function makePieceGeometryGroup(kind, tierIdx = 0, isGhost = false, openDoor = false, pieceData = null) {
    const tier = BUILD_TIERS[tierIdx] || BUILD_TIERS[0];
    const mat = isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({
      map: getTex(tier.tex), normalMap: getNorm(tier.tex), normalScale: new THREE.Vector2(1.2, 1.2),
      roughness: tier.id === 'hqm' ? 0.30 : (tier.id === 'metal' ? 0.38 : 0.84),
      metalness: tier.id === 'hqm' ? 0.82 : (tier.id === 'metal' ? 0.68 : 0.05)
    });
    const g = new THREE.Group();
    const S = GRID_STEP, H = 2.95, T = 0.26;
    let doorPivot = null;
    let doorPivotR = null;

    const makeTriPrism = (depth) => {
      const sh = new THREE.Shape();
      const hTri = S * 0.866;
      sh.moveTo(-S / 2, -hTri / 3);
      sh.lineTo(S / 2, -hTri / 3);
      sh.lineTo(0, hTri * 2 / 3);
      sh.closePath();
      const geo = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false });
      geo.rotateX(Math.PI / 2);
      return geo;
    };

    if (kind === 'foundation') {
      const m = new THREE.Mesh(new THREE.BoxGeometry(S, 1.5, S), mat);
      m.position.y = -0.55; if (!isGhost) { m.castShadow = true; m.receiveShadow = true; }
      g.add(m);
    } else if (kind === 'tri_foundation') {
      const m = new THREE.Mesh(makeTriPrism(1.5), mat);
      m.position.y = 0.20; if (!isGhost) { m.castShadow = true; m.receiveShadow = true; }
      g.add(m);
    } else if (kind === 'wall') {
      const m = new THREE.Mesh(new THREE.BoxGeometry(S, H, T), mat);
      m.position.set(0, H / 2, -S / 2 + T / 2); if (!isGhost) { m.castShadow = true; m.receiveShadow = true; }
      g.add(m);
      // Soft-Side Interior Structural Cross-Beams (+Z side of wall = Soft Side for eco-raiding / выдалбливание!)
      if (!isGhost) {
        const beamMat = new THREE.MeshStandardMaterial({ color: tier.id === 'wood' || tier.id === 'twig' ? 0x5c3615 : 0x334155, roughness: 0.75, metalness: tier.id === 'metal' || tier.id === 'hqm' ? 0.55 : 0.08 });
        const b1 = new THREE.Mesh(new THREE.BoxGeometry(S - 0.16, 0.14, 0.08), beamMat); b1.position.set(0, 0.72, -S / 2 + T + 0.03);
        const b2 = b1.clone(); b2.position.y = H - 0.72;
        const diag = new THREE.Mesh(new THREE.BoxGeometry(S * 0.92, 0.12, 0.06), beamMat);
        diag.position.set(0, H / 2, -S / 2 + T + 0.025); diag.rotation.z = 0.68;
        g.add(b1, b2, diag);
      }
    } else if (kind === 'doorway') {
      const sL = new THREE.Mesh(new THREE.BoxGeometry(1.0, H, T), mat);
      sL.position.set(-1.1, H / 2, -S / 2 + T / 2);
      const sR = sL.clone(); sR.position.x = 1.1;
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.72, T), mat);
      top.position.set(0, H - 0.36, -S / 2 + T / 2);
      if (!isGhost) [sL, sR, top].forEach((m) => { m.castShadow = true; m.receiveShadow = true; });
      g.add(sL, sR, top);

      // Door leaf is ONLY rendered if a crafted Wood (1), Iron (2), or HQM (3) door is installed!
      const dTier = pieceData ? (pieceData.doorTier || 0) : 0;
      if (dTier > 0) {
        doorPivot = new THREE.Group();
        const isGarage = dTier === 4;
        doorPivot.position.set(isGarage ? 0 : -0.6, 0, -S / 2 + T / 2);
        const doorTexKey = dTier === 3 ? 'hqm_armor' : ((dTier === 2 || isGarage) ? 'metal' : 'wood');
        const doorMat = isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({
          map: getTex(doorTexKey), normalMap: getNorm(doorTexKey), normalScale: new THREE.Vector2(1.25, 1.25),
          color: dTier === 3 ? 0x3b4858 : (isGarage ? 0x64748b : (dTier === 2 ? 0x7b8a9c : 0x8d5c34)),
          roughness: dTier === 3 ? 0.28 : ((dTier === 2 || isGarage) ? 0.36 : 0.82),
          metalness: dTier === 3 ? 0.86 : ((dTier === 2 || isGarage) ? 0.74 : 0.06)
        });
        if (isGarage) {
          // 🚪 AUTHENTIC RUST SECTIONAL GARAGE DOOR (Rolls vertically UP into overhead drum!)
          const drumMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.76 });
          const drum = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.28, 0.32), drumMat);
          drum.position.set(0, 2.34, -S / 2 + T / 2);
          const railL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.26, 0.16), drumMat);
          railL.position.set(-0.62, 1.13, -S / 2 + T / 2);
          const railR = railL.clone(); railR.position.x = 0.62;
          g.add(drum, railL, railR);

          const shutter = new THREE.Mesh(new THREE.BoxGeometry(1.18, 2.20, 0.10), doorMat);
          shutter.position.set(0, 1.10, 0);
          if (!isGhost) { shutter.castShadow = true; shutter.receiveShadow = true; }
          doorPivot.add(shutter);
          if (!isGhost) {
            // 4 horizontal sectional ribs + yellow safety bottom stripe + lift handle!
            [0.44, 0.88, 1.32, 1.76].forEach((ry) => {
              const seam = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.045, 0.125), drumMat);
              seam.position.set(0, ry, 0); doorPivot.add(seam);
            });
            const haz = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.16, 0.118), new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.45 }));
            haz.position.set(0, 0.10, 0);
            const grip = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.16), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85 }));
            grip.position.set(0, 0.28, 0);
            doorPivot.add(haz, grip);
            if (pieceData && pieceData.codeLock) {
              const lock = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 0.22), new THREE.MeshStandardMaterial({ color: 0x111827 }));
              lock.position.set(0.46, 1.15, 0);
              const hasPin = Boolean(pieceData.pin);
              const led = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.24), new THREE.MeshBasicMaterial({ color: hasPin ? (canAccessPiece(pieceData) ? 0x22c55e : 0xef4444) : 0xfacc15 }));
              led.position.set(0.46, 1.23, 0);
              doorPivot.add(lock, led);
            }
          }
          doorPivot.position.y = openDoor ? 2.02 : 0;
          doorPivot.scale.y = openDoor ? 0.12 : 1.0;
          g.add(doorPivot);
        } else {
          const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(1.18, 2.22, dTier === 3 ? 0.16 : 0.11), doorMat);
          doorMesh.position.set(0.59, 1.11, 0);
          doorPivot.add(doorMesh);
          if (!isGhost) {
            doorMesh.castShadow = true; doorMesh.receiveShadow = true;
            const trimMat = new THREE.MeshStandardMaterial({ color: dTier === 1 ? 0x4a2c12 : 0x1e293b, metalness: dTier === 1 ? 0.15 : 0.8, roughness: 0.4 });
            if (dTier === 1) {
              const bar1 = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.14, 0.14), trimMat); bar1.position.set(0.59, 1.72, 0);
              const bar2 = bar1.clone(); bar2.position.y = 0.50;
              const handle = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.3 }));
              handle.position.set(1.02, 1.05, 0.08);
              const handle2 = handle.clone(); handle2.position.z = -0.08;
              doorPivot.add(bar1, bar2, handle, handle2);
            } else if (dTier === 2) {
              [0.55, 1.12, 1.68].forEach((ry) => {
                const rib = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.08, 0.14), trimMat);
                rib.position.set(0.59, ry, 0); doorPivot.add(rib);
              });
              const handle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.18), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.25 }));
              handle.position.set(1.00, 1.08, 0); doorPivot.add(handle);
            } else if (dTier === 3) {
              const hatch = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.22, 0.21), new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.85, roughness: 0.25 }));
              hatch.position.set(0.59, 1.56, 0);
              const slit = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.22), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
              slit.position.set(0.59, 1.56, 0);
              const bar = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.14, 0.19), trimMat); bar.position.set(0.59, 0.95, 0);
              doorPivot.add(hatch, slit, bar);
            }
            if (pieceData && pieceData.codeLock) {
              const lock = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 0.22), new THREE.MeshStandardMaterial({ color: 0x111827 }));
              lock.position.set(1.02, 1.15, 0);
              const hasPin = Boolean(pieceData.pin);
              const led = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.24), new THREE.MeshBasicMaterial({ color: hasPin ? (canAccessPiece(pieceData) ? 0x22c55e : 0xef4444) : 0xfacc15 }));
              led.position.set(1.02, 1.23, 0);
              doorPivot.add(lock, led);
            }
          }
          doorPivot.rotation.y = openDoor ? -Math.PI * 0.48 : 0;
          g.add(doorPivot);
        }
      }
    } else if (kind === 'window') {
      const sL = new THREE.Mesh(new THREE.BoxGeometry(0.95, H, T), mat); sL.position.set(-1.12, H / 2, -S / 2 + T / 2);
      const sR = sL.clone(); sR.position.x = 1.12;
      const bot = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.12, T), mat); bot.position.set(0, 0.56, -S / 2 + T / 2);
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.72, T), mat); top.position.set(0, H - 0.36, -S / 2 + T / 2);
      if (!isGhost) [sL, sR, bot, top].forEach((m) => { m.castShadow = true; m.receiveShadow = true; });
      g.add(sL, sR, bot, top);

      // Separate Craftable Window Inserts (Wood Bars / Iron Bars / Bulletproof Glass / HQM Embrasure!)
      const wTier = pieceData ? (pieceData.winTier || 0) : 0;
      if (wTier > 0 && !isGhost) {
        const wz = -S / 2 + T / 2;
        const wy = 1.675; // center of 1.12 .. 2.23 opening
        const wH = 1.11, wW = 1.28;
        const frameMat = wTier === 1
          ? new THREE.MeshStandardMaterial({ map: getTex('wood'), color: 0x8d5c34, roughness: 0.84 })
          : (wTier >= 4
            ? new THREE.MeshStandardMaterial({ map: getTex('hqm_armor'), color: 0x3b4858, roughness: 0.30, metalness: 0.84 })
            : new THREE.MeshStandardMaterial({ map: getTex('metal'), color: 0x475569, roughness: 0.36, metalness: 0.76 }));
        // Outer trim frame
        const fT = new THREE.Mesh(new THREE.BoxGeometry(wW, 0.08, 0.14), frameMat); fT.position.set(0, wy + wH / 2 - 0.04, wz);
        const fB = fT.clone(); fB.position.y = wy - wH / 2 + 0.04;
        const fL = new THREE.Mesh(new THREE.BoxGeometry(0.08, wH, 0.14), frameMat); fL.position.set(-wW / 2 + 0.04, wy, wz);
        const fR = fL.clone(); fR.position.x = wW / 2 - 0.04;
        g.add(fT, fB, fL, fR);

        if (wTier === 1 || wTier === 2) {
          const barCount = wTier === 2 ? 4 : 3;
          const barTh = wTier === 2 ? 0.045 : 0.068;
          for (let i = 1; i <= barCount; i++) {
            const bx = -wW / 2 + (wW / (barCount + 1)) * i;
            const bar = new THREE.Mesh(new THREE.BoxGeometry(barTh, wH - 0.08, barTh), frameMat);
            bar.position.set(bx, wy, wz); bar.castShadow = true; g.add(bar);
          }
          const cross = new THREE.Mesh(new THREE.BoxGeometry(wW - 0.08, barTh, barTh + 0.01), frameMat);
          cross.position.set(0, wy, wz); g.add(cross);
        }
        if (wTier === 3 || wTier === 4) {
          const pane = new THREE.Mesh(
            new THREE.BoxGeometry(wW - 0.10, wH - 0.10, 0.05),
            new THREE.MeshPhysicalMaterial({ color: wTier === 4 ? 0x0ea5e9 : 0x7dd3fc, transparent: true, opacity: 0.42, roughness: 0.08, metalness: 0.25 })
          );
          pane.position.set(0, wy, wz); g.add(pane);
          if (wTier === 4) {
            [-0.28, 0.28].forEach((bx) => {
              const b = new THREE.Mesh(new THREE.BoxGeometry(0.08, wH - 0.08, 0.16), frameMat);
              b.position.set(bx, wy, wz); b.castShadow = true; g.add(b);
            });
            const hBar = new THREE.Mesh(new THREE.BoxGeometry(wW - 0.08, 0.12, 0.17), frameMat);
            hBar.position.set(0, wy, wz); g.add(hBar);
          }
        }
      }
    } else if (kind === 'floor') {
      const m = new THREE.Mesh(new THREE.BoxGeometry(S, 0.24, S), mat);
      m.position.y = H; if (!isGhost) { m.castShadow = true; m.receiveShadow = true; }
      g.add(m);
    } else if (kind === 'tri_floor') {
      const m = new THREE.Mesh(makeTriPrism(0.24), mat);
      m.position.y = H + 0.12; if (!isGhost) { m.castShadow = true; m.receiveShadow = true; }
      g.add(m);
    } else if (kind === 'stairs') {
      for (let i = 0; i < 8; i++) {
        const stp = new THREE.Mesh(new THREE.BoxGeometry(S - 0.16, 0.36, S / 8 + 0.08), mat);
        stp.position.set(0, 0.18 + i * (H / 8), S / 2 - (i + 0.5) * (S / 8));
        if (!isGhost) { stp.castShadow = true; stp.receiveShadow = true; }
        g.add(stp);
      }
    } else if (kind === 'tc') {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.85, 0.72), isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ map: getTex('wood'), normalMap: getNorm('wood'), color: 0x9c6b3b, roughness: 0.80 }));
      m.position.y = 0.92; if (!isGhost) { m.castShadow = true; m.receiveShadow = true; }
      const sign = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.22, 0.06), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
      sign.position.set(0, 1.5, 0.37);
      g.add(m, sign);
    } else if (kind === 'bag') {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.18, 2.05), isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.88 }));
      m.position.y = 0.09;
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.24, 0.45), isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.88 }));
      pil.position.set(0, 0.14, -0.72);
      g.add(m, pil);
    } else if (kind === 'campfire') {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.14, 6, 12), isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ map: getTex('stone'), roughness: 0.88 }));
      ring.rotation.x = Math.PI / 2; ring.position.y = 0.12;
      const fl = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.72, 7), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
      fl.position.y = 0.42;
      g.add(ring, fl);
      if (!isGhost) {
        const pt = new THREE.PointLight(0xff7b29, 1.8, 16);
        pt.position.y = 0.85; g.add(pt);
        g.userData.fireLight = pt; g.userData.fireMesh = fl;
      }
    } else if (kind === 'furnace') {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.78, 1.95, 12), isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ map: getTex('stone'), normalMap: getNorm('stone'), roughness: 0.88 }));
      b.position.y = 0.98; if (!isGhost) { b.castShadow = true; b.receiveShadow = true; }
      const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.42, 0.12), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
      mouth.position.set(0, 0.48, 0.68);
      g.add(b, mouth);
      if (!isGhost) {
        const pt = new THREE.PointLight(0xff6b1a, 1.4, 12); pt.position.set(0, 0.6, 0.9); g.add(pt);
        g.userData.fireLight = pt; g.userData.fireMesh = mouth;
      }
    } else if (kind === 'box') {
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.72, 0.85), isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ map: getTex('crate_wood'), normalMap: getNorm('crate_wood'), roughness: 0.80 }));
      b.position.y = 0.36; if (!isGhost) { b.castShadow = true; b.receiveShadow = true; }
      g.add(b);
    } else if (kind === 'wb1' || kind === 'wb2' || kind === 'wb3') {
      const lv = kind === 'wb3' ? 3 : (kind === 'wb2' ? 2 : 1);
      const topCol = lv === 3 ? 0xb91c1c : (lv === 2 ? 0x475569 : 0x9c6631);
      const legCol = lv === 3 ? 0x7f1d1d : (lv === 2 ? 0x334155 : 0x6b4220);
      const tMat = isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ map: getTex(lv === 1 ? 'wood' : 'metal'), color: topCol, roughness: lv === 1 ? 0.8 : 0.4, metalness: lv === 1 ? 0.08 : 0.65 });
      const lMat = isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ color: legCol, roughness: 0.6, metalness: lv === 1 ? 0.1 : 0.55 });
      const top = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, 1.05), tMat); top.position.y = 0.96;
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.10, 0.9), lMat); shelf.position.y = 0.32;
      [[-0.92, -0.42], [0.92, -0.42], [-0.92, 0.42], [0.92, 0.42]].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.96, 0.14), lMat);
        leg.position.set(lx, 0.48, lz); if (!isGhost) leg.castShadow = true; g.add(leg);
      });
      const vise = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.36), isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.35 }));
      vise.position.set(-0.62, 1.21, -0.15);
      const badge = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.06), new THREE.MeshBasicMaterial({ color: lv === 3 ? 0xf59e0b : (lv === 2 ? 0x38bdf8 : 0x4ade80) }));
      badge.position.set(0.68, 1.16, 0.45);
      if (!isGhost) { top.castShadow = true; top.receiveShadow = true; }
      g.add(top, shelf, vise, badge);
    } else if (kind === 'eng_wb') {
      // 🛠️ ENGINEERING WORKBENCH (Blue industrial top + Oscilloscope + Circuit Board + Wire Spool!)
      const topM = isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ map: getTex('metal'), color: 0x0284c7, roughness: 0.36, metalness: 0.62 });
      const legM = isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.65 });
      const top = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.16, 1.08), topM); top.position.y = 0.96;
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.10, 0.92), legM); shelf.position.y = 0.32;
      [[-0.94, -0.44], [0.94, -0.44], [-0.94, 0.44], [0.94, 0.44]].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.96, 0.14), legM);
        leg.position.set(lx, 0.48, lz); if (!isGhost) leg.castShadow = true; g.add(leg);
      });
      const osc = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.48, 0.42), legM); osc.position.set(-0.55, 1.28, -0.18);
      const scr = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.04), new THREE.MeshBasicMaterial({ color: 0x4ade80 })); scr.position.set(-0.55, 1.30, 0.04);
      const spool = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.18, 12), isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 }));
      spool.rotation.z = Math.PI / 2; spool.position.set(0.58, 1.20, -0.12);
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.20, 0.06), new THREE.MeshBasicMaterial({ color: 0x38bdf8 })); led.position.set(0.65, 1.14, 0.46);
      if (!isGhost) { top.castShadow = true; top.receiveShadow = true; osc.castShadow = true; }
      g.add(top, shelf, osc, scr, spool, led);
    } else if (kind === 'windmill') {
      // ⚡ RUST WIND TURBINE (Tall steel tower + nacelle + 3 spinning turbine blades!)
      const mMat = isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ map: getTex('metal'), normalMap: getNorm('metal'), color: 0x64748b, roughness: 0.42, metalness: 0.70 });
      const bMat = isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.28 });
      const aMat = isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.38, metalness: 0.45 });
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.28, 1.5), mMat); base.position.y = 0.14;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 7.6, 12), mMat); pole.position.y = 3.95;
      const nac = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.62, 1.45), aMat); nac.position.set(0, 7.75, 0.15);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.95, 1.15), aMat); tail.position.set(0, 7.85, -1.05);
      const rotor = new THREE.Group(); rotor.position.set(0, 7.75, 0.95);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.36, 12), mMat); hub.rotation.x = Math.PI / 2;
      rotor.add(hub);
      for (let i = 0; i < 3; i++) {
        const arm = new THREE.Group(); arm.rotation.z = (i * Math.PI * 2) / 3;
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.4, 0.08), bMat);
        blade.position.y = 1.8; blade.rotation.y = 0.22;
        if (!isGhost) blade.castShadow = true;
        arm.add(blade); rotor.add(arm);
      }
      const portOut = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), new THREE.MeshBasicMaterial({ color: 0x4ade80 }));
      portOut.position.set(0, 1.15, 0.36);
      if (!isGhost) { base.castShadow = true; base.receiveShadow = true; pole.castShadow = true; nac.castShadow = true; }
      g.add(base, pole, nac, tail, rotor, portOut);
      g.userData.rotor = rotor;
    } else if (kind === 'solar_panel') {
      // ☀️ AUTHENTIC RUST LARGE SOLAR PANEL (Tilted photovoltaic blue grid + steel tripod + junction box + sun LED!)
      const frameM = isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.42, metalness: 0.72 });
      const cellM = isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.16, metalness: 0.68, envMapIntensity: 1.7 });
      const gridM = isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ color: 0x93c5fd, roughness: 0.3, metalness: 0.5 });
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.12, 1.05), frameM); base.position.y = 0.06;
      const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.05, 8), frameM); legL.position.set(-0.56, 0.56, -0.18); legL.rotation.x = 0.18;
      const legR = legL.clone(); legR.position.x = 0.56;
      const legF = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.62, 8), frameM); legF.position.set(0, 0.34, 0.34); legF.rotation.x = -0.22;
      const panelGrp = new THREE.Group();
      panelGrp.position.set(0, 0.96, 0.02);
      panelGrp.rotation.x = 0.46;
      const rim = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.08, 1.32), frameM);
      const pv = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.09, 1.18), cellM); pv.position.y = 0.01;
      panelGrp.add(rim, pv);
      for (let gx = -0.66; gx <= 0.67; gx += 0.33) {
        const line = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.098, 1.16), gridM); line.position.set(gx, 0.012, 0); panelGrp.add(line);
      }
      for (let gz = -0.30; gz <= 0.31; gz += 0.30) {
        const line = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.098, 0.018), gridM); line.position.set(0, 0.012, gz); panelGrp.add(line);
      }
      const jBox = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.16), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 }));
      jBox.position.set(0, 0.68, -0.36);
      const portOut = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), new THREE.MeshBasicMaterial({ color: 0x4ade80 }));
      portOut.position.set(0, 0.68, -0.46);
      const solLedMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.06, 0.04), solLedMat); led.position.set(0.08, 0.72, -0.45);
      if (!isGhost) { base.castShadow = true; rim.castShadow = true; rim.receiveShadow = true; }
      g.add(base, legL, legR, legF, panelGrp, jBox, portOut, led);
      g.userData.solLedMat = solLedMat;
    } else if (kind === 'battery') {
      // 🔋 RUST LARGE RECHARGEABLE BATTERY (Yellow-black industrial pack + charge LED + IN/OUT terminals!)
      const yelM = isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ map: getTex('metal'), color: 0xeab308, roughness: 0.42, metalness: 0.40 });
      const blkM = isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.48, metalness: 0.65 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.92, 0.72), yelM); body.position.y = 0.46;
      const lid = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.16, 0.78), blkM); lid.position.y = 0.96;
      const pIn = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.16, 10), new THREE.MeshBasicMaterial({ color: 0x38bdf8 })); pIn.position.set(-0.34, 1.10, 0);
      const pOut = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.16, 10), new THREE.MeshBasicMaterial({ color: 0x4ade80 })); pOut.position.set(0.34, 1.10, 0);
      const batLedMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
      const screen = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.22, 0.05), batLedMat); screen.position.set(0, 0.56, 0.37);
      if (!isGhost) { body.castShadow = true; body.receiveShadow = true; }
      g.add(body, lid, pIn, pOut, screen);
      g.userData.batLedMat = batLedMat;
    } else if (kind === 'splitter') {
      // 🔀 RUST ELECTRICAL SPLITTER (1 Input -> 3 Equal Outputs!)
      const mMat = isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.42, metalness: 0.68 });
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.10, 1.05, 8), mMat); stand.position.y = 0.52;
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.46, 0.24), mMat); box.position.y = 1.15;
      const pIn = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), new THREE.MeshBasicMaterial({ color: 0x38bdf8 })); pIn.position.set(0, 1.40, 0);
      [-0.18, 0, 0.18].forEach((ox) => {
        const po = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), new THREE.MeshBasicMaterial({ color: 0x4ade80 }));
        po.position.set(ox, 0.90, 0.08); g.add(po);
      });
      const splLedMat = new THREE.MeshBasicMaterial({ color: 0x64748b });
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.10, 0.04), splLedMat); led.position.set(0, 1.18, 0.13);
      if (!isGhost) { stand.castShadow = true; box.castShadow = true; }
      g.add(stand, box, pIn, led);
      g.userData.splLedMat = splLedMat;
    } else if (kind === 'elec_switch') {
      // 🔘 RUST ELECTRIC SWITCH (Toggles circuit ON/OFF with [E]!)
      const mMat = isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.44, metalness: 0.65 });
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.09, 1.05, 8), mMat); stand.position.y = 0.52;
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.54, 0.20), mMat); box.position.y = 1.18;
      const swLedMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), swLedMat); led.position.set(0, 1.34, 0.11);
      const lever = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.09), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 }));
      lever.position.set(0, 1.12, 0.13);
      if (!isGhost) { stand.castShadow = true; box.castShadow = true; }
      g.add(stand, box, led, lever);
      g.userData.swLedMat = swLedMat; g.userData.lever = lever;
    } else if (kind === 'ceiling_light') {
      // 💡 RUST ELECTRIC CEILING / FLOOR LAMP (2 rW + Passthrough + Real Warm 3D PointLight!)
      const mMat = isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.40, metalness: 0.72 });
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.08, 2.35, 8), mMat); pole.position.y = 1.175;
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.24, 14), mMat); shade.position.y = 2.40;
      const bulbMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, emissive: 0x000000, emissiveIntensity: 0, roughness: 0.2 });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), bulbMat); bulb.position.y = 2.24;
      if (!isGhost) {
        pole.castShadow = true; shade.castShadow = true;
        const pt = new THREE.PointLight(0xfff0c2, 0, 24, 1.4);
        pt.position.set(0, 2.05, 0);
        g.add(pt);
        g.userData.lampLight = pt;
      }
      g.add(pole, shade, bulb);
      g.userData.bulbMat = bulbMat;
    } else if (kind === 'auto_turret') {
      // 🤖 AUTHENTIC RUST AUTO TURRET (Heavy Tripod + Swivel Head + Laser Scanner + Mounts ANY Firearm!)
      const darkM = isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ map: getTex('hqm_armor'), color: 0x263140, roughness: 0.36, metalness: 0.78 });
      const legM  = isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ map: getTex('metal'), color: 0x475569, roughness: 0.44, metalness: 0.68 });
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.38, 12), darkM); hub.position.y = 0.72;
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 1.05, 8), legM);
        leg.position.set(Math.cos(a) * 0.36, 0.40, Math.sin(a) * 0.36);
        leg.rotation.z = Math.cos(a) * 0.48; leg.rotation.x = -Math.sin(a) * 0.48;
        if (!isGhost) leg.castShadow = true;
        g.add(leg);
      }
      const head = new THREE.Group(); head.position.set(0, 1.06, 0);
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 0.64), darkM);
      const ammoBox = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.30), isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.55 }));
      ammoBox.position.set(0.36, -0.02, 0.02);
      const turretLedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
      const camEye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), turretLedMat);
      camEye.position.set(-0.14, 0.04, 0.34);
      const gunMount = new THREE.Group(); gunMount.position.set(0, 0.02, 0.36);
      const laserMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.55 });
      const laser = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 14, 6), laserMat);
      laser.rotation.x = Math.PI / 2; laser.position.set(-0.14, 0.04, 7.35);
      laser.visible = false;
      head.add(body, ammoBox, camEye, gunMount, laser);
      if (!isGhost) { hub.castShadow = true; body.castShadow = true; body.receiveShadow = true; }
      g.add(hub, head);
      g.userData.turretHead = head;
      g.userData.turretGunMount = gunMount;
      g.userData.turretLedMat = turretLedMat;
      g.userData.turretLaser = laser;
      g.userData.turretLaserMat = laserMat;
    } else if (kind === 'planter_tarp') {
      // 🌱 AUTHENTIC RUST TARP PLANTER BOX (Wooden frame + dark blue tarp lining + rich soil bed + 4 plant slots!)
      const wMat = isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ map: getTex('wood'), color: 0x8b5a2b, roughness: 0.85 });
      const tarpM = isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.65, metalness: 0.12 });
      const soilM = isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ color: 0x3f2412, roughness: 0.96 });
      const outer = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.44, 2.35), tarpM); outer.position.y = 0.22;
      const rim1 = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.10, 0.12), wMat); rim1.position.set(0, 0.45, -1.14);
      const rim2 = rim1.clone(); rim2.position.z = 1.14;
      const rim3 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.10, 2.42), wMat); rim3.position.set(-1.14, 0.45, 0);
      const rim4 = rim3.clone(); rim4.position.x = 1.14;
      const soil = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.12, 2.14), soilM); soil.position.y = 0.38;
      const cropsGrp = new THREE.Group(); cropsGrp.position.y = 0.44;
      if (!isGhost) { outer.castShadow = true; outer.receiveShadow = true; soil.receiveShadow = true; }
      g.add(outer, rim1, rim2, rim3, rim4, soil, cropsGrp);
      g.userData.cropsGrp = cropsGrp;
      g.userData.soilMat = soilM;
    } else if (kind === 'water_pump') {
      // 💧 AUTHENTIC RUST WATER PUMP (Blue pump drum + intake pipe + pressure gauge + water output port!)
      const bM = isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.42, metalness: 0.52 });
      const mM = isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.72 });
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.16, 0.85), mM); base.position.y = 0.08;
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.86, 12), bM); body.rotation.z = Math.PI / 2; body.position.set(0, 0.48, 0);
      const pipeUp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.88, 8), mM); pipeUp.position.set(0.28, 0.92, 0);
      const intake = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.65, 8), mM); intake.position.set(-0.34, 0.36, 0.25); intake.rotation.x = 0.45;
      const rotor = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.42, 0.10), new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.6 }));
      rotor.position.set(-0.46, 0.48, 0);
      const portOut = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 8), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
      portOut.position.set(0.28, 1.38, 0);
      if (!isGhost) { body.castShadow = true; base.castShadow = true; }
      g.add(base, body, pipeUp, intake, rotor, portOut);
      g.userData.pumpRotor = rotor;
    } else if (kind === 'water_purifier') {
      // 🧪 AUTHENTIC RUST WATER PURIFIER (Boiler drum + copper condenser coil + fresh blue water tank!)
      const mM = isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.48, metalness: 0.72 });
      const copM = isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.36, metalness: 0.80 });
      const tankM = isGhost ? ghostMatOk : new THREE.MeshPhysicalMaterial({ color: 0x0ea5e9, roughness: 0.14, metalness: 0.2, transparent: true, opacity: 0.78 });
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.16, 0.86), mM); base.position.y = 0.08;
      const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.32, 0.92, 12), mM); boiler.position.set(-0.34, 0.62, 0);
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 6, 14), copM); coil.position.set(0.02, 1.18, 0);
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.84, 12), tankM); tank.position.set(0.36, 0.58, 0);
      const glow = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), new THREE.MeshBasicMaterial({ color: 0xf97316 })); glow.position.set(-0.34, 0.22, 0.24);
      const pIn = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), new THREE.MeshBasicMaterial({ color: 0x38bdf8 })); pIn.position.set(-0.34, 1.12, 0);
      const pOut = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), new THREE.MeshBasicMaterial({ color: 0x4ade80 })); pOut.position.set(0.36, 1.06, 0);
      if (!isGhost) { boiler.castShadow = true; tank.castShadow = true; }
      g.add(base, boiler, coil, tank, glow, pIn, pOut);
      g.userData.purLedMat = glow.material;
    } else if (kind === 'sprinkler') {
      // 💦 AUTHENTIC RUST WATER SPRINKLER (Steel stand + spinning brass nozzle + animated 3D water spray droplets!)
      const mM = isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.44, metalness: 0.72 });
      const brM = isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ color: 0xca8a04, roughness: 0.32, metalness: 0.84 });
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.10, 10), mM); base.position.y = 0.05;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 1.48, 8), mM); pole.position.y = 0.78;
      const head = new THREE.Group(); head.position.y = 1.54;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.08), brM);
      head.add(bar);
      const sprayGrp = new THREE.Group(); sprayGrp.position.y = 1.54;
      const dropM = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.78 });
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const r = 0.65 + (i % 3) * 0.75;
        const drop = new THREE.Mesh(new THREE.SphereGeometry(0.055, 5, 5), dropM);
        drop.position.set(Math.cos(a) * r, -0.15 - (i % 3) * 0.28, Math.sin(a) * r);
        sprayGrp.add(drop);
      }
      sprayGrp.visible = false;
      const pIn = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), new THREE.MeshBasicMaterial({ color: 0x38bdf8 })); pIn.position.set(0, 0.95, 0.08);
      if (!isGhost) { pole.castShadow = true; }
      g.add(base, pole, head, sprayGrp, pIn);
      g.userData.sprHead = head;
      g.userData.sprayGrp = sprayGrp;
    } else if (kind === 'repair_bench') {
      // 🔧 AUTHENTIC RUST REPAIR BENCH (Crimson-topped steel table, vise clamp, tool pegboard & welding cylinder!)
      const topM = isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ map: getTex('metal'), color: 0xb91c1c, roughness: 0.42, metalness: 0.58 });
      const legM = isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.48, metalness: 0.72 });
      const metM = isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.34, metalness: 0.85 });
      const top = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.14, 1.02), topM); top.position.y = 0.96;
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.09, 0.88), legM); shelf.position.y = 0.30;
      const board = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.82, 0.08), legM); board.position.set(0, 1.44, -0.46);
      [[-0.90, -0.42], [0.90, -0.42], [-0.90, 0.42], [0.90, 0.42]].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.96, 0.13), legM);
        leg.position.set(lx, 0.48, lz); if (!isGhost) leg.castShadow = true; g.add(leg);
      });
      const vise = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.32), metM); vise.position.set(-0.66, 1.16, 0.12);
      const wrench = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.10), metM); wrench.position.set(0.28, 1.06, 0.08); wrench.rotation.y = 0.45;
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.78, 10), isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45 }));
      tank.position.set(0.76, 0.72, -0.22);
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.06), new THREE.MeshBasicMaterial({ color: 0xfef08a })); led.position.set(0, 1.72, -0.40);
      if (!isGhost) { top.castShadow = true; top.receiveShadow = true; board.castShadow = true; }
      g.add(top, shelf, board, vise, wrench, tank, led);
    } else if (kind === 'ext_wall_wood') {
      // 🪵 HIGH EXTERNAL WOODEN WALL (6.0m x 3.8m sharpened log palisade + crossbars + barbed wire top!)
      const logM = isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ map: getTex('wood'), normalMap: getNorm('wood'), color: 0x8b5a2b, roughness: 0.86 });
      const barM = isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ map: getTex('wood'), color: 0x5c3615, roughness: 0.88 });
      const wireM = isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.45, metalness: 0.82 });
      const W = 6.0, WH = 3.75;
      const core = new THREE.Mesh(new THREE.BoxGeometry(W, WH - 0.55, 0.56), logM); core.position.y = (WH - 0.55) / 2;
      if (!isGhost) { core.castShadow = true; core.receiveShadow = true; }
      g.add(core);
      for (let i = 0; i < 11; i++) {
        const lx = -W / 2 + 0.30 + (i / 10) * (W - 0.60);
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, WH - 0.45, 7), logM);
        log.position.set(lx, (WH - 0.45) / 2, 0);
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.68, 7), logM);
        tip.position.set(lx, WH - 0.12, 0);
        if (!isGhost) { log.castShadow = true; log.receiveShadow = true; tip.castShadow = true; }
        g.add(log, tip);
      }
      // Horizontal binding rails + interior soft-side support braces (+Z) + barbed wire crest!
      [1.0, 2.4].forEach((by) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(W + 0.08, 0.24, 0.68), barM);
        rail.position.set(0, by, 0); g.add(rail);
      });
      [-2.0, 2.0].forEach((bx) => {
        const brace = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.3, 0.22), barM);
        brace.position.set(bx, 1.05, 0.62); brace.rotation.x = -0.45; g.add(brace);
      });
      for (let wx = -2.4; wx <= 2.41; wx += 0.8) {
        const coil = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.035, 5, 10), wireM);
        coil.position.set(wx, WH + 0.18, 0); coil.rotation.y = 0.5; g.add(coil);
      }
    } else if (kind === 'ext_wall_stone') {
      // 🧱 HIGH EXTERNAL STONE WALL (6.0m x 4.2m reinforced concrete/stone compound wall + angled barbed wire!)
      const stM = isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ map: getTex('stone'), normalMap: getNorm('stone'), color: 0x9ca3af, roughness: 0.90 });
      const capM = isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ map: getTex('concrete'), color: 0x64748b, roughness: 0.84 });
      const wireM = isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.42, metalness: 0.84 });
      const W = 6.0, WH = 4.15;
      const wallB = new THREE.Mesh(new THREE.BoxGeometry(W, WH, 0.72), stM); wallB.position.y = WH / 2;
      const baseFoot = new THREE.Mesh(new THREE.BoxGeometry(W + 0.14, 0.52, 0.98), capM); baseFoot.position.y = 0.26;
      const topCoping = new THREE.Mesh(new THREE.BoxGeometry(W + 0.12, 0.26, 0.86), capM); topCoping.position.y = WH + 0.10;
      if (!isGhost) { wallB.castShadow = true; wallB.receiveShadow = true; baseFoot.castShadow = true; topCoping.castShadow = true; }
      g.add(wallB, baseFoot, topCoping);
      // Buttress ribs on interior soft side (+Z) + angled steel barbed wire posts on top!
      [-2.4, 0, 2.4].forEach((px) => {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.42, WH - 0.2, 0.26), capM);
        rib.position.set(px, WH / 2, 0.42); g.add(rib);
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.92, 0.10), wireM);
        post.position.set(px, WH + 0.52, -0.18); post.rotation.x = -0.38; g.add(post);
      });
      for (let wx = -2.4; wx <= 2.41; wx += 0.75) {
        const coil = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 5, 10), wireM);
        coil.position.set(wx, WH + 0.56, -0.12); coil.rotation.y = 0.45; g.add(coil);
      }
    } else if (kind === 'ext_gate_wood' || kind === 'ext_gate_stone') {
      // 🚧🏰 HIGH EXTERNAL DOUBLE COMPOUND GATE (6.0m wide — BOTH leaves swing wide open on [E] for players & cars!)
      const isStone = kind === 'ext_gate_stone';
      const frameM = isGhost ? ghostMatOk : (isStone
        ? new THREE.MeshStandardMaterial({ map: getTex('stone'), normalMap: getNorm('stone'), color: 0x9ca3af, roughness: 0.88 })
        : new THREE.MeshStandardMaterial({ map: getTex('wood'), normalMap: getNorm('wood'), color: 0x7c4a21, roughness: 0.86 }));
      const leafM = isGhost ? ghostMatOk : (isStone
        ? new THREE.MeshStandardMaterial({ map: getTex('metal'), normalMap: getNorm('metal'), color: 0x475569, roughness: 0.44, metalness: 0.72 })
        : new THREE.MeshStandardMaterial({ map: getTex('wood'), normalMap: getNorm('wood'), color: 0x9a6432, roughness: 0.84 }));
      const trimM = isGhost ? ghostMatOk : new THREE.MeshStandardMaterial({ color: isStone ? 0x1e293b : 0x4a2c12, roughness: 0.52, metalness: isStone ? 0.78 : 0.12 });
      const GH = isStone ? 4.35 : 4.0;
      // Heavy Left & Right Gate Pillars + Overhead Arch Crossbeam (4.6m clear car driveway!)
      const pilL = new THREE.Mesh(new THREE.BoxGeometry(0.82, GH, 0.92), frameM); pilL.position.set(-2.59, GH / 2, 0);
      const pilR = pilL.clone(); pilR.position.x = 2.59;
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(6.15, 0.62, 0.96), frameM); lintel.position.set(0, GH + 0.12, 0);
      if (!isGhost) { pilL.castShadow = true; pilL.receiveShadow = true; pilR.castShadow = true; pilR.receiveShadow = true; lintel.castShadow = true; }
      g.add(pilL, pilR, lintel);
      // Left Pivoting Gate Leaf
      doorPivot = new THREE.Group();
      doorPivot.position.set(-2.18, 0, 0);
      const leafL = new THREE.Mesh(new THREE.BoxGeometry(2.14, GH - 0.35, 0.22), leafM); leafL.position.set(1.07, (GH - 0.35) / 2, 0);
      const barL = new THREE.Mesh(new THREE.BoxGeometry(2.10, 0.18, 0.28), trimM); barL.position.set(1.07, 1.85, 0);
      if (!isGhost) { leafL.castShadow = true; leafL.receiveShadow = true; }
      doorPivot.add(leafL, barL);
      // Right Pivoting Gate Leaf
      doorPivotR = new THREE.Group();
      doorPivotR.position.set(2.18, 0, 0);
      const leafR = new THREE.Mesh(new THREE.BoxGeometry(2.14, GH - 0.35, 0.22), leafM); leafR.position.set(-1.07, (GH - 0.35) / 2, 0);
      const barR = new THREE.Mesh(new THREE.BoxGeometry(2.10, 0.18, 0.28), trimM); barR.position.set(-1.07, 1.85, 0);
      if (!isGhost) { leafR.castShadow = true; leafR.receiveShadow = true; }
      doorPivotR.add(leafR, barR);
      if (pieceData && pieceData.codeLock && !isGhost) {
        const lock = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.30), new THREE.MeshStandardMaterial({ color: 0x111827 }));
        lock.position.set(1.85, 1.45, 0);
        const led = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.32), new THREE.MeshBasicMaterial({ color: pieceData.pin ? (canAccessPiece(pieceData) ? 0x22c55e : 0xef4444) : 0xfacc15 }));
        led.position.set(1.85, 1.54, 0);
        doorPivot.add(lock, led);
      }
      doorPivot.rotation.y = openDoor ? -Math.PI * 0.48 : 0;
      doorPivotR.rotation.y = openDoor ? Math.PI * 0.48 : 0;
      g.add(doorPivot, doorPivotR);
    }
    g.userData.doorPivot = doorPivot;
    g.userData.doorPivotR = doorPivotR;
    return g;
  }

  function computePieceColliders(p) {
    const S = GRID_STEP, H = 2.95, T = 0.30;
    const ry = (p.rot || 0) * (Math.PI / 2);
    const cols = [];
    if (p.kind === 'foundation' || p.kind === 'tri_foundation') {
      cols.push({ minX: p.x - S / 2, maxX: p.x + S / 2, minY: p.y - 1.5, maxY: p.y + 0.22, minZ: p.z - S / 2, maxZ: p.z + S / 2, walkTop: true });
    } else if (p.kind === 'floor' || p.kind === 'tri_floor') {
      cols.push({ minX: p.x - S / 2, maxX: p.x + S / 2, minY: p.y + H - 0.12, maxY: p.y + H + 0.16, minZ: p.z - S / 2, maxZ: p.z + S / 2, walkTop: true });
    } else if (p.kind === 'wall' || p.kind === 'window' || (p.kind === 'doorway' && p.doorTier > 0 && !p.open)) {
      const sin = Math.sin(ry), cos = Math.cos(ry);
      const off = -S / 2 + T / 2;
      const wx = p.x + off * sin, wz = p.z + off * cos;
      const horiz = Math.abs(cos) > 0.5;
      const hx = horiz ? S / 2 : T / 2, hz = horiz ? T / 2 : S / 2;
      cols.push({ minX: wx - hx, maxX: wx + hx, minY: p.y, maxY: p.y + H, minZ: wz - hz, maxZ: wz + hz });
    } else if (p.kind === 'stairs') {
      cols.push({ minX: p.x - S / 2, maxX: p.x + S / 2, minY: p.y, maxY: p.y + H, minZ: p.z - S / 2, maxZ: p.z + S / 2, isStairs: true, rot: p.rot || 0 });
    } else if (p.kind === 'ext_wall_wood' || p.kind === 'ext_wall_stone') {
      const horiz = Math.abs(Math.cos(ry)) > 0.5;
      const hx = horiz ? 3.02 : 0.42, hz = horiz ? 0.42 : 3.02;
      cols.push({ minX: p.x - hx, maxX: p.x + hx, minY: p.y, maxY: p.y + 4.3, minZ: p.z - hz, maxZ: p.z + hz });
    } else if (p.kind === 'ext_gate_wood' || p.kind === 'ext_gate_stone') {
      const horiz = Math.abs(Math.cos(ry)) > 0.5;
      // Left & Right Heavy Gate Pillars (always solid)
      [-2.58, 2.58].forEach((off) => {
        const px = horiz ? p.x + off : p.x;
        const pz = horiz ? p.z : p.z + off;
        cols.push({ minX: px - 0.48, maxX: px + 0.48, minY: p.y, maxY: p.y + 4.4, minZ: pz - 0.48, maxZ: pz + 0.48 });
      });
      // Center Double Gate Leaves (solid only when closed — opens wide 4.4m drive-through when open!)
      if (!p.open) {
        const hx = horiz ? 2.2 : 0.28, hz = horiz ? 0.28 : 2.2;
        cols.push({ minX: p.x - hx, maxX: p.x + hx, minY: p.y, maxY: p.y + 4.1, minZ: p.z - hz, maxZ: p.z + hz });
      }
    } else if (p.kind === 'tc' || p.kind === 'furnace' || p.kind === 'box' || p.kind === 'wb1' || p.kind === 'wb2' || p.kind === 'wb3' || p.kind === 'eng_wb' || p.kind === 'repair_bench' || p.kind === 'battery' || p.kind === 'windmill' || p.kind === 'solar_panel' || p.kind === 'auto_turret' || p.kind === 'planter_tarp' || p.kind === 'water_pump' || p.kind === 'water_purifier' || p.kind === 'sprinkler') {
      const rx = (p.kind === 'wb1' || p.kind === 'wb2' || p.kind === 'wb3' || p.kind === 'eng_wb' || p.kind === 'repair_bench') ? 1.05 : 0.65;
      cols.push({ minX: p.x - rx, maxX: p.x + rx, minY: p.y, maxY: p.y + 1.4, minZ: p.z - 0.65, maxZ: p.z + 0.65 });
    }
    return cols;
  }

  function upsertWorldPiece(data) {
    if (!data || !data.id) return;
    if (worldPieces[data.id]) buildsGroup.remove(worldPieces[data.id].mesh);
    const mesh = makePieceGeometryGroup(data.kind, data.tier || 0, false, Boolean(data.open), data);
    mesh.position.set(data.x, data.y, data.z);
    mesh.rotation.y = (data.rot || 0) * (Math.PI / 2);
    buildsGroup.add(mesh);
    const rec = Object.assign({}, data, { mesh, doorPivot: mesh.userData.doorPivot, doorPivotR: mesh.userData.doorPivotR });
    if (rec.kind === 'box' && !Array.isArray(rec.slots)) rec.slots = new Array(18).fill(null);
    if (rec.kind === 'tc' && !Array.isArray(rec.slots)) rec.slots = new Array(12).fill(null);
    if (rec.kind === 'furnace') {
      if (!Array.isArray(rec.slots)) rec.slots = new Array(9).fill(null);
      else while (rec.slots.length < 9) rec.slots.push(null);
    }
    if (rec.kind === 'campfire' && !Array.isArray(rec.slots)) rec.slots = new Array(6).fill(null);
    if (rec.kind === 'furnace' || rec.kind === 'campfire') {
      if (rec.lit === undefined) rec.lit = true;
      if (mesh.userData.fireLight) mesh.userData.fireLight.visible = Boolean(rec.lit);
      if (mesh.userData.fireMesh) mesh.userData.fireMesh.visible = Boolean(rec.lit);
    }
    if (rec.kind === 'battery' && rec.charge === undefined) rec.charge = 400; // Starts with 10% factory charge (400 / 4000 rWm)
    if (rec.kind === 'elec_switch' && rec.on === undefined) rec.on = true;
    if (rec.kind === 'auto_turret') {
      if (!Array.isArray(rec.slots)) rec.slots = new Array(7).fill(null);
      else while (rec.slots.length < 7) rec.slots.push(null);
      if (!Array.isArray(rec.auth)) rec.auth = rec.ownerId ? [rec.ownerId] : [];
      rec.fireCd = 0; rec.scanPhase = Math.random() * 6.28;
      refreshTurretGunVisual(rec);
    }
    if (rec.kind === 'planter_tarp') {
      if (!Array.isArray(rec.plants)) rec.plants = [null, null, null, null];
      if (rec.moisture === undefined) rec.moisture = 15;
      refreshPlanterVisual(rec);
    }
    if (rec.kind === 'water_purifier' && rec.freshWater === undefined) rec.freshWater = 0;
    if (ELECTRIC_KINDS.has(rec.kind)) { rec.powerIn = rec.powerIn || 0; rec.powerOut = rec.powerOut || 0; }
    rec.colliders = computePieceColliders(rec);
    worldPieces[data.id] = rec;
    rebuildAllWireMeshes();
    // Refresh open container if we are viewing this piece!
    if (state.invOpen && state.activeContainer && state.activeContainer.type === 'piece' && state.activeContainer.obj.id === data.id) {
      state.activeContainer.obj = rec;
      state.activeContainer.slots = rec.slots;
      renderInventoryUI();
    }
  }

  function removeWorldPiece(id) {
    const p = worldPieces[id];
    if (!p) return;
    buildsGroup.remove(p.mesh);
    delete worldPieces[id];
    // Clean any electric wires connected to the destroyed device!
    Object.values(worldWires).forEach((w) => {
      if (w.fromId === id || w.toId === id) { removeWorldWire(w.id); pub(`wire/${w.id}`, '', true); }
    });
  }

  // ==================== AUTHENTIC RUST ELECTRICITY SYSTEM (WIRES, WINDMILLS, BATTERIES, SPLITTERS, SWITCHES, LAMPS!) ====================
  const worldWires = {};
  let wireDraftFromId = null;
  const wireDraftGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  const wireDraftLine = new THREE.Line(wireDraftGeo, new THREE.LineBasicMaterial({ color: 0xfacc15 }));
  wireDraftLine.visible = false;
  wiresGroup.add(wireDraftLine);

  function getElecPortPos(p, isOutput = true) {
    if (!p) return new THREE.Vector3();
    if (p.kind === 'windmill') return new THREE.Vector3(p.x, p.y + 1.15, p.z);
    if (p.kind === 'solar_panel') return new THREE.Vector3(p.x, p.y + 0.72, p.z);
    if (p.kind === 'water_pump') return new THREE.Vector3(p.x + 0.28, p.y + 1.38, p.z);
    if (p.kind === 'water_purifier') return new THREE.Vector3(p.x + (isOutput ? 0.36 : -0.34), p.y + 1.10, p.z);
    if (p.kind === 'sprinkler') return new THREE.Vector3(p.x, p.y + 0.95, p.z);
    if (p.kind === 'battery')  return new THREE.Vector3(p.x + (isOutput ? 0.34 : -0.34), p.y + 1.12, p.z);
    if (p.kind === 'splitter') return new THREE.Vector3(p.x, p.y + (isOutput ? 0.90 : 1.40), p.z);
    if (p.kind === 'elec_switch') return new THREE.Vector3(p.x, p.y + (isOutput ? 0.96 : 1.42), p.z);
    if (p.kind === 'ceiling_light') return new THREE.Vector3(p.x, p.y + 2.38, p.z);
    if (p.kind === 'auto_turret') return new THREE.Vector3(p.x, p.y + 0.72, p.z);
    return new THREE.Vector3(p.x, p.y + 1.0, p.z);
  }

  function getMaxOutputs(kind) {
    if (kind === 'splitter') return 3;
    if (kind === 'water_pump' || kind === 'water_purifier') return 3;
    if (kind === 'windmill' || kind === 'solar_panel' || kind === 'battery' || kind === 'elec_switch' || kind === 'ceiling_light') return 1;
    return 0;
  }
  function canAcceptInput(kind) {
    return kind === 'battery' || kind === 'splitter' || kind === 'elec_switch' || kind === 'ceiling_light' || kind === 'auto_turret' || kind === 'water_purifier' || kind === 'sprinkler';
  }

  function getAmmoVariants(baseId) {
    if (!baseId) return [];
    return [baseId, baseId + '_hv', baseId + '_inc', baseId + '_exp'].filter((id) => ITEMS[id]);
  }
  function getActiveAmmoId(weaponItem) {
    if (!weaponItem || !weaponItem.ammoType) return null;
    const base = weaponItem.ammoType;
    const chosen = state.ammoChoice[base] || base;
    if (countItem(chosen) > 0) return chosen;
    const variants = getAmmoVariants(base);
    for (const v of variants) { if (countItem(v) > 0) { state.ammoChoice[base] = v; return v; } }
    return chosen;
  }
  function ensureSlotAmmo(slotObj) {
    if (!slotObj) return 0;
    const it = ITEMS[slotObj.id];
    if (!it || !it.mag || it.id === 'bow') return 0;
    if (slotObj.ammo === undefined) {
      slotObj.ammo = it.mag;
      slotObj.ammoId = it.ammoType || null;
    }
    return slotObj.ammo;
  }
  function cancelReload() {
    if (!state.reloading) return;
    state.reloading = false;
    state.reloadT = 0;
    state.reloadDur = 0;
    state.reloadSlot = -1;
    state.reloadTargetAmmo = null;
    state.reloadBoltPlayed = false;
    updateHUD();
  }
  function startReload(forceAmmoId = null) {
    if (state.reloading || state.phase !== 'playing' || state.modalOpen) return false;
    const slotObj = state.hotbar[state.curSlot];
    const it = slotObj ? ITEMS[slotObj.id] : null;
    if (!it || !it.mag || it.id === 'bow') return false;
    ensureSlotAmmo(slotObj);
    const targetAmmo = forceAmmoId || getActiveAmmoId(it) || it.ammoType;
    const changingType = Boolean(slotObj.ammoId && targetAmmo && slotObj.ammoId !== targetAmmo && slotObj.ammo > 0);
    if (!changingType && slotObj.ammo >= it.mag) {
      addToast(`🔫 Магазин уже полный (${slotObj.ammo}/${it.mag})`, '');
      return false;
    }
    const reserve = countItem(targetAmmo);
    if (reserve <= 0) {
      sfx.emptyClick();
      addToast(`Нет патронов в запасе (${ITEMS[targetAmmo]?.name || targetAmmo})! Скрафтите в Tab или смените тип [T]`, 'red', targetAmmo);
      return false;
    }
    if (changingType) {
      addItem(slotObj.ammoId, slotObj.ammo, false);
      slotObj.ammo = 0;
      slotObj.ammoId = targetAmmo;
    }
    state.reloading = true;
    state.reloadDur = it.reloadT || 2.4;
    state.reloadT = state.reloadDur;
    state.reloadSlot = state.curSlot;
    state.reloadTargetAmmo = targetAmmo;
    state.reloadBoltPlayed = false;
    state.aiming = false;
    sfx.play('clipin', 0.65);
    updateHUD();
    return true;
  }
  function cycleWeaponAmmoType() {
    const slotObj = state.hotbar[state.curSlot];
    const it = slotObj ? ITEMS[slotObj.id] : null;
    if (!it || !it.ammoType) return false;
    const base = it.ammoType;
    const variants = getAmmoVariants(base);
    const owned = variants.filter((v) => countItem(v) > 0);
    if (owned.length <= 1) {
      const cur = owned[0] || base;
      addToast(`🔫 Патроны: ${ITEMS[cur]?.name || cur} (${countItem(cur)} шт.) — скрафтите HV / Зажигательные / Разрывные!`, '', cur);
      return true;
    }
    const cur = getActiveAmmoId(it);
    const next = owned[(owned.indexOf(cur) + 1) % owned.length];
    state.ammoChoice[base] = next;
    cancelReload();
    addToast(`🔄 Выбран тип патронов: ${ITEMS[next].name} — перезарядка...`, 'green', next);
    startReload(next);
    updateHUD();
    return true;
  }

  // Visually mounts ANY firearm placed in Slot 0 right onto the 3D Auto Turret's rotating head!
  function refreshTurretGunVisual(turret) {
    const mount = turret?.mesh?.userData?.turretGunMount;
    if (!mount) return;
    while (mount.children.length) mount.remove(mount.children[0]);
    const gunSlot = Array.isArray(turret.slots) ? turret.slots[0] : null;
    const gunIt = gunSlot ? ITEMS[gunSlot.id] : null;
    if (!gunIt || gunIt.cat !== 'weapon' || !gunIt.mag || gunIt.id === 'bow') {
      const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.25, 8), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7 }));
      stub.rotation.x = Math.PI / 2; stub.position.z = 0.05;
      mount.add(stub);
      return;
    }
    if (gunIt.glb && loadedModels[gunIt.glb]) {
      const gm = loadedModels[gunIt.glb].scene.clone(true);
      gm.scale.setScalar((gunIt.vmScale || 0.8) * 1.15);
      gm.rotation.y = (gunIt.vmRotY || 0) + Math.PI;
      gm.position.set(0, -0.02, 0.22);
      gm.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.frustumCulled = false; } });
      mount.add(gm);
    } else {
      if (gunIt.glb) ensureModel(gunIt.glb, () => refreshTurretGunVisual(turret));
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.75, 10), new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.82, roughness: 0.28 }));
      barrel.rotation.x = Math.PI / 2; barrel.position.z = 0.34;
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.42), new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7 }));
      body.position.z = 0.10;
      mount.add(barrel, body);
    }
  }

  function getTurretAmmoSlot(turret, gunIt) {
    if (!turret || !Array.isArray(turret.slots) || !gunIt || !gunIt.ammoType) return -1;
    const base = gunIt.ammoType;
    for (let i = 1; i < turret.slots.length; i++) {
      const s = turret.slots[i];
      if (s && s.qty > 0 && ITEMS[s.id]?.ammoBase === base) return i;
    }
    return -1;
  }

  function applyDoorVisual(p) {
    if (!p || !p.doorPivot) return;
    if (p.kind === 'ext_gate_wood' || p.kind === 'ext_gate_stone') {
      p.doorPivot.rotation.y = p.open ? -Math.PI * 0.48 : 0;
      if (p.doorPivotR) p.doorPivotR.rotation.y = p.open ? Math.PI * 0.48 : 0;
      return;
    }
    if (p.doorTier === 4) {
      p.doorPivot.rotation.y = 0;
      p.doorPivot.position.y = p.open ? 2.02 : 0;
      p.doorPivot.scale.y = p.open ? 0.12 : 1.0;
    } else {
      p.doorPivot.position.y = 0;
      p.doorPivot.scale.y = 1.0;
      p.doorPivot.rotation.y = p.open ? -Math.PI * 0.48 : 0;
    }
  }

  function isPlayerInTeam(playerId, playerTeamId, teamId) {
    if (!teamId) return false;
    if (playerTeamId && playerTeamId === teamId) return true;
    const t = teams[teamId];
    return Boolean(t && t.members && t.members[playerId]);
  }

  function isTurretFriendly(turret, playerId, playerTeamId) {
    if (!turret) return false;
    if (playerId === turret.ownerId) return true;
    if (Array.isArray(turret.auth) && turret.auth.includes(playerId)) return true;
    if (turret.teamId && isPlayerInTeam(playerId, playerTeamId, turret.teamId)) return true;
    // Also protect teammates of the turret's owner even if turret was placed before joining team!
    if (turret.ownerId === myId && state.teamId && isPlayerInTeam(playerId, playerTeamId, state.teamId)) return true;
    for (const tm of Object.values(teams)) {
      if (tm && tm.members && tm.members[turret.ownerId] && tm.members[playerId]) return true;
    }
    return false;
  }

  function syncMyTeamOnPieces() {
    if (!state.teamId) return;
    Object.values(worldPieces).forEach((p) => {
      if (p.ownerId === myId && p.teamId !== state.teamId) {
        p.teamId = state.teamId;
        pub(`build/${p.id}`, cleanPieceForNet(p), true);
      }
    });
  }

  function updateAutoTurrets(dt) {
    Object.values(worldPieces).forEach((p) => {
      if (p.kind !== 'auto_turret' || !p.mesh) return;
      const ud = p.mesh.userData || {};
      const powered = (p.powerIn || 0) >= 10;
      const gunSlot = Array.isArray(p.slots) ? p.slots[0] : null;
      const gunIt = (gunSlot && ITEMS[gunSlot.id]?.cat === 'weapon' && ITEMS[gunSlot.id]?.mag && ITEMS[gunSlot.id].id !== 'bow') ? ITEMS[gunSlot.id] : null;
      const ammoIdx = gunIt ? getTurretAmmoSlot(p, gunIt) : -1;
      const armed = powered && Boolean(gunIt) && ammoIdx >= 0;

      if (ud.turretLedMat) ud.turretLedMat.color.setHex(!powered ? 0x64748b : (armed ? 0x22c55e : 0xf59e0b));
      if (ud.turretLaser) ud.turretLaser.visible = armed;

      if (!powered) {
        if (ud.turretHead) ud.turretHead.rotation.x = 0.35;
        return;
      }
      if (ud.turretHead) ud.turretHead.rotation.x = 0;

      let target = null, bestD = 28;
      if (armed) {
        for (const sc of scientists) {
          if (!sc.alive) continue;
          const d = Math.hypot(sc.x - p.x, sc.z - p.z);
          if (d < bestD && Math.abs(sc.y - p.y) < 12 && hasLineOfSight(p.x, p.y + 1.15, p.z, sc.x, sc.y + 1.1, sc.z)) {
            bestD = d; target = { type: 'sci', obj: sc, x: sc.x, y: sc.y + 1.1, z: sc.z };
          }
        }
        if (!target) {
          Object.values(remotePlayers).forEach((rp) => {
            if (!rp.alive) return;
            if (isTurretFriendly(p, rp.id, rp.teamId)) return; // 100% NEVER shoots teammates!
            const d = Math.hypot(rp.x - p.x, rp.z - p.z);
            if (d < bestD && Math.abs(rp.y - p.y) < 12 && hasLineOfSight(p.x, p.y + 1.15, p.z, rp.x, rp.y + 1.1, rp.z)) {
              bestD = d; target = { type: 'player', obj: rp, x: rp.x, y: rp.y + 1.1, z: rp.z };
            }
          });
        }
      }

      if (target && ud.turretHead) {
        if (ud.turretLaserMat) ud.turretLaserMat.color.setHex(0xef4444);
        const dx = target.x - p.x, dz = target.z - p.z;
        const worldYaw = Math.atan2(dx, dz);
        const baseRot = (p.rot || 0) * (Math.PI / 2);
        ud.turretHead.rotation.y = worldYaw - baseRot;

        p.fireCd = Math.max(0, (p.fireCd || 0) - dt);
        if (p.fireCd <= 0) {
          p.fireCd = Math.max(0.14, (gunIt.rate || 0.25) * 1.15);
          const ammoSlot = p.slots[ammoIdx];
          const ammoIt = ITEMS[ammoSlot.id];
          ammoSlot.qty--;
          if (ammoSlot.qty <= 0) p.slots[ammoIdx] = null;

          const dmg = Math.round((gunIt.dmg || 25) * (gunIt.pellets ? 2.4 : 1.0) * (ammoIt?.dmgMult || 1.0));
          const tCol = ammoIt?.explosive ? 0xef4444 : (ammoIt?.burn ? 0xf97316 : (ammoIt?.ammoMod === 'hv' ? 0x38bdf8 : 0xfde047));
          spawnTracer(p.x, p.y + 1.12, p.z, target.x, target.y, target.z, tCol);
          const distToMe = Math.hypot(p.x - state.pos.x, p.z - state.pos.z);
          if (distToMe < 55) {
            if (ammoIt?.explosive) sfx.play('explode', Math.max(0.12, 0.55 / (1 + distToMe * 0.04)));
            else sfx.shoot(gunIt.sfx || 'ak47', distToMe);
          }
          if (ammoIt?.explosive) spawnHitSpark(target.x, target.y, target.z, 0xf97316, 0.55);
          else if (ammoIt?.burn) spawnHitSpark(target.x, target.y, target.z, 0xfb923c, 0.32);

          if (target.type === 'sci') {
            damageScientist(target.obj, dmg, false);
          } else if (target.type === 'player' && p.ownerId === myId) {
            pub('hit', { victim: target.obj.id, dmg, killerName: `🤖 Автотурель (${save.name})`, melee: false });
          }
          if (p.ownerId === myId) pub(`build/${p.id}`, cleanPieceForNet(p), true);
          if (state.invOpen && state.activeContainer?.type === 'piece' && state.activeContainer.obj.id === p.id) renderInventoryUI();
        }
      } else if (ud.turretHead) {
        if (ud.turretLaserMat) ud.turretLaserMat.color.setHex(0x22c55e);
        p.scanPhase = (p.scanPhase || 0) + dt * 0.85;
        ud.turretHead.rotation.y = Math.sin(p.scanPhase) * 1.25;
      }
    });
  }

  function buildWireMesh(w) {
    if (w.mesh) { wiresGroup.remove(w.mesh); w.mesh.geometry.dispose(); w.mesh = null; }
    const a = worldPieces[w.fromId], b = worldPieces[w.toId];
    if (!a || !b) return;
    const p0 = getElecPortPos(a, true);
    const p1 = getElecPortPos(b, false);
    const mid = p0.clone().add(p1).multiplyScalar(0.5);
    const dist = p0.distanceTo(p1);
    mid.y -= Math.min(1.4, dist * 0.14); // Natural Rust cable sag!
    const curve = new THREE.QuadraticBezierCurve3(p0, mid, p1);
    const isHose = WATER_KINDS.has(a.kind) || WATER_KINDS.has(b.kind);
    const geo = new THREE.TubeGeometry(curve, 16, isHose ? 0.044 : 0.026, 7, false);
    const mat = new THREE.MeshBasicMaterial({ color: isHose ? (w.powered ? 0x38bdf8 : 0x0369a1) : (w.powered ? 0xfacc15 : 0x475569) });
    const mesh = new THREE.Mesh(geo, mat);
    wiresGroup.add(mesh);
    w.mesh = mesh; w.mat = mat;
  }

  function upsertWorldWire(data) {
    if (!data || !data.id || !data.fromId || !data.toId) return;
    if (worldWires[data.id]) {
      if (worldWires[data.id].mesh) wiresGroup.remove(worldWires[data.id].mesh);
    }
    const w = { id: data.id, fromId: data.fromId, toId: data.toId, powered: false, mesh: null, mat: null };
    worldWires[data.id] = w;
    buildWireMesh(w);
  }

  function removeWorldWire(id) {
    const w = worldWires[id];
    if (!w) return;
    if (w.mesh) { wiresGroup.remove(w.mesh); w.mesh.geometry.dispose(); }
    delete worldWires[id];
  }

  function rebuildAllWireMeshes() {
    Object.values(worldWires).forEach((w) => buildWireMesh(w));
  }

  function getAimedElectricPiece(maxDist = 9.0, mode = 'all') {
    const o = camera.position;
    const d = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    let best = null, bestD = maxDist;
    Object.values(worldPieces).forEach((p) => {
      if (!ELECTRIC_KINDS.has(p.kind)) return;
      if (mode === 'water' && !WATER_KINDS.has(p.kind)) return;
      if (mode === 'elec' && WATER_KINDS.has(p.kind)) return;
      const cy = p.kind === 'ceiling_light' ? p.y + 2.1 : (p.kind === 'windmill' ? p.y + 1.5 : p.y + 0.9);
      const vx = p.x - o.x, vy = cy - o.y, vz = p.z - o.z;
      const proj = vx * d.x + vy * d.y + vz * d.z;
      if (proj < 0.25 || proj > bestD) return;
      const perp = Math.hypot(vx - d.x * proj, vy - d.y * proj, vz - d.z * proj);
      const rad = p.kind === 'windmill' ? 1.5 : 1.05;
      if (perp < rad) { bestD = proj; best = p; }
    });
    return best;
  }

  let elecTickAcc = 0;
  function simulateElectricity(dt, now, sunEl = 0.6) {
    // Smoothly spin all Windmill 3D rotors every frame!
    const windGust = 0.85 + Math.sin(now * 0.00055) * 0.20 + Math.cos(now * 0.0013) * 0.08;
    Object.values(worldPieces).forEach((p) => {
      if (p.kind === 'windmill' && p.mesh?.userData?.rotor) {
        const hBonus = Math.min(1.5, Math.max(0.7, 0.75 + p.y * 0.04));
        p.mesh.userData.rotor.rotation.z -= dt * 2.4 * windGust * hBonus;
      }
    });

    elecTickAcc += dt;
    if (elecTickAcc < 0.25) return;
    const stepDt = elecTickAcc;
    elecTickAcc = 0;

    const pieces = Object.values(worldPieces).filter((p) => ELECTRIC_KINDS.has(p.kind));
    if (!pieces.length) return;
    const wires = Object.values(worldWires).filter((w) => worldPieces[w.fromId] && worldPieces[w.toId]);
    const outMap = {};
    wires.forEach((w) => {
      w.powered = false;
      if (!outMap[w.fromId]) outMap[w.fromId] = [];
      outMap[w.fromId].push(w);
    });

    pieces.forEach((p) => {
      p.powerIn = 0;
      p.powerOut = 0;
      if (p.kind === 'windmill') {
        p.powerOut = Math.round((54 + Math.min(48, Math.max(0, p.y) * 2.4)) * windGust);
      } else if (p.kind === 'solar_panel') {
        // Authentic Rust Solar Panel: generates up to 20 rW during daytime, 0 rW at night!
        p.powerOut = sunEl > 0.02 ? Math.min(20, Math.round(7 + Math.min(1, sunEl * 1.45) * 13)) : 0;
      }
    });

    // Helper: BFS power propagation from a set of source nodes!
    const propagateFrom = (sources, depthLimit = 12) => {
      const q = [...sources];
      let steps = 0;
      while (q.length && steps++ < 96) {
        const src = q.shift();
        const outs = outMap[src.id] || [];
        if (!outs.length) continue;
        let emit = 0;
        if (src.kind === 'windmill' || src.kind === 'solar_panel') emit = src.powerOut;
        else if (src.kind === 'battery') emit = src.powerOut;
        else if (src.kind === 'splitter') emit = src.powerIn;
        else if (src.kind === 'elec_switch') emit = (src.on !== false && src.powerIn >= 1) ? (src.powerIn - 1) : 0;
        else if (src.kind === 'ceiling_light') emit = src.powerIn >= 2 ? (src.powerIn - 2) : 0;
        if (emit <= 0) continue;

        const share = src.kind === 'splitter' ? Math.floor(emit / outs.length) : emit;
        if (share <= 0) continue;
        outs.forEach((w) => {
          const dst = worldPieces[w.toId];
          if (!dst) return;
          w.powered = true;
          if (dst.kind === 'battery') {
            dst.powerIn += share;
          } else {
            const prev = dst.powerIn;
            dst.powerIn = Math.max(dst.powerIn, share);
            if (dst.powerIn > prev && depthLimit > 0) q.push(dst);
          }
        });
      }
    };

    // Pass 1: Propagate live Windmill & Solar Panel energy into Batteries & directly connected devices
    const generators = pieces.filter((p) => p.kind === 'windmill' || p.kind === 'solar_panel');
    propagateFrom(generators);

    // Pass 2: Charge Batteries (80% efficiency like original Rust!) & emit stored power up to 100 rW!
    const batteries = pieces.filter((p) => p.kind === 'battery');
    batteries.forEach((bat) => {
      if (bat.charge === undefined) bat.charge = 400;
      const maxCharge = 4000; // 4000 rWm
      if (bat.powerIn > 0) {
        bat.charge = Math.min(maxCharge, bat.charge + bat.powerIn * 0.80 * (stepDt / 60) * 6); // brisk readable Rust charge rate!
      }
      const hasOut = (outMap[bat.id] || []).length > 0;
      if (hasOut && bat.charge > 0.5) {
        bat.powerOut = Math.min(100, Math.max(10, Math.round(bat.charge)));
        // Drain battery only when downstream output is connected
        bat.charge = Math.max(0, bat.charge - (stepDt / 60) * 18);
      } else {
        bat.powerOut = 0;
      }
    });
    propagateFrom(batteries);

    // Apply visual state to every electric device & wire!
    pieces.forEach((p) => {
      const ud = p.mesh?.userData || {};
      if (p.kind === 'ceiling_light') {
        const lit = p.powerIn >= 2;
        p.lit = lit;
        if (ud.lampLight) ud.lampLight.intensity = lit ? 3.2 : 0;
        if (ud.bulbMat) {
          ud.bulbMat.color.setHex(lit ? 0xfff8dc : 0x94a3b8);
          ud.bulbMat.emissive.setHex(lit ? 0xffd56b : 0x000000);
          ud.bulbMat.emissiveIntensity = lit ? 1.8 : 0;
        }
      } else if (p.kind === 'elec_switch') {
        const on = p.on !== false;
        if (ud.swLedMat) ud.swLedMat.color.setHex(on ? (p.powerIn > 0 ? 0x4ade80 : 0xfacc15) : 0xef4444);
        if (ud.lever) ud.lever.rotation.x = on ? -0.35 : 0.35;
      } else if (p.kind === 'splitter') {
        if (ud.splLedMat) ud.splLedMat.color.setHex(p.powerIn > 0 ? 0x4ade80 : 0x64748b);
      } else if (p.kind === 'battery') {
        const pct = Math.round(((p.charge || 0) / 4000) * 100);
        if (ud.batLedMat) ud.batLedMat.color.setHex(pct > 25 ? 0x4ade80 : (pct > 5 ? 0xf59e0b : 0xef4444));
      } else if (p.kind === 'solar_panel') {
        if (ud.solLedMat) ud.solLedMat.color.setHex(p.powerOut > 0 ? 0x4ade80 : 0x475569);
      }
    });
    wires.forEach((w) => {
      const isWaterHose = WATER_KINDS.has(worldPieces[w.fromId]?.kind) || WATER_KINDS.has(worldPieces[w.toId]?.kind);
      if (w.mat) w.mat.color.setHex(isWaterHose ? (w.powered ? 0x38bdf8 : 0x0c4a6e) : (w.powered ? 0x4ade80 : 0x475569));
    });
  }

  // ==================== RUST FARMING ENGINE (PUMPS -> PURIFIERS -> SPRINKLERS -> TARP PLANTERS -> CROPS!) ====================
  const PLANTER_OFFSETS = [[-0.54, -0.54], [0.54, -0.54], [-0.54, 0.54], [0.54, 0.54]];
  function refreshPlanterVisual(p) {
    const grp = p?.mesh?.userData?.cropsGrp;
    if (!grp) return;
    while (grp.children.length) grp.remove(grp.children[0]);
    const stM = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.8 });
    const leafM = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.78 });
    const cornM = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });
    const milM = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.60 });
    const pmpM = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.52 });
    const plants = p.plants || [];
    for (let i = 0; i < 4; i++) {
      const pl = plants[i];
      if (!pl) continue;
      const [ox, oz] = PLANTER_OFFSETS[i];
      const sc = 0.25 + (Math.min(100, pl.growth || 0) / 100) * 0.85;
      const cg = new THREE.Group();
      cg.position.set(ox, 0, oz);
      if (pl.crop === 'corn') {
        const st = new THREE.Mesh(new THREE.CylinderGeometry(0.032 * sc, 0.05 * sc, 1.45 * sc, 6), stM);
        st.position.y = 0.72 * sc; cg.add(st);
        if (pl.growth >= 45) {
          const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.068 * sc, 0.24 * sc, 4, 7), cornM);
          ear.position.set(0.08 * sc, 0.88 * sc, 0); ear.rotation.z = -0.35; cg.add(ear);
        }
      } else if (pl.crop === 'millet') {
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * Math.PI * 2;
          const st = new THREE.Mesh(new THREE.CylinderGeometry(0.02 * sc, 0.028 * sc, 1.05 * sc, 5), stM);
          st.position.set(Math.cos(a) * 0.14, 0.52 * sc, Math.sin(a) * 0.14); cg.add(st);
          if (pl.growth >= 45) {
            const hd = new THREE.Mesh(new THREE.CapsuleGeometry(0.05 * sc, 0.20 * sc, 4, 6), milM);
            hd.position.set(Math.cos(a) * 0.18, 0.98 * sc, Math.sin(a) * 0.18); cg.add(hd);
          }
        }
      } else {
        const lf = new THREE.Mesh(new THREE.BoxGeometry(0.45 * sc, 0.05, 0.45 * sc), leafM);
        lf.position.y = 0.04; cg.add(lf);
        if (pl.growth >= 35) {
          const pm = new THREE.Mesh(new THREE.SphereGeometry(0.28 * sc, 9, 7), pmpM);
          pm.scale.set(1.15, 0.78, 1.15); pm.position.y = 0.22 * sc; cg.add(pm);
        }
      }
      if (pl.growth >= 100) {
        const star = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), new THREE.MeshBasicMaterial({ color: 0x4ade80 }));
        star.position.y = pl.crop === 'pumpkin' ? 0.55 : 1.52; cg.add(star);
      }
      grp.add(cg);
    }
    if (p.mesh?.userData?.soilMat) {
      p.mesh.userData.soilMat.color.setHex((p.moisture || 0) >= 35 ? 0x291509 : 0x5c3a21);
    }
  }

  let farmTickAcc = 0;
  function simulateFarming(dt, now) {
    const allPieces = Object.values(worldPieces);
    // Spin active water pumps & sprinklers smoothly every frame!
    for (let i = 0; i < allPieces.length; i++) {
      const p = allPieces[i];
      if (p.kind === 'water_pump' && p.mesh?.userData?.pumpRotor) p.mesh.userData.pumpRotor.rotation.x += dt * 7.5;
      if (p.kind === 'sprinkler' && p.mesh?.userData?.sprHead && p.waterActive) {
        p.mesh.userData.sprHead.rotation.y += dt * 6.5;
        if (p.mesh.userData.sprayGrp) {
          p.mesh.userData.sprayGrp.visible = true;
          p.mesh.userData.sprayGrp.rotation.y += dt * 5.2;
          p.mesh.userData.sprayGrp.position.y = 1.52 + Math.sin(now * 0.025) * 0.08;
        }
      } else if (p.kind === 'sprinkler' && p.mesh?.userData?.sprayGrp) {
        p.mesh.userData.sprayGrp.visible = false;
      }
    }

    farmTickAcc += dt;
    if (farmTickAcc < 0.5) return;
    const fdt = farmTickAcc;
    farmTickAcc = 0;

    const pumps = allPieces.filter((p) => p.kind === 'water_pump');
    const purifiers = allPieces.filter((p) => p.kind === 'water_purifier');
    const sprinklers = allPieces.filter((p) => p.kind === 'sprinkler');
    const planters = allPieces.filter((p) => p.kind === 'planter_tarp');
    const wires = Object.values(worldWires);

    const hasLink = (srcId, dstId) => wires.some((w) => w.fromId === srcId && w.toId === dstId);

    pumps.forEach((pm) => { pm.waterOut = 30; });
    purifiers.forEach((pr) => {
      const gotSalt = pumps.some((pm) => hasLink(pm.id, pr.id));
      pr.waterIn = gotSalt ? 30 : 0;
      if (gotSalt) {
        pr.freshWater = Math.min(1000, (pr.freshWater || 0) + fdt * 28);
        pr.freshWaterOut = 30;
        wires.forEach((w) => { if (w.toId === pr.id && worldPieces[w.fromId]?.kind === 'water_pump') w.powered = true; });
      } else {
        pr.freshWaterOut = (pr.freshWater || 0) > 10 ? 15 : 0;
      }
    });
    sprinklers.forEach((sp) => {
      const fed = purifiers.some((pr) => pr.freshWaterOut > 0 && hasLink(pr.id, sp.id));
      sp.waterActive = fed;
      if (fed) {
        wires.forEach((w) => { if (w.toId === sp.id && worldPieces[w.fromId]?.kind === 'water_purifier') w.powered = true; });
      }
    });

    planters.forEach((pl) => {
      if (!Array.isArray(pl.plants)) pl.plants = [null, null, null, null];
      const watered = sprinklers.some((sp) => sp.waterActive && Math.hypot(sp.x - pl.x, sp.z - pl.z) <= 11.5);
      pl.moisture = Math.max(0, Math.min(100, (pl.moisture || 0) + (watered ? fdt * 12 : -fdt * 0.45)));
      const rate = pl.moisture >= 50 ? 2.6 : (pl.moisture >= 20 ? 1.4 : 0.45);
      let changed = false;
      for (let i = 0; i < 4; i++) {
        const c = pl.plants[i];
        if (!c || c.growth >= 100) continue;
        const prevStage = Math.floor(c.growth / 25);
        c.growth = Math.min(100, c.growth + fdt * rate);
        if (Math.floor(c.growth / 25) !== prevStage || c.growth >= 100) changed = true;
      }
      if (changed) refreshPlanterVisual(pl);
    });
  }

  function canAccessPiece(p) {
    if (!p) return false;
    if (p.ownerId === myId) return true;
    if (state.teamId && p.teamId && p.teamId === state.teamId) return true;
    if (Array.isArray(p.auth) && p.auth.includes(myId)) return true;
    if (!p.codeLock && p.kind === 'box') return true;
    return false;
  }

  function cleanPieceForNet(p) {
    const out = { id: p.id, kind: p.kind, x: p.x, y: p.y, z: p.z, rot: p.rot, tier: p.tier, hp: p.hp, maxHp: p.maxHp, ownerId: p.ownerId, teamId: p.teamId, open: p.open };
    if (p.slots) out.slots = p.slots;
    if (p.lit !== undefined) out.lit = p.lit;
    if (p.on !== undefined) out.on = p.on;
    if (p.charge !== undefined) out.charge = Math.round(p.charge);
    if (p.auth) out.auth = p.auth;
    if (p.codeLock) { out.codeLock = true; out.pin = p.pin || null; out.auth = p.auth || []; }
    if (p.doorTier !== undefined) { out.doorTier = p.doorTier; out.doorHp = p.doorHp || 0; out.doorMaxHp = p.doorMaxHp || 0; }
    if (p.winTier !== undefined) { out.winTier = p.winTier; out.winHp = p.winHp || 0; out.winMaxHp = p.winMaxHp || 0; }
    if (p.plants) out.plants = p.plants;
    if (p.moisture !== undefined) out.moisture = Math.round(p.moisture);
    return out;
  }

  function openCodeLockModal(piece, mode = 'enter') {
    state.modalOpen = true; state.invOpen = false; state.mapOpen = false;
    if (document.pointerLockElement) document.exitPointerLock();
    let entered = '';
    const isSet = mode === 'set';
    const draw = () => {
      showModal(`
        <div class="m-head">
          <div class="logo" style="font-size:21px;">🔐 КОДОВЫЙ ЗАМОК</div>
          <button type="button" class="btn sec sm" id="kp-close">✕ Отмена</button>
        </div>
        <div style="font-size:12.5px;color:#cbd5e1;text-align:center;">
          ${isSet ? 'Задайте <b>4-значный PIN-код</b> для двери/сундука (друзья смогут открыть по коду):' : 'Введите <b>4-значный PIN-код</b> для доступа (неверный код бьёт током!):'}
        </div>
        <div class="keypad-disp">${entered.padEnd(4, '•')}</div>
        <div class="keypad-grid">
          ${[1,2,3,4,5,6,7,8,9,'C',0,'OK'].map((k) => `<button type="button" class="kp-btn ${k === 'OK' ? 'ok' : (k === 'C' ? 'clr' : '')}" data-kp="${k}">${k}</button>`).join('')}
        </div>
      `, true);
      document.getElementById('kp-close').onclick = () => closeModal();
      modalBox.querySelectorAll('[data-kp]').forEach((b) => {
        b.onclick = () => {
          const v = b.dataset.kp;
          if (v === 'C') { entered = ''; sfx.equip(); draw(); }
          else if (v === 'OK') {
            if (entered.length !== 4) { addToast('Введите ровно 4 цифры!', 'red'); return; }
            if (isSet) {
              piece.codeLock = true;
              piece.pin = entered;
              piece.auth = Array.from(new Set([...(piece.auth || []), myId]));
              const clean = cleanPieceForNet(piece);
              upsertWorldPiece(clean);
              pub(`build/${piece.id}`, clean, true);
              sfx.buy();
              addToast(`🔐 Кодовый замок установлен! PIN: ${entered}`, 'green', 'codelock');
              closeModal();
            } else {
              if (entered === piece.pin) {
                piece.auth = Array.from(new Set([...(piece.auth || []), myId]));
                const clean = cleanPieceForNet(piece);
                upsertWorldPiece(clean);
                pub(`build/${piece.id}`, clean, true);
                sfx.buy();
                addToast('🔓 Код верный! Доступ к замку открыт!', 'green', 'codelock');
                closeModal();
              } else {
                sfx.geiger();
                addToast('⚡ Неверный PIN-код! Удар током -5 HP!', 'red');
                takeLocalDamage(5, 'Кодовый замок', 'rad');
                entered = ''; draw();
              }
            }
          } else if (entered.length < 4) {
            entered += v; sfx.equip(); draw();
          }
        };
      });
    };
    draw();
  }

  function updateBuildGhost() {
    while (ghostGroup.children.length) ghostGroup.remove(ghostGroup.children[0]);
    ghostSnap = null;
    const item = getCurItem();
    const buildBar = document.getElementById('build-bar');
    if (!item || (item.id !== 'plan' && !item.placeKind && item.cat !== 'door' && item.cat !== 'window_item') || state.phase !== 'playing') {
      buildBar.classList.add('hidden');
      return;
    }
    // Separate Craftable Window Ghost snapped cleanly into an aimed Window Wall Frame!
    if (item.cat === 'window_item') {
      const tgt = getAimedPiece(5.5);
      const validWin = tgt && tgt.kind === 'window' && (!tgt.winTier || (canAccessPiece(tgt) && item.winTier > tgt.winTier));
      if (tgt && tgt.kind === 'window') {
        const wm = new THREE.Mesh(new THREE.BoxGeometry(1.28, 1.11, 0.14), validWin ? ghostMatOk : ghostMatNo);
        const ry = (tgt.rot || 0) * (Math.PI / 2);
        const off = -GRID_STEP / 2 + 0.13;
        wm.position.set(tgt.x + off * Math.sin(ry), tgt.y + 1.675, tgt.z + off * Math.cos(ry));
        wm.rotation.y = ry;
        ghostGroup.add(wm);
      }
      buildBar.textContent = validWin
        ? `🪟 ЛКМ — установить ${item.name} (${item.winHp} HP) в Оконный проём!`
        : `🪟 ${item.name} (${item.winHp} HP) — наведите на Оконный проём и нажмите ЛКМ`;
      buildBar.classList.remove('hidden');
      ghostSnap = validWin ? { isWindowInstall: true, target: tgt } : null;
      return;
    }
    // Separate Craftable Door Ghost snapped cleanly into an aimed Doorway!
    if (item.cat === 'door') {
      const tgt = getAimedPiece(5.5);
      const validFrame = tgt && tgt.kind === 'doorway' && (!tgt.doorTier || (canAccessPiece(tgt) && item.doorTier > tgt.doorTier));
      if (tgt && tgt.kind === 'doorway') {
        const dm = new THREE.Mesh(new THREE.BoxGeometry(1.18, 2.22, 0.14), validFrame ? ghostMatOk : ghostMatNo);
        const ry = (tgt.rot || 0) * (Math.PI / 2);
        const off = -GRID_STEP / 2 + 0.13;
        dm.position.set(tgt.x + off * Math.sin(ry), tgt.y + 1.11, tgt.z + off * Math.cos(ry));
        dm.rotation.y = ry;
        ghostGroup.add(dm);
      }
      buildBar.textContent = validFrame
        ? `🚪 ЛКМ — установить ${item.name} (${item.doorHp} HP) в Дверной проём!`
        : `🚪 ${item.name} (${item.doorHp} HP) — наведите на пустой Дверной проём и нажмите ЛКМ`;
      buildBar.classList.remove('hidden');
      ghostSnap = validFrame ? { isDoorInstall: true, target: tgt } : null;
      return;
    }
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    const isExtFence = item.placeKind && item.placeKind.startsWith('ext_');
    const dist = item.id === 'plan' ? 5.2 : (isExtFence ? 5.8 : 3.6);
    const tx = state.pos.x + fwd.x * dist;
    const tz = state.pos.z + fwd.z * dist;

    let kind, gx, gy, gz, rot = state.buildRot;
    if (item.id === 'plan') {
      const bp = BUILD_PIECES[state.buildIdx % BUILD_PIECES.length];
      kind = bp.id;
      gx = Math.round(tx / GRID_STEP) * GRID_STEP;
      gz = Math.round(tz / GRID_STEP) * GRID_STEP;
      const allPieces = Object.values(worldPieces);
      const isWallLike = (kind === 'wall' || kind === 'doorway' || kind === 'window');
      const isFoundLike = (kind === 'foundation' || kind === 'tri_foundation');
      const isFloorLike = (kind === 'floor' || kind === 'tri_floor');

      // SMART RUST AUTO-SNAPPING:
      // 1. Foundations auto-level to neighboring foundations so your base is ALWAYS perfectly flat on slopes!
      // 2. Walls/Doorways/Windows auto-face the edge you are looking at (plus manual Q offset)!
      // 3. Floors/Ceilings auto-snap smoothly to wall/foundation tops!
      if (isFoundLike) {
        const neighbor = allPieces.find((p) => (p.kind === 'foundation' || p.kind === 'tri_foundation') && Math.hypot(p.x - gx, p.z - gz) <= GRID_STEP * 1.18 && Math.hypot(p.x - gx, p.z - gz) > 0.5);
        gy = neighbor ? neighbor.y : Math.max(WATER_Y + 0.35, getTerrainHeight(gx, gz) + 0.2);
      } else {
        const under = allPieces.find((p) => (p.kind === 'foundation' || p.kind === 'tri_foundation' || p.kind === 'floor' || p.kind === 'tri_floor') && Math.hypot(p.x - gx, p.z - gz) < 0.8);
        if (under) {
          gy = (under.kind === 'floor' || under.kind === 'tri_floor') ? under.y + 2.95 : under.y + 0.22;
        } else {
          const nearBase = allPieces.find((p) => (p.kind === 'foundation' || p.kind === 'tri_foundation') && Math.hypot(p.x - gx, p.z - gz) <= GRID_STEP * 1.15);
          gy = nearBase ? (isFloorLike ? nearBase.y + 0.22 : nearBase.y + 0.22) : Math.max(WATER_Y + 0.35, getTerrainHeight(gx, gz) + 0.2);
        }
      }
      if (isWallLike) {
        const autoDir = ((Math.round(-state.yaw / (Math.PI / 2)) % 4) + 4) % 4;
        rot = (autoDir + state.buildRot) % 4;
      }
      buildBar.textContent = `📐 [${(state.buildIdx % BUILD_PIECES.length) + 1}/${BUILD_PIECES.length}] ${bp.name} (${bp.costWood} Дерева) • ЛКМ — поставить • ПКМ/R/Колесо — сменить • Q — поворот`;
    } else {
      kind = item.placeKind;
      gx = tx; gz = tz;
      if (isExtFence) {
        const autoDir = ((Math.round(-state.yaw / (Math.PI / 2)) % 4) + 4) % 4;
        rot = (autoDir + state.buildRot) % 4;
        // Snap smoothly edge-to-edge (6.0m) beside neighboring compound walls or gates!
        const horiz = Math.abs(Math.cos(rot * Math.PI / 2)) > 0.5;
        const nearExt = Object.values(worldPieces).find((p) => p.kind && p.kind.startsWith('ext_') && Math.hypot(p.x - gx, p.z - gz) < 7.6);
        if (nearExt) {
          if (horiz && Math.abs(nearExt.z - gz) < 2.2) {
            gz = nearExt.z;
            gx = nearExt.x + (gx >= nearExt.x ? 6.0 : -6.0);
          } else if (!horiz && Math.abs(nearExt.x - gx) < 2.2) {
            gx = nearExt.x;
            gz = nearExt.z + (gz >= nearExt.z ? 6.0 : -6.0);
          }
        }
      }
      gy = Math.max(WATER_Y + 0.2, getGroundAt(gx, gz, state.pos.y));
      buildBar.textContent = isExtFence
        ? `🧱 Установка: ${item.name} (${item.placeHp || 500} HP) • Q — поворот • Автостыковка с заборами • ЛКМ — поставить`
        : `📦 Установка: ${item.name} • Q — поворот • ЛКМ — поставить`;
    }
    buildBar.classList.remove('hidden');

    const dupExists = item.id === 'plan' && Object.values(worldPieces).some((p) => p.kind === kind && Math.hypot(p.x - gx, p.z - gz) < 0.4 && Math.abs(p.y - gy) < 0.5 && (p.rot || 0) === rot);
    const blocked = dupExists || MONUMENTS.some((m) => Math.hypot(gx - m.x, gz - m.z) < m.r + 3) ||
                    Math.hypot(gx - OUTPOST_ZONE.x, gz - OUTPOST_ZONE.z) < OUTPOST_ZONE.r + 4;
    const m = makePieceGeometryGroup(kind, 0, true, false);
    const edgeMat = new THREE.LineBasicMaterial({ color: blocked ? 0xf87171 : 0x4ade80 });
    m.traverse((ch) => {
      if (ch.isMesh) {
        ch.material = blocked ? ghostMatNo : ghostMatOk;
        const wire = new THREE.LineSegments(new THREE.EdgesGeometry(ch.geometry), edgeMat);
        ch.add(wire);
      }
    });
    m.position.set(gx, gy, gz);
    m.rotation.y = rot * (Math.PI / 2);
    ghostGroup.add(m);
    ghostSnap = { kind, x: gx, y: gy, z: gz, rot, blocked };
  }

  // ==================== FULL RUST TAB INVENTORY + CRAFT WITH ARTWORK + INTERACTIVE LOOT CONTAINERS ====================
  function getSlotAt(ref) {
    if (!ref) return null;
    if (ref.area === 'inv') return state.inv[ref.idx] || null;
    if (ref.area === 'hotbar') return state.hotbar[ref.idx] || null;
    if (ref.area === 'armor') return state.armorSlots[ref.idx] || null;
    if (ref.area === 'container' && state.activeContainer) return state.activeContainer.slots[ref.idx] || null;
    return null;
  }

  function setSlotAt(ref, val) {
    if (!ref) return;
    if (ref.area === 'inv') state.inv[ref.idx] = val;
    else if (ref.area === 'hotbar') state.hotbar[ref.idx] = val;
    else if (ref.area === 'armor') state.armorSlots[ref.idx] = val;
    else if (ref.area === 'container' && state.activeContainer) state.activeContainer.slots[ref.idx] = val;
  }

  function syncActiveContainerIfNeeded() {
    const c = state.activeContainer;
    if (!c) return;
    if (c.type === 'piece') {
      if (c.obj.kind === 'auto_turret') refreshTurretGunVisual(c.obj);
      pub(`build/${c.obj.id}`, cleanPieceForNet(c.obj), true);
    } else if (c.type === 'bag') {
      const hasAny = c.slots.some(Boolean);
      if (!hasAny) {
        if (!c.obj.localOnly) pub(`bag/${c.obj.id}`, '', true);
        if (lootBags[c.obj.id]) { nodesGroup.remove(lootBags[c.obj.id].mesh); delete lootBags[c.obj.id]; }
        state.activeContainer = null;
      } else {
        c.obj.slots = c.slots;
        if (!c.obj.localOnly) pub(`bag/${c.obj.id}`, { id: c.obj.id, ownerName: c.obj.ownerName, x: c.obj.x, y: c.obj.y, z: c.obj.z, slots: c.slots }, true);
      }
    }
  }

  function moveSlotData(fromRef, toRef) {
    if (!fromRef || !toRef) return false;
    if (fromRef.area === toRef.area && String(fromRef.idx) === String(toRef.idx)) return false;
    const src = getSlotAt(fromRef);
    if (!src) return false;
    const dst = getSlotAt(toRef);
    const srcIt = ITEMS[src.id];

    // Validate armor slot placement!
    if (toRef.area === 'armor') {
      if (!srcIt || srcIt.cat !== 'armor' || srcIt.slot !== toRef.idx) {
        addToast('Этот предмет нельзя надеть в данный слот брони!', 'red');
        return false;
      }
    }
    if (fromRef.area === 'armor' && dst) {
      const dstIt = ITEMS[dst.id];
      if (!dstIt || dstIt.cat !== 'armor' || dstIt.slot !== fromRef.idx) {
        addToast('Слот брони принимает только подходящую броню!', 'red');
        return false;
      }
    }

    // Merge identical stacks if possible!
    if (dst && dst.id === src.id && (srcIt.stack || 1) > 1 && toRef.area !== 'armor') {
      const space = (srcIt.stack || 1) - dst.qty;
      if (space > 0) {
        const take = Math.min(space, src.qty);
        dst.qty += take;
        src.qty -= take;
        if (src.qty <= 0) setSlotAt(fromRef, null);
        sfx.equip();
        afterInvMutate(fromRef.area === 'armor' || toRef.area === 'armor');
        return true;
      }
    }

    // Swap!
    setSlotAt(toRef, src);
    setSlotAt(fromRef, dst || null);
    sfx.equip();
    afterInvMutate(fromRef.area === 'armor' || toRef.area === 'armor');
    return true;
  }

  function quickTransfer(ref) {
    const s = getSlotAt(ref);
    if (!s) return;
    const it = ITEMS[s.id];

    // 1. From Container -> Player Inventory (or Hotbar if weapon/tool!)
    if (ref.area === 'container') {
      const preferHb = it.cat === 'weapon' || it.cat === 'tool' || it.cat === 'med';
      const rem = addItem(s.id, s.qty, preferHb);
      if (rem === 0) setSlotAt(ref, null);
      else s.qty = rem;
      sfx.loot();
      addToast(`Взято: ${it.name}${s.qty > 1 ? ' ×' + (s.qty - rem) : ''}`, 'green', s.id);
      afterInvMutate(false);
      return;
    }

    // 2. If Container is open (Box/Furnace/Campfire/Crate/Recycler): move from Player -> Container!
    if (state.activeContainer && (ref.area === 'inv' || ref.area === 'hotbar')) {
      if (state.activeContainer.type === 'recycler') {
        if (!getRecycleYield(s.id)) {
          addToast('Этот предмет нельзя переработать (кладите шестерни, пружины, оружие, броню, двери, карты)!', 'red');
          return;
        }
        // Only insert into Recycler INPUT slots (0..5)!
        const inView = state.activeContainer.slots.slice(0, 6);
        const rem = addItemToList(inView, s.id, s.qty);
        for (let i = 0; i < 6; i++) state.activeContainer.slots[i] = inView[i];
        if (rem === 0) setSlotAt(ref, null);
        else s.qty = rem;
        sfx.equip();
        afterInvMutate(false);
        return;
      }
      if (state.activeContainer.type === 'piece' && state.activeContainer.obj.kind === 'auto_turret') {
        const ts = state.activeContainer.slots;
        if (it.cat === 'weapon' && it.mag && it.id !== 'bow') {
          if (!ts[0]) {
            ts[0] = { id: s.id, qty: 1 };
            s.qty--; if (s.qty <= 0) setSlotAt(ref, null);
            refreshTurretGunVisual(state.activeContainer.obj);
            sfx.equip(); addToast(`🤖 В турель вставлено оружие: ${it.name}!`, 'green', it.id);
            afterInvMutate(false); return;
          } else {
            addToast('В 1-м слоте турели уже стоит оружие — сначала заберите его!', 'red'); return;
          }
        }
        if (it.cat === 'ammo' && it.ammoBase) {
          const ammoView = ts.slice(1, 7);
          const rem = addItemToList(ammoView, s.id, s.qty);
          for (let i = 0; i < 6; i++) ts[i + 1] = ammoView[i];
          if (rem === 0) setSlotAt(ref, null); else s.qty = rem;
          sfx.equip(); afterInvMutate(false); return;
        }
        addToast('В Автотурель можно класть только огнестрельное оружие (слот 1) и патроны (слоты 2–7)!', 'red');
        return;
      }
      const rem = addItemToList(state.activeContainer.slots, s.id, s.qty);
      if (rem === 0) setSlotAt(ref, null);
      else s.qty = rem;
      sfx.equip();
      afterInvMutate(false);
      return;
    }

    // 3. From Armor -> Unequip back into Inventory
    if (ref.area === 'armor') {
      const rem = addItem(s.id, 1, false);
      if (rem === 0) { setSlotAt(ref, null); sfx.equip(); afterInvMutate(true); }
      else addToast('Инвентарь переполнен!', 'red');
      return;
    }

    // 4. Armor item in Inv/Hotbar -> Equip directly into matching Armor Slot!
    if (it.cat === 'armor' && it.slot) {
      moveSlotData(ref, { area: 'armor', idx: it.slot });
      return;
    }

    // 5. Otherwise toggle between Inv <-> Hotbar
    if (ref.area === 'inv') {
      const rem = addItemToList(state.hotbar, s.id, s.qty);
      if (rem === 0) setSlotAt(ref, null); else s.qty = rem;
    } else if (ref.area === 'hotbar') {
      const rem = addItemToList(state.inv, s.id, s.qty);
      if (rem === 0) setSlotAt(ref, null); else s.qty = rem;
    }
    sfx.equip();
    afterInvMutate(false);
  }

  function useConsumableSlot(ref) {
    const s = getSlotAt(ref);
    if (!s) return false;
    const it = ITEMS[s.id];
    if (!it || !it.usable) return false;
    if (it.usable === 'heal30') {
      state.hp = Math.min(100, state.hp + 30);
      sfx.bandage();
      addToast('Бинт: +30 HP', 'green', it.id);
    } else if (it.usable === 'heal65') {
      state.hp = Math.min(100, state.hp + 65); state.rad = 0;
      sfx.syringe();
      addToast('Мед. шприц: +65 HP, радиация снята!', 'green', it.id);
    } else if (it.usable === 'food') {
      state.hunger = Math.min(100, state.hunger + 45);
      state.hp = Math.min(100, state.hp + 10);
      sfx.eat();
      addToast('Тушёнка: +45 сытости, +10 HP', 'green', it.id);
    } else if (it.usable === 'raw_meat') {
      state.hunger = Math.min(100, state.hunger + 12);
      state.hp = Math.max(5, state.hp - 6);
      sfx.eat();
      addToast('🥩 Сырое мясо: +12 сытости, -6 HP (лучше пожарьте на Костре!)', 'red', it.id);
    } else if (it.usable === 'cooked_meat') {
      state.hunger = Math.min(100, state.hunger + 55);
      state.hp = Math.min(100, state.hp + 25);
      sfx.eat();
      addToast('🍖 Жареное мясо: +55 сытости, +25 HP!', 'green', it.id);
    } else if (it.usable === 'water') {
      state.water = Math.min(100, state.water + 55);
      state.rad = Math.max(0, state.rad - 15);
      sfx.drink();
      addToast('Вода: +55 жажды', 'green', it.id);
    } else if (it.usable === 'corn') {
      state.hunger = Math.min(100, state.hunger + 26);
      state.water  = Math.min(100, state.water + 14);
      state.hp     = Math.min(100, state.hp + 8);
      sfx.eat();
      addToast('🌽 Кукуруза: +26 сытости, +14 воды, +8 HP', 'green', it.id);
    } else if (it.usable === 'millet') {
      state.hunger = Math.min(100, state.hunger + 22);
      state.hp     = Math.min(100, state.hp + 6);
      sfx.eat();
      addToast('🌾 Пшено: +22 сытости, +6 HP', 'green', it.id);
    } else if (it.usable === 'pumpkin') {
      state.hunger = Math.min(100, state.hunger + 42);
      state.water  = Math.min(100, state.water + 22);
      state.hp     = Math.min(100, state.hp + 15);
      sfx.eat();
      addToast('🎃 Тыква: +42 сытости, +22 воды, +15 HP!', 'green', it.id);
    } else if (it.usable === 'mil_kit') {
      const milPool = ['m4', 'mp5_mil', 'm249', 'l96'];
      const gunId = milPool[Math.floor(Math.random() * milPool.length)];
      const ammoId = ITEMS[gunId]?.ammoType || 'ammo_rifle';
      addItem(gunId, 1, true);
      addItem(ammoId, 60, false);
      addItem('syringe', 2, false);
      addItem('hqm', 15, false);
      sfx.research();
      addToast(`🎖️ Набор открыт: ${ITEMS[gunId].name} + 60 ${ITEMS[ammoId]?.name || 'патр.'} + 15 МВК!`, 'green', gunId);
    }
    s.qty--;
    if (s.qty <= 0) setSlotAt(ref, null);
    afterInvMutate(false);
    return true;
  }

  function splitSlotHalf(ref) {
    const s = getSlotAt(ref);
    if (!s || s.qty < 2) return;
    const half = Math.floor(s.qty / 2);
    const list = ref.area === 'container' && state.activeContainer ? state.activeContainer.slots : state.inv;
    const empty = list.findIndex((x) => !x);
    if (empty < 0) { addToast('Нет свободного слота для разделения!', 'red'); return; }
    s.qty -= half;
    list[empty] = { id: s.id, qty: half };
    sfx.equip();
    afterInvMutate(false);
  }

  function dropSlotItem(ref) {
    const s = getSlotAt(ref);
    if (!s) return;
    setSlotAt(ref, null);
    addToast(`Выброшено: ${ITEMS[s.id]?.name || s.id}`, '');
    afterInvMutate(ref.area === 'armor');
  }

  function lootAllFromContainer() {
    if (!state.activeContainer) return;
    let moved = 0;
    const slots = state.activeContainer.slots;
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      if (!s) continue;
      const it = ITEMS[s.id];
      const preferHb = it.cat === 'weapon' || it.cat === 'tool';
      const rem = addItem(s.id, s.qty, preferHb);
      if (rem < s.qty) moved++;
      if (rem === 0) slots[i] = null;
      else slots[i].qty = rem;
    }
    if (moved > 0) { sfx.loot(); addToast(`📥 Забрано предметов: ${moved}`, 'green'); }
    else addToast('Нет места в инвентаре или ящик пуст!', 'red');
    afterInvMutate(false);
  }

  function afterInvMutate(armorTouched) {
    syncActiveContainerIfNeeded();
    if (armorTouched) onArmorChanged();
    else { rebuildViewmodel(); updateHUD(); }
    if (state.invOpen) renderInventoryUI();
  }

  // ==================== 3-TIER WORKBENCH, SCRAP RESEARCH & OUTPOST SAFE ZONE ====================
  function isInSafeZone(x, z) {
    return Math.hypot(x - OUTPOST_ZONE.x, z - OUTPOST_ZONE.z) <= OUTPOST_ZONE.r;
  }

  function hasBlueprint(id) {
    const it = ITEMS[id];
    if (!it || !it.bpCost) return true;
    return Boolean(save.blueprints && save.blueprints[id]);
  }

  function getNearbyWorkbenchTier() {
    let maxT = 0;
    Object.values(worldPieces).forEach((p) => {
      if (p.kind !== 'wb1' && p.kind !== 'wb2' && p.kind !== 'wb3') return;
      if (Math.hypot(p.x - state.pos.x, p.z - state.pos.z) <= 7.5 && Math.abs(p.y - state.pos.y) < 3.5) {
        const t = p.kind === 'wb3' ? 3 : (p.kind === 'wb2' ? 2 : 1);
        if (t > maxT) maxT = t;
      }
    });
    (outpostVendors || []).forEach((v) => {
      if (v.kind === 'workbench' && Math.hypot(v.x - state.pos.x, v.z - state.pos.z) <= 7.5) {
        if (v.tier > maxT) maxT = v.tier;
      }
    });
    return maxT;
  }

  function isNearEngineeringBench() {
    const nearLocal = Object.values(worldPieces).some((p) => p.kind === 'eng_wb' && Math.hypot(p.x - state.pos.x, p.z - state.pos.z) <= 7.5 && Math.abs(p.y - state.pos.y) < 3.5);
    if (nearLocal) return true;
    return (outpostVendors || []).some((v) => v.kind === 'eng_workbench' && Math.hypot(v.x - state.pos.x, v.z - state.pos.z) <= 7.5);
  }

  function tryResearch(itemId, fromWbTier = null, fromEngBench = false) {
    const it = ITEMS[itemId];
    if (!it || !it.bpCost) return false;
    if (hasBlueprint(itemId)) { addToast('Этот чертёж уже изучен!', ''); return true; }
    if (it.engBench) {
      if (!fromEngBench && !isNearEngineeringBench()) {
        addToast('⚡ Электричество изучается ТОЛЬКО на Инженерном верстаке!', 'red', 'eng_wb');
        return false;
      }
    } else {
      const reqTier = it.wbTier || 1;
      const availTier = fromWbTier !== null ? fromWbTier : getNearbyWorkbenchTier();
      if (availTier < reqTier) {
        addToast(`Для изучения нужен Верстак Ур. ${reqTier}! Подойдите к верстаку.`, 'red', 'wb' + reqTier);
        return false;
      }
    }
    if (countItem('scrap') < it.bpCost) {
      addToast(`Не хватает Скрапа! Нужно ${it.bpCost} 🔩`, 'red', 'scrap');
      return false;
    }
    consumeItem('scrap', it.bpCost);
    save.blueprints[itemId] = true;
    persistSave();
    sfx.research();
    addToast(`🔬 Изучен чертёж: ${it.name}!`, 'green', itemId);
    updateHUD();
    return true;
  }

  function openEngineeringTechTreeModal() {
    state.modalOpen = true; state.invOpen = false; state.mapOpen = false;
    if (document.pointerLockElement) document.exitPointerLock();
    const myScrap = countItem('scrap');
    const elecItems = CRAFT_LIST.filter((id) => ITEMS[id]?.engBench && (ITEMS[id]?.bpCost || 0) > 0);
    const cardsHtml = elecItems.map((id) => {
      const it = ITEMS[id];
      const known = hasBlueprint(id);
      const canBuy = !known && myScrap >= it.bpCost;
      return `
        <div class="shop-card ${known || canBuy ? 'can' : ''}">
          <div class="craft-art">${getItemSvg(id)}</div>
          <div class="craft-mid">
            <div class="craft-nm">${escapeHtml(it.name)}</div>
            <div style="font-size:10.5px;color:#cbd5e1;margin-top:2px;">${escapeHtml(it.desc || '')}</div>
            <div style="font-size:10.5px;color:#94a3b8;margin-top:3px;">${known ? '<span style="color:#4ade80;font-weight:850;">✓ Чертёж изучен</span>' : `Изучить за: <b style="color:#fde047;">${it.bpCost} 🔩 Скрапа</b>`}</div>
          </div>
          ${known
            ? `<span style="font-size:11px;font-weight:900;color:#4ade80;">Изучено</span>`
            : `<button type="button" class="btn ${canBuy ? 'green' : 'sec'} sm" data-eng-res="${id}" ${canBuy ? '' : 'disabled'}>⚡ Изучить</button>`}
        </div>
      `;
    }).join('');

    showModal(`
      <div class="m-head">
        <div>
          <div class="logo" style="font-size:21px;">⚡ ИНЖЕНЕРНЫЙ ВЕРСТАК • ЭЛЕКТРИЧЕСТВО</div>
          <div style="font-size:12px;color:#7dd3fc;">Всё электричество изучается и крафтится здесь! Схема Rust: <b>Ветряк → Аккумулятор → Выключатель → Разветвитель → Лампы</b></div>
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          <span class="res-pill"><span class="res-ico">${getItemSvg('scrap')}</span><span>${myScrap}</span></span>
          <button type="button" class="btn sec sm" id="close-eng">✕ Закрыть</button>
        </div>
      </div>
      <div class="shop-grid">${cardsHtml}</div>
      <div style="font-size:11px;color:#94a3b8;margin-top:10px;">
        Подсказка: возьмите в руки <b>Провода (Wire Tool)</b> → нажмите <b>ЛКМ</b> по источнику (Ветряк/Батарея), затем <b>ЛКМ</b> по цели (Батарея/Выключатель/Лампа). <b>ПКМ</b> — срезать провода!
      </div>
    `);
    document.getElementById('close-eng').onclick = () => closeModal();
    modalBox.querySelectorAll('[data-eng-res]').forEach((b) => {
      b.onclick = () => { if (tryResearch(b.dataset.engRes, null, true)) openEngineeringTechTreeModal(); };
    });
  }

  function openTechTreeModal(wbTier = 1, viewTier = null) {
    state.modalOpen = true; state.invOpen = false; state.mapOpen = false;
    if (document.pointerLockElement) document.exitPointerLock();
    const selT = viewTier || wbTier;
    const myScrap = countItem('scrap');
    const itemsInTier = CRAFT_LIST.filter((id) => !ITEMS[id]?.engBench && (ITEMS[id]?.wbTier || 0) === selT && (ITEMS[id]?.bpCost || 0) > 0);
    const tabsHtml = [1, 2, 3].map((t) => `
      <button type="button" class="ctab ${selT === t ? 'active' : ''}" data-tt="${t}">
        Верстак Ур. ${t} ${t <= wbTier ? '✓' : '🔒'}
      </button>
    `).join('');

    const cardsHtml = itemsInTier.map((id) => {
      const it = ITEMS[id];
      const known = hasBlueprint(id);
      const canBuy = !known && wbTier >= selT && myScrap >= it.bpCost;
      return `
        <div class="shop-card ${known || canBuy ? 'can' : ''}">
          <div class="craft-art">${getItemSvg(id)}</div>
          <div class="craft-mid">
            <div class="craft-nm">${escapeHtml(it.name)}</div>
            <div style="font-size:10.5px;color:#94a3b8;margin-top:2px;">${known ? '<span style="color:#4ade80;font-weight:850;">✓ Чертёж изучен</span>' : `Цена изучения: <b style="color:#fde047;">${it.bpCost} 🔩 Скрапа</b>`}</div>
          </div>
          ${known
            ? `<span style="font-size:11px;font-weight:900;color:#4ade80;">Изучено</span>`
            : `<button type="button" class="btn ${canBuy ? 'green' : 'sec'} sm" data-res="${id}" ${canBuy ? '' : 'disabled'}>${wbTier < selT ? 'Ур.' + selT : '🔬 Изучить'}</button>`}
        </div>
      `;
    }).join('');

    showModal(`
      <div class="m-head">
        <div>
          <div class="logo" style="font-size:22px;">🔬 ИЗУЧЕНИЕ ЧЕРТЕЖЕЙ • ВЕРСТАК УР. ${wbTier}</div>
          <div style="font-size:12px;color:#cbd5e1;">Изучайте оружие, броню и C4 за <b>Скрап</b>. Изученные чертежи сохраняются навсегда!</div>
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          <span class="res-pill"><span class="res-ico">${getItemSvg('scrap')}</span><span>${myScrap}</span></span>
          <button type="button" class="btn sec sm" id="close-tt">✕ Закрыть</button>
        </div>
      </div>
      <div class="craft-tabs">${tabsHtml}</div>
      <div class="shop-grid">${cardsHtml}</div>
      <div style="font-size:11px;color:#94a3b8;margin-top:10px;">
        Совет: стоя рядом с Верстаком Ур.${wbTier}, вы также можете крафтить изученные предметы в <b>Tab</b>!
      </div>
    `);

    document.getElementById('close-tt').onclick = () => closeModal();
    modalBox.querySelectorAll('[data-tt]').forEach((b) => { b.onclick = () => openTechTreeModal(wbTier, Number(b.dataset.tt)); });
    modalBox.querySelectorAll('[data-res]').forEach((b) => {
      b.onclick = () => { if (tryResearch(b.dataset.res, wbTier)) openTechTreeModal(wbTier, selT); };
    });
  }

  function openOutpostShopModal(shopKey = 'weapons') {
    state.modalOpen = true; state.invOpen = false; state.mapOpen = false;
    if (document.pointerLockElement) document.exitPointerLock();
    const myScrap = countItem('scrap');
    const isSell = shopKey === 'sell';
    const shop = OUTPOST_SHOPS[shopKey];

    const tabsHtml = [
      ['weapons', '🔫 Оружие'],
      ['armor', '🛡️ Броня'],
      ['resources', '🧱 Ресурсы'],
      ['sell', '💱 Продать за Скрап']
    ].map(([k, lbl]) => `<button type="button" class="ctab ${shopKey === k ? 'active' : ''}" data-sh="${k}">${lbl}</button>`).join('');

    let gridHtml = '';
    if (isSell) {
      gridHtml = OUTPOST_SELL_OFFERS.map((o, idx) => {
        const it = ITEMS[o.id];
        const have = countItem(o.id);
        const can = have >= o.qty;
        return `
          <div class="shop-card ${can ? 'can' : ''}">
            <div class="craft-art">${getItemSvg(o.id)}</div>
            <div class="craft-mid">
              <div class="craft-nm">${escapeHtml(it.name)} ×${o.qty}</div>
              <div style="font-size:11px;color:#94a3b8;">У вас: <b>${have}</b> → получите <b style="color:#4ade80;">+${o.scrap} 🔩</b></div>
            </div>
            <button type="button" class="btn ${can ? 'green' : 'sec'} sm" data-sell="${idx}" ${can ? '' : 'disabled'}>Продать</button>
          </div>
        `;
      }).join('');
    } else {
      gridHtml = (shop?.items || []).map((o, idx) => {
        const it = ITEMS[o.id];
        const can = myScrap >= o.price;
        return `
          <div class="shop-card ${can ? 'can' : ''}">
            <div class="craft-art">${getItemSvg(o.id)}</div>
            <div class="craft-mid">
              <div class="craft-nm">${escapeHtml(it.name)}${o.qty > 1 ? ` ×${o.qty}` : ''}</div>
              <div style="font-size:11px;color:#fde047;font-weight:850;">Цена: ${o.price} 🔩 Скрапа</div>
            </div>
            <button type="button" class="btn ${can ? '' : 'sec'} sm" data-buy="${idx}" ${can ? '' : 'disabled'}>Купить</button>
          </div>
        `;
      }).join('');
    }

    showModal(`
      <div class="m-head">
        <div>
          <div class="logo" style="font-size:22px;">🛡️ МИРНЫЙ ГОРОД (OUTPOST) • МАГАЗИН</div>
          <div style="font-size:12px;color:#86efac;font-weight:800;">Безопасная зона (PvP отключён) • Покупка товаров и обмен за Скрап</div>
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          <span class="res-pill"><span class="res-ico">${getItemSvg('scrap')}</span><span>${myScrap}</span></span>
          <button type="button" class="btn sec sm" id="close-shop">✕ Закрыть</button>
        </div>
      </div>
      <div class="craft-tabs">${tabsHtml}</div>
      <div class="shop-grid">${gridHtml}</div>
    `);

    document.getElementById('close-shop').onclick = () => closeModal();
    modalBox.querySelectorAll('[data-sh]').forEach((b) => { b.onclick = () => openOutpostShopModal(b.dataset.sh); });
    modalBox.querySelectorAll('[data-buy]').forEach((b) => {
      b.onclick = () => {
        const o = shop.items[Number(b.dataset.buy)];
        if (!o || countItem('scrap') < o.price) return;
        const it = ITEMS[o.id];
        const hasSpace = state.inv.some((s) => !s || (s.id === o.id && s.qty < (it.stack || 1))) ||
                         state.hotbar.some((s) => !s || (s.id === o.id && s.qty < (it.stack || 1)));
        if (!hasSpace) { addToast('Инвентарь переполнен!', 'red'); return; }
        consumeItem('scrap', o.price);
        addItem(o.id, o.qty, it.cat === 'weapon' || it.cat === 'tool');
        sfx.buy();
        addToast(`Куплено: ${it.name}${o.qty > 1 ? ' ×' + o.qty : ''} за ${o.price} 🔩`, 'green', o.id);
        updateHUD();
        openOutpostShopModal(shopKey);
      };
    });
    modalBox.querySelectorAll('[data-sell]').forEach((b) => {
      b.onclick = () => {
        const o = OUTPOST_SELL_OFFERS[Number(b.dataset.sell)];
        if (!o || countItem(o.id) < o.qty) return;
        consumeItem(o.id, o.qty);
        addItem('scrap', o.scrap, false);
        sfx.buy();
        addToast(`Продано ×${o.qty} → получено +${o.scrap} 🔩 Скрапа!`, 'green', 'scrap');
        updateHUD();
        openOutpostShopModal('sell');
      };
    });
  }

  function tryCraft(itemId) {
    const it = ITEMS[itemId];
    if (!it || !it.cost) return;
    const reqTier = it.wbTier || 0;
    const nearWb = getNearbyWorkbenchTier();
    if (!hasBlueprint(itemId)) {
      if (tryResearch(itemId)) { if (state.invOpen) renderInventoryUI(); }
      return;
    }
    if (it.engBench) {
      if (!isNearEngineeringBench()) {
        addToast('⚡ Для крафта электрики нужен Инженерный верстак рядом!', 'red', 'eng_wb');
        return;
      }
    } else if (reqTier > 0 && nearWb < reqTier) {
      addToast(`Для крафта нужен Верстак Ур. ${reqTier} рядом!`, 'red', 'wb' + reqTier);
      return;
    }
    for (const [rk, rv] of Object.entries(it.cost)) {
      if (countItem(rk) < rv) { addToast(`Не хватает: ${ITEMS[rk]?.name || rk}!`, 'red'); return; }
    }
    const qty = it.craftQty || 1;
    const testSpace = state.inv.some((s) => !s || (s.id === itemId && s.qty < (it.stack || 1))) ||
                      state.hotbar.some((s) => !s || (s.id === itemId && s.qty < (it.stack || 1)));
    if (!testSpace) { addToast('Инвентарь переполнен!', 'red'); return; }

    for (const [rk, rv] of Object.entries(it.cost)) consumeItem(rk, rv);
    sfx.craft();

    const preferHb = it.cat === 'tool' || it.cat === 'build' || it.cat === 'weapon' || it.cat === 'deploy' || it.cat === 'elec';
    addItem(itemId, qty, preferHb);
    if (it.mag && it.id !== 'bow') addItem(it.ammoType || 'ammo_pistol', it.mag, false);
    addToast(`Скрафчено: ${it.name}${qty > 1 ? ' ×' + qty : ''}`, 'green', itemId);
    rebuildViewmodel();
    updateHUD();
    if (state.invOpen) renderInventoryUI();
  }

  let dragSourceRef = null;

  function renderSlotHtml(slotObj, area, idx, extraClass = '', phHtml = '') {
    const isSel = state.selectedRef && state.selectedRef.area === area && String(state.selectedRef.idx) === String(idx);
    const it = slotObj ? ITEMS[slotObj.id] : null;
    const qtyHtml = slotObj && slotObj.qty > 1 ? `<span class="slot-qty">×${slotObj.qty}</span>` : '';
    const durHtml = renderDurBarHtml(slotObj);
    const durNote = (slotObj && it && it.maxDur) ? ` • Прочность: ${Math.round(slotObj.dur ?? it.maxDur)}/${Math.round(slotObj.maxDur ?? it.maxDur)}` : '';
    const title = it ? `${it.name}${slotObj.qty > 1 ? ' ×' + slotObj.qty : ''}${durNote}` : '';
    return `
      <div class="inv-slot ${extraClass} ${isSel ? 'selected' : ''} ${slotObj ? 'filled' : ''}"
           draggable="${slotObj ? 'true' : 'false'}"
           data-area="${area}" data-idx="${idx}" title="${escapeHtml(title)}">
        ${slotObj ? `${durHtml}<div class="slot-art">${getItemSvg(slotObj.id)}</div><div class="slot-lbl">${escapeHtml(it?.name || '')}</div>${qtyHtml}` : phHtml}
      </div>
    `;
  }

  function openInventoryModal(container = null) {
    state.modalOpen = true;
    state.invOpen = true;
    state.mapOpen = false;
    state.activeContainer = container;
    if (document.pointerLockElement) document.exitPointerLock();
    charPreview3D.rebuild(save.skin, state.armorSlots, loadedModels);
    renderInventoryUI();
  }

  function renderInventoryUI() {
    const prot = getArmorStats();
    const selObj = getSlotAt(state.selectedRef);
    const selIt = selObj ? ITEMS[selObj.id] : null;

    // 1. Selected Item Action Bar
    let inspectorHtml = `<div class="insp-empty">Нажмите на предмет, чтобы увидеть описание • Перетаскивайте мышкой (Drag & Drop) • <b>ПКМ / Shift+Клик</b> — быстрый перенос или надеть</div>`;
    if (selObj && selIt) {
      const isArmor = selIt.cat === 'armor';
      const isEquipped = state.selectedRef.area === 'armor';
      const statBadges = [];
      if (selIt.dmg) statBadges.push(`⚔️ Урон ${selIt.dmg}`);
      if (selIt.ammoType && ITEMS[selIt.ammoType]) statBadges.push(`🔹 ${ITEMS[selIt.ammoType].name}`);
      if (selIt.prot) statBadges.push(`🛡️ Пули +${selIt.prot.bullet}% • ☢️ Рад +${selIt.prot.rad}%`);
      if (selObj.qty > 1) statBadges.push(`📦 Кол-во: ${selObj.qty}`);
      inspectorHtml = `
        <div class="insp-card">
          <div class="insp-art">${getItemSvg(selObj.id)}</div>
          <div class="insp-info">
            <div class="insp-name">${escapeHtml(selIt.name)} <span class="insp-badges">${statBadges.join(' • ')}</span></div>
            <div class="insp-desc">${escapeHtml(selIt.desc || '')}</div>
          </div>
          <div class="insp-acts">
            ${isArmor ? `<button type="button" class="btn green sm" id="act-equip">${isEquipped ? 'Снять' : 'Надеть'}</button>` : ''}
            ${selIt.usable ? `<button type="button" class="btn green sm" id="act-use">Использовать</button>` : ''}
            ${state.activeContainer ? `<button type="button" class="btn sm" id="act-move">${state.selectedRef.area === 'container' ? '← В инвентарь' : 'В ящик →'}</button>` : ''}
            ${selObj.qty > 1 ? `<button type="button" class="btn sec sm" id="act-split">½ Разделить</button>` : ''}
            <button type="button" class="btn sec sm" id="act-drop" style="color:#fca5a5;">Выбросить</button>
          </div>
        </div>
      `;
    }

    // 2. Right Panel: EITHER Loot Container OR Visual Crafting Panel!
    let rightHtml = '';
    if (state.activeContainer) {
      const c = state.activeContainer;
      const isBurner = c.type === 'piece' && (c.obj.kind === 'furnace' || c.obj.kind === 'campfire');
      const isRecycler = c.type === 'recycler';
      const isCar = c.type === 'car';
      const isTurret = c.type === 'piece' && c.obj.kind === 'auto_turret';
      const carRep = isCar ? getCarEngineReport(c.obj) : null;
      const isTc = c.type === 'piece' && c.obj.kind === 'tc';
      const burnerNote = c.obj.kind === 'furnace'
        ? 'Положите <b>🪵 Дерево</b> + сырую руду (<b>Железную / Серную / МВК-руду</b>) и зажгите — печь плавит руду в <b>Металл / Серу / МВК</b> и производит <b>⬛ Уголь</b>!'
        : 'Костёр согревает, лечит рядом и пережигает <b>🪵 Дерево</b> в <b>⬛ Уголь</b> (для Пороха)!';
      let tcHtml = '';
      if (isTc) {
        const rep = getTcUpkeepReport(c.obj);
        tcHtml = `
          <div class="burner-bar" style="border-color:${rep.protected ? 'rgba(74,222,128,0.55)' : 'rgba(239,68,68,0.7)'};background:${rep.protected ? 'rgba(10,36,20,0.72)' : 'rgba(48,14,14,0.75)'};">
            <div style="font-size:12px;font-weight:900;color:${rep.protected ? '#4ade80' : '#fca5a5'};">
              ${rep.protected ? '🟢 БАЗА ЗАЩИЩЕНА ОТ ГНИЕНИЯ' : (rep.pieceCount === 0 ? 'ℹ️ Рядом нет построек в радиусе 26м' : '🔴 НЕТ РЕСУРСОВ — БАЗА ГНИЁТ!')}
            </div>
            <div style="font-size:11px;color:#e2e8f0;line-height:1.45;">
              Построек в радиусе 26м: <b>${rep.pieceCount}</b><br/>
              Содержание (каждые 30с): ${rep.needStr || 'не требуется'}<br/>
              В шкафу: <b>🪵${rep.have.wood} • 🪨${rep.have.stone} • ⚙️${rep.have.metal} • 🔷${rep.have.hqm}</b>${rep.protected ? ` • Хватит на ~<b>${rep.minsLeft} мин</b>` : ''}
            </div>
          </div>
        `;
      }
      rightHtml = `
        <div class="rust-panel-head">
          <span class="rp-title">${escapeHtml(c.title)}</span>
          <div style="display:flex;gap:5px;">
            <button type="button" class="btn green sm" id="btn-loot-all">📥 Забрать всё</button>
            <button type="button" class="btn sec sm" id="btn-to-craft">⚒️ Крафт</button>
          </div>
        </div>
        <div class="cont-hint">${isRecycler ? 'Положите компоненты (<b>Шестерни/Пружины</b>), оружие, броню или карты во <b>Вход</b> и включите переработчик!' : 'Перетащите предметы в свой инвентарь или нажмите <b>ПКМ / Shift+Клик</b> для быстрого переноса'}</div>
        ${tcHtml}
        ${isBurner ? `
          <div class="burner-bar">
            <div style="font-size:11px;color:#fed7aa;">${burnerNote}</div>
            <button type="button" class="btn ${c.obj.lit ? 'sec' : 'green'} sm" id="btn-toggle-fire">${c.obj.lit ? '🔥 Горит (Потушить)' : '❄️ Потушено (Зажечь)'}</button>
          </div>
        ` : ''}
        ${isCar && carRep ? `
          <div class="burner-bar" style="border-color:${carRep.ready ? '#4ade80' : '#f59e0b'};background:${carRep.ready ? 'rgba(6,40,22,0.78)' : 'rgba(42,26,8,0.82)'};">
            <div style="font-size:11px;color:#e2e8f0;line-height:1.45;">
              🔧 Детали двигателя: <b style="color:${carRep.installed === 5 ? '#4ade80' : '#fbbf24'};">${carRep.installed}/5</b>
              ${carRep.installed === 5 ? ` • Качество: <b style="color:#38bdf8;">Ур.${carRep.avgTier.toFixed(1)}</b> • 🏎️ Макс: <b>${Math.round(carRep.maxSpeed * 3.6)} км/ч</b>` : `<br/><span style="color:#fca5a5;">Не хватает: ${carRep.missingNames.join(', ')}</span>`}<br/>
              ⛽ Топливо (ТНК) в баке: <b style="color:${carRep.fuel > 0 ? '#4ade80' : '#f87171'};">${carRep.fuel}</b>
            </div>
            <button type="button" class="btn ${carRep.ready ? 'green' : 'sec'} sm" id="btn-drive-car">🚗 Сесть за руль</button>
          </div>
          <div style="font-size:10.5px;font-weight:850;color:#fde68a;margin:6px 0 4px;">⚙️ ОТСЕК ДВИГАТЕЛЯ (5 деталей: Карбюратор, Коленвал, Поршни, Свечи, Клапаны — Ур.1/2/3):</div>
          <div class="container-grid" style="grid-template-columns:repeat(5,1fr);">
            ${c.slots.slice(0, 5).map((s, i) => renderSlotHtml(s, 'container', i)).join('')}
          </div>
          <div style="font-size:10.5px;font-weight:850;color:#f97316;margin:8px 0 4px;">⛽ БЕНЗОБАК (положите сюда Топливо ТНК):</div>
          <div class="container-grid" style="grid-template-columns:repeat(1,minmax(0,92px));">
            ${renderSlotHtml(c.slots[5], 'container', 5)}
          </div>
        ` : (isTurret ? `
          <div class="burner-bar" style="border-color:${(c.obj.powerIn || 0) >= 10 ? '#4ade80' : '#ef4444'};background:${(c.obj.powerIn || 0) >= 10 ? 'rgba(6,40,22,0.75)' : 'rgba(48,14,14,0.78)'};">
            <div style="font-size:11px;color:#e2e8f0;">
              ⚡ Питание: <b style="color:${(c.obj.powerIn || 0) >= 10 ? '#4ade80' : '#f87171'};">${c.obj.powerIn || 0} / 10 rW</b> •
              ${(c.obj.powerIn || 0) >= 10 ? 'Подключена к сети!' : 'Подключите провод от Батареи/Ветряка (10 rW)!'}
            </div>
            <button type="button" class="btn green sm" id="btn-auth-turret">${(c.obj.auth || []).includes(myId) ? '✅ Вы в белом списке' : '🛡️ Авторизоваться'}</button>
          </div>
          <div style="font-size:10.5px;font-weight:850;color:#fde68a;margin:6px 0 4px;">🔫 ОРУЖИЕ (слот 1 — ставится ЛЮБОЕ огнестрельное оружие!):</div>
          <div class="container-grid" style="grid-template-columns:repeat(1,minmax(0,92px));">
            ${renderSlotHtml(c.slots[0], 'container', 0)}
          </div>
          <div style="font-size:10.5px;font-weight:850;color:#7dd3fc;margin:8px 0 4px;">📦 ПАТРОНЫ (слоты 2–7 — обычные, HV, зажигательные или разрывные):</div>
          <div class="container-grid">
            ${c.slots.slice(1, 7).map((s, i) => renderSlotHtml(s, 'container', i + 1)).join('')}
          </div>
        ` : (isRecycler ? `
          <div class="burner-bar" style="border-color:${c.obj.on ? '#4ade80' : 'rgba(245,158,11,0.55)'};background:${c.obj.on ? 'rgba(6,44,22,0.75)' : 'rgba(38,28,10,0.72)'};">
            <div style="font-size:11px;color:#dcfce7;">Перерабатывает предметы каждые 2с → <b>Скрап, МВК, Металл, Ткань</b>!</div>
            <button type="button" class="btn ${c.obj.on ? 'sec' : 'green'} sm" id="btn-toggle-recycler">${c.obj.on ? '⏹ Остановить' : '▶ Включить ♻️'}</button>
          </div>
          <div style="font-size:10.5px;font-weight:850;color:#fde68a;margin:6px 0 4px;">📥 ВХОД (6 слотов — класть сюда):</div>
          <div class="container-grid">
            ${c.slots.slice(0, 6).map((s, i) => renderSlotHtml(s, 'container', i)).join('')}
          </div>
          <div style="font-size:10.5px;font-weight:850;color:#4ade80;margin:8px 0 4px;">📤 ВЫХОД (6 слотов — забирайте ресурсы):</div>
          <div class="container-grid">
            ${c.slots.slice(6, 12).map((s, i) => renderSlotHtml(s, 'container', i + 6)).join('')}
          </div>
        ` : `
          <div class="container-grid">
            ${c.slots.map((s, i) => renderSlotHtml(s, 'container', i)).join('')}
          </div>
        `))}
      `;
    } else {
      const tabsHtml = CRAFT_TABS.map((t) => `<button type="button" class="ctab ${state.craftCat === t.id ? 'active' : ''}" data-cat="${t.id}">${t.name}</button>`).join('');
      const filtered = CRAFT_LIST.filter((id) => {
        const it = ITEMS[id];
        if (!it || !it.cost) return false;
        if (state.craftCat === 'all') return true;
        if (state.craftCat === 'build') return it.cat === 'build' || it.cat === 'deploy' || it.cat === 'door' || it.cat === 'window_item';
        if (state.craftCat === 'med') return it.cat === 'med' || it.cat === 'ammo';
        return it.cat === state.craftCat;
      });

      const nearWb = getNearbyWorkbenchTier();
      const nearEng = isNearEngineeringBench();
      const myScrap = countItem('scrap');
      const listHtml = filtered.map((id) => {
        const it = ITEMS[id];
        const reqT = it.wbTier || 0;
        const known = hasBlueprint(id);
        const wbOk = it.engBench ? nearEng : (reqT === 0 || nearWb >= reqT);
        const tierTag = it.engBench
          ? `<span class="tier-badge t2">⚡ Инж.</span>`
          : (reqT > 0 ? `<span class="tier-badge t${reqT}">Ур.${reqT}</span>` : '');
        if (!known) {
          const canRes = wbOk && myScrap >= it.bpCost;
          return `
            <div class="craft-row ${canRes ? 'can' : 'cant'}">
              <div class="craft-art">${getItemSvg(id)}</div>
              <div class="craft-mid">
                <div class="craft-nm">🔒 ${escapeHtml(it.name)}${tierTag}</div>
                <div class="craft-costs">
                  <span class="cost-chip ${myScrap >= it.bpCost ? 'ok' : 'no'}">${getItemSvg('scrap')}<span>Изучить: ${myScrap}/${it.bpCost}</span></span>
                  ${!wbOk ? `<span class="cost-chip no">${it.engBench ? '⚡ Инж. верстак' : `🛠️ Верстак Ур.${reqT}`}</span>` : ''}
                </div>
              </div>
              <button type="button" class="btn ${canRes ? 'green' : 'sec'} sm craft-go" data-craft="${id}" ${canRes ? '' : 'disabled'}>Изучить</button>
            </div>
          `;
        }
        const resOk = Object.entries(it.cost).every(([k, v]) => countItem(k) >= v);
        const can = resOk && wbOk;
        const costsHtml = Object.entries(it.cost).map(([k, v]) => {
          const have = countItem(k);
          const ok = have >= v;
          return `<span class="cost-chip ${ok ? 'ok' : 'no'}" title="${ITEMS[k]?.name || k}">${getItemSvg(k)}<span>${have}/${v}</span></span>`;
        }).join('') + (!wbOk ? `<span class="cost-chip no">${it.engBench ? '⚡ Инж. верстак' : `🛠️ Ур.${reqT}`}</span>` : '');
        return `
          <div class="craft-row ${can ? 'can' : 'cant'}">
            <div class="craft-art">${getItemSvg(id)}</div>
            <div class="craft-mid">
              <div class="craft-nm">${escapeHtml(it.name)}${it.craftQty > 1 ? ` <span class="qty-pill">×${it.craftQty}</span>` : ''}${tierTag}</div>
              <div class="craft-costs">${costsHtml}</div>
            </div>
            <button type="button" class="btn ${can ? '' : 'sec'} sm craft-go" data-craft="${id}" ${can ? '' : 'disabled'}>Крафт</button>
          </div>
        `;
      }).join('');

      rightHtml = `
        <div class="rust-panel-head">
          <span class="rp-title">⚒️ КРАФТ ${nearWb > 0 ? `(🛠️ Верстак Ур.${nearWb})` : '(без верстака)'}</span>
        </div>
        <div class="craft-tabs">${tabsHtml}</div>
        <div class="craft-list">${listHtml}</div>
      `;
    }

    // 3. Render 3-Column Rust Tab Layout!
    modalBox.className = 'modal rust-inv-modal';
    modalBox.innerHTML = `
      <div class="rust-top-bar">
        <div class="logo" style="font-size:20px;">🎒 ИНВЕНТАРЬ ВЫЖИВШЕГО • ${escapeHtml(save.name)}</div>
        <div style="display:flex;gap:8px;align-items:center;">
          <button type="button" class="btn sm" id="close-inv">✕ Закрыть (Tab)</button>
        </div>
      </div>

      <div class="rust-3col">
        <!-- LEFT COLUMN: 3D CHARACTER + ARMOR SLOTS + PROTECTION STATS -->
        <div class="rust-col char-col">
          <div class="rust-panel-head"><span class="rp-title">🧍 ПЕРСОНАЖ И БРОНЯ</span><span style="font-size:10px;color:#94a3b8;">тяните для поворота</span></div>
          <div class="char-stage" id="char-preview-host"></div>
          <div class="prot-grid">
            <div class="prot-pill"><span>🛡️ Пули</span><b>${prot.bullet}%</b></div>
            <div class="prot-pill"><span>⚔️ Ближн.</span><b>${prot.melee}%</b></div>
            <div class="prot-pill"><span>☢️ Рад.</span><b style="color:${prot.rad >= 40 ? '#4ade80' : '#fbbf24'};">${prot.rad}%</b></div>
          </div>
          <div class="armor-slots-grid">
            ${ARMOR_SLOT_DEFS.map((d) => renderSlotHtml(
              state.armorSlots[d.key], 'armor', d.key, 'armor-slot',
              `<div class="slot-ph">${getArmorSlotPlaceholderSvg(d.key)}<span>${d.label}</span></div>`
            )).join('')}
          </div>
        </div>

        <!-- CENTER COLUMN: INSPECTOR + 24-SLOT MAIN INVENTORY + 6-SLOT HOTBAR -->
        <div class="rust-col inv-col">
          ${inspectorHtml}
          <div class="rust-panel-head" style="margin-top:8px;"><span class="rp-title">📦 РЮКЗАК (24 СЛОТА)</span></div>
          <div class="inv-grid-24">
            ${state.inv.map((s, i) => renderSlotHtml(s, 'inv', i)).join('')}
          </div>
          <div class="rust-panel-head" style="margin-top:10px;"><span class="rp-title">⚡ ПОЯС БЫСТРОГО ДОСТУПА (1–6)</span></div>
          <div class="inv-grid-6">
            ${state.hotbar.map((s, i) => renderSlotHtml(s, 'hotbar', i, state.curSlot === i ? 'active-hb' : '', `<span class="hb-ph-num">${i + 1}</span>`)).join('')}
          </div>
        </div>

        <!-- RIGHT COLUMN: CRAFTING (WITH PICTURES) OR LOOT CONTAINER -->
        <div class="rust-col right-col">
          ${rightHtml}
        </div>
      </div>
    `;
    overlay.classList.remove('hidden');

    // Mount live 3D Character Preview Canvas!
    const host = document.getElementById('char-preview-host');
    if (host) host.appendChild(charPreview3D.domElement);

    // Wire Close
    document.getElementById('close-inv').onclick = () => closeModal();

    // Wire Inspector Action Buttons
    const actEq = document.getElementById('act-equip');
    if (actEq) actEq.onclick = () => quickTransfer(state.selectedRef);
    const actUse = document.getElementById('act-use');
    if (actUse) actUse.onclick = () => useConsumableSlot(state.selectedRef);
    const actMv = document.getElementById('act-move');
    if (actMv) actMv.onclick = () => quickTransfer(state.selectedRef);
    const actSp = document.getElementById('act-split');
    if (actSp) actSp.onclick = () => splitSlotHalf(state.selectedRef);
    const actDr = document.getElementById('act-drop');
    if (actDr) actDr.onclick = () => dropSlotItem(state.selectedRef);

    // Wire Container Buttons
    const lootAllBtn = document.getElementById('btn-loot-all');
    if (lootAllBtn) lootAllBtn.onclick = () => lootAllFromContainer();
    const toCraftBtn = document.getElementById('btn-to-craft');
    if (toCraftBtn) toCraftBtn.onclick = () => { closeActiveContainerCleanup(); state.activeContainer = null; renderInventoryUI(); };
    const fireBtn = document.getElementById('btn-toggle-fire');
    if (fireBtn && state.activeContainer?.type === 'piece') {
      fireBtn.onclick = () => {
        const p = state.activeContainer.obj;
        p.lit = !p.lit;
        if (p.mesh.userData.fireLight) p.mesh.userData.fireLight.visible = p.lit;
        if (p.mesh.userData.fireMesh) p.mesh.userData.fireMesh.visible = p.lit;
        pub(`build/${p.id}`, cleanPieceForNet(p), true);
        sfx.equip();
        renderInventoryUI();
      };
    }
    const recBtn = document.getElementById('btn-toggle-recycler');
    if (recBtn && state.activeContainer?.type === 'recycler') {
      recBtn.onclick = () => {
        const rec = state.activeContainer.obj;
        rec.on = !rec.on;
        rec.acc = 0;
        if (rec.ledMat) rec.ledMat.color.setHex(rec.on ? 0x22c55e : 0xf59e0b);
        sfx.equip();
        renderInventoryUI();
      };
    }
    const driveCarBtn = document.getElementById('btn-drive-car');
    if (driveCarBtn && state.activeContainer?.type === 'car') {
      driveCarBtn.onclick = () => {
        const carObj = state.activeContainer.obj;
        closeModal();
        enterCar(carObj);
      };
    }
    const authTurretBtn = document.getElementById('btn-auth-turret');
    if (authTurretBtn && state.activeContainer?.type === 'piece' && state.activeContainer.obj.kind === 'auto_turret') {
      authTurretBtn.onclick = () => {
        const t = state.activeContainer.obj;
        if (!Array.isArray(t.auth)) t.auth = [];
        if (!t.auth.includes(myId)) t.auth.push(myId);
        pub(`build/${t.id}`, cleanPieceForNet(t), true);
        sfx.buy();
        addToast('🤖 Вы добавлены в белый список турели!', 'green', 'auto_turret');
        renderInventoryUI();
      };
    }

    // Wire Craft Category Tabs & Craft Buttons
    modalBox.querySelectorAll('[data-cat]').forEach((b) => {
      b.onclick = () => { state.craftCat = b.dataset.cat; renderInventoryUI(); };
    });
    modalBox.querySelectorAll('[data-craft]').forEach((b) => {
      b.onclick = () => tryCraft(b.dataset.craft);
    });

    // Wire EVERY Inventory / Hotbar / Armor / Container Slot for Click, Shift+Click, Right-Click & Drag-and-Drop!
    modalBox.querySelectorAll('.inv-slot').forEach((el) => {
      const area = el.dataset.area;
      const idx = area === 'armor' ? el.dataset.idx : Number(el.dataset.idx);
      const ref = { area, idx };

      el.addEventListener('click', (ev) => {
        const hasItem = Boolean(getSlotAt(ref));
        if (ev.shiftKey && hasItem) {
          quickTransfer(ref);
          return;
        }
        // Mobile-friendly tap-to-move: if a slot was already selected and user taps another empty/compatible slot, move it!
        if (state.selectedRef && (state.selectedRef.area !== ref.area || String(state.selectedRef.idx) !== String(ref.idx))) {
          const prevItem = getSlotAt(state.selectedRef);
          if (prevItem && (!hasItem || ref.area === 'armor' || (ref.area === 'container' && state.selectedRef.area !== 'container'))) {
            if (moveSlotData(state.selectedRef, ref)) {
              state.selectedRef = ref;
              renderInventoryUI();
              return;
            }
          }
        }
        state.selectedRef = hasItem ? ref : null;
        renderInventoryUI();
      });

      el.addEventListener('dblclick', () => {
        const s = getSlotAt(ref);
        if (!s) return;
        const it = ITEMS[s.id];
        if (it?.usable && ref.area !== 'container') useConsumableSlot(ref);
        else quickTransfer(ref);
      });

      el.addEventListener('contextmenu', (ev) => {
        ev.preventDefault();
        const s = getSlotAt(ref);
        if (!s) return;
        const it = ITEMS[s.id];
        if (state.activeContainer) quickTransfer(ref);
        else if (it?.usable) useConsumableSlot(ref);
        else if (it?.cat === 'armor') quickTransfer(ref);
        else if (s.qty > 1) splitSlotHalf(ref);
        else quickTransfer(ref);
      });

      el.addEventListener('dragstart', (ev) => {
        if (!getSlotAt(ref)) { ev.preventDefault(); return; }
        dragSourceRef = ref;
        el.classList.add('dragging');
        ev.dataTransfer.effectAllowed = 'move';
        ev.dataTransfer.setData('text/plain', JSON.stringify(ref));
      });
      el.addEventListener('dragend', () => { el.classList.remove('dragging'); dragSourceRef = null; });
      el.addEventListener('dragover', (ev) => { ev.preventDefault(); el.classList.add('drag-over'); });
      el.addEventListener('dragleave', () => { el.classList.remove('drag-over'); });
      el.addEventListener('drop', (ev) => {
        ev.preventDefault();
        el.classList.remove('drag-over');
        if (dragSourceRef) {
          moveSlotData(dragSourceRef, ref);
          dragSourceRef = null;
        }
      });
    });
  }

  function closeActiveContainerCleanup() {
    const c = state.activeContainer;
    if (!c) return;
    if (c.type === 'airdrop') {
      const hasAny = c.slots.some(Boolean);
      if (!hasAny) {
        c.obj.alive = false;
        if (c.obj.mesh) airdropGroup.remove(c.obj.mesh);
      }
    } else if (c.type === 'cargo_crate') {
      const hasAny = c.slots.some(Boolean);
      if (!hasAny) {
        c.obj.state = 'looted'; c.obj.slots = null;
        if (c.obj.screenMat) c.obj.screenMat.color.setHex(0x64748b);
        if (c.obj.topLedMat) c.obj.topLedMat.color.setHex(0x64748b);
      }
    } else if (c.type === 'node') {
      const hasAny = c.slots.some(Boolean);
      if (!hasAny) {
        if (c.obj.kind === 'locked_crate') {
          c.obj.state = 'cooldown'; c.obj.timer = 900; c.obj.slots = null; // 15-minute Oil Rig Locked Crate respawn!
          if (c.obj.screenMat) c.obj.screenMat.color.setHex(0x64748b);
          if (c.obj.topLedMat) c.obj.topLedMat.color.setHex(0x64748b);
          addToast('🛢️ Ящик Нефтянки залутан! Следующий респавн Нефтянки через 15 мин.', '');
        } else {
          c.obj.alive = false;
          c.obj.respawnT = c.obj.zoneType === 'oilrig' ? 600 : 120; // 10-min Oil Rig crate respawn!
          if (c.obj.mesh) c.obj.mesh.visible = false;
        }
      }
    }
    syncActiveContainerIfNeeded();
  }

  function toggleThirdPerson() {
    state.thirdPerson = !state.thirdPerson;
    localCharGroup.visible = state.thirdPerson && state.phase === 'playing';
    vmRoot.visible = !state.thirdPerson;
    if (state.thirdPerson) state.aiming = false;
    addToast(state.thirdPerson ? '📷 Вид от 3-го лица (видно персонажа и броню!)' : '📷 Вид от 1-го лица', '');
  }

  // ==================== HOSTILE NPC SCIENTISTS GUARDING RADTOWNS (BLUE HAZMAT AI!) ====================
  const scientists = [];
  const sciGroup = new THREE.Group();
  scene.add(sciGroup);

  function buildScientistMesh(sci) {
    if (sci.mesh) sciGroup.remove(sci.mesh);
    const root = new THREE.Group();
    const isHeavy = Boolean(sci.isHeavy);
    const label = makePlayerNameSprite(isHeavy ? '💀 ТЯЖЁЛЫЙ УЧЁНЫЙ' : '☢️ УЧЁНЫЙ', false, isHeavy);
    label.scale.set(isHeavy ? 2.65 : 2.1, isHeavy ? 0.50 : 0.44, 1); label.position.y = isHeavy ? 2.34 : 2.15;
    root.add(label);

    const npcGltf = isHeavy ? (loadedModels.heavy_scientist_npc || loadedModels.scientist_npc) : loadedModels.scientist_npc;
    if (npcGltf) {
      const gltf = npcGltf;
      const model = SkeletonUtils.clone(gltf.scene);
      model.scale.setScalar(isHeavy ? 1.07 : 0.97);
      model.rotation.y = Math.PI;
      if (isHeavy) styleHeavyScientistModel(model, texLib);
      else styleScientistModel(model, texLib);
      root.add(model);
      sci.hazModel = null;

      // Real ValveBiped Skeletal Animations (Idle / Walk / Run + Upper-Body Rifle Aim!)
      const mixer = new THREE.AnimationMixer(model);
      const clips = gltf.animations || [];
      const findClip = (names) => {
        for (const n of names) {
          const ex = clips.find((c) => c.name === n);
          if (ex) return ex;
        }
        for (const n of names) {
          const sub = clips.find((c) => c.name.toLowerCase().includes(n.toLowerCase()));
          if (sub) return sub;
        }
        return clips[0] || null;
      };
      const idleClip = findClip(['Idle_lower', 'Idle_Upper_M4', 'idle']);
      const walkClip = findClip(['a_WalkN', 'walk']);
      const runClip  = findClip(['a_RunN', 'run']);
      const upperSrc = findClip(['Idle_Upper_M4', 'Idle_Upper_AK']);
      if (upperSrc) {
        const uTracks = upperSrc.tracks.filter((tr) => /Spine|Neck|Head|Clavicle|UpperArm|Forearm|Hand|Finger/i.test(tr.name));
        if (uTracks.length > 0) {
          const uClip = new THREE.AnimationClip(upperSrc.name + '_sci_upper', upperSrc.duration, uTracks);
          mixer.clipAction(uClip).play();
        }
      }
      const actions = {
        idle: idleClip ? mixer.clipAction(idleClip) : null,
        walk: walkClip ? mixer.clipAction(walkClip) : null,
        run:  runClip  ? mixer.clipAction(runClip)  : null
      };
      if (actions.idle) actions.idle.play();
      sci.mixer = mixer;
      sci.actions = actions;
      sci.curAnim = 'idle';
    } else {
      const bm = isHeavy
        ? new THREE.MeshStandardMaterial({ map: getTex('hqm_armor'), color: 0x1e242c, roughness: 0.35, metalness: 0.72 })
        : new THREE.MeshStandardMaterial({ map: getTex('sci_blue'), color: 0x2563eb, roughness: 0.4 });
      const b = new THREE.Mesh(new THREE.CapsuleGeometry(isHeavy ? 0.36 : 0.30, isHeavy ? 1.02 : 0.94, 6, 10), bm); b.position.y = isHeavy ? 0.98 : 0.92; b.castShadow = true;
      const h = new THREE.Mesh(new THREE.SphereGeometry(isHeavy ? 0.21 : 0.18, 10, 8), bm); h.position.y = isHeavy ? 1.78 : 1.66;
      const v = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.10, 0.12), new THREE.MeshBasicMaterial({ color: isHeavy ? 0xef4444 : 0x22d3ee })); v.position.set(0, isHeavy ? 1.78 : 1.66, -0.15);
      root.add(b, h, v);
      sci.hazModel = null;
      sci.mixer = null; sci.actions = null; sci.curAnim = 'idle';
    }
    root.position.set(sci.x, sci.y, sci.z);
    root.visible = sci.alive;
    sci.mesh = root;
    sciGroup.add(root);
  }

  function rebuildAllScientistMeshes() {
    scientists.forEach((sc) => buildScientistMesh(sc));
  }

  (scientistSpawnPoints || []).forEach((sp, i) => {
    const sy = sp.deckY !== undefined ? sp.deckY : getTerrainHeight(sp.x, sp.z);
    const isHeavy = sp.mon === 'Нефтянка';
    const sc = {
      id: 'sci_' + i, mon: sp.mon, isHeavy,
      homeX: sp.homeX, homeZ: sp.homeZ,
      deckY: sp.deckY, patrolR: sp.patrolR || 14,
      x: sp.x, y: sy, z: sp.z, yaw: Math.random() * Math.PI * 2,
      patrolAng: Math.random() * Math.PI * 2,
      hp: isHeavy ? 360 : 150, maxHp: isHeavy ? 360 : 150,
      alive: true, respawnT: 0,
      shootCd: 1.2 + Math.random(), burstLeft: 0,
      mesh: null, mixer: null, actions: null, curAnim: 'idle'
    };
    scientists.push(sc);
    buildScientistMesh(sc);
  });

  function damageScientist(sci, dmg, isHead) {
    if (!sci || !sci.alive) return;
    // Heavy Oil Rig & Cargo Scientists wear ballistic armor plates (-15% body damage; headshots pierce cleanly!)
    const finalDmg = (sci.isHeavy && !isHead) ? Math.max(1, Math.round(dmg * 0.85)) : dmg;
    sci.hp -= finalDmg;
    sfx.play(isHead ? 'headshot' : 'hit', 0.85);
    showHitmarker(isHead);
    if (sci.hp <= 0) {
      sci.alive = false;
      // Oil Rig (25 min = 1500s) & Cargo Ship (20 min = 1200s) Heavy Scientists respawn MUCH slower than Roadside (220s) & Radtown bots (160s)!
      sci.respawnT = sci.onCargo ? 1200 : (sci.mon === 'Нефтянка' ? 1500 : (sci.mon === 'Дорога' ? 220 : 160));
      if (sci.mesh) sci.mesh.visible = false;
      sfx.play('death', 0.8);
      // Drop inspectable 8-slot Loot Bag (Crimson Armored Pack for Heavy Scientists, Blue Pack for Regular!)
      const bid = 'scibag_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 4);
      const slots = sci.isHeavy ? rollHeavyScientistLoot() : rollScientistLoot();
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(sci.isHeavy ? 0.84 : 0.76, sci.isHeavy ? 0.50 : 0.44, sci.isHeavy ? 0.64 : 0.58),
        sci.isHeavy
          ? new THREE.MeshStandardMaterial({ map: getTex('hqm_armor'), color: 0x7f1d1d, roughness: 0.36, metalness: 0.55 })
          : new THREE.MeshStandardMaterial({ map: getTex('sci_blue'), color: 0x2563eb, roughness: 0.45 })
      );
      m.position.set(sci.x, sci.y + 0.24, sci.z); m.castShadow = true;
      nodesGroup.add(m);
      lootBags[bid] = {
        id: bid,
        ownerName: sci.isHeavy ? `💀 Тяжёлый Учёный (${sci.mon})` : `Учёный (${sci.mon})`,
        x: sci.x, y: sci.y, z: sci.z, slots, mesh: m, localOnly: true
      };
      addToast(
        sci.isHeavy
          ? `💀 Тяжёлый Учёный (${sci.mon}) уничтожен! Обыщите тёмно-красный бронерюкзак [E] — элитный лут, МВК и микросхемы!`
          : `☢️ Учёный уничтожен! Обыщите синий рюкзак [E] — МВК, компоненты и редкий лут!`,
        'green', 'mil_rifle_kit'
      );
    }
  }

  // ==================== WILDLIFE AI: BOARS & BEARS + HARVESTABLE CARCASSES (ROCK / HATCHET -> LEATHER & RAW MEAT!) ====================
  const animals = [];
  const animalGroup = new THREE.Group();
  scene.add(animalGroup);

  function spawnWildlife() {
    let seed = 918273;
    const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const want = [
      ...Array(30).fill('boar'),
      ...Array(18).fill('bear')
    ];
    for (let i = 0; i < want.length; i++) {
      const kind = want[i];
      let sx = 0, sz = 0, sy = 4, found = false;
      for (let t = 0; t < 80; t++) {
        const rMin = kind === 'boar' ? 280 : 480;
        const rMax = kind === 'boar' ? 3200 : 3400;
        const ang = rand() * Math.PI * 2;
        const dist = rMin + rand() * (rMax - rMin);
        const cx = Math.cos(ang) * dist, cz = Math.sin(ang) * dist;
        const cy = getTerrainHeight(cx, cz);
        if (cy < 2.2 || cy > 23.0) continue;
        if (Math.hypot(cx - OUTPOST_ZONE.x, cz - OUTPOST_ZONE.z) < OUTPOST_ZONE.r + 38) continue;
        let nearMon = false;
        for (const m of MONUMENTS) {
          if (Math.hypot(cx - m.x, cz - m.z) < (m.r || 60) + 22) { nearMon = true; break; }
        }
        if (nearMon) continue;
        sx = cx; sz = cz; sy = cy; found = true; break;
      }
      if (!found) continue;
      const isBear = kind === 'bear';
      const mesh = isBear ? createBearModel(texLib) : createBoarModel(texLib);
      const label = makePlayerNameSprite(isBear ? '🐻 МЕДВЕДЬ' : '🐗 КАБАН', false);
      label.scale.set(isBear ? 2.4 : 1.9, isBear ? 0.46 : 0.38, 1);
      label.position.y = isBear ? 2.15 : 1.48;
      mesh.add(label);
      mesh.position.set(sx, sy, sz);
      animalGroup.add(mesh);

      animals.push({
        id: kind + '_' + i,
        kind,
        name: isBear ? 'Медведь' : 'Кабан',
        homeX: sx, homeZ: sz,
        x: sx, y: sy, z: sz,
        yaw: rand() * Math.PI * 2,
        wanderAng: rand() * Math.PI * 2,
        wanderT: 2 + rand() * 5,
        hp: isBear ? 320 : 110,
        maxHp: isBear ? 320 : 110,
        carcassHp: isBear ? 160 : 100,
        carcassMaxHp: isBear ? 160 : 100,
        state: 'alive', // 'alive' | 'corpse' | 'respawning'
        aggroT: 0,
        atkCd: 0,
        soundCd: 4 + rand() * 8,
        walkPhase: rand() * 6.28,
        corpseT: 0,
        respawnT: 0,
        radius: isBear ? 1.15 : 0.72,
        height: isBear ? 1.65 : 1.05,
        mesh, label
      });
    }
  }
  spawnWildlife();
  updateWorldStreaming(0, 0, true);

  function damageAnimal(a, dmg, isHead = false) {
    if (!a || a.state !== 'alive') return;
    a.hp -= dmg;
    a.aggroT = 18;
    sfx.play(isHead ? 'headshot' : 'hit', 0.85);
    if (a.kind === 'bear') sfx.bearRoar();
    else sfx.boarGrunt();
    showHitmarker(isHead);
    if (a.hp <= 0) {
      a.hp = 0;
      a.state = 'corpse';
      a.carcassHp = a.carcassMaxHp;
      a.corpseT = 150;
      if (a.mesh) {
        a.mesh.rotation.z = Math.PI / 2;
        a.mesh.position.y = a.y + (a.kind === 'bear' ? 0.44 : 0.28);
        if (a.label) a.label.visible = false;
      }
      addToast(`${a.kind === 'bear' ? '🐻 Медведь' : '🐗 Кабан'} убит! Разделайте тушу Камнем или Топором (ЛКМ) → Кожа и Сырое мясо!`, 'green', 'raw_meat');
    }
  }

  function harvestAnimalCarcass(a, item) {
    if (!a || a.state !== 'corpse') return;
    const isHatchet = item.id === 'hatchet';
    const isRock = item.id === 'rock';
    const isPick = item.id === 'pickaxe';
    if (!isHatchet && !isRock && !isPick) {
      addToast('🪨 Для разделки туши возьмите Камень-орудие или Топор!', 'red', 'hatchet');
      return;
    }
    const isBear = a.kind === 'bear';
    const swingDmg = isHatchet ? 38 : (isPick ? 26 : 22);
    const leatherGain = isHatchet ? (isBear ? 9 : 5) : (isPick ? (isBear ? 5 : 3) : (isBear ? 5 : 3));
    const meatGain    = isHatchet ? (isBear ? 3 : 2) : (isPick ? (isBear ? 2 : 1) : (isBear ? 2 : 1));
    a.carcassHp -= swingDmg;
    addItem('leather', leatherGain);
    addItem('raw_meat', meatGain);
    sfx.harvestFlesh();
    spawnHitSpark(a.x, a.y + 0.35, a.z, 0xdc2626, 0.28);
    addToast(`🥩 Разделка (${a.name}): +${leatherGain} Кожа, +${meatGain} Сырое мясо`, 'green', 'raw_meat');
    if (a.carcassHp <= 0) {
      a.state = 'respawning';
      a.respawnT = 115;
      if (a.mesh) a.mesh.visible = false;
      addToast(`✅ Туша (${a.name}) полностью разделана! Пожарьте мясо на Костре!`, 'green', 'leather');
    }
  }

  function getAimedAnimalCarcass(maxD = 4.6) {
    const o = camera.position.clone();
    const d = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    let best = null, bestD = maxD;
    for (const a of animals) {
      if (a.state !== 'corpse') continue;
      const vx = a.x - o.x, vy = (a.y + 0.35) - o.y, vz = a.z - o.z;
      const proj = vx * d.x + vy * d.y + vz * d.z;
      if (proj < 0.2 || proj > bestD) continue;
      const perp = Math.hypot(vx - d.x * proj, vy - d.y * proj, vz - d.z * proj);
      if (perp < a.radius + 0.65) { bestD = proj; best = a; }
    }
    return best;
  }

  function updateAnimals(dt) {
    for (const a of animals) {
      if (a.state === 'respawning') {
        a.respawnT -= dt;
        if (a.respawnT <= 0) {
          a.state = 'alive';
          a.hp = a.maxHp;
          a.carcassHp = a.carcassMaxHp;
          a.x = a.homeX; a.z = a.homeZ; a.y = getTerrainHeight(a.x, a.z);
          a.aggroT = 0;
          if (a.mesh) {
            a.mesh.visible = true;
            a.mesh.rotation.set(0, a.yaw, 0);
            a.mesh.position.set(a.x, a.y, a.z);
            if (a.label) a.label.visible = true;
          }
        }
        continue;
      }
      if (a.state === 'corpse') {
        a.corpseT -= dt;
        if (a.corpseT <= 0) {
          a.state = 'respawning';
          a.respawnT = 95;
          if (a.mesh) a.mesh.visible = false;
        }
        continue;
      }
      // Alive AI: Wander or Chase/Attack Player!
      if (a.atkCd > 0) a.atkCd -= dt;
      if (a.aggroT > 0) a.aggroT -= dt;
      if (a.soundCd > 0) a.soundCd -= dt;

      const isBear = a.kind === 'bear';
      const aggroR = isBear ? 24 : 13;
      const pdx = state.pos.x - a.x, pdz = state.pos.z - a.z;
      const pDist = Math.hypot(pdx, pdz);
      const canChase = state.phase === 'playing' && !state.dead && !state.godMode && !state.activeBoat
        && !isInSafeZone(state.pos.x, state.pos.z)
        && (pDist < aggroR || (a.aggroT > 0 && pDist < 55));

      let moveSpd = 0;
      if (canChase) {
        a.yaw = Math.atan2(pdx, pdz);
        const atkDist = isBear ? 2.55 : 1.95;
        if (pDist > atkDist) {
          moveSpd = isBear ? 7.2 : 5.9;
          const nx = a.x + (pdx / pDist) * moveSpd * dt;
          const nz = a.z + (pdz / pDist) * moveSpd * dt;
          if (getTerrainHeight(nx, nz) > 0.7 && !isInSafeZone(nx, nz)) {
            a.x = nx; a.z = nz;
          }
        } else if (a.atkCd <= 0) {
          a.atkCd = isBear ? 1.25 : 1.05;
          if (isBear) sfx.bearRoar();
          else sfx.boarGrunt();
          takeLocalDamage(isBear ? 30 : 15, isBear ? 'Медведь' : 'Кабан', 'melee');
          state.shakeT = Math.max(state.shakeT, isBear ? 0.35 : 0.18);
        }
        if (a.soundCd <= 0 && pDist < 22) {
          a.soundCd = 4.5 + Math.random() * 4;
          if (isBear) sfx.bearRoar(); else sfx.boarGrunt();
        }
      } else {
        a.wanderT -= dt;
        if (a.wanderT <= 0) {
          a.wanderT = 3 + Math.random() * 5;
          const hd = Math.hypot(a.homeX - a.x, a.homeZ - a.z);
          a.wanderAng = hd > 42 ? Math.atan2(a.homeX - a.x, a.homeZ - a.z) + (Math.random() - 0.5) * 0.6 : Math.random() * Math.PI * 2;
        }
        moveSpd = isBear ? 2.3 : 2.1;
        const nx = a.x + Math.sin(a.wanderAng) * moveSpd * dt;
        const nz = a.z + Math.cos(a.wanderAng) * moveSpd * dt;
        if (getTerrainHeight(nx, nz) > 1.2 && !isInSafeZone(nx, nz)) {
          a.x = nx; a.z = nz;
          a.yaw = a.wanderAng;
        } else {
          a.wanderAng += Math.PI * 0.75;
        }
      }

      a.y = getTerrainHeight(a.x, a.z);
      if (a.mesh) {
        a.mesh.position.set(a.x, a.y, a.z);
        a.mesh.rotation.y = a.yaw;
        a.mesh.rotation.z = 0;
        // Animate 4 legs & head sway smoothly!
        a.walkPhase += dt * (moveSpd > 4.5 ? 12.5 : (moveSpd > 0.5 ? 5.8 : 1.5));
        const amp = moveSpd > 4.5 ? 0.62 : (moveSpd > 0.5 ? 0.30 : 0.03);
        const legs = a.mesh.userData.legs;
        if (legs && legs.length === 4) {
          const s = Math.sin(a.walkPhase) * amp;
          legs[0].rotation.x = s;
          legs[1].rotation.x = -s;
          legs[2].rotation.x = -s;
          legs[3].rotation.x = s;
        }
        if (a.mesh.userData.head) {
          a.mesh.userData.head.rotation.x = Math.sin(a.walkPhase * 0.5) * 0.08 + (a.atkCd > 0.8 ? -0.22 : 0);
        }
      }
    }
  }

  // ==================== REMOTE 3D PLAYERS (WITH VISIBLE 3D ARMOR — ZERO BOTS!) ====================
  function makePlayerNameSprite(text, isMate, isElite = false) {
    const c = document.createElement('canvas'); c.width = isElite ? 320 : 256; c.height = 54;
    const g = c.getContext('2d');
    g.fillStyle = isElite ? 'rgba(42, 6, 10, 0.90)' : (isMate ? 'rgba(6, 40, 18, 0.84)' : 'rgba(14, 16, 20, 0.78)');
    g.fillRect(6, 6, c.width - 12, 42);
    g.strokeStyle = isElite ? '#ef4444' : (isMate ? '#4ade80' : '#f97316'); g.lineWidth = 3; g.strokeRect(6, 6, c.width - 12, 42);
    g.fillStyle = isElite ? '#fecaca' : (isMate ? '#86efac' : '#f8fafc');
    g.font = '850 22px Inter, Segoe UI, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text.slice(0, isElite ? 22 : 16), c.width / 2, 28);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: !isMate }));
    sp.scale.set(2.3, 0.48, 1); sp.position.y = 2.24;
    return sp;
  }

  function attachRemoteArmor(rp) {
    if (!rp.mesh) return;
    const fakeSlots = {};
    Object.entries(rp.armor || {}).forEach(([k, id]) => { if (id) fakeSlots[k] = { id }; });
    mountArmorOnCharacter(rp.charModel || rp.mesh, fakeSlots, texLib);
  }

  function createRemoteMesh(rp) {
    const root = new THREE.Group();
    const isMate = Boolean(state.teamId && rp.teamId && state.teamId === rp.teamId);
    const tagPrefix = rp.teamTag ? `[${rp.teamTag}] ` : '';
    const label = makePlayerNameSprite(tagPrefix + rp.name, isMate);
    root.add(label);

    if (loadedModels[rp.skin]) {
      const gltf = loadedModels[rp.skin];
      const model = SkeletonUtils.clone(gltf.scene);
      model.rotation.y = Math.PI;
      model.scale.setScalar(0.95);
      model.traverse((ch) => { if (ch.isMesh) { ch.castShadow = true; ch.receiveShadow = true; ch.frustumCulled = false; } });
      const mixer = new THREE.AnimationMixer(model);
      const clips = gltf.animations || [];
      const findC = (ns) => {
        const stand = clips.filter((c) => { const n = c.name.toLowerCase(); return !n.includes('crouch') && !n.includes('duck') && !n.includes('die') && !n.includes('death'); });
        const pool = stand.length ? stand : clips;
        for (const n of ns) { const f = pool.find((c) => c.name.toLowerCase().includes(n)); if (f) return f; }
        return pool[0] || null;
      };
      const idleC = findC(['idle_lower', 'idle']);
      const runC  = findC(['a_runn', 'run', 'walk']);
      const actions = {
        idle: idleC ? mixer.clipAction(idleC) : null,
        run:  runC  ? mixer.clipAction(runC)  : null
      };
      if (actions.idle) actions.idle.play();
      root.add(model);
      rp.charModel = model;
      rp.hasRealModel = true;
      rp.mixer = mixer; rp.actions = actions; rp.curAnim = 'idle';
    } else {
      ensureModel(rp.skin);
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.95, 6, 10), new THREE.MeshStandardMaterial({ color: isMate ? 0x16a34a : 0x7c4a26, roughness: 0.8 }));
      body.position.y = 0.92; body.castShadow = true;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), new THREE.MeshStandardMaterial({ color: 0xe0b18c, roughness: 0.7 }));
      head.position.y = 1.68; head.castShadow = true;
      root.add(body, head);
      rp.hasRealModel = false;
    }
    rp.label = label; rp.labelIsMate = isMate; rp.mesh = root;
    attachRemoteArmor(rp);
    playersGroup.add(root);
  }

  function upgradeRemoteMesh(rp) {
    if (rp.mesh) playersGroup.remove(rp.mesh);
    createRemoteMesh(rp);
    if (rp.mesh) rp.mesh.position.set(rp.x, rp.y, rp.z);
  }

  function removeRemotePlayer(id) {
    const rp = remotePlayers[id];
    if (!rp) return;
    if (rp.mesh) playersGroup.remove(rp.mesh);
    delete remotePlayers[id];
  }

  function refreshAllPlayerLabels() {
    Object.values(remotePlayers).forEach((rp) => {
      const isMate = Boolean(state.teamId && rp.teamId && state.teamId === rp.teamId);
      if (rp.mesh && rp.label) {
        rp.mesh.remove(rp.label);
        const tagPrefix = rp.teamTag ? `[${rp.teamTag}] ` : '';
        rp.label = makePlayerNameSprite(tagPrefix + rp.name, isMate);
        rp.mesh.add(rp.label);
        rp.labelIsMate = isMate;
      }
    });
  }

  // ==================== SINGLE GLOBAL ONLINE SERVER (MQTT, MAX 15 PLAYERS, 0 BOTS) ====================
  let mqttClient = null, brokerIdx = 0, netConnected = false, presenceInt = null, posSyncAcc = 0;

  function getOnlineCount() {
    const now = Date.now();
    let cnt = 0;
    Object.entries(serverPresence).forEach(([id, p]) => {
      if (now - p.lastSeen > 12500) {
        delete serverPresence[id];
        if (id !== myId) removeRemotePlayer(id);
      } else cnt++;
    });
    return cnt;
  }

  function pub(sub, obj, retain = false) {
    if (!mqttClient || !mqttClient.connected) return;
    mqttClient.publish(`${SERVER_TOPIC}/${sub}`, obj === '' ? '' : JSON.stringify(obj), { retain });
  }

  function connectGlobalServer() {
    if (!window.mqtt) return;
    if (mqttClient) { try { mqttClient.end(true); } catch (e) {} }
    const url = MQTT_BROKERS[brokerIdx % MQTT_BROKERS.length];
    mqttClient = window.mqtt.connect(url, {
      clientId: 'rust3d_' + myId,
      connectTimeout: 7000,
      reconnectPeriod: 4000,
      clean: true,
      will: { topic: `${SERVER_TOPIC}/presence/${myId}`, payload: '', qos: 0, retain: true }
    });

    mqttClient.on('connect', () => {
      netConnected = true;
      ['presence/+','pos','shoot','hit','build/+','wire/+','door','team/+','invite','bag/+','chat'].forEach((s) => mqttClient.subscribe(`${SERVER_TOPIC}/${s}`));
      if (state.phase === 'menu') updateLobbyServerStatus();
    });
    mqttClient.on('error', () => { brokerIdx++; });

    mqttClient.on('message', (topic, payload) => {
      const raw = payload.toString('utf8');
      const rel = topic.slice(SERVER_TOPIC.length + 1);
      const parts = rel.split('/');
      const ch = parts[0], subId = parts[1];

      if (ch === 'presence') {
        if (!raw) {
          delete serverPresence[subId];
          if (subId !== myId) removeRemotePlayer(subId);
        } else {
          try {
            const msg = JSON.parse(raw);
            if (msg && msg.id && Date.now() - (msg.ts || 0) < 15000) {
              serverPresence[msg.id] = { id: msg.id, name: msg.name, teamId: msg.teamId || null, teamTag: msg.teamTag || '', lastSeen: Date.now() };
            }
          } catch (e) {}
        }
        if (state.phase === 'menu') updateLobbyServerStatus();
        return;
      }
      if (ch === 'build') {
        if (!raw) { removeWorldPiece(subId); return; }
        try { upsertWorldPiece(JSON.parse(raw)); } catch (e) {}
        return;
      }
      if (ch === 'wire') {
        if (!raw) { removeWorldWire(subId); return; }
        try { upsertWorldWire(JSON.parse(raw)); } catch (e) {}
        return;
      }
      if (ch === 'team') {
        if (!raw) { delete teams[subId]; return; }
        try {
          const t = JSON.parse(raw);
          if (t && t.id) {
            teams[t.id] = t;
            if (state.teamId === t.id && (!t.members || !t.members[myId])) {
              state.teamId = null; addToast('Вы были исключены из команды', 'red');
            }
            refreshAllPlayerLabels();
          }
        } catch (e) {}
        return;
      }
      if (ch === 'bag') {
        if (!raw) {
          if (lootBags[subId]) { nodesGroup.remove(lootBags[subId].mesh); delete lootBags[subId]; }
          return;
        }
        try {
          const b = JSON.parse(raw);
          if (b) {
            if (!Array.isArray(b.slots)) {
              // Convert legacy res bag into real slots!
              b.slots = new Array(12).fill(null);
              let bi = 0;
              Object.entries(b.res || {}).forEach(([k, v]) => { if (v > 0 && ITEMS[k] && bi < 12) b.slots[bi++] = { id: k, qty: v }; });
              if (b.ammo > 0 && bi < 12) b.slots[bi++] = { id: 'ammo_pistol', qty: b.ammo };
            }
            if (!lootBags[subId]) {
              const m = new THREE.Mesh(
                new THREE.BoxGeometry(0.76, 0.44, 0.58),
                new THREE.MeshStandardMaterial({ map: getTex('crate_wood'), color: 0x8b5a2b, roughness: 0.85 })
              );
              m.position.set(b.x, b.y + 0.22, b.z); m.castShadow = true;
              nodesGroup.add(m);
              lootBags[subId] = Object.assign({}, b, { mesh: m });
            } else {
              lootBags[subId].slots = b.slots;
            }
          }
        } catch (e) {}
        return;
      }

      if (!raw) return;
      let msg;
      try { msg = JSON.parse(raw); } catch (e) { return; }

      if (ch === 'pos' && msg.id && msg.id !== myId) {
        let rp = remotePlayers[msg.id];
        if (!rp) {
          rp = {
            id: msg.id, name: msg.name || 'Выживший', skin: SURVIVOR_SKINS.some((s) => s.id === msg.skin) ? msg.skin : 'rust_survivor',
            teamId: msg.teamId || null, teamTag: msg.teamTag || '',
            x: msg.x, y: msg.y, z: msg.z, tx: msg.x, ty: msg.y, tz: msg.z,
            yaw: msg.yaw || 0, tyaw: msg.yaw || 0, hp: msg.hp ?? 100, alive: msg.alive !== false,
            weapon: msg.w || 'rock', armor: msg.ar || {}, armorKey: JSON.stringify(msg.ar || {}),
            moving: false, lastSeen: Date.now()
          };
          remotePlayers[msg.id] = rp;
          createRemoteMesh(rp);
        }
        const tagChanged = rp.teamId !== (msg.teamId || null) || rp.teamTag !== (msg.teamTag || '');
        const newArKey = JSON.stringify(msg.ar || {});
        rp.name = msg.name || rp.name;
        rp.teamId = msg.teamId || null; rp.teamTag = msg.teamTag || '';
        rp.tx = msg.x; rp.ty = msg.y; rp.tz = msg.z; rp.tyaw = msg.yaw || 0;
        rp.hp = msg.hp ?? 100; rp.alive = msg.alive !== false;
        rp.moving = Boolean(msg.mv); rp.lastSeen = Date.now();
        if (newArKey !== rp.armorKey) {
          rp.armor = msg.ar || {}; rp.armorKey = newArKey;
          attachRemoteArmor(rp);
        }
        if (rp.mesh) rp.mesh.visible = rp.alive;
        if (tagChanged) refreshAllPlayerLabels();
        serverPresence[msg.id] = { id: msg.id, name: rp.name, teamId: rp.teamId, teamTag: rp.teamTag, lastSeen: Date.now() };
      } else if (ch === 'shoot' && msg.from !== myId) {
        spawnTracer(msg.ox, msg.oy, msg.oz, msg.ex, msg.ey, msg.ez);
        sfx.shoot(msg.sfx, Math.hypot(msg.ox - state.pos.x, msg.oz - state.pos.z));
      } else if (ch === 'hit' && msg.victim === myId && state.phase === 'playing') {
        takeLocalDamage(msg.dmg, msg.killerName || 'Игрок', msg.melee ? 'melee' : 'bullet');
      } else if (ch === 'door' && msg.id && worldPieces[msg.id]) {
        const p = worldPieces[msg.id];
        p.open = Boolean(msg.open);
        applyDoorVisual(p);
        p.colliders = computePieceColliders(p);
      } else if (ch === 'invite' && msg.to === myId) {
        state.pendingInvite = msg;
        const b = document.getElementById('team-invite-banner');
        document.getElementById('inv-text').textContent = `👥 ${msg.fromName} приглашает в команду [${msg.tag}] ${msg.teamName}!`;
        b.classList.remove('hidden');
        sfx.loot();
      } else if (ch === 'chat' && msg.text) {
        if (msg.teamId && msg.teamId !== state.teamId) return;
        pushChat(msg.author || 'Игрок', msg.text, Boolean(msg.teamId));
      }
    });
  }

  function startPresenceHeartbeat() {
    clearInterval(presenceInt);
    const send = () => {
      const myTeam = state.teamId ? teams[state.teamId] : null;
      const payload = { id: myId, name: save.name, teamId: state.teamId, teamTag: myTeam ? myTeam.tag : '', ts: Date.now() };
      serverPresence[myId] = Object.assign({ lastSeen: Date.now() }, payload);
      pub(`presence/${myId}`, payload, true);
    };
    send();
    presenceInt = setInterval(send, 2800);
  }
  window.addEventListener('beforeunload', () => { if (mqttClient && mqttClient.connected) pub(`presence/${myId}`, '', true); });

  // ==================== INTERACTIVE ISLAND MAP (M / G) — 10x EXPANDED 8.8x8.8 KM MAP + CARGO SHIP! ====================
  const MAP_SPAN = 10400; // Covers entire 8800m 10x Island + Offshore Oil Rig + Cargo Ship Orbit!
  function drawIslandMapCanvas() {
    const cvs = document.getElementById('island-map-canvas');
    if (!cvs) return;
    const g = cvs.getContext('2d');
    const S = cvs.width;
    const toX = (x) => (x / MAP_SPAN + 0.5) * S;
    const toY = (z) => (z / MAP_SPAN + 0.5) * S;

    if (!drawIslandMapCanvas.baseCvs) {
      const bc = document.createElement('canvas'); bc.width = S; bc.height = S;
      const bg = bc.getContext('2d');
      const img = bg.createImageData(S, S);
      for (let py = 0; py < S; py++) {
        for (let px = 0; px < S; px++) {
          const wx = (px / S - 0.5) * MAP_SPAN, wz = (py / S - 0.5) * MAP_SPAN;
          const h = getTerrainHeight(wx, wz), d = Math.hypot(wx, wz);
          const biome = getBiomeAt(wx, wz);
          const onRoad = (Math.abs(d - RING_ROAD_R) < 10 || ((Math.abs(wx) < 8 || Math.abs(wz) < 8) && d < RING_ROAD_R + 10)) && h > 1.5;
          let r, gr, b;
          if (h <= 0.05) { r = 14; gr = 74; b = 104; }
          else if (h < 1.8) { r = 216; gr = 194; b = 138; }
          else if (onRoad) { r = 64; gr = 70; b = 78; }
          else if (biome === 'snow') { r = 224; gr = 234; b = 244; }
          else if (biome === 'desert') { r = 208; gr = 172; b = 110; }
          else if (h > 18.5) { r = 128; gr = 126; b = 118; }
          else if (h > 10.5) { r = 60; gr = 98; b = 44; }
          else { r = 78; gr = 122; b = 54; }
          const idx = (py * S + px) * 4;
          img.data[idx] = r; img.data[idx + 1] = gr; img.data[idx + 2] = b; img.data[idx + 3] = 255;
        }
      }
      bg.putImageData(img, 0, 0);
      // Draw FULL Connected Paved Asphalt Road Network on Map (Ring Road + ALL 16 Monument Connector Highways!)
      const mToX = (wx) => (wx / MAP_SPAN + 0.5) * S;
      const mToY = (wz) => (wz / MAP_SPAN + 0.5) * S;
      const drawRoadNetworkOnMap = (strokeStyle, lineWidth, dashed = false) => {
        bg.save();
        bg.strokeStyle = strokeStyle;
        bg.lineWidth = lineWidth;
        bg.lineCap = 'round';
        bg.setLineDash(dashed ? [4, 4] : []);
        bg.beginPath();
        bg.arc(mToX(0), mToY(0), (RING_ROAD_R / MAP_SPAN) * S, 0, Math.PI * 2);
        bg.stroke();
        (ROAD_LINKS || []).forEach((lk) => {
          bg.beginPath();
          bg.moveTo(mToX(lk.x0), mToY(lk.z0));
          bg.lineTo(mToX(lk.x1), mToY(lk.z1));
          bg.stroke();
        });
        bg.restore();
      };
      drawRoadNetworkOnMap('rgba(15,23,42,0.88)', 5.0, false);
      drawRoadNetworkOnMap('#475569', 3.4, false);
      drawRoadNetworkOnMap('rgba(250,204,21,0.75)', 0.95, true);

      bg.strokeStyle = 'rgba(255,255,255,0.16)'; bg.lineWidth = 1;
      bg.fillStyle = 'rgba(255,255,255,0.52)'; bg.font = 'bold 10.5px Consolas, monospace';
      const letters = 'ABCDEFGHIJKL';
      for (let i = 0; i < 12; i++) {
        const p = (i / 12) * S;
        bg.beginPath(); bg.moveTo(p, 0); bg.lineTo(p, S); bg.moveTo(0, p); bg.lineTo(S, p); bg.stroke();
        bg.fillText(letters[i], p + 4, 12); bg.fillText(String(i + 1), 3, p + 14);
      }
      drawIslandMapCanvas.baseCvs = bc;
    }
    g.drawImage(drawIslandMapCanvas.baseCvs, 0, 0);

    MONUMENTS.forEach((m) => {
      const mx = toX(m.x), my = toY(m.z);
      const isRad = m.rad > 0;
      g.fillStyle = isRad ? 'rgba(163, 230, 53, 0.28)' : 'rgba(56, 189, 248, 0.18)';
      g.beginPath(); g.arc(mx, my, Math.max(13, (m.r / ISLAND_SIZE) * S), 0, Math.PI * 2); g.fill();
      g.strokeStyle = isRad ? '#a3e635' : '#7dd3fc'; g.lineWidth = isRad ? 2.4 : 1.8; g.stroke();
      const lbl = `${m.ico} ${m.name}${isRad ? ' ☢️' : ''}${m.cardTag ? ' ' + m.cardTag : ''}`;
      g.font = 'bold 11.5px Inter, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#0f172a'; g.fillText(lbl, mx + 1, my + 1);
      g.fillStyle = isRad ? '#ecfccb' : '#e0f2fe'; g.fillText(lbl, mx, my);
    });

    {
      const ox = toX(OUTPOST_ZONE.x), oy = toY(OUTPOST_ZONE.z);
      g.fillStyle = 'rgba(34, 197, 94, 0.28)';
      g.beginPath(); g.arc(ox, oy, Math.max(15, (OUTPOST_ZONE.r / MAP_SPAN) * S), 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#4ade80'; g.lineWidth = 2.4; g.stroke();
      g.font = 'bold 12px Inter, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#052e16'; g.fillText('🛡️ Мирный город (Outpost)', ox + 1, oy + 1);
      g.fillStyle = '#86efac'; g.fillText('🛡️ Мирный город (Outpost)', ox, oy);
    }

    // Offshore Oil Rig Marker (RED CARD + 5:00 LOCKED CRATE)!
    {
      const rx = toX(OIL_RIG_ZONE.x), ry = toY(OIL_RIG_ZONE.z);
      g.fillStyle = 'rgba(239, 68, 68, 0.32)';
      g.beginPath(); g.arc(rx, ry, 18, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#ef4444'; g.lineWidth = 2.4; g.stroke();
      g.font = 'bold 11.5px Inter, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#0f172a'; g.fillText('🛢️ НЕФТЯНКА 🟥', rx + 1, ry + 1);
      g.fillStyle = '#fecaca'; g.fillText('🛢️ НЕФТЯНКА 🟥', rx, ry);
    }

    // Live Moving CARGO SHIP Marker on Map (M) — 4 Hackable 3:00 Crates!
    if (cargoShip.active) {
      const cx = toX(cargoShip.x), cy = toY(cargoShip.z);
      const pulse = 16 + Math.sin(performance.now() * 0.008) * 3.5;
      g.fillStyle = 'rgba(56, 189, 248, 0.30)';
      g.beginPath(); g.arc(cx, cy, pulse, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#38bdf8'; g.lineWidth = 2.6; g.stroke();
      g.save(); g.translate(cx, cy); g.rotate(-cargoShip.yaw + Math.PI);
      g.fillStyle = '#e2e8f0'; g.strokeStyle = '#0f172a'; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(0, -11); g.lineTo(5, 8); g.lineTo(-5, 8); g.closePath(); g.fill(); g.stroke();
      g.restore();
      g.font = 'bold 11.5px Inter, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const cgLbl = cargoShip.state === 'docked' ? '⚓ КАРГО В ПОРТУ!' : (cargoShip.state === 'approaching' ? '🚢 КАРГО → ПОРТ' : '🚢 КАРГО (4 КРЕЙТА)');
      g.fillStyle = '#0f172a'; g.fillText(cgLbl, cx + 1, cy - 17);
      g.fillStyle = cargoShip.state === 'docked' ? '#4ade80' : '#7dd3fc'; g.fillText(cgLbl, cx, cy - 18);
    }

    // Coastal Motorboats & Asphalt Highway Drivable Cars markers on the map!
    (boats || []).forEach((bt) => {
      const bx = toX(bt.x), by = toY(bt.z);
      g.fillStyle = '#38bdf8'; g.beginPath(); g.arc(bx, by, 4.5, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#0f172a'; g.lineWidth = 1.4; g.stroke();
    });
    (cars || []).forEach((cr) => {
      const cx = toX(cr.x), cy = toY(cr.z);
      g.fillStyle = '#f59e0b'; g.fillRect(cx - 4.5, cy - 3.2, 9, 6.4);
      g.strokeStyle = '#0f172a'; g.lineWidth = 1.5; g.strokeRect(cx - 4.5, cy - 3.2, 9, 6.4);
    });

    // Live Cargo Plane & Airdrop Supply Drop markers on the Island Map (M)!
    if (airdropPlane.active) {
      const px = toX(airdropPlane.x), py = toY(airdropPlane.z);
      g.save(); g.translate(px, py);
      g.fillStyle = '#fef08a'; g.strokeStyle = '#0f172a'; g.lineWidth = 2;
      g.beginPath(); g.arc(0, 0, 7.5, 0, Math.PI * 2); g.fill(); g.stroke();
      g.font = 'bold 12px Inter, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#0f172a'; g.fillText('✈️ САМОЛЁТ', 1, -13);
      g.fillStyle = '#fef08a'; g.fillText('✈️ САМОЛЁТ', 0, -14);
      g.restore();
    }
    airdropCrates.forEach((ad) => {
      if (!ad.alive) return;
      const ax = toX(ad.x), ay = toY(ad.z);
      const pulse = 13 + Math.sin(performance.now() * 0.006) * 3.5;
      g.fillStyle = 'rgba(249, 115, 22, 0.34)';
      g.beginPath(); g.arc(ax, ay, pulse, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#f97316'; g.lineWidth = 2.6; g.stroke();
      g.font = 'bold 11.5px Inter, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const lbl = ad.landed ? '🪂 АИРДРОП (ЛУТ)' : '🪂 АИРДРОП (ПАДАЕТ)';
      g.fillStyle = '#0f172a'; g.fillText(lbl, ax + 1, ay + 1);
      g.fillStyle = '#fed7aa'; g.fillText(lbl, ax, ay);
    });
    // Live Patrol Helicopter & Burning Crash Site Markers on Map (M)!
    if (patrolHeli.active) {
      const hx = toX(patrolHeli.x), hy = toY(patrolHeli.z);
      const pulse = 15 + Math.sin(performance.now() * 0.01) * 4;
      g.fillStyle = 'rgba(239, 68, 68, 0.32)';
      g.beginPath(); g.arc(hx, hy, pulse, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#ef4444'; g.lineWidth = 2.6; g.stroke();
      const rAng = performance.now() * 0.014;
      g.save(); g.translate(hx, hy); g.rotate(rAng);
      g.strokeStyle = '#fef08a'; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(-11, 0); g.lineTo(11, 0); g.moveTo(0, -11); g.lineTo(0, 11); g.stroke();
      g.restore();
      const hpPct = Math.max(0, Math.round((patrolHeli.hp / patrolHeli.maxHp) * 100));
      const hLbl = patrolHeli.state === 'crashing' ? '🔥🚁 ПАДАЕТ!' : `🚁 ВЕРТОЛЁТ (${hpPct}%)`;
      g.font = 'bold 11.5px Inter, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#0f172a'; g.fillText(hLbl, hx + 1, hy - 16);
      g.fillStyle = '#fca5a5'; g.fillText(hLbl, hx, hy - 17);
    }
    const liveCrash = heliCrates.find((c) => c.alive);
    if (liveCrash) {
      const cx = toX(liveCrash.x), cy = toY(liveCrash.z);
      const pulse = 13 + Math.sin(performance.now() * 0.008) * 3;
      g.fillStyle = 'rgba(220, 38, 38, 0.34)';
      g.beginPath(); g.arc(cx, cy, pulse, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#fb923c'; g.lineWidth = 2.4; g.stroke();
      g.font = 'bold 11px Inter, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#fef08a'; g.fillText('🔥🚁 КРУШЕНИЕ (ЯЩИКИ)', cx, cy - 15);
    }

    Object.values(worldPieces).forEach((p) => {
      if ((p.kind === 'bag' || p.kind === 'tc') && canAccessPiece(p)) {
        const px = toX(p.x), py = toY(p.z);
        g.fillStyle = p.kind === 'bag' ? '#38bdf8' : '#a855f7';
        g.beginPath(); g.arc(px, py, 6, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke();
        g.font = 'bold 10px sans-serif'; g.fillStyle = '#e0f2fe';
        g.fillText(p.kind === 'bag' ? '🛏️ Спальник' : '🗄️ База', px, py - 11);
      }
    });

    // Always show ALL Teammates clearly on Map (M) with pulsing green marker, heading arrow & live distance!
    if (state.teamId) {
      Object.values(remotePlayers).forEach((rp) => {
        if (!rp.alive || !isPlayerInTeam(rp.id, rp.teamId, state.teamId)) return;
        const px = toX(rp.x), py = toY(rp.z);
        const distM = Math.round(Math.hypot(rp.x - state.pos.x, rp.z - state.pos.z));
        // Pulsing green beacon halo
        const pulse = 10 + Math.sin(performance.now() * 0.006) * 2.5;
        g.fillStyle = 'rgba(34, 197, 94, 0.30)';
        g.beginPath(); g.arc(px, py, pulse, 0, Math.PI * 2); g.fill();
        // Teammate directional arrow
        g.save(); g.translate(px, py); g.rotate(-rp.yaw);
        g.fillStyle = '#22c55e'; g.strokeStyle = '#ffffff'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(0, -9); g.lineTo(6.5, 7); g.lineTo(0, 3.5); g.lineTo(-6.5, 7); g.closePath();
        g.fill(); g.stroke(); g.restore();
        // Crisp dark label pill with name & distance
        const tagTxt = rp.teamTag ? `[${rp.teamTag}] ` : '';
        const txt = `${tagTxt}${rp.name} (${distM}м)`;
        g.font = 'bold 11px Inter, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        const tw = g.measureText(txt).width + 10;
        g.fillStyle = 'rgba(5, 22, 12, 0.85)';
        g.fillRect(px - tw / 2, py - 24, tw, 15);
        g.strokeStyle = '#4ade80'; g.lineWidth = 1.2;
        g.strokeRect(px - tw / 2, py - 24, tw, 15);
        g.fillStyle = '#86efac'; g.fillText(txt, px, py - 16.5);
      });
    }

    const lx = toX(state.pos.x), ly = toY(state.pos.z);
    g.save(); g.translate(lx, ly); g.rotate(-state.yaw);
    g.fillStyle = '#facc15'; g.strokeStyle = '#0f172a'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, -10); g.lineTo(7, 8); g.lineTo(0, 4); g.lineTo(-7, 8); g.closePath();
    g.fill(); g.stroke(); g.restore();
  }

  function openMapModal() {
    state.modalOpen = true; state.mapOpen = true; state.invOpen = false;
    if (document.pointerLockElement) document.exitPointerLock();
    const cnt = getOnlineCount();
    const roster = Object.values(serverPresence).map((p) => {
      const isMe = p.id === myId;
      const isMate = Boolean(state.teamId && p.teamId === state.teamId);
      return `<div class="player-row"><span style="color:${isMe ? '#fde047' : (isMate ? '#4ade80' : '#f1f5f9')};font-weight:800;">${p.teamTag ? `[${escapeHtml(p.teamTag)}] ` : ''}${escapeHtml(p.name)}${isMe ? ' (Вы)' : ''}</span><span style="font-size:10px;color:#4ade80;">●</span></div>`;
    }).join('') || '<div style="color:#9ca3af;">Только вы на сервере</div>';

    showModal(`
      <div class="m-head">
        <div class="logo" style="font-size:22px;">🗺️ КАРТА ОСТРОВА (M)</div>
        <button type="button" class="btn sec sm" id="close-map">✕ Закрыть (M)</button>
      </div>
      <div class="map-layout">
        <canvas id="island-map-canvas" width="560" height="560"></canvas>
        <div class="map-side">
          <div style="font-weight:900;color:#4ade80;margin-bottom:6px;">🟢 СЕРВЕР RU #1 (${cnt} / ${MAX_PLAYERS})</div>
          <div style="font-size:11px;color:#9ca3af;margin-bottom:8px;">0 ботов • Только реальные игроки</div>
          <div style="max-height:220px;overflow-y:auto;margin-bottom:10px;">${roster}</div>
          <div style="font-weight:850;color:#fde68a;margin-bottom:4px;">Легенда карты:</div>
          <div style="font-size:11px;color:#cbd5e1;line-height:1.6;">
            ▲ Жёлтая стрелка — Вы<br/>
            🟢 Зелёная стрелка с меткой — Тиммейты (турели по ним не стреляют!)<br/>
            🪂 Оранжевый круг / ✈️ — Самолёт и Аирдроп (Военная броня и ганы)<br/>
            🚁 Красный вертолёт / 🔥 — Патрульный вертолёт и место крушения (4 элитных ящика!)<br/>
            ● Голубая/Фиолет. — Спальник / База<br/>
            ☢️ Салатовые круги — Радиация (Сфера, Спутники, Электростанция)<br/>
            🛢️ Красный круг в океане — Нефтянка (🟥 + 5 мин ящик с воен. ганами и бронёй)<br/>
            🔵 Голубые точки у берега — Моторные лодки (на Топливе ТНК)<br/>
            🟧 Оранжевые квадраты у дорог — Рабочие машины (5 деталей Ур.1–3 + ТНК)<br/>
            🟩/🟦/🟥 — Комнаты с картами доступа (Спутники → Аэродром / Электростанция → Нефтянка)
          </div>
        </div>
      </div>
    `);
    drawIslandMapCanvas();
    document.getElementById('close-map').onclick = () => closeModal();
  }

  // ==================== TEAMS / CLANS SYSTEM (P) ====================
  function openTeamModal() {
    state.modalOpen = true; state.invOpen = false; state.mapOpen = false;
    if (document.pointerLockElement) document.exitPointerLock();
    const myTeam = state.teamId ? teams[state.teamId] : null;
    getOnlineCount();
    const others = Object.values(serverPresence).filter((p) => p.id !== myId);

    let bodyHtml = '';
    if (!myTeam) {
      bodyHtml = `
        <div class="grid-2" style="margin-bottom:14px;">
          <div style="background:rgba(10,13,18,0.85);border:1px solid var(--border);border-radius:11px;padding:12px;">
            <div style="font-weight:900;color:#4ade80;margin-bottom:8px;">➕ Создать свою команду</div>
            <input type="text" id="t-name" class="inp" maxlength="16" placeholder="Название команды..." style="margin-bottom:7px;" />
            <input type="text" id="t-tag" class="inp" maxlength="4" placeholder="Тег (3-4 буквы, напр. WOLF)" style="margin-bottom:9px;text-transform:uppercase;" />
            <button type="button" class="btn green" style="width:100%;" id="btn-create-team">Создать команду</button>
          </div>
          <div style="background:rgba(10,13,18,0.85);border:1px solid var(--border);border-radius:11px;padding:12px;">
            <div style="font-weight:900;color:#38bdf8;margin-bottom:8px;">🔑 Войти по 4-значному коду</div>
            <input type="text" id="t-code" class="inp" maxlength="6" placeholder="Введите код команды..." style="margin-bottom:9px;" />
            <button type="button" class="btn" style="width:100%;" id="btn-join-team">Войти в команду</button>
          </div>
        </div>
      `;
    } else {
      const isLeader = myTeam.leaderId === myId;
      const memRows = Object.entries(myTeam.members || {}).map(([mid, mname]) => `
        <div class="player-row">
          <span style="color:#86efac;font-weight:850;">${mid === myTeam.leaderId ? '👑 ' : '🟢 '}${escapeHtml(mname)} ${mid === myId ? '(Вы)' : ''}</span>
          ${isLeader && mid !== myId ? `<button type="button" class="btn sec sm" data-kick="${mid}">Кик</button>` : ''}
        </div>
      `).join('');
      const invRows = others.filter((o) => !(myTeam.members && myTeam.members[o.id])).map((o) => `
        <div class="player-row">
          <span>${escapeHtml(o.name)}</span>
          <button type="button" class="btn green sm" data-inv="${o.id}">✉ Пригласить</button>
        </div>
      `).join('') || `<div style="font-size:12px;color:#9ca3af;padding:6px 0;">Нет других свободных игроков. Передайте другу код: <b>${myTeam.code}</b></div>`;

      bodyHtml = `
        <div class="srv-card" style="margin-top:0;">
          <div>
            <div style="font-size:18px;font-weight:950;color:#4ade80;">[${escapeHtml(myTeam.tag)}] ${escapeHtml(myTeam.name)}</div>
            <div style="font-size:12px;color:#cbd5e1;">Код приглашения: <b style="color:#fde047;font-size:15px;letter-spacing:2px;">${myTeam.code}</b> • Общие двери, шкафы, сундуки и зелёные метки на карте!</div>
          </div>
          <button type="button" class="btn sec sm" id="btn-leave-team" style="color:#fca5a5;">Выйти</button>
        </div>
        <div class="grid-2">
          <div class="map-side"><div style="font-weight:900;color:#4ade80;margin-bottom:6px;">Состав команды</div>${memRows}</div>
          <div class="map-side"><div style="font-weight:900;color:#38bdf8;margin-bottom:6px;">Пригласить игроков онлайн</div>${invRows}</div>
        </div>
      `;
    }

    showModal(`
      <div class="m-head">
        <div class="logo" style="font-size:22px;">👥 КОМАНДЫ / КЛАНЫ (P)</div>
        <button type="button" class="btn sec sm" id="close-team">✕ Закрыть</button>
      </div>
      ${bodyHtml}
    `);

    document.getElementById('close-team').onclick = () => closeModal();
    const crBtn = document.getElementById('btn-create-team');
    if (crBtn) crBtn.onclick = () => {
      const nm = (document.getElementById('t-name').value.trim() || 'Отряд ' + save.name).slice(0, 16);
      const tg = (document.getElementById('t-tag').value.trim().toUpperCase() || 'RUST').slice(0, 4);
      const tid = 'tm_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 4);
      const code = String(1000 + Math.floor(Math.random() * 9000));
      const teamObj = { id: tid, name: nm, tag: tg, code, leaderId: myId, members: { [myId]: save.name } };
      teams[tid] = teamObj; state.teamId = tid;
      pub(`team/${tid}`, teamObj, true);
      syncMyTeamOnPieces();
      addToast(`👥 Команда [${tg}] ${nm} создана! Код: ${code}`, 'green');
      refreshAllPlayerLabels(); openTeamModal();
    };
    const jnBtn = document.getElementById('btn-join-team');
    if (jnBtn) jnBtn.onclick = () => {
      const code = document.getElementById('t-code').value.trim();
      const found = Object.values(teams).find((t) => t.code === code);
      if (!found) { addToast('Команда с таким кодом не найдена!', 'red'); return; }
      joinTeamById(found.id); openTeamModal();
    };
    const lvBtn = document.getElementById('btn-leave-team');
    if (lvBtn && myTeam) lvBtn.onclick = () => {
      delete myTeam.members[myId]; state.teamId = null;
      if (Object.keys(myTeam.members).length === 0) { delete teams[myTeam.id]; pub(`team/${myTeam.id}`, '', true); }
      else { if (myTeam.leaderId === myId) myTeam.leaderId = Object.keys(myTeam.members)[0]; pub(`team/${myTeam.id}`, myTeam, true); }
      refreshAllPlayerLabels(); openTeamModal();
    };
    modalBox.querySelectorAll('[data-kick]').forEach((b) => {
      b.onclick = () => { if (!myTeam) return; delete myTeam.members[b.dataset.kick]; pub(`team/${myTeam.id}`, myTeam, true); openTeamModal(); };
    });
    modalBox.querySelectorAll('[data-inv]').forEach((b) => {
      b.onclick = () => { if (!myTeam) return; pub('invite', { to: b.dataset.inv, teamId: myTeam.id, teamName: myTeam.name, tag: myTeam.tag, fromName: save.name }); addToast('✉ Приглашение отправлено!', 'green'); };
    });
  }

  function joinTeamById(tid) {
    const t = teams[tid]; if (!t) return;
    t.members = t.members || {}; t.members[myId] = save.name;
    state.teamId = tid; pub(`team/${tid}`, t, true);
    syncMyTeamOnPieces();
    addToast(`👥 Вы вступили в команду [${t.tag}] ${t.name}!`, 'green');
    refreshAllPlayerLabels();
  }
  document.getElementById('inv-accept').onclick = () => {
    document.getElementById('team-invite-banner').classList.add('hidden');
    if (state.pendingInvite) joinTeamById(state.pendingInvite.teamId);
    state.pendingInvite = null;
  };
  document.getElementById('inv-decline').onclick = () => {
    document.getElementById('team-invite-banner').classList.add('hidden');
    state.pendingInvite = null;
  };

  // ==================== COMBAT, HARVEST, BUILDING & CONTAINER INTERACTION ====================
  function spawnTracer(x1, y1, z1, x2, y2, z2, color = 0xfde047) {
    const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x1, y1, z1), new THREE.Vector3(x2, y2, z2)]);
    const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.90 }));
    fxGroup.add(l); activeFx.push({ mesh: l, t: 0, dur: 0.09 });
  }
  function spawnHitSpark(x, y, z, color = 0xfbbf24, radius = 0.16) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(radius, 8, 6), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.92 }));
    m.position.set(x, y, z); fxGroup.add(m); activeFx.push({ mesh: m, t: 0, dur: radius > 0.3 ? 0.32 : 0.18 });
  }
  function triggerDynamicFlash(x, y, z, color = 0xffb85c, intensity = 3.6, dur = 0.09) {
    flashLight.color.setHex(color);
    flashLight.position.set(x, y, z);
    flashLight.intensity = intensity;
    flashTimer = dur;
  }

  // ==================== PHYSICAL DESTRUCTION, 3D DEBRIS, STRUCTURAL COLLAPSE, FLYING ROCKETS & TIMED C4/DYNAMITE ====================
  const activeRockets = [];
  const activeExplosives = [];
  const activeDebris = [];

  function spawnDestructionDebris(x, y, z, colorHex = 0x8d5c34, count = 16, speed = 7.5) {
    const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.78, metalness: colorHex === 0x64748b || colorHex === 0x3b4858 ? 0.65 : 0.1 });
    for (let i = 0; i < count; i++) {
      const sz = 0.14 + Math.random() * 0.28;
      const m = new THREE.Mesh(new THREE.BoxGeometry(sz * 1.4, sz * 0.7, sz), mat);
      m.position.set(x + (Math.random() - 0.5) * 1.6, y + 0.4 + Math.random() * 1.6, z + (Math.random() - 0.5) * 1.6);
      m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      m.castShadow = true;
      fxGroup.add(m);
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.85) * speed;
      activeDebris.push({
        mesh: m,
        vx: Math.cos(ang) * spd,
        vy: 2.5 + Math.random() * (speed * 0.85),
        vz: Math.sin(ang) * spd,
        rx: (Math.random() - 0.5) * 10,
        ry: (Math.random() - 0.5) * 10,
        t: 0, dur: 2.0 + Math.random() * 1.4
      });
    }
  }

  function getPieceDebrisColor(p) {
    if (!p) return 0x8d5c34;
    const t = p.tier || 0;
    if (t >= 4) return 0x3b4858; // HQM
    if (t === 3) return 0x64748b; // Metal
    if (t === 2) return 0x94a3b8; // Stone
    return 0x8d5c34; // Wood / Twig
  }

  function collapseUnsupportedPieces(fx, fy, fz) {
    // Structural stability: when a foundation is blown up, unsupported walls/floors directly atop it collapse!
    const victims = Object.values(worldPieces).filter((p) =>
      p.kind !== 'foundation' && p.kind !== 'tri_foundation' &&
      Math.hypot(p.x - fx, p.z - fz) < 1.2 && p.y >= fy - 0.2 && p.y <= fy + 6.5
    );
    victims.forEach((vp) => {
      spawnDestructionDebris(vp.x, vp.y + 1.1, vp.z, getPieceDebrisColor(vp), 10, 6.0);
      removeWorldPiece(vp.id);
      pub(`build/${vp.id}`, '', true);
    });
    if (victims.length > 0) addToast(`🏚️ Обрушилось конструкций без опоры: ${victims.length}!`, 'green');
  }

  function detonateExplosion(x, y, z, raidDmg = 500, splashR = 5.5, isBurn = false, sourceName = 'Взрыв') {
    sfx.play('explode', 0.95);
    triggerDynamicFlash(x, y + 0.8, z, isBurn ? 0xff5500 : 0xffaa33, 9.0, 0.28);
    // Screen shake proportional to proximity!
    const distMe = Math.hypot(state.pos.x - x, state.pos.y - y, state.pos.z - z);
    if (distMe < 38) state.shakeT = Math.max(state.shakeT, Math.min(1.0, (1 - distMe / 38) * 1.15));

    // Multi-layered Fireball + Expanding Shockwave Sphere + Dark Smoke!
    const fireball = new THREE.Mesh(
      new THREE.SphereGeometry(splashR * 0.42, 14, 12),
      new THREE.MeshBasicMaterial({ color: isBurn ? 0xff4500 : 0xf97316, transparent: true, opacity: 0.92 })
    );
    fireball.position.set(x, y + 0.4, z);
    fxGroup.add(fireball);
    activeFx.push({ mesh: fireball, t: 0, dur: 0.42, grow: 2.2 });

    const shock = new THREE.Mesh(
      new THREE.SphereGeometry(splashR * 0.55, 14, 10),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.55, wireframe: true })
    );
    shock.position.set(x, y + 0.4, z);
    fxGroup.add(shock);
    activeFx.push({ mesh: shock, t: 0, dur: 0.30, grow: 2.8 });

    spawnDestructionDebris(x, y + 0.2, z, isBurn ? 0xea580c : 0x475569, 14, 9.5);

    // 1. Splash Destruction on ALL nearby Buildings, Doors, Garage Doors, Windows & Turrets!
    let destroyedCnt = 0, damagedCnt = 0;
    const snapPieces = Object.values(worldPieces);
    snapPieces.forEach((bp) => {
      if (!worldPieces[bp.id]) return;
      const cy = bp.y + (bp.kind === 'foundation' || bp.kind === 'tri_foundation' ? 0.2 : 1.3);
      const d = Math.hypot(bp.x - x, cy - y, bp.z - z);
      if (d > splashR) return;
      const falloff = Math.max(0.42, 1 - (d / splashR) * 0.58);
      const woodMult = (isBurn && (bp.tier || 0) <= 1) ? 1.65 : 1.0;
      const dmg = Math.round(raidDmg * falloff * woodMult);
      damagedCnt++;

      if (bp.kind === 'doorway' && bp.doorTier > 0) {
        bp.doorHp = (bp.doorHp || DOOR_DEFS[bp.doorTier]?.hp || 200) - dmg;
        if (bp.doorHp <= 0) {
          spawnDestructionDebris(bp.x, bp.y + 1.2, bp.z, bp.doorTier === 1 ? 0x8d5c34 : 0x64748b, 18, 9.0);
          bp.doorTier = 0; bp.doorHp = 0; bp.doorMaxHp = 0; bp.open = false; bp.codeLock = false; bp.pin = null;
          const clean = cleanPieceForNet(bp); upsertWorldPiece(clean); pub(`build/${bp.id}`, clean, true);
          destroyedCnt++;
        } else {
          pub(`build/${bp.id}`, cleanPieceForNet(bp), true);
        }
      } else if (bp.kind === 'window' && bp.winTier > 0) {
        bp.winHp = (bp.winHp || WINDOW_DEFS[bp.winTier]?.hp || 250) - dmg;
        if (bp.winHp <= 0) {
          spawnDestructionDebris(bp.x, bp.y + 1.6, bp.z, 0x38bdf8, 14, 8.0);
          bp.winTier = 0; bp.winHp = 0; bp.winMaxHp = 0;
          const clean = cleanPieceForNet(bp); upsertWorldPiece(clean); pub(`build/${bp.id}`, clean, true);
          destroyedCnt++;
        } else {
          pub(`build/${bp.id}`, cleanPieceForNet(bp), true);
        }
      } else {
        bp.hp = (bp.hp || 100) - dmg;
        if (bp.hp <= 0) {
          const wasFoundation = bp.kind === 'foundation' || bp.kind === 'tri_foundation';
          spawnDestructionDebris(bp.x, bp.y + 1.2, bp.z, getPieceDebrisColor(bp), 20, 9.5);
          removeWorldPiece(bp.id); pub(`build/${bp.id}`, '', true);
          destroyedCnt++;
          if (wasFoundation) collapseUnsupportedPieces(bp.x, bp.y, bp.z);
        } else {
          pub(`build/${bp.id}`, cleanPieceForNet(bp), true);
        }
      }
    });
    if (destroyedCnt > 0) addToast(`💥 ${sourceName}: разрушено конструкций — ${destroyedCnt}!`, 'green');
    else if (damagedCnt > 0) addToast(`💥 ${sourceName}: повреждено конструкций — ${damagedCnt} (-${raidDmg} HP)!`, '');

    // 2. Splash Damage to Hostile Scientists & Wildlife!
    for (const sc of scientists) {
      if (!sc.alive) continue;
      const d = Math.hypot(sc.x - x, sc.y + 1.0 - y, sc.z - z);
      if (d < splashR + 2.5) damageScientist(sc, Math.round(180 * (1 - d / (splashR + 3.0))), false);
    }
    for (const a of animals) {
      if (a.state !== 'alive') continue;
      const d = Math.hypot(a.x - x, a.y + 0.8 - y, a.z - z);
      if (d < splashR + 2.5) damageAnimal(a, Math.round(240 * (1 - d / (splashR + 3.0))), false);
    }

    // 3. Splash Damage to Remote Enemy Players (respecting Safe Zone & Teammates!)
    if (!isInSafeZone(x, z)) {
      Object.values(remotePlayers).forEach((rp) => {
        if (!rp.alive || isPlayerInTeam(rp.id, rp.teamId, state.teamId)) return;
        const d = Math.hypot(rp.x - x, rp.y + 1.0 - y, rp.z - z);
        if (d < splashR + 2.0) {
          const pDmg = Math.round(145 * (1 - d / (splashR + 2.5)));
          pub('hit', { victim: rp.id, dmg: pDmg, killerName: `${save.name} (${sourceName})`, melee: false });
          showHitmarker(false);
        }
      });
      // Self blast damage if standing too close!
      if (distMe < splashR * 0.85) {
        takeLocalDamage(Math.round(55 * (1 - distMe / splashR)), sourceName, 'bullet');
      }
    }
  }

  function updateDestructionAndExplosives(dt, now) {
    // 1. Update Flying 3D RPG Rockets!
    for (let i = activeRockets.length - 1; i >= 0; i--) {
      const r = activeRockets[i];
      r.t += dt;
      r.vy -= (r.mod === 'hv' ? 2.2 : 6.8) * dt;
      r.x += r.vx * dt; r.y += r.vy * dt; r.z += r.vz * dt;
      r.mesh.position.set(r.x, r.y, r.z);
      r.mesh.lookAt(r.x + r.vx, r.y + r.vy, r.z + r.vz);
      r.mesh.rotateY(Math.PI);
      if (r.mesh.userData.flame) r.mesh.userData.flame.scale.setScalar(0.85 + Math.random() * 0.45);
      // Leave smoke trail puffs!
      r.smokeAcc = (r.smokeAcc || 0) + dt;
      if (r.smokeAcc > 0.03) {
        r.smokeAcc = 0;
        spawnHitSpark(r.x, r.y, r.z, r.mod === 'inc' ? 0xf97316 : 0xcbd5e1, 0.22);
      }
      let hit = r.y <= getGroundAt(r.x, r.z, r.y + 1.5) + 0.15 || r.t > 4.5;
      if (!hit) {
        for (const p of Object.values(worldPieces)) {
          const cy = p.y + (p.kind === 'foundation' ? 0.2 : 1.4);
          if (Math.hypot(p.x - r.x, p.z - r.z) < 1.8 && Math.abs(cy - r.y) < 1.7) { hit = true; break; }
        }
      }
      if (!hit) {
        for (const sc of scientists) {
          if (sc.alive && Math.hypot(sc.x - r.x, sc.z - r.z) < 1.1 && Math.abs(sc.y + 1.0 - r.y) < 1.4) { hit = true; break; }
        }
      }
      if (hit) {
        fxGroup.remove(r.mesh);
        activeRockets.splice(i, 1);
        detonateExplosion(r.x, r.y, r.z, r.raidDmg, r.splashR, r.isBurn, r.label);
      }
    }

    // 2. Update Sticky Timed C4 Charges & Thrown Dynamite Bundles!
    for (let i = activeExplosives.length - 1; i >= 0; i--) {
      const ex = activeExplosives[i];
      if (!ex.stuck) {
        ex.vy -= 16.0 * dt;
        ex.x += ex.vx * dt; ex.y += ex.vy * dt; ex.z += ex.vz * dt;
        ex.mesh.rotation.x += dt * 4.5;
        const gY = getGroundAt(ex.x, ex.z, ex.y + 1.0);
        let hitPiece = null;
        for (const p of Object.values(worldPieces)) {
          const cy = p.y + (p.kind === 'foundation' ? 0.2 : 1.4);
          if (Math.hypot(p.x - ex.x, p.z - ex.z) < 1.65 && Math.abs(cy - ex.y) < 1.65) { hitPiece = p; break; }
        }
        if (hitPiece || ex.y <= gY + 0.14) {
          ex.stuck = true;
          if (!hitPiece) ex.y = gY + 0.14;
          ex.mesh.rotation.set(hitPiece ? Math.PI / 2 : 0, Math.atan2(ex.vx, ex.vz), 0);
          sfx.equip();
        }
        ex.mesh.position.set(ex.x, ex.y, ex.z);
      }
      ex.timer -= dt;
      ex.beepAcc = (ex.beepAcc || 0) + dt;
      const beepInterval = ex.kind === 'c4raid' ? Math.max(0.10, ex.timer * 0.22) : 0.22;
      if (ex.beepAcc >= beepInterval) {
        ex.beepAcc = 0;
        if (ex.kind === 'c4raid') {
          sfx.tone(1850, 1850, 0.055, 'square', 0.12);
          if (ex.mesh.userData.ledMat) ex.mesh.userData.ledMat.color.setHex(0xffffff);
        } else {
          sfx.noise(0.08, 'highpass', 3200, 1800, 1.4, 0.10);
          spawnHitSpark(ex.x, ex.y + 0.22, ex.z, 0xf97316, 0.12);
        }
      } else if (ex.kind === 'c4raid' && ex.mesh.userData.ledMat && ex.beepAcc > 0.06) {
        ex.mesh.userData.ledMat.color.setHex(0xef4444);
      }
      if (ex.timer <= 0) {
        fxGroup.remove(ex.mesh);
        activeExplosives.splice(i, 1);
        detonateExplosion(ex.x, ex.y, ex.z, ex.raidDmg, ex.splashR, false, ex.label);
      }
    }

    // 3. Update Tumbling 3D Physical Destruction Debris!
    for (let i = activeDebris.length - 1; i >= 0; i--) {
      const db = activeDebris[i];
      db.t += dt;
      db.vy -= 18.5 * dt;
      db.mesh.position.x += db.vx * dt;
      db.mesh.position.y += db.vy * dt;
      db.mesh.position.z += db.vz * dt;
      db.mesh.rotation.x += db.rx * dt;
      db.mesh.rotation.y += db.ry * dt;
      const gy = getTerrainHeight(db.mesh.position.x, db.mesh.position.z) + 0.1;
      if (db.mesh.position.y < gy) {
        db.mesh.position.y = gy;
        db.vy = Math.abs(db.vy) * 0.32;
        db.vx *= 0.65; db.vz *= 0.65;
      }
      if (db.t >= db.dur) {
        fxGroup.remove(db.mesh);
        db.mesh.geometry.dispose();
        activeDebris.splice(i, 1);
      }
    }
  }

  function getAimedPiece(maxDist = 5.5) {
    const o = camera.position;
    const d = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    let best = null, bestD = maxDist;
    Object.values(worldPieces).forEach((p) => {
      const cx = p.x, cy = p.y + (p.kind === 'foundation' ? 0.1 : 1.3), cz = p.z;
      const vx = cx - o.x, vy = cy - o.y, vz = cz - o.z;
      const proj = vx * d.x + vy * d.y + vz * d.z;
      if (proj < 0.4 || proj > bestD) return;
      const perp = Math.hypot(vx - d.x * proj, vy - d.y * proj, vz - d.z * proj);
      const hitR = (p.kind && p.kind.startsWith('ext_')) ? 3.2 : 1.85;
      if (perp < hitR) { bestD = proj; best = p; }
    });
    return best;
  }

  function performPrimaryAction() {
    if (state.phase !== 'playing' || state.modalOpen || state.chatOpen || state.fireCd > 0) return;
    const slotObj = getCurSlotObj();
    const item = getCurItem();
    if (!item) return;

    // 0. Usable food / med in hotbar! (Special: Water Bottle near Tarp Planter waters it!)
    if (item.id === 'water_bottle') {
      const nearPl = Object.values(worldPieces).find((p) => p.kind === 'planter_tarp' && Math.hypot(p.x - state.pos.x, p.z - state.pos.z) < 4.5);
      if (nearPl && (nearPl.moisture || 0) < 95) {
        nearPl.moisture = Math.min(100, (nearPl.moisture || 0) + 45);
        refreshPlanterVisual(nearPl);
        pub(`build/${nearPl.id}`, cleanPieceForNet(nearPl), true);
        slotObj.qty--;
        if (slotObj.qty <= 0) state.hotbar[state.curSlot] = null;
        sfx.drink();
        addToast(`💧 Вы полили Грядку из брезента (Влажность: ${Math.round(nearPl.moisture)}%)!`, 'green', 'planter_tarp');
        state.fireCd = 0.45; rebuildViewmodel(); updateHUD();
        return;
      }
    }
    if (item.plantCrop) {
      const nearPl = Object.values(worldPieces).find((p) => p.kind === 'planter_tarp' && Math.hypot(p.x - state.pos.x, p.z - state.pos.z) < 4.8);
      if (!nearPl) {
        addToast('Подойдите к Грядке из брезента (скрафтите во вкладке 🌾 Ферма) чтобы посадить семена!', '', 'planter_tarp');
        state.fireCd = 0.35; return;
      }
      if (!Array.isArray(nearPl.plants)) nearPl.plants = [null, null, null, null];
      const freeIdx = nearPl.plants.findIndex((x) => !x);
      if (freeIdx < 0) { addToast('На этой грядке уже заняты все 4 места!', 'red'); state.fireCd = 0.35; return; }
      nearPl.plants[freeIdx] = { crop: item.plantCrop, growth: 8 };
      refreshPlanterVisual(nearPl);
      pub(`build/${nearPl.id}`, cleanPieceForNet(nearPl), true);
      slotObj.qty--;
      if (slotObj.qty <= 0) state.hotbar[state.curSlot] = null;
      sfx.buildPlace();
      addToast(`🌱 Посажено: ${item.name} (${freeIdx + 1}/4)! Поставьте Разбрызгиватель для ×4 роста!`, 'green', item.id);
      state.fireCd = 0.35; rebuildViewmodel(); updateHUD();
      return;
    }
    if (item.usable) {
      useConsumableSlot({ area: 'hotbar', idx: state.curSlot });
      state.fireCd = 0.55;
      return;
    }

    // 0.5. Armor item in hotbar -> quick equip!
    if (item.cat === 'armor') {
      quickTransfer({ area: 'hotbar', idx: state.curSlot });
      state.fireCd = 0.35;
      return;
    }

    // 1. BUILDING PLAN / DEPLOYABLE / SEPARATE CRAFTABLE DOORS & WINDOWS
    if (item.cat === 'window_item') {
      const tgt = getAimedPiece(5.5);
      if (!tgt || tgt.kind !== 'window') {
        addToast('Наведите окно на Оконный проём (постройте его через План постройки)!', '', item.id); return;
      }
      if (tgt.winTier > 0 && !canAccessPiece(tgt)) { addToast('В чужом проёме уже стоит окно!', 'red'); return; }
      if (tgt.winTier >= item.winTier) { addToast('В проёме уже стоит такое же или более прочное окно!', ''); return; }
      tgt.winTier = item.winTier;
      tgt.winHp = item.winHp;
      tgt.winMaxHp = item.winHp;
      const clean = cleanPieceForNet(tgt);
      upsertWorldPiece(clean);
      pub(`build/${tgt.id}`, clean, true);
      slotObj.qty--;
      if (slotObj.qty <= 0) state.hotbar[state.curSlot] = null;
      rebuildViewmodel(); sfx.buildPlace();
      addToast(`🪟 Установлено: ${item.name} (${item.winHp} HP)!`, 'green', item.id);
      state.fireCd = 0.35; updateHUD();
      return;
    }
    if (item.cat === 'door') {
      const tgt = getAimedPiece(5.5);
      if (!tgt || tgt.kind !== 'doorway') {
        addToast('Наведите дверь на Дверной проём (постройте его через План постройки)!', '', item.id); return;
      }
      if (tgt.doorTier > 0 && !canAccessPiece(tgt)) { addToast('В чужом проёме уже стоит дверь!', 'red'); return; }
      const curHp = DOOR_DEFS[tgt.doorTier]?.hp || 0;
      if (tgt.doorTier === item.doorTier || curHp >= item.doorHp) { addToast('В проёме уже стоит такая же или более прочная дверь!', ''); return; }
      tgt.doorTier = item.doorTier;
      tgt.doorHp = item.doorHp;
      tgt.doorMaxHp = item.doorHp;
      tgt.open = false;
      const clean = cleanPieceForNet(tgt);
      upsertWorldPiece(clean);
      pub(`build/${tgt.id}`, clean, true);
      slotObj.qty--;
      if (slotObj.qty <= 0) state.hotbar[state.curSlot] = null;
      rebuildViewmodel(); sfx.buildPlace();
      addToast(`🚪 Установлена ${item.name} (${item.doorHp} HP)!`, 'green', item.id);
      state.fireCd = 0.35; updateHUD();
      return;
    }
    if (item.id === 'wire_tool' || item.id === 'hose_tool') {
      const isHose = item.id === 'hose_tool';
      state.fireCd = 0.25;
      const tgt = getAimedElectricPiece(9.5, isHose ? 'water' : 'elec');
      if (!tgt) {
        if (wireDraftFromId) {
          wireDraftFromId = null; wireDraftLine.visible = false;
          addToast(isHose ? '💧 Протяжка шланга отменена' : '⚡ Протяжка провода отменена', '');
        } else {
          addToast(
            isHose
              ? '💧 Наведите Шланг на Водяной насос / Опреснитель / Разбрызгиватель и нажмите ЛКМ!'
              : '⚡ Наведите на электроприбор (Ветряк / Солн. панель / Аккумулятор / Выключатель / Лампу / Турель) и нажмите ЛКМ!',
            '', item.id
          );
        }
        return;
      }
      if (!wireDraftFromId) {
        if (getMaxOutputs(tgt.kind) <= 0) { addToast(isHose ? 'У этого элемента водопровода нет выхода (только вход)!' : 'У этого прибора нет выхода!', 'red'); return; }
        const curOuts = Object.values(worldWires).filter((w) => w.fromId === tgt.id).length;
        if (curOuts >= getMaxOutputs(tgt.kind)) {
          addToast(`У ${ITEMS[tgt.kind]?.name || tgt.kind} все выходы заняты (${curOuts}/${getMaxOutputs(tgt.kind)})! ПКМ — срезать.`, 'red');
          return;
        }
        wireDraftFromId = tgt.id;
        sfx.equip();
        addToast(
          isHose
            ? `💧 Шланг от [${ITEMS[tgt.kind]?.name || tgt.kind}] → наведите на цель (Опреснитель / Разбрызгиватель) и нажмите ЛКМ`
            : `⚡ Провод от [${ITEMS[tgt.kind]?.name || tgt.kind}] → наведите на цель и нажмите ЛКМ (ПКМ — отмена)`,
          'green', item.id
        );
      } else {
        const src = worldPieces[wireDraftFromId];
        if (!src || src.id === tgt.id) {
          wireDraftFromId = null; wireDraftLine.visible = false;
          addToast(isHose ? '💧 Протяжка шланга отменена' : '⚡ Протяжка провода отменена', '');
          return;
        }
        if (isHose && src.kind === 'water_pump' && tgt.kind === 'sprinkler') {
          addToast('🧪 Сначала подключите Шланг от Насоса к Опреснителю, а затем от Опреснителя к Разбрызгивателю!', 'red', 'water_purifier');
          return;
        }
        if (!canAcceptInput(tgt.kind)) { addToast(`${ITEMS[tgt.kind]?.name || tgt.kind} не принимает входящее подключение!`, 'red'); return; }
        const dup = Object.values(worldWires).some((w) => (w.fromId === src.id && w.toId === tgt.id) || (w.fromId === tgt.id && w.toId === src.id));
        if (dup) { addToast(isHose ? 'Эти узлы водопровода уже соединены шлангом!' : 'Эти приборы уже соединены проводом!', 'red'); wireDraftFromId = null; wireDraftLine.visible = false; return; }
        const curIns = Object.values(worldWires).filter((w) => w.toId === tgt.id).length;
        if (curIns >= 1) { addToast(`Вход у ${ITEMS[tgt.kind]?.name || tgt.kind} уже занят! ПКМ — срезать старый.`, 'red'); return; }
        const wid = (isHose ? 'h_' : 'w_') + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5);
        const wData = { id: wid, fromId: src.id, toId: tgt.id };
        upsertWorldWire(wData);
        pub(`wire/${wid}`, wData, true);
        wireDraftFromId = null; wireDraftLine.visible = false;
        sfx.buy();
        addToast(
          isHose
            ? `💧 Шланг подключён: ${ITEMS[src.kind]?.name} → ${ITEMS[tgt.kind]?.name}!`
            : `⚡ Провод подключён: ${ITEMS[src.kind]?.name} → ${ITEMS[tgt.kind]?.name}!`,
          'green', item.id
        );
      }
      return;
    }
    if (item.id === 'plan' || item.placeKind) {
      if (!ghostSnap) return;
      if (ghostSnap.blocked) { addToast('❌ Нельзя строить прямо внутри РТшки!', 'red'); return; }
      if (item.id === 'plan') {
        const bp = BUILD_PIECES[state.buildIdx % BUILD_PIECES.length];
        if (countItem('wood') < bp.costWood) { addToast(`Нужно ${bp.costWood} Дерева!`, 'red', 'wood'); return; }
        consumeItem('wood', bp.costWood);
        const pid = 'b_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5);
        const data = {
          id: pid, kind: bp.id, x: +ghostSnap.x.toFixed(2), y: +ghostSnap.y.toFixed(2), z: +ghostSnap.z.toFixed(2),
          rot: ghostSnap.rot, tier: 0, hp: BUILD_TIERS[0].hp, maxHp: BUILD_TIERS[0].hp,
          ownerId: myId, teamId: state.teamId || null, open: false
        };
        if (bp.id === 'doorway') { data.doorTier = 0; data.doorHp = 0; data.doorMaxHp = 0; }
        upsertWorldPiece(data); pub(`build/${pid}`, data, true);
        sfx.buildPlace(); state.fireCd = 0.25; updateHUD();
      } else {
        const pid = 'd_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5);
        const deployHp = item.placeHp || 300;
        const deployTier = item.placeKind === 'ext_wall_stone' || item.placeKind === 'ext_gate_stone' ? 2 : 1;
        const data = {
          id: pid, kind: item.placeKind, x: +ghostSnap.x.toFixed(2), y: +ghostSnap.y.toFixed(2), z: +ghostSnap.z.toFixed(2),
          rot: ghostSnap.rot, tier: deployTier, hp: deployHp, maxHp: deployHp,
          ownerId: myId, teamId: state.teamId || null, open: false
        };
        if (item.placeKind === 'box') data.slots = new Array(18).fill(null);
        if (item.placeKind === 'tc') data.slots = new Array(12).fill(null);
        if (item.placeKind === 'furnace') { data.slots = new Array(9).fill(null); data.lit = true; }
        if (item.placeKind === 'campfire') { data.slots = new Array(6).fill(null); data.lit = true; }
        if (item.placeKind === 'battery') { data.charge = 400; }
        if (item.placeKind === 'elec_switch') { data.on = true; }
        if (item.placeKind === 'auto_turret') { data.slots = new Array(7).fill(null); data.auth = [myId]; }
        upsertWorldPiece(data); pub(`build/${pid}`, data, true);
        slotObj.qty--;
        if (slotObj.qty <= 0) state.hotbar[state.curSlot] = null;
        rebuildViewmodel(); sfx.buildPlace();
        addToast(`Установлено: ${item.name}!`, 'green', item.id);
        state.fireCd = 0.35; updateHUD();
      }
      return;
    }

    // 2. CODE LOCK INSTALLATION ON DOOR / COMPOUND GATE / BOX / TC!
    if (item.id === 'codelock') {
      const target = getAimedPiece(5.5);
      if (!target || (target.kind !== 'doorway' && target.kind !== 'ext_gate_wood' && target.kind !== 'ext_gate_stone' && target.kind !== 'box' && target.kind !== 'tc')) {
        addToast('Наведите Кодовый замок на Дверь, Ворота, Сундук или Шкаф (TC)!', '', 'codelock'); return;
      }
      if (target.kind === 'doorway' && !(target.doorTier > 0)) {
        addToast('Сначала скрафтите и поставьте дверь (Деревянную/Железную/МВК) в проём!', 'red', 'door_wood'); return;
      }
      if (!canAccessPiece(target)) { addToast('Нельзя поставить замок на чужую постройку!', 'red'); return; }
      slotObj.qty--;
      if (slotObj.qty <= 0) state.hotbar[state.curSlot] = null;
      rebuildViewmodel(); updateHUD();
      openCodeLockModal(target, 'set');
      return;
    }

    // 2.5 HAMMER QUICK TAP = REPAIR (HOLD MOUSE BUTTON = RADIAL MATERIAL UPGRADE WHEEL!)
    if (item.id === 'hammer') {
      state.swingT = 1.0; state.fireCd = 0.35;
      const target = getAimedPiece(5.8);
      if (!target || !STRUCTURAL_KINDS.has(target.kind)) {
        addToast('Наведите киянку на стену/фундамент и ЗАЖМИТЕ ПКМ/ЛКМ для выбора материала', '', 'hammer'); return;
      }
      if (target.hp < target.maxHp) {
        repairBuildingPiece(target);
      } else {
        addToast('Зажмите ПКМ или ЛКМ — откроется колесо выбора материала (Дерево/Камень/Металл)!', '', 'hammer');
      }
      return;
    }

    // 2.8 THROWABLE TIMED EXPLOSIVES (C4 & DYNAMITE BUNDLE) + FLYING RPG ROCKETS!
    if (item.throwable === 'c4raid' || item.throwable === 'dynamite') {
      state.swingT = 1.0; state.fireCd = item.rate || 1.0;
      const o = camera.position;
      const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      const isC4 = item.throwable === 'c4raid';
      const mesh = isC4 ? createDetailedC4Mesh(1.45) : createDynamiteBundleMesh(1.45);
      mesh.position.set(o.x + dir.x * 0.8, o.y - 0.1 + dir.y * 0.8, o.z + dir.z * 0.8);
      fxGroup.add(mesh);
      const throwSpd = isC4 ? 13.5 : 16.5;
      activeExplosives.push({
        kind: item.throwable, label: item.name, mesh,
        x: mesh.position.x, y: mesh.position.y, z: mesh.position.z,
        vx: dir.x * throwSpd, vy: dir.y * throwSpd + 2.8, vz: dir.z * throwSpd,
        stuck: false, timer: item.fuseTime || 4.0,
        raidDmg: item.raidDmg || 600, splashR: item.splashR || 5.5
      });
      sfx.bow();
      addToast(isC4 ? '💣 Заряд C4 активирован! Отходите — взрыв через 4 сек!' : '🧨 Фитиль подожжён! Связка динамита взорвётся через 3.5 сек!', 'green', item.id);
      slotObj.qty--;
      if (slotObj.qty <= 0) state.hotbar[state.curSlot] = null;
      rebuildViewmodel(); updateHUD();
      return;
    }
    if (item.isRocket) {
      if (state.reloading) return;
      ensureSlotDur(slotObj);
      if (item.maxDur && slotObj.dur <= 0) {
        sfx.emptyClick(); state.fireCd = 0.35;
        addToast(`🔧 ${item.name} сломана (0%)! Почините на Ремонтном верстаке [E]!`, 'red', item.id);
        return;
      }
      ensureSlotAmmo(slotObj);
      if (slotObj.ammo <= 0) {
        sfx.emptyClick();
        state.fireCd = 0.35;
        const rAid = getActiveAmmoId(item) || 'ammo_rocket';
        if (countItem(rAid) > 0) {
          addToast('🔄 Ракетница пуста — заряжаем ракету...', '', rAid);
          startReload(rAid);
        } else {
          addToast(`Нет ракет (${ITEMS[rAid]?.name || 'Боевая ракета'})! Скрафтите в Tab или смените тип [T]`, 'red', rAid);
        }
        return;
      }
      const ammoId = slotObj.ammoId || getActiveAmmoId(item) || 'ammo_rocket';
      const rIt = ITEMS[ammoId] || ITEMS.ammo_rocket;
      slotObj.ammo = Math.max(0, slotObj.ammo - 1);
      wearSlotDurability(slotObj, 3);
      state.fireCd = item.rate || 1.6;
      state.recoilT = 1.0;
      const o = camera.position;
      const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      const rMesh = createFlyingRocketMesh(rIt.ammoMod || 'std');
      rMesh.position.set(o.x + dir.x * 1.1, o.y - 0.12 + dir.y * 1.1, o.z + dir.z * 1.1);
      fxGroup.add(rMesh);
      const spd = rIt.speed || 46;
      activeRockets.push({
        mesh: rMesh, mod: rIt.ammoMod || 'std', label: rIt.name,
        x: rMesh.position.x, y: rMesh.position.y, z: rMesh.position.z,
        vx: dir.x * spd, vy: dir.y * spd, vz: dir.z * spd,
        raidDmg: rIt.raidDmg || 520, splashR: rIt.splashR || 5.8, isBurn: Boolean(rIt.burn), t: 0
      });
      sfx.play('explode', 0.55); sfx.noise(0.32, 'bandpass', 950, 260, 1.2, 0.35);
      triggerDynamicFlash(o.x + dir.x * 1.2, o.y, o.z + dir.z * 1.2, 0xff7b29, 5.2, 0.14);
      state.shakeT = Math.max(state.shakeT, 0.35);
      updateHUD();
      return;
    }

    // 3. WEAPONS, BOW, TOOLS & C4 RAIDING (PER-WEAPON MAGAZINES + REAL RELOAD + DURABILITY WEAR + SOFT-SIDE WALL PICKING!)
    if (state.reloading) return;
    if (item.maxDur) {
      ensureSlotDur(slotObj);
      if (slotObj.dur <= 0) {
        sfx.emptyClick();
        state.fireCd = 0.35;
        addToast(`🔧 ${item.name} СЛОМАН (0%)! Почините на Ремонтном верстаке [E]!`, 'red', item.id);
        return;
      }
    }
    let activeAmmo = null;
    if (item.mag && item.id !== 'bow') {
      ensureSlotAmmo(slotObj);
      if (slotObj.ammo <= 0) {
        sfx.emptyClick();
        state.fireCd = 0.35;
        const aid = getActiveAmmoId(item) || item.ammoType || 'ammo_pistol';
        if (countItem(aid) > 0) {
          addToast('🔄 Магазин пуст — перезарядка [R]!', '', aid);
          startReload(aid);
        } else {
          addToast(`Магазин пуст! Нет патронов (${ITEMS[aid]?.name || aid}) — скрафтите в Tab или смените тип [T]`, 'red', aid);
        }
        return;
      }
      const ammoId = slotObj.ammoId || getActiveAmmoId(item) || item.ammoType || 'ammo_pistol';
      activeAmmo = ITEMS[ammoId] || null;
      slotObj.ammo = Math.max(0, slotObj.ammo - 1);
      wearSlotDurability(slotObj, 1);
    } else if (item.id === 'bow') {
      wearSlotDurability(slotObj, 1);
    }
    state.fireCd = item.rate || 0.5;
    if (item.melee) state.swingT = 1.0;
    else state.recoilT = 1.0;

    const o = camera.position;
    const pellets = item.pellets || 1;
    const baseDir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    const spread = (item.spread || 0) * (state.aiming ? 0.35 : 1.0) * (activeAmmo?.spreadMult || 1.0);
    const dmgMult = activeAmmo?.dmgMult || 1.0;
    const rangeMult = activeAmmo?.rangeMult || 1.0;
    const isExpAmmo = Boolean(activeAmmo?.explosive);
    const isIncAmmo = Boolean(activeAmmo?.burn);
    const tracerColor = isExpAmmo ? 0xef4444 : (isIncAmmo ? 0xf97316 : (activeAmmo?.ammoMod === 'hv' ? 0x38bdf8 : 0xfde047));

    if (item.id === 'bow') sfx.bow();
    else if (item.id === 'c4raid') sfx.play('explode', 0.9);
    else if (item.sfx) {
      sfx.shoot(item.sfx, 0);
      triggerDynamicFlash(o.x + baseDir.x * 1.1, o.y - 0.1, o.z + baseDir.z * 1.1, isIncAmmo || isExpAmmo ? 0xff6b2b : 0xffd27a, 3.8, 0.08);
    }

    let hitSomething = false;
    for (let pi = 0; pi < pellets; pi++) {
      const d = baseDir.clone();
      if (spread > 0) {
        d.x += (Math.random() - 0.5) * spread * 2;
        d.y += (Math.random() - 0.5) * spread * 2;
        d.z += (Math.random() - 0.5) * spread * 2;
        d.normalize();
      }
      const range = (item.range || 3.5) * rangeMult;

      // Check Real Remote Players
      let hitP = null, hitDist = range, isHead = false;
      Object.values(remotePlayers).forEach((rp) => {
        if (!rp.alive) return;
        const vx = rp.x - o.x, vy = (rp.y + 1.1) - o.y, vz = rp.z - o.z;
        const proj = vx * d.x + vy * d.y + vz * d.z;
        if (proj < 0.3 || proj > hitDist) return;
        const px = o.x + d.x * proj, py = o.y + d.y * proj, pz = o.z + d.z * proj;
        if (Math.hypot(px - rp.x, pz - rp.z) < 0.52 && py >= rp.y && py <= rp.y + 1.98) {
          hitDist = proj; hitP = rp; isHead = py >= rp.y + 1.48;
        }
      });

      if (hitP) {
        hitSomething = true;
        const isMate = Boolean(state.teamId && hitP.teamId === state.teamId);
        if (isInSafeZone(state.pos.x, state.pos.z) || isInSafeZone(hitP.x, hitP.z)) {
          addToast('🛡️ В Мирной зоне (Outpost) PvP отключён!', 'green');
        } else if (isMate) addToast('⚠️ Это ваш тиммейт!', '');
        else {
          const dmg = Math.round((item.dmg || 20) * dmgMult * (isHead ? 1.8 : 1.0));
          pub('hit', { victim: hitP.id, dmg, killerName: save.name, melee: Boolean(item.melee) });
          sfx.play(isHead ? 'headshot' : 'hit', 0.85);
          if (isExpAmmo && pi === 0) sfx.play('explode', 0.55);
          showHitmarker(isHead);
          const hx = o.x + d.x * hitDist, hy = o.y + d.y * hitDist, hz = o.z + d.z * hitDist;
          spawnHitSpark(hx, hy, hz, isExpAmmo ? 0xf97316 : (isIncAmmo ? 0xfb923c : 0xdc2626), isExpAmmo ? 0.58 : (isIncAmmo ? 0.32 : 0.16));
        }
      }

      // Check Patrol Helicopter in the Sky (Shooting it down + Rotor Weakspot x2 Crit!)
      if (!hitP && !hitSomething && !item.melee && patrolHeli.active && patrolHeli.state === 'patrol') {
        const vx = patrolHeli.x - o.x, vy = patrolHeli.y - o.y, vz = patrolHeli.z - o.z;
        const proj = vx * d.x + vy * d.y + vz * d.z;
        if (proj > 4 && proj < Math.max(range, 260)) {
          const px = o.x + d.x * proj, py = o.y + d.y * proj, pz = o.z + d.z * proj;
          const distToHeli = Math.hypot(px - patrolHeli.x, (py - patrolHeli.y) * 1.45, pz - patrolHeli.z);
          if (distToHeli < 6.4) {
            hitSomething = true; hitDist = proj;
            const isRotorCrit = py > patrolHeli.y + 1.55 || Math.hypot(px - patrolHeli.x, pz - patrolHeli.z) > 4.2;
            const hDmg = Math.round((item.dmg || 25) * dmgMult * (isRotorCrit ? 2.0 : 1.0));
            damagePatrolHeli(hDmg, isRotorCrit);
            spawnHitSpark(px, py, pz, isRotorCrit ? 0x38bdf8 : 0xf97316, isRotorCrit ? 0.55 : 0.34);
          }
        }
      }

      // Check Hostile NPC Scientists!
      if (!hitP) {
        let hitSci = null, sciDist = hitDist, sciHead = false;
        for (const sc of scientists) {
          if (!sc.alive) continue;
          const vx = sc.x - o.x, vy = (sc.y + 1.05) - o.y, vz = sc.z - o.z;
          const proj = vx * d.x + vy * d.y + vz * d.z;
          if (proj < 0.3 || proj > sciDist) continue;
          const px = o.x + d.x * proj, py = o.y + d.y * proj, pz = o.z + d.z * proj;
          if (Math.hypot(px - sc.x, pz - sc.z) < 0.56 && py >= sc.y && py <= sc.y + 1.98) {
            sciDist = proj; hitSci = sc; sciHead = py >= sc.y + 1.46;
          }
        }
        if (hitSci) {
          hitSomething = true; hitDist = sciDist;
          const dmg = Math.round((item.dmg || 20) * dmgMult * (sciHead ? 1.8 : 1.0));
          damageScientist(hitSci, dmg, sciHead);
          if (isExpAmmo && pi === 0) sfx.play('explode', 0.52);
          const hx = o.x + d.x * sciDist, hy = o.y + d.y * sciDist, hz = o.z + d.z * sciDist;
          spawnHitSpark(hx, hy, hz, isExpAmmo ? 0xf97316 : (isIncAmmo ? 0xfb923c : 0x38bdf8), isExpAmmo ? 0.55 : (isIncAmmo ? 0.30 : 0.16));
        }
      }

      // Check Wild Animals (Boars & Bears) — Combat when alive, Rock/Hatchet Harvesting when Corpse!
      if (!hitP && !hitSomething) {
        let hitAn = null, anDist = hitDist, anHead = false;
        for (const a of animals) {
          if (a.state === 'respawning') continue;
          if (a.state === 'corpse' && (!item.melee || pi > 0)) continue;
          const maxR = a.state === 'corpse' ? (state.thirdPerson ? 6.8 : 4.5) : anDist;
          const cy = a.y + (a.state === 'corpse' ? 0.35 : a.height * 0.55);
          const vx = a.x - o.x, vy = cy - o.y, vz = a.z - o.z;
          const proj = vx * d.x + vy * d.y + vz * d.z;
          if (proj < 0.2 || proj > Math.min(anDist, maxR)) continue;
          const perp = Math.hypot(vx - d.x * proj, vy - d.y * proj, vz - d.z * proj);
          if (perp < a.radius + (a.state === 'corpse' ? 0.65 : 0.28)) {
            anDist = proj; hitAn = a;
            const py = o.y + d.y * proj;
            anHead = a.state === 'alive' && py > a.y + a.height * 0.68;
          }
        }
        if (hitAn) {
          hitSomething = true; hitDist = anDist;
          if (hitAn.state === 'alive') {
            const dmg = Math.round((item.dmg || 20) * dmgMult * (anHead ? 1.65 : 1.0));
            damageAnimal(hitAn, dmg, anHead);
            const hx = o.x + d.x * anDist, hy = o.y + d.y * anDist, hz = o.z + d.z * anDist;
            spawnHitSpark(hx, hy, hz, isExpAmmo ? 0xf97316 : 0xdc2626, isExpAmmo ? 0.5 : 0.20);
          } else if (hitAn.state === 'corpse' && pi === 0) {
            harvestAnimalCarcass(hitAn, item);
          }
        }
      }

      // Check Harvestable Crashed Patrol Helicopter Wreck (JACKHAMMER -> MASSIVE HQM + METAL + CHARCOAL!)
      if (!hitP && !hitSomething && item.melee && pi === 0 && heliWreck && heliWreck.alive) {
        const vx = heliWreck.x - o.x, vy = (heliWreck.y + 1.15) - o.y, vz = heliWreck.z - o.z;
        const proj = vx * d.x + vy * d.y + vz * d.z;
        const distW = Math.hypot(o.x - heliWreck.x, o.z - heliWreck.z);
        if ((proj > -1.0 && proj < 6.4 && Math.hypot(vx - d.x * Math.max(0, proj), vy - d.y * Math.max(0, proj), vz - d.z * Math.max(0, proj)) < 4.3) || distW < 4.5) {
          hitSomething = true;
          hitDist = Math.max(1.2, Math.min(5.2, proj > 0 ? proj : 2.6));
          const hx = o.x + d.x * hitDist, hy = o.y + d.y * hitDist, hz = o.z + d.z * hitDist;
          if (item.isJackhammer) {
            const hqmGain = 8 + Math.floor(Math.random() * 5);
            const metGain = 38 + Math.floor(Math.random() * 22);
            const coalGain = 8 + Math.floor(Math.random() * 7);
            addItem('hqm', hqmGain); addItem('metal', metGain); addItem('charcoal', coalGain);
            heliWreck.hp -= 55;
            sfx.jackhammer(); sfx.sweetSpotOre(4);
            showHitmarker(true);
            spawnHitSpark(hx, hy, hz, 0x38bdf8, 0.38);
            addToast(`⛏️ БУР ПО ВЕРТОЛЁТУ! +${hqmGain} МВК • +${metGain} Металл • +${coalGain} Уголь`, 'green', 'hqm');
          } else {
            const hqmGain = item.id === 'pickaxe' ? (2 + Math.floor(Math.random() * 2)) : 1;
            const metGain = 14 + Math.floor(Math.random() * 12);
            addItem('hqm', hqmGain); addItem('metal', metGain);
            heliWreck.hp -= 24;
            sfx.mineRock();
            spawnHitSpark(hx, hy, hz, 0xfacc15, 0.24);
            addToast(`🚁 Обломки вертолёта: +${hqmGain} МВК • +${metGain} Металл (бейте Буром — выпадет в 5× больше МВК!)`, '', 'hqm');
          }
          if (heliWreck.hp <= 0) {
            heliWreck.alive = false;
            if (heliWreck.mesh) { airdropGroup.remove(heliWreck.mesh); heliWreck.mesh = null; }
            heliWreckMesh = null;
            addItem('hqm', 25); addItem('metal', 85); addItem('tech_trash', 2);
            sfx.play('explode', 0.65);
            addToast('💥 Обломки вертолёта полностью разобраны! Бонус: +25 МВК, +85 Металл и +2 Старые микросхемы!', 'green', 'tech_trash');
          }
        }
      }

      // Check Resource Nodes (Trees, Ores, Barrels) — Spatial Chunk Lookup + Red Tree 'X' & Ore Spark Weakspot Crits!
      if (!hitP && !hitSomething && pi === 0) {
        let bestNode = null, bestND = Math.min(range, item.melee ? (state.thirdPerson ? 7.2 : 4.6) : 45);
        const nearNodes = getNearbyResourceNodes(o.x, o.z, bestND + 4);
        for (let i = 0; i < nearNodes.length; i++) {
          const nd = nearNodes[i];
          if (!nd.alive || nd.kind === 'hemp' || nd.kind === 'crate' || nd.kind === 'mil_crate' || nd.kind === 'keycard_pickup' || nd.kind === 'locked_crate') continue;
          const cy = nd.y + (nd.kind === 'tree' ? 1.55 : 0.72);
          const vx = nd.x - o.x, vy = cy - o.y, vz = nd.z - o.z;
          const proj = vx * d.x + vy * d.y + vz * d.z;
          if (proj < 0.2 || proj > bestND) continue;
          const perp = Math.hypot(vx - d.x * proj, vy - d.y * proj, vz - d.z * proj);
          if (perp < nd.r + 0.68) { bestND = proj; bestNode = nd; }
        }
        if (bestNode) {
          hitSomething = true; hitDist = bestND;
          const hx = o.x + d.x * bestND, hy = o.y + d.y * bestND, hz = o.z + d.z * bestND;
          let hitWeakspot = false;
          if (bestNode.kind === 'tree' || isOreNodeKind(bestNode.kind)) {
            ensureNodeWeakspot(bestNode, state.pos.x, state.pos.z);
            const wp = getNodeWeakspotPos(bestNode);
            // Distance from ray to weakspot marker (generous & crisp!)
            const wvx = wp.x - o.x, wvy = wp.y - o.y, wvz = wp.z - o.z;
            const wProj = wvx * d.x + wvy * d.y + wvz * d.z;
            const wPerp = Math.hypot(wvx - d.x * wProj, wvy - d.y * wProj, wvz - d.z * wProj);
            const tol = bestNode.kind === 'tree' ? 0.68 : 0.80;
            if (wPerp < tol && Math.hypot(hx - wp.x, hy - wp.y, hz - wp.z) < tol * 2.1) {
              hitWeakspot = true;
            }
          }
          harvestNode(bestNode, item, hitWeakspot);
          spawnHitSpark(hx, hy, hz, hitWeakspot ? (bestNode.kind === 'tree' ? 0xef4444 : 0x38bdf8) : (bestNode.kind === 'tree' ? 0xb48248 : 0xfacc15), hitWeakspot ? 0.34 : 0.16);
        }
      }

      // Check Raiding & AUTHENTIC RUST SOFT-SIDE WALL PICKING («Система выдалбливания стен»!)
      if (!hitP && !hitSomething && pi === 0) {
        const bp = getAimedPiece(item.id === 'c4raid' ? 6.5 : (item.melee ? 4.8 : 42));
        const isPickableMelee = Boolean(item.melee && !item.throwable);
        if (bp && (item.id === 'c4raid' || isExpAmmo || isIncAmmo || isPickableMelee || !canAccessPiece(bp))) {
          const isSoftSide = isPickableMelee ? isHittingSoftSide(bp, camera.position) : false;
          const bTier = bp.tier || 0;
          let rdmg;
          if (item.raidDmg) {
            rdmg = Math.round(item.raidDmg);
          } else if (activeAmmo?.raidDmg) {
            const woodBonus = (isIncAmmo && bTier <= 1) ? 1.8 : 1.0;
            rdmg = Math.round(activeAmmo.raidDmg * woodBonus);
          } else if (isPickableMelee) {
            const pickBase = item.pickDmg || Math.max(7, Math.round((item.dmg || 14) * 0.65));
            const isWoodPiece = bTier === 1 || bp.kind === 'ext_wall_wood' || bp.kind === 'ext_gate_wood';
            const isStonePiece = bTier === 2 || bp.kind === 'ext_wall_stone' || bp.kind === 'ext_gate_stone';
            if (bTier === 0) {
              rdmg = Math.max(25, pickBase * 2); // Солома ломается с любой стороны!
            } else if (isSoftSide) {
              if (isWoodPiece) rdmg = Math.round(pickBase * (item.id === 'hatchet' || item.isChainsaw ? 1.55 : 1.0));
              else if (isStonePiece) rdmg = Math.round(pickBase * (item.id === 'pickaxe' || item.isJackhammer ? 1.30 : 0.72));
              else rdmg = Math.max(4, Math.round(pickBase * 0.38)); // Металл / МВК
            } else {
              // Hard exterior side: tiny chip damage — encourages finding Soft Side or explosives!
              rdmg = isWoodPiece ? 3 : (isStonePiece ? 2 : 1);
            }
            wearSlotDurability(slotObj, (item.isJackhammer || item.isChainsaw) ? 2 : 4);
            if (item.isJackhammer) sfx.jackhammer();
            else if (item.isChainsaw) sfx.chainsaw();
            else if (isWoodPiece || bTier === 0) sfx.chopWood();
            else sfx.mineRock();
            showHitmarker(isSoftSide || bTier === 0);
          } else {
            rdmg = Math.max(2, Math.round((item.dmg || 15) * 0.12));
          }
          hitSomething = true;
          if (isExpAmmo) {
            sfx.play('explode', 0.62);
            triggerDynamicFlash(bp.x, bp.y + 1.2, bp.z, 0xff6b1a, 5.5, 0.14);
          }
          spawnHitSpark(bp.x, bp.y + 1.2, bp.z, (item.id === 'c4raid' || isExpAmmo || isIncAmmo) ? 0xf97316 : (isSoftSide ? 0x4ade80 : 0xfbbf24), isExpAmmo ? 0.65 : (isSoftSide ? 0.28 : 0.16));
          if (bp.kind === 'doorway' && bp.doorTier > 0) {
            bp.doorHp = (bp.doorHp || DOOR_DEFS[bp.doorTier]?.hp || 200) - rdmg;
            if (bp.doorHp <= 0) {
              bp.doorTier = 0; bp.doorHp = 0; bp.doorMaxHp = 0; bp.open = false; bp.codeLock = false; bp.pin = null;
              const clean = cleanPieceForNet(bp);
              upsertWorldPiece(clean); pub(`build/${bp.id}`, clean, true);
              sfx.play('explode', 0.8); addToast('💥 Дверь выбита! Проём открыт!', 'green');
            } else {
              pub(`build/${bp.id}`, cleanPieceForNet(bp), true);
              addToast(`Урон по двери (${DOOR_DEFS[bp.doorTier]?.name || 'Дверь'}): -${rdmg} → ${bp.doorHp}/${bp.doorMaxHp} HP`, '');
            }
          } else if (bp.kind === 'window' && bp.winTier > 0) {
            bp.winHp = (bp.winHp || WINDOW_DEFS[bp.winTier]?.hp || 250) - rdmg;
            if (bp.winHp <= 0) {
              bp.winTier = 0; bp.winHp = 0; bp.winMaxHp = 0;
              const clean = cleanPieceForNet(bp);
              upsertWorldPiece(clean); pub(`build/${bp.id}`, clean, true);
              sfx.play('explode', 0.8); addToast('💥 Окно разбито!', 'green');
            } else {
              pub(`build/${bp.id}`, cleanPieceForNet(bp), true);
              addToast(`Урон по окну (${WINDOW_DEFS[bp.winTier]?.name || 'Окно'}): -${rdmg} → ${bp.winHp}/${bp.winMaxHp} HP`, '');
            }
          } else {
            bp.hp -= rdmg;
            if (bp.hp <= 0) {
              removeWorldPiece(bp.id); pub(`build/${bp.id}`, '', true);
              sfx.play('explode', 0.8); addToast('💥 Стена/постройка раздолблена и разрушена!', 'green');
            } else {
              pub(`build/${bp.id}`, cleanPieceForNet(bp), true);
              const sideLabel = isPickableMelee ? (bTier === 0 ? ' (Солома)' : (isSoftSide ? ' ⛏️ МЯГКАЯ СТОРОНА' : ' 🛡️ Крепкая сторона')) : '';
              addToast(`Урон${sideLabel}: -${rdmg} → ${Math.max(0, Math.round(bp.hp))}/${bp.maxHp} HP`, isSoftSide ? 'green' : '');
            }
          }
        }
      }

      if (!item.melee) {
        const ex = o.x + d.x * hitDist, ey = o.y + d.y * hitDist, ez = o.z + d.z * hitDist;
        spawnTracer(o.x + d.x * 0.7, o.y - 0.12, o.z + d.z * 0.7, ex, ey, ez, tracerColor);
        if (pi === 0) pub('shoot', { from: myId, sfx: item.sfx || '', ox: +o.x.toFixed(1), oy: +o.y.toFixed(1), oz: +o.z.toFixed(1), ex: +ex.toFixed(1), ey: +ey.toFixed(1), ez: +ez.toFixed(1) });
      }
    }

    if (item.consumable && hitSomething) {
      slotObj.qty--;
      if (slotObj.qty <= 0) state.hotbar[state.curSlot] = null;
      rebuildViewmodel();
    } else if (item.melee && hitSomething && item.maxDur && !item.throwable) {
      wearSlotDurability(slotObj, (item.isJackhammer || item.isChainsaw) ? 1 : 2);
    }
    updateHUD();
  }

  // Determines whether player is striking the vulnerable SOFT SIDE (interior/underside) vs HARD SIDE (exterior)!
  function isHittingSoftSide(bp, eyePos) {
    if (!bp || !eyePos) return false;
    if (bp.kind === 'floor' || bp.kind === 'tri_floor') return eyePos.y < bp.y + 2.80;
    if (bp.kind === 'foundation' || bp.kind === 'tri_foundation') return false;
    const ry = (bp.rot || 0) * (Math.PI / 2);
    const dx = eyePos.x - bp.x, dz = eyePos.z - bp.z;
    const localZ = -dx * Math.sin(ry) + dz * Math.cos(ry);
    if (bp.kind === 'wall' || bp.kind === 'doorway' || bp.kind === 'window') {
      return localZ > (-GRID_STEP / 2 + 0.14);
    }
    if (bp.kind === 'ext_wall_wood' || bp.kind === 'ext_wall_stone' || bp.kind === 'ext_gate_wood' || bp.kind === 'ext_gate_stone') {
      return localZ > 0;
    }
    return true;
  }

  // ==================== INTERACTIVE RUST REPAIR BENCH MODAL (REPAIR WORN/BROKEN TOOLS & WEAPONS!) ====================
  function openRepairBenchModal() {
    state.modalOpen = true; state.invOpen = false; state.mapOpen = false;
    if (document.pointerLockElement) document.exitPointerLock();
    const render = () => {
      const entries = [];
      state.hotbar.forEach((s, idx) => { if (s && ITEMS[s.id]?.maxDur) { ensureSlotDur(s); entries.push({ area: 'Хотбар #' + (idx + 1), slot: s }); } });
      state.inv.forEach((s, idx) => { if (s && ITEMS[s.id]?.maxDur) { ensureSlotDur(s); entries.push({ area: 'Инвентарь #' + (idx + 1), slot: s }); } });
      const damaged = entries.filter((e) => e.slot.dur < e.slot.maxDur);

      const rowsHtml = entries.length ? entries.map((e, ri) => {
        const it = ITEMS[e.slot.id];
        const baseMax = it.maxDur;
        const pct = Math.round((e.slot.dur / baseMax) * 100);
        const capPct = Math.round((e.slot.maxDur / baseMax) * 100);
        const needRepair = e.slot.dur < e.slot.maxDur;
        const missingFrac = (e.slot.maxDur - e.slot.dur) / baseMax;
        const cost = needRepair ? getRepairCost(e.slot.id, missingFrac) : null;
        const canAff = cost ? Object.entries(cost).every(([k, v]) => countItem(k) >= v) : false;
        const costStr = cost ? Object.entries(cost).map(([k, v]) => `<span style="color:${countItem(k) >= v ? '#86efac' : '#fca5a5'}">${ITEMS[k]?.name || k}: ${v}</span>`).join(' • ') : '<span style="color:#4ade80;">Полная прочность</span>';
        const barCol = pct > 50 ? '#4ade80' : (pct > 20 ? '#facc15' : '#ef4444');
        return `
          <div style="display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:10px;background:rgba(15,23,42,0.78);border:1px solid ${e.slot.dur <= 0 ? 'rgba(239,68,68,0.65)' : 'rgba(255,255,255,0.10)'};">
            <div style="width:44px;height:44px;flex-shrink:0;">${getItemSvg(e.slot.id)}</div>
            <div style="flex:1;min-width:0;">
              <div style="font-weight:850;font-size:13px;color:#f8fafc;">${escapeHtml(it.name)} <span style="font-size:10.5px;color:#94a3b8;font-weight:600;">(${e.area})</span></div>
              <div style="height:7px;border-radius:4px;background:#0f172a;overflow:hidden;margin:4px 0;position:relative;">
                <div style="position:absolute;right:0;top:0;bottom:0;width:${100 - capPct}%;background:rgba(185,28,28,0.72);"></div>
                <div style="height:100%;width:${pct}%;background:${barCol};"></div>
              </div>
              <div style="font-size:11px;color:#cbd5e1;">Прочность: <b style="color:${barCol}">${Math.round(e.slot.dur)}/${Math.round(e.slot.maxDur)}</b> (потолок ${capPct}%) • ${costStr}</div>
            </div>
            ${needRepair
              ? `<button type="button" class="btn ${canAff ? 'green' : 'sec'} sm" data-rep-idx="${ri}" ${canAff ? '' : 'disabled'}>🔧 Починить</button>`
              : `<span style="font-size:11px;font-weight:800;color:#4ade80;padding:4px 8px;">✅ Целый</span>`}
          </div>
        `;
      }).join('') : `<div style="text-align:center;color:#94a3b8;padding:24px;">У вас нет инструментов или оружия с износом.</div>`;

      showModal(`
        <div class="m-head">
          <div class="logo" style="font-size:21px;">🔧 РЕМОНТНЫЙ ВЕРСТАК</div>
          <div style="display:flex;gap:6px;">
            ${damaged.length > 0 ? `<button type="button" class="btn green sm" id="rep-all">⚡ Починить всё (${damaged.length})</button>` : ''}
            <button type="button" class="btn sec sm" id="rep-close">✕ Закрыть</button>
          </div>
        </div>
        <div style="font-size:12px;color:#cbd5e1;margin-bottom:10px;">
          Инструменты и оружие теряют прочность при добыче, стрельбе и выдалбливании стен. Как в Rust, каждый ремонт снижает максимальный потолок прочности на 12%.
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;max-height:420px;overflow-y:auto;">${rowsHtml}</div>
      `, true);

      const doRepairSlot = (slot) => {
        const it = ITEMS[slot.id];
        const missingFrac = (slot.maxDur - slot.dur) / it.maxDur;
        const cost = getRepairCost(slot.id, missingFrac);
        if (!cost || !Object.entries(cost).every(([k, v]) => countItem(k) >= v)) return false;
        Object.entries(cost).forEach(([k, v]) => consumeItem(k, v));
        slot.maxDur = Math.max(Math.round(it.maxDur * 0.35), Math.round(slot.maxDur * 0.88));
        slot.dur = slot.maxDur;
        return true;
      };

      document.getElementById('rep-close').onclick = () => closeModal();
      const repAllBtn = document.getElementById('rep-all');
      if (repAllBtn) {
        repAllBtn.onclick = () => {
          let fixed = 0;
          damaged.forEach((e) => { if (doRepairSlot(e.slot)) fixed++; });
          if (fixed > 0) {
            sfx.upgrade();
            addToast(`🔧 Починено предметов: ${fixed}!`, 'green', 'repair_bench');
            updateHUD(); render();
          } else {
            addToast('Не хватает ресурсов для починки!', 'red');
          }
        };
      }
      modalBox.querySelectorAll('[data-rep-idx]').forEach((b) => {
        b.onclick = () => {
          const e = entries[Number(b.dataset.repIdx)];
          if (e && doRepairSlot(e.slot)) {
            sfx.upgrade();
            addToast(`🔧 Починено: ${ITEMS[e.slot.id].name} (${Math.round(e.slot.dur)}/${Math.round(e.slot.maxDur)})!`, 'green', e.slot.id);
            updateHUD(); render();
          }
        };
      });
    };
    render();
  }

  function harvestNode(nd, item, hitWeakspot = false) {
    const isChainsaw = Boolean(item.isChainsaw);
    const isJack = Boolean(item.isJackhammer);
    // Chainsaw Turbo bonus when carrying Low Grade Fuel (consumes 1 TНК per 18 ticks)!
    let turboMult = 1.0;
    if (isChainsaw && countItem('lowgrade') > 0) {
      turboMult = 1.35;
      chainsawFuelHits++;
      if (chainsawFuelHits >= 18) { chainsawFuelHits = 0; consumeItem('lowgrade', 1); }
    }
    const wsMult = hitWeakspot ? 2.0 : 1.0;
    const dmgBase = (isChainsaw || isJack) ? 14 : 25;
    const nodeDmg = Math.round(dmgBase * (hitWeakspot ? 1.75 : 1.0) * turboMult);

    if (hitWeakspot) {
      weakspotCombo = (lastWeakspotNodeId === nd.id) ? Math.min(8, weakspotCombo + 1) : 1;
      lastWeakspotNodeId = nd.id;
      showHitmarker(true);
    } else if (nd.kind === 'tree' || isOreNodeKind(nd.kind)) {
      weakspotCombo = 0;
    }

    if (nd.kind === 'tree') {
      const gain = Math.round((item.gatherW || 56) * wsMult * turboMult);
      addItem('wood', gain);
      nd.hp -= nodeDmg;
      if (hitWeakspot) sfx.sweetSpotWood(weakspotCombo);
      else if (isChainsaw) sfx.chainsaw();
      else sfx.chopWood();
      if (nd.hp <= 0) {
        const fin = Math.round(gain * 0.45);
        addItem('wood', fin);
        addToast(`🌲 Дерево срублено! +${gain + fin} Дерево (бонус!)`, 'green', 'wood');
      } else if (hitWeakspot) {
        addToast(`🎯 КРЕСТИК ×2! +${gain} Дерево`, 'green', 'wood');
      } else {
        addToast(`+${gain} Дерево`, '', 'wood');
      }
      if (nd.hp > 0) shiftNodeWeakspot(nd, state.pos.x, state.pos.z);
    } else if (nd.kind === 'stone_ore') {
      const gain = Math.round((item.gatherS || 50) * wsMult);
      addItem('stone', gain);
      nd.hp -= nodeDmg;
      if (hitWeakspot) sfx.sweetSpotOre(weakspotCombo);
      else if (isJack) sfx.jackhammer();
      else sfx.mineRock();
      if (nd.hp <= 0) {
        const fin = Math.round(gain * 0.45);
        addItem('stone', fin);
        addToast(`🪨 Камень добыт! +${gain + fin} Камень (бонус!)`, 'green', 'stone');
      } else if (hitWeakspot) {
        addToast(`✨ ИСКРЫ ×2! +${gain} Камень`, 'green', 'stone');
      } else {
        addToast(`+${gain} Камень`, '', 'stone');
      }
      if (nd.hp > 0) shiftNodeWeakspot(nd, state.pos.x, state.pos.z);
    } else if (nd.kind === 'metal_ore') {
      const gain = Math.round((item.gatherS || 50) * 0.92 * wsMult);
      const hqmGain = Math.random() < (hitWeakspot ? 0.78 : 0.50) ? Math.round((2 + Math.floor(Math.random() * 4)) * wsMult) : 0;
      addItem('metal_ore', gain); addItem('stone', Math.round(gain * 0.35));
      if (hqmGain > 0) addItem('hqm_ore', hqmGain);
      nd.hp -= nodeDmg;
      if (hitWeakspot) sfx.sweetSpotOre(weakspotCombo);
      else if (isJack) sfx.jackhammer();
      else sfx.mineRock();
      if (nd.hp <= 0) {
        const fin = Math.round(gain * 0.45);
        addItem('metal_ore', fin); addItem('hqm_ore', 4);
        addToast(`⛏️ Железная жила добыта! +${gain + fin} Жел. руда +4 МВК-руда!`, 'green', 'hqm_ore');
      } else {
        addToast(`${hitWeakspot ? '✨ ИСКРЫ ×2! ' : ''}+${gain} Железная руда${hqmGain > 0 ? ` +${hqmGain} МВК-руда` : ''}`, hitWeakspot ? 'green' : '', hqmGain > 0 ? 'hqm_ore' : 'metal_ore');
      }
      if (nd.hp > 0) shiftNodeWeakspot(nd, state.pos.x, state.pos.z);
    } else if (nd.kind === 'sulfur_ore') {
      const gain = Math.round((item.gatherS || 50) * 0.88 * wsMult);
      addItem('sulfur_ore', gain);
      nd.hp -= nodeDmg;
      if (hitWeakspot) sfx.sweetSpotOre(weakspotCombo);
      else if (isJack) sfx.jackhammer();
      else sfx.mineRock();
      if (nd.hp <= 0) {
        const fin = Math.round(gain * 0.45);
        addItem('sulfur_ore', fin);
        addToast(`💛 Серная жила добыта! +${gain + fin} Серная руда (бонус!)`, 'green', 'sulfur_ore');
      } else {
        addToast(`${hitWeakspot ? '✨ ИСКРЫ ×2! ' : ''}+${gain} Серная руда`, hitWeakspot ? 'green' : '', 'sulfur_ore');
      }
      if (nd.hp > 0) shiftNodeWeakspot(nd, state.pos.x, state.pos.z);
    } else if (nd.kind === 'hqm_ore') {
      const hqmGain = Math.max(5, Math.round((item.gatherS || 50) * 0.28 * wsMult));
      const mGain = Math.round((item.gatherS || 50) * 0.55 * wsMult);
      addItem('hqm_ore', hqmGain); addItem('metal_ore', mGain);
      nd.hp -= nodeDmg;
      if (hitWeakspot) sfx.sweetSpotOre(weakspotCombo);
      else if (isJack) sfx.jackhammer();
      else sfx.mineRock();
      if (nd.hp <= 0) {
        const fin = Math.round(hqmGain * 0.5);
        addItem('hqm_ore', fin);
        addToast(`💎 МВК-жила добыта! +${hqmGain + fin} МВК-руда +${mGain} Жел. руда!`, 'green', 'hqm_ore');
      } else {
        addToast(`${hitWeakspot ? '✨ ИСКРЫ ×2! ' : ''}+${hqmGain} МВК-руда +${mGain} Жел. руда`, 'green', 'hqm_ore');
      }
      if (nd.hp > 0) shiftNodeWeakspot(nd, state.pos.x, state.pos.z);
    } else if (nd.kind === 'oil_barrel') {
      nd.hp -= (item.dmg || 20); sfx.smashBarrel();
      if (nd.hp <= 0) {
        const fuel = 24 + Math.floor(Math.random() * 18);
        const sc = 8 + Math.floor(Math.random() * 10);
        addItem('lowgrade', fuel); addItem('scrap', sc);
        addToast(`🛢️ Топливная бочка: +${fuel} Топливо (ТНК), +${sc} Скрап!`, 'green', 'lowgrade');
      }
    } else if (nd.kind === 'barrel') {
      nd.hp -= (item.dmg || 20); sfx.smashBarrel();
      if (nd.hp <= 0) {
        const sc = 12 + Math.floor(Math.random() * 18);
        const mt = 15 + Math.floor(Math.random() * 25);
        const cl = 8 + Math.floor(Math.random() * 14);
        const gr = Math.random() < 0.65 ? (1 + Math.floor(Math.random() * 2)) : 0;
        const sp = Math.random() < 0.42 ? 1 : 0;
        const lg = Math.random() < 0.35 ? (5 + Math.floor(Math.random() * 8)) : 0;
        const barrelAmmo = Math.random() < 0.55 ? 'ammo_pistol' : (Math.random() < 0.72 ? 'ammo_buckshot' : 'ammo_rifle');
        addItem('scrap', sc); addItem('metal', mt); addItem('cloth', cl); addItem(barrelAmmo, 5);
        if (gr > 0) addItem('gears', gr);
        if (sp > 0) addItem('spring', sp);
        if (lg > 0) addItem('lowgrade', lg);
        addToast(`Бочка: +${sc} Скрап${gr ? `, +${gr} Шестерни` : ''}${sp ? `, +${sp} Пружина` : ''}${lg ? `, +${lg} ТНК` : ''}`, 'green', gr ? 'gears' : 'scrap');
      }
    }
    if (nd.hp <= 0) {
      nd.alive = false; nd.respawnT = 95;
      nd.wsAng = undefined;
      if (nd.mesh) nd.mesh.visible = false;
    }
  }

  function getNearestInteractable() {
    let best = null, bestD = 3.8;
    const nearNodes = getNearbyResourceNodes(state.pos.x, state.pos.z, 6);
    for (let i = 0; i < nearNodes.length; i++) {
      const nd = nearNodes[i];
      if (!nd.alive) continue;
      if (nd.kind !== 'hemp' && nd.kind !== 'wild_corn' && nd.kind !== 'wild_millet' && nd.kind !== 'wild_pumpkin' && nd.kind !== 'crate' && nd.kind !== 'mil_crate' && nd.kind !== 'keycard_pickup' && nd.kind !== 'locked_crate') continue;
      const d = Math.hypot(nd.x - state.pos.x, nd.z - state.pos.z);
      if (d < bestD && Math.abs(nd.y - state.pos.y) < 3.0) { bestD = d; best = { type: 'node', obj: nd }; }
    }
    (boats || []).forEach((bt) => {
      const d = Math.hypot(bt.x - state.pos.x, bt.z - state.pos.z);
      if (d < 5.8 && Math.abs(WATER_Y - state.pos.y) < 3.8) { bestD = d; best = { type: 'boat', obj: bt }; }
    });
    (cars || []).forEach((cr) => {
      const d = Math.hypot(cr.x - state.pos.x, cr.z - state.pos.z);
      if (d < 4.8 && Math.abs(cr.y - state.pos.y) < 3.5) { bestD = d; best = { type: 'car', obj: cr }; }
    });
    (keycardDoors || []).forEach((kd) => {
      const d = Math.hypot(kd.x - state.pos.x, kd.z - state.pos.z);
      if (d < 3.6 && Math.abs(kd.y - state.pos.y) < 3.0) { bestD = d; best = { type: 'keycard_door', obj: kd }; }
    });
    Object.values(lootBags).forEach((b) => {
      const d = Math.hypot(b.x - state.pos.x, b.z - state.pos.z);
      if (d < bestD) { bestD = d; best = { type: 'bag', obj: b }; }
    });
    Object.values(worldPieces).forEach((p) => {
      if (!['doorway','ext_gate_wood','ext_gate_stone','repair_bench','furnace','campfire','box','tc','wb1','wb2','wb3','eng_wb','elec_switch','auto_turret','planter_tarp','water_purifier'].includes(p.kind)) return;
      const d = Math.hypot(p.x - state.pos.x, p.z - state.pos.z);
      const maxD = (p.kind === 'ext_gate_wood' || p.kind === 'ext_gate_stone') ? 5.6 : 4.1;
      if (d < maxD && Math.abs(p.y - state.pos.y) < 3.2) { bestD = d; best = { type: 'piece', obj: p }; }
    });
    // Cargo Ship Boarding Ladder & 4 Hackable 3:00 Locked Crates!
    if (cargoShip.active) {
      const loc = worldToCargoLocal(state.pos.x, state.pos.z);
      if (state.pos.y < 3.4 && Math.abs(loc.lx) < 16 && loc.lz > -36 && loc.lz < 40) {
        best = { type: 'cargo_board', obj: cargoShip }; bestD = 1.0;
      } else if (state.pos.y >= 3.2) {
        for (const cr of cargoShip.crates) {
          const wp = cargoLocalToWorld(cr.lx, cr.ly, cr.lz);
          const d = Math.hypot(wp.x - state.pos.x, wp.z - state.pos.z);
          if (d < 4.2 && d < bestD) { bestD = d; best = { type: 'cargo_crate', obj: cr }; }
        }
      }
    }
    airdropCrates.forEach((ad) => {
      if (!ad.alive || !ad.landed) return;
      const d = Math.hypot(ad.x - state.pos.x, ad.z - state.pos.z);
      if (d < 4.4 && Math.abs(ad.y - state.pos.y) < 3.5) { bestD = d; best = { type: 'airdrop', obj: ad }; }
    });
    heliCrates.forEach((hc) => {
      if (!hc.alive) return;
      const d = Math.hypot(hc.x - state.pos.x, hc.z - state.pos.z);
      if (d < 4.4 && Math.abs(hc.y - state.pos.y) < 3.5) { bestD = d; best = { type: 'heli_crate', obj: hc }; }
    });
    (outpostVendors || []).forEach((v) => {
      const d = Math.hypot(v.x - state.pos.x, v.z - state.pos.z);
      if (d < 4.4 && Math.abs(v.y - state.pos.y) < 3.0) { bestD = d; best = { type: 'vendor', obj: v }; }
    });
    (recyclers || []).forEach((rc) => {
      const d = Math.hypot(rc.x - state.pos.x, rc.z - state.pos.z);
      if (d < 4.2 && Math.abs(rc.y - state.pos.y) < 3.0) { bestD = d; best = { type: 'recycler', obj: rc }; }
    });
    return best;
  }

  // ==================== RUST MODULAR CAR ENGINE DIAGNOSTICS & ENTRY/EXIT ====================
  function getCarEngineReport(car) {
    const foundTiers = {};
    for (let i = 0; i < 5; i++) {
      const s = car.slots[i];
      if (!s) continue;
      const it = ITEMS[s.id];
      if (it && it.carPart) {
        foundTiers[it.carPart] = Math.max(foundTiers[it.carPart] || 0, it.carTier || 1);
      }
    }
    let installed = 0, tierSum = 0;
    const missingNames = [];
    for (const def of CAR_ENGINE_SLOTS) {
      if (foundTiers[def.key]) { installed++; tierSum += foundTiers[def.key]; }
      else missingNames.push(def.label);
    }
    const avgTier = installed > 0 ? (tierSum / installed) : 1;
    const fuel = countSlotItem(car.slots, 'lowgrade');
    const ready = installed === 5 && fuel > 0;
    const maxSpeed = 20.0 + (avgTier - 1) * 9.5;
    const accel = 13.5 + (avgTier - 1) * 5.6;
    const fuelInterval = 3.2 + (avgTier - 1) * 1.4;
    return { installed, missingNames, avgTier, fuel, ready, maxSpeed, accel, fuelInterval };
  }

  function enterCar(car) {
    if (!car) return;
    state.activeCar = car;
    state.activeBoat = null;
    state.aiming = false;
    state.yaw = car.yaw + Math.PI;
    const rep = getCarEngineReport(car);
    if (rep.ready) {
      sfx.carStart();
      addToast(`🚗 Двигатель запущен (Ур.${rep.avgTier.toFixed(1)}, до ${Math.round(rep.maxSpeed * 3.6)} км/ч)! W/A/S/D • F фары/сигнал • E выйти`, 'green');
    } else {
      sfx.door();
      const why = rep.installed < 5 ? `не хватает деталей (${rep.missingNames.join(', ')})` : 'нет Топлива (ТНК) в баке';
      addToast(`🔧 Машина не заводится: ${why}! Нажмите [R], чтобы открыть капот и вставить детали/ТНК!`, 'red', 'lowgrade');
    }
  }

  function exitCar() {
    const car = state.activeCar;
    if (!car) return;
    car.speed *= 0.25;
    state.activeCar = null;
    const sideX = car.x - Math.cos(car.yaw) * 2.5;
    const sideZ = car.z + Math.sin(car.yaw) * 2.5;
    state.pos.set(sideX, getTerrainHeight(sideX, sideZ) + 0.4, sideZ);
    state.vel.set(0, 0, 0);
    if (car.mesh?.userData?.headBeam) car.mesh.userData.headBeam.intensity = 0;
    sfx.door();
    addToast('🚶 Вы вышли из машины', '');
  }

  // INTERACT [E] — OPENS CRATES, BOXES, FURNACES, CAMPFIRES, CARS & LOOT BAGS AS REAL INSPECTABLE CONTAINERS!
  function interactNearest() {
    if (state.activeCar) { exitCar(); return; }
    if (state.activeBoat) {
      const b = state.activeBoat;
      b.speed = 0;
      state.activeBoat = null;
      if (Math.hypot(b.x - OIL_RIG_ZONE.x, b.z - OIL_RIG_ZONE.z) < 44) {
        // Step directly onto the redesigned West Oil Rig Boat Dock!
        state.pos.set(OIL_RIG_ZONE.x - 23.0, 1.15, OIL_RIG_ZONE.z + 12);
      } else if (cargoShip.active && Math.hypot(b.x - cargoShip.x, b.z - cargoShip.z) < 48) {
        // Climb straight up the Cargo Ship Boarding Ladder onto the moving deck!
        const wp = cargoLocalToWorld(0, 4.95, 10);
        state.pos.set(wp.x, wp.y, wp.z);
        addToast('🚢 Вы поднялись по трапу на борт КАРГО! 4 крейта по 3:00 и Учёные на палубе!', 'green', 'mil_rifle_kit');
        state.vel.set(0, 0, 0);
        return;
      } else {
        const dx = b.x + Math.cos(b.yaw) * 2.4, dz = b.z - Math.sin(b.yaw) * 2.4;
        state.pos.set(dx, Math.max(WATER_Y + 0.6, getGroundAt(dx, dz, 2.0) + 0.3), dz);
      }
      state.vel.set(0, 0, 0);
      addToast('🚤 Вы вышли из лодки', '');
      return;
    }
    const it = getNearestInteractable();
    if (!it) return;
    if (it.type === 'cargo_board') {
      const wp = cargoLocalToWorld(0, 4.95, 10);
      state.pos.set(wp.x, wp.y, wp.z); state.vel.set(0, 0, 0);
      sfx.door();
      addToast('🚢 Вы поднялись на борт КАРГО! Взломайте 4 ящика по 3:00!', 'green', 'mil_rifle_kit');
      return;
    }
    if (it.type === 'cargo_crate') {
      const cr = it.obj;
      if (cr.state === 'locked') {
        cr.state = 'hacking'; cr.timer = 180; // 3 MINUTES = 180 SECONDS EACH!
        if (cr.screenMat) cr.screenMat.color.setHex(0xf59e0b);
        if (cr.topLedMat) cr.topLedMat.color.setHex(0xf59e0b);
        sfx.buy();
        addToast(`🔐 ВЗЛОМ КРЕЙТА КАРГО (${cr.label}) ЗАПУЩЕН! Ждите 3:00 мин!`, 'green', 'mil_rifle_kit');
        pushChat('КАРГО', `🚢 ${save.name} запустил взлом крейта на КАРГО (${cr.label} • 3:00)!`, false);
      } else if (cr.state === 'hacking') {
        const m = Math.floor(cr.timer / 60), s = Math.floor(cr.timer % 60);
        addToast(`⏳ Взлом крейта Карго (${cr.label}): осталось ${m}:${String(s).padStart(2, '0')}`, '');
      } else if (cr.state === 'unlocked') {
        if (!Array.isArray(cr.slots)) cr.slots = rollOilRigCrateLoot();
        sfx.door();
        openInventoryModal({ type: 'cargo_crate', obj: cr, title: `🚢 КРЕЙТ КАРГО — ${cr.label} (Воен. лут)`, slots: cr.slots });
      } else {
        addToast('Этот крейт Карго уже пуст!', '');
      }
      return;
    }
    if (it.type === 'boat') {
      state.activeBoat = it.obj;
      state.aiming = false;
      sfx.door();
      addToast('🚤 Вы за рулём лодки! W/S — плыть (нужно Топливо ТНК), A/D — руль, E — выйти', 'green', 'lowgrade');
      return;
    }
    if (it.type === 'car') {
      enterCar(it.obj);
      return;
    }
    if (it.type === 'node') {
      const nd = it.obj;
      if (nd.kind === 'locked_crate') {
        if (nd.state === 'cooldown') {
          const m = Math.floor(nd.timer / 60), s = Math.floor(nd.timer % 60);
          addToast(`⏳ Нефтянка на перезарядке! Новый ящик появится через ${m}:${String(s).padStart(2, '0')}`, '');
        } else if (nd.state === 'locked') {
          nd.state = 'hacking';
          nd.timer = 300; // 5 MINUTES = 300 SECONDS!
          if (nd.screenMat) nd.screenMat.color.setHex(0xf59e0b);
          if (nd.topLedMat) nd.topLedMat.color.setHex(0xf59e0b);
          sfx.buy();
          addToast('🔐 ВЗЛОМ ЯЩИКА НЕФТЯНКИ ЗАПУЩЕН! Ждите 5:00 мин — удерживайте вышку от учёных!', 'green', 'mil_rifle_kit');
          pushChat('НЕФТЯНКА', `${save.name} запустил взлом заблокированного ящика (5:00)!`, false);
        } else if (nd.state === 'hacking') {
          const m = Math.floor(nd.timer / 60), s = Math.floor(nd.timer % 60);
          addToast(`⏳ Ящик ещё взламывается! Осталось ${m}:${String(s).padStart(2, '0')}`, '');
        } else {
          if (!Array.isArray(nd.slots)) nd.slots = rollOilRigCrateLoot();
          sfx.door();
          openInventoryModal({ type: 'node', obj: nd, title: '🎖️ РАЗБЛОКИРОВАННЫЙ ЯЩИК НЕФТЯНКИ (Воен. оружие)', slots: nd.slots });
        }
        return;
      }
      if (nd.kind === 'hemp') {
        nd.alive = false; nd.respawnT = 100;
        if (nd.mesh) nd.mesh.visible = false;
        sfx.loot();
        addItem('cloth', 20);
        state.hunger = Math.min(100, state.hunger + 10);
        addToast('Собрано: +20 Ткань', 'green', 'cloth');
        updateHUD();
      } else if (nd.kind === 'wild_corn' || nd.kind === 'wild_millet' || nd.kind === 'wild_pumpkin') {
        nd.alive = false; nd.respawnT = 135;
        if (nd.mesh) nd.mesh.visible = false;
        sfx.loot();
        const cropId = nd.kind === 'wild_corn' ? 'corn' : (nd.kind === 'wild_millet' ? 'millet' : 'pumpkin');
        const seedId = 'seed_' + cropId;
        const cQty = 2 + Math.floor(Math.random() * 2);
        addItem(cropId, cQty); addItem(seedId, 2);
        addToast(`🌾 Собрано в лесу: +${cQty} ${ITEMS[cropId].name} и +2 ${ITEMS[seedId].name}!`, 'green', cropId);
        updateHUD();
      } else if (nd.kind === 'keycard_pickup') {
        nd.alive = false; nd.respawnT = 180;
        if (nd.mesh) nd.mesh.visible = false;
        sfx.buy();
        addItem(nd.cardId, 1);
        const nm = ITEMS[nd.cardId]?.name || 'Карта доступа';
        addToast(`💳 Подобрана ${nm}! Используйте на кардридере РТ!`, 'green', nd.cardId);
        updateHUD();
      } else if (nd.kind === 'crate' || nd.kind === 'mil_crate') {
        // OPEN CRATE CONTAINER UI — NO INSTANT AUTO-LOOT!
        if (!Array.isArray(nd.slots)) nd.slots = rollCrateLoot(nd.kind === 'mil_crate', Boolean(nd.elite), nd.zoneType || 'radtown');
        sfx.door();
        openInventoryModal({ type: 'node', obj: nd, title: nd.title || '📦 Ящик с лутом', slots: nd.slots });
      }
    } else if (it.type === 'keycard_door') {
      const kd = it.obj;
      if (kd.open) {
        addToast(`🔓 Дверь уже открыта (закроется через ${Math.ceil(kd.timer)}с)`, 'green');
        return;
      }
      if (countItem(kd.cardId) <= 0) {
        sfx.geiger();
        const whereHint = kd.cardId === 'card_green'
          ? 'Заправке Oxum, Супермаркете или Маяке'
          : (kd.cardId === 'card_blue' ? 'Зелёной комнате на Спутниках или Аэродроме' : 'Синей комнате на Аэродроме или Электростанции');
        addToast(`🔒 Нужна ${ITEMS[kd.cardId]?.name || 'Карта'}! Ищите на ${whereHint}!`, 'red', kd.cardId);
        return;
      }
      consumeItem(kd.cardId, 1);
      kd.open = true; kd.timer = 120;
      kd.doorPivot.rotation.y = -Math.PI * 0.54;
      kd.doorCol.origMinY = kd.doorCol.minY;
      kd.doorCol.minY = 9999; // Disable door collider so player can walk inside!
      kd.ledMat.color.setHex(0x4ade80);
      // Refresh elite loot crates & next-tier keycard inside!
      (kd.insideNodes || []).forEach((n) => {
        n.alive = true; n.respawnT = 0;
        if (n.mesh) n.mesh.visible = true;
        if (n.kind === 'crate' || n.kind === 'mil_crate') n.slots = rollCrateLoot(n.kind === 'mil_crate', Boolean(n.elite), n.zoneType || 'radtown');
      });
      sfx.buy(); sfx.door();
      addToast(`🔓 ${kd.title} ОТКРЫТА на 2 минуты! Забирайте элитный лут!`, 'green', kd.cardId);
      updateHUD();
    } else if (it.type === 'bag') {
      const b = it.obj;
      sfx.door();
      openInventoryModal({ type: 'bag', obj: b, title: `🎒 Мешок игрока ${b.ownerName}`, slots: b.slots });
    } else if (it.type === 'recycler') {
      const rc = it.obj;
      sfx.door();
      openInventoryModal({ type: 'recycler', obj: rc, title: '♻️ ПЕРЕРАБОТЧИК (RECYCLER)', slots: rc.slots });
    } else if (it.type === 'airdrop') {
      const ad = it.obj;
      if (!Array.isArray(ad.slots)) ad.slots = rollAirdropLoot();
      sfx.door();
      openInventoryModal({ type: 'airdrop', obj: ad, title: '🪂 АИРДРОП (Военная броня и ганы!)', slots: ad.slots });
    } else if (it.type === 'heli_crate') {
      const hc = it.obj;
      if (hc.burningT > 0) {
        addToast(`🔥 Ящик вертолёта горит! Подождите ${Math.ceil(hc.burningT)}с пока потухнет огонь!`, 'red');
        return;
      }
      if (!Array.isArray(hc.slots)) hc.slots = rollHeliCrateLoot();
      sfx.door();
      openInventoryModal({ type: 'heli_crate', obj: hc, title: '🚁 ЭЛИТНЫЙ ЯЩИК ПАТРУЛЬНОГО ВЕРТОЛЁТА', slots: hc.slots });
    } else if (it.type === 'vendor') {
      const v = it.obj;
      sfx.loot();
      if (v.kind === 'shop') openOutpostShopModal(v.shopKey);
      else if (v.kind === 'eng_workbench') openEngineeringTechTreeModal();
      else if (v.kind === 'repair_bench') openRepairBenchModal();
      else if (v.kind === 'workbench') openTechTreeModal(v.tier || 1);
    } else if (it.type === 'piece') {
      const p = it.obj;
      if (p.kind === 'repair_bench') {
        sfx.loot();
        openRepairBenchModal();
        return;
      }
      if (p.kind === 'ext_gate_wood' || p.kind === 'ext_gate_stone') {
        if (!canAccessPiece(p)) {
          if (p.codeLock && p.pin) { openCodeLockModal(p, 'enter'); return; }
          addToast('🔒 Ворота заперты (только владелец/команда)!', 'red'); return;
        }
        p.open = !p.open;
        applyDoorVisual(p);
        p.colliders = computePieceColliders(p);
        pub('door', { id: p.id, open: p.open });
        pub(`build/${p.id}`, cleanPieceForNet(p), true);
        sfx.door();
        addToast(`${p.open ? '🔓 Ворота открыты!' : '🔒 Ворота закрыты!'}`, p.open ? 'green' : '', p.kind);
        return;
      }
      if (p.kind === 'eng_wb') {
        sfx.loot();
        openEngineeringTechTreeModal();
        return;
      }
      if (p.kind === 'elec_switch') {
        p.on = !(p.on !== false);
        pub(`build/${p.id}`, cleanPieceForNet(p), true);
        sfx.equip();
        addToast(`🔘 Выключатель: ${p.on ? 'ВКЛЮЧЕН 🟢' : 'ВЫКЛЮЧЕН 🔴'}`, p.on ? 'green' : '', 'elec_switch');
        return;
      }
      if (p.kind === 'auto_turret') {
        if (!Array.isArray(p.slots)) p.slots = new Array(7).fill(null);
        sfx.door();
        openInventoryModal({ type: 'piece', obj: p, title: '🤖 АВТОТУРЕЛЬ (Оружие + Патроны • 10 rW)', slots: p.slots });
        return;
      }
      if (p.kind === 'wb1' || p.kind === 'wb2' || p.kind === 'wb3') {
        sfx.loot();
        openTechTreeModal(p.kind === 'wb3' ? 3 : (p.kind === 'wb2' ? 2 : 1));
      } else if (p.kind === 'doorway') {
        if (!(p.doorTier > 0)) {
          addToast('🚪 Пустой проём — скрафтите Деревянную / Железную / МВК дверь в Tab и поставьте (ЛКМ)!', '', 'door_wood'); return;
        }
        if (!canAccessPiece(p)) {
          if (p.codeLock && p.pin) { openCodeLockModal(p, 'enter'); return; }
          addToast('🔒 Дверь заперта (только владелец/команда)!', 'red'); return;
        }
        p.open = !p.open;
        applyDoorVisual(p);
        p.colliders = computePieceColliders(p);
        pub('door', { id: p.id, open: p.open });
        pub(`build/${p.id}`, cleanPieceForNet(p), true);
        sfx.door();
      } else if (p.kind === 'box') {
        if (p.codeLock && p.pin && !canAccessPiece(p)) { openCodeLockModal(p, 'enter'); return; }
        if (!Array.isArray(p.slots)) p.slots = new Array(18).fill(null);
        sfx.door();
        openInventoryModal({ type: 'piece', obj: p, title: '📦 Деревянный сундук (18 слотов)', slots: p.slots });
      } else if (p.kind === 'tc') {
        if (!canAccessPiece(p)) {
          if (p.codeLock && p.pin) { openCodeLockModal(p, 'enter'); return; }
          addToast('🔒 Чужой Шкаф (TC)!', 'red'); return;
        }
        if (!Array.isArray(p.slots)) p.slots = new Array(12).fill(null);
        sfx.door();
        openInventoryModal({ type: 'piece', obj: p, title: '🗄️ Шкаф (TC) — Защита от гниения', slots: p.slots });
      } else if (p.kind === 'furnace') {
        if (!Array.isArray(p.slots)) p.slots = new Array(9).fill(null);
        else while (p.slots.length < 9) p.slots.push(null);
        sfx.door();
        openInventoryModal({ type: 'piece', obj: p, title: '🔥 Каменная печь (Переплавка руды + Уголь)', slots: p.slots });
      } else if (p.kind === 'campfire') {
        if (!Array.isArray(p.slots)) p.slots = new Array(6).fill(null);
        sfx.door();
        openInventoryModal({ type: 'piece', obj: p, title: '🏕️ Костёр (Жарка Сырого мяса + Уголь)', slots: p.slots });
      } else if (p.kind === 'water_purifier') {
        if ((p.freshWater || 0) >= 20 || p.freshWaterOut > 0) {
          p.freshWater = Math.max(0, (p.freshWater || 0) - 20);
          state.water = Math.min(100, state.water + 60);
          state.rad = Math.max(0, state.rad - 15);
          sfx.drink();
          addToast('💧 Вы попили чистой пресной воды из Опреснителя (+60 жажды)!', 'green', 'water_purifier');
          updateHUD();
        } else {
          addToast('🧪 В Опреснителе нет воды — соедините Водяной насос → Опреснитель Шлангом (Hose Tool)!', '', 'hose_tool');
        }
      } else if (p.kind === 'planter_tarp') {
        if (!Array.isArray(p.plants)) p.plants = [null, null, null, null];
        const curIt = getCurItem();
        if (curIt && curIt.plantCrop) { performPrimaryAction(); return; }
        let harvested = 0;
        for (let i = 0; i < 4; i++) {
          const pl = p.plants[i];
          if (pl && pl.growth >= 100) {
            const qty = 4 + Math.floor(Math.random() * 3);
            const sQty = 2 + Math.floor(Math.random() * 2);
            addItem(pl.crop, qty); addItem('seed_' + pl.crop, sQty);
            p.plants[i] = null; harvested++;
            addToast(`🌾 Урожай собран: +${qty} ${ITEMS[pl.crop].name} и +${sQty} семян!`, 'green', pl.crop);
          }
        }
        if (harvested > 0) {
          sfx.loot();
          refreshPlanterVisual(p);
          pub(`build/${p.id}`, cleanPieceForNet(p), true);
          updateHUD();
        } else {
          const growing = p.plants.filter(Boolean);
          if (!growing.length) addToast('🌱 Грядка пуста — возьмите Семена кукурузы / пшена / тыквы и нажмите ЛКМ или [E]!', '', 'seed_corn');
          else {
            const avg = Math.round(growing.reduce((a, b) => a + b.growth, 0) / growing.length);
            addToast(`🌱 Грядка (${growing.length}/4): рост ${avg}% • Влажность: ${Math.round(p.moisture || 0)}%`, '', 'planter_tarp');
          }
        }
      }
    }
  }

  // ==================== DAMAGE, DEATH, REAL ITEM LOOT BAG & SLEEPING BAG RESPAWN ====================
  function takeLocalDamage(dmg, sourceName, dmgType = 'bullet') {
    if (state.phase !== 'playing' || state.godMode) return;
    if ((dmgType === 'bullet' || dmgType === 'melee') && isInSafeZone(state.pos.x, state.pos.z)) return;
    const prot = getArmorStats();
    const red = dmgType === 'rad' ? (prot.rad / 100) : (dmgType === 'melee' ? prot.melee / 100 : prot.bullet / 100);
    const finalDmg = Math.max(1, dmg * (1 - red * 0.85));
    state.hp = Math.max(0, state.hp - finalDmg);
    const fl = document.getElementById('damage-flash');
    fl.style.opacity = '1'; setTimeout(() => { fl.style.opacity = '0'; }, 220);
    sfx.play('hit', 0.7);
    if (state.hp <= 0) {
      cancelReload();
      state.phase = 'dead'; state.modalOpen = true; state.invOpen = false; state.aiming = false;
      state.activeCar = null; state.activeBoat = null;
      if (document.pointerLockElement) document.exitPointerLock();
      sfx.play('death', 0.85);
      // FULL RUST DEATH WIPE: drop 100% of hotbar, main inventory & equipped armor into a 24-slot Loot Bag!
      const dropped = [];
      for (let i = 0; i < state.hotbar.length; i++) {
        if (state.hotbar[i]) { dropped.push({ ...state.hotbar[i] }); state.hotbar[i] = null; }
      }
      for (let i = 0; i < state.inv.length; i++) {
        if (state.inv[i]) { dropped.push({ ...state.inv[i] }); state.inv[i] = null; }
      }
      Object.keys(state.armorSlots).forEach((k) => {
        if (state.armorSlots[k]) { dropped.push({ id: state.armorSlots[k], qty: 1 }); state.armorSlots[k] = null; }
      });
      const dropSlots = new Array(Math.max(24, dropped.length)).fill(null);
      for (let i = 0; i < dropped.length; i++) dropSlots[i] = dropped[i];
      if (dropped.length > 0) {
        const bid = 'bag_' + Date.now().toString(36);
        pub(`bag/${bid}`, { id: bid, ownerName: save.name, x: +state.pos.x.toFixed(1), y: +state.pos.y.toFixed(1), z: +state.pos.z.toFixed(1), slots: dropSlots }, true);
      }
      onArmorChanged();
      showDeathModal(sourceName);
    }
    updateHUD();
  }

  function spawnAtIsland(bagPiece = null) {
    if (bagPiece) {
      state.pos.set(bagPiece.x, bagPiece.y + 0.5, bagPiece.z);
    } else {
      const ang = Math.random() * Math.PI * 2;
      const r = 3540;
      const sx = Math.cos(ang) * r, sz = Math.sin(ang) * r;
      state.pos.set(sx, Math.max(1.2, getTerrainHeight(sx, sz) + 0.4), sz);
      state.yaw = Math.atan2(sx, sz);
    }
    // Ensure naked survivor always has at least Rock & Torch on respawn!
    if (countItem('rock') === 0) addItem('rock', 1, true);
    if (countItem('torch') === 0) addItem('torch', 1, true);
    state.vel.set(0, 0, 0);
    state.hp = 100; state.hunger = 100; state.water = 100; state.rad = 0;
    state.phase = 'playing'; state.modalOpen = false; state.invOpen = false; state.mapOpen = false;
    overlay.classList.add('hidden');
    hud.classList.remove('hidden');
    rebuildLocalCharacter();
    rebuildViewmodel();
    updateWorldStreaming(state.pos.x, state.pos.z, true);
    updateHUD();
    requestPointer();
  }

  function showDeathModal(killerName) {
    const myBag = Object.values(worldPieces).find((p) => p.kind === 'bag' && canAccessPiece(p));
    showModal(`
      <div class="logo" style="font-size:26px;">💀 ВЫ ПОГИБЛИ</div>
      <div style="color:#fca5a5;margin:8px 0 14px;font-weight:750;">Причина смерти: ${escapeHtml(killerName)} • Все ваши вещи, оружие и броня выпали в рюкзак на месте смерти!</div>
      ${myBag ? `<button type="button" class="btn green" style="width:100%;margin-bottom:8px;" id="resp-bag">🛏️ Возродиться на Спальнике</button>` : ''}
      <button type="button" class="btn" style="width:100%;" id="resp-beach">🏖️ Возродиться на пляже</button>
    `, true);
    const rb = document.getElementById('resp-bag');
    if (rb && myBag) rb.onclick = () => spawnAtIsland(myBag);
    document.getElementById('resp-beach').onclick = () => spawnAtIsland(null);
  }

  // ==================== PHYSICS & BULLETPROOF SPATIAL-HASH COLLISIONS ====================
  function getGroundAt(x, z, curY) {
    let gY = getTerrainHeight(x, z);
    if (typeof cargoShip !== 'undefined' && cargoShip.active) {
      if (cargoShip.state === 'docked' && x >= HARBOR_DOCK.pierEdgeX - 2 && x <= HARBOR_DOCK.x - 6.5 && (Math.abs(z - 12) < 3.2 || Math.abs(z + 12) < 3.2)) {
        // Walkable steel gangway bridge straight from Harbor Pier (3.15m) onto Docked Cargo Ship Deck (4.75m)!
        const frac = Math.max(0, Math.min(1, (x - (HARBOR_DOCK.pierEdgeX - 1)) / 6.0));
        gY = Math.max(gY, HARBOR_DOCK.pierY + frac * (4.75 - HARBOR_DOCK.pierY));
      } else if (curY >= 3.2 && Math.abs(x - cargoShip.x) < 52 && Math.abs(z - cargoShip.z) < 52) {
        const loc = worldToCargoLocal(x, z);
        if (Math.abs(loc.lx) <= 9.2 && loc.lz >= -33.5 && loc.lz <= 37.5) {
          gY = Math.max(gY, 4.75);
          // Allow walking cleanly on top of Cargo Ship containers, bow forecastle, crates & bridge tiers!
          const cCols = cargoShipMesh && cargoShipMesh.userData.localColliders;
          if (cCols) {
            for (let i = 0; i < cCols.length; i++) {
              const c = cCols[i];
              if (!c.solidTop && !c.walkTop) continue;
              if (loc.lx >= c.minX - 0.30 && loc.lx <= c.maxX + 0.30 && loc.lz >= c.minZ - 0.30 && loc.lz <= c.maxZ + 0.30 && curY >= c.maxY - 0.70) {
                gY = Math.max(gY, c.maxY);
              }
            }
          }
        }
      }
    }
    const localCols = getNearbyColliders(x, z);
    for (let i = 0; i < localCols.length; i++) {
      const c = localCols[i];
      if (!c.walkTop && !c.solidTop) continue;
      const tol = c.walkTop ? 0.90 : 0.65;
      if (x >= c.minX - 0.30 && x <= c.maxX + 0.30 && z >= c.minZ - 0.30 && z <= c.maxZ + 0.30 && curY >= c.maxY - tol) {
        gY = Math.max(gY, c.maxY);
      }
    }
    Object.values(worldPieces).forEach((p) => {
      if (Math.abs(p.x - x) > 8 || Math.abs(p.z - z) > 8) return;
      (p.colliders || []).forEach((c) => {
        if (x < c.minX - 0.25 || x > c.maxX + 0.25 || z < c.minZ - 0.25 || z > c.maxZ + 0.25) return;
        if ((c.walkTop || c.solidTop) && curY >= c.maxY - 0.65) gY = Math.max(gY, c.maxY);
        else if (c.isStairs) {
          const lx = x - p.x, lz = z - p.z;
          const ry = (c.rot || 0) * (Math.PI / 2);
          const localZ = -lx * Math.sin(ry) + lz * Math.cos(ry);
          const frac = Math.max(0, Math.min(1, (GRID_STEP / 2 - localZ) / GRID_STEP));
          const sy = p.y + frac * 2.95;
          if (curY >= sy - 0.9) gY = Math.max(gY, sy);
        }
      });
    });
    return gY;
  }

  function pushOutOfAABB(pt, b, radius) {
    if (b.walkTop || b.isStairs) return;
    if (pt.y >= b.maxY - 0.16 || pt.y + 1.75 <= b.minY) return;
    const cx = Math.max(b.minX, Math.min(pt.x, b.maxX));
    const cz = Math.max(b.minZ, Math.min(pt.z, b.maxZ));
    const dx = pt.x - cx, dz = pt.z - cz;
    const dSq = dx * dx + dz * dz;
    if (dSq < radius * radius) {
      const d = Math.sqrt(dSq);
      if (d > 0.0001) {
        pt.x += (dx / d) * (radius - d);
        pt.z += (dz / d) * (radius - d);
      } else {
        // Point is deep inside the AABB — cleanly eject across the MINIMUM penetration face!
        const penL = pt.x - b.minX;
        const penR = b.maxX - pt.x;
        const penB = pt.z - b.minZ;
        const penF = b.maxZ - pt.z;
        const minPen = Math.min(penL, penR, penB, penF);
        if (minPen === penL)      pt.x = b.minX - radius;
        else if (minPen === penR) pt.x = b.maxX + radius;
        else if (minPen === penB) pt.z = b.minZ - radius;
        else                      pt.z = b.maxZ + radius;
      }
    }
  }

  function resolveWorldCollisions(pos, radius = 0.52) {
    const testBox = (b) => pushOutOfAABB(pos, b, radius);
    // Run 2 iterations so corner contacts between adjacent containers/walls NEVER let entities squeeze inside!
    for (let pass = 0; pass < 2; pass++) {
      const localCols = getNearbyColliders(pos.x, pos.z);
      for (let i = 0; i < localCols.length; i++) testBox(localCols[i]);
      Object.values(worldPieces).forEach((p) => {
        if (Math.abs(p.x - pos.x) > 8 || Math.abs(p.z - pos.z) > 8) return;
        (p.colliders || []).forEach(testBox);
      });
      // Solid Cargo Ship Local-Space Colliders (Corrugated Containers, Bridge Superstructure, Cranes, Crates & Railings!)
      if (typeof cargoShip !== 'undefined' && cargoShip.active && cargoShipMesh && cargoShipMesh.userData.localColliders) {
        if (Math.abs(pos.x - cargoShip.x) < 55 && Math.abs(pos.z - cargoShip.z) < 55) {
          const loc = worldToCargoLocal(pos.x, pos.z);
          if (Math.abs(loc.lx) < 12.5 && loc.lz > -38 && loc.lz < 42) {
            const pt = { x: loc.lx, y: pos.y, z: loc.lz };
            const cCols = cargoShipMesh.userData.localColliders;
            for (let i = 0; i < cCols.length; i++) pushOutOfAABB(pt, cCols[i], radius);
            if (pt.x !== loc.lx || pt.z !== loc.lz) {
              const wp = cargoLocalToWorld(pt.x, pos.y, pt.z);
              pos.x = wp.x; pos.z = wp.z;
            }
          }
        }
      }
    }
    // Solid Resource Nodes (Ore Boulders, Tree Trunks, Loot Crates & Barrels — prevents clipping inside rocks/props!)
    const nearNodes = getNearbyResourceNodes(pos.x, pos.z, 6);
    for (let i = 0; i < nearNodes.length; i++) {
      const nd = nearNodes[i];
      if (!nd || !nd.alive) continue;
      let nr = 0, nh = 2.0;
      if (nd.kind === 'tree') { nr = Math.min(0.46, (nd.r || 0.8) * 0.45); nh = 6.0; }
      else if (nd.kind === 'stone_ore' || nd.kind === 'metal_ore' || nd.kind === 'sulfur_ore' || nd.kind === 'hqm_ore') { nr = (nd.r || 1.3) * 0.72; nh = 1.65; }
      else if (nd.kind === 'crate' || nd.kind === 'mil_crate' || nd.kind === 'locked_crate') { nr = 0.62; nh = 0.95; }
      else if (nd.kind === 'barrel' || nd.kind === 'oil_barrel') { nr = 0.46; nh = 1.32; }
      else continue;
      if (pos.y >= nd.y + nh - 0.12 || pos.y + 1.75 <= nd.y) continue;
      const dx = pos.x - nd.x, dz = pos.z - nd.z;
      const minD = nr + radius;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD) {
        const d = Math.sqrt(dSq);
        if (d > 0.0001) { pos.x += (dx / d) * (minD - d); pos.z += (dz / d) * (minD - d); }
        else pos.x += minD;
      }
    }
    const maxR = 6500, dd = Math.hypot(pos.x, pos.z);
    if (dd > maxR) { pos.x = (pos.x / dd) * maxR; pos.z = (pos.z / dd) * maxR; }
  }

  // ==================== BASE DECAY & TOOL CUPBOARD (TC) UPKEEP SYSTEM ====================
  function countSlotItem(slots, id) {
    let n = 0;
    (slots || []).forEach((s) => { if (s && s.id === id) n += s.qty; });
    return n;
  }
  function consumeSlotItem(slots, id, qty) {
    let rem = qty;
    for (let i = 0; i < (slots || []).length && rem > 0; i++) {
      const s = slots[i];
      if (s && s.id === id) {
        const take = Math.min(rem, s.qty);
        s.qty -= take; rem -= take;
        if (s.qty <= 0) slots[i] = null;
      }
    }
    return rem === 0;
  }

  function getTcUpkeepReport(tc) {
    const pieces = Object.values(worldPieces).filter((p) => STRUCTURAL_KINDS.has(p.kind) && Math.hypot(p.x - tc.x, p.z - tc.z) <= TC_RADIUS);
    const need = { wood: 0, stone: 0, metal: 0, hqm: 0 };
    pieces.forEach((p) => {
      const t = BUILD_TIERS[p.tier || 0] || BUILD_TIERS[0];
      need[t.resKey] = (need[t.resKey] || 0) + (p.tier === 0 ? 1 : (p.tier >= 4 ? 1 : 2));
    });
    const have = {
      wood:  countSlotItem(tc.slots, 'wood'),
      stone: countSlotItem(tc.slots, 'stone'),
      metal: countSlotItem(tc.slots, 'metal'),
      hqm:   countSlotItem(tc.slots, 'hqm')
    };
    const needParts = [];
    let minCycles = Infinity;
    for (const [k, v] of Object.entries(need)) {
      if (v > 0) {
        needParts.push(`${k === 'wood' ? '🪵' : (k === 'stone' ? '🪨' : (k === 'hqm' ? '🔷' : '⚙️'))}${v}`);
        minCycles = Math.min(minCycles, Math.floor(have[k] / v));
      }
    }
    const protectedFlag = pieces.length > 0 && minCycles >= 1 && isFinite(minCycles);
    const minsLeft = protectedFlag ? Math.max(1, Math.round((minCycles * 30) / 60)) : 0;
    return { pieceCount: pieces.length, need, have, needStr: needParts.join(' • '), protected: protectedFlag, minsLeft };
  }

  function isPieceProtectedByTc(piece) {
    const t = BUILD_TIERS[piece.tier || 0] || BUILD_TIERS[0];
    return Object.values(worldPieces).some((tc) => tc.kind === 'tc' && Math.hypot(tc.x - piece.x, tc.z - piece.z) <= TC_RADIUS && countSlotItem(tc.slots, t.resKey) > 0);
  }

  // ==================== AUTHENTIC RUST HAMMER RADIAL UPGRADE WHEEL (HOLD MOUSE BUTTON!) ====================
  const radialEl = document.getElementById('radial-wheel');
  const radialState = { open: false, target: null, btn: -1, dx: 0, dy: 0, selIdx: -1, opts: [], holdTimer: null };

  function repairBuildingPiece(target) {
    const needFrame = target && target.hp < target.maxHp;
    const needDoor = target && target.kind === 'doorway' && target.doorTier > 0 && target.doorHp < target.doorMaxHp;
    const needWin = target && target.kind === 'window' && target.winTier > 0 && target.winHp < target.winMaxHp;
    if (!target || (!needFrame && !needDoor && !needWin)) { addToast('Постройка уже полностью целая!', ''); return; }
    const t = BUILD_TIERS[target.tier || 0] || BUILD_TIERS[0];
    const repairCost = Math.max(5, Math.round(((target.maxHp - target.hp) + (needDoor ? (target.doorMaxHp - target.doorHp) * 0.5 : 0) + (needWin ? (target.winMaxHp - target.winHp) * 0.5 : 0)) * 0.12));
    if (countItem(t.resKey) < repairCost) {
      addToast(`Для ремонта нужно ${repairCost} ${ITEMS[t.resKey]?.name || t.resKey}`, 'red', t.resKey);
      return;
    }
    consumeItem(t.resKey, repairCost);
    target.hp = target.maxHp;
    if (needDoor) target.doorHp = target.doorMaxHp;
    if (needWin) target.winHp = target.winMaxHp;
    pub(`build/${target.id}`, cleanPieceForNet(target), true);
    sfx.upgrade();
    addToast(`🔧 Отремонтировано (${target.maxHp} HP${needDoor ? ' + Дверь' : ''}${needWin ? ' + Окно' : ''})!`, 'green', 'hammer');
    updateHUD();
  }

  function upgradeBuildingPieceTo(target, newTierIdx) {
    const curIdx = target.tier || 0;
    const nt = BUILD_TIERS[newTierIdx];
    if (!nt) return;
    if (newTierIdx <= curIdx) { addToast('Уже улучшено до этого или более высокого уровня!', ''); return; }
    if (countItem(nt.resKey) < nt.costQty) {
      addToast(`Не хватает: нужно ${nt.costQty} ${ITEMS[nt.resKey]?.name || nt.resKey}!`, 'red', nt.resKey);
      return;
    }
    consumeItem(nt.resKey, nt.costQty);
    target.tier = newTierIdx;
    target.hp = nt.hp;
    target.maxHp = nt.hp;
    const clean = cleanPieceForNet(target);
    upsertWorldPiece(clean);
    pub(`build/${target.id}`, clean, true);
    sfx.upgrade(newTierIdx);
    spawnHitSpark(target.x, target.y + 1.2, target.z, 0x4ade80);
    addToast(`🔨 Улучшено в ${nt.name} (${nt.hp} HP)!`, 'green', nt.resKey);
    updateHUD();
  }

  function openRadialWheel(target, btn) {
    if (!target || !STRUCTURAL_KINDS.has(target.kind)) return;
    const curIdx = target.tier || 0;
    const curT = BUILD_TIERS[curIdx] || BUILD_TIERS[0];
    const canDemolish = canAccessPiece(target);
    const opts = [
      { id: 'tier1', tier: 1, name: 'Дерево',   ico: 'wood',   cost: `120🪵`, ok: curIdx < 1 && countItem('wood') >= 120,   sub: '250 HP' },
      { id: 'tier2', tier: 2, name: 'Камень',   ico: 'stone',  cost: `160🪨`, ok: curIdx < 2 && countItem('stone') >= 160,  sub: '550 HP' },
      { id: 'tier3', tier: 3, name: 'Металл',   ico: 'metal',  cost: `180⚙️`, ok: curIdx < 3 && countItem('metal') >= 180,  sub: '1100 HP' },
      { id: 'tier4', tier: 4, name: 'МВК',      ico: 'hqm',    cost: `25🔷`,  ok: curIdx < 4 && countItem('hqm') >= 25,     sub: '2200 HP' },
      { id: 'repair',         name: 'Починить', ico: 'hammer', cost: target.hp < target.maxHp ? `${Math.round(target.hp)}/${target.maxHp}` : 'Целое', ok: target.hp < target.maxHp, sub: 'Ремонт' },
      { id: 'demolish',       name: 'Снести',   ico: 'c4raid', cost: canDemolish ? 'Свой блок' : 'Чужой', ok: canDemolish, sub: 'Удалить' }
    ];
    radialState.open = true;
    radialState.target = target;
    radialState.btn = btn;
    radialState.dx = 0; radialState.dy = 0;
    radialState.selIdx = -1;
    radialState.opts = opts;

    const R = 112;
    const optsHtml = opts.map((o, i) => {
      const ang = -Math.PI / 2 + (i / opts.length) * Math.PI * 2;
      const ox = 160 + Math.cos(ang) * R;
      const oy = 160 + Math.sin(ang) * R;
      return `
        <div class="rw-opt ${o.ok ? '' : 'disabled'}" data-rw="${i}" style="left:${ox.toFixed(1)}px;top:${oy.toFixed(1)}px;">
          <div class="rw-opt-ico">${getItemSvg(o.ico)}</div>
          <div class="rw-opt-nm">${o.name}</div>
          <div class="rw-opt-cost">${o.cost}</div>
        </div>
      `;
    }).join('');

    radialEl.innerHTML = `
      <div class="rw-ring">
        ${optsHtml}
        <div class="rw-center">
          <div class="rw-center-title" id="rw-c-title">${curT.name}</div>
          <div class="rw-center-sub" id="rw-c-sub">Ведите мышь и отпустите</div>
        </div>
        <div class="rw-ptr" id="rw-ptr"></div>
      </div>
    `;
    radialEl.classList.remove('hidden');
    // Touch/click fallback on radial options!
    radialEl.querySelectorAll('[data-rw]').forEach((el) => {
      el.addEventListener('pointerdown', (ev) => {
        ev.stopPropagation();
        radialState.selIdx = Number(el.dataset.rw);
        confirmRadialWheel();
      });
    });
  }

  function updateRadialWheelSelection(mx, my) {
    if (!radialState.open) return;
    radialState.dx = Math.max(-120, Math.min(120, radialState.dx + mx * 1.15));
    radialState.dy = Math.max(-120, Math.min(120, radialState.dy + my * 1.15));
    const dist = Math.hypot(radialState.dx, radialState.dy);
    const ptr = document.getElementById('rw-ptr');
    if (ptr) ptr.style.transform = `translate(${radialState.dx * 0.72}px, ${radialState.dy * 0.72}px)`;

    let sel = -1;
    if (dist > 22) {
      let ang = Math.atan2(radialState.dy, radialState.dx) + Math.PI / 2;
      if (ang < 0) ang += Math.PI * 2;
      sel = Math.round((ang / (Math.PI * 2)) * radialState.opts.length) % radialState.opts.length;
    }
    if (sel !== radialState.selIdx) {
      radialState.selIdx = sel;
      radialEl.querySelectorAll('.rw-opt').forEach((el, i) => el.classList.toggle('active', i === sel));
      const ct = document.getElementById('rw-c-title'), cs = document.getElementById('rw-c-sub');
      if (sel >= 0 && radialState.opts[sel]) {
        const o = radialState.opts[sel];
        if (ct) ct.textContent = o.name;
        if (cs) cs.textContent = `${o.sub} • ${o.cost}`;
      } else {
        if (ct) ct.textContent = 'Отмена';
        if (cs) cs.textContent = 'Ведите мышь к материалу';
      }
    }
  }

  function confirmRadialWheel() {
    if (!radialState.open) return;
    const target = radialState.target;
    const sel = radialState.selIdx >= 0 ? radialState.opts[radialState.selIdx] : null;
    closeRadialWheel();
    if (!sel || !target) return;
    if (sel.tier !== undefined) upgradeBuildingPieceTo(target, sel.tier);
    else if (sel.id === 'repair') repairBuildingPiece(target);
    else if (sel.id === 'demolish') {
      if (!canAccessPiece(target)) { addToast('Нельзя снести чужую постройку киянкой!', 'red'); return; }
      removeWorldPiece(target.id);
      pub(`build/${target.id}`, '', true);
      sfx.smashBarrel();
      addToast('💥 Постройка снесена!', '');
    }
  }

  function closeRadialWheel() {
    clearTimeout(radialState.holdTimer);
    radialState.open = false; radialState.target = null; radialState.btn = -1; radialState.selIdx = -1;
    radialEl.classList.add('hidden');
  }

  // ==================== UI HELPERS, SERVER MENU & PAUSE ====================
  const hud = document.getElementById('hud');
  const overlay = document.getElementById('overlay');
  const modalBox = document.getElementById('modal-box');
  const chatLog = document.getElementById('chat-log');
  const chatInput = document.getElementById('chat-input');
  const hitmarker = document.getElementById('hitmarker');

  function escapeHtml(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
  function showHitmarker(head) {
    hitmarker.classList.toggle('head', head);
    hitmarker.classList.add('show');
    setTimeout(() => hitmarker.classList.remove('show'), 140);
  }
  function pushChat(author, text, isTeam = false) {
    const el = document.createElement('div');
    el.className = 'chat-msg' + (isTeam ? ' team' : '');
    el.innerHTML = `<b style="color:${isTeam ? '#4ade80' : '#f97316'}">${isTeam ? '[КОМАНДА] ' : ''}${escapeHtml(author)}:</b> ${escapeHtml(text)}`;
    chatLog.appendChild(el);
    while (chatLog.children.length > 7) chatLog.firstChild.remove();
  }
  function showModal(html, narrow = false) {
    modalBox.className = 'modal' + (narrow ? ' narrow' : '');
    modalBox.innerHTML = html;
    overlay.classList.remove('hidden');
  }
  function closeModal() {
    if (state.activeContainer) { closeActiveContainerCleanup(); state.activeContainer = null; }
    state.modalOpen = false; state.invOpen = false; state.mapOpen = false; state.selectedRef = null;
    overlay.classList.add('hidden');
    requestPointer();
  }

  function updateLobbyServerStatus() {
    const card = document.getElementById('srv-status-card');
    const pill = document.getElementById('srv-status-txt');
    const joinBtn = document.getElementById('btn-join-srv');
    if (!card || !pill || !joinBtn) return;
    const cnt = getOnlineCount();
    const full = cnt >= MAX_PLAYERS && !serverPresence[myId];
    card.classList.toggle('full', full);
    pill.innerHTML = netConnected
      ? (full ? `🔴 Сервер переполнен (${cnt} / ${MAX_PLAYERS})` : `🟢 Онлайн: ${cnt} / ${MAX_PLAYERS} реальных игроков (0 ботов)`)
      : '⏳ Подключение к единому серверу…';
    joinBtn.disabled = full;
    joinBtn.textContent = full ? `🔴 СЕРВЕР ПОЛОН (${cnt} / ${MAX_PLAYERS})` : '▶ ВОЙТИ НА СЕРВЕР RU #1';
  }

  // ==================== ADMIN MODE (CODE: 0207) — GIVE ANY ITEM, GOD MODE & TELEPORTS ====================
  function openAdminCodeModal() {
    if (state.adminUnlocked) { openAdminPanel(); return; }
    state.modalOpen = true; state.invOpen = false; state.mapOpen = false;
    if (document.pointerLockElement) document.exitPointerLock();
    let code = '';
    const draw = () => {
      showModal(`
        <div class="m-head">
          <div class="logo" style="font-size:21px;">🔐 АДМИНСКИЙ ДОСТУП</div>
          <button type="button" class="btn sec sm" id="adm-close">✕ Отмена</button>
        </div>
        <div style="font-size:12.5px;color:#cbd5e1;text-align:center;">Введите 4-значный код администратора для выдачи любых предметов:</div>
        <div class="keypad-disp">${code.padEnd(4, '•')}</div>
        <div class="keypad-grid">
          ${[1,2,3,4,5,6,7,8,9,'C',0,'OK'].map((k) => `<button type="button" class="kp-btn ${k === 'OK' ? 'ok' : (k === 'C' ? 'clr' : '')}" data-akp="${k}">${k}</button>`).join('')}
        </div>
      `, true);
      document.getElementById('adm-close').onclick = () => (state.phase === 'menu' ? showMainMenu() : closeModal());
      modalBox.querySelectorAll('[data-akp]').forEach((b) => {
        b.onclick = () => {
          const v = b.dataset.akp;
          if (v === 'C') { code = ''; sfx.equip(); draw(); }
          else if (v === 'OK') {
            if (code === '0207') {
              state.adminUnlocked = true;
              sfx.buy();
              addToast('🔓 Админский режим активирован!', 'green');
              openAdminPanel();
            } else {
              sfx.geiger();
              addToast('❌ Неверный код администратора!', 'red');
              code = ''; draw();
            }
          } else if (code.length < 4) { code += v; sfx.equip(); draw(); }
        };
      });
    };
    draw();
  }

  function openAdminPanel(filterCat = 'all', query = '') {
    state.modalOpen = true; state.invOpen = false; state.mapOpen = false;
    if (document.pointerLockElement) document.exitPointerLock();
    const cats = [
      { id: 'all', n: 'Все' }, { id: 'weapon', n: 'Оружие' }, { id: 'armor', n: 'Военная броня' },
      { id: 'farm', n: '🌾 Фермерство' }, { id: 'car', n: '🚗 Авто-детали' }, { id: 'elec', n: '⚡ Электрика' }, { id: 'res', n: 'Ресурсы/Карты' }, { id: 'build', n: 'Двери/База' }, { id: 'med', n: 'Мед/Патроны' }
    ];
    const q = query.trim().toLowerCase();
    const list = Object.values(ITEMS).filter((it) => {
      if (q && !it.name.toLowerCase().includes(q) && !it.id.toLowerCase().includes(q)) return false;
      if (filterCat === 'all') return true;
      if (filterCat === 'build') return it.cat === 'build' || it.cat === 'deploy' || it.cat === 'door' || it.cat === 'window_item' || it.cat === 'tool';
      if (filterCat === 'med') return it.cat === 'med' || it.cat === 'ammo';
      return it.cat === filterCat;
    });

    showModal(`
      <div class="m-head">
        <div class="logo" style="font-size:21px;">👑 АДМИН-ПАНЕЛЬ</div>
        <button type="button" class="btn sm" id="adm-done">✕ Закрыть</button>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">
        <button type="button" class="btn ${state.godMode ? 'green' : 'sec'} sm" id="adm-god">🛡️ Бессмертие: ${state.godMode ? 'ВКЛ' : 'ВЫКЛ'}</button>
        <button type="button" class="btn green sm" id="adm-bp">🔓 Изучить все чертежи</button>
        <button type="button" class="btn sec sm" id="adm-heal">❤️ Фулл ХП/Еда</button>
        <button type="button" class="btn sec sm" id="adm-tp-rig">🛢️ ТП Нефтянка</button>
        <button type="button" class="btn sec sm" id="adm-tp-harbor">⚓ ТП Порт</button>
        <button type="button" class="btn sec sm" id="adm-tp-launch">🚀 ТП Космодром</button>
        <button type="button" class="btn sec sm" id="adm-tp-train">🚂 ТП Ж/Д Депо</button>
        <button type="button" class="btn sec sm" id="adm-tp-power">⚡ ТП Электростанция</button>
        <button type="button" class="btn sec sm" id="adm-tp-boat">🚤 ТП к лодке</button>
        <button type="button" class="btn sec sm" id="adm-tp-car">🚗 ТП к машине</button>
        <button type="button" class="btn sec sm" id="adm-tp-dome">🌐 ТП Сфера</button>
        <button type="button" class="btn sec sm" id="adm-tp-out">🛡️ ТП Мирный город</button>
        <button type="button" class="btn sec sm" id="adm-unlock-rig">🔓 Разблокать ящик Нефтянки</button>
        <button type="button" class="btn green sm" id="adm-cargo">🚢 Вызвать Карго</button>
        <button type="button" class="btn green sm" id="adm-dock-cargo">⚓ Причалить Карго в Порт</button>
        <button type="button" class="btn sec sm" id="adm-tp-cargo">🚢 ТП на Карго</button>
        <button type="button" class="btn green sm" id="adm-airdrop">✈️ Вызвать Аирдроп</button>
        <button type="button" class="btn sec sm" id="adm-tp-airdrop">🪂 ТП к Аирдропу</button>
        <button type="button" class="btn green sm" id="adm-heli">🚁 Вызвать Вертолёт</button>
        <button type="button" class="btn sec sm" id="adm-crash-heli">💥 Уронить Вертолёт рядом</button>
        <button type="button" class="btn sec sm" id="adm-tp-heli">🔥 ТП к Вертолёту/Крушению</button>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;align-items:center;">
        ${cats.map((c) => `<button type="button" class="ctab ${filterCat === c.id ? 'active' : ''}" data-acat="${c.id}">${c.n}</button>`).join('')}
        <input type="text" id="adm-search" class="inp" style="flex:1;min-width:140px;padding:6px 10px;font-size:12px;" placeholder="Поиск предмета..." value="${escapeHtml(query)}" />
      </div>
      <div class="shop-grid" style="max-height:50vh;">
        ${list.map((it) => `
          <div class="shop-card can" style="padding:7px;">
            <div class="craft-art" style="width:38px;height:38px;">${getItemSvg(it.id)}</div>
            <div style="flex:1;min-width:0;">
              <div style="font-size:12px;font-weight:850;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(it.name)}</div>
              <div style="display:flex;gap:4px;margin-top:4px;">
                <button type="button" class="btn green sm" style="padding:3px 7px;font-size:10.5px;" data-agive="${it.id}" data-aqty="1">+1</button>
                ${it.stack > 1 ? `<button type="button" class="btn sec sm" style="padding:3px 7px;font-size:10.5px;" data-agive="${it.id}" data-aqty="${Math.min(10, it.stack)}">+${Math.min(10, it.stack)}</button>` : ''}
                ${it.stack >= 50 ? `<button type="button" class="btn sec sm" style="padding:3px 7px;font-size:10.5px;" data-agive="${it.id}" data-aqty="${Math.min(250, it.stack)}">+${Math.min(250, it.stack)}</button>` : ''}
              </div>
            </div>
          </div>
        `).join('')}
      </div>
    `, false);

    document.getElementById('adm-done').onclick = () => (state.phase === 'menu' ? showMainMenu() : closeModal());
    document.getElementById('adm-god').onclick = () => { state.godMode = !state.godMode; openAdminPanel(filterCat, query); };
    document.getElementById('adm-bp').onclick = () => {
      Object.keys(ITEMS).forEach((k) => { save.blueprints[k] = true; });
      persistSave(); sfx.buy(); addToast('🔓 Все чертежи изучены!', 'green');
    };
    document.getElementById('adm-heal').onclick = () => {
      state.hp = 100; state.hunger = 100; state.water = 100; state.rad = 0; updateHUD(); addToast('❤️ Здоровье и сытость 100%!', 'green');
    };
    const tpTo = (x, y, z, label) => {
      state.activeBoat = null; state.activeCar = null;
      state.pos.set(x, y, z); state.vel.set(0, 0, 0);
      addToast(`⚡ Телепорт: ${label}`, 'green');
      if (state.phase === 'playing') closeModal();
    };
    document.getElementById('adm-tp-rig').onclick  = () => tpTo(OIL_RIG_ZONE.x - 14, 5.1, OIL_RIG_ZONE.z + 8, 'Нефтяная вышка');
    document.getElementById('adm-tp-harbor').onclick = () => tpTo(3826, HARBOR_DOCK.pierY + 0.5, 4, 'Морской Порт (Пирс Карго)');
    document.getElementById('adm-tp-launch').onclick = () => { const m = MONUMENTS.find((x) => x.id === 'launch_site'); if (m) tpTo(m.x, getTerrainHeight(m.x, m.z + 36) + 1.0, m.z + 36, 'Космодром'); };
    document.getElementById('adm-tp-train').onclick  = () => { const m = MONUMENTS.find((x) => x.id === 'trainyard'); if (m) tpTo(m.x, getTerrainHeight(m.x, m.z + 30) + 1.0, m.z + 30, 'Ж/Д Депо'); };
    document.getElementById('adm-tp-power').onclick = () => { const pp = MONUMENTS.find((m) => m.id === 'powerplant'); if (pp) tpTo(pp.x, getTerrainHeight(pp.x, pp.z + 24) + 1.0, pp.z + 24, 'Электростанция'); };
    document.getElementById('adm-tp-boat').onclick = () => { const b = boats[0]; if (b) tpTo(b.x, 1.5, b.z, 'Лодка на берегу'); };
    document.getElementById('adm-tp-car').onclick  = () => { const c = cars[0]; if (c) tpTo(c.x + 3.2, getTerrainHeight(c.x + 3.2, c.z) + 0.8, c.z, c.name); };
    document.getElementById('adm-tp-dome').onclick = () => { const m = MONUMENTS.find((x) => x.id === 'dome'); if (m) tpTo(m.x, getTerrainHeight(m.x, m.z + 38) + 1.0, m.z + 38, 'Сфера (Dome)'); };
    document.getElementById('adm-tp-out').onclick  = () => tpTo(OUTPOST_ZONE.x, getTerrainHeight(OUTPOST_ZONE.x, OUTPOST_ZONE.z) + 1.0, OUTPOST_ZONE.z + 18, 'Мирный город');
    document.getElementById('adm-cargo').onclick = () => { spawnCargoShip(false); if (state.phase === 'playing') closeModal(); };
    document.getElementById('adm-dock-cargo').onclick = () => { spawnCargoShip(true); if (state.phase === 'playing') closeModal(); };
    document.getElementById('adm-tp-cargo').onclick = () => {
      if (!cargoShip.active) spawnCargoShip();
      const wp = cargoLocalToWorld(0, 5.1, 14);
      tpTo(wp.x, wp.y, wp.z, 'Корабль КАРГО');
    };
    document.getElementById('adm-unlock-rig').onclick = () => {
      if (oilRigLockedCrate) {
        oilRigLockedCrate.state = 'unlocked'; oilRigLockedCrate.timer = 0;
        oilRigLockedCrate.slots = rollOilRigCrateLoot();
        if (oilRigLockedCrate.screenMat) oilRigLockedCrate.screenMat.color.setHex(0x22c55e);
        if (oilRigLockedCrate.topLedMat) oilRigLockedCrate.topLedMat.color.setHex(0x22c55e);
        sfx.buy(); addToast('🔓 Ящик Нефтянки мгновенно разблокирован!', 'green', 'mil_rifle_kit');
      }
    };
    document.getElementById('adm-airdrop').onclick = () => {
      spawnAirdropEvent(state.pos.x + (Math.random() - 0.5) * 90, state.pos.z + (Math.random() - 0.5) * 90);
      if (state.phase === 'playing') closeModal();
    };
    document.getElementById('adm-tp-airdrop').onclick = () => {
      const ad = airdropCrates.find((a) => a.alive);
      if (ad) tpTo(ad.x + 3, Math.max(ad.y, getTerrainHeight(ad.x + 3, ad.z)) + 1.0, ad.z, 'Аирдроп');
      else addToast('Активного Аирдропа пока нет — нажмите «✈️ Вызвать Аирдроп»!', '');
    };
    document.getElementById('adm-heli').onclick = () => {
      spawnPatrolHelicopter(state.pos.x + 115, state.pos.z - 85);
      if (state.phase === 'playing') closeModal();
    };
    document.getElementById('adm-crash-heli').onclick = () => {
      patrolHeli.x = state.pos.x + Math.sin(state.yaw) * -18;
      patrolHeli.z = state.pos.z + Math.cos(state.yaw) * -18;
      patrolHeli.y = getTerrainHeight(patrolHeli.x, patrolHeli.z) + 4;
      crashPatrolHeli();
      if (state.phase === 'playing') closeModal();
    };
    document.getElementById('adm-tp-heli').onclick = () => {
      const hc = heliCrates.find((c) => c.alive);
      if (hc) tpTo(hc.x + 4, getTerrainHeight(hc.x + 4, hc.z) + 1.0, hc.z, 'Место крушения вертолёта');
      else if (patrolHeli.active) tpTo(patrolHeli.x, getTerrainHeight(patrolHeli.x, patrolHeli.z) + 1.5, patrolHeli.z + 55, 'Под Патрульным вертолётом');
      else addToast('Патрульный вертолёт не активен — нажмите «🚁 Вызвать Вертолёт»!', '');
    };
    modalBox.querySelectorAll('[data-acat]').forEach((b) => { b.onclick = () => openAdminPanel(b.dataset.acat, query); });
    const srch = document.getElementById('adm-search');
    if (srch) srch.oninput = () => openAdminPanel(filterCat, srch.value);
    modalBox.querySelectorAll('[data-agive]').forEach((b) => {
      b.onclick = () => {
        const id = b.dataset.agive, qty = Number(b.dataset.aqty) || 1;
        addItem(id, qty, true); sfx.loot();
        rebuildViewmodel(); updateHUD();
        addToast(`👑 Выдано: ${ITEMS[id]?.name || id} ×${qty}`, 'green', id);
      };
    });
  }

  function showMainMenu() {
    state.phase = 'menu'; state.modalOpen = true; state.invOpen = false; state.mapOpen = false;
    hud.classList.add('hidden');
    if (document.pointerLockElement) document.exitPointerLock();
    document.body.classList.toggle('touch-ui', isTouchOn());

    showModal(`
      <div class="m-head">
        <div>
          <div class="logo">RUST ISLAND 3D <span style="font-size:12.5px;vertical-align:middle;padding:2px 8px;border-radius:6px;background:rgba(245,158,11,0.22);border:1px solid #f59e0b;color:#fde68a;-webkit-text-fill-color:#fde68a;">v22.0 • 🚧 В РАЗРАБОТКЕ</span></div>
          <div style="font-size:12px;color:#cbd5e1;font-weight:750;">⚓ Морской Порт (причал для КАРГО с трапами!) • 🗺️ Карта ×10 • 🌾 Фермерство + 💧 Шланг • 🚀 Космодром и 🚂 Ж/Д Депо</div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="btn sec sm" id="m-admin">🔐 Админ</button>
          <button type="button" class="btn sec sm" id="m-gfx">⚡ Графика: ${activeGfx.name}</button>
          <button type="button" class="btn sec sm" id="m-touch">${isTouchOn() ? '📱 Тач: ВКЛ' : '💻 ПК-упр.'}</button>
          <a class="btn sec sm" href="../../index.html" style="text-decoration:none;">← На сайт</a>
        </div>
      </div>

      <div class="srv-card" id="srv-status-card">
        <div>
          <div style="font-size:16px;font-weight:950;color:#fff;">🌍 ЕДИНЫЙ СЕРВЕР: RU #1 • SOLYRKA RUST ISLAND</div>
          <div id="srv-status-txt" style="font-size:12.5px;color:#4ade80;font-weight:800;margin-top:3px;">⏳ Подключение к серверу…</div>
        </div>
        <div style="font-size:11.5px;color:#fde68a;font-weight:850;background:rgba(249,115,22,0.16);border:1px solid rgba(249,115,22,0.45);padding:5px 10px;border-radius:99px;">
          Макс. 15 игроков • 0 ботов
        </div>
      </div>

      <div class="grid-2" style="margin-bottom:12px;">
        <div>
          <div style="font-size:11px;font-weight:850;color:#9ca3af;text-transform:uppercase;margin-bottom:5px;">Ваш никнейм:</div>
          <input type="text" id="m-nick" class="inp" maxlength="14" value="${escapeHtml(save.name)}" />
        </div>
        <div>
          <div style="font-size:11px;font-weight:850;color:#9ca3af;text-transform:uppercase;margin-bottom:5px;">3D-модель выжившего (Rust):</div>
          <div class="grid-4" style="grid-template-columns:repeat(3,1fr);">
            ${SURVIVOR_SKINS.map((s) => `<button type="button" class="skin-btn ${save.skin === s.id ? 'active' : ''}" data-skin="${s.id}">${s.name}</button>`).join('')}
          </div>
        </div>
      </div>

      <button type="button" class="btn" style="width:100%;font-size:16px;padding:13px;" id="btn-join-srv">▶ ВОЙТИ НА СЕРВЕР RU #1</button>
      <div style="font-size:11.5px;color:#9ca3af;margin-top:12px;line-height:1.6;">
        <b>Настоящий Rust:</b> Вы начинаете на пляже огромного острова (3 биома: Снег / Лес / Пустыня) только с <b>Камнем и Факелом</b>! Скрафтите <b>План постройки</b>, <b>Киянку</b> (зажмите ПКМ/ЛКМ на стене для радиального колеса выбора материала!) и <b>Шкаф (TC)</b> — без ресурсов в шкафу база начнёт <b>гнить</b>! Все 6 РТшек теперь со стёклами и полными интерьерами.
      </div>
    `);

    updateLobbyServerStatus();
    document.getElementById('m-admin').onclick = () => openAdminCodeModal();
    document.getElementById('m-gfx').onclick = () => {
      const order = ['ultra', 'high', 'medium', 'low'];
      save.gfx = order[(order.indexOf(activeGfx.id) + 1) % order.length];
      activeGfx = GFX_PRESETS[save.gfx]; persistSave();
      applyGfxPreset();
      showMainMenu();
    };
    document.getElementById('m-touch').onclick = () => {
      save.touch = isTouchOn() ? 'off' : 'on'; persistSave();
      document.body.classList.toggle('touch-ui', isTouchOn());
      showMainMenu();
    };
    modalBox.querySelectorAll('[data-skin]').forEach((b) => {
      b.onclick = () => {
        save.skin = b.dataset.skin; persistSave();
        modalBox.querySelectorAll('[data-skin]').forEach((x) => x.classList.toggle('active', x === b));
      };
    });
    document.getElementById('btn-join-srv').onclick = () => {
      const nm = document.getElementById('m-nick').value.trim();
      if (nm) { save.name = nm.slice(0, 14); persistSave(); }
      const cnt = getOnlineCount();
      if (cnt >= MAX_PLAYERS && !serverPresence[myId]) { updateLobbyServerStatus(); return; }
      sfx.init();
      startPresenceHeartbeat();
      spawnAtIsland(null);
      pushChat('Сервер', `Добро пожаловать на RU #1 (${getOnlineCount()}/${MAX_PLAYERS} игроков, 0 ботов)!`, false);
    };
  }

  function showPauseModal() {
    state.modalOpen = true; state.invOpen = false; state.mapOpen = false;
    if (document.pointerLockElement) document.exitPointerLock();
    showModal(`
      <div class="logo" style="font-size:24px;margin-bottom:8px;">ПАУЗА • RU #1</div>
      <button type="button" class="btn green" style="width:100%;" id="p-res">▶ Вернуться на остров</button>
      <button type="button" class="btn" style="width:100%;margin-top:8px;" id="p-inv">🎒 Инвентарь, броня и крафт (Tab)</button>
      <button type="button" class="btn sec" style="width:100%;margin-top:8px;" id="p-map">🗺️ Открыть карту (M)</button>
      <button type="button" class="btn sec" style="width:100%;margin-top:8px;" id="p-team">👥 Команда / Клан (P)</button>
      <button type="button" class="btn sec" style="width:100%;margin-top:8px;color:#fde68a;" id="p-admin">🔐 Админ-панель</button>
      <button type="button" class="btn sec" style="width:100%;margin-top:8px;" id="p-touch">${isTouchOn() ? '📱 Тач-управление: ВКЛ' : '💻 ПК-управление'}</button>
      <button type="button" class="btn sec" style="width:100%;margin-top:8px;" id="p-snd">${sfx.on ? '🔊 Звук: ВКЛ' : '🔇 Звук: ВЫКЛ'}</button>
      <button type="button" class="btn sec" style="width:100%;margin-top:8px;color:#fca5a5;" id="p-exit">🏠 Выйти с сервера</button>
    `, true);
    document.getElementById('p-res').onclick = () => closeModal();
    document.getElementById('p-inv').onclick = () => openInventoryModal(null);
    document.getElementById('p-map').onclick = () => openMapModal();
    document.getElementById('p-team').onclick = () => openTeamModal();
    document.getElementById('p-admin').onclick = () => openAdminCodeModal();
    document.getElementById('p-touch').onclick = () => {
      save.touch = isTouchOn() ? 'off' : 'on'; persistSave();
      document.body.classList.toggle('touch-ui', isTouchOn()); showPauseModal();
    };
    document.getElementById('p-snd').onclick = () => { sfx.on = !sfx.on; showPauseModal(); };
    document.getElementById('p-exit').onclick = () => {
      clearInterval(presenceInt); pub(`presence/${myId}`, '', true); delete serverPresence[myId]; showMainMenu();
    };
  }

  // Populate top-left resource strip icons with crisp SVG!
  ['wood','stone','metal','sulfur','cloth','scrap','hqm','gears','spring','tech_trash','lowgrade','gunpowder'].forEach((rk) => {
    const ico = document.getElementById('ri-' + rk);
    if (ico) ico.innerHTML = getItemSvg(rk);
  });

  let lastHbHtml = '';
  function updateHUD() {
    document.getElementById('r-wood').textContent = countItem('wood');
    document.getElementById('r-stone').textContent = countItem('stone');
    document.getElementById('r-metal').textContent = countItem('metal');
    document.getElementById('r-sulfur').textContent = countItem('sulfur');
    document.getElementById('r-cloth').textContent = countItem('cloth');
    document.getElementById('r-scrap').textContent = countItem('scrap');
    document.getElementById('r-hqm').textContent = countItem('hqm');
    document.getElementById('r-gears').textContent = countItem('gears');
    document.getElementById('r-spring').textContent = countItem('spring');
    const rTech = document.getElementById('r-tech_trash'); if (rTech) rTech.textContent = countItem('tech_trash');
    document.getElementById('r-lowgrade').textContent = countItem('lowgrade');
    document.getElementById('r-gunpowder').textContent = countItem('gunpowder');

    const prot = getArmorStats();
    document.getElementById('v-hp').style.width = `${Math.max(0, state.hp)}%`;
    document.getElementById('v-hp-t').textContent = Math.round(state.hp);
    document.getElementById('v-ar').style.width = `${Math.min(100, prot.bullet)}%`;
    document.getElementById('v-ar-t').textContent = `${prot.bullet}%`;
    document.getElementById('v-hg').style.width = `${Math.max(0, state.hunger)}%`;
    document.getElementById('v-hg-t').textContent = Math.round(state.hunger);
    document.getElementById('v-wt').style.width = `${Math.max(0, state.water)}%`;
    document.getElementById('v-wt-t').textContent = Math.round(state.water);

    // Update Weapon Magazine & Reload HUD Panel!
    const ammoHud = document.getElementById('ammo-hud');
    const curSlotObj = state.hotbar[state.curSlot];
    const curIt = curSlotObj ? ITEMS[curSlotObj.id] : null;
    if (ammoHud) {
      if (curIt && curIt.mag && curIt.id !== 'bow') {
        ensureSlotAmmo(curSlotObj);
        const aid = curSlotObj.ammoId || getActiveAmmoId(curIt) || curIt.ammoType;
        const resAid = getActiveAmmoId(curIt) || aid;
        const resCnt = countItem(resAid);
        const mod = ITEMS[aid]?.ammoMod;
        const mIco = mod === 'exp' ? '💥 ' : (mod === 'inc' ? '🔥 ' : (mod === 'hv' ? '⚡ ' : ''));
        const lowCol = curSlotObj.ammo === 0 ? '#f87171' : (curSlotObj.ammo <= Math.ceil(curIt.mag * 0.25) ? '#fbbf24' : '#f8fafc');
        const relPct = state.reloading && state.reloadDur > 0 ? Math.min(100, Math.round((1 - state.reloadT / state.reloadDur) * 100)) : 0;
        ammoHud.innerHTML = `
          <div style="display:flex;align-items:baseline;justify-content:space-between;gap:10px;">
            <span style="font-size:22px;font-weight:950;font-family:Consolas,monospace;color:${lowCol};">${curSlotObj.ammo}<span style="font-size:13px;color:#94a3b8;"> / ${curIt.mag}</span></span>
            <span style="font-size:12px;font-weight:850;color:#7dd3fc;font-family:Consolas,monospace;">Запас: ${resCnt}</span>
          </div>
          <div style="font-size:10.5px;color:#cbd5e1;font-weight:750;margin-top:1px;">${mIco}${escapeHtml(ITEMS[aid]?.name || '')}</div>
          ${state.reloading
            ? `<div style="margin-top:4px;height:6px;background:rgba(255,255,255,0.12);border-radius:4px;overflow:hidden;"><div style="height:100%;width:${relPct}%;background:linear-gradient(90deg,#f59e0b,#4ade80);"></div></div><div style="font-size:10px;color:#fde047;font-weight:900;margin-top:2px;">🔄 Перезарядка… ${state.reloadT.toFixed(1)}с</div>`
            : `<div style="font-size:9.5px;color:#94a3b8;margin-top:2px;"><b>[R]</b> Перезарядка • <b>[T]</b> Тип патронов</div>`}
        `;
        ammoHud.classList.remove('hidden');
      } else {
        ammoHud.classList.add('hidden');
      }
    }

    const hbHtml = state.hotbar.map((slotObj, i) => {
      const it = slotObj ? ITEMS[slotObj.id] : null;
      let badge = '';
      if (it && it.mag && it.id !== 'bow') {
        ensureSlotAmmo(slotObj);
        const aid = slotObj.ammoId || getActiveAmmoId(it);
        const mod = ITEMS[aid]?.ammoMod;
        const mIco = mod === 'exp' ? '💥' : (mod === 'inc' ? '🔥' : (mod === 'hv' ? '⚡' : ''));
        badge = `<span class="hb-ammo">${mIco}${slotObj.ammo}/${it.mag}</span>`;
      } else if (slotObj && slotObj.qty > 1) {
        badge = `<span class="hb-ammo">×${slotObj.qty}</span>`;
      }
      const durHtml = renderDurBarHtml(slotObj);
      return `
        <button type="button" class="hb-slot ${state.curSlot === i ? 'active' : ''}" data-hb="${i}">
          ${durHtml}
          <span class="hb-num">${i + 1}</span>
          <span class="hb-art">${it ? getItemSvg(it.id) : ''}</span>
          <span class="hb-name">${it ? escapeHtml(it.name) : ''}</span>
          ${badge}
        </button>
      `;
    }).join('');
    if (lastHbHtml !== hbHtml) {
      lastHbHtml = hbHtml;
      const hb = document.getElementById('hotbar');
      hb.innerHTML = hbHtml;
      hb.querySelectorAll('[data-hb]').forEach((b) => {
        b.addEventListener('pointerdown', (ev) => {
          ev.stopPropagation(); sfx.init();
          const nextIdx = Number(b.dataset.hb);
          if (nextIdx !== state.curSlot) cancelReload();
          state.curSlot = nextIdx;
          state.aiming = false;
          rebuildViewmodel(); updateHUD();
        });
      });
    }
  }

  // ==================== PC + MOBILE MULTI-TOUCH INPUT ====================
  const keys = {};
  let mouseDown = false;
  const touchIn = { mx: 0, my: 0, firing: false, joyId: null, jx: 0, jy: 0, lookId: null, lx: 0, ly: 0, fireId: null, fx: 0, fy: 0 };

  function requestPointer() {
    if (isTouchOn()) return;
    if (state.phase === 'playing' && !state.modalOpen && !state.chatOpen) {
      try {
        const p = renderer.domElement.requestPointerLock?.();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch (e) {}
    }
  }
  document.addEventListener('pointerlockchange', () => {
    state.pointerLocked = document.pointerLockElement === renderer.domElement;
    if (isTouchOn()) return;
    if (!state.pointerLocked && state.phase === 'playing' && !state.modalOpen && !state.chatOpen) showPauseModal();
  });

  renderer.domElement.addEventListener('mousedown', (e) => {
    if (state.phase !== 'playing' || state.modalOpen || state.chatOpen) return;
    sfx.init();
    if (!state.pointerLocked && !isTouchOn()) { requestPointer(); return; }
    const it = getCurItem();
    if (e.button === 0) {
      mouseDown = true;
      if (it && it.id === 'hammer') {
        const tgt = getAimedPiece(5.8);
        if (tgt && STRUCTURAL_KINDS.has(tgt.kind)) {
          clearTimeout(radialState.holdTimer);
          radialState.holdTimer = setTimeout(() => {
            if (mouseDown && !state.modalOpen) openRadialWheel(tgt, 0);
          }, 210);
          return;
        }
      }
      performPrimaryAction();
    } else if (e.button === 2) {
      if (it && it.id === 'hammer') {
        const tgt = getAimedPiece(5.8);
        if (tgt && STRUCTURAL_KINDS.has(tgt.kind)) {
          openRadialWheel(tgt, 2);
        } else {
          addToast('Наведите киянку на стену/фундамент и зажмите ПКМ!', '', 'hammer');
        }
      } else if (it && (it.id === 'wire_tool' || it.id === 'hose_tool')) {
        const isHose = it.id === 'hose_tool';
        if (wireDraftFromId) {
          wireDraftFromId = null; wireDraftLine.visible = false;
          addToast(isHose ? '💧 Протяжка шланга отменена' : '⚡ Протяжка провода отменена', '');
        } else {
          const tgt = getAimedElectricPiece(9.5, isHose ? 'water' : 'elec');
          if (tgt) {
            let cut = 0;
            Object.values(worldWires).forEach((w) => {
              if (w.fromId === tgt.id || w.toId === tgt.id) { removeWorldWire(w.id); pub(`wire/${w.id}`, '', true); cut++; }
            });
            if (cut > 0) { sfx.equip(); addToast(isHose ? `✂️ Срезано шлангов: ${cut}` : `✂️ Срезано проводов: ${cut}`, 'green', it.id); }
            else addToast(isHose ? 'К этому узлу водопровода не подключены шланги' : 'К этому прибору не подключены провода', '');
          }
        }
      } else if (it && it.id === 'plan') {
        state.buildIdx = (state.buildIdx + 1) % BUILD_PIECES.length; sfx.buildPlace();
      } else if (it && !it.melee && it.cat === 'weapon' && !state.thirdPerson) {
        state.aiming = !state.aiming;
      }
    }
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) {
      const wasHeld = Boolean(radialState.holdTimer);
      clearTimeout(radialState.holdTimer); radialState.holdTimer = null;
      mouseDown = false;
      if (radialState.open && radialState.btn === 0) { confirmRadialWheel(); return; }
      // Quick tap LMB with hammer = repair!
      if (wasHeld && getCurItem()?.id === 'hammer' && !state.modalOpen && state.phase === 'playing') performPrimaryAction();
    } else if (e.button === 2) {
      if (radialState.open && radialState.btn === 2) confirmRadialWheel();
    }
  });
  window.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('wheel', (e) => {
    if (state.phase !== 'playing' || state.modalOpen || radialState.open) return;
    const it = getCurItem();
    if (it && it.id === 'plan') {
      state.buildIdx = (state.buildIdx + (e.deltaY > 0 ? 1 : BUILD_PIECES.length - 1)) % BUILD_PIECES.length;
    } else {
      cancelReload();
      state.curSlot = (state.curSlot + (e.deltaY > 0 ? 1 : 5)) % 6;
      state.aiming = false; rebuildViewmodel(); updateHUD();
    }
  });

  document.addEventListener('mousemove', (e) => {
    if (radialState.open) {
      updateRadialWheelSelection(e.movementX || 0, e.movementY || 0);
      return;
    }
    if (!state.pointerLocked) return;
    const sens = state.aiming ? 0.0011 : 0.0022;
    state.yaw -= e.movementX * sens;
    state.pitch = Math.max(-1.42, Math.min(1.42, state.pitch - e.movementY * sens));
  });

  window.addEventListener('keydown', (e) => {
    if (state.chatOpen) {
      if (e.code === 'Escape') { state.chatOpen = false; chatInput.classList.add('hidden'); chatInput.blur(); requestPointer(); }
      else if (e.code === 'Enter') {
        const raw = chatInput.value.trim();
        if (raw) {
          const isT = raw.startsWith('/t ') && state.teamId;
          const txt = isT ? raw.slice(3).trim() : raw;
          if (txt) {
            const tag = state.teamId && teams[state.teamId] ? `[${teams[state.teamId].tag}] ` : '';
            pub('chat', { author: tag + save.name, text: txt, teamId: isT ? state.teamId : null });
          }
        }
        chatInput.value = ''; state.chatOpen = false; chatInput.classList.add('hidden'); chatInput.blur(); requestPointer();
      }
      return;
    }
    keys[e.code] = true;
    if (state.phase !== 'playing') return;

    if (e.code === 'Tab' || e.code === 'KeyI' || e.code === 'KeyC') {
      e.preventDefault();
      if (state.invOpen) closeModal(); else openInventoryModal(null);
    } else if (e.code === 'KeyM' || e.code === 'KeyG') {
      e.preventDefault();
      if (state.mapOpen) closeModal(); else openMapModal();
    } else if (e.code === 'KeyP') {
      e.preventDefault();
      if (state.modalOpen && !state.invOpen && !state.mapOpen) closeModal(); else openTeamModal();
    } else if (e.code === 'F8') {
      e.preventDefault(); openAdminCodeModal();
    } else if (e.code === 'Enter' && !state.modalOpen) {
      e.preventDefault(); state.chatOpen = true;
      if (document.pointerLockElement) document.exitPointerLock();
      chatInput.classList.remove('hidden'); chatInput.focus();
    } else if (e.code === 'Escape' && state.modalOpen) {
      closeModal();
    } else if (!state.modalOpen) {
      if (e.code >= 'Digit1' && e.code <= 'Digit6') {
        const nextIdx = Number(e.code.slice(5)) - 1;
        if (nextIdx !== state.curSlot) cancelReload();
        state.curSlot = nextIdx;
        state.aiming = false; rebuildViewmodel(); updateHUD();
      } else if (e.code === 'KeyE') interactNearest();
      else if (e.code === 'KeyQ') { state.buildRot = (state.buildRot + 1) % 4; }
      else if (e.code === 'KeyT') {
        const it = getCurItem();
        if (it && it.ammoType) cycleWeaponAmmoType();
      } else if (e.code === 'KeyF' && state.activeCar) {
        sfx.carHorn();
        state.activeCar.headlightsOn = !state.activeCar.headlightsOn;
        addToast(state.activeCar.headlightsOn ? '💡 Фары включены • 📯 Бип!' : '💡 Фары выключены • 📯 Бип!', '');
      } else if (e.code === 'KeyR') {
        if (state.activeCar) {
          const car = state.activeCar;
          sfx.door();
          openInventoryModal({ type: 'car', obj: car, title: `🚗 ${car.name} — Двигатель и Бензобак`, slots: car.slots });
          return;
        }
        const ni = getNearestInteractable();
        if (ni && ni.type === 'car') {
          sfx.door();
          openInventoryModal({ type: 'car', obj: ni.obj, title: `🚗 ${ni.obj.name} — Двигатель и Бензобак`, slots: ni.obj.slots });
          return;
        }
        const it = getCurItem();
        if (it && it.id === 'plan') {
          state.buildIdx = (state.buildIdx + 1) % BUILD_PIECES.length;
        } else if (it && it.mag && it.id !== 'bow') {
          startReload();
        } else if (ni && ni.type === 'piece' && ni.obj.codeLock && ni.obj.ownerId === myId) {
          openCodeLockModal(ni.obj, 'set');
        }
      }
    }
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });

  document.getElementById('btn-hud-map').onclick   = () => { if (state.mapOpen) closeModal(); else openMapModal(); };
  document.getElementById('btn-hud-craft').onclick = () => { if (state.invOpen) closeModal(); else openInventoryModal(null); };
  document.getElementById('btn-hud-team').onclick  = () => { if (state.modalOpen) closeModal(); else openTeamModal(); };
  document.getElementById('btn-hud-admin').onclick = () => openAdminCodeModal();
  document.getElementById('btn-hud-pause').onclick = () => showPauseModal();

  // Mobile Multi-Touch Wiring
  const mJoy = document.getElementById('mob-joy'), mJBase = document.getElementById('mob-joy-base'), mJThumb = document.getElementById('mob-joy-thumb');
  const mLook = document.getElementById('mob-look'), mbFire = document.getElementById('mb-fire');
  if (mJoy) {
    mJoy.addEventListener('touchstart', (e) => {
      e.preventDefault(); sfx.init(); if (touchIn.joyId !== null) return;
      const t = e.changedTouches[0]; touchIn.joyId = t.identifier;
      const r = mJoy.getBoundingClientRect();
      const lx = Math.max(60, Math.min(r.width - 60, t.clientX - r.left));
      const ly = Math.max(60, Math.min(r.height - 60, t.clientY - r.top));
      touchIn.jx = r.left + lx; touchIn.jy = r.top + ly;
      mJBase.style.left = `${lx - 59}px`; mJBase.style.top = `${ly - 59}px`; mJBase.style.bottom = 'auto';
    }, { passive: false });
    mJoy.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier !== touchIn.joyId) continue;
        let dx = t.clientX - touchIn.jx, dy = t.clientY - touchIn.jy;
        const d = Math.hypot(dx, dy); if (d > 50) { dx = dx / d * 50; dy = dy / d * 50; }
        mJThumb.style.transform = `translate(${dx}px,${dy}px)`;
        touchIn.mx = dx / 50; touchIn.my = -dy / 50;
      }
    }, { passive: false });
    const ej = (e) => { for (const t of e.changedTouches) if (t.identifier === touchIn.joyId) { touchIn.joyId = null; touchIn.mx = touchIn.my = 0; mJThumb.style.transform = ''; } };
    mJoy.addEventListener('touchend', ej); mJoy.addEventListener('touchcancel', ej);
  }
  if (mLook) {
    mLook.addEventListener('touchstart', (e) => { e.preventDefault(); sfx.init(); if (touchIn.lookId !== null) return; const t = e.changedTouches[0]; touchIn.lookId = t.identifier; touchIn.lx = t.clientX; touchIn.ly = t.clientY; }, { passive: false });
    mLook.addEventListener('touchmove', (e) => { e.preventDefault(); for (const t of e.changedTouches) { if (t.identifier !== touchIn.lookId) continue; state.yaw -= (t.clientX - touchIn.lx) * 0.005; state.pitch = Math.max(-1.42, Math.min(1.42, state.pitch - (t.clientY - touchIn.ly) * 0.0045)); touchIn.lx = t.clientX; touchIn.ly = t.clientY; } }, { passive: false });
    const el = (e) => { for (const t of e.changedTouches) if (t.identifier === touchIn.lookId) touchIn.lookId = null; };
    mLook.addEventListener('touchend', el); mLook.addEventListener('touchcancel', el);
  }
  if (mbFire) {
    mbFire.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); sfx.init(); const t = e.changedTouches[0]; touchIn.fireId = t.identifier; touchIn.fx = t.clientX; touchIn.fy = t.clientY; touchIn.firing = true; performPrimaryAction(); }, { passive: false });
    mbFire.addEventListener('touchmove', (e) => { e.preventDefault(); e.stopPropagation(); for (const t of e.changedTouches) { if (t.identifier !== touchIn.fireId) continue; state.yaw -= (t.clientX - touchIn.fx) * 0.0045; state.pitch = Math.max(-1.42, Math.min(1.42, state.pitch - (t.clientY - touchIn.fy) * 0.004)); touchIn.fx = t.clientX; touchIn.fy = t.clientY; } }, { passive: false });
    const ef = (e) => { for (const t of e.changedTouches) if (t.identifier === touchIn.fireId) { touchIn.fireId = null; touchIn.firing = false; } };
    mbFire.addEventListener('touchend', ef); mbFire.addEventListener('touchcancel', ef);
  }
  document.getElementById('mb-use').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); interactNearest(); });
  document.getElementById('mb-jump').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (state.onGround) { state.vel.y = 6.6; state.onGround = false; } });
  document.getElementById('mb-alt').addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    const it = getCurItem();
    if (it && it.id === 'hammer') {
      const tgt = getAimedPiece(5.8);
      if (tgt && STRUCTURAL_KINDS.has(tgt.kind)) openRadialWheel(tgt, 2);
      else addToast('Наведите киянку на стену для колеса улучшений!', '', 'hammer');
    } else if (it && it.id === 'plan') state.buildIdx = (state.buildIdx + 1) % BUILD_PIECES.length;
    else state.aiming = !state.aiming;
  });
  document.getElementById('mb-reload').addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    const it = getCurItem();
    if (it && it.mag && it.id !== 'bow') startReload();
    else state.buildRot = (state.buildRot + 1) % 4;
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    if (composer) composer.setSize(window.innerWidth, window.innerHeight);
  });

  // ==================== VISIBLE C-130 CARGO PLANE & PARACHUTE AIRDROP EVENT SYSTEM ====================
  const cargoPlaneMesh = createCargoPlaneMesh();
  cargoPlaneMesh.visible = false;
  airdropGroup.add(cargoPlaneMesh);

  const airdropPlane = {
    active: false, x: 0, y: 148, z: 0,
    startX: 0, startZ: 0, endX: 0, endZ: 0,
    dropX: 0, dropZ: 0, t: 0, duration: 38, dropped: false
  };
  const airdropCrates = [];
  let nextAirdropCountdown = 480; // Rarer Airdrop: first arrives after 8 min, then every 18 min!

  function pickAirdropLandingPoint(preferX = null, preferZ = null) {
    if (preferX !== null && preferZ !== null) {
      const h = getTerrainHeight(preferX, preferZ);
      if (h > 1.8) return { x: preferX, z: preferZ };
    }
    for (let tries = 0; tries < 40; tries++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 350 + Math.random() * 2650;
      const x = Math.cos(ang) * dist, z = Math.sin(ang) * dist;
      const h = getTerrainHeight(x, z);
      const nearOutpost = Math.hypot(x - OUTPOST_ZONE.x, z - OUTPOST_ZONE.z) < OUTPOST_ZONE.r + 45;
      if (h > 2.2 && !nearOutpost) return { x, z };
    }
    return { x: 620, z: 480 };
  }

  function spawnAirdropEvent(preferX = null, preferZ = null) {
    const pt = pickAirdropLandingPoint(preferX, preferZ);
    const flyAng = Math.random() * Math.PI * 2;
    const span = 4400;
    airdropPlane.active = true;
    airdropPlane.dropX = pt.x; airdropPlane.dropZ = pt.z;
    airdropPlane.startX = pt.x - Math.cos(flyAng) * span;
    airdropPlane.startZ = pt.z - Math.sin(flyAng) * span;
    airdropPlane.endX   = pt.x + Math.cos(flyAng) * span;
    airdropPlane.endZ   = pt.z + Math.sin(flyAng) * span;
    airdropPlane.x = airdropPlane.startX;
    airdropPlane.z = airdropPlane.startZ;
    airdropPlane.y = 148;
    airdropPlane.t = 0;
    airdropPlane.duration = 36;
    airdropPlane.dropped = false;
    cargoPlaneMesh.visible = true;
    cargoPlaneMesh.position.set(airdropPlane.x, airdropPlane.y, airdropPlane.z);
    cargoPlaneMesh.lookAt(airdropPlane.endX, airdropPlane.y, airdropPlane.endZ);
    cargoPlaneMesh.rotateY(Math.PI); // Plane nose points -Z in local mesh
    sfx.research();
    addToast('✈️ ТРАНСПОРТНЫЙ САМОЛЁТ ЛЕТИТ НАД ОСТРОВОМ! Сброс Аирдропа — смотрите небо и карту [M]!', 'green', 'kevlar_vest');
    pushChat('АИРДРОП', '✈️ Самолёт C-130 заходит на сброс Аирдропа (Военная броня и оружие)! Смотрите карту [M]!', false);
  }

  function updateAirdrops(dt, now) {
    if (state.phase === 'playing') {
      nextAirdropCountdown -= dt;
      if (nextAirdropCountdown <= 0 && !airdropPlane.active) {
        nextAirdropCountdown = 1080; // Next airdrop every 18 minutes (rarer!)
        spawnAirdropEvent();
      }
    }
    if (airdropPlane.active) {
      airdropPlane.t += dt;
      const frac = Math.min(1, airdropPlane.t / airdropPlane.duration);
      airdropPlane.x = airdropPlane.startX + (airdropPlane.endX - airdropPlane.startX) * frac;
      airdropPlane.z = airdropPlane.startZ + (airdropPlane.endZ - airdropPlane.startZ) * frac;
      cargoPlaneMesh.position.set(airdropPlane.x, airdropPlane.y, airdropPlane.z);
      (cargoPlaneMesh.userData.props || []).forEach((pr) => { pr.rotation.z += dt * 28; });
      if (cargoPlaneMesh.userData.strobe) cargoPlaneMesh.userData.strobe.visible = Math.floor(now / 350) % 2 === 0;
      // Drop supply crate right at midpoint over target drop zone!
      if (!airdropPlane.dropped && frac >= 0.5) {
        airdropPlane.dropped = true;
        // Keep max 3 active airdrop crates on island at once
        while (airdropCrates.length >= 3) {
          const old = airdropCrates.shift();
          if (old.mesh) airdropGroup.remove(old.mesh);
        }
        const m = createAirdropSupplyMesh(texLib);
        m.position.set(airdropPlane.dropX, airdropPlane.y - 4, airdropPlane.dropZ);
        airdropGroup.add(m);
        airdropCrates.push({
          id: 'ad_' + Date.now().toString(36),
          x: airdropPlane.dropX, y: airdropPlane.y - 4, z: airdropPlane.dropZ,
          groundY: Math.max(WATER_Y + 0.2, getTerrainHeight(airdropPlane.dropX, airdropPlane.dropZ)),
          landed: false, alive: true, mesh: m, slots: rollAirdropLoot()
        });
        addToast('🪂 АИРДРОП СБРОШЕН НА ПАРАШЮТЕ! Отмечен на карте [M]!', 'green', 'kevlar_helmet');
      }
      if (frac >= 1) {
        airdropPlane.active = false;
        cargoPlaneMesh.visible = false;
      }
    }
    airdropCrates.forEach((ad) => {
      if (!ad.alive) return;
      if (!ad.landed) {
        ad.y -= dt * 6.8;
        if (ad.y <= ad.groundY) {
          ad.y = ad.groundY;
          ad.landed = true;
          if (ad.mesh.userData.chute) ad.mesh.userData.chute.visible = false;
          if (ad.mesh.userData.smoke) ad.mesh.userData.smoke.visible = true;
          ad.mesh.rotation.set(0, 0, 0);
          addToast('🪂 АИРДРОП ПРИЗЕМЛИЛСЯ! Ищите красный сигнальный дым и метку на карте [M]!', 'green', 'kevlar_vest');
        } else {
          ad.mesh.rotation.z = Math.sin(now * 0.0022) * 0.14;
          ad.mesh.rotation.x = Math.cos(now * 0.0018) * 0.09;
        }
        ad.mesh.position.set(ad.x, ad.y, ad.z);
      } else {
        // Animate red signal smoke drift & flashing orange beacon!
        if (ad.mesh.userData.smoke) {
          ad.mesh.userData.smoke.rotation.y += dt * 0.45;
          ad.mesh.userData.smoke.position.y = Math.sin(now * 0.003) * 0.35;
        }
        if (ad.mesh.userData.beaconMat) {
          ad.mesh.userData.beaconMat.color.setHex(Math.floor(now / 320) % 2 === 0 ? 0xf97316 : 0x7c2d12);
        }
      }
    });
  }

  // ==================== PATROL HELICOPTER WORLD EVENT (3D GUNSHIP + ROTOR WEAKSPOTS + CRASH + 4 BURNING ELITE CRATES!) ====================
  const heliMesh = createPatrolHeliMesh();
  heliMesh.visible = false;
  airdropGroup.add(heliMesh);
  const heliCrates = [];
  let heliWreckMesh = null;
  let heliWreck = null;
  let nextHeliCountdown = 660; // Rarer Patrol Helicopter: first after 11 min, then every 22 min!
  const patrolHeli = {
    active: false,
    state: 'idle',
    x: 0, y: 68, z: 0, yaw: 0,
    hp: 7500, maxHp: 7500,
    wpIdx: 0, patrolTimer: 0,
    aggroT: 0, burstCd: 1.5, rocketCd: 9.0,
    rotorAcc: 0, smokeAcc: 0, crashVy: 0,
    announcedAggro: false
  };

  function isPlayerHostileToHeli() {
    // Hostile EVERYWHERE on the island (including Oil Rig, beaches, monuments), peaceful ONLY inside Outpost (Мирный город)!
    return state.phase === 'playing' && !state.dead && !isInSafeZone(state.pos.x, state.pos.z);
  }

  function spawnPatrolHelicopter(nearX = null, nearZ = null) {
    if (heliWreckMesh) { airdropGroup.remove(heliWreckMesh); heliWreckMesh = null; }
    heliWreck = null;
    while (heliCrates.length) {
      const old = heliCrates.pop();
      if (old.mesh) airdropGroup.remove(old.mesh);
    }
    const sx = nearX !== null ? nearX : -4100;
    const sz = nearZ !== null ? nearZ : (Math.random() - 0.5) * 2400;
    patrolHeli.active = true;
    patrolHeli.state = 'patrol';
    patrolHeli.x = sx; patrolHeli.z = sz;
    patrolHeli.y = Math.max(getTerrainHeight(sx, sz) + 46, 62);
    patrolHeli.hp = patrolHeli.maxHp;
    patrolHeli.wpIdx = Math.floor(Math.random() * MONUMENTS.length);
    patrolHeli.patrolTimer = 300;
    patrolHeli.aggroT = 0;
    patrolHeli.burstCd = 2.0;
    patrolHeli.rocketCd = 8.5;
    patrolHeli.announcedAggro = false;
    heliMesh.position.set(patrolHeli.x, patrolHeli.y, patrolHeli.z);
    heliMesh.rotation.set(0, 0, 0);
    heliMesh.visible = true;
    sfx.heliAlarm();
    addToast('🚁 ПАТРУЛЬНЫЙ ВЕРТОЛЁТ ПРИБЫЛ! Враждебен ко всем игрокам — в укрытие или сбейте ради 4 ящиков!', 'red', 'm249');
    pushChat('ВЕРТОЛЁТ', '🚁 Патрульный вертолёт враждебен ко всем игрокам вне Мирного города! Прячьтесь или сбейте его (винты = ×2 крит)!', false);
  }

  function damagePatrolHeli(dmg, isCrit = false) {
    if (!patrolHeli.active || patrolHeli.state !== 'patrol') return;
    patrolHeli.hp = Math.max(0, patrolHeli.hp - dmg);
    patrolHeli.aggroT = 26;
    sfx.play(isCrit ? 'headshot' : 'hit', 0.9);
    showHitmarker(isCrit);
    if (isCrit) addToast(`🎯 КРИТ ПО ВИНТУ ВЕРТОЛЁТА! -${dmg} HP (${patrolHeli.hp}/${patrolHeli.maxHp})`, 'green');
    if (patrolHeli.hp <= 0) {
      patrolHeli.state = 'crashing';
      patrolHeli.crashVy = -5.5;
      sfx.play('explode', 0.95);
      sfx.heliAlarm();
      addToast('🔥🚁 ПАТРУЛЬНЫЙ ВЕРТОЛЁТ ПОДБИТ! Он горит и падает — бегите к месту крушения!', 'green', 'c4raid');
      pushChat('ВЕРТОЛЁТ', '🔥🚁 Патрульный вертолёт сбит и падает! Смотрите на карте [M] место крушения!', false);
    }
  }

  function crashPatrolHeli() {
    const cx = Math.max(-3500, Math.min(3500, patrolHeli.x));
    const cz = Math.max(-3500, Math.min(3500, patrolHeli.z));
    const cy = Math.max(1.2, getTerrainHeight(cx, cz));
    patrolHeli.active = false;
    patrolHeli.state = 'idle';
    heliMesh.visible = false;
    nextHeliCountdown = 1320; // Next Patrol Helicopter every 22 minutes (rarer!)

    detonateExplosion(cx, cy + 1.0, cz, 0, 10.5, true, 'Крушение вертолёта');

    if (heliWreckMesh) { airdropGroup.remove(heliWreckMesh); heliWreckMesh = null; }
    const wreck = createDetailedHeliWreckMesh(texLib);
    wreck.position.set(cx, cy, cz);
    wreck.rotation.y = Math.random() * Math.PI * 2;
    airdropGroup.add(wreck);
    heliWreckMesh = wreck;
    heliWreck = { x: cx, y: cy, z: cz, hp: 1000, maxHp: 1000, alive: true, mesh: wreck };

    const offsets = [[5.6, 3.2], [-5.8, 3.4], [4.8, -5.2], [-4.9, -4.8]];
    offsets.forEach(([ox, oz], idx) => {
      const kx = cx + ox, kz = cz + oz;
      const ky = getTerrainHeight(kx, kz);
      const cm = createHeliCrashCrateMesh(texLib);
      cm.position.set(kx, ky, kz);
      cm.rotation.y = Math.random() * Math.PI * 2;
      airdropGroup.add(cm);
      heliCrates.push({
        id: 'hcr_' + Date.now().toString(36) + '_' + idx,
        x: kx, y: ky, z: kz,
        alive: true,
        burningT: 35,
        slots: rollHeliCrateLoot(),
        mesh: cm
      });
    });

    const gx = Math.max(0, Math.min(11, Math.floor((cx / ISLAND_SIZE + 0.5) * 12)));
    const gz = Math.max(0, Math.min(11, Math.floor((cz / ISLAND_SIZE + 0.5) * 12)));
    const gridCell = `${'ABCDEFGHIJKL'[gx]}${gz + 1}`;
    addToast(`💥🚁 ВЕРТОЛЁТ РУХНУЛ В КВАДРАТЕ ${gridCell}! 4 элитных ящика + бейте обломки Буром ради МВК!`, 'green', 'hqm');
    pushChat('ВЕРТОЛЁТ', `🔥🚁 Вертолёт рухнул в квадрате ${gridCell}! 4 ящика остынут через 35с, а обломки можно разобрать Буром на МВК!`, false);
  }

  function updatePatrolHeli(dt, now) {
    if (state.phase === 'playing' && !patrolHeli.active) {
      nextHeliCountdown -= dt;
      if (nextHeliCountdown <= 0) spawnPatrolHelicopter();
    }

    if (heliWreck && heliWreck.alive && heliWreck.mesh) {
      const ud = heliWreck.mesh.userData;
      if (ud.fireGrp) ud.fireGrp.scale.set(1, 0.82 + Math.sin(now * 0.018) * 0.24, 1);
      if (ud.smoke) ud.smoke.rotation.y += dt * 0.35;
      if (ud.crashLight) ud.crashLight.intensity = 2.2 + Math.sin(now * 0.025) * 0.85;
    }

    for (let i = 0; i < heliCrates.length; i++) {
      const hc = heliCrates[i];
      if (!hc.alive) continue;
      if (hc.burningT > 0) {
        hc.burningT = Math.max(0, hc.burningT - dt);
        if (hc.mesh?.userData?.fireGrp) {
          const s = 0.78 + Math.sin(now * 0.02 + i) * 0.22;
          hc.mesh.userData.fireGrp.scale.set(1, s, 1);
          hc.mesh.userData.fireGrp.visible = hc.burningT > 0;
        }
      } else if (hc.mesh?.userData?.fireGrp) {
        hc.mesh.userData.fireGrp.visible = false;
      }
      if (hc.mesh?.userData?.smoke) hc.mesh.userData.smoke.rotation.y += dt * 0.4;
    }

    if (!patrolHeli.active) return;

    if (heliMesh.userData.mainRotor) heliMesh.userData.mainRotor.rotation.y += dt * 22;
    if (heliMesh.userData.tailRotor) heliMesh.userData.tailRotor.rotation.x += dt * 34;
    if (heliMesh.userData.strobeMat) heliMesh.userData.strobeMat.color.setHex(Math.floor(now / 260) % 2 === 0 ? 0xef4444 : 0x450a0a);

    const distP = Math.hypot(patrolHeli.x - state.pos.x, patrolHeli.z - state.pos.z);
    patrolHeli.rotorAcc += dt;
    if (distP < 230 && patrolHeli.rotorAcc >= 0.14) {
      patrolHeli.rotorAcc = 0;
      sfx.heliRotor(Math.max(0.05, (1 - distP / 230) * 0.42));
    }

    if (patrolHeli.hp < patrolHeli.maxHp * 0.55 || patrolHeli.state === 'crashing') {
      patrolHeli.smokeAcc += dt;
      if (patrolHeli.smokeAcc > (patrolHeli.state === 'crashing' ? 0.04 : 0.12)) {
        patrolHeli.smokeAcc = 0;
        spawnHitSpark(patrolHeli.x, patrolHeli.y + 0.5, patrolHeli.z, patrolHeli.state === 'crashing' ? 0xf97316 : 0x334155, patrolHeli.state === 'crashing' ? 1.4 : 0.9);
      }
    }

    if (patrolHeli.state === 'crashing') {
      patrolHeli.crashVy -= 9.5 * dt;
      patrolHeli.y += patrolHeli.crashVy * dt;
      patrolHeli.x += Math.sin(patrolHeli.yaw) * 18 * dt;
      patrolHeli.z += Math.cos(patrolHeli.yaw) * 18 * dt;
      patrolHeli.yaw += dt * 5.6;
      heliMesh.position.set(patrolHeli.x, patrolHeli.y, patrolHeli.z);
      heliMesh.rotation.set(0.45, patrolHeli.yaw, 0.65);
      const groundY = Math.max(0.5, getTerrainHeight(patrolHeli.x, patrolHeli.z));
      if (patrolHeli.y <= groundY + 1.8) crashPatrolHeli();
      return;
    }

    patrolHeli.patrolTimer -= dt;
    if (patrolHeli.aggroT > 0) patrolHeli.aggroT -= dt;
    if (patrolHeli.burstCd > 0) patrolHeli.burstCd -= dt;
    if (patrolHeli.rocketCd > 0) patrolHeli.rocketCd -= dt;

    if (patrolHeli.patrolTimer <= 0) {
      patrolHeli.x += 36 * dt;
      heliMesh.position.set(patrolHeli.x, patrolHeli.y, patrolHeli.z);
      if (Math.abs(patrolHeli.x) > 4900) {
        patrolHeli.active = false; patrolHeli.state = 'idle'; heliMesh.visible = false;
        nextHeliCountdown = 1320;
        pushChat('ВЕРТОЛЁТ', '🚁 Патрульный вертолёт покинул остров.', false);
      }
      return;
    }

    const hostile = isPlayerHostileToHeli();
    let targetX, targetZ, desiredY;
    if (hostile) {
      if (!patrolHeli.announcedAggro && distP < 260) {
        patrolHeli.announcedAggro = true;
        sfx.heliAlarm();
        addToast('⚠️ ПАТРУЛЬНЫЙ ВЕРТОЛЁТ ОБНАРУЖИЛ ВАС И ОТКРЫЛ ОГОНЬ! Бегите в Мирный город или сбейте его!', 'red');
      }
      if (distP > 85) {
        // Actively fly straight toward player anywhere outside Outpost!
        targetX = state.pos.x;
        targetZ = state.pos.z;
      } else {
        const orbitAng = now * 0.00062;
        targetX = state.pos.x + Math.cos(orbitAng) * 54;
        targetZ = state.pos.z + Math.sin(orbitAng) * 54;
      }
      desiredY = Math.max(getTerrainHeight(patrolHeli.x, patrolHeli.z) + 36, 46);
    } else {
      if (patrolHeli.announcedAggro && isInSafeZone(state.pos.x, state.pos.z)) {
        addToast('🛡️ Вы в Мирном городе — Патрульный вертолёт прекратил атаку!', 'green');
      }
      patrolHeli.announcedAggro = false;
      const wp = MONUMENTS[patrolHeli.wpIdx % MONUMENTS.length] || { x: 0, z: 0 };
      targetX = wp.x; targetZ = wp.z;
      desiredY = Math.max(getTerrainHeight(patrolHeli.x, patrolHeli.z) + 46, 60);
      if (Math.hypot(targetX - patrolHeli.x, targetZ - patrolHeli.z) < 48) {
        patrolHeli.wpIdx = (patrolHeli.wpIdx + 1) % MONUMENTS.length;
      }
    }

    const dx = targetX - patrolHeli.x, dz = targetZ - patrolHeli.z;
    const dl = Math.hypot(dx, dz) || 1;
    const spd = hostile ? (distP > 140 ? 42 : 29) : 32;
    patrolHeli.x += (dx / dl) * spd * dt;
    patrolHeli.z += (dz / dl) * spd * dt;
    patrolHeli.y += (desiredY - patrolHeli.y) * Math.min(1, dt * 1.6);
    const lookDx = hostile ? (state.pos.x - patrolHeli.x) : dx;
    const lookDz = hostile ? (state.pos.z - patrolHeli.z) : dz;
    const wantYaw = Math.atan2(lookDx, lookDz);
    let diff = Math.atan2(Math.sin(wantYaw - patrolHeli.yaw), Math.cos(wantYaw - patrolHeli.yaw));
    patrolHeli.yaw += diff * Math.min(1, dt * 2.8);
    heliMesh.position.set(patrolHeli.x, patrolHeli.y, patrolHeli.z);
    heliMesh.rotation.set(0.14, patrolHeli.yaw, -Math.max(-0.35, Math.min(0.35, diff * 0.6)));

    if (hostile && distP < 220) {
      const heliSeesMe = hasLineOfSight(patrolHeli.x, patrolHeli.y - 1.2, patrolHeli.z, state.pos.x, state.pos.y + 1.35, state.pos.z);
      if (heliSeesMe && patrolHeli.burstCd <= 0) {
        patrolHeli.burstCd = 1.7 + Math.random() * 0.9;
        sfx.heliMinigun();
        const tx = state.pos.x + (Math.random() - 0.5) * 3.8;
        const ty = state.pos.y + 1.0 + (Math.random() - 0.5) * 1.4;
        const tz = state.pos.z + (Math.random() - 0.5) * 3.8;
        spawnTracer(patrolHeli.x - 1.6, patrolHeli.y - 1.0, patrolHeli.z, tx, ty, tz, 0xf97316);
        spawnTracer(patrolHeli.x + 1.6, patrolHeli.y - 1.0, patrolHeli.z, tx + 0.6, ty, tz - 0.5, 0xfef08a);
        spawnTracer(patrolHeli.x, patrolHeli.y - 1.1, patrolHeli.z, tx - 0.4, ty + 0.2, tz + 0.4, 0xf97316);
        if (Math.hypot(tx - state.pos.x, tz - state.pos.z) < 2.5) {
          takeLocalDamage(14, 'Пулемёт вертолёта', 'bullet');
        }
      }
      if (heliSeesMe && patrolHeli.rocketCd <= 0 && distP < 185) {
        patrolHeli.rocketCd = 8.0 + Math.random() * 3.5;
        sfx.play('explode', 0.55);
        for (let rk = 0; rk < 2; rk++) {
          const rm = createFlyingRocketMesh('inc');
          const ox = patrolHeli.x + (rk === 0 ? -2.8 : 2.8), oy = patrolHeli.y - 1.2, oz = patrolHeli.z;
          const rdx = (state.pos.x + (Math.random() - 0.5) * 10) - ox;
          const rdy = (state.pos.y + 0.5) - oy;
          const rdz = (state.pos.z + (Math.random() - 0.5) * 10) - oz;
          const rl = Math.hypot(rdx, rdy, rdz) || 1;
          rm.position.set(ox, oy, oz);
          fxGroup.add(rm);
          activeRockets.push({
            mesh: rm, x: ox, y: oy, z: oz,
            vx: (rdx / rl) * 58, vy: (rdy / rl) * 58, vz: (rdz / rl) * 58,
            raidDmg: 140, splashR: 4.8, isBurn: true, mod: 'inc',
            name: 'Ракета вертолёта', t: 0
          });
        }
      }
    }
  }

  // ==================== CARGO SHIP WORLD EVENT (78m FREIGHTER + HARBOR DOCKING CYCLE + 4 HACKABLE 3:00 CRATES!) ====================
  const cargoShipMesh = createCargoShipMesh(texLib);
  cargoShipMesh.visible = false;
  airdropGroup.add(cargoShipMesh);
  let nextCargoCountdown = 540; // First Cargo Ship arrives after 9 min, then every 20 min!
  const cargoShip = {
    active: false,
    state: 'orbit', // 'orbit' | 'approaching' | 'docked' | 'departing'
    x: 4550, z: 0, yaw: 0,
    prevX: 4550, prevZ: 0,
    orbitR: 4550, angle: -0.35,
    timer: 0,
    dockDelay: 75,
    dockTimer: 0,
    crates: [],
    scientists: []
  };

  function worldToCargoLocal(wx, wz) {
    const dx = wx - cargoShip.x, dz = wz - cargoShip.z;
    const c = Math.cos(-cargoShip.yaw), s = Math.sin(-cargoShip.yaw);
    return { lx: dx * c + dz * s, lz: -dx * s + dz * c };
  }
  function cargoLocalToWorld(lx, ly, lz) {
    const c = Math.cos(cargoShip.yaw), s = Math.sin(cargoShip.yaw);
    return { x: cargoShip.x + lx * c + lz * s, y: ly, z: cargoShip.z - lx * s + lz * c };
  }

  function despawnCargoShip() {
    cargoShip.active = false;
    cargoShip.state = 'orbit';
    cargoShipMesh.visible = false;
    if (cargoShipMesh.userData.gangways) cargoShipMesh.userData.gangways.visible = false;
    nextCargoCountdown = 1200; // Next Cargo Ship in 20 minutes!
    for (let i = scientists.length - 1; i >= 0; i--) {
      if (scientists[i].onCargo) {
        if (scientists[i].mesh) sciGroup.remove(scientists[i].mesh);
        scientists.splice(i, 1);
      }
    }
    cargoShip.scientists = [];
    pushChat('КАРГО', '🚢 Корабль КАРГО покинул акваторию острова.', false);
  }

  function spawnCargoShip(dockImmediately = false) {
    if (cargoShip.active) despawnCargoShip();
    cargoShip.active = true;
    cargoShip.timer = 1080; // Sails & docks for 18 minutes total!
    if (dockImmediately) {
      cargoShip.state = 'docked';
      cargoShip.x = HARBOR_DOCK.x;
      cargoShip.z = HARBOR_DOCK.z;
      cargoShip.yaw = HARBOR_DOCK.yaw;
      cargoShip.dockTimer = 180; // Moored at Harbor Pier for 3:00!
      cargoShip.dockDelay = 240;
      if (cargoShipMesh.userData.gangways) cargoShipMesh.userData.gangways.visible = true;
    } else {
      cargoShip.state = 'orbit';
      cargoShip.angle = -0.32;
      cargoShip.x = Math.cos(cargoShip.angle) * cargoShip.orbitR;
      cargoShip.z = Math.sin(cargoShip.angle) * cargoShip.orbitR;
      cargoShip.yaw = Math.atan2(-Math.sin(cargoShip.angle), Math.cos(cargoShip.angle));
      cargoShip.dockDelay = 55; // Approaches Harbor Pier ~55s after entering sea!
      cargoShip.dockTimer = 0;
      if (cargoShipMesh.userData.gangways) cargoShipMesh.userData.gangways.visible = false;
    }
    cargoShip.prevX = cargoShip.x; cargoShip.prevZ = cargoShip.z;
    cargoShipMesh.visible = true;
    cargoShipMesh.position.set(cargoShip.x, WATER_Y, cargoShip.z);
    cargoShipMesh.rotation.y = cargoShip.yaw;

    // Reset all 4 Deck Locked Crates (3:00 = 180s hack each!)
    cargoShip.crates = (cargoShipMesh.userData.crateVisuals || []).map((cv) => {
      if (cv.screenMat) cv.screenMat.color.setHex(0xef4444);
      if (cv.topLedMat) cv.topLedMat.color.setHex(0xef4444);
      return { ...cv, state: 'locked', timer: 180, slots: null };
    });

    // Spawn 6 Elite Heavy Armored Scientists Guarding the Cargo Ship Deck (330 HP, M249 LMG, 20-min respawn)!
    const sciOffsets = [
      [-1.8, 22], [2.2, 16], [-1.5, 4], [1.8, -10], [-2.5, -15], [3.5, -16]
    ];
    cargoShip.scientists = [];
    sciOffsets.forEach(([lx, lz], idx) => {
      const wp = cargoLocalToWorld(lx, 4.75, lz);
      const sc = {
        id: 'cg_sci_' + Date.now().toString(36) + '_' + idx,
        mon: 'Карго', onCargo: true, isHeavy: true,
        cargoLx: lx, cargoLz: lz,
        homeX: wp.x, homeZ: wp.z, deckY: 4.75, patrolR: 4,
        x: wp.x, y: 4.75, z: wp.z, yaw: Math.random() * Math.PI * 2,
        patrolAng: Math.random() * Math.PI * 2,
        hp: 330, maxHp: 330, alive: true, respawnT: 1200,
        shootCd: 1.0 + Math.random(), burstLeft: 0,
        mesh: null, mixer: null, actions: null, curAnim: 'idle'
      };
      scientists.push(sc);
      cargoShip.scientists.push(sc);
      buildScientistMesh(sc);
    });

    sfx.shipHorn();
    if (dockImmediately) {
      addToast('⚓ КАРГО ПРИЧАЛИЛ В ПОРТУ на 3:00! Трапы опущены — забегайте на палубу с пирса (4 крейта по 3:00)!', 'green', 'mil_rifle_kit');
      pushChat('КАРГО', '⚓ Корабль КАРГО пришвартовался в Морском Порту на 3:00! Потом отчалит обратно в море!', false);
    } else {
      addToast('🚢 КОРАБЛЬ КАРГО ВОШЁЛ В МОРЕ! Скоро зайдёт в Морской Порт (4 крейта по 3:00) — смотрите карту [M]!', 'green', 'mil_rifle_kit');
      pushChat('КАРГО', '🚢 Огромный корабль КАРГО вошёл в море и скоро причалит в Морском Порту! Смотрите карту [M]!', false);
    }
  }

  function updateCargoShip(dt, now) {
    if (state.phase === 'playing' && !cargoShip.active) {
      nextCargoCountdown -= dt;
      if (nextCargoCountdown <= 0) spawnCargoShip(false);
    }
    if (!cargoShip.active) return;

    cargoShip.timer -= dt;
    if (cargoShip.timer <= 0 && cargoShip.state === 'orbit') { despawnCargoShip(); return; }

    cargoShip.prevX = cargoShip.x;
    cargoShip.prevZ = cargoShip.z;

    if (cargoShip.state === 'orbit') {
      const angSpd = 11.5 / cargoShip.orbitR;
      cargoShip.angle += angSpd * dt;
      cargoShip.x = Math.cos(cargoShip.angle) * cargoShip.orbitR;
      cargoShip.z = Math.sin(cargoShip.angle) * cargoShip.orbitR;
      cargoShip.yaw = Math.atan2(-Math.sin(cargoShip.angle), Math.cos(cargoShip.angle));
      cargoShip.dockDelay -= dt;
      const dHarbor = Math.hypot(cargoShip.x - HARBOR_DOCK.x, cargoShip.z - HARBOR_DOCK.z);
      if (cargoShip.dockDelay <= 0 && dHarbor < 1350 && cargoShip.timer > 240) {
        cargoShip.state = 'approaching';
        sfx.shipHorn();
        addToast('🚢 КАРГО ЗАХОДИТ В МОРСКОЙ ПОРТ! Готовьтесь к абордажу прямо с пирса!', 'green', 'mil_rifle_kit');
        pushChat('КАРГО', '⚓ Корабль КАРГО снижает ход и заходит на причал в Морской Порт (восток острова)!', false);
      }
    } else if (cargoShip.state === 'approaching') {
      const tx = HARBOR_DOCK.x, tz = HARBOR_DOCK.z;
      const ddx = tx - cargoShip.x, ddz = tz - cargoShip.z;
      const dist = Math.hypot(ddx, ddz);
      if (dist < 2.2) {
        cargoShip.x = tx; cargoShip.z = tz; cargoShip.yaw = HARBOR_DOCK.yaw;
        cargoShip.state = 'docked';
        cargoShip.dockTimer = 180; // Docked at Harbor Pier for 3 minutes!
        if (cargoShipMesh.userData.gangways) cargoShipMesh.userData.gangways.visible = true;
        sfx.shipHorn();
        addToast('⚓ КАРГО ПРИШВАРТОВАН В ПОРТУ (3:00)! Трапы опущены — забегайте прямо с пирса!', 'green', 'mil_rifle_kit');
        pushChat('КАРГО', '⚓ КАРГО причалил в Порту на 3 минуты! Заходите по трапам на палубу!', false);
      } else {
        const spd = Math.max(4.5, Math.min(13.5, dist * 0.25));
        cargoShip.x += (ddx / dist) * spd * dt;
        cargoShip.z += (ddz / dist) * spd * dt;
        const wantYaw = dist < 35 ? HARBOR_DOCK.yaw : Math.atan2(ddx, ddz);
        const diff = Math.atan2(Math.sin(wantYaw - cargoShip.yaw), Math.cos(wantYaw - cargoShip.yaw));
        cargoShip.yaw += diff * Math.min(1, dt * 1.4);
      }
    } else if (cargoShip.state === 'docked') {
      cargoShip.x = HARBOR_DOCK.x;
      cargoShip.z = HARBOR_DOCK.z;
      cargoShip.yaw = HARBOR_DOCK.yaw;
      cargoShip.dockTimer -= dt;
      if (cargoShip.dockTimer <= 0) {
        cargoShip.state = 'departing';
        if (cargoShipMesh.userData.gangways) cargoShipMesh.userData.gangways.visible = false;
        sfx.shipHorn();
        addToast('🚢 КАРГО ОТЧАЛИВАЕТ ОТ ПОРТА И УХОДИТ В МОРЕ!', '', 'mil_rifle_kit');
        pushChat('КАРГО', '🚢 КАРГО поднял трапы, отчаливает от Морского Порта и возвращается на морской маршрут!', false);
      }
    } else if (cargoShip.state === 'departing') {
      const tx = 4550, tz = 380;
      const ddx = tx - cargoShip.x, ddz = tz - cargoShip.z;
      const dist = Math.hypot(ddx, ddz);
      if (dist < 28) {
        cargoShip.angle = Math.atan2(cargoShip.z, cargoShip.x);
        cargoShip.state = 'orbit';
        cargoShip.dockDelay = 260; // Will return to dock at Harbor again on its next lap!
      } else {
        const spd = 12.0;
        cargoShip.x += (ddx / dist) * spd * dt;
        cargoShip.z += (ddz / dist) * spd * dt;
        const wantYaw = Math.atan2(ddx, ddz);
        const diff = Math.atan2(Math.sin(wantYaw - cargoShip.yaw), Math.cos(wantYaw - cargoShip.yaw));
        cargoShip.yaw += diff * Math.min(1, dt * 1.2);
      }
    }

    const dx = cargoShip.x - cargoShip.prevX, dz = cargoShip.z - cargoShip.prevZ;

    cargoShipMesh.position.set(cargoShip.x, WATER_Y + Math.sin(now * 0.0016) * (cargoShip.state === 'docked' ? 0.07 : 0.16), cargoShip.z);
    cargoShipMesh.rotation.set(Math.sin(now * 0.0012) * 0.010, cargoShip.yaw, Math.cos(now * 0.0014) * 0.012);
    const ud = cargoShipMesh.userData;
    if (ud.radarBar) ud.radarBar.rotation.y += dt * 3.8;
    if (ud.beaconMat) ud.beaconMat.color.setHex(Math.floor(now / 420) % 2 === 0 ? 0xef4444 : 0x450a0a);
    if (ud.shipSmoke) ud.shipSmoke.rotation.y += dt * 0.3;

    // Smoothly carry player along with the Cargo Ship while standing on its moving deck!
    if (state.phase === 'playing' && !state.activeBoat && !state.activeCar && state.pos.y >= 3.2) {
      const loc = worldToCargoLocal(state.pos.x, state.pos.z);
      if (Math.abs(loc.lx) <= 9.2 && loc.lz >= -33.5 && loc.lz <= 37.5) {
        state.pos.x += dx; state.pos.z += dz;
      }
    }

    // Keep Cargo Scientists moving smoothly with the ship deck!
    for (const sc of cargoShip.scientists) {
      if (!sc.alive) continue;
      const wp = cargoLocalToWorld(sc.cargoLx, 4.75, sc.cargoLz);
      sc.homeX = wp.x; sc.homeZ = wp.z;
      sc.x += dx; sc.z += dz;
      sc.y = 4.75;
    }

    // Tick all 4 Cargo Locked Crates (3:00 = 180s each!)
    for (const cr of cargoShip.crates) {
      if (cr.state !== 'hacking') continue;
      cr.timer -= dt;
      if (cr.topLedMat) cr.topLedMat.color.setHex(Math.floor(now / 320) % 2 === 0 ? 0xf59e0b : 0x78350f);
      if (cr.timer <= 0) {
        cr.state = 'unlocked'; cr.timer = 0; cr.slots = rollOilRigCrateLoot();
        if (cr.screenMat) cr.screenMat.color.setHex(0x22c55e);
        if (cr.topLedMat) cr.topLedMat.color.setHex(0x22c55e);
        sfx.buy();
        addToast(`🔓 КРЕЙТ КАРГО (${cr.label}) РАЗБЛОКИРОВАН! Забирайте военный лут!`, 'green', 'mil_rifle_kit');
        pushChat('КАРГО', `🔓 Крейт на КАРГО (${cr.label}) разблокирован!`, false);
      }
    }
  }

  // ==================== MAIN GAME LOOP ====================
  let lastTs = performance.now();
  let hudTickAcc = 0;

  function tick(now) {
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;

    // 1. Synchronized Global Day/Night Cycle + ULTRA-REALISTIC 4K TEXEL-SNAPPED SUN & MOON SHADOWS!
    const dayPhase = ((Date.now() / 1000) % 720) / 720;
    const sunAng = dayPhase * Math.PI * 2;
    const sunEl = Math.sin(sunAng);
    const isNight = sunEl < -0.06;
    const activeAng = isNight ? (sunAng + Math.PI) : sunAng;
    const activeEl = Math.max(0.24, Math.abs(sunEl));
    const sx = Math.cos(activeAng) * 140, sy = Math.max(38, activeEl * 165), sz = 68;
    // Texel-snapped shadow camera target prevents shadow shimmer while walking!
    const snapStep = (shadowSpan * 2) / 512;
    const anchorX = Math.round(state.pos.x / snapStep) * snapStep;
    const anchorY = Math.max(0, Math.round(state.pos.y));
    const anchorZ = Math.round(state.pos.z / snapStep) * snapStep;
    sunLight.target.position.set(anchorX, anchorY, anchorZ);
    sunLight.target.updateMatrixWorld();
    sunLight.position.set(anchorX + sx, anchorY + sy, anchorZ + sz);
    sunDisc.position.set(camera.position.x + Math.cos(sunAng) * 680, Math.max(-60, sunEl * 580), camera.position.z + 280);
    sunDisc.visible = sunEl > -0.15;
    moonDisc.position.set(camera.position.x - Math.cos(sunAng) * 680, Math.max(-60, -sunEl * 580), camera.position.z - 280);
    moonDisc.visible = sunEl < 0.12;
    nightStars.position.set(camera.position.x, 0, camera.position.z);
    nightStars.material.opacity = Math.max(0, Math.min(0.92, (-sunEl - 0.04) * 2.4));
    if (flashTimer > 0) {
      flashTimer = Math.max(0, flashTimer - dt);
      if (flashTimer <= 0) flashLight.intensity = 0;
    }

    const dayFactor = Math.max(0, Math.min(1, (sunEl + 0.14) / 0.46));
    const sunsetFactor = Math.max(0, 1 - Math.abs(sunEl - 0.08) / 0.24);
    if (isNight) {
      // Atmospheric cool silver-blue moonlight casting soft realistic night shadows!
      sunLight.intensity = 0.56;
      sunLight.color.setHex(0x88b4f0);
      hemiLight.intensity = 0.24;
      fillLight.intensity = 0.12;
    } else {
      // Crisp high-contrast warm sunlight + cool blue sky fill -> deep realistic shadows!
      sunLight.intensity = 0.72 + dayFactor * 2.45;
      sunLight.color.setRGB(1.0, 0.74 + dayFactor * 0.22 - sunsetFactor * 0.20, 0.46 + dayFactor * 0.40 - sunsetFactor * 0.30);
      hemiLight.intensity = 0.22 + dayFactor * 0.26;
      fillLight.intensity = 0.16 + dayFactor * 0.18;
    }
    const skyCol = new THREE.Color(0x070e1d).lerp(new THREE.Color(0x5da2e6), dayFactor).lerp(new THREE.Color(0xe67a3e), sunsetFactor * 0.56);
    scene.background.copy(skyCol);
    scene.fog.color.copy(skyCol);
    skyDome.position.set(camera.position.x, 0, camera.position.z);
    skyDome.material.color.setRGB(0.12 + dayFactor * 0.88, 0.14 + dayFactor * 0.86 - sunsetFactor * 0.16, 0.22 + dayFactor * 0.78 - sunsetFactor * 0.28);

    // Soft drifting ambient dust / falling snow particles around player!
    if (ambientParticles) {
      const inSnow = getBiomeAt(state.pos.x, state.pos.z) === 'snow';
      ambientParticles.material.color.setHex(inSnow ? 0xffffff : 0xfff5d6);
      ambientParticles.material.opacity = inSnow ? 0.75 : (0.18 + dayFactor * 0.28);
      ambientParticles.position.set(state.pos.x, state.pos.y, state.pos.z);
      ambientParticles.rotation.y += dt * (inSnow ? 0.12 : 0.04);
      ambientParticles.position.y = state.pos.y - ((now * (inSnow ? 0.0022 : 0.0004)) % 6);
    }

    // Animate ocean wave normals & lighthouse beam
    if (oceanMesh) {
      oceanMesh.position.y = WATER_Y + Math.sin(now * 0.0014) * 0.10;
      if (waterNorm) { waterNorm.offset.x = (now * 0.00004) % 1; waterNorm.offset.y = (now * 0.000028) % 1; }
    }
    if (lighthouseBeam) lighthouseBeam.rotation.y += dt * 0.85;

    // Resource & Loot Crate Respawn timers (refills crate loot when respawning!)
    for (const nd of resourceNodes) {
      if (!nd.alive) {
        nd.respawnT -= dt;
        if (nd.respawnT <= 0) {
          nd.alive = true; nd.hp = nd.maxHp;
          if (nd.kind === 'crate' || nd.kind === 'mil_crate') nd.slots = rollCrateLoot(nd.kind === 'mil_crate', Boolean(nd.elite), nd.zoneType || 'radtown');
          if (nd.mesh) nd.mesh.visible = true;
        }
      }
    }

    // Authentic Rust Furnace & Campfire Smelting Tick (every 2.5s: burns Wood -> produces Charcoal + smelts raw Ores -> Metal / Sulfur / HQM!)
    state.smeltAcc += dt;
    if (state.smeltAcc >= 2.5) {
      state.smeltAcc = 0;
      Object.values(worldPieces).forEach((p) => {
        if ((p.kind !== 'furnace' && p.kind !== 'campfire') || !p.lit || !Array.isArray(p.slots) || p.ownerId !== myId) return;
        const woodCount = countSlotItem(p.slots, 'wood');
        if (woodCount < 10) return;
        consumeSlotItem(p.slots, 'wood', 10);
        addItemToList(p.slots, 'charcoal', 8); // Wood ALWAYS turns into Charcoal for Gunpowder!
        // Both Campfire and Furnace roast Raw Meat -> Cooked Meat!
        const rawM = countSlotItem(p.slots, 'raw_meat');
        if (rawM > 0) { const take = Math.min(2, rawM); consumeSlotItem(p.slots, 'raw_meat', take); addItemToList(p.slots, 'cooked_meat', take); }
        if (p.kind === 'furnace') {
          const mOre = countSlotItem(p.slots, 'metal_ore');
          if (mOre > 0) { const take = Math.min(12, mOre); consumeSlotItem(p.slots, 'metal_ore', take); addItemToList(p.slots, 'metal', take); }
          const sOre = countSlotItem(p.slots, 'sulfur_ore');
          if (sOre > 0) { const take = Math.min(12, sOre); consumeSlotItem(p.slots, 'sulfur_ore', take); addItemToList(p.slots, 'sulfur', take); }
          const hOre = countSlotItem(p.slots, 'hqm_ore');
          if (hOre > 0) { const take = Math.min(4, hOre); consumeSlotItem(p.slots, 'hqm_ore', take); addItemToList(p.slots, 'hqm', take); }
        }
        pub(`build/${p.id}`, cleanPieceForNet(p), true);
        if (state.invOpen && state.activeContainer?.type === 'piece' && state.activeContainer.obj.id === p.id) renderInventoryUI();
      });
    }

    // RUST BASE DECAY & TOOL CUPBOARD (TC) UPKEEP SYSTEM (every 10s!)
    state.decayAcc += dt;
    if (state.decayAcc >= 10.0) {
      state.decayAcc = 0;
      state.decayCycle++;
      // Every 3rd cycle (30s): fueled TCs owned by local player consume upkeep!
      if (state.decayCycle % 3 === 0) {
        Object.values(worldPieces).forEach((tc) => {
          if (tc.kind !== 'tc' || tc.ownerId !== myId || !Array.isArray(tc.slots)) return;
          const rep = getTcUpkeepReport(tc);
          if (rep.pieceCount === 0) return;
          let changed = false;
          for (const [k, v] of Object.entries(rep.need)) {
            if (v > 0 && countSlotItem(tc.slots, k) > 0) {
              consumeSlotItem(tc.slots, k, Math.min(v, countSlotItem(tc.slots, k)));
              changed = true;
            }
          }
          if (changed) {
            pub(`build/${tc.id}`, cleanPieceForNet(tc), true);
            if (state.invOpen && state.activeContainer?.type === 'piece' && state.activeContainer.obj.id === tc.id) renderInventoryUI();
          }
        });
      }
      // Unprotected pieces decay & eventually collapse!
      Object.values(worldPieces).forEach((p) => {
        if (!STRUCTURAL_KINDS.has(p.kind) || p.ownerId !== myId) return;
        if (isPieceProtectedByTc(p)) return;
        const t = BUILD_TIERS[p.tier || 0] || BUILD_TIERS[0];
        p.hp = +(p.hp - t.decayTick).toFixed(1);
        if (p.hp <= 0) {
          removeWorldPiece(p.id);
          pub(`build/${p.id}`, '', true);
          addToast(`🏚️ Постройка (${t.name}) сгнила без Шкафа (TC)!`, 'red');
        } else {
          pub(`build/${p.id}`, cleanPieceForNet(p), true);
        }
      });
    }

    if (state.phase === 'playing') {
      state.fireCd = Math.max(0, state.fireCd - dt);
      const item = getCurItem();
      if ((mouseDown && state.pointerLocked || touchIn.firing) && item && item.auto) performPrimaryAction();

      let fwd = 0, str = 0;
      if (!state.modalOpen && !state.chatOpen) {
        if (keys['KeyW']) fwd += 1; if (keys['KeyS']) fwd -= 1;
        if (keys['KeyD']) str += 1; if (keys['KeyA']) str -= 1;
        if (Math.hypot(touchIn.mx, touchIn.my) > 0.08) { fwd += touchIn.my; str += touchIn.mx; }
      }
      const sprinting = Boolean(keys['ShiftLeft'] && fwd > 0 && state.hunger > 8);
      let vl = 0;
      if (state.activeCar) {
        const car = state.activeCar;
        const rep = getCarEngineReport(car);
        const braking = Boolean(keys['Space']);
        if (Math.abs(fwd) > 0.1) {
          if (rep.ready) {
            const targetAccel = fwd > 0 ? rep.accel : rep.accel * 0.72;
            car.speed = Math.max(-9.5, Math.min(rep.maxSpeed, car.speed + fwd * targetAccel * dt));
            car.fuelAcc += dt;
            if (car.fuelAcc >= rep.fuelInterval) {
              car.fuelAcc = 0;
              consumeSlotItem(car.slots, 'lowgrade', 1);
            }
          } else {
            car.speed *= Math.exp(-dt * 2.5);
            car.fuelAcc -= dt;
            if (car.fuelAcc <= 0) {
              car.fuelAcc = 2.6;
              const why = rep.installed < 5 ? `нужны все 5 деталей (${rep.installed}/5)` : 'кончилось Топливо ТНК';
              addToast(`🔧 Машина не едет: ${why}! Нажмите [R] чтобы открыть капот!`, 'red', 'lowgrade');
            }
          }
        } else {
          car.speed *= Math.exp(-dt * (braking ? 6.5 : 1.9));
          if (Math.abs(car.speed) < 0.08) car.speed = 0;
        }
        if (braking) car.speed *= Math.exp(-dt * 5.2);

        const wantSteer = -str * 0.42;
        car.steer += (wantSteer - car.steer) * Math.min(1, dt * 8);
        const turnFactor = Math.min(1, Math.abs(car.speed) / 5.5) * (car.speed >= -0.2 ? 1 : -1);
        car.yaw += car.steer * 3.1 * turnFactor * dt;

        const nx = car.x + Math.sin(car.yaw) * car.speed * dt;
        const nz = car.z + Math.cos(car.yaw) * car.speed * dt;
        const ny = getTerrainHeight(nx, nz);
        if (ny > 0.35 && Math.hypot(nx, nz) < 4200) {
          car.x = nx; car.z = nz; car.y = ny + 0.10;
        } else {
          car.speed *= -0.35;
        }

        const fH = getTerrainHeight(car.x + Math.sin(car.yaw) * 1.6, car.z + Math.cos(car.yaw) * 1.6);
        const bH = getTerrainHeight(car.x - Math.sin(car.yaw) * 1.6, car.z - Math.cos(car.yaw) * 1.6);
        const lH = getTerrainHeight(car.x + Math.cos(car.yaw) * 0.9, car.z - Math.sin(car.yaw) * 0.9);
        const rH = getTerrainHeight(car.x - Math.cos(car.yaw) * 0.9, car.z + Math.sin(car.yaw) * 0.9);
        car.mesh.position.set(car.x, car.y, car.z);
        car.mesh.rotation.order = 'YXZ';
        car.mesh.rotation.y = car.yaw;
        car.mesh.rotation.x = Math.max(-0.42, Math.min(0.42, -Math.atan2(fH - bH, 3.2)));
        car.mesh.rotation.z = Math.max(-0.35, Math.min(0.35, Math.atan2(lH - rH, 1.8) - car.steer * 0.08));

        const ud = car.mesh.userData;
        if (ud.wheelPivots) {
          ud.wheelPivots[0].rotation.y = car.steer;
          ud.wheelPivots[1].rotation.y = car.steer;
        }
        if (ud.wheelMeshes) {
          const wDelta = (car.speed * dt) / 0.44;
          for (let i = 0; i < ud.wheelMeshes.length; i++) ud.wheelMeshes[i].rotation.x += wDelta;
        }
        const lightsOn = car.headlightsOn || isNight;
        if (ud.headMat) ud.headMat.color.setHex(lightsOn ? 0xfef08a : 0x94a3b8);
        if (ud.headBeam) ud.headBeam.intensity = lightsOn ? 4.8 : 0;
        if (ud.tailMat) ud.tailMat.color.setHex((braking || fwd < -0.1) ? 0xff2222 : 0x991b1b);

        if (rep.ready) {
          state.carSoundAcc += dt;
          const rpm = Math.min(1, Math.abs(car.speed) / Math.max(10, rep.maxSpeed));
          if (state.carSoundAcc >= (0.18 - rpm * 0.09)) {
            state.carSoundAcc = 0;
            sfx.carEngine(rpm);
          }
        }

        if (Math.abs(car.speed) > 8.0) {
          for (let i = 0; i < animals.length; i++) {
            const a = animals[i];
            if (a.state === 'alive' && Math.hypot(a.x - car.x, a.z - car.z) < 2.4) {
              damageAnimal(a, Math.round(Math.abs(car.speed) * 14), true);
            }
          }
          for (let i = 0; i < scientists.length; i++) {
            const sc = scientists[i];
            if (sc.alive && Math.hypot(sc.x - car.x, sc.z - car.z) < 2.2) {
              damageScientist(sc, Math.round(Math.abs(car.speed) * 12), true);
            }
          }
        }

        state.pos.set(car.x - Math.cos(car.yaw) * 0.35, car.y + 0.25, car.z + Math.sin(car.yaw) * 0.35);
        state.vel.set(0, 0, 0);
        vl = Math.abs(car.speed);
      } else if (state.activeBoat) {
        const b = state.activeBoat;
        if (keys['Space'] && !state.modalOpen && !state.chatOpen) {
          interactNearest();
        } else {
          const fuel = countItem('lowgrade');
          if (Math.abs(fwd) > 0.1) {
            if (fuel > 0) {
              b.speed = Math.max(-8, Math.min(32, b.speed + fwd * 18 * dt));
              state.boatFuelAcc += dt;
              if (state.boatFuelAcc >= 1.35) {
                state.boatFuelAcc = 0;
                consumeItem('lowgrade', 1);
              }
            } else {
              b.speed *= Math.exp(-dt * 2.5);
              if (state.boatFuelAcc <= 0) {
                addToast('⛽ Нет Топлива (ТНК)! Разбейте красные топливные бочки на дорогах!', 'red', 'lowgrade');
                state.boatFuelAcc = 2.5;
              } else state.boatFuelAcc -= dt;
            }
          } else {
            b.speed *= Math.exp(-dt * 1.8);
          }
          b.yaw -= str * 1.45 * dt * (b.speed >= -0.5 ? 1 : -1);
          const nx = b.x - Math.sin(b.yaw) * b.speed * dt;
          const nz = b.z - Math.cos(b.yaw) * b.speed * dt;
          const dRig = Math.hypot(nx - OIL_RIG_ZONE.x, nz - OIL_RIG_ZONE.z);
          if (getTerrainHeight(nx, nz) < 0.25 && Math.hypot(nx, nz) < 6400 && dRig > 24) {
            b.x = nx; b.z = nz;
          } else {
            b.speed *= -0.25;
          }
          b.mesh.position.set(b.x, WATER_Y + 0.06 + Math.sin(now * 0.004) * 0.07, b.z);
          b.mesh.rotation.y = b.yaw;
          b.mesh.rotation.z = Math.sin(now * 0.003) * 0.03 - str * 0.06;
          state.pos.set(b.x, WATER_Y + 0.72, b.z);
          state.vel.set(0, 0, 0);
          vl = Math.abs(b.speed);
        }
      } else {
        const sprinting = (keys['ShiftLeft'] || keys['ShiftRight'] || Math.hypot(touchIn.mx, touchIn.my) > 0.85) && fwd > 0 && state.hunger > 8 && !state.aiming;
        const spd = sprinting ? 8.6 : 5.8;
        const sin = Math.sin(state.yaw), cos = Math.cos(state.yaw);
        let vx = -sin * fwd + cos * str, vz = -cos * fwd - sin * str;
        vl = Math.hypot(vx, vz);
        if (vl > 0.01) { vx = (vx / vl) * spd; vz = (vz / vl) * spd; }

        if (keys['Space'] && state.onGround && !state.modalOpen && !state.chatOpen) {
          state.vel.y = 6.6; state.onGround = false;
        }
        state.vel.y -= 17.5 * dt;
        state.pos.x += vx * dt; state.pos.z += vz * dt; state.pos.y += state.vel.y * dt;

        const gY = getGroundAt(state.pos.x, state.pos.z, state.pos.y);
        const minFloor = Math.max(gY, WATER_Y - 0.55);
        if (state.pos.y <= minFloor) { state.pos.y = minFloor; state.vel.y = 0; state.onGround = true; }
        resolveWorldCollisions(state.pos, 0.52);

        if (vl > 0.6 && state.onGround) {
          state.stepAcc += dt;
          if (state.stepAcc >= (sprinting ? 0.30 : 0.42)) { state.stepAcc = 0; sfx.step(); }
        }
      }

      // First-Person Camera ONLY (3rd-person view removed!)
      const targetFov = state.aiming ? (item && item.scoped ? 28 : 54) : 75;
      if (Math.abs(camera.fov - targetFov) > 0.15) {
        camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 12);
        camera.updateProjectionMatrix();
      }
      if (state.shakeT > 0) state.shakeT = Math.max(0, state.shakeT - dt * 2.4);
      const shk = state.shakeT * state.shakeT * 0.24;
      const sxOff = shk ? (Math.random() - 0.5) * shk : 0;
      const syOff = shk ? (Math.random() - 0.5) * shk : 0;
      camera.position.set(state.pos.x + sxOff, state.pos.y + 1.62 + syOff, state.pos.z);
      camera.rotation.set(state.pitch + syOff * 0.15, state.yaw + sxOff * 0.15, 0, 'YXZ');

      // Active Weapon Magazine Reload Tick!
      if (state.reloading) {
        const rSlot = state.hotbar[state.curSlot];
        const rIt = rSlot ? ITEMS[rSlot.id] : null;
        if (state.curSlot !== state.reloadSlot || !rIt || !rIt.mag || state.activeBoat || state.activeCar) {
          cancelReload();
        } else {
          state.reloadT -= dt;
          if (!state.reloadBoltPlayed && state.reloadT <= state.reloadDur * 0.30) {
            state.reloadBoltPlayed = true;
            sfx.play('boltpull', 0.72);
          }
          if (state.reloadT <= 0) {
            ensureSlotAmmo(rSlot);
            const aid = state.reloadTargetAmmo || getActiveAmmoId(rIt) || rIt.ammoType;
            const need = Math.max(0, rIt.mag - rSlot.ammo);
            const avail = countItem(aid);
            const load = Math.min(need, avail);
            if (load > 0) {
              consumeItem(aid, load);
              rSlot.ammo += load;
              rSlot.ammoId = aid;
            }
            state.reloading = false;
            state.reloadT = 0;
            state.reloadSlot = -1;
            sfx.play('clipin', 0.85);
            updateHUD();
          }
        }
      }

      // Smooth Separated Viewmodel: Crisp Damped Gun Recoil + ADS Lerp + Realistic Reload Animation!
      state.swingT = Math.max(0, state.swingT - dt * 4.5);
      state.recoilT = Math.max(0, state.recoilT - dt * 8.5);
      const bobY = (vl > 0.5 && !state.activeBoat && !state.aiming) ? -Math.abs(Math.sin(now * 0.009)) * 0.010 : 0;
      const bobX = (vl > 0.5 && !state.activeBoat && !state.aiming) ? Math.cos(now * 0.0045) * 0.006 : 0;
      const relPhase = (state.reloading && state.reloadDur > 0) ? Math.max(0, Math.min(1, 1 - state.reloadT / state.reloadDur)) : 0;
      const relDip = state.reloading ? Math.sin(relPhase * Math.PI) : 0;
      if (item && item.glb && vmGunPivot) {
        const rec = state.recoilT * state.recoilT;
        const tx = state.aiming ? 0.0 : 0.20;
        const ty = (state.aiming ? -0.14 : -0.20) - relDip * 0.14;
        const tz = (state.aiming ? -0.44 : -0.52) + relDip * 0.05;
        const lp = Math.min(1, dt * 16);
        vmGunPivot.position.x += (tx - vmGunPivot.position.x) * lp;
        vmGunPivot.position.y += (ty - vmGunPivot.position.y) * lp;
        vmGunPivot.position.z += (tz + rec * 0.045 - vmGunPivot.position.z) * lp;
        vmRoot.position.set(bobX, bobY, 0);
        vmRoot.rotation.set(rec * 0.065 - relDip * 0.38, relDip * 0.22, relDip * 0.42);
      } else if (item && (item.isChainsaw || item.isJackhammer)) {
        const active = (mouseDown && state.pointerLocked) || touchIn.firing || state.swingT > 0.1;
        const vib = active ? 0.012 : 0.002;
        vmRoot.position.set(bobX + (Math.random() - 0.5) * vib, bobY + (Math.random() - 0.5) * vib, active ? -0.025 : 0);
        vmRoot.rotation.set(0, 0, (Math.random() - 0.5) * vib * 2.2);
        if (vmObj && vmObj.userData.chainTeeth) {
          vmObj.userData.chainTeeth.position.z = ((now * (active ? 0.018 : 0.002)) % 0.068) - 0.034;
        }
        if (vmObj && vmObj.userData.chisel) {
          vmObj.userData.chisel.position.z = active ? Math.sin(now * 0.09) * 0.045 : 0;
        }
      } else {
        const swingArc = Math.sin(state.swingT * Math.PI);
        vmRoot.position.set(bobX, bobY, swingArc * 0.07);
        vmRoot.rotation.set(-swingArc * 0.52, 0, swingArc * 0.22);
      }
      vmRoot.visible = !state.activeBoat && !state.activeCar;
      const hasTorch = item && item.light;
      torchLight.intensity = hasTorch ? (1.85 + Math.sin(now * 0.025) * 0.28) : 0;
      if (vmObj && vmObj.userData.flame) vmObj.userData.flame.scale.setScalar(0.9 + Math.sin(now * 0.03) * 0.18);

      // Local Area Chunk Streaming + Tree Red 'X' & Ore Spark Weakspot Markers!
      streamTickAcc += dt;
      if (streamTickAcc >= 0.25) { streamTickAcc = 0; updateWorldStreaming(state.pos.x, state.pos.z); }
      updateHarvestWeakspots(dt, now);

      // Survival vitals + Campfire Comfort + Armor-Scaled Radtown Radiation!
      state.hunger = Math.max(0, state.hunger - dt * (sprinting ? 0.20 : 0.08));
      state.water  = Math.max(0, state.water - dt * 0.10);
      if (state.hunger <= 0 || state.water <= 0) state.hp = Math.max(0, state.hp - dt * 1.4);

      const nearFire = Object.values(worldPieces).some((p) => p.kind === 'campfire' && p.lit && Math.hypot(p.x - state.pos.x, p.z - state.pos.z) < 6.0);
      if (nearFire && state.hp < 100 && state.hunger > 15) state.hp = Math.min(100, state.hp + dt * 3.8);

      let radRate = 0;
      for (const m of MONUMENTS) {
        if (Math.hypot(state.pos.x - m.x, state.pos.z - m.z) < m.r * 0.72) radRate = Math.max(radRate, m.rad);
      }
      const prot = getArmorStats();
      const effectiveRad = radRate * (1 - prot.rad / 100);
      if (effectiveRad > 0.12) {
        state.rad = Math.min(100, state.rad + dt * effectiveRad * 4.2);
        state.geigerAcc += dt;
        if (state.geigerAcc > 0.22) { state.geigerAcc = 0; sfx.geiger(); }
        if (state.rad > 35) takeLocalDamage(dt * 2.2, 'Радиация РТ', 'rad');
      } else {
        state.rad = Math.max(0, state.rad - dt * 6.0);
      }
      document.getElementById('rad-vignette').style.opacity = (state.rad / 100).toFixed(2);

      // Build Ghost & Interact Prompt
      updateBuildGhost();
      const inter = getNearestInteractable();
      const ipEl = document.getElementById('interact-prompt');
      if (inter && !state.modalOpen) {
        if (inter.type === 'cargo_board') {
          ipEl.textContent = '🪜 [E] Подняться по трапу на борт КАРГО (4 крейта по 3:00)!';
        } else if (inter.type === 'cargo_crate') {
          const cr = inter.obj;
          if (cr.state === 'locked') ipEl.textContent = `🚢 [E] Запустить взлом крейта КАРГО (${cr.label} • 3:00 мин)`;
          else if (cr.state === 'hacking') ipEl.textContent = `⏳ Взлом крейта КАРГО (${cr.label}): ${Math.floor(cr.timer / 60)}:${String(Math.floor(cr.timer % 60)).padStart(2, '0')}`;
          else if (cr.state === 'unlocked') ipEl.textContent = `🔓 [E] Открыть крейт КАРГО (${cr.label} — военный лут!)`;
          else ipEl.textContent = `📦 Крейт КАРГО (${cr.label}) уже залутан`;
        } else if (inter.type === 'boat') {
          ipEl.textContent = `[E] Сесть в моторную лодку (нужно Топливо ТНК • у вас: ${countItem('lowgrade')})`;
        } else if (inter.type === 'car') {
          const rep = getCarEngineReport(inter.obj);
          ipEl.textContent = `🚗 [E] Сесть за руль (${inter.obj.name}) • [R] Капот/Бак (Детали: ${rep.installed}/5 • ⛽ ТНК: ${rep.fuel})`;
        } else if (inter.type === 'node') {
          const k = inter.obj.kind;
          if (k === 'locked_crate') {
            if (inter.obj.state === 'cooldown') ipEl.textContent = `⏳ Нефтянка перезаряжается: новый ящик через ${Math.floor(inter.obj.timer / 60)}:${String(Math.floor(inter.obj.timer % 60)).padStart(2, '0')}`;
            else if (inter.obj.state === 'locked') ipEl.textContent = '[E] 🔐 Запустить взлом ЯЩИКА НЕФТЯНКИ (5:00 мин — редкие военные ганы!)';
            else if (inter.obj.state === 'hacking') ipEl.textContent = `⏳ Идёт взлом ящика Нефтянки: ${Math.floor(inter.obj.timer / 60)}:${String(Math.floor(inter.obj.timer % 60)).padStart(2, '0')}`;
            else ipEl.textContent = '[E] 🔓 Открыть ЯЩИК НЕФТЯНКИ (военные ганы!)';
          } else if (k === 'keycard_pickup') ipEl.textContent = `[E] Подобрать 💳 ${ITEMS[inter.obj.cardId]?.name || 'Карта доступа'}`;
          else if (k === 'hemp') ipEl.textContent = '[E] Собрать коноплю (+20 Ткань)';
          else if (k === 'wild_corn') ipEl.textContent = '[E] 🌽 Собрать дикую Кукурузу (+Кукуруза +Семена)';
          else if (k === 'wild_millet') ipEl.textContent = '[E] 🌾 Собрать дикое Пшено (+Пшено +Семена)';
          else if (k === 'wild_pumpkin') ipEl.textContent = '[E] 🎃 Собрать дикую Тыкву (+Тыква +Семена)';
          else if (k === 'mil_crate') ipEl.textContent = inter.obj.elite ? '[E] Открыть 💎 ЭЛИТНЫЙ ящик' : '[E] Открыть 🎖️ ВОЕННЫЙ ящик (посмотреть лут)';
          else ipEl.textContent = '[E] Открыть ящик (посмотреть лут)';
        } else if (inter.type === 'keycard_door') {
          const kd = inter.obj;
          const cname = ITEMS[kd.cardId]?.name || 'Карта доступа';
          ipEl.textContent = kd.open
            ? `🔓 ${kd.title} открыта (${Math.ceil(kd.timer)}с)`
            : (countItem(kd.cardId) > 0 ? `[E] Провести 💳 ${cname} — открыть ${kd.title}` : `🔒 ${kd.title} — нужна 💳 ${cname}`);
        } else if (inter.type === 'bag') {
          ipEl.textContent = `[E] Открыть рюкзак игрока ${inter.obj.ownerName}`;
        } else if (inter.type === 'recycler') {
          ipEl.textContent = `[E] Открыть ♻️ ПЕРЕРАБОТЧИК (${inter.obj.on ? '🟢 РАБОТАЕТ' : 'положить вещи → Скрап/МВК'})`;
        } else if (inter.type === 'airdrop') {
          ipEl.textContent = '[E] 🪂 Открыть АИРДРОП (Военная броня и ганы!)';
        } else if (inter.type === 'heli_crate') {
          ipEl.textContent = inter.obj.burningT > 0
            ? `🔥 Ящик вертолёта горит! Остынет через ${Math.ceil(inter.obj.burningT)}с`
            : '[E] 🚁 Открыть ЭЛИТНЫЙ ЯЩИК ПАТРУЛЬНОГО ВЕРТОЛЁТА (C4, Ракеты, M249!)';
        } else if (inter.type === 'vendor') {
          ipEl.textContent = inter.obj.kind === 'shop'
            ? `[E] Открыть ${inter.obj.label}`
            : (inter.obj.kind === 'repair_bench' ? `[E] ${inter.obj.label} — Починить инструменты и оружие` : (inter.obj.kind === 'eng_workbench' ? `[E] ${inter.obj.label} — Изучить Электричество` : `[E] ${inter.obj.label} — Изучение чертежей`));
        } else if (inter.obj.kind === 'repair_bench') {
          ipEl.textContent = '[E] 🔧 Ремонтный верстак — Починить изношенные инструменты и оружие';
        } else if (inter.obj.kind === 'ext_gate_wood' || inter.obj.kind === 'ext_gate_stone') {
          const gName = ITEMS[inter.obj.kind]?.name || 'Ворота';
          ipEl.textContent = canAccessPiece(inter.obj)
            ? `[E] ${inter.obj.open ? 'Закрыть' : 'Открыть'} (${gName}) — проезд для машин`
            : (inter.obj.codeLock ? `🔐 [E] Ввести PIN-код (${gName})` : `🔒 ${gName} заперты`);
        } else if (inter.obj.kind === 'eng_wb') {
          ipEl.textContent = '[E] ⚡ Инженерный верстак — Изучать Электричество за Скрап';
        } else if (inter.obj.kind === 'elec_switch') {
          ipEl.textContent = `[E] 🔘 ${inter.obj.on !== false ? 'Выключить' : 'Включить'} выключатель (сейчас: ${inter.obj.on !== false ? '🟢 ВКЛ' : '🔴 ВЫКЛ'})`;
        } else if (inter.obj.kind === 'auto_turret') {
          const gNm = inter.obj.slots?.[0] ? (ITEMS[inter.obj.slots[0].id]?.name || 'Оружие') : 'нет оружия';
          ipEl.textContent = `[E] 🤖 Автотурель (${gNm} • ⚡ ${inter.obj.powerIn || 0}/10 rW) — вставить оружие/патроны`;
        } else if (inter.obj.kind === 'wb1' || inter.obj.kind === 'wb2' || inter.obj.kind === 'wb3') {
          const lv = inter.obj.kind === 'wb3' ? 3 : (inter.obj.kind === 'wb2' ? 2 : 1);
          ipEl.textContent = `[E] Верстак Ур. ${lv} — Изучать чертежи за Скрап`;
        } else if (inter.obj.kind === 'doorway') {
          if (!(inter.obj.doorTier > 0)) {
            ipEl.textContent = '🚪 Пустой проём — скрафтите и поставьте Деревянную / Железную / МВК дверь (ЛКМ)';
          } else {
            const dName = DOOR_DEFS[inter.obj.doorTier]?.name || 'Дверь';
            ipEl.textContent = canAccessPiece(inter.obj)
              ? `[E] ${inter.obj.open ? 'Закрыть' : 'Открыть'} (${dName})${inter.obj.codeLock && inter.obj.ownerId === myId ? ' • [R] сменить PIN' : ''}`
              : (inter.obj.codeLock ? `🔐 [E] Ввести PIN-код (${dName})` : `🔒 ${dName} заперта`);
          }
        } else if (inter.obj.kind === 'box') {
          ipEl.textContent = '[E] Открыть деревянный сундук';
        } else if (inter.obj.kind === 'tc') {
          ipEl.textContent = canAccessPiece(inter.obj) ? '[E] Открыть Шкаф (TC) — положить ресурсы от гниения' : '🔒 Чужой Шкаф (TC)';
        } else if (inter.obj.kind === 'furnace') {
          ipEl.textContent = '[E] Открыть печь (положить дрова и сырую руду → Металл/Сера/МВК/Уголь)';
        } else if (inter.obj.kind === 'campfire') {
          ipEl.textContent = '[E] Открыть костёр (жарит Сырое мясо и пережигает дерево в Уголь)';
        } else if (inter.obj.kind === 'water_purifier') {
          ipEl.textContent = `[E] 🧪 Опреснитель воды (Пресная вода: ${Math.round(inter.obj.freshWater || 0)} мл) — попить (+60 💧)`;
        } else if (inter.obj.kind === 'planter_tarp') {
          const pls = (inter.obj.plants || []).filter(Boolean);
          const ripe = pls.filter((x) => x.growth >= 100).length;
          const avg = pls.length ? Math.round(pls.reduce((a, b) => a + b.growth, 0) / pls.length) : 0;
          ipEl.textContent = ripe > 0
            ? `[E] 🌾 Собрать спелый урожай (${ripe} шт.) с Грядки из брезента!`
            : `🌱 Грядка из брезента (${pls.length}/4 • рост ${avg}% • влажность ${Math.round(inter.obj.moisture || 0)}%) — [ЛКМ/E] посадить семена`;
        }
        ipEl.classList.remove('hidden');
      } else {
        const aimedCarcass = !state.modalOpen ? getAimedAnimalCarcass(4.6) : null;
        if (aimedCarcass) {
          const pct = Math.max(1, Math.round((aimedCarcass.carcassHp / aimedCarcass.carcassMaxHp) * 100));
          ipEl.textContent = `🥩 [ЛКМ камнем или топором] Разделать: Туша (${aimedCarcass.name}) • осталось ${pct}% → Кожа + Сырое мясо`;
          ipEl.classList.remove('hidden');
        } else if (!state.modalOpen && heliWreck && heliWreck.alive && Math.hypot(state.pos.x - heliWreck.x, state.pos.z - heliWreck.z) < 6.4) {
          ipEl.textContent = `🚁 Обломки вертолёта (${Math.max(0, Math.round(heliWreck.hp))}/${heliWreck.maxHp} HP) — бейте Буром [ЛКМ] ради МВК!`;
          ipEl.classList.remove('hidden');
        } else ipEl.classList.add('hidden');
      }

      // Live 3D Wire / Water Hose Drag Preview Line + Electrician & Plumber Inspector HUD!
      const isConnTool = item && (item.id === 'wire_tool' || item.id === 'hose_tool');
      const isHoseTool = item && item.id === 'hose_tool';
      if (isConnTool && wireDraftFromId && worldPieces[wireDraftFromId] && !state.modalOpen) {
        const p0 = getElecPortPos(worldPieces[wireDraftFromId], true);
        const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
        const aimedE = getAimedElectricPiece(9.5, isHoseTool ? 'water' : 'elec');
        const p1 = (aimedE && aimedE.id !== wireDraftFromId) ? getElecPortPos(aimedE, false) : camera.position.clone().addScaledVector(fwd, 3.6);
        wireDraftGeo.setFromPoints([p0, p1]);
        wireDraftLine.material.color.setHex(isHoseTool ? 0x38bdf8 : 0xfacc15);
        wireDraftLine.visible = true;
      } else {
        wireDraftLine.visible = false;
        if (!isConnTool) wireDraftFromId = null;
      }

      // Hammer, Electrician & Plumbing Hose Inspector HUD!
      const hiEl = document.getElementById('hammer-info');
      if (isConnTool && !state.modalOpen) {
        const tgtE = getAimedElectricPiece(9.5, isHoseTool ? 'water' : 'elec');
        if (tgtE) {
          const nm = ITEMS[tgtE.kind]?.name || tgtE.kind;
          let stats = `⚡ Вход: <b>${tgtE.powerIn || 0} rW</b>`;
          if (tgtE.kind === 'windmill') stats = `🌬️ Выработка: <b style="color:#4ade80;">${tgtE.powerOut || 0} rW</b>`;
          else if (tgtE.kind === 'solar_panel') stats = `☀️ Солнечная энергия: <b style="color:${(tgtE.powerOut || 0) > 0 ? '#4ade80' : '#94a3b8'};">${tgtE.powerOut || 0}/20 rW</b> ${(tgtE.powerOut || 0) > 0 ? '(день)' : '(ночь — подключите к Батарее!)'}`;
          else if (tgtE.kind === 'water_pump') stats = `💧 Водяной насос: <b style="color:#38bdf8;">+30 мл/с</b> → тяните Шланг к Опреснителю`;
          else if (tgtE.kind === 'water_purifier') stats = `🧪 Опреснитель: Вход <b>${tgtE.waterIn || 0} мл/с</b> • Пресная вода: <b style="color:#38bdf8;">${Math.round(tgtE.freshWater || 0)} мл</b> → к Разбрызгивателю`;
          else if (tgtE.kind === 'sprinkler') stats = `💦 Разбрызгиватель: ${tgtE.waterActive ? '<b style="color:#38bdf8;">ПОЛИВАЕТ ГРЯДКИ (11м)</b>' : '<b style="color:#f87171;">НЕТ ВОДЫ (подключите Шлангом от Опреснителя!)</b>'}`;
          else if (tgtE.kind === 'battery') stats = `🔋 Заряд: <b style="color:#fde047;">${Math.round(((tgtE.charge || 0) / 4000) * 100)}%</b> • Вход: +${tgtE.powerIn || 0} rW • Выход: ${tgtE.powerOut || 0}/100 rW`;
          else if (tgtE.kind === 'elec_switch') stats = `🔘 Состояние: ${tgtE.on !== false ? '<b style="color:#4ade80;">ВКЛ</b>' : '<b style="color:#f87171;">ВЫКЛ</b>'} • Вход: ${tgtE.powerIn || 0} rW`;
          else if (tgtE.kind === 'ceiling_light') stats = `💡 ${tgtE.lit ? '<b style="color:#fde047;">ГОРИТ (2 rW)</b>' : '<b style="color:#94a3b8;">НЕТ ТОКА</b>'} • Вход: ${tgtE.powerIn || 0} rW`;
          else if (tgtE.kind === 'auto_turret') {
            const gNm = tgtE.slots?.[0] ? (ITEMS[tgtE.slots[0].id]?.name || 'Оружие') : 'пусто';
            stats = `🤖 Питание: <b style="color:${(tgtE.powerIn || 0) >= 10 ? '#4ade80' : '#f87171'};">${tgtE.powerIn || 0}/10 rW</b> • Оружие: <b>${gNm}</b>`;
          }
          hiEl.innerHTML = `
            <div style="font-weight:900;color:#38bdf8;">${isHoseTool ? '💧' : '⚡'} ${nm}</div>
            <div style="font-size:11.5px;color:#e2e8f0;margin:2px 0;">${stats}</div>
            <div style="font-size:10px;color:#fde68a;">${wireDraftFromId ? (isHoseTool ? 'Нажмите <b>ЛКМ</b> чтобы подключить шланг • <b>ПКМ</b> — отмена' : 'Нажмите <b>ЛКМ</b> чтобы подключить провод • <b>ПКМ</b> — отмена') : (isHoseTool ? '<b>ЛКМ</b> — тянуть шланг • <b>ПКМ</b> — срезать шланги' : '<b>ЛКМ</b> — тянуть провод от прибора • <b>ПКМ</b> — срезать провода')}</div>
          `;
          hiEl.classList.remove('hidden');
        } else if (wireDraftFromId && worldPieces[wireDraftFromId]) {
          hiEl.innerHTML = isHoseTool
            ? `<div style="font-weight:850;color:#38bdf8;">💧 Шланг от: ${ITEMS[worldPieces[wireDraftFromId].kind]?.name || 'Водопровод'}</div><div style="font-size:10.5px;color:#cbd5e1;">Наведите на цель (Опреснитель / Разбрызгиватель) и нажмите <b>ЛКМ</b> • <b>ПКМ</b> — отмена</div>`
            : `<div style="font-weight:850;color:#facc15;">⚡ Провод от: ${ITEMS[worldPieces[wireDraftFromId].kind]?.name || 'Прибор'}</div><div style="font-size:10.5px;color:#cbd5e1;">Наведите на цель (Батарея / Выключатель / Разветвитель / Лампа / Турель) и нажмите <b>ЛКМ</b> • <b>ПКМ</b> — отмена</div>`;
          hiEl.classList.remove('hidden');
        } else hiEl.classList.add('hidden');
      } else if (item && item.id === 'hammer' && !state.modalOpen && !radialState.open) {
        const tgt = getAimedPiece(5.8);
        if (tgt && STRUCTURAL_KINDS.has(tgt.kind)) {
          const t = BUILD_TIERS[tgt.tier || 0] || BUILD_TIERS[0];
          const protTc = isPieceProtectedByTc(tgt);
          const bpName = BUILD_PIECES.find((b) => b.id === tgt.kind)?.name || tgt.kind;
          const pct = Math.max(0, Math.min(100, (tgt.hp / tgt.maxHp) * 100));
          const doorInfo = (tgt.kind === 'doorway' && tgt.doorTier > 0)
            ? `<div style="font-size:11px;color:#7dd3fc;font-weight:800;">🚪 ${DOOR_DEFS[tgt.doorTier]?.name || 'Дверь'}: ${Math.ceil(tgt.doorHp || 0)}/${tgt.doorMaxHp || 0} HP</div>`
            : (tgt.kind === 'doorway' ? `<div style="font-size:11px;color:#fbbf24;">🚪 Дверь не установлена (скрафтите отдельно)</div>` : '');
          const winInfo = (tgt.kind === 'window' && tgt.winTier > 0)
            ? `<div style="font-size:11px;color:#7dd3fc;font-weight:800;">🪟 ${WINDOW_DEFS[tgt.winTier]?.name || 'Окно'}: ${Math.ceil(tgt.winHp || 0)}/${tgt.winMaxHp || 0} HP</div>`
            : (tgt.kind === 'window' ? `<div style="font-size:11px;color:#fbbf24;">🪟 Окно пустое (скрафтите решётки/бронестекло)</div>` : '');
          hiEl.innerHTML = `
            <div style="font-weight:900;color:#fde68a;">🔨 ${bpName} • ${t.name} (${Math.ceil(tgt.hp)}/${tgt.maxHp} HP)</div>
            <div class="hi-hp"><div style="width:${pct}%;"></div></div>
            ${doorInfo}${winInfo}
            <div style="font-size:11px;font-weight:850;color:${protTc ? '#4ade80' : '#f87171'};">
              ${protTc ? '🟢 Защита Шкафа TC (не гниёт)' : '🔴 ГНИЕНИЕ! Поставьте Шкаф (TC) и положите ресурсы'}
            </div>
            <div style="font-size:10px;color:#cbd5e1;margin-top:2px;">Зажмите <b>ПКМ</b> или <b>ЛКМ</b> — колесо выбора материала</div>
          `;
          hiEl.classList.remove('hidden');
        } else hiEl.classList.add('hidden');
      } else if (item && item.melee && !item.throwable && !state.modalOpen && !radialState.open) {
        // Live Soft-Side / Hard-Side Wall Eco-Raiding Indicator («Система выдалбливания стен»)!
        const tgt = getAimedPiece(4.8);
        if (tgt && (STRUCTURAL_KINDS.has(tgt.kind) || (tgt.kind && tgt.kind.startsWith('ext_')))) {
          const t = BUILD_TIERS[tgt.tier || 0] || BUILD_TIERS[0];
          const nm = ITEMS[tgt.kind]?.name || BUILD_PIECES.find((b) => b.id === tgt.kind)?.name || tgt.kind;
          const pct = Math.max(0, Math.min(100, (tgt.hp / tgt.maxHp) * 100));
          const soft = isHittingSoftSide(tgt, camera.position);
          const isTwig = (tgt.tier || 0) === 0;
          hiEl.innerHTML = `
            <div style="font-weight:900;color:#fde68a;">🧱 ${nm} • ${t.name} (${Math.ceil(tgt.hp)}/${tgt.maxHp} HP)</div>
            <div class="hi-hp"><div style="width:${pct}%;"></div></div>
            <div style="font-size:11px;font-weight:850;color:${(soft || isTwig) ? '#4ade80' : '#f87171'};">
              ${isTwig ? '🪓 СОЛОМА — ломается с любой стороны!' : (soft ? '⛏️ МЯГКАЯ СТОРОНА — выдалбливание работает (высокий урон)!' : '🛡️ КРЕПКАЯ ВНЕШНЯЯ СТОРОНА — слабый урон (ищите мягкую сторону или C4)')}
            </div>
          `;
          hiEl.classList.remove('hidden');
        } else hiEl.classList.add('hidden');
      } else hiEl.classList.add('hidden');

      // Throttled HUD update
      hudTickAcc += dt;
      if (hudTickAcc >= 0.12) {
        hudTickAcc = 0;
        const deg = ((Math.round((-state.yaw * 180 / Math.PI) % 360) + 360) % 360);
        const dirs = ['N','NE','E','SE','S','SW','W','NW'];
        document.getElementById('compass-dir').textContent = `${dirs[Math.round(deg / 45) % 8]} ${deg}°`;
        const gx = Math.max(0, Math.min(11, Math.floor((state.pos.x / ISLAND_SIZE + 0.5) * 12)));
        const gz = Math.max(0, Math.min(11, Math.floor((state.pos.z / ISLAND_SIZE + 0.5) * 12)));
        document.getElementById('grid-pill').textContent = `${'ABCDEFGHIJKL'[gx]}${gz + 1}`;
        const hrs = Math.floor(((dayPhase + 0.25) % 1) * 24);
        const mins = Math.floor(((((dayPhase + 0.25) % 1) * 24) % 1) * 60);
        document.getElementById('time-pill').textContent = `${sunEl > 0 ? '☀️' : '🌙'} ${String(hrs).padStart(2,'0')}:${String(mins).padStart(2,'0')}`;
        document.getElementById('srv-online-pill').textContent = `🟢 ${getOnlineCount()}/${MAX_PLAYERS}`;
        document.getElementById('safezone-pill').classList.toggle('hidden', !isInSafeZone(state.pos.x, state.pos.z));
        const wbLvl = getNearbyWorkbenchTier();
        const nearEngWb = isNearEngineeringBench();
        const wbPill = document.getElementById('wb-pill');
        if (nearEngWb) { wbPill.textContent = '⚡ Инженерный верстак (изучение и крафт электрики)'; wbPill.classList.remove('hidden'); }
        else if (wbLvl > 0) { wbPill.textContent = `🛠️ Верстак Ур. ${wbLvl} (крафт и изучение доступны)`; wbPill.classList.remove('hidden'); }
        else wbPill.classList.add('hidden');
        const boatPill = document.getElementById('boat-pill');
        if (boatPill) {
          if (state.activeCar) {
            const rep = getCarEngineReport(state.activeCar);
            boatPill.textContent = `🚗 ${Math.round(Math.abs(state.activeCar.speed) * 3.6)} км/ч • 🔧 ${rep.installed}/5 (Ур.${rep.avgTier.toFixed(1)}) • ⛽ ТНК: ${rep.fuel} • W/A/S/D • Space тормоз • F фары/сигнал • R капот • E выйти`;
            boatPill.classList.remove('hidden');
          } else if (state.activeBoat) {
            boatPill.textContent = `🚤 ЛОДКА • ${Math.round(Math.abs(state.activeBoat.speed) * 3.6)} км/ч • ⛽ ТНК: ${countItem('lowgrade')} • W/A/S/D • E — выйти`;
            boatPill.classList.remove('hidden');
          } else boatPill.classList.add('hidden');
        }
        const rigPill = document.getElementById('rig-crate-pill');
        if (rigPill) {
          const activeAd = airdropCrates.find((a) => a.alive);
          const activeHc = heliCrates.find((c) => c.alive);
          const cargoHack = cargoShip.active ? cargoShip.crates.find((c) => c.state === 'hacking') : null;
          if (cargoHack) {
            const m = Math.floor(cargoHack.timer / 60), s = Math.floor(cargoHack.timer % 60);
            rigPill.textContent = `🚢 ВЗЛОМ КРЕЙТА КАРГО (${cargoHack.label}): ${m}:${String(s).padStart(2, '0')}`;
            rigPill.classList.remove('hidden');
          } else if (cargoShip.active) {
            const unl = cargoShip.crates.filter((c) => c.state === 'unlocked').length;
            const rem = cargoShip.crates.filter((c) => c.state !== 'looted').length;
            if (cargoShip.state === 'docked') {
              const dm = Math.floor(cargoShip.dockTimer / 60), ds = Math.floor(cargoShip.dockTimer % 60);
              rigPill.textContent = `⚓ КАРГО ПРИШВАРТОВАН В ПОРТУ • Отплытие: ${dm}:${String(ds).padStart(2, '0')} • Крейтов: ${rem}/4 • КАРТА [M]`;
            } else if (cargoShip.state === 'approaching') {
              rigPill.textContent = `🚢 КАРГО ЗАХОДИТ В ПОРТ • Крейтов: ${rem}/4 • КАРТА [M]`;
            } else {
              rigPill.textContent = `🚢 КАРГО В МОРЕ • Крейтов: ${rem}/4${unl ? ` (${unl} открыто!)` : ' (по 3:00)'} • КАРТА [M]`;
            }
            rigPill.classList.remove('hidden');
          } else if (patrolHeli.active) {
            rigPill.textContent = patrolHeli.state === 'crashing'
              ? '🔥🚁 ПАТРУЛЬНЫЙ ВЕРТОЛЁТ ПАДАЕТ — СМОТРИТЕ КАРТУ [M]!'
              : `🚁 ПАТРУЛЬНЫЙ ВЕРТОЛЁТ НАД ОСТРОВОМ • HP ${patrolHeli.hp}/${patrolHeli.maxHp} • КАРТА [M]`;
            rigPill.classList.remove('hidden');
          } else if (activeHc) {
            rigPill.textContent = activeHc.burningT > 0
              ? `🔥🚁 КРУШЕНИЕ ВЕРТОЛЁТА (4 ЯЩИКА • огонь ${Math.ceil(activeHc.burningT)}с) — КАРТА [M]`
              : '🚁 ЭЛИТНЫЕ ЯЩИКИ ВЕРТОЛЁТА ОСТЫЛИ — ЗАБИРАЙТЕ ЛУТ [M]!';
            rigPill.classList.remove('hidden');
          } else if (oilRigLockedCrate && oilRigLockedCrate.state === 'hacking') {
            const m = Math.floor(oilRigLockedCrate.timer / 60), s = Math.floor(oilRigLockedCrate.timer % 60);
            rigPill.textContent = `🛢️ ВЗЛОМ ЯЩИКА НЕФТЯНКИ: ${m}:${String(s).padStart(2, '0')}`;
            rigPill.classList.remove('hidden');
          } else if (oilRigLockedCrate && oilRigLockedCrate.state === 'unlocked') {
            rigPill.textContent = '🔓 ЯЩИК НЕФТЯНКИ РАЗБЛОКИРОВАН!';
            rigPill.classList.remove('hidden');
          } else if (airdropPlane.active) {
            rigPill.textContent = '✈️ САМОЛЁТ СБРАСЫВАЕТ АИРДРОП — СМОТРИТЕ НЕБО И КАРТУ [M]!';
            rigPill.classList.remove('hidden');
          } else if (activeAd) {
            rigPill.textContent = activeAd.landed ? '🪂 АИРДРОП НА ОСТРОВЕ — ОТМЕЧЕН НА КАРТЕ [M]!' : '🪂 АИРДРОП СПУСКАЕТСЯ НА ПАРАШЮТЕ — КАРТА [M]!';
            rigPill.classList.remove('hidden');
          } else rigPill.classList.add('hidden');
        }
        updateHUD();
        if (state.mapOpen) drawIslandMapCanvas();
      }

      // Broadcast Live Position + Visible Armor to Server (12Hz)
      posSyncAcc += dt;
      if (posSyncAcc >= 0.085) {
        posSyncAcc = 0;
        const myTeam = state.teamId ? teams[state.teamId] : null;
        pub('pos', {
          id: myId, name: save.name, skin: save.skin,
          teamId: state.teamId, teamTag: myTeam ? myTeam.tag : '',
          x: +state.pos.x.toFixed(2), y: +state.pos.y.toFixed(2), z: +state.pos.z.toFixed(2),
          yaw: +state.yaw.toFixed(2), hp: Math.round(state.hp), alive: true,
          w: item ? item.id : 'rock', ar: getArmorNetSummary(), mv: vl > 0.5
        });
      }
    } else {
      const a = now * 0.00010;
      camera.position.set(Math.cos(a) * 175, 58, Math.sin(a) * 175 - 45);
      camera.lookAt(0, 14, -45);
    }

    // UPDATE HOSTILE NPC SCIENTISTS AI (PATROL RADTOWNS + STRICT 3D WALL/TERRAIN LINE-OF-SIGHT!)
    const _sciPos = new THREE.Vector3();
    for (const sc of scientists) {
      if (!sc.alive) {
        sc.respawnT -= dt;
        if (sc.respawnT <= 0) {
          sc.alive = true; sc.hp = sc.maxHp;
          sc.x = sc.homeX + (Math.random() - 0.5) * 10;
          sc.z = sc.homeZ + (Math.random() - 0.5) * 10;
          sc.y = sc.deckY !== undefined ? sc.deckY : getTerrainHeight(sc.x, sc.z);
          if (sc.mesh) { sc.mesh.position.set(sc.x, sc.y, sc.z); sc.mesh.visible = true; }
        }
        continue;
      }
      const distToMe = state.phase === 'playing' ? Math.hypot(state.pos.x - sc.x, state.pos.z - sc.z) : 999;
      const detectR = sc.isHeavy ? 48 : 38;
      const inRange = state.phase === 'playing' && distToMe < detectR && Math.abs(state.pos.y - sc.y) < 18 && !isInSafeZone(state.pos.x, state.pos.z);
      const canSeeMe = inRange && hasLineOfSight(sc.x, sc.y + 1.52, sc.z, state.pos.x, state.pos.y + 1.35, state.pos.z);
      let wantAnim = 'idle';

      if (canSeeMe) {
        const dx = state.pos.x - sc.x, dz = state.pos.z - sc.z;
        sc.yaw = Math.atan2(-dx, -dz);
        if (distToMe > (sc.isHeavy ? 15 : 18)) {
          const spd = sc.isHeavy ? 3.9 : 4.2;
          sc.x += (dx / distToMe) * spd * dt;
          sc.z += (dz / distToMe) * spd * dt;
          wantAnim = 'run';
        }
        sc.shootCd -= dt;
        if (sc.shootCd <= 0) {
          if (sc.isHeavy) {
            // Heavy Armored Scientist fires heavy 5-round M249 LMG bursts with higher accuracy & 17 dmg!
            sc.shootCd = sc.burstLeft > 0 ? 0.13 : (1.15 + Math.random() * 0.55);
            sc.burstLeft = sc.burstLeft > 0 ? sc.burstLeft - 1 : 4;
          } else {
            sc.shootCd = sc.burstLeft > 0 ? 0.16 : (1.35 + Math.random() * 0.7);
            sc.burstLeft = sc.burstLeft > 0 ? sc.burstLeft - 1 : 2;
          }
          const ox = sc.x, oy = sc.y + 1.52, oz = sc.z;
          const spr = sc.isHeavy ? 1.05 : 1.4;
          const ex = state.pos.x + (Math.random() - 0.5) * spr;
          const ey = state.pos.y + 1.1 + (Math.random() - 0.5) * 0.75;
          const ez = state.pos.z + (Math.random() - 0.5) * spr;
          spawnTracer(ox, oy, oz, ex, ey, ez);
          sfx.shoot(sc.isHeavy ? 'ak47' : 'mp9', distToMe);
          // Hit chance scales with distance (Heavy Scientists are deadlier with their M249!)
          const hitProb = sc.isHeavy ? Math.max(0.28, 0.74 - distToMe * 0.011) : Math.max(0.22, 0.65 - distToMe * 0.012);
          if (Math.random() < hitProb) {
            takeLocalDamage(sc.isHeavy ? 17 : 11, sc.isHeavy ? `💀 Тяжёлый Учёный (${sc.mon})` : `Учёный (${sc.mon})`, 'bullet');
          }
        }
      } else {
        // Patrol slowly around home Radtown / Oil Rig deck!
        sc.patrolAng += dt * 0.25;
        const pr = sc.patrolR || 14;
        const tx = sc.homeX + Math.cos(sc.patrolAng) * pr;
        const tz = sc.homeZ + Math.sin(sc.patrolAng) * pr;
        const dx = tx - sc.x, dz = tz - sc.z;
        const dl = Math.hypot(dx, dz);
        if (dl > 0.6) {
          sc.x += (dx / dl) * 2.1 * dt;
          sc.z += (dz / dl) * 2.1 * dt;
          sc.yaw = Math.atan2(-dx, -dz);
          wantAnim = 'walk';
        }
      }
      // Keep Oil Rig scientists on their deck & block all scientists from clipping through walls!
      if (sc.deckY !== undefined) {
        const hd = Math.hypot(sc.x - sc.homeX, sc.z - sc.homeZ);
        const maxD = Math.max(10, (sc.patrolR || 8) + 2);
        if (hd > maxD) { sc.x = sc.homeX + ((sc.x - sc.homeX) / hd) * maxD; sc.z = sc.homeZ + ((sc.z - sc.homeZ) / hd) * maxD; }
      }
      sc.y = sc.deckY !== undefined ? sc.deckY : getTerrainHeight(sc.x, sc.z);
      _sciPos.set(sc.x, sc.y, sc.z);
      resolveWorldCollisions(_sciPos, 0.48);
      sc.x = _sciPos.x; sc.z = _sciPos.z;
      sc.y = sc.deckY !== undefined ? sc.deckY : getTerrainHeight(sc.x, sc.z);
      if (sc.mesh) {
        sc.mesh.position.set(sc.x, sc.y, sc.z);
        sc.mesh.rotation.y = sc.yaw;
        // Procedural smooth walking/running stride on Real Hazmat Suit Mixamo bones!
        const hb = sc.hazModel && sc.hazModel.userData && sc.hazModel.userData.hazBones;
        if (hb) {
          const moving = wantAnim === 'walk' || wantAnim === 'run';
          sc.walkPhase = (sc.walkPhase || 0) + dt * (wantAnim === 'run' ? 9.0 : (wantAnim === 'walk' ? 5.2 : 1.5));
          const amp = wantAnim === 'run' ? 0.55 : (wantAnim === 'walk' ? 0.34 : 0.02);
          const sw = Math.sin(sc.walkPhase) * amp;
          if (hb.bLUp) hb.bLUp.rotation.x = hb.lUpBaseX + sw;
          if (hb.bRUp) hb.bRUp.rotation.x = hb.rUpBaseX - sw;
          if (hb.bLLeg) hb.bLLeg.rotation.x = hb.lLegBaseX + (moving ? Math.max(0, -sw) * 0.7 : 0);
          if (hb.bRLeg) hb.bRLeg.rotation.x = hb.rLegBaseX + (moving ? Math.max(0, sw) * 0.7 : 0);
        } else if (sc.mixer && sc.actions) {
          if (wantAnim !== sc.curAnim && sc.actions[wantAnim] && sc.actions[sc.curAnim]) {
            sc.actions[sc.curAnim].fadeOut(0.18);
            sc.actions[wantAnim].reset().fadeIn(0.18).play();
            sc.curAnim = wantAnim;
          }
          sc.mixer.update(dt);
        }
      }
    }

    // Tick Keycard Security Doors (auto-close after 120s) + rotate keycard pickups!
    (keycardDoors || []).forEach((kd) => {
      if (kd.open) {
        kd.timer -= dt;
        if (kd.timer <= 0) {
          kd.open = false; kd.timer = 0;
          kd.doorPivot.rotation.y = 0;
          if (kd.doorCol.origMinY !== undefined) kd.doorCol.minY = kd.doorCol.origMinY;
          kd.ledMat.color.setHex(kd.baseColor);
        }
      }
    });
    for (const nd of resourceNodes) {
      if (nd.kind === 'keycard_pickup' && nd.alive && nd.mesh) nd.mesh.rotation.y += dt * 1.4;
    }
    if (oilRigLockedCrate && oilRigLockedCrate.state === 'cooldown') {
      oilRigLockedCrate.timer -= dt;
      if (oilRigLockedCrate.timer <= 0) {
        oilRigLockedCrate.state = 'locked';
        oilRigLockedCrate.timer = 300;
        if (oilRigLockedCrate.screenMat) oilRigLockedCrate.screenMat.color.setHex(0xef4444);
        if (oilRigLockedCrate.topLedMat) oilRigLockedCrate.topLedMat.color.setHex(0xef4444);
        pushChat('НЕФТЯНКА', '🛢️ На Нефтяной вышке обновился заблокированный ящик с военным лутом!', false);
      }
    } else if (oilRigLockedCrate && oilRigLockedCrate.state === 'hacking') {
      oilRigLockedCrate.timer -= dt;
      if (oilRigLockedCrate.topLedMat) {
        oilRigLockedCrate.topLedMat.color.setHex(Math.floor(now / 350) % 2 === 0 ? 0xf59e0b : 0x78350f);
      }
      if (oilRigLockedCrate.timer <= 0) {
        oilRigLockedCrate.state = 'unlocked';
        oilRigLockedCrate.timer = 0;
        oilRigLockedCrate.slots = rollOilRigCrateLoot();
        if (oilRigLockedCrate.screenMat) oilRigLockedCrate.screenMat.color.setHex(0x22c55e);
        if (oilRigLockedCrate.topLedMat) oilRigLockedCrate.topLedMat.color.setHex(0x22c55e);
        sfx.buy();
        addToast('🔓 ЯЩИК НЕФТЯНКИ РАЗБЛОКИРОВАН! Внутри редкие военные ганы!', 'green', 'mil_rifle_kit');
        pushChat('НЕФТЯНКА', '🔓 Заблокированный ящик на Нефтянке разблокирован!', false);
      }
    }
    if (cloudsGroup) cloudsGroup.rotation.y += dt * 0.0025;
    if (oilRigBeacon) oilRigBeacon.visible = Math.floor(now / 600) % 2 === 0;
    simulateElectricity(dt, now, sunEl);
    simulateFarming(dt, now);
    updateAutoTurrets(dt);
    updateAnimals(dt);
    updateDestructionAndExplosives(dt, now);
    updateAirdrops(dt, now);
    updatePatrolHeli(dt, now);
    updateCargoShip(dt, now);

    // Active Interactive Recycler Processing Tick (every 2.0s: grinds input[0..5] -> output[6..11]!)
    (recyclers || []).forEach((rec) => {
      if (!rec.on) return;
      if (rec.rollerMesh) rec.rollerMesh.rotation.x += dt * 8.0;
      rec.acc += dt;
      if (rec.acc < 2.0) return;
      rec.acc = 0;
      let srcIdx = -1;
      for (let i = 0; i < 6; i++) {
        if (rec.slots[i] && getRecycleYield(rec.slots[i].id)) { srcIdx = i; break; }
      }
      if (srcIdx < 0) {
        rec.on = false;
        if (rec.ledMat) rec.ledMat.color.setHex(0xf59e0b);
        if (state.invOpen && state.activeContainer?.obj === rec) renderInventoryUI();
        return;
      }
      const src = rec.slots[srcIdx];
      const yld = getRecycleYield(src.id);
      const batch = (ITEMS[src.id]?.cat === 'ammo' && ITEMS[src.id]?.ammoBase) ? Math.min(10, src.qty) : 1;
      src.qty -= batch;
      if (src.qty <= 0) rec.slots[srcIdx] = null;
      const outView = rec.slots.slice(6, 12);
      Object.entries(yld).forEach(([rk, rv]) => {
        addItemToList(outView, rk, rv * batch);
      });
      for (let i = 0; i < 6; i++) rec.slots[i + 6] = outView[i];
      if (Math.hypot(rec.x - state.pos.x, rec.z - state.pos.z) < 20) sfx.recycle();
      if (state.invOpen && state.activeContainer?.obj === rec) renderInventoryUI();
    });

    // Smoothly animate Remote Players
    Object.values(remotePlayers).forEach((rp) => {
      const k = 1 - Math.exp(-dt * 12);
      rp.x += (rp.tx - rp.x) * k; rp.y += (rp.ty - rp.y) * k; rp.z += (rp.tz - rp.z) * k;
      const dy = Math.atan2(Math.sin(rp.tyaw - rp.yaw), Math.cos(rp.tyaw - rp.yaw));
      rp.yaw += dy * k;
      if (rp.mesh) {
        rp.mesh.position.set(rp.x, rp.y, rp.z);
        rp.mesh.rotation.y = rp.yaw;
        if (rp.mixer && rp.actions) {
          const want = rp.moving ? 'run' : 'idle';
          if (want !== rp.curAnim && rp.actions[want] && rp.actions[rp.curAnim]) {
            rp.actions[rp.curAnim].fadeOut(0.18);
            rp.actions[want].reset().fadeIn(0.18).play();
            rp.curAnim = want;
          }
          rp.mixer.update(dt);
        }
      }
    });

    for (let i = activeFx.length - 1; i >= 0; i--) {
      const f = activeFx[i]; f.t += dt;
      if (f.t >= f.dur) { fxGroup.remove(f.mesh); activeFx.splice(i, 1); }
      else {
        if (f.grow) f.mesh.scale.setScalar(1 + (f.t / f.dur) * f.grow);
        if (f.mesh.material) f.mesh.material.opacity = Math.max(0, 1 - f.t / f.dur);
      }
    }

    // Render Live 3D Character Preview when Tab Inventory is open!
    if (state.invOpen) charPreview3D.render(dt);

    if (useBloomPost()) composer.render();
    else renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }

  connectGlobalServer();
  showMainMenu();
  requestAnimationFrame(tick);
})();
