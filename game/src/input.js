// Keyboard and mouse input. Two players share one keyboard; the mouse
// only ever clicks buttons. Keys are tracked as "held" plus a per-frame
// "just pressed" queue so a tap is never lost between frames.

export const P1_KEYS = {
  left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
  light: 'KeyF', heavy: 'KeyG', special: 'KeyH',
};
export const P2_KEYS = {
  left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
  light: 'Comma', heavy: 'Period', special: 'Slash',
};

export function createInput() {
  const input = {
    held: new Set(),
    pressed: new Set(),
    mouse: { x: 0, y: 0, clicked: false },
    // Logical (1280x720) mouse position; the canvas scales to fit the window.
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    attach(canvas) {
      window.addEventListener('keydown', (event) => {
        if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Slash'].includes(event.code)) {
          event.preventDefault();
        }
        if (!event.repeat) this.pressed.add(event.code);
        this.held.add(event.code);
      });
      window.addEventListener('keyup', (event) => {
        this.held.delete(event.code);
      });
      window.addEventListener('blur', () => {
        this.held.clear();
        this.pressed.clear();
      });
      canvas.addEventListener('mousedown', (event) => {
        const rect = canvas.getBoundingClientRect();
        this.mouse.x = (event.clientX - rect.left) / this.scale;
        this.mouse.y = (event.clientY - rect.top) / this.scale;
        this.mouse.clicked = true;
      });
    },
    // Read one player's keys into a plain action object for this frame.
    readPlayer(map, facing) {
      const held = this.held;
      const pressed = this.pressed;
      // Holding away from the opponent is reported separately from the
      // block key: the fighter only blocks on it when the foe is close
      // (proximity blocking), so holding away at range still walks back.
      const away = facing > 0 ? map.left : map.right;
      return {
        left: held.has(map.left),
        right: held.has(map.right),
        jump: pressed.has(map.jump),
        block: held.has(map.block),
        away: held.has(away),
        light: pressed.has(map.light),
        heavy: pressed.has(map.heavy),
        special: pressed.has(map.special),
      };
    },
    // True once for the frame the key went down.
    wasPressed(code) {
      return this.pressed.has(code);
    },
    isHeld(code) {
      return this.held.has(code);
    },
    // Call at the end of every frame: taps are consumed exactly once.
    endFrame() {
      this.pressed.clear();
      this.mouse.clicked = false;
    },
  };
  return input;
}
