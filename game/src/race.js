// race.js — the race itself: its phases, its laps, its positions, its clock.
// One job: know where every car stands and what happens next.

import { RACE } from "./config.js";
import { Car, collideCars, CAR_RADIUS } from "./car.js";
import { AiDriver } from "./ai.js";
import { mulberry32 } from "./track.js";

export class Race {
  constructor(track, playerDef, aiDefs) {
    this.track = track;
    this.time = 0;
    this.phase = "menu"; // menu | countdown | racing | finished
    this.phaseTime = 0;
    this.banner = "";
    this.bannerColor = "#fbbf24";
    this.bannerUntil = 0;
    this.messages = [];
    this.player = new Car(playerDef, true, "YOU");
    this.player.number = "7";
    this.cars = [this.player];
    const rng = mulberry32(77);
    aiDefs.forEach((d, i) => {
      const def = {
        id: d.name.toLowerCase(),
        name: d.name,
        color: d.color,
        dark: d.dark,
        shape: ["hatch", "coupe", "muscle"][i % 3],
        topSpeed: 470 + d.skill * 120,
        accel: 270 + d.skill * 70,
        grip: 5.2 + d.skill * 1.2,
        drift: 1.0,
      };
      const car = new Car(def, false, d.name);
      car.number = String(i + 2);
      car.driver = new AiDriver(car, d.skill, 11 + i * 13);
      this.cars.push(car);
    });
    this._grid();
    this._countdownBeeps = 0;
  }

  _grid() {
    // Grid: two columns behind the start line, player at the back (P8).
    const order = [...this.cars].reverse();
    order.forEach((car, i) => {
      const row = Math.floor(i / 2);
      const col = i % 2 === 0 ? -1 : 1;
      const back = 60 + row * RACE.gridGapY;
      const lat = col * 34;
      const p = this.track.pointAt(-back);
      car.placeAt(p, lat, p.angle);
      car.lapStart = 0;
    });
  }

  start() {
    this.phase = "countdown";
    this.phaseTime = 0;
    this.time = 0;
    this._countdownBeeps = 0;
    for (const car of this.cars) {
      car.lap = 1;
      car.progress = car.dist;
      car.checkpoint = false;
      car.finished = false;
      car.finishTime = 0;
      car.lapTimes = [];
      car.bestLap = 0;
      car.lastLap = 0;
      car.lapStart = 0;
      car.nitroCharge = 0.4;
    }
  }

  positionOf(car) {
    let pos = 1;
    for (const other of this.cars) {
      if (other === car) continue;
      if (other.progress > car.progress) pos++;
    }
    return pos;
  }

  standings() {
    const done = this.cars.filter((c) => c.finished);
    const racing = this.cars.filter((c) => !c.finished);
    done.sort((a, b) => a.finishTime - b.finishTime);
    racing.sort((a, b) => b.progress - a.progress);
    return [...done, ...racing].map((car) => ({
      car,
      time: car.finished ? car.finishTime : this.time,
    }));
  }

  showBanner(text, color, seconds) {
    this.banner = text;
    this.bannerColor = color || "#fbbf24";
    this.bannerUntil = this.time + seconds;
  }

  addMessage(text, x, y, color) {
    this.messages.push({ text, x, y, color: color || "#fbbf24", life: 1.4 });
  }

  // One fixed step. input: the player's drive controls. sound: SoundBank.
  step(input, dt, sound) {
    this.time += dt;
    this.phaseTime += dt;
    if (this.banner && this.time > this.bannerUntil) this.banner = "";
    for (const m of this.messages) {
      m.life -= dt;
      m.y -= 26 * dt;
    }
    this.messages = this.messages.filter((m) => m.life > 0);

    if (this.phase === "countdown") {
      const n = 3 - Math.floor(this.phaseTime);
      if (sound && n !== this._countdownBeeps) {
        this._countdownBeeps = n;
        if (n > 0) sound.beep(440, 0.16);
        else sound.beep(880, 0.5);
      }
      if (this.phaseTime >= 3.0) {
        this.phase = "racing";
        this.showBanner("GO!", "#22c55e", 0.9);
        for (const car of this.cars) car.lapStart = this.time;
      }
      return;
    }
    if (this.phase !== "racing") return;

    // Player.
    const ctrl = input;
    this.player.steerVis = ctrl.steer;
    const prevPos = this.positionOf(this.player);
    this.player.step(ctrl, dt, this.track, this.time);
    if (this.player.drifting && Math.abs(this.player.speed) > 150) {
      this.effects?.driftSmoke(this.player);
      this.effects?.skidSegment(this.player);
    }
    if (this.player.offTrack && Math.abs(this.player.speed) > 120) {
      this.effects?.dust(this.player);
    }
    if (this.player.nitro > 0) this.effects?.nitroFlame(this.player);

    // Nitro pads refill the meter.
    for (const pad of this.track.padPositions) {
      const d = Math.hypot(this.player.x - pad.x, this.player.y - pad.y);
      if (d < 70 && this.player.nitroCharge < 1) {
        this.player.nitroCharge = Math.min(1, this.player.nitroCharge + dt * 1.4);
      }
    }
    // Drift bonus popup.
    if (this.player.drifting && Math.abs(this.player.speed) > 200 && Math.random() < dt * 2) {
      this.addMessage("DRIFT +", this.player.x, this.player.y - 44, "#67e8f9");
    }

    // Rivals.
    for (const car of this.cars) {
      if (car.isPlayer || car.finished) continue;
      const c = car.driver.controls(this.track, dt, this.player.progress);
      car.steerVis = c.steer;
      car.step(c, dt, this.track, this.time);
      if (car.nitro > 0) this.effects?.nitroFlame(car);
    }

    // Car-to-car collisions.
    for (let i = 0; i < this.cars.length; i++) {
      for (let j = i + 1; j < this.cars.length; j++) {
        const a = this.cars[i];
        const b = this.cars[j];
        const d = Math.hypot(b.x - a.x, b.y - a.y);
        if (d < CAR_RADIUS * 2 - 4) {
          collideCars(a, b);
          this.cameraShaker?.(0.5);
          if (a.isPlayer || b.isPlayer) this.effects?.spark((a.x + b.x) / 2, (a.y + b.y) / 2);
        }
      }
    }

    // Laps and finishes.
    for (const car of this.cars) {
      if (car.finished) continue;
      if (car.lapCrossed(this.track)) {
        car.resetLap(this.time);
        if (car.lap > RACE.laps) {
          car.finished = true;
          car.finishTime = this.time;
          if (car.isPlayer) {
            sound?.fanfare();
            this.showBanner(
              this.positionOf(car) === 1 ? "YOU WIN!" : `FINISHED P${this.positionOf(car)}`,
              "#22c55e",
              2.5
            );
          }
        } else if (car.isPlayer) {
          if (car.lap === RACE.laps) this.showBanner("FINAL LAP", "#fbbf24", 1.6);
          else this.showBanner(`LAP ${car.lap}`, "#ffffff", 1.2);
        }
      }
    }

    // Position change flash.
    const newPos = this.positionOf(this.player);
    if (newPos < prevPos) {
      this.addMessage(`P${newPos}!`, this.player.x, this.player.y - 56, "#22c55e");
    }

    // Race ends when the player finishes (results show at once).
    if (this.player.finished) {
      this.phase = "finished";
      this.phaseTime = 0;
    }

    // Sound follows the player.
    if (sound) {
      sound.engine(this.player.speed, this.player.def.topSpeed, this.player.nitro > 0);
      sound.skid(this.player.skid);
    }
  }
}
