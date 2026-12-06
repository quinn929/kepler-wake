// Layered Canvas 2D renderer with offscreen pre-baked procedural planets, rings, sonar waves, and ship telemetry.

import { COLORS } from './config.js';
import { fbm2D } from './rng.js';

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function lerpColor(rgbA, rgbB, t) {
  const k = Math.max(0, Math.min(1, t));
  return [
    Math.round(rgbA[0] + (rgbB[0] - rgbA[0]) * k),
    Math.round(rgbA[1] + (rgbB[1] - rgbA[1]) * k),
    Math.round(rgbA[2] + (rgbB[2] - rgbA[2]) * k),
  ];
}

export class SpaceRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  prebakePlanetSprite(body) {
    if (body.sprite) return body.sprite;

    const pad = 28;
    const size = Math.ceil((body.radius + pad) * 2);
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const octx = off.getContext('2d');
    const cx = size / 2;
    const cy = size / 2;
    const r = body.radius;

    // Atmospheric limb glow
    const glow = octx.createRadialGradient(cx, cy, r * 0.78, cx, cy, r + pad * 0.85);
    glow.addColorStop(0, body.glowColor);
    glow.addColorStop(1, 'rgba(6, 10, 20, 0)');
    octx.fillStyle = glow;
    octx.beginPath();
    octx.arc(cx, cy, r + pad * 0.85, 0, Math.PI * 2);
    octx.fill();

    if (body.type === 'monolith') {
      // Glowing obsidian diamond monolith
      octx.save();
      octx.translate(cx, cy);
      octx.fillStyle = '#0F172A';
      octx.strokeStyle = COLORS.cyan;
      octx.lineWidth = 2.2;
      octx.beginPath();
      octx.moveTo(0, -r * 1.05);
      octx.lineTo(r * 0.65, 0);
      octx.lineTo(0, r * 1.05);
      octx.lineTo(-r * 0.65, 0);
      octx.closePath();
      octx.fill();
      octx.stroke();

      // Inner glyph core
      octx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
      octx.lineWidth = 1.4;
      octx.beginPath();
      octx.moveTo(0, -r * 0.55);
      octx.lineTo(r * 0.3, 0);
      octx.lineTo(0, r * 0.55);
      octx.lineTo(-r * 0.3, 0);
      octx.closePath();
      octx.stroke();
      octx.restore();
      body.sprite = off;
      return off;
    }

    if (body.type === 'derelict') {
      // Fractured station ring + central hub
      octx.save();
      octx.translate(cx, cy);
      octx.strokeStyle = '#64748B';
      octx.lineWidth = 6;
      octx.beginPath();
      octx.arc(0, 0, r * 0.78, 0.25, Math.PI * 1.65);
      octx.stroke();

      octx.strokeStyle = COLORS.amber;
      octx.lineWidth = 2;
      octx.beginPath();
      octx.arc(0, 0, r * 0.52, -0.4, Math.PI * 1.2);
      octx.stroke();

      octx.fillStyle = '#1E293B';
      octx.strokeStyle = '#94A3B8';
      octx.lineWidth = 1.8;
      octx.fillRect(-10, -10, 20, 20);
      octx.strokeRect(-10, -10, 20, 20);
      octx.restore();
      body.sprite = off;
      return off;
    }

    // Procedural noise sphere for planets
    const imgSize = Math.ceil(r * 2);
    const tex = document.createElement('canvas');
    tex.width = imgSize;
    tex.height = imgSize;
    const tctx = tex.getContext('2d');
    const imgData = tctx.createImageData(imgSize, imgSize);
    const data = imgData.data;

    const rgbA = hexToRgb(body.colorA);
    const rgbB = hexToRgb(body.colorB);
    const lightDir = { x: -0.62, y: -0.52, z: 0.58 };

    for (let py = 0; py < imgSize; py++) {
      for (let px = 0; px < imgSize; px++) {
        const dx = (px - r) / r;
        const dy = (py - r) / r;
        const d2 = dx * dx + dy * dy;
        const idx = (py * imgSize + px) * 4;
        if (d2 > 1) {
          data[idx + 3] = 0;
          continue;
        }
        const dz = Math.sqrt(Math.max(0, 1 - d2));
        // Banded coordinates for gas giants, fractal terrain for rocky/ocean
        const nx = body.type === 'gas' ? dx * 1.8 : dx * 2.9;
        const ny = body.type === 'gas' ? dy * 6.5 : dy * 2.9;
        const n = fbm2D(nx + 10, ny + 10, body.textureSeed, 4);

        const base = lerpColor(rgbA, rgbB, n);
        // Terminator diffuse + ambient + subtle rim
        const ndotl = Math.max(0, dx * lightDir.x + dy * lightDir.y + dz * lightDir.z);
        const shade = 0.14 + ndotl * 0.92;
        const rim = Math.pow(1 - dz, 3) * 0.35;

        data[idx] = Math.min(255, Math.round(base[0] * shade + rgbB[0] * rim));
        data[idx + 1] = Math.min(255, Math.round(base[1] * shade + rgbB[1] * rim));
        data[idx + 2] = Math.min(255, Math.round(base[2] * shade + rgbB[2] * rim));
        data[idx + 3] = 255;
      }
    }
    tctx.putImageData(imgData, 0, 0);
    octx.drawImage(tex, cx - r, cy - r);

    // Crisp atmospheric rim highlight
    octx.strokeStyle = body.glowColor;
    octx.lineWidth = 1.8;
    octx.beginPath();
    octx.arc(cx, cy, r - 0.5, 0, Math.PI * 2);
    octx.stroke();

    body.sprite = off;
    return off;
  }

  render(state) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, w, h);

    if (state.mode === 'title') {
      this.renderTitleScene(state, ctx, w, h);
      return;
    }

    const shakeX = state.camera.shake > 0 ? (Math.random() - 0.5) * state.camera.shake : 0;
    const shakeY = state.camera.shake > 0 ? (Math.random() - 0.5) * state.camera.shake : 0;
    const camX = state.camera.x + shakeX;
    const camY = state.camera.y + shakeY;
    const zoom = state.camera.zoom || 1;

    // 1. Parallax Nebulae
    for (const neb of state.sector.nebulae) {
      const sx = w / 2 + (neb.x - camX * neb.parallax) * zoom;
      const sy = h / 2 + (neb.y - camY * neb.parallax) * zoom;
      const sr = neb.radius * zoom;
      if (sx + sr < -100 || sx - sr > w + 100 || sy + sr < -100 || sy - sr > h + 100) continue;
      const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr);
      grad.addColorStop(0, neb.color);
      grad.addColorStop(1, 'rgba(6, 10, 20, 0)');
      ctx.save();
      ctx.globalAlpha = neb.alpha;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Parallax Starfield
    for (const st of state.sector.stars) {
      const sx = ((st.x - camX * st.parallax) % (w * 1.8) + w * 1.8) % (w * 1.8) - w * 0.4;
      const sy = ((st.y - camY * st.parallax) % (h * 1.8) + h * 1.8) % (h * 1.8) - h * 0.4;
      if (sx < -4 || sx > w + 4 || sy < -4 || sy > h + 4) continue;
      const twinkle = 0.72 + 0.28 * Math.sin(state.time * 2.2 + st.twinkleOffset);
      ctx.globalAlpha = st.alpha * twinkle;
      ctx.fillStyle = st.color;
      ctx.fillRect(sx, sy, st.size, st.size);
    }
    ctx.globalAlpha = 1;

    // World space transform
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-camX, -camY);

    // Subtle tactical coordinate grid
    this.renderTacticalGrid(ctx, camX, camY, w / zoom, h / zoom);

    // 3. Radiation hazards
    for (const hz of state.sector.hazards) {
      if (hz.kind !== 'radiation') continue;
      const pulse = 0.88 + 0.12 * Math.sin(state.time * 2.5 + hz.pulseOffset);
      const grad = ctx.createRadialGradient(hz.x, hz.y, 10, hz.x, hz.y, hz.radius * pulse);
      grad.addColorStop(0, 'rgba(244, 63, 94, 0.28)');
      grad.addColorStop(0.7, 'rgba(244, 63, 94, 0.10)');
      grad.addColorStop(1, 'rgba(244, 63, 94, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(hz.x, hz.y, hz.radius * pulse, 0, Math.PI * 2);
      ctx.fill();

      if (hz.discovered) {
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
        ctx.setLineDash([6, 6]);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(hz.x, hz.y, hz.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // 4. Central Star & Warp Gate
    if (state.sector.star) {
      this.renderStar(ctx, state.sector.star, state.time);
    }
    this.renderWarpGate(ctx, state.sector.warpGate, state.time);

    // 5. Celestial Bodies
    for (const body of state.sector.bodies) {
      this.renderBody(ctx, body, state.ship, state.time, state.revealedTargetId === body.id);
    }

    // 6. Asteroids
    for (const hz of state.sector.hazards) {
      if (hz.kind !== 'asteroid') continue;
      ctx.save();
      ctx.translate(hz.x, hz.y);
      ctx.rotate(hz.rot);
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      hz.verts.forEach((v, idx) => {
        if (idx === 0) ctx.moveTo(v.x, v.y);
        else ctx.lineTo(v.x, v.y);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 7. Waypoint marker & route fuel telemetry
    if (state.ship.waypoint) {
      const wp = state.ship.waypoint;
      const dist = Math.round(Math.hypot(wp.x - state.ship.x, wp.y - state.ship.y));
      const estFuel = (dist / 260 * 3.4).toFixed(1);
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(state.ship.x, state.ship.y);
      ctx.lineTo(wp.x, wp.y);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = COLORS.cyan;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(wp.x, wp.y, 10 + Math.sin(state.time * 5) * 2, 0, Math.PI * 2);
      ctx.stroke();

      ctx.font = '600 10px "SF Mono", "JetBrains Mono", Menlo, monospace';
      ctx.fillStyle = COLORS.cyan;
      ctx.textAlign = 'left';
      const estSec = Math.max(1, Math.round(dist / 210));
      ctx.fillText(`NAV ${dist} AU · -${estFuel} FUEL · ${estSec}s`, wp.x + 15, wp.y - 4);
      ctx.restore();
    }

    // 8. Sonar Ping Rings
    for (const p of state.pings) {
      ctx.save();
      ctx.strokeStyle = COLORS.cyan;
      ctx.globalAlpha = p.alpha * 0.85;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = p.alpha * 0.25;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(2, p.radius - 6), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 9. Exhaust particles & Ship Trail
    this.renderShip(ctx, state.ship, state.particles, state.time);

    // 10. Encounter Scanning Laser Beam
    if (state.mode === 'encounter' && state.activeEncounter?.body) {
      const target = state.activeEncounter.body;
      ctx.save();
      const pulse = 0.65 + 0.35 * Math.sin(state.time * 9);
      ctx.strokeStyle = COLORS.cyan;
      ctx.globalAlpha = 0.75 * pulse;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(state.ship.x, state.ship.y);
      ctx.lineTo(target.x, target.y);
      ctx.stroke();

      ctx.globalAlpha = 0.2 * pulse;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(state.ship.x, state.ship.y);
      ctx.lineTo(target.x, target.y);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  renderTacticalGrid(ctx, camX, camY, vw, vh) {
    const step = 320;
    const startX = Math.floor((camX - vw / 2) / step) * step;
    const endX = camX + vw / 2 + step;
    const startY = Math.floor((camY - vh / 2) / step) * step;
    const endY = camY + vh / 2 + step;

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.05)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = startX; x <= endX; x += step) {
      ctx.moveTo(x, startY);
      ctx.lineTo(x, endY);
    }
    for (let y = startY; y <= endY; y += step) {
      ctx.moveTo(startX, y);
      ctx.lineTo(endX, y);
    }
    ctx.stroke();
  }

  renderBody(ctx, body, ship, time, isDecodedTarget = false) {
    const sprite = this.prebakePlanetSprite(body);
    const inOrbit = ship.inOrbitBody?.id === body.id;

    // Orbiting moon
    if (body.moon) {
      const mx = body.x + Math.cos(body.moon.angle) * body.moon.distance;
      const my = body.y + Math.sin(body.moon.angle) * body.moon.distance;
      ctx.save();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(body.x, body.y, body.moon.distance, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = body.moon.color;
      ctx.beginPath();
      ctx.arc(mx, my, body.moon.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Gravity / interaction orbit ring
    ctx.save();
    ctx.strokeStyle = inOrbit
      ? COLORS.cyan
      : body.visited
        ? 'rgba(16, 185, 129, 0.32)'
        : body.discovered
          ? 'rgba(56, 189, 248, 0.28)'
          : 'rgba(148, 163, 184, 0.12)';
    ctx.lineWidth = inOrbit ? 2 : 1.2;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.arc(body.x, body.y, body.orbitRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Back half of planetary ring
    if (body.hasRing) {
      ctx.save();
      ctx.translate(body.x, body.y);
      ctx.rotate(body.ringTilt);
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.ellipse(0, 0, body.radius * 1.75, body.radius * 0.42, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Planet sprite
    ctx.drawImage(sprite, body.x - sprite.width / 2, body.y - sprite.height / 2);

    // Front half of planetary ring
    if (body.hasRing) {
      ctx.save();
      ctx.translate(body.x, body.y);
      ctx.rotate(body.ringTilt);
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.55)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.ellipse(0, 0, body.radius * 1.75, body.radius * 0.42, 0, 0, Math.PI);
      ctx.stroke();
      ctx.restore();
    }

    // Sonar echo ping highlight or decoded discovery target
    if (body.pingGlow > 0 || isDecodedTarget) {
      ctx.save();
      ctx.strokeStyle = body.rarity === 'RELIC' || isDecodedTarget ? COLORS.amber : COLORS.cyan;
      ctx.globalAlpha = isDecodedTarget ? 0.85 : Math.min(1, body.pingGlow * 0.5);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(body.x, body.y, body.radius + 14 + Math.sin(time * 8) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Telemetry label
    if (body.discovered || inOrbit) {
      ctx.save();
      ctx.font = '600 11px "SF Mono", "JetBrains Mono", Menlo, monospace';
      ctx.textAlign = 'center';
      const labelY = body.y - body.radius - 18;
      const tagColor = body.visited
        ? COLORS.emerald
        : body.rarity === 'RELIC'
          ? COLORS.amber
          : COLORS.cyan;
      ctx.fillStyle = tagColor;
      ctx.fillText(body.name, body.x, labelY);
      ctx.font = '500 9px "SF Mono", "JetBrains Mono", Menlo, monospace';
      ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
      ctx.fillText(body.visited ? 'CHARTED' : body.category, body.x, labelY + 12);
      ctx.restore();
    }
  }

  renderStar(ctx, star, time) {
    ctx.save();
    const pulse = 1 + 0.04 * Math.sin(time * 2.4);
    const corona = ctx.createRadialGradient(
      star.x,
      star.y,
      star.radius * 0.4,
      star.x,
      star.y,
      star.coronaRadius * pulse
    );
    corona.addColorStop(0, star.colorA);
    corona.addColorStop(0.28, star.colorB);
    corona.addColorStop(0.6, 'rgba(245, 158, 11, 0.16)');
    corona.addColorStop(1, 'rgba(6, 10, 20, 0)');
    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.coronaRadius * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Solar recharge zone ring
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.28)';
    ctx.setLineDash([5, 7]);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.coronaRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Core photosphere
    const core = ctx.createRadialGradient(star.x - 10, star.y - 10, 4, star.x, star.y, star.radius);
    core.addColorStop(0, '#FFFFFF');
    core.addColorStop(0.5, star.colorA);
    core.addColorStop(1, star.colorB);
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '600 10px "SF Mono", "JetBrains Mono", Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = star.colorA;
    ctx.fillText(star.name, star.x, star.y - star.radius - 14);
    ctx.font = '500 9px "SF Mono", "JetBrains Mono", Menlo, monospace';
    ctx.fillStyle = 'rgba(254, 240, 138, 0.72)';
    ctx.fillText('SOLAR RECHARGE ZONE', star.x, star.y - star.radius - 3);
    ctx.restore();
  }

  renderWarpGate(ctx, gate, time) {
    ctx.save();
    ctx.translate(gate.x, gate.y);

    const color = gate.active ? COLORS.emerald : COLORS.amber;
    ctx.strokeStyle = gate.active ? 'rgba(16, 185, 129, 0.4)' : 'rgba(245, 158, 11, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, gate.orbitRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.rotate(gate.rotation);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const rx = Math.cos(a) * gate.radius;
      const ry = Math.sin(a) * gate.radius;
      if (i === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.closePath();
    ctx.stroke();

    if (gate.active) {
      const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, gate.radius * 0.85);
      grad.addColorStop(0, 'rgba(56, 189, 248, 0.75)');
      grad.addColorStop(1, 'rgba(16, 185, 129, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, gate.radius * 0.85 * (0.9 + 0.1 * Math.sin(time * 5)), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    ctx.save();
    ctx.font = '600 11px "SF Mono", "JetBrains Mono", Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = gate.active ? COLORS.emerald : COLORS.amber;
    ctx.fillText(gate.active ? 'WARP GATE [ONLINE]' : 'WARP GATE [LOCKED]', gate.x, gate.y - gate.radius - 16);
    ctx.restore();
  }

  renderShip(ctx, ship, particles, time) {
    // Inertial drift trail
    if (ship.trail.length > 1) {
      for (let i = 1; i < ship.trail.length; i++) {
        const p0 = ship.trail[i - 1];
        const p1 = ship.trail[i];
        const alpha = (i / ship.trail.length) * 0.45;
        ctx.strokeStyle = `rgba(56, 189, 248, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 2.2 * (i / ship.trail.length);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
    }

    // Exhaust particles
    for (const pt of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Predicted trajectory dashed line
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 18) {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.38)';
      ctx.setLineDash([4, 5]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(ship.x, ship.y);
      ctx.lineTo(ship.x + ship.vx * 0.75, ship.y + ship.vy * 0.75);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Ship vector silhouette (USV Kepler-IV)
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);

    // Subtle thruster glow
    if (ship.thrusting) {
      const flare = 10 + Math.sin(time * 40) * 3;
      const grad = ctx.createRadialGradient(-14, 0, 1, -14, 0, flare + 8);
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.4, COLORS.cyan);
      grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(-14, 0, flare + 8, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = COLORS.cyan;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-10, -10);
    ctx.lineTo(-5, -3);
    ctx.lineTo(-12, 0);
    ctx.lineTo(-5, 3);
    ctx.lineTo(-10, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cockpit accent
    ctx.fillStyle = COLORS.amber;
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(0, -2.6);
    ctx.lineTo(0, 2.6);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  renderTitleScene(state, ctx, w, h) {
    const t = state.time;

    // Deep nebula backdrop
    const nebA = ctx.createRadialGradient(w * 0.72, h * 0.48, 40, w * 0.72, h * 0.48, 520);
    nebA.addColorStop(0, 'rgba(13, 59, 76, 0.55)');
    nebA.addColorStop(0.55, 'rgba(26, 27, 65, 0.35)');
    nebA.addColorStop(1, 'rgba(6, 10, 20, 0)');
    ctx.fillStyle = nebA;
    ctx.fillRect(0, 0, w, h);

    const nebB = ctx.createRadialGradient(w * 0.28, h * 0.78, 20, w * 0.28, h * 0.78, 380);
    nebB.addColorStop(0, 'rgba(74, 37, 17, 0.38)');
    nebB.addColorStop(1, 'rgba(6, 10, 20, 0)');
    ctx.fillStyle = nebB;
    ctx.fillRect(0, 0, w, h);

    // Stars
    for (const st of state.sector.stars) {
      const sx = ((st.x + t * 8 * st.parallax) % w + w) % w;
      const sy = ((st.y + t * 3 * st.parallax) % h + h) % h;
      const tw = 0.65 + 0.35 * Math.sin(t * 2 + st.twinkleOffset);
      ctx.globalAlpha = st.alpha * tw;
      ctx.fillStyle = st.color;
      ctx.fillRect(sx, sy, st.size, st.size);
    }
    ctx.globalAlpha = 1;

    // Distant binary star with diffraction spikes
    const bsx = w * 0.52;
    const bsy = h * 0.22;
    const bGlow = ctx.createRadialGradient(bsx, bsy, 2, bsx, bsy, 72);
    bGlow.addColorStop(0, '#FEF08A');
    bGlow.addColorStop(0.25, 'rgba(245, 158, 11, 0.55)');
    bGlow.addColorStop(1, 'rgba(6, 10, 20, 0)');
    ctx.fillStyle = bGlow;
    ctx.beginPath();
    ctx.arc(bsx, bsy, 72, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(bsx - 34, bsy);
    ctx.lineTo(bsx + 34, bsy);
    ctx.moveTo(bsx, bsy - 34);
    ctx.lineTo(bsx, bsy + 34);
    ctx.stroke();

    // Distant volcanic exoplanet in lower-right background
    if (!this._heroVolcanic) {
      this._heroVolcanic = {
        type: 'volcanic',
        radius: 44,
        colorA: '#3B0D16',
        colorB: '#F43F5E',
        glowColor: 'rgba(244, 63, 94, 0.45)',
        hasRing: false,
        ringTilt: 0,
        textureSeed: 8811,
        sprite: null,
      };
      this.prebakePlanetSprite(this._heroVolcanic);
    }
    ctx.drawImage(
      this._heroVolcanic.sprite,
      w * 0.88 - this._heroVolcanic.sprite.width / 2,
      h * 0.82 - this._heroVolcanic.sprite.height / 2
    );

    // Subtle asteroid belt arc across upper-right
    for (let i = 0; i < 9; i++) {
      const ax = w * 0.54 + i * 52 + Math.sin(i * 2.1) * 14;
      const ay = h * 0.14 + Math.pow((i - 4) * 0.45, 2) * 18;
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(i * 0.8 + t * 0.12);
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 1.2;
      const r = 4 + (i % 3) * 2.5;
      ctx.beginPath();
      ctx.moveTo(-r, -r * 0.5);
      ctx.lineTo(r * 0.4, -r);
      ctx.lineTo(r, r * 0.3);
      ctx.lineTo(-r * 0.3, r);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Showcase Ringed Planet on the right
    if (!this._heroPlanet) {
      this._heroPlanet = {
        type: 'ocean',
        radius: 138,
        colorA: '#0B3552',
        colorB: '#38BDF8',
        glowColor: 'rgba(56, 189, 248, 0.55)',
        hasRing: true,
        ringTilt: -0.28,
        textureSeed: 4242,
        sprite: null,
      };
      this.prebakePlanetSprite(this._heroPlanet);
    }

    const px = w * 0.72;
    const py = h * 0.48;

    // Orbit track
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(px, py, 265, 130, -0.18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Back ring
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(this._heroPlanet.ringTilt);
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.35)';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.ellipse(0, 0, 245, 58, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.drawImage(
      this._heroPlanet.sprite,
      px - this._heroPlanet.sprite.width / 2,
      py - this._heroPlanet.sprite.height / 2
    );

    // Front ring
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(this._heroPlanet.ringTilt);
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.58)';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.ellipse(0, 0, 245, 58, 0, 0, Math.PI);
    ctx.stroke();
    ctx.restore();

    // Hard sci-fi orbital telemetry reticle on hero planet
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(px, py, 168, -0.45, 0.25);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(px, py, 168, Math.PI - 0.35, Math.PI + 0.35);
    ctx.stroke();
    ctx.font = '600 10px "SF Mono", "JetBrains Mono", Menlo, monospace';
    ctx.fillStyle = 'rgba(56, 189, 248, 0.85)';
    ctx.fillText('KEPLER-IV // ORBITAL LOCK', px + 148, py - 102);
    ctx.fillStyle = 'rgba(226, 232, 240, 0.65)';
    ctx.fillText('ATMOS: N2-O2 · RING DENSITY: 0.74', px + 148, py - 88);
    ctx.restore();

    // Rotating ancient station relic
    const sx = px + 210;
    const sy = py - 155;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(t * 0.32);
    ctx.strokeStyle = COLORS.amber;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0.3, Math.PI * 1.7);
    ctx.stroke();
    ctx.strokeStyle = COLORS.cyan;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-10, -10, 20, 20);
    ctx.restore();

    // Orbiting USV Kepler-IV scout ship
    const orbitA = t * 0.55 - 0.6;
    const ox = px + Math.cos(orbitA) * 265 * Math.cos(-0.18) - Math.sin(orbitA) * 130 * Math.sin(-0.18);
    const oy = py + Math.cos(orbitA) * 265 * Math.sin(-0.18) + Math.sin(orbitA) * 130 * Math.cos(-0.18);
    const nextA = orbitA + 0.05;
    const nx = px + Math.cos(nextA) * 265 * Math.cos(-0.18) - Math.sin(nextA) * 130 * Math.sin(-0.18);
    const ny = py + Math.cos(nextA) * 265 * Math.sin(-0.18) + Math.sin(nextA) * 130 * Math.cos(-0.18);

    const demoShip = {
      x: ox,
      y: oy,
      vx: (nx - ox) * 18,
      vy: (ny - oy) * 18,
      angle: Math.atan2(ny - oy, nx - ox),
      thrusting: true,
      trail: [],
    };
    for (let i = 18; i >= 1; i--) {
      const ba = orbitA - i * 0.045;
      demoShip.trail.push({
        x: px + Math.cos(ba) * 265 * Math.cos(-0.18) - Math.sin(ba) * 130 * Math.sin(-0.18),
        y: py + Math.cos(ba) * 265 * Math.sin(-0.18) + Math.sin(ba) * 130 * Math.cos(-0.18),
      });
    }
    this.renderShip(ctx, demoShip, [], t);
  }
}
