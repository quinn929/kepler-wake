// Orbital encounter generator and risk/reward choice resolver.

import { COLORS } from './config.js';
import { addLogEntry, getUpgradeStats } from './state.js';

const ENCOUNTER_TEMPLATES = {
  ocean: {
    intro:
      'Deep-spectrum telemetry detects subsurface thermal vents beneath a global nitrogen-water ocean. Faint bio-luminescent signatures pulse along the abyssal trench.',
    choices: [
      {
        id: 'spectro',
        label: 'ORBITAL SPECTROSCOPY',
        costText: '-8 EN',
        cost: { energy: 8, fuel: 0 },
        baseChance: 0.95,
        rewardSummary: '+12 ALLOYS, +1 SAMPLE',
        onSuccess: { alloys: 12, samples: 1, fuel: 0, hull: 0, energy: 0, score: 150 },
        successText: 'Atmospheric mass-spectrometry isolates rare dissolved isotopes and silicate nodules.',
        failText: 'Solar flare interference corrupts the spectrometer buffer before lock completes.',
      },
      {
        id: 'rover',
        label: 'DEPLOY BATHYSCAPHE PROBE',
        costText: '-12 FUEL',
        cost: { energy: 0, fuel: 12 },
        baseChance: 0.78,
        rewardSummary: '+22 ALLOYS, +2 SAMPLES',
        onSuccess: { alloys: 22, samples: 2, fuel: 0, hull: 0, energy: 0, score: 260 },
        onFail: { hull: -14 },
        successText: 'Probe dives 4 km below the ice shelf and recovers intact alien mineral cores.',
        failText: 'Crushing abyssal current snaps the tether; emergency winch recoil damages hull plating.',
      },
      {
        id: 'beacon',
        label: 'SALVAGE DRIFTING BUOY',
        costText: '-14 EN',
        cost: { energy: 14, fuel: 0 },
        baseChance: 0.85,
        rewardSummary: '+15 FUEL, +16 ALLOYS',
        onSuccess: { alloys: 16, samples: 1, fuel: 15, hull: 0, energy: 0, score: 210 },
        onFail: { hull: -8 },
        successText: 'Recovered an automated survey buoy with intact deuterium cells and titanium struts.',
        failText: 'Corroded battery pack shorts out during grapple docking.',
      },
    ],
  },
  gas: {
    intro:
      'Massive hydrogen-helium magnetosphere crackles with synchrotron storms. Dense metallic-hydrogen eddies and drifting ice moonlets orbit the upper cloud deck.',
    choices: [
      {
        id: 'skim',
        label: 'HYDROGEN RAM-SKIM',
        costText: '-6 EN',
        cost: { energy: 6, fuel: 0 },
        baseChance: 0.88,
        rewardSummary: '+28 FUEL, +8 ALLOYS',
        onSuccess: { alloys: 8, samples: 0, fuel: 28, hull: 0, energy: 0, score: 160 },
        onFail: { hull: -12 },
        successText: 'Bussard scoops compress upper-atmosphere deuterium directly into main tanks.',
        failText: 'Unexpected jetstream shear buffets the hull before scoops retract.',
      },
      {
        id: 'moonlet',
        label: 'MINE RING MOONLET',
        costText: '-10 FUEL',
        cost: { energy: 0, fuel: 10 },
        baseChance: 0.82,
        rewardSummary: '+28 ALLOYS, +1 SAMPLE',
        onSuccess: { alloys: 28, samples: 1, fuel: 0, hull: 0, energy: 0, score: 230 },
        onFail: { hull: -10 },
        successText: 'Laser cutters slice high-grade nickel-platinum veins from a stabilized ringlet.',
        failText: 'Micrometeoroid swarm forces an emergency burn away from the ring plane.',
      },
      {
        id: 'probe',
        label: 'DEEP STORM TELEMETRY',
        costText: '-16 EN',
        cost: { energy: 16, fuel: 0 },
        baseChance: 0.72,
        rewardSummary: '+3 SAMPLES, +14 ALLOYS',
        onSuccess: { alloys: 14, samples: 3, fuel: 0, hull: 0, energy: 0, score: 300 },
        onFail: { hull: -16 },
        successText: 'Captured exotic pressure-crystal telemetry from the storm eye.',
        failText: 'Magnetospheric arc discharges across the sensor mast.',
      },
    ],
  },
  monolith: {
    intro:
      'Non-Euclidean obsidian lattice hovers in zero-spin equilibrium. Sub-space harmonic pings echo your ship’s own transponder frequency with impossible precision.',
    choices: [
      {
        id: 'decode',
        label: 'HARMONIC HANDSHAKE',
        costText: '-15 EN',
        cost: { energy: 15, fuel: 0 },
        baseChance: 0.8,
        rewardSummary: '+3 SAMPLES, +18 ALLOYS',
        onSuccess: { alloys: 18, samples: 3, fuel: 0, hull: 0, energy: 0, score: 340 },
        onFail: { hull: -12 },
        successText: 'Monolith aperture unfolds, transmitting pre-collapse star-chart coordinates and dark alloys.',
        failText: 'Feedback spike overwhelms ship capacitors and scorches forward bulkheads.',
      },
      {
        id: 'core',
        label: 'EXTRACT RESONATOR SHARD',
        costText: '-14 FUEL',
        cost: { energy: 0, fuel: 14 },
        baseChance: 0.68,
        rewardSummary: '+4 SAMPLES, +24 ALLOYS',
        onSuccess: { alloys: 24, samples: 4, fuel: 0, hull: 0, energy: 0, score: 420 },
        onFail: { hull: -22 },
        successText: 'Precision grapple extracts a humming precursor crystal without triggering defense wards.',
        failText: 'Kinetic repulsion pulse slams USV Kepler-IV backward.',
      },
      {
        id: 'passive',
        label: 'PASSIVE PHASE RECORDING',
        costText: '0 COST',
        cost: { energy: 0, fuel: 0 },
        baseChance: 0.98,
        rewardSummary: '+1 SAMPLE, +10 ALLOYS',
        onSuccess: { alloys: 10, samples: 1, fuel: 0, hull: 0, energy: 0, score: 150 },
        successText: 'Logged clean gravitational-wave harmonics from safe stand-off orbit.',
        failText: 'Signal faded before full integration.',
      },
    ],
  },
  derelict: {
    intro:
      'Hull-breached expeditionary relay drifts silently. Faint amber emergency strobes still blink inside the fractured centrifuge ring.',
    choices: [
      {
        id: 'dock',
        label: 'BREACH CARGO BAY',
        costText: '-10 FUEL',
        cost: { energy: 0, fuel: 10 },
        baseChance: 0.8,
        rewardSummary: '+26 ALLOYS, +15 HULL REPAIR',
        onSuccess: { alloys: 26, samples: 1, fuel: 0, hull: 15, energy: 0, score: 260 },
        onFail: { hull: -14 },
        successText: 'Recovered hull-patch plates and intact cargo canisters from Bay 02.',
        failText: 'Pressurized bulkhead blew outward during airlock cut.',
      },
      {
        id: 'blackbox',
        label: 'DOWNLOAD FLIGHT RECORDER',
        costText: '-10 EN',
        cost: { energy: 10, fuel: 0 },
        baseChance: 0.92,
        rewardSummary: '+2 SAMPLES, +12 ALLOYS',
        onSuccess: { alloys: 12, samples: 2, fuel: 0, hull: 0, energy: 0, score: 220 },
        onFail: { hull: -6 },
        successText: 'Decrypted sector telemetry logs and anomalous bio-sample manifests.',
        failText: 'Memory core degraded; partial data salvaged.',
      },
      {
        id: 'siphon',
        label: 'SIPHON REACTOR COOLANT',
        costText: '-6 EN',
        cost: { energy: 6, fuel: 0 },
        baseChance: 0.88,
        rewardSummary: '+24 FUEL, +10 ALLOYS',
        onSuccess: { alloys: 10, samples: 0, fuel: 24, hull: 0, energy: 0, score: 180 },
        onFail: { hull: -10 },
        successText: 'Transferred unspent reaction mass from the derelict auxiliary tanks.',
        failText: 'Frozen valve ruptured, venting icy debris across bow sensors.',
      },
    ],
  },
};

export function createEncounter(body, state) {
  const template =
    ENCOUNTER_TEMPLATES[body.type] ||
    (body.type === 'volcanic' ? ENCOUNTER_TEMPLATES.gas : ENCOUNTER_TEMPLATES.ocean);

  const stats = getUpgradeStats(state);
  const choices = template.choices.map((c) => {
    const adjustedChance = Math.min(0.99, c.baseChance + stats.scanBonus);
    return {
      ...c,
      chance: adjustedChance,
      affordable:
        state.ship.energy >= (c.cost.energy || 0) &&
        state.ship.fuel >= (c.cost.fuel || 0),
    };
  });

  return {
    body,
    intro: template.intro,
    choices,
    result: null,
  };
}

export function resolveChoice(choice, body, state) {
  const stats = getUpgradeStats(state);
  state.ship.energy = Math.max(0, state.ship.energy - (choice.cost.energy || 0));
  state.ship.fuel = Math.max(0, state.ship.fuel - (choice.cost.fuel || 0));

  const success = state.rng.chance(choice.chance);
  let outcomeText = '';
  let outcomeColor = COLORS.emerald;

  if (success) {
    const r = choice.onSuccess;
    const alloys = Math.round((r.alloys || 0) * stats.yieldMult);
    const samples = r.samples || 0;
    const fuel = r.fuel || 0;
    const hull = r.hull || 0;

    state.resources.alloys += alloys;
    state.resources.samples += samples;
    state.ship.fuel = Math.min(state.ship.maxFuel, state.ship.fuel + fuel);
    state.ship.hull = Math.min(state.ship.maxHull, state.ship.hull + hull);
    state.score += r.score || 150;

    // Discoveries extend sector stability window and can pinpoint an uncharted high-value site
    const timeBonus = body.rarity === 'RELIC' ? 40 : 20;
    state.sectorTimeLeft = Math.min(state.sectorConfig.timeLimitSeconds, state.sectorTimeLeft + timeBonus);

    const nextHidden = state.sector.bodies.find((b) => !b.visited && b.id !== body.id);
    let signalHint = '';
    if (nextHidden) {
      nextHidden.discovered = true;
      nextHidden.pingGlow = 3.0;
      state.revealedTargetId = nextHidden.id;
      signalHint = ` · LOCKED ${nextHidden.name}`;
    }

    const gains = [];
    if (alloys > 0) gains.push(`+${alloys} ALLOYS`);
    if (samples > 0) gains.push(`+${samples} SAMPLE${samples > 1 ? 'S' : ''}`);
    if (fuel > 0) gains.push(`+${fuel} FUEL`);
    if (hull > 0) gains.push(`+${hull} HULL`);
    gains.push(`+${timeBonus}s WINDOW`);

    outcomeText = `${choice.successText} [${gains.join(' · ')}${signalHint}]`;
    outcomeColor = COLORS.emerald;
  } else {
    const failHull = choice.onFail?.hull ? Math.round(choice.onFail.hull * stats.damageMult) : 0;
    if (failHull < 0) {
      state.ship.hull = Math.max(0, state.ship.hull + failHull);
    }
    outcomeText = `${choice.failText}${failHull < 0 ? ` [${failHull} HULL]` : ''}`;
    outcomeColor = COLORS.coral;
  }

  if (!body.visited) {
    body.visited = true;
    body.discovered = true;
    state.chartedCount += 1;
  }

  addLogEntry(state, {
    name: body.name,
    category: body.category,
    rarity: body.rarity,
    coords: `${Math.round(body.x)} / ${Math.round(body.y)}`,
    detail: outcomeText,
  });

  if (state.ship.hull <= 0) {
    state.mode = 'gameover';
  }

  return {
    success,
    text: outcomeText,
    color: outcomeColor,
  };
}
