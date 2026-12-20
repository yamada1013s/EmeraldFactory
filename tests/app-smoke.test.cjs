const test = require("node:test");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const net = require("node:net");
const path = require("node:path");
const { chromium } = require("playwright");

async function waitForServer(port, server) {
  for (let attempt = 0; attempt < 60; attempt++) {
    if (server.exitCode !== null) throw new Error("Local test server exited early");
    const ready = await new Promise(resolve => {
      const socket = net.connect(port, "127.0.0.1");
      socket.once("connect", () => { socket.destroy(); resolve(true); });
      socket.once("error", () => resolve(false));
    });
    if (ready) return;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error("Local test server did not start");
}

test("Browser smoke test: load data, calculate Hidden Power, and restore saved conditions", async () => {
  const root = path.join(__dirname, "..");
  const port = 8765;
  const server = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], {
    cwd: root,
    stdio: "ignore"
  });
  let browser;
  try {
    await waitForServer(port, server);
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();
    const pageErrors = [];
    page.on("pageerror", error => pageErrors.push(error.message));
    await page.goto(`http://127.0.0.1:${port}`);
    await page.waitForFunction(() => document.querySelector("#count")?.textContent.includes("882件"));
    await page.click('[data-tab="damage"]');

    const first = await page.evaluate(() => {
      const attacker = dataset.find(x => x.species?.id === "unown" && (x.levelModes || []).includes("Lv.50"));
      const defender = dataset.find(x => x.species?.id !== "unown" && (x.levelModes || []).includes("Lv.50") && (x.ranks || []).length);
      if (!attacker || !defender) throw new Error("Test rental records not found");

      document.getElementById("attacker-species").value = attacker.species.ja;
      fillBattleSets("attacker");
      document.getElementById("attacker-set").value = String(attacker.sourceIndex);
      showBattleInfo("attacker");
      fillBattleMoveOptions();
      document.getElementById("battle-move").value = String(attacker.moves.findIndex(m => m.id === "hidden-power"));
      showBattleMoveInfo();
      renderDamageResults();

      document.getElementById("defender-species").value = defender.species.ja;
      fillBattleSets("defender");
      document.getElementById("defender-set").value = String(defender.sourceIndex);
      showBattleInfo("defender");
      renderDamageResults();
      return document.getElementById("damage-results").textContent;
    });
    assert.match(first, /個体値が6項目すべて未入力/);

    await page.evaluate(() => {
      for (const id of ["attacker-iv-hp", "attacker-iv-attack", "attacker-iv-defense", "attacker-iv-speed", "attacker-iv-spattack", "attacker-iv-spdefense"]) {
        const input = document.getElementById(id);
        input.value = "31";
        input.dispatchEvent(new Event("change", { bubbles: true }));
      }
    });
    assert.match(await page.locator("#battle-move-info").textContent(), /範囲外/);
    assert.match(await page.locator("#damage-results").textContent(), /範囲外/);

    await page.evaluate(() => {
      for (const id of ["attacker-iv-hp", "attacker-iv-attack", "attacker-iv-defense", "attacker-iv-speed", "attacker-iv-spattack", "attacker-iv-spdefense"]) {
        const input = document.getElementById(id);
        input.value = "3";
        input.dispatchEvent(new Event("change", { bubbles: true }));
      }
      document.getElementById("battle-weather").value = "rain";
      document.getElementById("battle-weather").dispatchEvent(new Event("change", { bubbles: true }));
      document.getElementById("battle-reflect").checked = true;
      document.getElementById("battle-reflect").dispatchEvent(new Event("change", { bubbles: true }));
      document.getElementById("attacker-attack-stage").value = "2";
      document.getElementById("attacker-attack-stage").dispatchEvent(new Event("change", { bubbles: true }));
      selectPartySlot("attacker", 1);
      selectPartySlot("attacker", 0);
    });

    const calculated = await page.locator("#damage-results").textContent();
    const moveInfo = await page.locator("#battle-move-info").textContent();
    assert.match(moveInfo, /あく.*威力 70/);
    assert.match(calculated, /ダメージ/);

    await page.reload();
    await page.waitForFunction(() => document.querySelector("#count")?.textContent.includes("882件"));
    await page.click('[data-tab="damage"]');
    const restored = await page.evaluate(() => ({
      weather: document.getElementById("battle-weather").value,
      reflect: document.getElementById("battle-reflect").checked,
      attackStage: document.getElementById("attacker-attack-stage").value,
      moveInfo: document.getElementById("battle-move-info").textContent,
      damage: document.getElementById("damage-results").textContent
    }));
    assert.equal(restored.weather, "rain");
    assert.equal(restored.reflect, true);
    assert.equal(restored.attackStage, "2");
    assert.match(restored.moveInfo, /あく.*威力 70/);
    assert.match(restored.damage, /ダメージ/);

    const dialogHandler = async dialog => {
      if (dialog.type() === "prompt") await dialog.accept("Smoke Party");
      else await dialog.accept();
    };
    page.on("dialog", dialogHandler);
    await page.click("#save-party");
    page.off("dialog", dialogHandler);
    await page.evaluate(() => {
      document.getElementById("battle-weather").value = "sun";
      document.getElementById("battle-weather").dispatchEvent(new Event("change", { bubbles: true }));
      document.getElementById("battle-reflect").checked = false;
      document.getElementById("battle-reflect").dispatchEvent(new Event("change", { bubbles: true }));
      document.getElementById("attacker-attack-stage").value = "-1";
      document.getElementById("attacker-attack-stage").dispatchEvent(new Event("change", { bubbles: true }));
    });
    await page.selectOption("#saved-party-list", "Smoke Party");
    await page.click("#load-party");
    const loadedParty = await page.evaluate(() => ({
      weather: document.getElementById("battle-weather").value,
      reflect: document.getElementById("battle-reflect").checked,
      attackStage: document.getElementById("attacker-attack-stage").value
    }));
    assert.equal(loadedParty.weather, "rain");
    assert.equal(loadedParty.reflect, true);
    assert.equal(loadedParty.attackStage, "2");

    const abilityChecks = await page.evaluate(() => {
      const attackerAbility = document.getElementById("attacker-ability");
      const defenderAbility = document.getElementById("defender-ability");
      attackerAbility.add(new Option("トレース", "trace"));
      attackerAbility.value = "trace";
      attackerAbility.dispatchEvent(new Event("change", { bubbles: true }));
      document.getElementById("attacker-traced-ability").value = "huge_power";
      defenderAbility.add(new Option("いかく", "intimidate"));
      defenderAbility.value = "intimidate";
      defenderAbility.dispatchEvent(new Event("change", { bubbles: true }));
      document.getElementById("defender-color-change-type").value = "TYPE_FIRE";
      return {
        traced: getEffectiveAbility("attacker"),
        changedType: getBattleTypes(
          { species: { id: "kecleon" }, speciesData: { types: ["TYPE_NORMAL"] } },
          "color_change",
          "defender"
        )
      };
    });
    assert.equal(abilityChecks.traced, "huge_power");
    assert.deepEqual(abilityChecks.changedType, ["TYPE_FIRE"]);

    const traceSlot = await page.evaluate(() => {
      const rental = dataset.find(x => x.species?.id === "porygon2" && (x.levelModes || []).includes("Lv.50"));
      document.getElementById("attacker-species").value = rental.species.ja;
      fillBattleSets("attacker");
      document.getElementById("attacker-set").value = String(rental.sourceIndex);
      showBattleInfo("attacker");
      document.getElementById("attacker-traced-ability").value = "huge_power";
      document.getElementById("attacker-berry-boost-active").checked = true;
      document.getElementById("attacker-focus-energy").checked = true;
      document.getElementById("attacker-flash-fire-boost").checked = true;
      document.getElementById("attacker-happiness").value = "123";
      document.getElementById("attacker-move-chain-count").value = "4";
      document.getElementById("attacker-iv-hp").value = "3";
      selectPartySlot("attacker", 1);
      selectPartySlot("attacker", 0);
      return {
        ability: document.getElementById("attacker-ability").value,
        copied: document.getElementById("attacker-traced-ability").value,
        berryActive: document.getElementById("attacker-berry-boost-active").checked,
        effective: getEffectiveAbility("attacker")
      };
    });
    assert.equal(traceSlot.ability, "trace");
    assert.equal(traceSlot.copied, "huge_power");
    assert.equal(traceSlot.berryActive, true);
    assert.equal(traceSlot.effective, "huge_power");

    const colorChangeSlot = await page.evaluate(() => {
      const rental = dataset.find(x => x.species?.id === "kecleon" && (x.levelModes || []).includes("Lv.50"));
      document.getElementById("defender-species").value = rental.species.ja;
      fillBattleSets("defender");
      document.getElementById("defender-set").value = String(rental.sourceIndex);
      showBattleInfo("defender");
      document.getElementById("defender-color-change-type").value = "TYPE_FIRE";
      selectPartySlot("defender", 1);
      selectPartySlot("defender", 0);
      return {
        ability: document.getElementById("defender-ability").value,
        type: document.getElementById("defender-color-change-type").value
      };
    });
    assert.equal(colorChangeSlot.ability, "color_change");
    assert.equal(colorChangeSlot.type, "TYPE_FIRE");

    const endureSwap = await page.evaluate(() => {
      document.getElementById("attacker-endure").checked = true;
      document.getElementById("attacker-endure").dispatchEvent(new Event("change", { bubbles: true }));
      swapBattleSides();
      const onDefender = document.getElementById("defender-endure").checked;
      const tracedAfterSwap = getEffectiveAbility("defender");
      const changedTypeAfterSwap = getBattleTypes(
        { species: { id: "kecleon" }, speciesData: { types: ["TYPE_NORMAL"] } },
        "color_change",
        "attacker"
      );
      swapBattleSides();
      return {
        onDefender,
        tracedAfterSwap,
        changedTypeAfterSwap,
        restored: document.getElementById("attacker-endure").checked,
        focusEnergy: document.getElementById("attacker-focus-energy").checked,
        flashFireBoost: document.getElementById("attacker-flash-fire-boost").checked,
        happiness: document.getElementById("attacker-happiness").value,
        moveChainCount: document.getElementById("attacker-move-chain-count").value,
        ivHp: document.getElementById("attacker-iv-hp").value,
        berryActive: document.getElementById("attacker-berry-boost-active").checked
      };
    });
    assert.equal(endureSwap.onDefender, true);
    assert.equal(endureSwap.tracedAfterSwap, "huge_power");
    assert.deepEqual(endureSwap.changedTypeAfterSwap, ["TYPE_FIRE"]);
    assert.equal(endureSwap.restored, true);
    assert.equal(endureSwap.focusEnergy, true);
    assert.equal(endureSwap.flashFireBoost, true);
    assert.equal(endureSwap.happiness, "123");
    assert.equal(endureSwap.moveChainCount, "4");
    assert.equal(endureSwap.ivHp, "3");
    assert.equal(endureSwap.berryActive, true);
    assert.deepEqual(pageErrors, []);
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
});
