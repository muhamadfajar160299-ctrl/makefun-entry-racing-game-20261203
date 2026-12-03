// car.js — one racing car: its state, its arcade physics, its collisions.
// One job: move a car believably and keep cars out of each other.

import { TUNE, TRACK_HALF } from "./config.js";

export const CAR_LENGTH = 46;
export const CAR_WIDTH = 22;
export const CAR_RADIUS = 17;

export class Car {
  constructor(def, isPlayer, name) {
    this.def = def;
    this.isPlayer = isPlayer;
    this.name = name;
    this.x = 0;
    this.y = 0;
    this.angle = 0;
    this.speed = 0; // forward speed along the car's heading
    this.vx = 0;
    this.vy = 0;
    this.drifting = false;
    this.offTrack = false;
    this.nitro = 0; // seconds of boost left
    this.nitroCharge = 0; // 0..1 meter, filled by pads and drifting
    this.lap = 1;
    this.dist = 0; // distance along the track (0..length)
    this.progress = 0; // total distance raced (keeps growing past the line)
    this.checkpoint = false; // passed the mid-lap checkpoint
    this.finished = false;
    this.finishTime = 0;
    this.lapStart = 0;
    this.lastLap = 0;
    this.bestLap = 0;
    this.lapTimes = [];
    this.nearestIndex = 0;
    this.skid = 0; // 0..1 how hard the tyres are sliding
    this.wobble = 0;
  }

  placeAt(point, lateral, angle) {
    const nx = Math.cos(angle + Math.PI / 2);
    const ny = Math.sin(angle + Math.PI / 2);
    this.x = point.x + nx * lateral;
    this.y = point.y + ny * lateral;
    this.angle = angle;
    this.speed = 0;
    this.vx = 0;
    this.vy = 0;
    this.dist = point.dist;
    this.progress = point.dist;
    this.nearestIndex = point.index;
  }

  // Drive the car one step. ctrl: {throttle 0..1, brake 0..1, steer -1..1,
  // drift bool, nitro bool}. dt in seconds. track gives the road.
  step(ctrl, dt, track, time) {
    const def = this.def;
    const forward = { x: Math.cos(this.angle), y: Math.sin(this.angle) };

    // Nitro: a short burst, only while the meter has charge.
    if (ctrl.nitro && this.nitroCharge > 0.25 && this.nitro <= 0) {
      this.nitro = TUNE.nitroTime;
      this.nitroCharge = Math.max(0, this.nitroCharge - 0.25);
    }
    const boosting = this.nitro > 0;
    if (boosting) this.nitro -= dt;

    const topSpeed =
      def.topSpeed * (boosting ? TUNE.nitroTopFactor : 1) * (this.offTrack ? TUNE.grassTopFactor : 1);

    // Longitudinal: throttle, brake, drag.
    if (ctrl.throttle > 0) {
      const a = def.accel * ctrl.throttle + (boosting ? TUNE.nitroAccel : 0);
      this.speed += a * dt;
    }
    if (ctrl.brake > 0) {
      this.speed -= TUNE.brake * ctrl.brake * dt;
      if (this.speed < 0) this.speed = Math.max(this.speed, -TUNE.reverseTop);
    }
    // Rolling drag + off-track drag.
    const drag = this.offTrack ? 1 - TUNE.offTrackDrag * dt * 3 : 1 - 0.12 * dt;
    this.speed *= drag;
    if (this.speed > topSpeed) this.speed = Math.max(topSpeed, this.speed - 500 * dt);
    if (Math.abs(this.speed) < 2 && ctrl.throttle === 0) this.speed = 0;

    // Steering: less bite at very low speed, more when drifting.
    const speedFactor = Math.min(1, Math.abs(this.speed) / 220);
    this.drifting = !!ctrl.drift && Math.abs(this.speed) > 120;
    const steerRate =
      TUNE.steerRate * (this.drifting ? TUNE.driftSteerBoost : 1) * (0.35 + 0.65 * speedFactor);
    this.angle += ctrl.steer * steerRate * dt * Math.sign(this.speed || 1);

    // Velocity: mostly forward, with lateral slip that grip bleeds away.
    const fvx = forward.x * this.speed;
    const fvy = forward.y * this.speed;
    const grip = def.grip * (this.drifting ? TUNE.driftGripFactor : 1);
    const k = Math.min(1, grip * dt);
    this.vx += (fvx - this.vx) * k;
    this.vy += (fvy - this.vy) * k;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Slide amount, for smoke, sound and the HUD.
    const latVx = this.vx - forward.x * (this.vx * forward.x + this.vy * forward.y);
    const latVy = this.vy - forward.y * (this.vx * forward.x + this.vy * forward.y);
    this.skid = Math.min(1, Math.hypot(latVx, latVy) / 260);
    if (this.drifting && Math.abs(this.speed) > 150) {
      this.nitroCharge = Math.min(1, this.nitroCharge + TUNE.driftChargeRate * dt * 0.4);
    }

    // Where am I on the track?
    const near = track.nearest(this.x, this.y, this.nearestIndex);
    if (near) {
      this.nearestIndex = near.index;
      const prevDist = this.dist;
      this.dist = near.dist;
      this.offTrack = Math.abs(near.lateral) > TRACK_HALF;
      // Progress only grows when moving forward along the loop.
      let d = this.dist - prevDist;
      if (d < -track.length / 2) d += track.length;
      if (d > track.length / 2) d -= track.length;
      if (d > -40) this.progress += Math.max(0, d);
      if (this.dist > track.length * 0.5) this.checkpoint = true;
    }
    return this;
  }

  // Crossing the start line with the checkpoint armed counts a lap.
  lapCrossed(track) {
    if (!this.checkpoint) return false;
    // Detect the wrap: dist jumped from near the end to near the start.
    return this.dist < track.length * 0.05;
  }

  resetLap(time) {
    this.lap += 1;
    this.checkpoint = false;
    const lapTime = time - this.lapStart;
    this.lapStart = time;
    if (lapTime > 0) {
      this.lapTimes.push(lapTime);
      this.lastLap = lapTime;
      if (!this.bestLap || lapTime < this.bestLap) this.bestLap = lapTime;
    }
  }
}

// Push two overlapping cars apart and trade a little speed. Cheap circles.
export function collideCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = CAR_RADIUS * 2 - 4;
  if (d >= min || d === 0) return;
  const nx = dx / d;
  const ny = dy / d;
  const overlap = (min - d) / 2;
  a.x -= nx * overlap;
  a.y -= ny * overlap;
  b.x += nx * overlap;
  b.y += ny * overlap;
  const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (rel < 0) {
    const imp = -rel * TUNE.collisionRestitution;
    a.vx -= nx * imp;
    a.vy -= ny * imp;
    b.vx += nx * imp;
    b.vy += ny * imp;
    a.speed *= 0.97;
    b.speed *= 0.97;
    a.wobble = 1;
    b.wobble = 1;
  }
}
