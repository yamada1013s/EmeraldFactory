const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const html = fs.readFileSync("index.html", "utf8");
const match = html.match(/function getCriticalChance\(a,m,d\)[\s\S]*?\n\}/);
assert.ok(match, "index.html に getCriticalChance が存在する");

function criticalChance({ move = "tackle", focus = false, defenderAbility = "",
  species = "test", item = null } = {}) {
  const document = {
    getElementById(id) {
      if (id === "attacker-focus-energy") return { checked: focus };
      if (id === "defender-ability") return { value: defenderAbility };
      throw new Error("unexpected input: " + id);
    }
  };
  const fn = vm.runInNewContext("(" + match[0] + ")", {
    document,
    getEffectiveAbility: side => document.getElementById(side + "-ability").value
  });
  const attacker = { species: { id: species }, item: item ? { itemData: item } : null };
  return fn(attacker, { id: move }, {});
}

test("通常技の基本急所率は1/16", () => {
  assert.equal(criticalChance(), 6.25);
});

test("きあいだめは急所ランクを2段階上げる", () => {
  assert.equal(criticalChance({ focus: true }), 25);
});

test("急所率の高い技は1段階上げる", () => {
  assert.equal(criticalChance({ move: "leaf-blade" }), 12.5);
});

test("ピントレンズは1段階上げる", () => {
  assert.equal(criticalChance({ item: { holdEffect: "HOLD_EFFECT_SCOPE_LENS" } }), 12.5);
});

test("きあいだめとピントレンズを重ねる", () => {
  assert.ok(Math.abs(criticalChance({
    focus: true, item: { holdEffect: "HOLD_EFFECT_SCOPE_LENS" }
  }) - 100 / 3) < 0.00001);
});

test("ラッキーパンチはラッキーのみ2段階上げる", () => {
  assert.equal(criticalChance({
    species: "chansey", item: { holdEffect: "HOLD_EFFECT_LUCKY_PUNCH" }
  }), 25);
});

test("ながねぎはカモネギのみ2段階上げる", () => {
  assert.equal(criticalChance({
    species: "farfetchd", item: { holdEffect: "HOLD_EFFECT_STICK" }
  }), 25);
});

test("カブトアーマー・シェルアーマーは急所を防ぐ", () => {
  assert.equal(criticalChance({ defenderAbility: "shell_armor" }), 0);
  assert.equal(criticalChance({ defenderAbility: "battle_armor" }), 0);
});

test("急所が発生しない技は0%", () => {
  for (const move of ["future-sight", "counter", "mirror-coat", "bide",
    "psywave", "seismic-toss", "night-shade", "dragon-rage", "sonic-boom",
    "super-fang", "endeavor", "guillotine", "horn-drill", "fissure", "sheer-cold"]) {
    assert.equal(criticalChance({ move }), 0, move);
  }
});

test("エアカッターは急所ランクが1段階上がり、かまいたちは上がらない", () => {
  assert.equal(criticalChance({ move: "air-cutter" }), 12.5);
  assert.equal(criticalChance({ move: "razor-wind" }), 6.25);
});
