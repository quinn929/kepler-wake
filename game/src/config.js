// Global constants, palette, ship baselines, sector configs, and upgrade tables for KEPLER WAKE.

export const VIEWPORT = {
  width: 1280,
  height: 720,
};

export const COLORS = {
  bg: '#060A14',
  bgDeep: '#03060C',
  nebulaCyan: '#0D3B4C',
  nebulaAmber: '#4A2511',
  nebulaIndigo: '#1A1B41',
  cyan: '#38BDF8',
  amber: '#F59E0B',
  coral: '#F43F5E',
  emerald: '#10B981',
  violet: '#A78BFA',
  text: '#E2E8F0',
  textDim: '#94A3B8',
  panelBg: 'rgba(8, 14, 28, 0.80)',
  panelBorder: 'rgba(56, 189, 248, 0.28)',
};

export const SHIP_BASE = {
  maxFuel: 100,
  maxHull: 100,
  maxEnergy: 100,
  thrustAccel: 260,
  maxSpeed: 290,
  drag: 0.992,
  damperDrag: 0.91,
  fuelBurnPerSec: 3.4,
  damperEnergyPerSec: 5.0,
  energyRegenIdle: 7.5,
  energyRegenMove: 2.2,
  pingCost: 10,
  pingRadius: 520,
  pingDuration: 1.35,
  collisionRadius: 14,
};

export const SECTORS = [
  {
    index: 1,
    code: 'SEC-01',
    name: 'RIM BELT',
    subtitle: 'Outer Kepler Debris & Cartography Frontier',
    requiredSignals: 4,
    timeLimitSeconds: 240,
    worldRadius: 2100,
    bodyCount: 8,
    asteroidCount: 16,
    radiationCount: 2,
    nebulaPalette: ['#0D3B4C', '#1A1B41', '#0B2942'],
  },
  {
    index: 2,
    code: 'SEC-02',
    name: 'CRIMSON NEBULA',
    subtitle: 'Ionized Dust Clouds & Ancient Relay Ruins',
    requiredSignals: 5,
    timeLimitSeconds: 210,
    worldRadius: 2400,
    bodyCount: 9,
    asteroidCount: 22,
    radiationCount: 4,
    nebulaPalette: ['#4A2511', '#1A1B41', '#3B1424'],
  },
  {
    index: 3,
    code: 'SEC-03',
    name: 'SINGULARITY GRAVEYARD',
    subtitle: 'Collapsed Star Remnants & Precursor Vaults',
    requiredSignals: 6,
    timeLimitSeconds: 180,
    worldRadius: 2700,
    bodyCount: 10,
    asteroidCount: 28,
    radiationCount: 6,
    nebulaPalette: ['#1A1B41', '#0D3B4C', '#2E1047'],
  },
];

export const UPGRADES = {
  engine: {
    key: 'engine',
    name: 'ION THRUSTERS',
    nodeLabel: 'ENG-01',
    maxLevel: 4,
    summary: '+18% thrust, -12% fuel burn & +15 max fuel/lvl',
    costs: [
      null,
      { alloys: 20, samples: 0 },
      { alloys: 35, samples: 1 },
      { alloys: 55, samples: 2 },
    ],
  },
  radar: {
    key: 'radar',
    name: 'PHASED SONAR',
    nodeLabel: 'RAD-02',
    maxLevel: 4,
    summary: '+22% ping range, -15% EN cost & +8% scan success',
    costs: [
      null,
      { alloys: 15, samples: 1 },
      { alloys: 30, samples: 2 },
      { alloys: 50, samples: 3 },
    ],
  },
  armor: {
    key: 'armor',
    name: 'COMPOSITE HULL',
    nodeLabel: 'ARM-03',
    maxLevel: 4,
    summary: '+25 max hull & -18% hazard/landing damage/lvl',
    costs: [
      null,
      { alloys: 22, samples: 0 },
      { alloys: 40, samples: 1 },
      { alloys: 60, samples: 2 },
    ],
  },
  refinery: {
    key: 'refinery',
    name: 'FLUX REFINERY',
    nodeLabel: 'REF-04',
    maxLevel: 4,
    summary: '+25% alloy/sample yield & +25% idle energy regen',
    costs: [
      null,
      { alloys: 18, samples: 1 },
      { alloys: 32, samples: 2 },
      { alloys: 52, samples: 3 },
    ],
  },
};
