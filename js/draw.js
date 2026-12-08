/** Night-market stall, drawn each frame. Positions are normalized to the bowl. */

import { LILY, hoopRadius, lanternAt, visibility } from "./logic.js";

const FONT = '"Songti SC", "STSong", "WenQuanYi Micro Hei", "PingFang SC", serif';

export function layout(w, h) {
  const top = w < 720 ? 96 : 78;
  const bottom = 28;
  const availH = Math.max(120, h - top - bottom);
  const availW = Math.max(160, w - 28);
  let rx = Math.min(availW * 0.44, availH * 0.52);
  rx = Math.max(rx, 88);
  const ry = rx * 0.76;
  return { w, h, cx: w / 2, cy: top + availH * 0.47, rx, ry };
}

export function toScreen(frame, nx, ny) {
  return [frame.cx + nx * frame.rx, frame.cy + ny * frame.ry];
}

export function toNorm(frame, x, y) {
  return [(x - frame.cx) / frame.rx, (y - frame.cy) / frame.ry];
}

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function drawScene(ctx, scene) {
  const { frame, dpr, state, time } = scene;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, frame.w, frame.h);
  ctx.save();
  if (state.shake > 0 && !state.reduced) {
    const kick = state.shake * 5;
    ctx.translate(Math.sin(time * 47) * kick, Math.cos(time * 53) * kick);
  }
  drawSky(ctx, frame, time);
  drawLights(ctx, frame, time, state);
  drawCounter(ctx, frame);
  drawBowl(ctx, frame, state, time, scene.wetness);
  drawNet(ctx, frame, state, time);
  drawFloaters(ctx, frame, state);
  ctx.restore();
}

function drawSky(ctx, frame, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, frame.h);
  sky.addColorStop(0, "#241433");
  sky.addColorStop(0.45, "#1a2038");
  sky.addColorStop(1, "#120d18");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, frame.w, frame.h);

  ctx.fillStyle = "rgba(244, 220, 170, 0.55)";
  for (let i = 0; i < 18; i += 1) {
    const x = ((i * 97) % frame.w) + Math.sin(time * 0.2 + i) * 2;
    const y = (i * 53) % (frame.h * 0.42);
    ctx.globalAlpha = 0.25 + (i % 5) * 0.1;
    ctx.fillRect(x, y, i % 3 === 0 ? 2 : 1.2, i % 3 === 0 ? 2 : 1.2);
  }
  ctx.globalAlpha = 1;
}

function drawLights(ctx, frame, time, state) {
  ctx.strokeStyle = "rgba(80, 48, 32, 0.8)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 18);
  ctx.quadraticCurveTo(frame.w * 0.5, 46, frame.w, 16);
  ctx.stroke();
  const urgent = state.mode === "play" && state.timeLeft <= 10;
  for (let i = 0; i < 14; i += 1) {
    const t = i / 13;
    const x = t * frame.w;
    const y = 18 + Math.sin(t * Math.PI) * 26;
    const pulse = 0.55 + Math.sin(time * (urgent ? 6 : 2) + i) * 0.2;
    ctx.fillStyle = i % 3 === 0 ? `rgba(214, 84, 60, ${pulse})` : `rgba(228, 177, 92, ${pulse})`;
    ctx.beginPath();
    ctx.arc(x, y, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }
  drawLantern(ctx, frame.w * 0.16, 8, time, "#c4452d");
  drawLantern(ctx, frame.w * 0.84, 12, time + 1.2, "#d98a3a");
}

function drawLantern(ctx, x, y, time, color) {
  const sway = Math.sin(time * 0.8) * 4;
  ctx.strokeStyle = "#3a2418";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, 0);
  ctx.lineTo(x + sway, y + 18);
  ctx.stroke();
  ctx.fillStyle = color;
  roundRect(ctx, x + sway - 14, y + 18, 28, 34, 8);
  ctx.fill();
  ctx.fillStyle = "rgba(255, 230, 180, 0.35)";
  roundRect(ctx, x + sway - 8, y + 24, 8, 22, 4);
  ctx.fill();
  ctx.fillStyle = "#3a2418";
  ctx.fillRect(x + sway - 16, y + 16, 32, 4);
  ctx.fillRect(x + sway - 12, y + 50, 24, 3);
}

function drawCounter(ctx, frame) {
  const top = frame.cy + frame.ry * 0.55;
  const wood = ctx.createLinearGradient(0, top, 0, frame.h);
  wood.addColorStop(0, "#7a4a2c");
  wood.addColorStop(1, "#3a2418");
  ctx.fillStyle = wood;
  ctx.fillRect(0, top, frame.w, frame.h - top);
  ctx.strokeStyle = "rgba(40, 22, 12, 0.35)";
  ctx.lineWidth = 2;
  for (let y = top + 18; y < frame.h; y += 22) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(frame.w, y + 4);
    ctx.stroke();
  }
}

function drawBowl(ctx, frame, state, time, wetness) {
  const { cx, cy, rx, ry } = frame;
  ctx.save();
  ctx.translate(cx, cy);

  ctx.fillStyle = "#24160f";
  ctx.beginPath();
  ctx.ellipse(0, 10, rx + 28, ry + 22, 0, 0, Math.PI * 2);
  ctx.fill();

  const rim = ctx.createLinearGradient(0, -ry, 0, ry);
  rim.addColorStop(0, "#ecd7b0");
  rim.addColorStop(0.5, "#b08960");
  rim.addColorStop(1, "#6d4a30");
  ctx.fillStyle = rim;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx + 16, ry + 14, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.clip();

  const water = ctx.createRadialGradient(-rx * 0.2, -ry * 0.3, rx * 0.1, 0, 0, rx);
  water.addColorStop(0, "#1d6274");
  water.addColorStop(0.55, "#114556");
  water.addColorStop(1, "#071c28");
  ctx.fillStyle = water;
  ctx.fillRect(-rx, -ry, rx * 2, ry * 2);

  const light = lanternAt(time);
  const [lx, ly] = [light.nx * rx, light.ny * ry];
  const glow = ctx.createRadialGradient(lx, ly, 8, lx, ly, rx * 0.55);
  glow.addColorStop(0, "rgba(255, 196, 110, 0.38)");
  glow.addColorStop(1, "rgba(255, 196, 110, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(-rx, -ry, rx * 2, ry * 2);

  ctx.strokeStyle = "rgba(186, 230, 220, 0.16)";
  ctx.lineWidth = 1.5;
  if (!state.reduced) {
    for (let i = 0; i < 5; i += 1) {
      ctx.beginPath();
      const y = -ry * 0.6 + i * ry * 0.28;
      ctx.moveTo(-rx, y);
      for (let x = -rx; x <= rx; x += 12) {
        const wave = Math.sin(x * 0.05 + time * 1.4 + i) * (6 + i);
        ctx.lineTo(x, y + wave);
      }
      ctx.stroke();
    }
  }

  drawLily(ctx, frame, true);
  const fish = [...state.fish].filter((item) => item.alive).sort((a, b) => b.depth - a.depth);
  for (const item of fish) {
    const vis = visibility(item.depth, wetness);
    if (vis === "hidden" && item.type !== "lantern") continue;
    const [x, y] = [item.nx * rx, item.ny * ry];
    const len = rx * (0.15 + (1 - item.depth) * 0.05);
    if (item.type === "lantern" && vis !== "full") drawLanternGlow(ctx, x, y, len, time);
    if (vis === "hidden") continue;
    drawFish(ctx, x, y, len, item, time, vis);
  }
  drawLily(ctx, frame, false);

  for (const ripple of state.ripples) {
    ctx.strokeStyle = `rgba(214, 236, 230, ${Math.max(ripple.life, 0) * 0.45})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(ripple.nx * rx, ripple.ny * ry, ripple.radius * rx, ripple.radius * ry * 0.9, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  const gloss = ctx.createLinearGradient(0, -ry, 0, -ry * 0.2);
  gloss.addColorStop(0, "rgba(255,255,255,0.16)");
  gloss.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gloss;
  ctx.fillRect(-rx, -ry, rx * 2, ry);

  ctx.restore();

  ctx.strokeStyle = "rgba(255, 236, 210, 0.35)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(cx, cy - ry * 0.08, rx * 0.72, ry * 0.18, 0, Math.PI * 1.05, Math.PI * 1.9);
  ctx.stroke();
}

function drawLily(ctx, frame, under) {
  const x = LILY.nx * frame.rx;
  const y = LILY.ny * frame.ry;
  const r = frame.rx * 0.16;
  ctx.save();
  ctx.translate(x, y);
  if (under) {
    ctx.fillStyle = "rgba(0, 0, 0, 0.18)";
    ctx.beginPath();
    ctx.ellipse(4, 6, r, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = under ? "#1d6b45" : "#2f8f58";
  ctx.beginPath();
  ctx.ellipse(0, 0, r, r * 0.7, -0.4, 0.5, Math.PI * 2 - 0.2);
  ctx.fill();
  ctx.fillStyle = under ? "#174e32" : "#3eab68";
  ctx.beginPath();
  ctx.ellipse(-r * 0.15, 0, r * 0.72, r * 0.42, 0.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawLanternGlow(ctx, x, y, len, time) {
  const pulse = 0.35 + Math.sin(time * 4) * 0.12;
  const glow = ctx.createRadialGradient(x, y, 2, x, y, len * 1.8);
  glow.addColorStop(0, `rgba(255, 210, 120, ${pulse})`);
  glow.addColorStop(1, "rgba(255, 210, 120, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, len * 1.8, 0, Math.PI * 2);
  ctx.fill();
}

export function drawFish(ctx, x, y, len, fish, time, vis) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(fish.heading);
  const wag = Math.sin(time * 6 + fish.phase) * 0.45;
  if (vis === "silhouette") {
    ctx.fillStyle = "rgba(4, 18, 26, 0.62)";
    fishBody(ctx, len);
    fishTail(ctx, len, wag);
    ctx.restore();
    return;
  }

  if (fish.type === "grass") {
    ctx.fillStyle = "#e07a3a";
    fishBody(ctx, len);
    fishTail(ctx, len, wag);
    ctx.fillStyle = "#f2c08a";
    ctx.beginPath();
    ctx.ellipse(len * 0.02, len * 0.06, len * 0.28, len * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (fish.type === "koi") {
    ctx.fillStyle = "#f4f1ea";
    fishBody(ctx, len);
    ctx.fillStyle = "#d4533c";
    fishTail(ctx, len, wag);
    ctx.beginPath();
    ctx.ellipse(len * 0.12, -len * 0.02, len * 0.16, len * 0.1, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#d4533c";
    ctx.beginPath();
    ctx.ellipse(len * 0.28, 0, len * 0.1, len * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (fish.type === "telescope") {
    ctx.fillStyle = "#2a3140";
    fishBody(ctx, len * 0.9);
    ctx.fillStyle = "#9aa3b2";
    fishTail(ctx, len, wag);
    const eye = len * 0.12;
    ctx.fillStyle = "#f7f4ee";
    ctx.beginPath();
    ctx.arc(len * 0.28, -len * 0.13, eye, 0, Math.PI * 2);
    ctx.arc(len * 0.28, len * 0.13, eye, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1a120e";
    ctx.beginPath();
    ctx.arc(len * 0.31, -len * 0.13, eye * 0.42, 0, Math.PI * 2);
    ctx.arc(len * 0.31, len * 0.13, eye * 0.42, 0, Math.PI * 2);
    ctx.fill();
  } else if (fish.type === "lionhead") {
    ctx.fillStyle = "#f0a36a";
    fishTail(ctx, len, wag * 0.4);
    ctx.fillStyle = "#e15a2a";
    ctx.beginPath();
    ctx.ellipse(-len * 0.02, 0, len * 0.32, len * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f6d7b0";
    ctx.beginPath();
    ctx.arc(len * 0.16, 0, len * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e7b48a";
    ctx.beginPath();
    ctx.arc(len * 0.22, -len * 0.08, len * 0.08, 0, Math.PI * 2);
    ctx.arc(len * 0.24, len * 0.07, len * 0.07, 0, Math.PI * 2);
    ctx.fill();
  } else {
    drawLanternGlow(ctx, len * 0.1, 0, len, time);
    ctx.fillStyle = "#f0c14a";
    fishBody(ctx, len);
    ctx.fillStyle = "#fff1c2";
    fishTail(ctx, len, wag);
  }

  if (fish.type !== "telescope") {
    ctx.fillStyle = "#1c140f";
    ctx.beginPath();
    ctx.arc(len * 0.2, -len * 0.04, Math.max(1.2, len * 0.035), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function fishBody(ctx, len) {
  ctx.beginPath();
  ctx.ellipse(len * 0.02, 0, len * 0.42, len * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
}

function fishTail(ctx, len, wag) {
  ctx.save();
  ctx.translate(-len * 0.34, 0);
  ctx.rotate(wag);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-len * 0.28, -len * 0.2);
  ctx.lineTo(-len * 0.16, 0);
  ctx.lineTo(-len * 0.28, len * 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawNet(ctx, frame, state, time) {
  if (state.hoop.dipping && state.tearTimer <= 0) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(frame.cx, frame.cy, frame.rx, frame.ry, 0, 0, Math.PI * 2);
    ctx.clip();
    drawPaper(ctx, frame, state, time, true);
    ctx.restore();
  }
  drawHandle(ctx, frame, state);
  if (!state.hoop.dipping || state.tearTimer > 0) drawPaper(ctx, frame, state, time, false);
}

function hoopGeometry(frame, state) {
  const [x, y] = toScreen(frame, state.hoop.nx, state.hoop.ny);
  const radius = hoopRadius(state.hoop.depth) * frame.rx;
  return { x, y, radius };
}

function drawPaper(ctx, frame, state, time, submerged) {
  if (state.tearTimer > 0) return;
  const { x, y, radius } = hoopGeometry(frame, state);
  const wet = sceneWet(state, submerged);
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.clip();
  const alpha = submerged ? 0.42 - wet * 0.22 : 0.82 - wet * 0.48;
  ctx.fillStyle = `rgba(243, 230, 200, ${Math.max(alpha, 0.12)})`;
  ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
  ctx.strokeStyle = wet > 0.72 ? "rgba(150, 48, 32, 0.45)" : "rgba(90, 58, 28, 0.28)";
  ctx.lineWidth = 1;
  const gap = Math.max(6, radius / 4);
  for (let i = -radius; i <= radius; i += gap) {
    ctx.beginPath();
    ctx.moveTo(i, -radius);
    ctx.lineTo(i + Math.sin(time + i) * 1.5, radius);
    ctx.moveTo(-radius, i);
    ctx.lineTo(radius, i);
    ctx.stroke();
  }
  if (state.held > 0) {
    ctx.fillStyle = "rgba(224, 122, 58, 0.45)";
    ctx.beginPath();
    ctx.ellipse(0, radius * 0.15, radius * 0.28, radius * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.strokeStyle = wet > 0.72 ? "#c4452d" : "#c4a36a";
  ctx.lineWidth = Math.max(3, radius * 0.08);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, radius - 3, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(90, 58, 28, 0.45)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function sceneWet(state) {
  return state.wetness;
}

function drawHandle(ctx, frame, state) {
  const { x, y, radius } = hoopGeometry(frame, state);
  const gx = frame.cx;
  const gy = Math.min(frame.h - 6, frame.cy + frame.ry + 70);
  const angle = Math.atan2(gy - y, gx - x);
  const length = Math.min(Math.hypot(gx - x, gy - y), radius + 78);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = "#8d5a32";
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(radius * 0.65, 0);
  ctx.lineTo(length, 0);
  ctx.stroke();
  ctx.strokeStyle = "#e6c48a";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(radius * 0.7, -1.5);
  ctx.lineTo(length - 8, -1.5);
  ctx.stroke();
  ctx.restore();

  for (const scrap of state.scraps) {
    const [sx, sy] = toScreen(frame, scrap.nx, scrap.ny);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(scrap.spin);
    ctx.globalAlpha = Math.max(scrap.life, 0);
    ctx.fillStyle = "#f3e6c8";
    ctx.fillRect(-8, -5, 16, 10);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, frame, state) {
  ctx.font = `600 16px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const floater of state.floaters) {
    const alpha = Math.max(floater.life, 0) / floater.max;
    const [x, y] = toScreen(frame, floater.nx, floater.ny);
    ctx.globalAlpha = alpha;
    const width = ctx.measureText(floater.text).width + 16;
    ctx.fillStyle = "#f3e6c8";
    roundRect(ctx, x - width / 2, y - 12, width, 24, 4);
    ctx.fill();
    ctx.fillStyle = floater.text === "空" ? "#8a5a3a" : "#24170f";
    ctx.fillText(floater.text, x, y);
  }
  ctx.globalAlpha = 1;
}

export function paintThumb(canvas, type, locked) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = 96;
  const h = 64;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "#123844";
  roundRect(ctx, 2, 8, 92, 48, 8);
  ctx.fill();
  const fish = { type, heading: 0, phase: 0.4, depth: 0.2 };
  if (type === "lantern" && !locked) drawLanternGlow(ctx, 50, 32, 22, 1.2);
  drawFish(ctx, 50, 32, 28, fish, 0.4, locked ? "silhouette" : "full");
}
