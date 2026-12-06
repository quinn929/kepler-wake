// Top resource HUD, bottom-left live Discovery Log, bottom-right sector radar minimap, and context prompts.

import { COLORS } from './config.js';

export class HudController {
  constructor() {
    this.hudRoot = document.getElementById('hud-layer');
    this.sectorBadge = document.getElementById('hud-sector');
    this.signalsVal = document.getElementById('hud-signals');
    this.windowVal = document.getElementById('hud-window');
    this.fuelFill = document.getElementById('bar-fuel');
    this.fuelVal = document.getElementById('val-fuel');
    this.hullFill = document.getElementById('bar-hull');
    this.hullVal = document.getElementById('val-hull');
    this.energyFill = document.getElementById('bar-energy');
    this.energyVal = document.getElementById('val-energy');
    this.alloysVal = document.getElementById('val-alloys');
    this.samplesVal = document.getElementById('val-samples');
    this.logFeed = document.getElementById('hud-log-feed');
    this.promptEl = document.getElementById('hud-context-prompt');
    this.toastEl = document.getElementById('hud-toast');
    this.minimap = document.getElementById('minimap-canvas');
    this.mctx = this.minimap.getContext('2d');
  }

  update(state) {
    const visible = state.mode !== 'title';
    this.hudRoot.classList.toggle('hidden', !visible);
    if (!visible) return;

    const ship = state.ship;
    this.sectorBadge.textContent = `${state.sectorConfig.code} · ${state.sectorConfig.name}`;
    this.signalsVal.textContent = `${state.chartedCount}/${state.sectorConfig.requiredSignals}`;

    const rem = Math.max(0, Math.ceil(state.sectorTimeLeft ?? 0));
    const wm = Math.floor(rem / 60);
    const ws = rem % 60;
    this.windowVal.textContent = `${String(wm).padStart(2, '0')}:${String(ws).padStart(2, '0')}`;
    this.windowVal.style.color = rem <= 25 ? COLORS.coral : rem <= 60 ? COLORS.amber : COLORS.cyan;

    const fuelPct = Math.max(0, Math.min(100, (ship.fuel / ship.maxFuel) * 100));
    const hullPct = Math.max(0, Math.min(100, (ship.hull / ship.maxHull) * 100));
    const energyPct = Math.max(0, Math.min(100, (ship.energy / ship.maxEnergy) * 100));

    this.fuelFill.style.width = `${fuelPct.toFixed(1)}%`;
    this.fuelVal.textContent = `${Math.round(ship.fuel)}/${ship.maxFuel}`;
    this.hullFill.style.width = `${hullPct.toFixed(1)}%`;
    this.hullVal.textContent = `${Math.round(ship.hull)}/${ship.maxHull}`;
    this.energyFill.style.width = `${energyPct.toFixed(1)}%`;
    this.energyVal.textContent = `${Math.round(ship.energy)}/${ship.maxEnergy}`;

    this.alloysVal.textContent = String(state.resources.alloys);
    this.samplesVal.textContent = String(state.resources.samples);

    // Live 3-entry Discovery Log
    const recent = state.discoveryLog.slice(0, 3);
    this.logFeed.innerHTML = recent
      .map(
        (entry) => `
      <div class="log-item rarity-${entry.rarity.toLowerCase()}">
        <div class="log-meta">
          <span class="log-time">[${entry.timeStr}]</span>
          <span class="log-name">${entry.name}</span>
          <span class="log-tag">${entry.rarity}</span>
        </div>
        <div class="log-detail">${entry.detail}</div>
      </div>`
      )
      .join('');

    // Context prompt
    if (state.mode === 'explore') {
      if (ship.nearWarpGate && state.sector.warpGate.active) {
        this.promptEl.textContent = '[E] INITIATE SECTOR WARP JUMP';
        this.promptEl.classList.remove('hidden');
      } else if (ship.inOrbitBody) {
        this.promptEl.textContent = `[E] ORBITAL SCAN: ${ship.inOrbitBody.name}${ship.inOrbitBody.visited ? ' (CHARTED)' : ''}`;
        this.promptEl.classList.remove('hidden');
      } else if (ship.fuel <= 5) {
        this.promptEl.textContent = '[F] EMERGENCY FUEL CRACK (-15 HULL → +30 FUEL)';
        this.promptEl.classList.remove('hidden');
      } else {
        this.promptEl.classList.add('hidden');
      }
    } else {
      this.promptEl.classList.add('hidden');
    }

    // Toast
    if (state.toast) {
      this.toastEl.textContent = state.toast.text;
      this.toastEl.style.borderColor = state.toast.color;
      this.toastEl.style.color = state.toast.color;
      this.toastEl.classList.remove('hidden');
    } else {
      this.toastEl.classList.add('hidden');
    }

    this.renderMinimap(state);
  }

  renderMinimap(state) {
    const ctx = this.mctx;
    const w = this.minimap.width;
    const h = this.minimap.height;
    const cx = w / 2;
    const cy = h / 2;
    const scale = (w * 0.45) / state.sector.worldRadius;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(6, 10, 20, 0.9)';
    ctx.fillRect(0, 0, w, h);

    // Radar concentric rings
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.lineWidth = 1;
    for (const r of [0.33, 0.66, 1]) {
      ctx.beginPath();
      ctx.arc(cx, cy, w * 0.45 * r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Crosshair
    ctx.beginPath();
    ctx.moveTo(cx, 6);
    ctx.lineTo(cx, h - 6);
    ctx.moveTo(6, cy);
    ctx.lineTo(w - 6, cy);
    ctx.stroke();

    // Active pings
    for (const p of state.pings) {
      ctx.strokeStyle = `rgba(56, 189, 248, ${p.alpha * 0.7})`;
      ctx.beginPath();
      ctx.arc(cx + p.x * scale, cy + p.y * scale, p.radius * scale, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Bodies
    for (const b of state.sector.bodies) {
      if (!b.discovered) continue;
      const bx = cx + b.x * scale;
      const by = cy + b.y * scale;
      ctx.fillStyle = b.visited
        ? COLORS.emerald
        : b.rarity === 'RELIC'
          ? COLORS.amber
          : COLORS.cyan;
      ctx.beginPath();
      ctx.arc(bx, by, b.rarity === 'RELIC' ? 3.5 : 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Warp gate
    const gate = state.sector.warpGate;
    ctx.strokeStyle = gate.active ? COLORS.emerald : COLORS.amber;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cx + gate.x * scale - 4, cy + gate.y * scale - 4, 8, 8);

    // Ship
    const sx = cx + state.ship.x * scale;
    const sy = cy + state.ship.y * scale;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
}
