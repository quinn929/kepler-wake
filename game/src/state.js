// Single source of truth for KEPLER WAKE game state, upgrades, and discovery log.

import { SECTORS, SHIP_BASE, UPGRADES } from './config.js';
import { SeededRNG } from './rng.js';
import { generateSector } from './worldGen.js';

export function getUpgradeStats(state) {
  const { engine, radar, armor, refinery } = state.upgrades;
  return {
    thrustAccel: SHIP_BASE.thrustAccel * (1 + (engine - 1) * 0.18),
    maxSpeed: SHIP_BASE.maxSpeed * (1 + (engine - 1) * 0.1),
    fuelBurnPerSec: SHIP_BASE.fuelBurnPerSec * Math.pow(0.88, engine - 1),
    maxFuel: SHIP_BASE.maxFuel + (engine - 1) * 15,

    pingRadius: SHIP_BASE.pingRadius * (1 + (radar - 1) * 0.22),
    pingCost: Math.max(4, Math.round(SHIP_BASE.pingCost * Math.pow(0.85, radar - 1))),
    scanBonus: (radar - 1) * 0.08,

    maxHull: SHIP_BASE.maxHull + (armor - 1) * 25,
    damageMult: Math.pow(0.82, armor - 1),

    yieldMult: 1 + (refinery - 1) * 0.25,
    energyRegenMult: 1 + (refinery - 1) * 0.25,
  };
}

export function createInitialState(seed = 1) {
  const sectorIndex = 1;
  const sector = generateSector(sectorIndex, seed);
  const state = {
    mode: 'title', // 'title' | 'explore' | 'encounter' | 'upgrades' | 'gameover' | 'victory'
    seed: Number(seed) || 1,
    rng: new SeededRNG((Number(seed) || 1) + 777),
    sectorIndex,
    sectorConfig: SECTORS[0],
    sector,
    sectorTimeLeft: SECTORS[0].timeLimitSeconds,
    revealedTargetId: null,
    time: 0,
    score: 0,
    ship: {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 4,
      thrusting: false,
      damping: false,
      fuel: SHIP_BASE.maxFuel,
      maxFuel: SHIP_BASE.maxFuel,
      hull: SHIP_BASE.maxHull,
      maxHull: SHIP_BASE.maxHull,
      energy: SHIP_BASE.maxEnergy,
      maxEnergy: SHIP_BASE.maxEnergy,
      waypoint: null,
      trail: [],
      laserTarget: null,
      inOrbitBody: null,
      nearWarpGate: false,
    },
    resources: {
      alloys: 24,
      samples: 1,
    },
    upgrades: {
      engine: 1,
      radar: 1,
      armor: 1,
      refinery: 1,
    },
    chartedCount: 0,
    activeEncounter: null,
    discoveryLog: [],
    pings: [],
    particles: [],
    camera: {
      x: 0,
      y: 0,
      zoom: 1,
      shake: 0,
    },
    toast: null,
  };

  addLogEntry(state, {
    name: 'USV KEPLER-IV',
    category: 'TELEMETRY',
    rarity: 'COMMON',
    coords: '000.0 / 000.0',
    detail: 'Entered Rim Belt. Active sonar online — press SPACE to ping hidden signals.',
  });

  return state;
}

export function formatMissionTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function addLogEntry(state, entry) {
  state.discoveryLog.unshift({
    id: `${Date.now()}-${state.discoveryLog.length}`,
    timeStr: entry.timeStr || formatMissionTime(state.time),
    sector: entry.sector || state.sectorConfig.code,
    coords: entry.coords || `${Math.round(state.ship.x)} / ${Math.round(state.ship.y)}`,
    name: entry.name,
    category: entry.category || 'ANOMALY',
    rarity: entry.rarity || 'COMMON', // 'COMMON' | 'RARE' | 'RELIC' | 'HAZARD'
    detail: entry.detail,
  });
  if (state.discoveryLog.length > 40) {
    state.discoveryLog.length = 40;
  }
}

export function canAffordUpgrade(state, key) {
  const spec = UPGRADES[key];
  const lvl = state.upgrades[key];
  if (!spec || lvl >= spec.maxLevel) return false;
  const cost = spec.costs[lvl];
  return state.resources.alloys >= cost.alloys && state.resources.samples >= cost.samples;
}

export function applyUpgrade(state, key) {
  if (!canAffordUpgrade(state, key)) return false;
  const spec = UPGRADES[key];
  const lvl = state.upgrades[key];
  const cost = spec.costs[lvl];
  state.resources.alloys -= cost.alloys;
  state.resources.samples -= cost.samples;
  state.upgrades[key] += 1;

  const stats = getUpgradeStats(state);
  const fuelGain = stats.maxFuel - state.ship.maxFuel;
  const hullGain = stats.maxHull - state.ship.maxHull;
  state.ship.maxFuel = stats.maxFuel;
  state.ship.maxHull = stats.maxHull;
  if (fuelGain > 0) state.ship.fuel = Math.min(state.ship.maxFuel, state.ship.fuel + fuelGain);
  if (hullGain > 0) state.ship.hull = Math.min(state.ship.maxHull, state.ship.hull + hullGain);

  addLogEntry(state, {
    name: `${spec.name} MK.${state.upgrades[key]}`,
    category: 'ENGINEERING',
    rarity: 'RARE',
    detail: `Module calibrated: ${spec.summary}.`,
  });
  return true;
}

export function computeRouteTelemetry(ship, target, stats) {
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy);
  const estSeconds = dist / Math.max(80, stats.maxSpeed * 0.72);
  const estFuel = (dist / Math.max(80, stats.thrustAccel)) * stats.fuelBurnPerSec;
  return {
    dist: Math.round(dist),
    estSeconds: Math.max(1, Math.round(estSeconds)),
    estFuel: Number(estFuel.toFixed(1)),
  };
}

export function advanceToNextSector(state) {
  const nextIndex = state.sectorIndex + 1;
  if (nextIndex > SECTORS.length) {
    state.mode = 'victory';
    return;
  }
  state.sectorIndex = nextIndex;
  state.sectorConfig = SECTORS[nextIndex - 1];
  state.sector = generateSector(nextIndex, state.seed + nextIndex * 101);
  state.sectorTimeLeft = state.sectorConfig.timeLimitSeconds;
  state.revealedTargetId = null;
  state.chartedCount = 0;
  state.ship.x = 0;
  state.ship.y = 0;
  state.ship.vx = 0;
  state.ship.vy = 0;
  state.ship.waypoint = null;
  state.ship.trail = [];
  state.ship.inOrbitBody = null;
  state.ship.nearWarpGate = false;
  state.pings = [];
  state.particles = [];
  state.camera.x = 0;
  state.camera.y = 0;
  state.score += 500;

  addLogEntry(state, {
    name: `WARP: ${state.sectorConfig.name}`,
    category: 'SECTOR JUMP',
    rarity: 'RELIC',
    coords: '000.0 / 000.0',
    detail: `Arrived in ${state.sectorConfig.code}. Chart ${state.sectorConfig.requiredSignals} signals to unlock next gate.`,
  });
}
