import { createAudio } from "./audio.js";
import { drawScene, layout, paintThumb, toNorm } from "./draw.js";
import {
  BARKS,
  FISH_ORDER,
  FISH_TYPES,
  ROUND_SECONDS,
  SHEETS,
  catchable,
  closingLine,
  createRng,
  formatTime,
  hoopRadius,
  inHoop,
  lanternAt,
  makeFish,
  resetIds,
  resolveLift,
  resolveTear,
  shouldSpawnLantern,
  stepFish,
  stockPond,
  visibility,
  wetWord,
  wetnessStep,
} from "./logic.js";

const KEY = "paper-shallow-v1";
const canvas = document.querySelector("#pond");
const ctx = canvas.getContext("2d");
const audio = createAudio();

const ui = {
  file: document.querySelector("#file-banner"),
  sound: document.querySelector("#sound"),
  hud: document.querySelector("#hud"),
  time: document.querySelector("#time"),
  score: document.querySelector("#score"),
  combo: document.querySelector("#combo"),
  sheets: document.querySelector("#sheets"),
  wet: document.querySelector("#wet"),
  wetFill: document.querySelector("#wet-fill"),
  wetLabel: document.querySelector("#wet-label"),
  bark: document.querySelector("#bark"),
  hint: document.querySelector("#hint"),
  live: document.querySelector("#live"),
  title: document.querySelector("#title"),
  result: document.querySelector("#result"),
  album: document.querySelector("#album"),
  bestTitle: document.querySelector("#best-title"),
  scoreResult: document.querySelector("#score-result"),
  bestResult: document.querySelector("#best-result"),
  comboResult: document.querySelector("#combo-result"),
  lineResult: document.querySelector("#line-result"),
  caught: document.querySelector("#caught"),
  albumList: document.querySelector("#album-list"),
  again: document.querySelector("#again"),
};

const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const saved = loadSave();
const keys = new Set();

const state = {
  mode: "title",
  returnTo: "title",
  timeLeft: ROUND_SECONDS,
  sheets: SHEETS,
  wetness: 0,
  combo: 0,
  maxCombo: 0,
  score: 0,
  best: saved.best,
  caught: [],
  album: saved.album,
  sound: saved.sound,
  fish: [],
  hoop: { nx: 0.15, ny: 0.35, depth: 0, dipping: false, speed: 0 },
  target: { nx: 0.15, ny: 0.35 },
  ripples: [],
  scraps: [],
  floaters: [],
  tearTimer: 0,
  endTimer: 0,
  endReason: "",
  bark: "",
  barkTimer: 0,
  hinted: false,
  firstDip: false,
  warnedDeep: false,
  warnedLily: false,
  lanternSpawned: false,
  held: 0,
  shake: 0,
  rippleAcc: 0,
  rand: createRng((Date.now() % 100000) + 1),
  time: 0,
  reduced,
  lastLive: "",
};

resetIds();
state.fish = stockPond(state.rand);
buildSheets();
applySound();
renderBest();
if (location.protocol === "file:") ui.file.hidden = false;

ui.sound.addEventListener("click", () => {
  state.sound = !state.sound;
  applySound();
  save();
  audio.ensure();
});

document.querySelector("#start").addEventListener("click", () => startRound());
document.querySelector("#open-album").addEventListener("click", () => openAlbum("title"));
document.querySelector("#open-album-result").addEventListener("click", () => openAlbum("result"));
document.querySelector("#back").addEventListener("click", () => showMode(state.returnTo));
ui.again.addEventListener("click", () => startRound());

canvas.addEventListener("pointerdown", (event) => {
  if (!event.isPrimary || state.mode !== "play") return;
  event.preventDefault();
  canvas.setPointerCapture(event.pointerId);
  pointTo(event);
  beginDip();
});

window.addEventListener("pointermove", (event) => {
  if (!event.isPrimary) return;
  pointTo(event);
});

window.addEventListener("pointerup", (event) => {
  if (!event.isPrimary) return;
  if (state.hoop.dipping) lift();
});

window.addEventListener("pointercancel", () => {
  if (state.hoop.dipping) lift();
});

window.addEventListener("keydown", (event) => {
  if (event.repeat) return;
  if (event.target.closest("button, a, input")) return;
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " ", "a", "A", "d", "D", "w", "W", "s", "S"].includes(event.key)) {
    event.preventDefault();
  }
  keys.add(event.key);
  if (event.key === " " && state.mode === "play") beginDip();
  if (event.key === "Enter" && state.mode === "title") startRound();
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.key);
  if (event.key === " " && state.hoop.dipping) lift();
});

window.addEventListener("blur", () => {
  keys.clear();
  if (state.hoop.dipping) lift();
});

let last = performance.now();
requestAnimationFrame(frame);

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.time += dt;
  step(dt);
  paint();
  sync();
  requestAnimationFrame(frame);
}

function step(dt) {
  nudgeTarget(dt);
  const previousX = state.hoop.nx;
  const previousY = state.hoop.ny;
  const follow = 1 - Math.exp(-28 * dt);
  state.hoop.nx += (state.target.nx - state.hoop.nx) * follow;
  state.hoop.ny += (state.target.ny - state.hoop.ny) * follow;
  const instant = dt > 0 ? Math.hypot(state.hoop.nx - previousX, state.hoop.ny - previousY) / dt : 0;
  state.hoop.speed = state.hoop.speed * 0.55 + instant * 0.45;

  const playing = state.mode === "play";
  const overWater = state.hoop.nx ** 2 + state.hoop.ny ** 2 <= 1.02;
  if (playing && state.hoop.dipping && overWater && state.tearTimer <= 0) {
    state.hoop.depth = Math.min(0.96, state.hoop.depth + dt * 1.15);
  } else {
    state.hoop.depth = Math.max(0, state.hoop.depth - dt * 2.5);
  }

  state.held = 0;
  const soaking = playing && state.hoop.dipping && overWater && state.tearTimer <= 0;
  if (soaking) {
    state.held = state.fish.filter((fish) => catchable(fish, state.hoop, state.hoop.depth)).length;
    state.rippleAcc += dt;
    if (state.rippleAcc > 0.34) {
      state.rippleAcc = 0;
      ripple(0.55);
    }
  }
  if (playing && state.tearTimer <= 0) {
    state.wetness = wetnessStep({
      wetness: state.wetness,
      dipping: soaking,
      depth: state.hoop.depth,
      speed: state.hoop.speed,
      fishInNet: state.held > 0,
      dt,
    });
    if (soaking && state.wetness > 0.62 && state.hoop.speed > 0.9) audio.playCreak(state.wetness);
    if (soaking && !state.warnedDeep && state.wetness >= 0.72) {
      state.warnedDeep = true;
      say("deep");
    }
  }

  if (playing && state.wetness >= 1 && state.tearTimer <= 0) tear();

  if (playing) {
    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      state.hoop.dipping = false;
      state.mode = "ending";
      state.endReason = "time";
      state.endTimer = 0.55;
    } else if (
      shouldSpawnLantern({
        timeLeft: state.timeLeft,
        combo: state.combo,
        already: state.lanternSpawned,
      })
    ) {
      const fish = makeFish("lantern", state.rand, { nx: 0.05, ny: 0.12, depth: 0.86 });
      fish.respawn = false;
      state.fish.push(fish);
      state.lanternSpawned = true;
      say("lantern", true);
      announce("灯笼鱼亮了");
    }
    watchLily();
  }

  if (state.mode === "ending") {
    state.endTimer -= dt;
    if (state.endTimer <= 0) finishRound();
  }

  const world = {
    hoop: state.hoop,
    lantern: lanternAt(state.time),
    rand: state.rand,
    time: state.time,
  };
  for (const fish of state.fish) stepFish(fish, state.fish, world, dt);

  ageLists(dt);
  if (state.barkTimer > 0) {
    state.barkTimer -= dt;
    if (state.barkTimer <= 0) state.bark = "";
  }
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2.2);
  if (state.tearTimer > 0) state.tearTimer = Math.max(0, state.tearTimer - dt);
}

function nudgeTarget(dt) {
  let x = 0;
  let y = 0;
  if (keys.has("ArrowLeft") || keys.has("a") || keys.has("A")) x -= 1;
  if (keys.has("ArrowRight") || keys.has("d") || keys.has("D")) x += 1;
  if (keys.has("ArrowUp") || keys.has("w") || keys.has("W")) y -= 1;
  if (keys.has("ArrowDown") || keys.has("s") || keys.has("S")) y += 1;
  if (!x && !y) return;
  const scale = dt * 0.95;
  state.target.nx += x * scale;
  state.target.ny += y * scale;
  clampTarget();
}

function pointTo(event) {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const frame = layout(rect.width, rect.height);
  const [nx, ny] = toNorm(frame, event.clientX - rect.left, event.clientY - rect.top);
  state.target.nx = nx;
  state.target.ny = ny;
  clampTarget();
}

function clampTarget() {
  const radius = Math.hypot(state.target.nx, state.target.ny);
  if (radius > 1.28) {
    state.target.nx = (state.target.nx / radius) * 1.28;
    state.target.ny = (state.target.ny / radius) * 1.28;
  }
}

function beginDip() {
  if (state.mode !== "play" || state.tearTimer > 0 || state.hoop.dipping) return;
  const jump = Math.hypot(state.target.nx - state.hoop.nx, state.target.ny - state.hoop.ny);
  if (jump > 0.02) state.hoop.speed = Math.max(state.hoop.speed, jump / 0.08);
  state.hoop.nx = state.target.nx;
  state.hoop.ny = state.target.ny;
  state.hoop.dipping = true;
  state.rippleAcc = 0;
  audio.ensure();
  audio.playDip();
  ripple(1);
  if (!state.firstDip) {
    state.firstDip = true;
    say("first-dip");
  }
}

function lift() {
  const depth = state.hoop.depth;
  state.hoop.dipping = false;
  if (state.mode !== "play" || state.tearTimer > 0) return;
  if (depth < 0.12) return;
  if (state.wetness >= 0.999) {
    tear();
    return;
  }
  const caught = state.fish.filter((fish) => catchable(fish, state.hoop, depth));
  const result = resolveLift({
    caught,
    combo: state.combo,
    score: state.score,
    wetness: state.wetness,
  });
  state.combo = result.combo;
  state.maxCombo = Math.max(state.maxCombo, state.combo);
  state.score = result.score;
  state.wetness = result.wetness;
  ripple(1);
  if (!caught.length) {
    audio.playEmpty();
    floater("空");
    return;
  }
  for (const fish of caught) {
    fish.alive = false;
    fish.wait = 1.25;
    state.caught.push(fish.type);
    if (!state.album.includes(fish.type)) state.album.push(fish.type);
  }
  state.hinted = true;
  audio.playCatch(result.types);
  floater(`+${result.gained}`);
  announce(`捞到 ${result.types.map((type) => FISH_TYPES[type].name).join("、")}，${state.score} 分`);
  save();
}

function tear() {
  if (state.tearTimer > 0 || state.mode !== "play") return;
  const result = resolveTear({ sheets: state.sheets });
  state.sheets = result.sheets;
  state.combo = 0;
  state.wetness = result.wetness;
  state.tearTimer = 0.7;
  state.shake = state.reduced ? 0 : 1;
  state.hoop.dipping = false;
  state.warnedDeep = false;
  const radius = hoopRadius(state.hoop.depth) + 0.06;
  for (const fish of state.fish) {
    if (!fish.alive || !inHoop(fish, state.hoop, radius)) continue;
    const angle = Math.atan2(fish.ny - state.hoop.ny, fish.nx - state.hoop.nx);
    fish.nx += Math.cos(angle) * 0.08;
    fish.ny += Math.sin(angle) * 0.08;
    fish.react = 0.45;
  }
  for (let i = 0; i < 7; i += 1) {
    state.scraps.push({
      nx: state.hoop.nx + (Math.random() - 0.5) * 0.12,
      ny: state.hoop.ny + (Math.random() - 0.5) * 0.12,
      vx: (Math.random() - 0.5) * 0.5,
      vy: 0.2 + Math.random() * 0.35,
      spin: Math.random() * 6,
      life: 0.75,
    });
  }
  audio.playTear();
  say("tear", true);
  announce(result.over ? "纸用完了" : "纸裂了，换一张");
  if (result.over) {
    state.mode = "ending";
    state.endReason = "paper";
    state.endTimer = 0.8;
  }
}

function watchLily() {
  if (state.warnedLily) return;
  const near = state.fish.some((fish) => {
    if (!fish.alive || fish.type !== "lionhead" || !fish.peeking) return false;
    if (visibility(fish.depth, state.wetness) === "hidden") return false;
    return Math.hypot(fish.nx - state.hoop.nx, fish.ny - state.hoop.ny) < 0.48;
  });
  if (near) {
    state.warnedLily = true;
    say("lily");
  }
}

function finishRound() {
  if (state.mode === "result") return;
  state.hoop.dipping = false;
  if (state.score > state.best) state.best = state.score;
  save();
  ui.scoreResult.textContent = String(state.score);
  ui.bestResult.textContent = `最高 ${state.best}`;
  ui.comboResult.textContent = state.maxCombo >= 2 ? `最高 ${state.maxCombo} 连` : "";
  ui.lineResult.textContent = closingLine(state.score);
  paintCaught();
  showMode("result");
  announce(`收摊，${state.score} 分。${closingLine(state.score)}`);
  ui.again.focus();
}

function startRound() {
  resetIds();
  state.rand = createRng((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0);
  state.fish = stockPond(state.rand);
  state.timeLeft = ROUND_SECONDS;
  state.sheets = SHEETS;
  state.wetness = 0;
  state.combo = 0;
  state.maxCombo = 0;
  state.score = 0;
  state.caught = [];
  state.hoop.depth = 0;
  state.hoop.dipping = false;
  state.hoop.speed = 0;
  state.tearTimer = 0;
  state.endTimer = 0;
  state.hinted = false;
  state.firstDip = false;
  state.warnedDeep = false;
  state.warnedLily = false;
  state.lanternSpawned = false;
  state.held = 0;
  state.shake = 0;
  state.ripples = [];
  state.scraps = [];
  state.floaters = [];
  state.bark = "";
  state.barkTimer = 0;
  showMode("play");
  audio.ensure();
  announce("开始一局");
}

function openAlbum(from) {
  state.returnTo = from;
  renderAlbum();
  showMode("album");
}

function showMode(mode) {
  state.mode = mode;
  ui.title.hidden = mode !== "title";
  ui.result.hidden = mode !== "result";
  ui.album.hidden = mode !== "album";
  ui.hud.hidden = mode !== "play" && mode !== "ending";
  renderBest();
}

function paint() {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.max(1, Math.round(rect.width * dpr));
  const height = Math.max(1, Math.round(rect.height * dpr));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const frame = layout(rect.width, rect.height);
  const wetness = state.mode === "play" || state.mode === "ending" ? state.wetness : 0.46;
  drawScene(ctx, { frame, dpr, state, time: state.time, wetness });
}

function sync() {
  const playing = state.mode === "play" || state.mode === "ending";
  ui.hud.hidden = !playing;
  if (playing) {
    ui.time.textContent = formatTime(state.timeLeft);
    ui.time.classList.toggle("urgent", state.timeLeft <= 10 && state.mode === "play");
    ui.score.textContent = String(state.score);
    ui.combo.textContent = state.combo >= 2 ? String(state.combo) : String(state.combo || 0);
    ui.combo.parentElement.classList.toggle("hot", state.combo >= 3);
    ui.wetFill.style.width = `${Math.round(state.wetness * 100)}%`;
    ui.wetLabel.textContent = wetWord(state.wetness);
    ui.wet.classList.toggle("danger", state.wetness >= 0.72);
    [...ui.sheets.children].forEach((sheet, index) => {
      sheet.classList.toggle("gone", index >= state.sheets);
    });
  }
  ui.hint.hidden = state.mode !== "play" || state.hinted;
  if (state.bark) {
    ui.bark.hidden = false;
    ui.bark.textContent = state.bark;
  } else {
    ui.bark.hidden = true;
  }
}

function ripple(scale) {
  state.ripples.push({
    nx: state.hoop.nx,
    ny: state.hoop.ny,
    radius: 0.04,
    life: 0.7 * scale,
    max: 0.7 * scale,
  });
}

function floater(text) {
  state.floaters.push({
    text,
    nx: state.hoop.nx,
    ny: state.hoop.ny - 0.08,
    life: 0.8,
    max: 0.8,
  });
}

function ageLists(dt) {
  for (const ripple of state.ripples) {
    ripple.life -= dt;
    ripple.radius += dt * 0.45;
  }
  for (const floater of state.floaters) {
    floater.life -= dt;
    floater.ny -= dt * 0.18;
  }
  for (const scrap of state.scraps) {
    scrap.life -= dt;
    scrap.nx += scrap.vx * dt;
    scrap.ny += scrap.vy * dt;
    scrap.spin += dt * 5;
  }
  state.ripples = state.ripples.filter((item) => item.life > 0);
  state.floaters = state.floaters.filter((item) => item.life > 0);
  state.scraps = state.scraps.filter((item) => item.life > 0);
}

function say(key, force) {
  if (!force && state.barkTimer > 0.35) return;
  state.bark = BARKS[key];
  state.barkTimer = 1.7;
}

function announce(text) {
  if (ui.live.textContent === text) return;
  ui.live.textContent = text;
}

function buildSheets() {
  for (let i = 0; i < SHEETS; i += 1) {
    const sheet = document.createElement("span");
    sheet.className = "sheet";
    ui.sheets.append(sheet);
  }
}

function paintCaught() {
  ui.caught.replaceChildren();
  if (!state.caught.length) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "这一局没有捞上来。";
    ui.caught.append(empty);
    return;
  }
  const shown = state.caught.slice(0, 8);
  for (const type of shown) {
    const figure = document.createElement("figure");
    const thumb = document.createElement("canvas");
    paintThumb(thumb, type, false);
    const caption = document.createElement("figcaption");
    caption.textContent = FISH_TYPES[type].name;
    figure.append(thumb, caption);
    ui.caught.append(figure);
  }
  if (state.caught.length > shown.length) {
    const more = document.createElement("p");
    more.className = "empty";
    more.textContent = `还有 ${state.caught.length - shown.length} 条`;
    ui.caught.append(more);
  }
}

function renderAlbum() {
  ui.albumList.replaceChildren();
  for (const type of FISH_ORDER) {
    const known = state.album.includes(type);
    const row = document.createElement("article");
    const thumb = document.createElement("canvas");
    paintThumb(thumb, type, !known);
    const copy = document.createElement("div");
    const title = document.createElement("h3");
    title.textContent = known ? FISH_TYPES[type].name : "还没见过";
    const body = document.createElement("p");
    body.textContent = known ? FISH_TYPES[type].habit : "捞到一次，这里会记下它的习惯。";
    const score = document.createElement("p");
    score.className = "points";
    score.textContent = known ? `${FISH_TYPES[type].score} 分` : "";
    copy.append(title, body, score);
    row.append(thumb, copy);
    ui.albumList.append(row);
  }
}

function renderBest() {
  ui.bestTitle.textContent = state.best > 0 ? `最高 ${state.best}` : "还没有最高分";
}

function applySound() {
  audio.setMuted(!state.sound);
  ui.sound.textContent = state.sound ? "声音开" : "声音关";
  ui.sound.setAttribute("aria-pressed", state.sound ? "true" : "false");
}

function loadSave() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) || "{}");
    return {
      best: Number(data.best) || 0,
      album: Array.isArray(data.album) ? data.album.filter((id) => FISH_TYPES[id]) : [],
      sound: data.sound !== false,
    };
  } catch {
    return { best: 0, album: [], sound: true };
  }
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify({
      best: state.best,
      album: state.album,
      sound: state.sound,
    }));
  } catch {
    /* private mode */
  }
}
