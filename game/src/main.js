// Entry coordinator for KEPLER WAKE: state machine, game loop, and deterministic ?shot= showcase states.

import { sound } from './audio.js';
import { COLORS, VIEWPORT } from './config.js';
import { createEncounter } from './encounters.js';
import { HudController } from './hud.js';
import { InputManager } from './input.js';
import { ModalController } from './modals.js';
import { triggerPing, updatePhysics } from './physics.js';
import { SpaceRenderer } from './renderer.js';
import { addLogEntry, advanceToNextSector, createInitialState } from './state.js';

const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get('seed') || 1) || 1;
const shotParam = params.get('shot'); // 'title' | 'explore' | 'encounter' | 'upgrades' | null

const canvas = document.getElementById('space-canvas');
canvas.width = VIEWPORT.width;
canvas.height = VIEWPORT.height;

let state = createInitialState(seedParam);
const renderer = new SpaceRenderer(canvas);
const hud = new HudController();

function startNewGame(seed = seedParam) {
  state = createInitialState(seed);
  state.mode = 'explore';
  sound.init();
  sound.playSelect();
  modals.sync(state);
}

const modals = new ModalController({
  onLaunch: () => {
    state.mode = 'explore';
    sound.init();
    sound.playSelect();
    triggerPing(state, sound);
    modals.sync(state);
  },
  onCloseEncounter: () => {
    state.activeEncounter = null;
    state.mode = 'explore';
    sound.playSelect();
    modals.sync(state);
  },
  onChoiceResolved: (result) => {
    if (result.success) sound.playDiscovery();
    else sound.playDamage();
    hud.update(state);
  },
  onCloseUpgrades: () => {
    state.mode = 'explore';
    sound.playSelect();
    modals.sync(state);
  },
  onUpgradeApplied: () => {
    sound.playDiscovery();
    hud.update(state);
  },
  onRepairHull: () => {
    if (state.resources.alloys >= 10 && state.ship.hull < state.ship.maxHull) {
      state.resources.alloys -= 10;
      state.ship.hull = Math.min(state.ship.maxHull, state.ship.hull + 25);
      sound.playSelect();
      modals.sync(state);
      hud.update(state);
    }
  },
  onRestart: () => startNewGame(seedParam),
});

// Top HUD buttons
document.getElementById('btn-hud-ping')?.addEventListener('click', () => {
  if (state.mode === 'explore') {
    sound.init();
    triggerPing(state, sound);
  }
});

document.getElementById('btn-hud-upgrades')?.addEventListener('click', () => {
  if (state.mode === 'explore') {
    sound.init();
    sound.playSelect();
    state.mode = 'upgrades';
    modals.sync(state);
  } else if (state.mode === 'upgrades') {
    state.mode = 'explore';
    modals.sync(state);
  }
});

document.getElementById('btn-hud-mute')?.addEventListener('click', (e) => {
  sound.init();
  const next = !sound.isMuted();
  sound.setMuted(next);
  e.currentTarget.textContent = next ? 'AUDIO: OFF' : 'AUDIO: ON';
});

const input = new InputManager(canvas, {
  onPing: () => {
    if (state.mode === 'explore') {
      sound.init();
      triggerPing(state, sound);
    }
  },
  onInteract: () => {
    if (state.mode !== 'explore') return;
    sound.init();
    if (state.ship.nearWarpGate && state.sector.warpGate.active) {
      sound.playWarp();
      advanceToNextSector(state);
      modals.sync(state);
      return;
    }
    if (state.ship.inOrbitBody) {
      sound.playSelect();
      state.activeEncounter = createEncounter(state.ship.inOrbitBody, state);
      state.mode = 'encounter';
      modals.sync(state);
    }
  },
  onToggleUpgrades: () => {
    if (state.mode === 'explore') {
      sound.init();
      sound.playSelect();
      state.mode = 'upgrades';
      modals.sync(state);
    } else if (state.mode === 'upgrades') {
      sound.playSelect();
      state.mode = 'explore';
      modals.sync(state);
    }
  },
  onEmergencyCrack: () => {
    if (state.mode !== 'explore') return;
    if (state.ship.hull > 20 && state.ship.fuel < state.ship.maxFuel) {
      state.ship.hull -= 15;
      state.ship.fuel = Math.min(state.ship.maxFuel, state.ship.fuel + 30);
      sound.playDamage();
      state.toast = { text: 'EMERGENCY CRACK: -15 HULL / +30 FUEL', color: COLORS.amber, ttl: 2.2 };
    }
  },
  onToggleMute: () => {
    const next = !sound.isMuted();
    sound.setMuted(next);
    const btn = document.getElementById('btn-hud-mute');
    if (btn) btn.textContent = next ? 'AUDIO: OFF' : 'AUDIO: ON';
  },
  onEscape: () => {
    if (state.mode === 'encounter') {
      state.activeEncounter = null;
      state.mode = 'explore';
      modals.sync(state);
    } else if (state.mode === 'upgrades') {
      state.mode = 'explore';
      modals.sync(state);
    }
  },
  onCanvasClick: (sx, sy) => {
    if (state.mode !== 'explore') return;
    sound.init();
    const zoom = state.camera.zoom || 1;
    const wx = state.camera.x + (sx - canvas.width / 2) / zoom;
    const wy = state.camera.y + (sy - canvas.height / 2) / zoom;
    state.ship.waypoint = { x: wx, y: wy };
    sound.playHover();
  },
});

function applyShowcaseShot(shot) {
  if (!shot) return;
  if (shot === 'title') {
    state.mode = 'title';
    state.time = 2.4;
  } else if (shot === 'explore') {
    state.mode = 'explore';
    state.time = 48.5;
    state.sectorTimeLeft = 172;
    state.chartedCount = 2;
    state.ship.x = -130;
    state.ship.y = 45;
    state.ship.vx = 115;
    state.ship.vy = -42;
    state.ship.angle = Math.atan2(-42, 115);
    state.ship.thrusting = true;
    state.ship.fuel = 78;
    state.ship.hull = 92;
    state.ship.energy = 64;
    state.ship.waypoint = { x: 460, y: 85 };
    state.resources = { alloys: 46, samples: 3 };
    state.camera.x = 115;
    state.camera.y = -25;
    state.camera.zoom = 0.88;

    // Frame the Central Star in the upper-left vista
    state.sector.star.x = -290;
    state.sector.star.y = -185;

    // Position 3 iconic bodies + warp gate in clear view on the right/upper right
    const b0 = state.sector.bodies[0];
    b0.type = 'ocean';
    b0.name = 'KEPLER IV';
    b0.category = 'OCEANIC WORLD';
    b0.x = 240;
    b0.y = -145;
    b0.radius = 58;
    b0.orbitRadius = 122;
    b0.hasRing = true;
    b0.ringTilt = -0.25;
    b0.moon = { distance: 92, angle: -0.65, speed: 0.45, radius: 7.5, color: '#E2E8F0' };
    b0.discovered = true;
    b0.visited = true;
    b0.sprite = null;

    const b1 = state.sector.bodies[1];
    b1.type = 'monolith';
    b1.name = 'MONOLITH-47';
    b1.category = 'ANOMALY: MONOLITH';
    b1.rarity = 'RELIC';
    b1.x = 460;
    b1.y = 85;
    b1.radius = 36;
    b1.orbitRadius = 104;
    b1.discovered = true;
    b1.pingGlow = 2.2;
    b1.sprite = null;
    state.revealedTargetId = b1.id;

    state.sector.warpGate.x = 140;
    state.sector.warpGate.y = 185;
    state.sector.warpGate.active = false;

    // Ensure one radiation zone is visible in frame
    const rad = state.sector.hazards.find((h) => h.kind === 'radiation');
    if (rad) {
      rad.x = -20;
      rad.y = -195;
      rad.radius = 95;
      rad.discovered = true;
    }

    for (let i = 18; i >= 0; i--) {
      state.ship.trail.push({
        x: state.ship.x - i * 8.5,
        y: state.ship.y + i * 3.1,
      });
    }
    state.pings.push({
      x: state.ship.x,
      y: state.ship.y,
      radius: 260,
      maxRadius: 520,
      alpha: 0.68,
    });
    addLogEntry(state, {
      timeStr: '00:42',
      name: 'MONOLITH-47',
      category: 'ANOMALY: MONOLITH',
      rarity: 'RELIC',
      coords: '460 / 85',
      detail: 'Sub-space harmonic echo locked on phased sonar.',
    });
    addLogEntry(state, {
      timeStr: '00:28',
      name: 'KEPLER IV',
      category: 'OCEANIC WORLD',
      rarity: 'COMMON',
      coords: '240 / -130',
      detail: 'Bathyscaphe probe recovered +22 ALLOYS & +2 SAMPLES.',
    });
  } else if (shot === 'encounter') {
    state.mode = 'encounter';
    state.time = 64.0;
    state.sectorTimeLeft = 158;
    state.chartedCount = 2;
    state.ship.fuel = 74;
    state.ship.hull = 88;
    state.ship.energy = 82;
    state.resources = { alloys: 52, samples: 3 };

    const target = state.sector.bodies[0];
    target.type = 'monolith';
    target.name = 'MONOLITH-47';
    target.category = 'ANOMALY: MONOLITH';
    target.rarity = 'RELIC';
    target.threat = 'HIGH';
    target.x = 0;
    target.y = 0;
    target.radius = 58;
    target.orbitRadius = 135;
    target.discovered = true;
    target.sprite = null;

    state.ship.x = -125;
    state.ship.y = 55;
    state.ship.angle = Math.atan2(-55, 125);
    state.camera.x = 185;
    state.camera.y = 10;
    state.camera.zoom = 1.45;
    state.activeEncounter = createEncounter(target, state);
    addLogEntry(state, {
      timeStr: '00:54',
      name: 'MONOLITH-47',
      category: 'ANOMALY: MONOLITH',
      rarity: 'RELIC',
      coords: '460 / 85',
      detail: 'Entered gravity ring — awaiting orbital scan protocol.',
    });
    addLogEntry(state, {
      timeStr: '00:28',
      name: 'KEPLER IV',
      category: 'OCEANIC WORLD',
      rarity: 'COMMON',
      coords: '240 / -145',
      detail: 'Bathyscaphe probe recovered +22 ALLOYS & +2 SAMPLES.',
    });
  } else if (shot === 'upgrades') {
    state.mode = 'upgrades';
    state.time = 112.0;
    state.chartedCount = 3;
    state.ship.fuel = 86;
    state.ship.maxFuel = 115;
    state.ship.hull = 95;
    state.ship.maxHull = 125;
    state.ship.energy = 90;
    state.resources = { alloys: 64, samples: 4 };
    state.upgrades = { engine: 2, radar: 3, armor: 2, refinery: 1 };
    addLogEntry(state, {
      timeStr: '01:44',
      name: 'STATION CYGNUS-4',
      category: 'DERELICT STATION',
      rarity: 'RELIC',
      coords: '-640 / 410',
      detail: 'Breached Cargo Bay 02: +26 ALLOYS, +1 SAMPLE, +15 HULL.',
    });
    addLogEntry(state, {
      timeStr: '01:12',
      name: 'VELA PRIME',
      category: 'GAS GIANT',
      rarity: 'RARE',
      coords: '820 / -310',
      detail: 'Hydrogen ram-skim completed: +28 FUEL, +8 ALLOYS.',
    });
    addLogEntry(state, {
      timeStr: '00:49',
      name: 'MONOLITH-47',
      category: 'ANOMALY: MONOLITH',
      rarity: 'RELIC',
      coords: '460 / 85',
      detail: 'Harmonic handshake decoded precursor star-chart coordinates.',
    });
  }
}

applyShowcaseShot(shotParam);
modals.sync(state);
hud.update(state);

let lastTs = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTs) / 1000);
  lastTs = now;

  if (!shotParam) {
    state.time += dt;
    if (state.mode === 'explore') {
      updatePhysics(state, input.keys, dt, sound);
      if (state.mode !== 'explore') modals.sync(state);
    }
  } else if (shotParam === 'title') {
    state.time += dt * 0.4;
  }

  renderer.render(state);
  hud.update(state);
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
