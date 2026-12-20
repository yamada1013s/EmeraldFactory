const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

function loadBrowserScript(relativePath) {
  const context = { window: {} };
  vm.createContext(context);
  const source = fs.readFileSync(path.join(__dirname, "..", relativePath), "utf8");
  vm.runInContext(source, context, { filename: relativePath });
  return context;
}

test("Emerald Psywave has exactly eleven 10-percent steps", () => {
  const context = loadBrowserScript("js/damage-calculator.js");
  const rolls = Array.from(context.window.getPsywaveRollPercents());
  assert.deepEqual(rolls, [50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150]);
});

test("Emerald Psywave damage outcomes are floored at the user's level", () => {
  const context = loadBrowserScript("js/damage-calculator.js");
  const rolls = Array.from(context.window.getPsywaveRollPercents());
  const atLevel50 = rolls.map(percent => Math.floor(50 * percent / 100));
  const atLevel100 = rolls.map(percent => Math.floor(100 * percent / 100));
  assert.deepEqual(atLevel50, [25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75]);
  assert.deepEqual(atLevel100, [50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150]);
});

test("Emerald type effectiveness regression: Ghost is immune to Normal", () => {
  const context = loadBrowserScript("js/damage-calculator.js");
  assert.equal(vm.runInContext('getTypeEffectiveness("TYPE_NORMAL", ["TYPE_GHOST"])', context), 0);
});

test("Emerald stat stages regression: +2 and -2", () => {
  const context = loadBrowserScript("js/damage-calculator.js");
  assert.equal(vm.runInContext("applyStatStage(100, 2)", context), 200);
  assert.equal(vm.runInContext("applyStatStage(100, -2)", context), 50);
});

test("Emerald base damage regression: level 50, 100 attack, 100 defense, 100 power", () => {
  const context = loadBrowserScript("js/damage-calculator.js");
  const result = vm.runInContext(`calculateBaseDamage({
    level: 50, attack: 100, defense: 100, power: 100, damageClass: "physical"
  })`, context);
  assert.equal(result, 46);
});

test("Rental data references only registered move and item records", () => {
  const root = path.join(__dirname, "..");
  const rentals = Object.values(JSON.parse(fs.readFileSync(path.join(root, "data/factory-rentals-ja-with-items.json"), "utf8")));
  const moves = JSON.parse(fs.readFileSync(path.join(root, "data/moves-data-ja.json"), "utf8"));
  const items = JSON.parse(fs.readFileSync(path.join(root, "data/items-data-ja.json"), "utf8"));
  assert.equal(rentals.length, 882);
  for (const rental of rentals) {
    for (const move of rental.moves || []) {
      if (move.id !== "none") assert.ok(moves[move.id], `Missing move data: ${move.id}`);
    }
    if (rental.item?.id) assert.ok(items[rental.item.id], `Missing item data: ${rental.item.id}`);
  }
});

test("Main page inline JavaScript has no syntax errors", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.ok(scripts.length > 0, "No inline application script found");
  for (const [index, match] of scripts.entries()) {
    assert.doesNotThrow(() => new vm.Script(match[1], { filename: `index.html inline script ${index + 1}` }));
  }
});

test("Emerald Hidden Power uses the six IV bits and third-generation power formula", () => {
  const context = loadBrowserScript("js/damage-calculator.js");
  const zero = context.window.calculateHiddenPowerFromIVs([0, 0, 0, 0, 0, 0]);
  const max = context.window.calculateHiddenPowerFromIVs([31, 31, 31, 31, 31, 31]);
  assert.equal(zero.type, "TYPE_FIGHTING");
  assert.equal(zero.power, 30);
  assert.equal(max.type, "TYPE_DARK");
  assert.equal(max.power, 70);
  assert.throws(() => context.window.calculateHiddenPowerFromIVs([31, 31]), /6項目/);
});

test("Rental move damage classes match Emerald's type-based physical/special split", () => {
  const context = loadBrowserScript("js/damage-calculator.js");
  const root = path.join(__dirname, "..");
  const moves = JSON.parse(fs.readFileSync(path.join(root, "data/moves-data-ja.json"), "utf8"));
  for (const move of Object.values(moves)) {
    if (move.damageClass === "status") continue;
    const expected = vm.runInContext(`getDamageClass(${JSON.stringify(move.type)})`, context);
    assert.equal(move.damageClass, expected, `Damage class mismatch: ${move.id}`);
  }
});
