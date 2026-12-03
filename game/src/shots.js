// shots.js — deterministic scenes for the entry's screenshots.
// One job: put the race in a photogenic state when ?shot= is in the URL.
// The screenshots are real renders of the game's own code, just staged.

import { RACE } from "./config.js";
import { mulberry32 } from "./track.js";

// Place a car at a distance along the track with a speed and a lane.
function placeCar(race, car, dist, lateral, speed) {
  const p = race.track.pointAt(dist);
  car.placeAt(p, lateral, p.angle);
  car.speed = speed;
  const fwd = { x: Math.cos(p.angle), y: Math.sin(p.angle) };
  car.vx = fwd.x * speed;
  car.vy = fwd.y * speed;
  car.dist = p.dist;
  car.progress = p.dist;
  car.nearestIndex = p.index;
}

export function applyShot(race, effects, name) {
  const track = race.track;
  const L = track.length;
  const rng = mulberry32(4242);
  const cars = race.cars;
  const player = race.player;

  // Everyone starts the scene with a full-ish nitro meter and lap times,
  // so the HUD reads as a race in progress, not a fresh start.
  for (const car of cars) {
    car.nitroCharge = 0.55 + rng() * 0.4;
    car.lapStart = 0;
    car.bestLap = 62 + rng() * 8;
    car.lastLap = 64 + rng() * 6;
  }
  race.time = 95 + rng() * 40;

  if (name === "start") {
    // Grid + countdown lights. The race object is already on the grid.
    race.phase = "countdown";
    race.phaseTime = 2.35; // shows "1" with the lights red
    race.time = 0;
    return;
  }

  if (name === "drift") {
    // Hairpin, lap 2: the player slides through with the pack behind.
    race.phase = "racing";
    player.lap = 2;
    placeCar(race, player, L * 0.615, -18, 430);
    player.drifting = true;
    player.skid = 0.9;
    // Pre-seed skid marks through the corner so the shot shows the slide.
    for (let i = 0; i < 40; i++) {
      const p = track.pointAt(L * 0.615 - i * 14);
      effects.skids.push({
        x1: p.x - 8, y1: p.y + 6, x2: p.x + 8, y2: p.y - 6, life: 4,
      });
    }
    cars.slice(1).forEach((car, i) => {
      placeCar(race, car, L * 0.615 - 55 - i * 48, (i % 3 - 1) * 40, 400 - i * 12);
    });
    player.progress = player.dist + L; // lap 2 progress
    cars.slice(1).forEach((car, i) => {
      car.progress = car.dist + L - 55 - i * 48;
    });
    return;
  }

  if (name === "finish") {
    // Just after the line: the results table over the finished race.
    race.phase = "racing";
    player.lap = 3;
    placeCar(race, player, L * 0.995, 0, 520);
    cars.slice(1).forEach((car, i) => {
      placeCar(race, car, L * 0.995 - 90 - i * 70, (i % 3 - 1) * 36, 470 - i * 10);
    });
    player.progress = player.dist + L * 2;
    cars.slice(1).forEach((car, i) => {
      car.progress = car.dist + L * 2 - 90 - i * 70;
    });
    // Let the finish trigger on the next steps: arm the checkpoint.
    player.checkpoint = true;
    race.time = 198.4;
    return;
  }

  // Default: "cover" — mid-race pack at the switchback, lap 2, P3.
  race.phase = "racing";
  player.lap = 2;
  const sw = L * 0.335; // the switchback dip
  placeCar(race, player, sw, 8, 460);
  player.progress = sw + L;
  // Two rivals ahead, four behind, close enough to read as a pack.
  const pack = [
    [sw + 95, -30, 470],
    [sw + 48, 34, 465],
    [sw - 42, -38, 455],
    [sw - 88, 26, 450],
    [sw - 130, -12, 448],
    [sw - 175, 40, 445],
    [sw - 220, -28, 440],
  ];
  cars.slice(1).forEach((car, i) => {
    const [d, lat, sp] = pack[i];
    placeCar(race, car, d, lat, sp);
    car.progress = d + L;
  });
  // A rival mid-drift ahead, for smoke and a story in the frame.
  cars[1].drifting = true;
  cars[1].skid = 0.8;
  race.time = 132.7;
}
