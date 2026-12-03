// main.js — boot, the game loop, and the wiring between every module.
// One job: run Terrace GP. The game is static files; this is its entry.

import { Track } from "./track.js";
import { Race } from "./race.js";
import { Input } from "./input.js";
import { SoundBank } from "./audio.js";
import { Camera, Effects, drawCar } from "./render.js";
import { drawHud, drawMenu, drawResults } from "./hud.js";
import { applyShot } from "./shots.js";
import { CAR_DEFS, AI_DRIVERS, RACE, WORLD } from "./config.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const W = canvas.width;
const H = canvas.height;

const track = new Track();
track.buildLayer();

const input = new Input(canvas);
const sound = new SoundBank();
const camera = new Camera();
const effects = new Effects();

let carIndex = 0;
let race = new Race(track, CAR_DEFS[carIndex], AI_DRIVERS);
race.effects = effects;
race.cameraShaker = (v) => {
  camera.shake = Math.max(camera.shake, v);
};

// A handle for automated checks (headless playtests read race state here).
window.TERRACE = { race, track, version: "terrace-gp-1" };

const params = new URLSearchParams(location.search);
const shot = params.get("shot");
if (shot) {
  applyShot(race, effects, shot);
  camera.x = race.player.x;
  camera.y = race.player.y;
} else {
  camera.x = race.player.x;
  camera.y = race.player.y;
}

let paused = false;
let menuRects = null;
let last = performance.now();
let acc = 0;
const STEP = 1 / 60;

function restart() {
  race = new Race(track, CAR_DEFS[carIndex], AI_DRIVERS);
  race.effects = effects;
  race.cameraShaker = (v) => {
    camera.shake = Math.max(camera.shake, v);
  };
  window.TERRACE.race = race;
  camera.x = race.player.x;
  camera.y = race.player.y;
  camera.zoom = 0.62;
}

function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;

  // Menu / results input lives outside the fixed steps.
  if (race.phase === "menu") {
    if (input.pressed("enter")) {
      sound.ensure();
      race.start();
      sound.countdown();
    }
    if (input.pressed("arrowleft") || input.pressed("a")) {
      carIndex = (carIndex + CAR_DEFS.length - 1) % CAR_DEFS.length;
      restart();
    }
    if (input.pressed("arrowright") || input.pressed("d")) {
      carIndex = (carIndex + 1) % CAR_DEFS.length;
      restart();
    }
    if (menuRects) {
      for (const r of menuRects.cars) {
        if (input.clickedIn(r.x, r.y, r.w, r.h) && r.index !== carIndex) {
          carIndex = r.index;
          restart();
        }
      }
      if (menuRects.start && input.clickedIn(menuRects.start.x, menuRects.start.y, menuRects.start.w, menuRects.start.h)) {
        sound.ensure();
        race.start();
        sound.countdown();
      }
    }
  } else if (race.phase === "finished") {
    if (input.pressed("r") || input.mouse.clicked) {
      restart();
    }
  } else {
    if (input.pressed("p") || input.pressed("escape")) paused = !paused;
    if (input.pressed("m")) sound.toggleMute();
    if (input.mouse.clicked) sound.ensure();
  }

  if (!paused) {
    while (acc >= STEP) {
      if (race.phase === "racing" || race.phase === "countdown") {
        const ctrl = race.phase === "racing" ? input.drive() : { throttle: 0, brake: 0, steer: 0, drift: false, nitro: false };
        race.step(ctrl, STEP, sound);
        effects.step(STEP);
      }
      acc -= STEP;
    }
  }
  camera.follow(race.player, dt);
  // Keep the view inside the painted world: near the track's edges the
  // camera's speed look-ahead used to show the void beyond the layer
  // (a black band at the frame edge). The layer spans -260..WORLD+260.
  const halfW = W / 2 / camera.zoom;
  const halfH = H / 2 / camera.zoom;
  camera.x = Math.min(Math.max(camera.x, -260 + halfW), WORLD.width + 260 - halfW);
  camera.y = Math.min(Math.max(camera.y, -260 + halfH), WORLD.height + 260 - halfH);
  if (race.player.wobble > 0) race.player.wobble = Math.max(0, race.player.wobble - dt * 2);

  // Draw.
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#10130f";
  ctx.fillRect(0, 0, W, H);
  camera.apply(ctx, W, H);
  const layer = track.layer;
  ctx.drawImage(layer.canvas, -layer.offsetX, -layer.offsetY);
  effects.drawWorld(ctx);
  for (const car of race.cars) {
    if (!car.isPlayer) drawCar(ctx, car);
  }
  drawCar(ctx, race.player);
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  if (race.phase === "menu") {
    menuRects = drawMenu(ctx, W, H, { carIndex }, CAR_DEFS);
  } else if (race.phase === "finished") {
    drawHud(ctx, W, H, { race, player: race.player, cars: race.cars, track });
    drawResults(ctx, W, H, { race, player: race.player });
  } else {
    drawHud(ctx, W, H, { race, player: race.player, cars: race.cars, track });
  }

  input.endFrame();
}

requestAnimationFrame(frame);
