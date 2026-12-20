const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const html = fs.readFileSync("index.html", "utf8");
const match = html.match(/function movePowerSequences\\(m\\)\\s*\\{[\\s\\S]*?\\n\\}/);
assert.ok(match, "index.html に movePowerSequences が存在する");

function getSequences(moveId, power, count = 3) {
  const document = {
    getElementById(id) {
      assert.equal(id, "attacker-move-chain-count");
      return { value: String(count) };
    }
  };
  const fn = vm.runInNewContext("(" + match[0] + ")", { document });
  return Array.from(fn({ id: moveId, moveData: { power } }), sequence => Array.from(sequence));
}

test("第三世代の2～5回攻撃技は指定回数分を合算する", () => {
  const moves = ["double-slap", "comet-punch", "fury-attack", "fury-swipes",
    "pin-missile", "spike-cannon", "bullet-seed", "icicle-spear", "rock-blast"];
  for (const id of moves) {
    assert.deepEqual(getSequences(id, 20, 4), [[20, 20, 20, 20]], id);
  }
});

test("2回固定技は常に2ヒット", () => {
  for (const id of ["double-kick", "twineedle", "bonemerang"]) {
    assert.deepEqual(getSequences(id, 30, 5), [[30, 30]], id);
  }
});

test("トリプルキックは各ヒットの威力を段階的に増やす", () => {
  assert.deepEqual(getSequences("triple-kick", 10, 3), [[10, 20, 30]]);
  assert.deepEqual(getSequences("triple-kick", 10, 2), [[10, 20]]);
});

test("れんぞくぎり・ころがる・アイスボールは連続回数に応じて威力が倍増", () => {
  assert.deepEqual(getSequences("fury-cutter", 10, 4), [[10, 20, 40, 80]]);
  assert.deepEqual(getSequences("rollout", 30, 4), [[30, 60, 120, 240]]);
  assert.deepEqual(getSequences("ice-ball", 30, 3), [[30, 60, 120]]);
});

test("通常技は単発として扱う", () => {
  assert.deepEqual(getSequences("earthquake", 100, 3), [[null]]);
});

test("追加した2～5回攻撃技がレンタルデータに実在する", () => {
  const rentals = JSON.parse(fs.readFileSync("data/factory-rentals-ja-with-items.json", "utf8"));
  const used = new Set(rentals.flatMap(rental => (rental.moves || []).map(move => move.id)));
  assert.ok(used.has("icicle-spear"), "つららばりがレンタルデータにある");
  assert.ok(used.has("rock-blast"), "ロックブラストがレンタルデータにある");
});
