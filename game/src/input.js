// input.js — keyboard and mouse, in one place.
// One job: tell the game what the player is pressing and clicking.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, clicked: false, down: false };
    this._pressed = new Set();
    window.addEventListener("keydown", (e) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) {
        e.preventDefault();
      }
      if (!e.repeat) this._pressed.add(e.key.toLowerCase());
      this.keys.add(e.key.toLowerCase());
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener("blur", () => {
      this.keys.clear();
      this._pressed.clear();
    });
    canvas.addEventListener("mousemove", (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
      this.mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
    });
    canvas.addEventListener("mousedown", (e) => {
      this.mouse.down = true;
      this.mouse.clicked = true;
      const r = canvas.getBoundingClientRect();
      this.mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
      this.mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
    });
    window.addEventListener("mouseup", () => (this.mouse.down = false));
  }

  down(key) {
    return this.keys.has(key);
  }

  // True once, on the frame the key went down.
  pressed(key) {
    return this._pressed.has(key);
  }

  // Driving controls for the player car.
  drive() {
    const up = this.down("arrowup") || this.down("w");
    const dn = this.down("arrowdown") || this.down("s");
    const lf = this.down("arrowleft") || this.down("a");
    const rt = this.down("arrowright") || this.down("d");
    return {
      throttle: up ? 1 : 0,
      brake: dn ? 1 : 0,
      steer: (lf ? -1 : 0) + (rt ? 1 : 0),
      drift: this.down(" "),
      nitro: this.down("shift"),
    };
  }

  clickedIn(x, y, w, h) {
    const m = this.mouse;
    return m.clicked && m.x >= x && m.x <= x + w && m.y >= y && m.y <= y + h;
  }

  endFrame() {
    this._pressed.clear();
    this.mouse.clicked = false;
  }
}
