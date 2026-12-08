/** Rules for 纸浅. No DOM, so a round can be tested without a browser. */

export const ROUND_SECONDS = 50;
export const SHEETS = 3;
export const LILY = { nx: 0.34, ny: -0.28 };

export const FISH_TYPES = {
  grass: {
    id: "grass",
    name: "草金",
    score: 10,
    depth: [0.05, 0.16],
    speed: 0.16,
    turn: 1.35,
    habit: "贴着水面慢游，干纸也看得见。",
  },
  koi: {
    id: "koi",
    name: "红白锦鲤",
    score: 25,
    depth: [0.3, 0.5],
    speed: 0.22,
    turn: 1.7,
    habit: "成群走在中层，纸一湿就现形。",
  },
  telescope: {
    id: "telescope",
    name: "龙睛",
    score: 50,
    depth: [0.48, 0.66],
    speed: 0.2,
    turn: 1.55,
    habit: "网影靠近会猛地一窜。先停稳，再下网。",
  },
  lionhead: {
    id: "lionhead",
    name: "狮子头",
    score: 80,
    depth: [0.74, 0.9],
    speed: 0.14,
    turn: 2.3,
    habit: "守在荷叶边，只探出来一小会儿。",
  },
  lantern: {
    id: "lantern",
    name: "灯笼鱼",
    score: 150,
    depth: [0.78, 0.93],
    speed: 0.16,
    turn: 0.85,
    habit: "连击到 3，收摊前十秒，水底会亮起一团光。",
  },
};

export const FISH_ORDER = ["grass", "koi", "telescope", "lionhead", "lantern"];

export const BARKS = {
  "first-dip": "轻一点。",
  deep: "纸要透了。",
  lily: "荷叶底下有家伙。",
  lantern: "灯笼鱼要来了。",
  tear: "换一张。",
};

let fishSeq = 1;

export function resetIds() {
  fishSeq = 1;
}

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function createRng(seed) {
  let state = seed >>> 0;
  return function rand() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function formatTime(seconds) {
  const whole = Math.max(0, Math.ceil(seconds));
  return `0:${String(whole).padStart(2, "0")}`;
}

export function wetWord(wetness) {
  if (wetness < 0.28) return "干";
  if (wetness < 0.72) return "半湿";
  return "将破";
}

export function closingLine(score) {
  if (score <= 0) return "纸还是干的，鱼也都还在。";
  if (score < 120) return "草金也是鱼。今晚的粥有了。";
  if (score < 320) return "这张纸用得漂亮。";
  if (score < 700) return "摊主把灯又拨亮了一点。";
  return "灯笼鱼进了缸。整条街都安静了一下。";
}

export function speedFactor(speed) {
  return Math.min(Math.max(speed, 0) / 1.2, 2);
}

export function wetnessStep({ wetness, dipping, depth, speed, fishInNet, dt }) {
  let next = wetness;
  if (dipping) {
    const factor = speedFactor(speed);
    const calm = (0.16 + depth * 0.34) * (1 - Math.min(next, 0.95) * 0.82);
    let thrash = factor * 0.16;
    if (fishInNet && factor > 0.65) thrash += 0.55 * factor;
    next += dt * (calm + thrash);
  } else {
    next -= dt * 0.22 * (0.35 + next);
  }
  return clamp(next, 0, 1);
}

export function visibilityLimit(wetness) {
  return 0.18 + wetness * 0.82;
}

export function visibility(depth, wetness) {
  const limit = visibilityLimit(wetness);
  if (depth <= limit) return "full";
  if (depth <= limit + 0.075) return "silhouette";
  return "hidden";
}

export function hoopRadius(depth) {
  return 0.22 * (1 - depth * 0.2);
}

export function inHoop(fish, hoop, radius) {
  const dx = fish.nx - hoop.nx;
  const dy = (fish.ny - hoop.ny) * 0.76;
  return Math.hypot(dx, dy) <= radius;
}

export function catchable(fish, hoop, netDepth) {
  if (!fish.alive) return false;
  return fish.depth <= netDepth + 0.05 && inHoop(fish, hoop, hoopRadius(netDepth));
}

export function award(base, combo) {
  return Math.round(base * (1 + combo * 0.5));
}

export function resolveLift({ caught, combo, score, wetness }) {
  if (caught.length === 0) {
    return {
      combo: 0,
      score,
      wetness: clamp(wetness - 0.03, 0, 1),
      gained: 0,
      types: [],
    };
  }
  const ordered = [...caught].sort(
    (a, b) => FISH_TYPES[a.type].score - FISH_TYPES[b.type].score,
  );
  let streak = combo;
  let gained = 0;
  const types = [];
  for (const fish of ordered) {
    gained += award(FISH_TYPES[fish.type].score, streak);
    streak += 1;
    types.push(fish.type);
  }
  return {
    combo: streak,
    score: score + gained,
    wetness: clamp(wetness - 0.07, 0, 1),
    gained,
    types,
  };
}

export function resolveTear({ sheets }) {
  const left = sheets - 1;
  return { sheets: left, combo: 0, wetness: 0.12, over: left <= 0 };
}

export function shouldSpawnLantern({ timeLeft, combo, already }) {
  return !already && timeLeft <= 10 && combo >= 3;
}

export function lanternAt(time) {
  return {
    nx: Math.sin(time * 0.37) * 0.48,
    ny: Math.cos(time * 0.23) * 0.36,
  };
}

export function makeFish(type, rand, at) {
  const spec = FISH_TYPES[type];
  let nx;
  let ny;
  if (at) {
    nx = at.nx;
    ny = at.ny;
  } else {
    const angle = rand() * Math.PI * 2;
    const radius = Math.sqrt(rand()) * 0.75;
    nx = Math.cos(angle) * radius;
    ny = Math.sin(angle) * radius;
  }
  const depth = at?.depth ?? spec.depth[0] + rand() * (spec.depth[1] - spec.depth[0]);
  return {
    id: fishSeq++,
    type,
    nx,
    ny,
    depth,
    heading: rand() * Math.PI * 2,
    phase: rand() * Math.PI * 2,
    cycle: rand() * 5.4,
    react: 0,
    alive: true,
    wait: 0,
    respawn: type !== "lantern",
    peeking: false,
  };
}

export function stockPond(rand) {
  const fish = [];
  const plan = [
    ["grass", 6],
    ["koi", 5],
    ["telescope", 3],
    ["lionhead", 2],
  ];
  for (const [type, count] of plan) {
    for (let i = 0; i < count; i += 1) fish.push(makeFish(type, rand));
  }
  return fish;
}

export function reviveFish(fish, rand, hoop) {
  const angle = rand() * Math.PI * 2;
  fish.nx = Math.cos(angle) * 0.88;
  fish.ny = Math.sin(angle) * 0.88;
  if (Math.hypot(fish.nx - hoop.nx, fish.ny - hoop.ny) < 0.45) {
    fish.nx *= -1;
    fish.ny *= -1;
  }
  const spec = FISH_TYPES[fish.type];
  fish.depth = spec.depth[0] + rand() * (spec.depth[1] - spec.depth[0]);
  fish.heading = rand() * Math.PI * 2;
  fish.alive = true;
  fish.wait = 0;
  fish.react = 0;
}

function wrapPi(angle) {
  let next = angle;
  while (next > Math.PI) next -= Math.PI * 2;
  while (next < -Math.PI) next += Math.PI * 2;
  return next;
}

function steer(fish, desired, amount) {
  const diff = wrapPi(desired - fish.heading);
  fish.heading = wrapPi(fish.heading + clamp(diff, -amount, amount));
}

export function stepFish(fish, school, world, dt) {
  if (!fish.alive) {
    if (!fish.respawn) return;
    fish.wait -= dt;
    if (fish.wait <= 0) reviveFish(fish, world.rand, world.hoop);
    return;
  }

  const spec = FISH_TYPES[fish.type];
  let speed = spec.speed;
  let desired = fish.heading + Math.sin(world.time * 0.8 + fish.phase) * 0.9;
  const { hoop, lantern } = world;

  if (fish.type === "grass") {
    desired = Math.atan2(lantern.ny - fish.ny, lantern.nx - fish.nx);
  } else if (fish.type === "koi") {
    let sx = 0;
    let sy = 0;
    let count = 0;
    for (const other of school) {
      if (other !== fish && other.alive && other.type === "koi") {
        sx += other.nx;
        sy += other.ny;
        count += 1;
      }
    }
    if (count) desired = Math.atan2(sy / count - fish.ny, sx / count - fish.nx);
    else desired = Math.atan2(lantern.ny - fish.ny, lantern.nx - fish.nx);
  } else if (fish.type === "telescope") {
    const dx = fish.nx - hoop.nx;
    const dy = fish.ny - hoop.ny;
    const dist = Math.hypot(dx, dy);
    const threatened =
      dist < 0.4 &&
      (hoop.speed > 1.35 || (hoop.dipping && hoop.depth + 0.05 >= fish.depth));
    fish.react = threatened ? fish.react + dt : Math.max(0, fish.react - dt * 0.6);
    if (fish.react > 0.22) {
      desired = Math.atan2(dy, dx);
      speed = 0.62;
    }
  } else if (fish.type === "lionhead") {
    fish.cycle += dt;
    const peeking = fish.cycle % 5.4 > 3.8;
    fish.peeking = peeking;
    const ax = LILY.nx + (peeking ? 0.3 : 0.03);
    const ay = LILY.ny + (peeking ? 0.1 : 0);
    desired = Math.atan2(ay - fish.ny, ax - fish.nx);
    speed = peeking ? 0.26 : 0.13;
  } else if (fish.type === "lantern") {
    desired = fish.heading + 0.55;
    speed = 0.17;
  }

  const turn = fish.type === "telescope" && fish.react > 0.22 ? 3.3 : spec.turn;
  steer(fish, desired, turn * dt);

  let ax = 0;
  let ay = 0;
  for (const other of school) {
    if (other === fish || !other.alive) continue;
    const dx = fish.nx - other.nx;
    const dy = fish.ny - other.ny;
    const dist = Math.hypot(dx, dy);
    const gap = fish.type === "koi" ? 0.07 : 0.09;
    if (dist > 0 && dist < gap) {
      ax += dx / dist;
      ay += dy / dist;
    }
  }
  if (ax !== 0 || ay !== 0) steer(fish, Math.atan2(ay, ax), 2.5 * dt);

  if (fish.nx * fish.nx + fish.ny * fish.ny > 0.78) {
    steer(fish, Math.atan2(-fish.ny, -fish.nx), 3.5 * dt);
  }

  fish.nx += Math.cos(fish.heading) * speed * dt;
  fish.ny += Math.sin(fish.heading) * speed * dt;
  const radius = Math.hypot(fish.nx, fish.ny);
  if (radius > 0.93) {
    fish.nx = (fish.nx / radius) * 0.93;
    fish.ny = (fish.ny / radius) * 0.93;
  }

  const [shallow, deep] = spec.depth;
  const mid = (shallow + deep) / 2;
  fish.depth = clamp(fish.depth + (mid - fish.depth) * dt * 0.35, shallow, deep);
}
