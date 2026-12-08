import assert from "node:assert/strict";
import test from "node:test";
import {
  FISH_TYPES,
  award,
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
} from "../js/logic.js";

function dip(seconds, fields) {
  let wetness = fields.wetness ?? 0;
  const frames = Math.round(seconds * 60);
  for (let i = 0; i < frames; i += 1) {
    wetness = wetnessStep({ ...fields, wetness, dt: 1 / 60 });
  }
  return wetness;
}

test("a short shallow dip barely wets the paper", () => {
  const wetness = dip(0.35, { dipping: true, depth: 0.12, speed: 0, fishInNet: false });
  assert.ok(wetness < 0.12, wetness);
});

test("a still deep dip opens the bottom before the paper gives out", () => {
  const wetness = dip(2.6, { dipping: true, depth: 0.9, speed: 0, fishInNet: false });
  assert.ok(wetness > 0.72, wetness);
  assert.ok(wetness < 0.96, wetness);
});

test("staying deep eventually tears the paper", () => {
  const wetness = dip(4.6, { dipping: true, depth: 0.9, speed: 0, fishInNet: false });
  assert.ok(wetness > 0.98, wetness);
});

test("thrashing with a fish in the net tears quickly", () => {
  const wetness = dip(0.85, {
    dipping: true,
    depth: 0.85,
    speed: 2.4,
    fishInNet: true,
  });
  assert.ok(wetness > 0.95, wetness);
});

test("paper dries once the net leaves the water", () => {
  const wetness = dip(1.6, {
    wetness: 0.9,
    dipping: false,
    depth: 0,
    speed: 0,
    fishInNet: false,
  });
  assert.ok(wetness < 0.55, wetness);
});

test("wetness stays inside 0 and 1", () => {
  assert.equal(wetnessStep({ wetness: 0, dipping: false, depth: 0, speed: 0, fishInNet: false, dt: 1 }), 0);
  const soaked = wetnessStep({
    wetness: 0.99,
    dipping: true,
    depth: 1,
    speed: 5,
    fishInNet: true,
    dt: 2,
  });
  assert.equal(soaked, 1);
});

test("only wet paper shows deep fish", () => {
  assert.equal(visibility(0.1, 0), "full");
  assert.equal(visibility(0.5, 0), "hidden");
  assert.equal(visibility(0.5, 0.55), "full");
  assert.equal(visibility(0.9, 0.7), "hidden");
  assert.notEqual(visibility(0.8, 0.9), "hidden");
});

test("the net only lifts fish it has reached", () => {
  const hoop = { nx: 0, ny: 0 };
  const near = { nx: 0.02, ny: 0.02, depth: 0.2, alive: true };
  const deep = { nx: 0.02, ny: 0, depth: 0.8, alive: true };
  const far = { nx: 0.8, ny: 0, depth: 0.1, alive: true };
  assert.equal(catchable(near, hoop, 0.4), true);
  assert.equal(catchable(deep, hoop, 0.4), false);
  assert.equal(catchable(far, hoop, 0.9), false);
  assert.equal(inHoop(near, hoop, hoopRadius(0.4)), true);
});

test("a mixed scoop pays the rarer fish on the higher combo", () => {
  const caught = [
    { type: "lionhead" },
    { type: "grass" },
  ];
  const result = resolveLift({ caught, combo: 0, score: 40, wetness: 0.4 });
  assert.deepEqual(result.types, ["grass", "lionhead"]);
  assert.equal(result.gained, award(10, 0) + award(80, 1));
  assert.equal(result.score, 40 + result.gained);
  assert.equal(result.combo, 2);
  assert.ok(result.wetness < 0.4);
});

test("an empty lift breaks the combo", () => {
  const result = resolveLift({ caught: [], combo: 4, score: 80, wetness: 0.2 });
  assert.equal(result.combo, 0);
  assert.equal(result.score, 80);
  assert.equal(result.gained, 0);
});

test("the third torn sheet ends the round", () => {
  assert.equal(resolveTear({ sheets: 3 }).over, false);
  assert.equal(resolveTear({ sheets: 3 }).sheets, 2);
  const last = resolveTear({ sheets: 1 });
  assert.equal(last.over, true);
  assert.equal(last.sheets, 0);
  assert.equal(last.combo, 0);
});

test("the lantern fish only comes in the last ten seconds of a combo", () => {
  assert.equal(shouldSpawnLantern({ timeLeft: 8, combo: 2, already: false }), false);
  assert.equal(shouldSpawnLantern({ timeLeft: 11, combo: 4, already: false }), false);
  assert.equal(shouldSpawnLantern({ timeLeft: 8, combo: 3, already: false }), true);
  assert.equal(shouldSpawnLantern({ timeLeft: 8, combo: 5, already: true }), false);
});

test("clock, wetness words, and the stall keeper's closing line", () => {
  assert.equal(formatTime(50), "0:50");
  assert.equal(formatTime(9.2), "0:10");
  assert.equal(formatTime(0), "0:00");
  assert.equal(wetWord(0.1), "干");
  assert.equal(wetWord(0.5), "半湿");
  assert.equal(wetWord(0.8), "将破");
  assert.match(closingLine(0), /纸还是干的/);
  assert.match(closingLine(40), /草金/);
  assert.match(closingLine(200), /纸用得漂亮/);
  assert.match(closingLine(400), /灯/);
  assert.match(closingLine(900), /灯笼鱼/);
});

test("fish stay in the bowl", () => {
  resetIds();
  const rand = createRng(7);
  const school = stockPond(rand);
  assert.equal(school.length, 16);
  let time = 0;
  for (let i = 0; i < 30 * 60; i += 1) {
    time += 1 / 60;
    const world = {
      hoop: { nx: Math.sin(time) * 0.4, ny: 0.2, depth: 0.2, dipping: i % 80 < 20, speed: 0.4 },
      lantern: lanternAt(time),
      rand,
      time,
    };
    for (const fish of school) stepFish(fish, school, world, 1 / 60);
  }
  for (const fish of school) {
    assert.ok(fish.nx * fish.nx + fish.ny * fish.ny <= 1, fish.type);
    const [shallow, deep] = FISH_TYPES[fish.type].depth;
    assert.ok(fish.depth >= shallow - 0.001 && fish.depth <= deep + 0.001);
  }
});

test("a telescope bolts when the net rushes in", () => {
  resetIds();
  const rand = createRng(3);
  const fish = makeFish("telescope", rand, { nx: 0, ny: 0, depth: 0.55 });
  for (let i = 0; i < 100; i += 1) {
    stepFish(fish, [fish], {
      hoop: { nx: 0.05, ny: 0, depth: 0.7, dipping: true, speed: 2 },
      lantern: { nx: 0, ny: 0 },
      rand,
      time: i / 60,
    }, 1 / 60);
  }
  assert.ok(Math.hypot(fish.nx, fish.ny) > 0.25, Math.hypot(fish.nx, fish.ny));
});
