// Unified keyboard and mouse input manager for KEPLER WAKE.

export class InputManager {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.keys = {
      up: false,
      down: false,
      left: false,
      right: false,
      brake: false,
    };

    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    window.addEventListener('keyup', (e) => this.onKeyUp(e));
    canvas.addEventListener('mousedown', (e) => this.onMouseDown(e));
  }

  onKeyDown(e) {
    const k = e.key.toLowerCase();
    if (k === 'w' || e.key === 'ArrowUp') this.keys.up = true;
    else if (k === 's' || e.key === 'ArrowDown') this.keys.down = true;
    else if (k === 'a' || e.key === 'ArrowLeft') this.keys.left = true;
    else if (k === 'd' || e.key === 'ArrowRight') this.keys.right = true;
    else if (k === 'shift' || k === 'b') this.keys.brake = true;
    else if (e.code === 'Space') {
      e.preventDefault();
      this.callbacks.onPing();
    } else if (k === 'e' || e.key === 'Enter') {
      this.callbacks.onInteract();
    } else if (k === 'u' || e.key === 'Tab') {
      e.preventDefault();
      this.callbacks.onToggleUpgrades();
    } else if (k === 'f') {
      this.callbacks.onEmergencyCrack();
    } else if (k === 'm') {
      this.callbacks.onToggleMute();
    } else if (e.key === 'Escape') {
      this.callbacks.onEscape();
    }
  }

  onKeyUp(e) {
    const k = e.key.toLowerCase();
    if (k === 'w' || e.key === 'ArrowUp') this.keys.up = false;
    else if (k === 's' || e.key === 'ArrowDown') this.keys.down = false;
    else if (k === 'a' || e.key === 'ArrowLeft') this.keys.left = false;
    else if (k === 'd' || e.key === 'ArrowRight') this.keys.right = false;
    else if (k === 'shift' || k === 'b') this.keys.brake = false;
  }

  onMouseDown(e) {
    if (e.button !== 0) return;
    const rect = this.canvas.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * this.canvas.width;
    const sy = ((e.clientY - rect.top) / rect.height) * this.canvas.height;
    this.callbacks.onCanvasClick(sx, sy);
  }
}
