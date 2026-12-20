const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const html = fs.readFileSync("index.html", "utf8");
const match = html.match(/function damageAtStats\([\s\S]*?\n\}/);
assert.ok(match, "index.html に damageAtStats が存在する");

const chart = {
  TYPE_NORMAL: { immune: ["TYPE_GHOST"] },
  TYPE_FIGHTING: { immune: ["TYPE_GHOST"] },
  TYPE_FIRE: { immune: [] },
  TYPE_WATER: { immune: [] },
  TYPE_GRASS: { immune: [] },
  TYPE_BUG: { immune: [] },
  TYPE_ROCK: { immune: [] },
  TYPE_ICE: { immune: [] },
  TYPE_GHOST: { immune: ["TYPE_NORMAL"] }
};
const order = {
  TYPE_NORMAL: [["TYPE_GHOST", "immune"]],
  TYPE_FIGHTING: [["TYPE_NORMAL", "super"], ["TYPE_GHOST", "immune"]],
  TYPE_FIRE: [],
  TYPE_WATER: [],
  TYPE_GRASS: [],
  TYPE_BUG: [],
  TYPE_ROCK: [],
  TYPE_ICE: [],
  TYPE_GHOST: [["TYPE_NORMAL", "immune"]]
};
const superEffect = (type, targets) => {
  let result = 1;
  for (const [target, kind] of (order[type] || [])) {
    if (!targets.includes(target)) continue;
    if (kind === "immune") return 0;
    if (kind === "super") result *= 2;
    if (kind === "resist") result /= 2;
  }
  return result;
};
const stage = (stat, rank) => rank >= 0
  ? Math.floor(stat * (2 + rank) / 2)
  : Math.floor(stat * 2 / (2 - rank));

function createCalculator(overrides = {}) {
  const values = {
    "attacker-ability": "",
    "defender-ability": "",
    "battle-weather": "none",
    "attacker-status": "none",
    "defender-status": "none",
    "attacker-attack-stage": "0",
    "attacker-spattack-stage": "0",
    "defender-defense-stage": "0",
    "defender-spdefense-stage": "0",
    "attacker-hp-percent": "100",
    "defender-hp-percent": "100",
    "attacker-happiness": "255",
    "attacker-move-chain-count": "1",
    "attacker-stockpile-count": "0",
    "attacker-received-damage": "0",
    "attacker-received-damage-class": "physical",
    ...overrides
  };
  const checked = new Set(["battle-critical", "battle-reflect", "battle-light-screen",
    "battle-mud-sport", "battle-water-sport", "attacker-flash-fire-boost",
    "attacker-charged-up", "attacker-helping-hand", "attacker-was-hit",
    "attacker-defense-curl", "attacker-focus-energy", "defender-foresight",
    "defender-switching", "defender-airborne", "defender-underground",
    "defender-underwater", "defender-minimized"]);
  const document = {
    getElementById(id) {
      return { value: values[id] ?? "0", checked: checked.has(id) && values[id] === true };
    }
  };
  const context = {
    document,
    battleLevelMode: "Lv.50",
    TYPE_CHART: chart,
    TYPE_CHART_ORDER: order,
    getEffectiveAbility: side => document.getElementById(side + "-ability").value,
    getMoveType: move => move.moveData.type,
    getDamageClass: type => ["TYPE_NORMAL", "TYPE_FIGHTING", "TYPE_GHOST", "TYPE_BUG", "TYPE_ROCK"].includes(type) ? "physical" : "special",
    getBattleTypes: pokemon => pokemon.speciesData.types,
    getTypeEffectiveness: superEffect,
    applyTypeBoostStat: stat => stat,
    applyStatStage: stage
  };
  return vm.runInNewContext("(" + match[0] + ")", context);
}

function calculate({ type = "TYPE_NORMAL", power = 100, attackerTypes = [],
  defenderTypes = [], overrides = {}, moveId = "test-move", roll = 100,
  ability = null } = {}) {
  if (ability) overrides["defender-ability"] = ability;
  const fn = createCalculator(overrides);
  const a = { species: { id: "test-attacker" }, speciesData: { types: attackerTypes }, item: null };
  const d = { species: { id: "test-defender" }, speciesData: { types: defenderTypes }, item: null };
  const result = fn(a, d, { id: moveId, moveData: { type, power } },
    100, 100, roll, 100, null, null, 100);
  return result.damage;
}

test("レベル50・攻撃100・防御100・威力100の基本ダメージ", () => {
  assert.equal(calculate(), 46);
});

test("タイプ一致は+2後のダメージに1.5倍", () => {
  assert.equal(calculate({ attackerTypes: ["TYPE_NORMAL"] }), 69);
});

test("タイプ相性2倍を反映", () => {
  assert.equal(calculate({ type: "TYPE_FIGHTING", defenderTypes: ["TYPE_NORMAL"] }), 92);
});

test("16段階乱数の下限側を反映", () => {
  assert.equal(calculate({ roll: 85 }), 39);
});

test("リフレクターは物理ダメージを+2前に半減", () => {
  assert.equal(calculate({ overrides: { "battle-reflect": true } }), 24);
});

test("かわらわりはリフレクターを無視", () => {
  assert.equal(calculate({ moveId: "brick-break", overrides: { "battle-reflect": true } }), 46);
});

test("急所は+2後に2倍", () => {
  assert.equal(calculate({ overrides: { "battle-critical": true } }), 92);
});

test("やけどは物理ダメージを+2前に半減", () => {
  assert.equal(calculate({ overrides: { "attacker-status": "burn" } }), 24);
});

test("あついしぼうは炎技のダメージを半減", () => {
  assert.equal(calculate({ type: "TYPE_FIRE", ability: "thick_fat" }), 24);
});

test("れんぞくぎりは成功回数に応じて威力が倍増", () => {
  assert.equal(calculate({ type: "TYPE_BUG", power: 10, moveId: "fury-cutter",
    overrides: { "attacker-move-chain-count": "4" } }), 37);
});

test("ころがるは連続回数に応じて威力が倍増", () => {
  assert.equal(calculate({ type: "TYPE_ROCK", power: 30, moveId: "rollout",
    overrides: { "attacker-move-chain-count": "4" } }), 107);
});

test("アイスボールは連続回数に応じて威力が倍増", () => {
  assert.equal(calculate({ type: "TYPE_ICE", power: 30, moveId: "ice-ball",
    overrides: { "attacker-move-chain-count": "3" } }), 54);
});


test("こおり状態でもかえんぐるま・せいなるほのおは攻撃できる", () => {
  assert.ok(calculate({ type: "TYPE_FIRE", moveId: "flame-wheel",
    overrides: { "attacker-status": "freeze" } }) > 0);
  assert.ok(calculate({ type: "TYPE_FIRE", moveId: "sacred-fire",
    overrides: { "attacker-status": "freeze" } }) > 0);
});

test("こおり状態では通常の攻撃技を使えない", () => {
  assert.equal(calculate({ overrides: { "attacker-status": "freeze" } }), 0);
});
