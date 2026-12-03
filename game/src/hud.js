// hud.js — everything drawn on top of the world: HUD, menu, results.
// One job: keep the interface readable and off the road.

import { RACE } from "./config.js";

export function fmtTime(t) {
  if (!t || !isFinite(t)) return "--:--.---";
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, "0")}`;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = "rgba(8, 10, 14, 0.72)";
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.lineWidth = 1;
  ctx.stroke();
}

// The in-race HUD. state: {race, player, cars, track, time}.
export function drawHud(ctx, W, H, state) {
  const { race, player, cars, track } = state;
  const pos = race.positionOf(player);
  ctx.textBaseline = "alphabetic";

  // Top-left: position + lap.
  panel(ctx, 16, 14, 168, 92);
  ctx.fillStyle = "#fff";
  ctx.font = "900 44px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(`P${pos}`, 30, 58);
  ctx.font = "700 15px sans-serif";
  ctx.fillStyle = "#fbbf24";
  ctx.fillText(`/ ${cars.length}`, 92, 56);
  ctx.fillStyle = "#e8e4d8";
  ctx.font = "700 19px sans-serif";
  ctx.fillText(`LAP ${Math.min(player.lap, RACE.laps)}/${RACE.laps}`, 30, 90);

  // Top-centre: race clock + best lap.
  panel(ctx, W / 2 - 130, 14, 260, 64);
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff";
  ctx.font = "700 26px sans-serif";
  ctx.fillText(fmtTime(race.time), W / 2, 44);
  ctx.fillStyle = "#9ca3af";
  ctx.font = "600 13px sans-serif";
  ctx.fillText(`BEST ${fmtTime(player.bestLap)}`, W / 2, 66);

  // Top-right: speed + nitro.
  panel(ctx, W - 216, 14, 200, 92);
  ctx.textAlign = "right";
  ctx.fillStyle = "#fff";
  ctx.font = "900 40px sans-serif";
  ctx.fillText(`${Math.round(Math.abs(player.speed) * 0.32)}`, W - 78, 56);
  ctx.font = "700 14px sans-serif";
  ctx.fillStyle = "#9ca3af";
  ctx.fillText("km/h", W - 30, 56);
  // Speed bar.
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.fillRect(W - 200, 66, 168, 8);
  ctx.fillStyle = player.nitro > 0 ? "#22d3ee" : "#f59e0b";
  ctx.fillRect(W - 200, 66, 168 * Math.min(1, Math.abs(player.speed) / player.def.topSpeed), 8);
  // Nitro meter.
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.fillRect(W - 200, 80, 168, 8);
  ctx.fillStyle = "#22d3ee";
  ctx.fillRect(W - 200, 80, 168 * player.nitroCharge, 8);
  ctx.fillStyle = "#67e8f9";
  ctx.font = "700 11px sans-serif";
  ctx.fillText("NITRO [SHIFT]", W - 32, 100);

  // Bottom-right: minimap.
  track.drawMinimap(ctx, W - 216, H - 158, 200, 142, cars);

  // Bottom-left: lap times.
  panel(ctx, 16, H - 96, 210, 80);
  ctx.textAlign = "left";
  ctx.fillStyle = "#9ca3af";
  ctx.font = "700 13px sans-serif";
  ctx.fillText("LAST LAP", 30, H - 68);
  ctx.fillStyle = "#fff";
  ctx.font = "700 19px sans-serif";
  ctx.fillText(fmtTime(player.lastLap), 30, H - 44);
  ctx.fillStyle = "#9ca3af";
  ctx.font = "700 13px sans-serif";
  ctx.fillText("BEST LAP", 130, H - 68);
  ctx.fillStyle = "#fbbf24";
  ctx.font = "700 19px sans-serif";
  ctx.fillText(fmtTime(player.bestLap), 130, H - 44);

  // Centre banners: countdown, GO, final lap, finish.
  ctx.textAlign = "center";
  if (race.phase === "countdown") {
    const n = 3 - Math.floor(race.phaseTime);
    ctx.fillStyle = "rgba(8,10,14,0.45)";
    ctx.beginPath();
    ctx.arc(W / 2, H / 2 - 40, 86, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = n > 0 ? "#ef4444" : "#22c55e";
    ctx.font = "900 92px sans-serif";
    ctx.fillText(n > 0 ? String(n) : "GO!", W / 2, H / 2 - 8);
    // Lights.
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < 3 - n || n <= 0 ? "#22c55e" : "#ef4444";
      ctx.beginPath();
      ctx.arc(W / 2 - 44 + i * 44, H / 2 + 62, 16, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (race.banner) {
    ctx.font = "900 54px sans-serif";
    ctx.fillStyle = race.bannerColor || "#fbbf24";
    ctx.strokeStyle = "rgba(0,0,0,0.6)";
    ctx.lineWidth = 8;
    ctx.strokeText(race.banner, W / 2, H / 2 - 120);
    ctx.fillText(race.banner, W / 2, H / 2 - 120);
  }

  // Floating score popups (drift bonuses).
  ctx.font = "800 20px sans-serif";
  for (const m of race.messages) {
    ctx.globalAlpha = Math.min(1, m.life);
    ctx.fillStyle = m.color;
    ctx.fillText(m.text, m.x, m.y);
  }
  ctx.globalAlpha = 1;

  // Off-track warning.
  if (player.offTrack && race.phase === "racing") {
    ctx.fillStyle = "#fca5a5";
    ctx.font = "800 18px sans-serif";
    ctx.fillText("OFF TRACK — SLOW!", W / 2, H - 178);
  }
}

// Title + car select. Returns the clickable rects for main.js.
export function drawMenu(ctx, W, H, state, cars) {
  ctx.fillStyle = "rgba(6, 8, 12, 0.55)";
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";
  ctx.fillStyle = "#fbbf24";
  ctx.font = "900 64px sans-serif";
  ctx.fillText("TERRACE GP", W / 2, 110);
  ctx.fillStyle = "#e8e4d8";
  ctx.font = "600 20px sans-serif";
  ctx.fillText("3 laps · 8 cars · one terraced hillside · Sawah Circuit", W / 2, 146);

  const rects = { cars: [], start: null };
  const cw = 250;
  const gap = 26;
  const total = cars.length * cw + (cars.length - 1) * gap;
  const x0 = (W - total) / 2;
  cars.forEach((def, i) => {
    const x = x0 + i * (cw + gap);
    const y = 210;
    const sel = state.carIndex === i;
    ctx.fillStyle = sel ? "rgba(245, 158, 11, 0.22)" : "rgba(8,10,14,0.72)";
    ctx.beginPath();
    ctx.roundRect(x, y, cw, 220, 14);
    ctx.fill();
    ctx.strokeStyle = sel ? "#f59e0b" : "rgba(255,255,255,0.25)";
    ctx.lineWidth = sel ? 3 : 1;
    ctx.stroke();
    // Car silhouette.
    ctx.save();
    ctx.translate(x + cw / 2, y + 78);
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.roundRect(-58, -15, 116, 30, 12);
    ctx.fill();
    ctx.fillStyle = "rgba(15,23,42,0.85)";
    ctx.beginPath();
    ctx.roundRect(-16, -11, 36, 22, 7);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = "#fff";
    ctx.font = "900 26px sans-serif";
    ctx.fillText(def.name, x + cw / 2, y + 150);
    ctx.fillStyle = "#9ca3af";
    ctx.font = "600 14px sans-serif";
    ctx.fillText(def.blurb, x + cw / 2, y + 176);
    ctx.fillStyle = "#fbbf24";
    ctx.font = "700 14px sans-serif";
    ctx.fillText(`TOP ${Math.round(def.topSpeed * 0.32)} km/h`, x + cw / 2, y + 202);
    rects.cars.push({ x, y, w: cw, h: 220, index: i });
  });

  // Start button.
  const bx = W / 2 - 130;
  const by = 480;
  ctx.fillStyle = "#f59e0b";
  ctx.beginPath();
  ctx.roundRect(bx, by, 260, 64, 12);
  ctx.fill();
  ctx.fillStyle = "#111827";
  ctx.font = "900 26px sans-serif";
  ctx.fillText("START RACE", W / 2, by + 42);
  rects.start = { x: bx, y: by, w: 260, h: 64 };

  ctx.fillStyle = "#9ca3af";
  ctx.font = "600 16px sans-serif";
  ctx.fillText("Arrows / WASD drive · SPACE drift · SHIFT nitro · P pause · M mute", W / 2, 590);
  ctx.fillText("Click a car, then START — or press ENTER", W / 2, 618);
  return rects;
}

// Results table after the finish.
export function drawResults(ctx, W, H, state) {
  ctx.fillStyle = "rgba(6, 8, 12, 0.72)";
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";
  ctx.fillStyle = "#fbbf24";
  ctx.font = "900 52px sans-serif";
  const pos = state.race.positionOf(state.player);
  ctx.fillText(pos === 1 ? "YOU WIN THE TERRACE!" : `FINISHED P${pos}`, W / 2, 120);
  const rows = state.race.standings();
  const y0 = 190;
  ctx.font = "700 20px sans-serif";
  rows.forEach((r, i) => {
    const y = y0 + i * 40;
    if (r.car.isPlayer) {
      ctx.fillStyle = "rgba(245,158,11,0.25)";
      ctx.fillRect(W / 2 - 330, y - 26, 660, 34);
    }
    ctx.fillStyle = r.car.isPlayer ? "#fbbf24" : "#e8e4d8";
    ctx.textAlign = "left";
    ctx.fillText(`P${i + 1}`, W / 2 - 320, y);
    ctx.fillStyle = r.car.def.color;
    ctx.fillRect(W / 2 - 260, y - 16, 18, 18);
    ctx.fillStyle = "#fff";
    ctx.fillText(r.car.name, W / 2 - 230, y);
    ctx.textAlign = "right";
    ctx.fillText(fmtTime(r.time), W / 2 + 180, y);
    ctx.fillStyle = "#9ca3af";
    ctx.font = "600 16px sans-serif";
    ctx.fillText(`BEST ${fmtTime(r.car.bestLap)}`, W / 2 + 320, y);
    ctx.font = "700 20px sans-serif";
  });
  ctx.fillStyle = "#9ca3af";
  ctx.font = "600 18px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Press R or click to race again", W / 2, y0 + rows.length * 40 + 40);
}
