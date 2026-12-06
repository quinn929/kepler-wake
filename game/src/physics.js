// 2D inertial ship physics, autopilot waypoint, active sonar ping, and hazard/orbit checks.

import { COLORS, SHIP_BASE } from './config.js';
import { addLogEntry, getUpgradeStats } from './state.js';

export function triggerPing(state, sound) {
  const stats = getUpgradeStats(state);
  if (state.ship.energy < stats.pingCost) {
    state.toast = { text: 'INSUFFICIENT ENERGY FOR SONAR PING', color: COLORS.coral, ttl: 2.0 };
    return false;
  }
  state.ship.energy = Math.max(0, state.ship.energy - stats.pingCost);
  state.pings.push({
    x: state.ship.x,
    y: state.ship.y,
    radius: 12,
    maxRadius: stats.pingRadius,
    alpha: 1,
  });
  sound?.playPing();

  // Reveal any bodies or radiation hazards within pingRadius
  let newlyRevealed = 0;
  for (const body of state.sector.bodies) {
    const d = Math.hypot(body.x - state.ship.x, body.y - state.ship.y);
    if (d <= stats.pingRadius + body.radius) {
      body.pingGlow = 2.6;
      if (!body.discovered) {
        body.discovered = true;
        newlyRevealed++;
        addLogEntry(state, {
          name: body.name,
          category: body.category,
          rarity: body.rarity,
          coords: `${Math.round(body.x)} / ${Math.round(body.y)}`,
          detail: `Sonar echo locked (${body.threat} threat). Approach gravity ring to scan.`,
        });
      }
    }
  }
  for (const h of state.sector.hazards) {
    if (!h.discovered) {
      const d = Math.hypot(h.x - state.ship.x, h.y - state.ship.y);
      if (d <= stats.pingRadius + h.radius) {
        h.discovered = true;
      }
    }
  }
  if (newlyRevealed > 0) {
    state.toast = {
      text: `SONAR LOCKED ${newlyRevealed} NEW SIGNAL${newlyRevealed > 1 ? 'S' : ''}`,
      color: COLORS.cyan,
      ttl: 2.4,
    };
  }
  return true;
}

export function updatePhysics(state, input, dt, sound) {
  const ship = state.ship;
  const stats = getUpgradeStats(state);

  // Update toast timer
  if (state.toast) {
    state.toast.ttl -= dt;
    if (state.toast.ttl <= 0) state.toast = null;
  }

  // Update camera shake
  if (state.camera.shake > 0) {
    state.camera.shake = Math.max(0, state.camera.shake - dt * 18);
  }

  // Update pings
  for (let i = state.pings.length - 1; i >= 0; i--) {
    const p = state.pings[i];
    p.radius += (p.maxRadius / SHIP_BASE.pingDuration) * dt;
    p.alpha = Math.max(0, 1 - p.radius / p.maxRadius);
    if (p.radius >= p.maxRadius) state.pings.splice(i, 1);
  }

  // Update body ping glow
  for (const b of state.sector.bodies) {
    if (b.pingGlow > 0) b.pingGlow = Math.max(0, b.pingGlow - dt);
  }

  // Rotate asteroids, moons, and warp gate
  for (const h of state.sector.hazards) {
    if (h.kind === 'asteroid') h.rot += h.rotSpeed * dt;
  }
  for (const b of state.sector.bodies) {
    if (b.moon) b.moon.angle += b.moon.speed * dt;
  }
  state.sector.warpGate.rotation += dt * (state.sector.warpGate.active ? 1.15 : 0.35);

  // Sector solar storm countdown (time tension)
  if (state.sectorTimeLeft > 0) {
    state.sectorTimeLeft = Math.max(0, state.sectorTimeLeft - dt);
  } else {
    const stormDmg = 4.5 * stats.damageMult * dt;
    ship.hull = Math.max(0, ship.hull - stormDmg);
    if (Math.random() < dt * 1.4) {
      state.toast = { text: 'SOLAR STORM — SECTOR COLLAPSING, JUMP NOW!', color: COLORS.coral, ttl: 1.2 };
    }
  }

  // Manual thrust vector
  let ax = 0;
  let ay = 0;
  if (input.up) ay -= 1;
  if (input.down) ay += 1;
  if (input.left) ax -= 1;
  if (input.right) ax += 1;

  const manualInput = ax !== 0 || ay !== 0;
  if (manualInput) {
    ship.waypoint = null; // manual control overrides autopilot
  }

  // Autopilot toward waypoint
  if (!manualInput && ship.waypoint) {
    const dx = ship.waypoint.x - ship.x;
    const dy = ship.waypoint.y - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 26) {
      ship.waypoint = null;
    } else {
      ax = dx / dist;
      ay = dy / dist;
    }
  }

  const mag = Math.hypot(ax, ay);
  const canThrust = mag > 0.01 && ship.fuel > 0;
  ship.thrusting = canThrust;
  ship.damping = Boolean(input.brake) && ship.energy > 0.5;

  if (canThrust) {
    const nx = ax / mag;
    const ny = ay / mag;
    ship.vx += nx * stats.thrustAccel * dt;
    ship.vy += ny * stats.thrustAccel * dt;
    ship.fuel = Math.max(0, ship.fuel - stats.fuelBurnPerSec * dt);

    // Smoothly orient ship toward thrust vector
    const targetAngle = Math.atan2(ny, nx);
    let diff = targetAngle - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    ship.angle += diff * Math.min(1, dt * 10);

    // Exhaust particles
    if (state.particles.length < 180) {
      const backX = ship.x - Math.cos(ship.angle) * 14;
      const backY = ship.y - Math.sin(ship.angle) * 14;
      state.particles.push({
        x: backX + (state.rng.next() - 0.5) * 4,
        y: backY + (state.rng.next() - 0.5) * 4,
        vx: -Math.cos(ship.angle) * 90 + ship.vx * 0.25 + (state.rng.next() - 0.5) * 35,
        vy: -Math.sin(ship.angle) * 90 + ship.vy * 0.25 + (state.rng.next() - 0.5) * 35,
        life: 0.42,
        maxLife: 0.42,
        size: state.rng.range(2.2, 4.4),
        color: state.rng.chance(0.35) ? '#FDE68A' : COLORS.cyan,
      });
    }
  }

  sound?.setThrust(canThrust, canThrust ? 0.9 : 0);

  // Damping & drag
  if (ship.damping) {
    ship.vx *= Math.pow(SHIP_BASE.damperDrag, dt * 60);
    ship.vy *= Math.pow(SHIP_BASE.damperDrag, dt * 60);
    ship.energy = Math.max(0, ship.energy - SHIP_BASE.damperEnergyPerSec * dt);
  } else {
    ship.vx *= Math.pow(SHIP_BASE.drag, dt * 60);
    ship.vy *= Math.pow(SHIP_BASE.drag, dt * 60);
  }

  // Clamp speed
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > stats.maxSpeed) {
    const scale = stats.maxSpeed / speed;
    ship.vx *= scale;
    ship.vy *= scale;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Soft sector boundary pushback
  const distFromOrigin = Math.hypot(ship.x, ship.y);
  const maxR = state.sector.worldRadius;
  if (distFromOrigin > maxR) {
    const nx = ship.x / distFromOrigin;
    const ny = ship.y / distFromOrigin;
    ship.x = nx * maxR;
    ship.y = ny * maxR;
    ship.vx -= nx * 40;
    ship.vy -= ny * 40;
  }

  // Energy regeneration (boosted inside central star's solar corona)
  const star = state.sector.star;
  const starDist = star ? Math.hypot(ship.x - star.x, ship.y - star.y) : Infinity;
  const inCorona = star && starDist < star.coronaRadius;
  const solarBonus = inCorona ? 18.0 : 0;
  const regenRate =
    (speed < 25 ? SHIP_BASE.energyRegenIdle : SHIP_BASE.energyRegenMove) * stats.energyRegenMult +
    solarBonus;
  ship.energy = Math.min(ship.maxEnergy, ship.energy + regenRate * dt);

  if (star && starDist < star.radius + 20) {
    const heatDmg = 12 * stats.damageMult * dt;
    ship.hull = Math.max(0, ship.hull - heatDmg);
    if (Math.random() < dt * 2.5) {
      state.toast = { text: 'THERMAL OVERLOAD — PULL AWAY FROM STAR', color: COLORS.coral, ttl: 1.0 };
    }
  }

  // Trail history
  ship.trail.push({ x: ship.x, y: ship.y });
  if (ship.trail.length > 34) ship.trail.shift();

  // Update particles
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
    if (pt.life <= 0) state.particles.splice(i, 1);
  }

  // Hazard collisions
  for (const h of state.sector.hazards) {
    const d = Math.hypot(ship.x - h.x, ship.y - h.y);
    if (h.kind === 'asteroid') {
      const minD = h.radius + SHIP_BASE.collisionRadius;
      if (d < minD && d > 0.001) {
        const nx = (ship.x - h.x) / d;
        const ny = (ship.y - h.y) / d;
        ship.x = h.x + nx * minD;
        ship.y = h.y + ny * minD;
        const impact = Math.max(8, Math.round(14 * stats.damageMult));
        ship.hull = Math.max(0, ship.hull - impact);
        ship.vx = nx * 130;
        ship.vy = ny * 130;
        state.camera.shake = 7;
        sound?.playDamage();
        state.toast = { text: `ASTEROID IMPACT -${impact} HULL`, color: COLORS.coral, ttl: 2.0 };
      }
    } else if (h.kind === 'radiation') {
      if (d < h.radius) {
        h.discovered = true;
        const radDmg = 9.5 * stats.damageMult * dt;
        ship.hull = Math.max(0, ship.hull - radDmg);
        if (Math.random() < dt * 2.2) {
          state.toast = { text: 'RADIATION ZONE — HULL INTEGRITY DROPPING', color: COLORS.coral, ttl: 1.0 };
        }
      }
    }
  }

  // Orbit / Gravity ring detection
  let nearestBody = null;
  let nearestDist = Infinity;
  for (const b of state.sector.bodies) {
    const d = Math.hypot(ship.x - b.x, ship.y - b.y);
    if (d <= b.orbitRadius && d < nearestDist) {
      nearestBody = b;
      nearestDist = d;
      if (!b.discovered) {
        b.discovered = true;
      }
    }
  }
  ship.inOrbitBody = nearestBody;

  // Gas giant passive hydrogen skimming
  if (nearestBody && nearestBody.type === 'gas' && ship.fuel < ship.maxFuel) {
    ship.fuel = Math.min(ship.maxFuel, ship.fuel + 4.5 * dt);
  }

  // Warp Gate proximity
  const gate = state.sector.warpGate;
  gate.active = state.chartedCount >= state.sectorConfig.requiredSignals;
  ship.nearWarpGate = Math.hypot(ship.x - gate.x, ship.y - gate.y) <= gate.orbitRadius;

  // Smooth camera follow
  state.camera.x += (ship.x - state.camera.x) * Math.min(1, dt * 6.5);
  state.camera.y += (ship.y - state.camera.y) * Math.min(1, dt * 6.5);

  if (ship.hull <= 0) {
    sound?.setThrust(false, 0);
    state.mode = 'gameover';
  }
}
