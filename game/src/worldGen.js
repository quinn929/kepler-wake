// Procedural sector generator: stars, nebulae, celestial bodies, hazards, and warp gate.

import { COLORS, SECTORS } from './config.js';
import { SeededRNG } from './rng.js';

const BODY_ARCHETYPES = {
  ocean: {
    category: 'OCEANIC WORLD',
    colorA: '#0E4F73',
    colorB: '#38BDF8',
    glowColor: 'rgba(56, 189, 248, 0.45)',
    threat: 'LOW',
    rarity: 'COMMON',
    radiusRange: [44, 62],
  },
  terran: {
    category: 'TERRAN EXOPLANET',
    colorA: '#1E4D3B',
    colorB: '#52B788',
    glowColor: 'rgba(16, 185, 129, 0.42)',
    threat: 'LOW',
    rarity: 'COMMON',
    radiusRange: [46, 64],
  },
  gas: {
    category: 'GAS GIANT',
    colorA: '#6B3418',
    colorB: '#F59E0B',
    glowColor: 'rgba(245, 158, 11, 0.42)',
    threat: 'MODERATE',
    rarity: 'RARE',
    radiusRange: [64, 86],
  },
  volcanic: {
    category: 'VOLCANIC WORLD',
    colorA: '#3B0D16',
    colorB: '#F43F5E',
    glowColor: 'rgba(244, 63, 94, 0.45)',
    threat: 'HIGH',
    rarity: 'RARE',
    radiusRange: [40, 56],
  },
  ice: {
    category: 'CRYO-GLACIER',
    colorA: '#1E293B',
    colorB: '#BAE6FD',
    glowColor: 'rgba(186, 230, 253, 0.4)',
    threat: 'MODERATE',
    rarity: 'COMMON',
    radiusRange: [42, 58],
  },
  monolith: {
    category: 'ANOMALY: MONOLITH',
    colorA: '#1E1B4B',
    colorB: '#38BDF8',
    glowColor: 'rgba(56, 189, 248, 0.6)',
    threat: 'HIGH',
    rarity: 'RELIC',
    radiusRange: [30, 38],
  },
  derelict: {
    category: 'DERELICT STATION',
    colorA: '#334155',
    colorB: '#F59E0B',
    glowColor: 'rgba(245, 158, 11, 0.5)',
    threat: 'MODERATE',
    rarity: 'RELIC',
    radiusRange: [32, 40],
  },
};

const NAME_PREFIXES = ['KEPLER', 'CYGNUS', 'VELA', 'ORION', 'LYRA', 'DRACO', 'TETHYS', 'KRONOS', 'HYPERION', 'SOLARIS'];
const NAME_SUFFIXES = ['IV', 'VII', 'IX', 'PRIME', 'ALPHA', 'BETA', 'DELTA', 'ECHO', 'NODE', 'ARCHIVE'];

export function generateSector(sectorIndex = 1, seed = 1) {
  const cfg = SECTORS[Math.min(SECTORS.length - 1, Math.max(0, sectorIndex - 1))];
  const rng = new SeededRNG(seed + sectorIndex * 4099);

  // Parallax starfield
  const stars = [];
  for (let i = 0; i < 360; i++) {
    const layer = i < 200 ? 0.25 : i < 310 ? 0.55 : 0.88;
    const tintRoll = rng.next();
    let color = '#E2E8F0';
    if (tintRoll < 0.18) color = '#BAE6FD';
    else if (tintRoll < 0.3) color = '#FDE68A';
    else if (tintRoll < 0.36) color = '#FECDD3';
    stars.push({
      x: rng.range(-cfg.worldRadius * 1.4, cfg.worldRadius * 1.4),
      y: rng.range(-cfg.worldRadius * 1.4, cfg.worldRadius * 1.4),
      size: layer < 0.4 ? rng.range(0.8, 1.5) : rng.range(1.3, 2.5),
      alpha: rng.range(0.35, 0.95),
      parallax: layer,
      twinkleOffset: rng.range(0, Math.PI * 2),
      color,
    });
  }

  // Soft procedural nebula clouds
  const nebulae = [];
  for (let i = 0; i < 14; i++) {
    nebulae.push({
      x: rng.range(-cfg.worldRadius * 0.95, cfg.worldRadius * 0.95),
      y: rng.range(-cfg.worldRadius * 0.95, cfg.worldRadius * 0.95),
      radius: rng.range(420, 880),
      color: rng.pick(cfg.nebulaPalette),
      alpha: rng.range(0.18, 0.34),
      parallax: rng.range(0.35, 0.65),
    });
  }

  // Place celestial bodies with non-overlapping clearance
  const bodies = [];
  const typesPool =
    sectorIndex === 1
      ? ['ocean', 'terran', 'gas', 'ice', 'monolith', 'derelict', 'volcanic', 'ocean']
      : sectorIndex === 2
        ? ['volcanic', 'gas', 'monolith', 'derelict', 'ocean', 'ice', 'monolith', 'terran', 'volcanic']
        : ['monolith', 'derelict', 'volcanic', 'gas', 'monolith', 'ice', 'derelict', 'volcanic', 'ocean', 'monolith'];

  for (let i = 0; i < cfg.bodyCount; i++) {
    const type = typesPool[i % typesPool.length];
    const arch = BODY_ARCHETYPES[type];
    const radius = rng.range(arch.radiusRange[0], arch.radiusRange[1]);

    // First 3 bodies are placed closer to origin so initial exploration feels alive
    const minDist = i < 3 ? 280 : 520;
    const maxDist = i < 3 ? 760 : cfg.worldRadius * 0.86;

    let x = 0;
    let y = 0;
    for (let attempt = 0; attempt < 40; attempt++) {
      const ang = (i / cfg.bodyCount) * Math.PI * 2 + rng.range(-0.35, 0.35);
      const dist = rng.range(minDist, maxDist);
      x = Math.cos(ang) * dist;
      y = Math.sin(ang) * dist;
      const tooClose = bodies.some((b) => Math.hypot(b.x - x, b.y - y) < b.radius + radius + 240);
      if (!tooClose) break;
    }

    const prefix = rng.pick(NAME_PREFIXES);
    const suffix = rng.pick(NAME_SUFFIXES);
    const name =
      type === 'monolith'
        ? `MONOLITH-${rng.int(10, 99)}`
        : type === 'derelict'
          ? `STATION ${prefix}-${rng.int(1, 9)}`
          : `${prefix} ${suffix}`;

    const hasRing = type === 'gas' ? rng.chance(0.75) : type === 'ice' ? rng.chance(0.35) : false;
    const hasMoon = (type === 'ocean' || type === 'terran' || type === 'gas') && rng.chance(0.7);
    const moon = hasMoon
      ? {
          distance: radius + rng.range(24, 38),
          angle: rng.range(0, Math.PI * 2),
          speed: rng.range(0.35, 0.75),
          radius: rng.range(5.5, 9),
          color: type === 'gas' ? '#FDE68A' : '#CBD5E1',
        }
      : null;

    bodies.push({
      id: `body-${sectorIndex}-${i}`,
      name,
      type,
      category: arch.category,
      x,
      y,
      radius,
      orbitRadius: radius + 68,
      colorA: arch.colorA,
      colorB: arch.colorB,
      glowColor: arch.glowColor,
      hasRing,
      ringTilt: rng.range(-0.42, 0.42),
      moon,
      threat: arch.threat,
      rarity: arch.rarity,
      textureSeed: rng.int(1, 99999),
      discovered: i < 2, // 2 nearby bodies start on passive sensors; others revealed by radar ping
      visited: false,
      pingGlow: 0,
      sprite: null, // lazily pre-baked by SpaceRenderer
    });
  }

  // Place Warp Gate
  const gateAng = rng.range(0.2, Math.PI * 2 - 0.2);
  const gateDist = Math.min(cfg.worldRadius * 0.72, 1150 + sectorIndex * 220);
  let gx = Math.cos(gateAng) * gateDist;
  let gy = Math.sin(gateAng) * gateDist;
  for (let attempt = 0; attempt < 25; attempt++) {
    const overlap = bodies.some((b) => Math.hypot(b.x - gx, b.y - gy) < b.orbitRadius + 160);
    if (!overlap) break;
    const a = gateAng + attempt * 0.25;
    gx = Math.cos(a) * gateDist;
    gy = Math.sin(a) * gateDist;
  }

  const warpGate = {
    x: gx,
    y: gy,
    radius: 44,
    orbitRadius: 112,
    discovered: true,
    active: false,
    rotation: 0,
  };

  // Hazards: asteroid clusters & radiation clouds
  const hazards = [];
  for (let i = 0; i < cfg.asteroidCount; i++) {
    let hx = 0;
    let hy = 0;
    for (let a = 0; a < 20; a++) {
      const ang = rng.range(0, Math.PI * 2);
      const dist = rng.range(240, cfg.worldRadius * 0.9);
      hx = Math.cos(ang) * dist;
      hy = Math.sin(ang) * dist;
      const nearBody = bodies.some((b) => Math.hypot(b.x - hx, b.y - hy) < b.orbitRadius + 75);
      const nearGate = Math.hypot(warpGate.x - hx, warpGate.y - hy) < warpGate.orbitRadius + 80;
      if (!nearBody && !nearGate) break;
    }
    const r = rng.range(16, 30);
    const verts = [];
    const count = rng.int(7, 10);
    for (let v = 0; v < count; v++) {
      const va = (v / count) * Math.PI * 2;
      const vr = r * rng.range(0.68, 1.12);
      verts.push({ x: Math.cos(va) * vr, y: Math.sin(va) * vr });
    }
    hazards.push({
      id: `ast-${i}`,
      kind: 'asteroid',
      x: hx,
      y: hy,
      radius: r,
      verts,
      rot: rng.range(0, Math.PI * 2),
      rotSpeed: rng.range(-0.45, 0.45),
      color: COLORS.coral,
      discovered: true,
    });
  }

  for (let i = 0; i < cfg.radiationCount; i++) {
    const ang = rng.range(0, Math.PI * 2);
    const dist = rng.range(420, cfg.worldRadius * 0.82);
    hazards.push({
      id: `rad-${i}`,
      kind: 'radiation',
      x: Math.cos(ang) * dist,
      y: Math.sin(ang) * dist,
      radius: rng.range(110, 165),
      pulseOffset: rng.range(0, Math.PI * 2),
      discovered: false,
    });
  }

  // Central Star for solar energy recharge & thermal risk/reward
  const starPalette =
    sectorIndex === 1
      ? { colorA: '#FEF08A', colorB: '#F59E0B', name: 'KEPLER-A (G2V)' }
      : sectorIndex === 2
        ? { colorA: '#FDE68A', colorB: '#F43F5E', name: 'CYGNUS-X (K4III)' }
        : { colorA: '#E0E7FF', colorB: '#38BDF8', name: 'VELA PULSAR (PSR)' };

  const star = {
    x: -220,
    y: -180,
    radius: 68,
    coronaRadius: 195,
    colorA: starPalette.colorA,
    colorB: starPalette.colorB,
    name: starPalette.name,
  };

  return {
    star,
    bodies,
    hazards,
    warpGate,
    nebulae,
    stars,
    worldRadius: cfg.worldRadius,
  };
}
