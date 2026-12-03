// track.js — the Sawah Circuit: its geometry, its pre-rendered look, its minimap.
// One job: turn TRACK_POINTS into a drivable loop and a picture of it.

import { TRACK_POINTS, TRACK_WIDTH, TRACK_HALF, NITRO_PADS, PALETTE, WORLD } from "./config.js";

// Catmull-Rom through closed control points, sampled into a dense polyline.
function sampleCenterline(points, perSegment) {
  const pts = [];
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    for (let j = 0; j < perSegment; j++) {
      const t = j / perSegment;
      const t2 = t * t;
      const t3 = t2 * t;
      const x =
        0.5 *
        (2 * p1[0] +
          (-p0[0] + p2[0]) * t +
          (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
          (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y =
        0.5 *
        (2 * p1[1] +
          (-p0[1] + p2[1]) * t +
          (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
          (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      pts.push([x, y]);
    }
  }
  return pts;
}

// Seeded random: the same seed always draws the same trees and huts.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Track {
  constructor() {
    this.samples = sampleCenterline(TRACK_POINTS, 18);
    this.count = this.samples.length;
    this.cum = new Float64Array(this.count + 1);
    for (let i = 0; i < this.count; i++) {
      const a = this.samples[i];
      const b = this.samples[(i + 1) % this.count];
      this.cum[i + 1] = this.cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
    this.length = this.cum[this.count];
    // Curvature ahead: used by the AI to brake for corners.
    this.curv = new Float64Array(this.count);
    for (let i = 0; i < this.count; i++) {
      const a = this.samples[(i - 6 + this.count) % this.count];
      const b = this.samples[(i + 6) % this.count];
      const angA = Math.atan2(
        this.samples[(i + 1) % this.count][1] - this.samples[i][1],
        this.samples[(i + 1) % this.count][0] - this.samples[i][0]
      );
      const angB = Math.atan2(b[1] - a[1], b[0] - a[0]);
      let d = angB - angA;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      this.curv[i] = Math.abs(d);
    }
    this.layer = null;
    this.padPositions = NITRO_PADS.map((f) => this.pointAt(f * this.length));
  }

  // Position + heading at a distance along the loop.
  pointAt(dist) {
    let d = ((dist % this.length) + this.length) % this.length;
    let lo = 0;
    let hi = this.count;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (this.cum[mid] <= d) lo = mid;
      else hi = mid;
    }
    const a = this.samples[lo];
    const b = this.samples[(lo + 1) % this.count];
    const seg = this.cum[lo + 1] - this.cum[lo] || 1;
    const t = (d - this.cum[lo]) / seg;
    const x = a[0] + (b[0] - a[0]) * t;
    const y = a[1] + (b[1] - a[1]) * t;
    const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
    return { x, y, angle, index: lo, dist: d };
  }

  // Closest point on the loop to (x, y), searching a window around a hint.
  // Returns distance along the loop, lateral offset (+ = left of travel) and index.
  nearest(x, y, hint) {
    const win = 26;
    let best = null;
    let bestD2 = Infinity;
    const start = hint == null ? 0 : hint;
    const span = hint == null ? this.count : win * 2 + 1;
    for (let k = 0; k < span; k++) {
      const i = hint == null ? k : (start - win + k + this.count) % this.count;
      const a = this.samples[i];
      const b = this.samples[(i + 1) % this.count];
      const abx = b[0] - a[0];
      const aby = b[1] - a[1];
      const len2 = abx * abx + aby * aby || 1;
      let t = ((x - a[0]) * abx + (y - a[1]) * aby) / len2;
      t = Math.max(0, Math.min(1, t));
      const px = a[0] + abx * t;
      const py = a[1] + aby * t;
      const d2 = (x - px) * (x - px) + (y - py) * (y - py);
      if (d2 < bestD2) {
        bestD2 = d2;
        const segLen = Math.sqrt(len2);
        const dist = this.cum[i] + t * segLen;
        const nx = px - x;
        const ny = py - y;
        const tx = abx / segLen;
        const ty = aby / segLen;
        // Lateral: positive when the car sits left of the direction of travel.
        const lateral = -(nx * -ty + ny * tx);
        best = { index: i, dist, lateral, x: px, y: py, angle: Math.atan2(ty, tx) };
      }
    }
    return best;
  }

  // The static picture: terraces, asphalt, kerbs, start line, pads, decor.
  // Drawn once to an offscreen canvas; the frame loop just blits it.
  buildLayer() {
    const pad = 260;
    const w = WORLD.width + pad * 2;
    const h = WORLD.height + pad * 2;
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    const c = cv.getContext("2d");
    c.translate(pad, pad);

    const path = () => {
      c.beginPath();
      c.moveTo(this.samples[0][0], this.samples[0][1]);
      for (let i = 1; i < this.count; i++) c.lineTo(this.samples[i][0], this.samples[i][1]);
      c.closePath();
    };

    // Far grass.
    c.fillStyle = PALETTE.grassFar;
    c.fillRect(-pad, -pad, w, h);

    // Terrace steps: ever-wider ribbons under the road, in sunset bands.
    const bands = [
      [560, PALETTE.terraceD],
      [430, PALETTE.terraceB],
      [320, PALETTE.terraceA],
      [230, PALETTE.terraceC],
    ];
    for (const [half, color] of bands) {
      path();
      c.strokeStyle = color;
      c.lineWidth = half * 2;
      c.lineJoin = "round";
      c.lineCap = "round";
      c.stroke();
    }
    // Terrace contour ticks: thin dashed rings further out.
    c.setLineDash([26, 34]);
    for (const half of [700, 860]) {
      path();
      c.strokeStyle = "rgba(255, 240, 200, 0.20)";
      c.lineWidth = 5;
      c.stroke();
    }
    c.setLineDash([]);

    // Gravel runoff outside the asphalt.
    path();
    c.strokeStyle = PALETTE.dirt;
    c.lineWidth = TRACK_WIDTH + 46;
    c.stroke();

    // Asphalt.
    path();
    c.strokeStyle = PALETTE.asphalt;
    c.lineWidth = TRACK_WIDTH;
    c.stroke();

    // Centre dashes.
    c.setLineDash([34, 44]);
    path();
    c.strokeStyle = "rgba(232, 228, 216, 0.55)";
    c.lineWidth = 4;
    c.stroke();
    c.setLineDash([]);

    // Edge lines.
    for (const side of [-1, 1]) {
      c.beginPath();
      for (let i = 0; i <= this.count; i++) {
        const s = this.samples[i % this.count];
        const n = this.samples[(i + 1) % this.count];
        const dx = n[0] - s[0];
        const dy = n[1] - s[1];
        const len = Math.hypot(dx, dy) || 1;
        const nx = (-dy / len) * side * (TRACK_HALF - 7);
        const ny = (dx / len) * side * (TRACK_HALF - 7);
        if (i === 0) c.moveTo(s[0] + nx, s[1] + ny);
        else c.lineTo(s[0] + nx, s[1] + ny);
      }
      c.strokeStyle = PALETTE.asphaltEdge;
      c.lineWidth = 5;
      c.stroke();
    }

    // Red/white kerbs on the two tightest corners (hairpin + switchback).
    this.kerbAt(c, 0.60, 0.66);
    this.kerbAt(c, 0.30, 0.36);

    // Start/finish: checkered band across the road at distance 0.
    this.drawStartLine(c);

    // Nitro pads: glowing strips across the road.
    for (const p of this.padPositions) {
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.angle);
      c.fillStyle = "rgba(34, 211, 238, 0.85)";
      c.fillRect(-8, -TRACK_HALF + 10, 16, TRACK_WIDTH - 20);
      c.fillStyle = "rgba(255, 255, 255, 0.9)";
      c.font = "bold 20px sans-serif";
      c.textAlign = "center";
      c.fillText("NITRO", 0, -TRACK_HALF + 34);
      c.restore();
    }

    // Decor: seeded trees and huts, kept off the road.
    const rng = mulberry32(20261203);
    for (let i = 0; i < 90; i++) {
      const x = rng() * WORLD.width;
      const y = rng() * WORLD.height;
      const near = this.nearest(x, y, null);
      if (Math.abs(near.lateral) < TRACK_HALF + 90) continue;
      const r = 14 + rng() * 22;
      c.fillStyle = rng() > 0.5 ? PALETTE.tree : PALETTE.treeLight;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "rgba(0,0,0,0.18)";
      c.beginPath();
      c.arc(x + r * 0.25, y + r * 0.3, r * 0.55, 0, Math.PI * 2);
      c.fill();
    }
    for (let i = 0; i < 7; i++) {
      const x = 150 + rng() * (WORLD.width - 300);
      const y = 150 + rng() * (WORLD.height - 300);
      const near = this.nearest(x, y, null);
      if (Math.abs(near.lateral) < TRACK_HALF + 160) continue;
      c.fillStyle = PALETTE.hut;
      c.fillRect(x - 26, y - 18, 52, 36);
      c.fillStyle = "#7c2d12";
      c.beginPath();
      c.moveTo(x - 32, y - 18);
      c.lineTo(x, y - 42);
      c.lineTo(x + 32, y - 18);
      c.closePath();
      c.fill();
    }

    // A pond in the infield, far from the road.
    c.fillStyle = PALETTE.water;
    c.beginPath();
    c.ellipse(1850, 1150, 150, 90, 0.4, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "rgba(255,255,255,0.25)";
    c.beginPath();
    c.ellipse(1810, 1120, 60, 26, 0.4, 0, Math.PI * 2);
    c.fill();

    this.layer = { canvas: cv, offsetX: pad, offsetY: pad };
    return this.layer;
  }

  kerbAt(c, f0, f1) {
    // Drawn by buildLayer via a dedicated pass; kept as a method so the
    // corner list stays in one place.
    const i0 = Math.floor(f0 * this.count);
    const i1 = Math.floor(f1 * this.count);
    for (let i = i0; i < i1; i++) {
      const s = this.samples[i % this.count];
      const n = this.samples[(i + 1) % this.count];
      const dx = n[0] - s[0];
      const dy = n[1] - s[1];
      const len = Math.hypot(dx, dy) || 1;
      const seg = Math.floor(i / 3) % 2 === 0 ? PALETTE.kerbRed : PALETTE.kerbWhite;
      c.strokeStyle = seg;
      c.lineWidth = 12;
      c.beginPath();
      c.moveTo(
        s[0] + (-dy / len) * (TRACK_HALF - 2),
        s[1] + (dx / len) * (TRACK_HALF - 2)
      );
      c.lineTo(
        n[0] + (-dy / len) * (TRACK_HALF - 2),
        n[1] + (dx / len) * (TRACK_HALF - 2)
      );
      c.stroke();
    }
  }

  drawStartLine(c) {
    const p = this.pointAt(0);
    c.save();
    c.translate(p.x, p.y);
    c.rotate(p.angle);
    const rows = 2;
    const cols = 10;
    const cw = TRACK_WIDTH / cols;
    const ch = 16;
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        c.fillStyle = (r + col) % 2 === 0 ? PALETTE.startWhite : PALETTE.startBlack;
        c.fillRect(-TRACK_HALF + col * cw, -ch + r * ch, cw, ch);
      }
    }
    c.restore();
  }

  // Minimap: track outline + car dots, drawn into a HUD corner box.
  drawMinimap(c, x, y, w, h, cars) {
    const sx = w / WORLD.width;
    const sy = h / WORLD.height;
    const s = Math.min(sx, sy);
    c.save();
    c.translate(x, y);
    c.fillStyle = "rgba(10, 12, 16, 0.72)";
    c.beginPath();
    c.roundRect(0, 0, w, h, 10);
    c.fill();
    c.strokeStyle = "rgba(255,255,255,0.35)";
    c.lineWidth = 1;
    c.stroke();
    c.beginPath();
    for (let i = 0; i <= this.count; i++) {
      const p = this.samples[i % this.count];
      if (i === 0) c.moveTo(p[0] * s + 6, p[1] * s + 6);
      else c.lineTo(p[0] * s + 6, p[1] * s + 6);
    }
    c.strokeStyle = "#e8e4d8";
    c.lineWidth = 3;
    c.stroke();
    for (const car of cars) {
      c.fillStyle = car.def.color;
      c.beginPath();
      c.arc(car.x * s + 6, car.y * s + 6, car.isPlayer ? 5 : 3.5, 0, Math.PI * 2);
      c.fill();
      if (car.isPlayer) {
        c.strokeStyle = "#fff";
        c.lineWidth = 1.5;
        c.stroke();
      }
    }
    c.restore();
  }
}
