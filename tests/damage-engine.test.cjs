const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

function createDamageHarness(overrides = {}) {
  const root = path.join(__dirname, "..");
  const elements = new Map();
  const defaults = {
    "attacker-ability": { value: "" },
    "defender-ability": { value: "" },
    "battle-critical": { checked: false },
    "battle-weather": { value: "none" },
    "attacker-status": { value: "none" },
    "defender-status": { value: "none" },
    "attacker-attack-stage": { value: "0" },
    "attacker-spattack-stage": { value: "0" },
    "defender-defense-stage": { value: "0" },
    "defender-spdefense-stage": { value: "0" },
    "attacker-hp-percent": { value: "100" },
    "attacker-berry-boost-active": { checked: false },
    "defender-hp-percent": { value: "100" },
    "defender-endure": { checked: false },
    "defender-foresight": { checked: false },
    "battle-reflect": { checked: false },
    "battle-light-screen": { checked: false },
    "attacker-flash-fire-boost": { checked: false },
    "battle-mud-sport": { checked: false },
    "battle-water-sport": { checked: false },
    "attacker-happiness": { value: "255" },
    "attacker-move-chain-count": { value: "1" },
    "attacker-stockpile-count": { value: "0" },
    "attacker-was-hit": { checked: false },
    "attacker-defense-curl": { checked: false },
    "attacker-charged-up": { checked: false },
    "attacker-helping-hand": { checked: false },
    "defender-switching": { checked: false },
    "defender-minimized": { checked: false },
    "defender-airborne": { checked: false },
    "defender-underground": { checked: false },
    "defender-underwater": { checked: false },
    "attacker-received-damage": { value: "0" },
    "attacker-received-damage-class": { value: "physical" },
    "attacker-color-change-type": { value: "" },
    "defender-color-change-type": { value: "" },
    "attacker-traced-ability": { value: "" },
    "defender-traced-ability": { value: "" }
  };
  for (const [id, value] of Object.entries({ ...defaults, ...overrides })) elements.set(id, { ...value });

  const context = {
    window: {},
    document: {
      getElementById(id) {
        if (!elements.has(id)) elements.set(id, { value: "", checked: false });
        return elements.get(id);
      }
    }
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(root, "js/damage-calculator.js"), "utf8"), context);
  vm.runInContext(`
    var battleLevelMode = "Lv.50";
    function getMoveType(move) { return move.moveData.type; }
    function getEffectiveAbility(side) {
      const selected = document.getElementById(side + "-ability").value;
      if (selected === "trace") {
        const opponent = side === "attacker" ? "defender" : "attacker";
        const copied = document.getElementById(side + "-traced-ability").value;
        if (copied && copied !== "trace") return copied;
      }
      return selected;
    }
    function getBattleTypes(pokemon, ability, side) {
      const changedType = document.getElementById(side + "-color-change-type").value;
      if (ability === "color_change" && changedType) return [changedType];
      return pokemon.types || [];
    }
    function hiddenPowerData() { return { type: "TYPE_FIGHTING", power: 30 }; }
  `, context);
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const helperStart = html.indexOf("function getFlailReversalPower(");
  const helperEnd = html.indexOf("\nfunction damageAtStats", helperStart);
  assert.ok(helperStart >= 0 && helperEnd > helperStart, "Endure helper not found");
  vm.runInContext(html.slice(helperStart, helperEnd), context);
  const start = html.indexOf("function damageAtStats(");
  const end = html.indexOf("\nfunction damageRange", start);
  assert.ok(start >= 0 && end > start, "damageAtStats function not found");
  vm.runInContext(html.slice(start, end), context, { filename: "index.html damageAtStats" });

  const attacker = { species: { id: "test-attacker" }, speciesData: {}, types: ["TYPE_NORMAL"], item: { itemData: {} } };
  const defender = { species: { id: "test-defender" }, speciesData: { weightKg: 50 }, types: ["TYPE_NORMAL"], item: { itemData: {} } };
  return {
    elements,
    context,
    attacker,
    defender,
    calculate(move, options = {}) {
      Object.assign(attacker, options.attacker || {});
      Object.assign(defender, options.defender || {});
      for (const [id, value] of Object.entries(options.fields || {})) {
        const el = elements.get(id) || { value: "", checked: false };
        Object.assign(el, value);
        elements.set(id, el);
      }
      return context.damageAtStats(
        attacker, defender, move,
        options.attack ?? 100, options.defense ?? 100,
        options.randomPercent ?? 100,
        options.maxHpForAbility ?? 100,
        options.powerOverride ?? null,
        options.typeOverride ?? null,
        options.maxHpForDefender ?? 100
      );
    }
  };
}

test("Frozen attacker can still use Flame Wheel, but not an ordinary attack", () => {
  const h = createDamageHarness();
  h.attacker.types = ["TYPE_FIRE"];
  h.defender.types = ["TYPE_GRASS"];
  const flameWheel = h.calculate({ id: "flame-wheel", moveData: { type: "TYPE_FIRE", power: 60 } }, {
    fields: { "attacker-status": { value: "freeze" } }
  });
  const ember = h.calculate({ id: "ember", moveData: { type: "TYPE_FIRE", power: 40 } }, {
    fields: { "attacker-status": { value: "freeze" } }
  });
  assert.ok(flameWheel.damage > 0);
  assert.equal(ember.damage, 0);
});

test("Brick Break ignores Reflect in Emerald", () => {
  const h = createDamageHarness();
  const move = { id: "brick-break", moveData: { type: "TYPE_FIGHTING", power: 75 } };
  const normal = h.calculate(move);
  const reflected = h.calculate(move, { fields: { "battle-reflect": { checked: true } } });
  assert.equal(reflected.damage, normal.damage);
});

test("Wonder Guard blocks neutral damage but permits super-effective damage", () => {
  const h = createDamageHarness();
  h.attacker.types = ["TYPE_FIRE"];
  h.defender.types = ["TYPE_NORMAL"];
  const move = { id: "flamethrower", moveData: { type: "TYPE_FIRE", power: 95 } };
  const neutral = h.calculate(move, { fields: { "defender-ability": { value: "wonder_guard" } } });
  h.defender.types = ["TYPE_GRASS"];
  const superEffective = h.calculate(move, { fields: { "defender-ability": { value: "wonder_guard" } } });
  assert.equal(neutral.damage, 0);
  assert.ok(superEffective.damage > 0);
});

test("Sturdy blocks OHKO moves in Emerald", () => {
  const h = createDamageHarness();
  const move = { id: "guillotine", moveData: { type: "TYPE_NORMAL", power: 1 } };
  const normal = h.calculate(move);
  const sturdy = h.calculate(move, { fields: { "defender-ability": { value: "sturdy" } } });
  assert.equal(normal.damage, 100);
  assert.equal(sturdy.damage, 0);
});

test("Counter requires physical damage and returns twice the entered damage", () => {
  const h = createDamageHarness();
  const move = { id: "counter", moveData: { type: "TYPE_FIGHTING", power: 1 } };
  const invalid = h.calculate(move, { fields: {
    "attacker-received-damage": { value: "35" },
    "attacker-received-damage-class": { value: "special" }
  } });
  const valid = h.calculate(move, { fields: { "attacker-received-damage-class": { value: "physical" } } });
  assert.equal(invalid.damage, 0);
  assert.equal(valid.damage, 70);
});

test("Psywave uses Emerald's 50%-to-150% damage endpoints", () => {
  const h = createDamageHarness();
  const move = { id: "psywave", moveData: { type: "TYPE_PSYCHIC", power: 1 } };
  const low = h.calculate(move, { randomPercent: 50 });
  const high = h.calculate(move, { randomPercent: 150 });
  assert.equal(low.damage, 25);
  assert.equal(high.damage, 75);
});

test("Facade doubles for poison but not for sleep", () => {
  const h = createDamageHarness();
  const move = { id: "facade", moveData: { type: "TYPE_NORMAL", power: 70 } };
  const normal = h.calculate(move);
  const poison = h.calculate(move, { fields: { "attacker-status": { value: "poison" } } });
  const sleep = h.calculate(move, { fields: { "attacker-status": { value: "sleep" } } });
  assert.ok(poison.damage > normal.damage);
  assert.equal(sleep.damage, 0);
});

test("Solar Beam is weakened by rain", () => {
  const h = createDamageHarness();
  h.attacker.types = ["TYPE_GRASS"];
  const move = { id: "solar-beam", moveData: { type: "TYPE_GRASS", power: 120 } };
  const sunless = h.calculate(move);
  const rain = h.calculate(move, { fields: { "battle-weather": { value: "rain" } } });
  assert.ok(rain.damage < sunless.damage);
});

test("Low Kick follows Emerald's weight-based power tiers", () => {
  const h = createDamageHarness();
  const move = { id: "low-kick", moveData: { type: "TYPE_FIGHTING", power: 1 } };
  const light = h.calculate(move, { defender: { speciesData: { weightKg: 5 } } });
  const heavy = h.calculate(move, { defender: { speciesData: { weightKg: 250 } } });
  assert.ok(heavy.damage > light.damage);
});

test("Flail becomes stronger as the user's HP falls", () => {
  const h = createDamageHarness();
  const move = { id: "flail", moveData: { type: "TYPE_NORMAL", power: 1 } };
  const full = h.calculate(move, { fields: { "attacker-hp-percent": { value: "100" } } });
  const critical = h.calculate(move, { fields: { "attacker-hp-percent": { value: "1" } } });
  assert.ok(critical.damage > full.damage);
});

test("Rollout scales with consecutive hits and Defense Curl", () => {
  const h = createDamageHarness();
  const move = { id: "rollout", moveData: { type: "TYPE_ROCK", power: 30 } };
  const first = h.calculate(move, { fields: { "attacker-move-chain-count": { value: "1" } } });
  const fifth = h.calculate(move, { fields: { "attacker-move-chain-count": { value: "5" } } });
  const curled = h.calculate(move, { fields: {
    "attacker-move-chain-count": { value: "5" },
    "attacker-defense-curl": { checked: true }
  } });
  assert.ok(fifth.damage > first.damage);
  assert.ok(curled.damage > fifth.damage);
});

test("Focus Punch fails after being hit and Revenge gains power", () => {
  const h = createDamageHarness();
  const focusPunch = { id: "focus-punch", moveData: { type: "TYPE_FIGHTING", power: 150 } };
  const revenge = { id: "revenge", moveData: { type: "TYPE_FIGHTING", power: 60 } };
  const interrupted = h.calculate(focusPunch, { fields: { "attacker-was-hit": { checked: true } } });
  const revengeNormal = h.calculate(revenge, { fields: { "attacker-was-hit": { checked: false } } });
  const revengeBoosted = h.calculate(revenge, { fields: { "attacker-was-hit": { checked: true } } });
  assert.equal(interrupted.damage, 0);
  assert.ok(revengeBoosted.damage > revengeNormal.damage);
});

test("Huge Power and Choice Band increase physical damage", () => {
  const h = createDamageHarness();
  const move = { id: "strength", moveData: { type: "TYPE_NORMAL", power: 80 } };
  const base = h.calculate(move);
  const hugePower = h.calculate(move, { fields: { "attacker-ability": { value: "huge_power" } } });
  h.attacker.item = { itemData: { holdEffect: "HOLD_EFFECT_CHOICE_BAND" } };
  const choiceBand = h.calculate(move, { fields: { "attacker-ability": { value: "" } } });
  assert.ok(hugePower.damage > base.damage);
  assert.ok(choiceBand.damage > base.damage);
});

test("Guts boosts statused physical attacks and ignores burn's damage penalty", () => {
  const h = createDamageHarness();
  const move = { id: "strength", moveData: { type: "TYPE_NORMAL", power: 80 } };
  const base = h.calculate(move);
  const poison = h.calculate(move, { fields: {
    "attacker-ability": { value: "guts" },
    "attacker-status": { value: "poison" }
  } });
  const burn = h.calculate(move, { fields: { "attacker-ability": { value: "" }, "attacker-status": { value: "burn" } } });
  const gutsBurn = h.calculate(move, { fields: { "attacker-ability": { value: "guts" } } });
  assert.ok(poison.damage > base.damage);
  assert.equal(gutsBurn.damage, poison.damage);
  assert.ok(burn.damage < base.damage);
});

test("Thick Fat reduces Fire damage and an activated Flash Fire boosts it", () => {
  const h = createDamageHarness();
  h.attacker.types = ["TYPE_FIRE"];
  const move = { id: "flamethrower", moveData: { type: "TYPE_FIRE", power: 95 } };
  const base = h.calculate(move);
  const thickFat = h.calculate(move, { fields: { "defender-ability": { value: "thick_fat" } } });
  const flashFire = h.calculate(move, { fields: {
    "defender-ability": { value: "" },
    "attacker-ability": { value: "flash_fire" },
    "attacker-flash-fire-boost": { checked: true }
  } });
  assert.ok(thickFat.damage < base.damage);
  assert.ok(flashFire.damage > base.damage);
});

test("Marvel Scale increases defense when the defender has a status condition", () => {
  const h = createDamageHarness();
  const move = { id: "strength", moveData: { type: "TYPE_NORMAL", power: 80 } };
  const base = h.calculate(move);
  const boosted = h.calculate(move, { fields: {
    "defender-ability": { value: "marvel_scale" },
    "defender-status": { value: "poison" }
  } });
  assert.ok(boosted.damage < base.damage);
});

test("Emerald immunity abilities block their matching attacks", () => {
  const h = createDamageHarness();
  const earthquake = { id: "earthquake", moveData: { type: "TYPE_GROUND", power: 100 } };
  const levitate = h.calculate(earthquake, { fields: { "defender-ability": { value: "levitate" } } });
  const explosion = { id: "explosion", moveData: { type: "TYPE_NORMAL", power: 250 } };
  const damp = h.calculate(explosion, { fields: { "defender-ability": { value: "damp" } } });
  const hyperVoice = { id: "hyper-voice", moveData: { type: "TYPE_NORMAL", power: 90 } };
  const soundproof = h.calculate(hyperVoice, { fields: { "defender-ability": { value: "soundproof" } } });
  assert.equal(levitate.damage, 0);
  assert.equal(damp.damage, 0);
  assert.equal(soundproof.damage, 0);
});

test("Cloud Nine suppresses rain damage modifiers", () => {
  const h = createDamageHarness();
  h.attacker.types = ["TYPE_GRASS"];
  const move = { id: "solar-beam", moveData: { type: "TYPE_GRASS", power: 120 } };
  const clear = h.calculate(move);
  const rain = h.calculate(move, { fields: { "battle-weather": { value: "rain" } } });
  const suppressed = h.calculate(move, { fields: {
    "battle-weather": { value: "rain" },
    "defender-ability": { value: "cloud_nine" }
  } });
  assert.ok(rain.damage < clear.damage);
  assert.equal(suppressed.damage, clear.damage);
});

test("Color Change can be manually set for either side and affects STAB and resistance", () => {
  const h = createDamageHarness();
  h.attacker.types = ["TYPE_NORMAL"];
  h.defender.types = ["TYPE_NORMAL"];
  const fireMove = { id: "flamethrower", moveData: { type: "TYPE_FIRE", power: 95 } };
  const base = h.calculate(fireMove);
  const attackerChanged = h.calculate(fireMove, { fields: {
    "attacker-ability": { value: "color_change" },
    "attacker-color-change-type": { value: "TYPE_FIRE" }
  } });
  const defenderChanged = h.calculate(fireMove, { fields: {
    "attacker-ability": { value: "" },
    "defender-ability": { value: "color_change" },
    "defender-color-change-type": { value: "TYPE_FIRE" }
  } });
  assert.ok(attackerChanged.damage > base.damage);
  assert.ok(defenderChanged.damage < base.damage);
});

test("Trace copies the opponent's selected ability for damage calculation", () => {
  const h = createDamageHarness();
  const move = { id: "strength", moveData: { type: "TYPE_NORMAL", power: 80 } };
  const base = h.calculate(move);
  const traced = h.calculate(move, { fields: {
    "attacker-ability": { value: "trace" },
    "attacker-traced-ability": { value: "huge_power" }
  } });
  assert.ok(traced.damage > base.damage);
});

test("Return and Frustration use the correct happiness-based power", () => {
  const h = createDamageHarness();
  const ret = { id: "return", moveData: { type: "TYPE_NORMAL", power: 1 } };
  const frustration = { id: "frustration", moveData: { type: "TYPE_NORMAL", power: 1 } };
  const happyReturn = h.calculate(ret, { fields: { "attacker-happiness": { value: "255" } } });
  const unhappyReturn = h.calculate(ret, { fields: { "attacker-happiness": { value: "0" } } });
  const happyFrustration = h.calculate(frustration, { fields: { "attacker-happiness": { value: "255" } } });
  const unhappyFrustration = h.calculate(frustration, { fields: { "attacker-happiness": { value: "0" } } });
  assert.ok(happyReturn.damage > unhappyReturn.damage);
  assert.equal(unhappyReturn.damage, 0);
  assert.equal(happyFrustration.damage, 0);
  assert.ok(unhappyFrustration.damage > happyFrustration.damage);
});

test("Eruption and Spit Up use current HP and Stockpile count", () => {
  const h = createDamageHarness();
  const eruption = { id: "eruption", moveData: { type: "TYPE_FIRE", power: 150 } };
  const full = h.calculate(eruption, { fields: { "attacker-hp-percent": { value: "100" } } });
  const half = h.calculate(eruption, { fields: { "attacker-hp-percent": { value: "50" } } });
  const spitUp = { id: "spit-up", moveData: { type: "TYPE_NORMAL", power: 1 } };
  const noStockpile = h.calculate(spitUp, { fields: { "attacker-stockpile-count": { value: "0" } } });
  const threeStockpiles = h.calculate(spitUp, { fields: { "attacker-stockpile-count": { value: "3" } } });
  assert.ok(full.damage > half.damage);
  assert.equal(noStockpile.damage, 0);
  assert.ok(threeStockpiles.damage > noStockpile.damage);
});

test("Psywave uses the 11 discrete Emerald random percentages", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const start = html.indexOf("function getPsywaveRollPercents()");
  const end = html.indexOf("\nfunction movePowerSequences", start);
  assert.ok(start >= 0 && end > start, "Psywave roll helper is missing");
  const values = vm.runInNewContext(html.slice(start, end) + "; getPsywaveRollPercents()");
  assert.deepEqual(Array.from(values), [50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150]);
});

test("Endure caps a total damage result at current HP minus 1", () => {
  const h = createDamageHarness();
  h.elements.get("defender-endure").checked = true;
  assert.equal(h.context.capDamageForEndure(50, 10), 9);
  assert.equal(h.context.capDamageForEndure(10, 10), 9);
  assert.equal(h.context.capDamageForEndure(8, 10), 8);
  assert.equal(h.context.capDamageForEndure(10, 1), 0);
});

 
test("Endure caps the sum of all hits, not each hit independently", () => {
  const h = createDamageHarness();
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const start = html.indexOf("function damageRange(");
  const end = html.indexOf("\nfunction formatDamagePercent", start);
  assert.ok(start >= 0 && end > start, "damageRange function not found");
  h.context.calculateRentalStatsRange = () => ({
    minStats: { hp: 100, attack: 100, defense: 100, spAttack: 100, spDefense: 100 },
    maxStats: { hp: 100, attack: 100, defense: 100, spAttack: 100, spDefense: 100 }
  });
  h.context.movePowerSequences = () => [[null, null]];
  h.context.damageAtStats = () => ({ damage: 10, effectiveness: 1, stab: false, cls: "physical" });
  h.elements.get("defender-endure").checked = true;
  h.elements.get("defender-hp-percent").value = "10";
  vm.runInContext(html.slice(start, end), h.context);
  const result = h.context.damageRange({}, {}, { id: "double-slap", moveData: { type: "TYPE_NORMAL", power: 15 } }, 1, 1);
  assert.equal(result.min, 9);
  assert.equal(result.max, 9);
});

test("Future Sight applies the impact-time random modifier but ignores type effectiveness and STAB", () => {
  const h = createDamageHarness();
  h.attacker.types = ["TYPE_PSYCHIC"];
  const move = { id: "future-sight", moveData: { type: "TYPE_PSYCHIC", power: 80 } };
  const low = h.calculate(move, { randomPercent: 85 });
  const high = h.calculate(move, { randomPercent: 100 });
  h.defender.types = ["TYPE_DARK"];
  const darkTarget = h.calculate(move, { randomPercent: 100 });
  assert.ok(high.damage > low.damage);
  assert.equal(high.damage, darkTarget.damage);
  assert.equal(high.effectiveness, 1);
  assert.equal(high.stab, false);
});

test("Flail and Reversal power thresholds match Emerald's scaled-HP table", () => {
  const h = createDamageHarness();
  const cases = [
    [1, 48, 200], [2, 48, 150], [4, 48, 150], [5, 48, 100],
    [9, 48, 100], [10, 48, 80], [16, 48, 80], [17, 48, 40],
    [32, 48, 40], [33, 48, 20]
  ];
  for (const [hp, maxHp, expected] of cases) {
    assert.equal(h.context.getFlailReversalPower(hp, maxHp), expected, `HP ${hp}/${maxHp}`);
  }
});

test("Low Kick power follows Emerald's target-weight thresholds", () => {
  const h = createDamageHarness();
  const cases = [
    [9.9, 20], [10, 40], [24.9, 40], [25, 60], [49.9, 60],
    [50, 80], [99.9, 80], [100, 100], [199.9, 100], [200, 120]
  ];
  for (const [weight, expected] of cases) {
    assert.equal(h.context.getLowKickPower(weight), expected, `${weight} kg`);
  }
  assert.throws(() => h.context.getLowKickPower(0), /体重データ/);
});

test("Liechi and Petaya boosts remain active after HP recovery when marked as triggered", () => {
  const physical = createDamageHarness();
  physical.attacker.item.itemData = { holdEffect: "HOLD_EFFECT_ATTACK_UP", holdEffectParam: 4 };
  const strength = { id: "strength", moveData: { type: "TYPE_NORMAL", power: 80 } };
  const auto = physical.calculate(strength, { fields: { "attacker-hp-percent": { value: "25" } } });
  const afterHeal = physical.calculate(strength, { fields: {
    "attacker-hp-percent": { value: "50" },
    "attacker-berry-boost-active": { checked: true }
  } });
  const notTriggered = physical.calculate(strength, { fields: {
    "attacker-hp-percent": { value: "50" },
    "attacker-berry-boost-active": { checked: false }
  } });
  assert.equal(auto.damage, afterHeal.damage);
  assert.ok(auto.damage > notTriggered.damage);

  const special = createDamageHarness();
  special.attacker.item.itemData = { holdEffect: "HOLD_EFFECT_SP_ATTACK_UP", holdEffectParam: 4 };
  const psychic = { id: "psychic", moveData: { type: "TYPE_PSYCHIC", power: 90 } };
  const petayaAuto = special.calculate(psychic, { fields: { "attacker-hp-percent": { value: "25" } } });
  const petayaAfterHeal = special.calculate(psychic, { fields: {
    "attacker-hp-percent": { value: "50" },
    "attacker-berry-boost-active": { checked: true }
  } });
  assert.equal(petayaAuto.damage, petayaAfterHeal.damage);
});
