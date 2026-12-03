// ai.js — the rival driver: follow the racing line, brake for corners,
// keep the field close with rubber-banding, and use nitro on straights.
// One job: decide one rival's controls each step.

import { TUNE } from "./config.js";

export class AiDriver {
  constructor(car, skill, seed) {
    this.car = car;
    this.skill = skill; // 0..1, higher is faster and cleaner
    this.lane = (seed % 5 - 2) * 26; // each rival holds its own line
    this.nitroTimer = 2 + (seed % 7);
    this.wobble = seed * 0.37;
  }

  // Returns {throttle, brake, steer, drift, nitro} for this step.
  controls(track, dt, playerProgress) {
    const car = this.car;
    const look = track.pointAt(car.dist + TUNE.aiLookahead);
    const near = track.pointAt(car.dist + 130);

    // Target point: ahead on the racing line, offset into my lane.
    const tx = look.x + Math.cos(look.angle + Math.PI / 2) * this.lane;
    const ty = look.y + Math.sin(look.angle + Math.PI / 2) * this.lane;
    const dx = tx - car.x;
    const dy = ty - car.y;
    const want = Math.atan2(dy, dx);
    let steer = want - car.angle;
    while (steer > Math.PI) steer -= 2 * Math.PI;
    while (steer < -Math.PI) steer += 2 * Math.PI;
    steer = Math.max(-1, Math.min(1, steer * 2.2));

    // Corner ahead? Brake early so the corner rewards it.
    const curv = track.curv[near.index] || 0;
    const cornerSpeed = 560 - curv * 900;
    const targetSpeed = Math.max(210, cornerSpeed) * (0.86 + this.skill * 0.14);

    // Rubber-band: a rival far behind the player gets a little faster,
    // one far ahead a little slower, so the field stays close all race.
    const gap = playerProgress - car.progress;
    const band = Math.max(-TUNE.rubberBand, Math.min(TUNE.rubberBand, gap * 0.02));
    const wantSpeed = targetSpeed + band;

    const throttle = car.speed < wantSpeed ? 1 : 0;
    const brake = car.speed > wantSpeed + 60 ? 1 : 0;

    // Nitro on a straight when the meter is full.
    this.nitroTimer -= dt;
    const nitro = this.nitroTimer <= 0 && curv < 0.12 && car.nitroCharge > 0.6;
    if (nitro) this.nitroTimer = 4 + (this.wobble % 3);

    // A little human wobble on the wheel.
    this.wobble += dt;
    const wob = Math.sin(this.wobble * 1.7) * 0.05;
    return { throttle, brake, steer: steer + wob, drift: false, nitro };
  }
}
