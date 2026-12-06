// Title screen, Orbital Encounter modal, Ship Engineering & Codex modal, and End screen controller.

import { UPGRADES } from './config.js';
import { resolveChoice } from './encounters.js';
import { applyUpgrade, canAffordUpgrade } from './state.js';

export class ModalController {
  constructor(handlers) {
    this.handlers = handlers;
    this.titleOverlay = document.getElementById('title-overlay');
    this.titleSeedEl = document.getElementById('title-seed');
    this.btnLaunch = document.getElementById('btn-launch');

    this.encounterModal = document.getElementById('encounter-modal');
    this.encTitle = document.getElementById('enc-title');
    this.encCategory = document.getElementById('enc-category');
    this.encThreat = document.getElementById('enc-threat');
    this.encTelemetry = document.getElementById('enc-telemetry');
    this.encIntro = document.getElementById('enc-intro');
    this.encChoices = document.getElementById('enc-choices');
    this.encOutcome = document.getElementById('enc-outcome');
    this.btnEncClose = document.getElementById('btn-enc-close');

    this.upgradesModal = document.getElementById('upgrades-modal');
    this.upgradesGrid = document.getElementById('upgrades-grid');
    this.codexList = document.getElementById('codex-list');
    this.codexProgress = document.getElementById('codex-progress');
    this.btnRepair = document.getElementById('btn-repair-hull');
    this.btnUpgradesClose = document.getElementById('btn-upgrades-close');

    this.endModal = document.getElementById('end-modal');
    this.endTitle = document.getElementById('end-title');
    this.endSummary = document.getElementById('end-summary');
    this.btnRestart = document.getElementById('btn-restart');

    this.bindStaticEvents();
  }

  bindStaticEvents() {
    this.btnLaunch.addEventListener('click', () => this.handlers.onLaunch());
    this.btnEncClose.addEventListener('click', () => this.handlers.onCloseEncounter());
    this.btnUpgradesClose.addEventListener('click', () => this.handlers.onCloseUpgrades());
    this.btnRepair.addEventListener('click', () => this.handlers.onRepairHull());
    this.btnRestart.addEventListener('click', () => this.handlers.onRestart());
  }

  sync(state) {
    this.titleOverlay.classList.toggle('hidden', state.mode !== 'title');
    this.encounterModal.classList.toggle('hidden', state.mode !== 'encounter');
    this.upgradesModal.classList.toggle('hidden', state.mode !== 'upgrades');
    this.endModal.classList.toggle('hidden', state.mode !== 'gameover' && state.mode !== 'victory');

    if (state.mode === 'title') {
      this.titleSeedEl.textContent = `SECTOR SEED // #${String(state.seed).padStart(4, '0')}`;
    } else if (state.mode === 'encounter' && state.activeEncounter) {
      this.renderEncounter(state);
    } else if (state.mode === 'upgrades') {
      this.renderUpgradesAndCodex(state);
    } else if (state.mode === 'gameover' || state.mode === 'victory') {
      this.renderEnd(state);
    }
  }

  renderEncounter(state) {
    const enc = state.activeEncounter;
    const body = enc.body;
    this.encTitle.textContent = body.name;
    this.encCategory.textContent = body.category;
    this.encThreat.textContent = `THREAT: ${body.threat}`;
    this.encThreat.className = `badge threat-${body.threat.toLowerCase()}`;
    const bonusWin = body.rarity === 'RELIC' ? '+40s' : '+20s';
    this.encTelemetry.innerHTML = `
      <span>RARITY: <b>${body.rarity}</b></span>
      <span>ORBIT: <b>${Math.round(body.orbitRadius)} AU</b></span>
      <span>STABILITY BONUS: <b>${bonusWin}</b></span>
    `;
    this.encIntro.textContent = enc.intro;

    if (enc.result) {
      this.encOutcome.textContent = enc.result.text;
      this.encOutcome.style.borderColor = enc.result.color;
      this.encOutcome.style.color = enc.result.color;
      this.encOutcome.classList.remove('hidden');
      this.encChoices.innerHTML = '';
      this.btnEncClose.textContent = '[ RETURN TO HELM ]';
    } else {
      this.encOutcome.classList.add('hidden');
      this.btnEncClose.textContent = '[ BREAK ORBIT ]';
      this.encChoices.innerHTML = '';
      enc.choices.forEach((choice) => {
        const btn = document.createElement('button');
        btn.className = 'choice-btn';
        btn.disabled = !choice.affordable;
        const pct = Math.round(choice.chance * 100);
        btn.innerHTML = `
          <div class="choice-top">
            <span class="choice-label">${choice.label}</span>
            <span class="choice-cost">${choice.costText} · ${pct}%</span>
          </div>
          <div class="choice-reward">${choice.rewardSummary}</div>
        `;
        btn.addEventListener('click', () => {
          enc.result = resolveChoice(choice, body, state);
          this.handlers.onChoiceResolved(enc.result);
          this.sync(state);
        });
        this.encChoices.appendChild(btn);
      });
    }
  }

  renderUpgradesAndCodex(state) {
    this.upgradesGrid.innerHTML = '';
    for (const key of Object.keys(UPGRADES)) {
      const spec = UPGRADES[key];
      const lvl = state.upgrades[key];
      const isMax = lvl >= spec.maxLevel;
      const cost = isMax ? null : spec.costs[lvl];
      const affordable = canAffordUpgrade(state, key);

      const pips = Array.from({ length: spec.maxLevel }, (_, i) =>
        `<span class="pip ${i < lvl ? 'filled' : ''}"></span>`
      ).join('');

      const card = document.createElement('div');
      card.className = 'upgrade-card';
      card.innerHTML = `
        <div class="upg-head">
          <span class="upg-node">${spec.nodeLabel}</span>
          <span class="upg-name">${spec.name}</span>
          <div class="upg-pips">${pips}</div>
        </div>
        <div class="upg-desc">${spec.summary}</div>
        <div class="upg-foot">
          <span class="upg-cost">${
            isMax
              ? 'MAX CALIBRATION'
              : `${cost.alloys} ALLOYS${cost.samples > 0 ? ` · ${cost.samples} SAMPLE${cost.samples > 1 ? 'S' : ''}` : ''}`
          }</span>
          <button class="btn-upg" ${!affordable ? 'disabled' : ''}>${isMax ? 'MAXED' : 'UPGRADE'}</button>
        </div>
      `;
      const btn = card.querySelector('.btn-upg');
      btn.addEventListener('click', () => {
        if (applyUpgrade(state, key)) {
          this.handlers.onUpgradeApplied();
          this.sync(state);
        }
      });
      this.upgradesGrid.appendChild(card);
    }

    const needRepair = state.ship.hull < state.ship.maxHull && state.resources.alloys >= 10;
    this.btnRepair.disabled = !needRepair;
    this.btnRepair.textContent = `REPAIR +25 HULL [-10 ALLOYS]`;

    // Codex
    const pct = Math.round((state.chartedCount / state.sectorConfig.requiredSignals) * 100);
    this.codexProgress.textContent = `${state.sectorConfig.name}: ${state.chartedCount}/${state.sectorConfig.requiredSignals} SIGNALS CHARTED (${Math.min(100, pct)}%)`;

    this.codexList.innerHTML = state.discoveryLog
      .map(
        (entry) => `
      <div class="codex-entry rarity-${entry.rarity.toLowerCase()}">
        <div class="codex-top">
          <span class="codex-title">${entry.name}</span>
          <span class="codex-badge">${entry.rarity}</span>
        </div>
        <div class="codex-meta">${entry.sector} · COORD (${entry.coords}) · T+${entry.timeStr}</div>
        <div class="codex-detail">${entry.detail}</div>
      </div>`
      )
      .join('');
  }

  renderEnd(state) {
    const win = state.mode === 'victory';
    this.endTitle.textContent = win ? 'CARTOGRAPHY EXPEDITION COMPLETE' : 'SIGNAL LOST — HULL BREACH';
    this.endTitle.style.color = win ? '#10B981' : '#F43F5E';
    this.endSummary.innerHTML = `
      <div>SECTOR REACHED: <strong>${state.sectorConfig.code} (${state.sectorConfig.name})</strong></div>
      <div>TOTAL SCORE: <strong>${state.score}</strong></div>
      <div>SIGNALS LOGGED: <strong>${state.discoveryLog.length}</strong></div>
      <div>SURPLUS: <strong>${state.resources.alloys} ALLOYS · ${state.resources.samples} SAMPLES</strong></div>
    `;
  }
}
