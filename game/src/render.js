// render.js — the camera, the cars, the smoke and the skid marks.
// One job: draw one frame of the world. The HUD lives in hud.js.

import { CAR_LENGTH, CAR_WIDTH } from "./car.js";

export class Camera {
  constructor() {
    this.x = 0;
    this.y = 0;
    this.zoom = 0.62;
    this.shake = 0;
  }

  follow(car, dt) {
    const look = 0.32;
    const tx = car.x + car.vx * look;
    const ty = car.y + car.vy * look;
    const k = Math.min(1, 3.2 * dt);
    this.x += (tx - this.x) * k;
    this.y += (ty - this.y) * k;
    const speed = Math.hypot(car.vx, car.vy);
    const wantZoom = 0.64 - Math.min(0.16, speed / 4200) - (car.nitro > 0 ? 0.03 : 0);
    this.zoom += (wantZoom - this.zoom) * Math.min(1, 1.5 * dt);
    this.shake = Math.max(0, this.shake - dt * 2.2);
  }

  apply(ctx, w, h) {
    const sx = (Math.random() - 0.5) * this.shake * 14;
    const sy = (Math.random() - 0.5) * this.shake * 14;
    ctx.setTransform(
      this.zoom, 0, 0, this.zoom,
      w / 2 - this.x * this.zoom + sx,
      h / 2 - this.y * this.zoom + sy
    );
  }
}

export class Effects {
  constructor() {
    this.particles = [];
    this.skids = [];
  }

  puff(x, y, vx, vy, size, color, life) {
    if (this.particles.length > 320) this.particles.shift();
    this.particles.push({ x, y, vx, vy, size, color, life, max: life });
  }

  driftSmoke(car) {
    const back = -CAR_LENGTH / 2;
    for (const side of [-1, 1]) {
      const wx = car.x + Math.cos(car.angle) * back - Math.sin(car.angle) * side * (CAR_WIDTH / 2);
      const wy = car.y + Math.sin(car.angle) * back + Math.cos(car.angle) * side * (CAR_WIDTH / 2);
      this.puff(wx, wy, -car.vx * 0.1 + (Math.random() - 0.5) * 30, -car.vy * 0.1 + (Math.random() - 0.5) * 30, 10 + Math.random() * 8, "200,200,200", 0.7);
    }
  }

  dust(car) {
    this.puff(
      car.x - Math.cos(car.angle) * 20, car.y - Math.sin(car.angle) * 20,
      (Math.random() - 0.5) * 40, (Math.random() - 0.5) * 40,
      8 + Math.random() * 8, "190,160,110", 0.6
    );
  }

  nitroFlame(car) {
    const bx = car.x - Math.cos(car.angle) * (CAR_LENGTH / 2 + 6);
    const by = car.y - Math.sin(car.angle) * (CAR_LENGTH / 2 + 6);
    const colors = ["255,180,40", "255,120,20", "255,220,120"];
    this.puff(bx, by, -Math.cos(car.angle) * 120, -Math.sin(car.angle) * 120, 9 + Math.random() * 6, colors[(Math.random() * 3) | 0], 0.3);
  }

  spark(x, y) {
    for (let i = 0; i < 6; i++) {
      this.puff(x, y, (Math.random() - 0.5) * 260, (Math.random() - 0.5) * 260, 3 + Math.random() * 3, "255,220,80", 0.35);
    }
  }

  skidSegment(car) {
    if (this.skids.length > 260) this.skids.shift();
    const back = -CAR_LENGTH / 2 + 4;
    for (const side of [-1, 1]) {
      const wx = car.x + Math.cos(car.angle) * back - Math.sin(car.angle) * side * (CAR_WIDTH / 2 - 3);
      const wy = car.y + Math.sin(car.angle) * back + Math.cos(car.angle) * side * (CAR_WIDTH / 2 - 3);
      const px = wx - car.vx * 0.016;
      const py = wy - car.vy * 0.016;
      this.skids.push({ x1: px, y1: py, x2: wx, y2: wy, life: 4 });
    }
  }

  step(dt) {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - 2 * dt;
      p.vy *= 1 - 2 * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const s of this.skids) s.life -= dt;
    this.skids = this.skids.filter((s) => s.life > 0);
  }

  drawWorld(ctx) {
    // Skid marks fade from black to nothing.
    ctx.lineCap = "round";
    for (const s of this.skids) {
      ctx.strokeStyle = `rgba(20, 18, 16, ${Math.min(0.55, s.life * 0.16)})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    }
    for (const p of this.particles) {
      const a = Math.max(0, p.life / p.max) * 0.55;
      ctx.fillStyle = `rgba(${p.color}, ${a})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1.6 - p.life / p.max * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// Draw one car, top-down, facing its angle. Shape differs by def.shape so
// cars are told apart by silhouette as well as colour.
export function drawCar(ctx, car) {
  const def = car.def;
  ctx.save();
  ctx.translate(car.x, car.y);
  // Shadow.
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.ellipse(3, 5, CAR_LENGTH / 2 + 2, CAR_WIDTH / 2 + 2, car.angle, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(car.angle);
  if (car.wobble > 0.2) ctx.rotate((Math.random() - 0.5) * 0.05 * car.wobble);

  // Wheels: front pair steers with the wheel.
  ctx.fillStyle = "#111827";
  const steer = (car.steerVis || 0) * 0.38;
  for (const [wx, wy, front] of [
    [13, -11, true], [13, 11, true], [-13, -11, false], [-13, 11, false],
  ]) {
    ctx.save();
    ctx.translate(wx, wy);
    if (front) ctx.rotate(steer);
    ctx.fillRect(-6, -3.5, 12, 7);
    ctx.restore();
  }

  // Body by silhouette.
  ctx.fillStyle = def.color;
  ctx.strokeStyle = def.dark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (def.shape === "coupe") {
    ctx.moveTo(24, 0);
    ctx.lineTo(16, -10);
    ctx.lineTo(-16, -10);
    ctx.lineTo(-23, -6);
    ctx.lineTo(-23, 6);
    ctx.lineTo(-16, 10);
    ctx.lineTo(16, 10);
    ctx.closePath();
  } else if (def.shape === "muscle") {
    ctx.moveTo(23, -8);
    ctx.lineTo(18, -12);
    ctx.lineTo(-18, -12);
    ctx.lineTo(-23, -8);
    ctx.lineTo(-23, 8);
    ctx.lineTo(-18, 12);
    ctx.lineTo(18, 12);
    ctx.lineTo(23, 8);
    ctx.closePath();
  } else {
    // hatch
    ctx.roundRect(-22, -11, 44, 22, 9);
  }
  ctx.fill();
  ctx.stroke();

  // Cabin + stripe.
  ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
  if (def.shape === "muscle") {
    ctx.fillRect(-8, -8, 16, 16);
    ctx.fillStyle = def.dark;
    ctx.fillRect(10, -3, 10, 6);
  } else if (def.shape === "coupe") {
    ctx.beginPath();
    ctx.ellipse(-2, 0, 11, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.roundRect(-6, -8, 15, 16, 5);
    ctx.fill();
  }
  // Spoiler for the fast shapes.
  if (def.shape !== "hatch") {
    ctx.fillStyle = def.dark;
    ctx.fillRect(-24, -12, 4, 24);
  }
  // Racing number on the roof.
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 11px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(car.number || "8", 0, 0.5);
  ctx.restore();

  // Player marker: a small white chevron above the car.
  if (car.isPlayer) {
    ctx.save();
    ctx.translate(car.x, car.y - 34);
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "rgba(0,0,0,0.5)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(-7, -4);
    ctx.lineTo(7, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
