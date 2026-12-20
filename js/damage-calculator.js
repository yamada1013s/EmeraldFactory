
/**
 * ポケットモンスター エメラルド
 * ダメージ計算の基礎処理
 *
 * 第三世代のタイプ相性・物理特殊分類
 */

// 第三世代の物理タイプ
const PHYSICAL_TYPES = [
    "TYPE_NORMAL",
    "TYPE_FIGHTING",
    "TYPE_FLYING",
    "TYPE_POISON",
    "TYPE_GROUND",
    "TYPE_ROCK",
    "TYPE_BUG",
    "TYPE_GHOST",
    "TYPE_STEEL"
];

// 第三世代の特殊タイプ
const SPECIAL_TYPES = [
    "TYPE_FIRE",
    "TYPE_WATER",
    "TYPE_GRASS",
    "TYPE_ELECTRIC",
    "TYPE_PSYCHIC",
    "TYPE_ICE",
    "TYPE_DRAGON",
    "TYPE_DARK"
];

// タイプ相性表
// 2: 効果抜群
// 0.5: いまひとつ
// 0: 効果なし
const TYPE_CHART = {

    TYPE_NORMAL: {
        weak: [],
        resist: ["TYPE_ROCK", "TYPE_STEEL"],
        immune: ["TYPE_GHOST"]
    },

    TYPE_FIGHTING: {
        weak: [
            "TYPE_NORMAL", "TYPE_ROCK",
            "TYPE_STEEL", "TYPE_ICE", "TYPE_DARK"
        ],
        resist: [
            "TYPE_POISON", "TYPE_FLYING",
            "TYPE_PSYCHIC", "TYPE_BUG"
        ],
        immune: ["TYPE_GHOST"]
    },

    TYPE_FLYING: {
        weak: [
            "TYPE_FIGHTING", "TYPE_BUG", "TYPE_GRASS"
        ],
        resist: [
            "TYPE_ROCK", "TYPE_STEEL", "TYPE_ELECTRIC"
        ],
        immune: []
    },

    TYPE_POISON: {
        weak: ["TYPE_GRASS"],
        resist: [
            "TYPE_POISON", "TYPE_GROUND",
            "TYPE_ROCK", "TYPE_GHOST"
        ],
        immune: ["TYPE_STEEL"]
    },

    TYPE_GROUND: {
        weak: [
            "TYPE_FIRE", "TYPE_ELECTRIC",
            "TYPE_POISON", "TYPE_ROCK", "TYPE_STEEL"
        ],
        resist: ["TYPE_GRASS", "TYPE_BUG"],
        immune: ["TYPE_FLYING"]
    },

    TYPE_ROCK: {
        weak: [
            "TYPE_FIRE", "TYPE_ICE",
            "TYPE_FLYING", "TYPE_BUG"
        ],
        resist: [
            "TYPE_FIGHTING", "TYPE_GROUND", "TYPE_STEEL"
        ],
        immune: []
    },

    TYPE_BUG: {
        weak: [
            "TYPE_GRASS", "TYPE_PSYCHIC", "TYPE_DARK"
        ],
        resist: [
            "TYPE_FIRE", "TYPE_FIGHTING",
            "TYPE_POISON", "TYPE_FLYING",
            "TYPE_GHOST", "TYPE_STEEL"
        ],
        immune: []
    },

    TYPE_GHOST: {
        weak: ["TYPE_GHOST", "TYPE_PSYCHIC"],
        resist: ["TYPE_DARK", "TYPE_STEEL"],
        immune: ["TYPE_NORMAL"]
    },

    TYPE_STEEL: {
        weak: ["TYPE_ICE", "TYPE_ROCK"],
        resist: [
            "TYPE_FIRE", "TYPE_WATER",
            "TYPE_ELECTRIC", "TYPE_STEEL"
        ],
        immune: []
    },

    TYPE_FIRE: {
        weak: [
            "TYPE_GRASS", "TYPE_ICE",
            "TYPE_BUG", "TYPE_STEEL"
        ],
        resist: [
            "TYPE_FIRE", "TYPE_WATER",
            "TYPE_ROCK", "TYPE_DRAGON"
        ],
        immune: []
    },

    TYPE_WATER: {
        weak: [
            "TYPE_FIRE", "TYPE_GROUND", "TYPE_ROCK"
        ],
        resist: [
            "TYPE_WATER", "TYPE_GRASS", "TYPE_DRAGON"
        ],
        immune: []
    },

    TYPE_GRASS: {
        weak: [
            "TYPE_WATER", "TYPE_GROUND", "TYPE_ROCK"
        ],
        resist: [
            "TYPE_FIRE", "TYPE_GRASS", "TYPE_POISON",
            "TYPE_FLYING", "TYPE_BUG",
            "TYPE_DRAGON", "TYPE_STEEL"
        ],
        immune: []
    },

    TYPE_ELECTRIC: {
        weak: ["TYPE_WATER", "TYPE_FLYING"],
        resist: [
            "TYPE_ELECTRIC", "TYPE_GRASS", "TYPE_DRAGON"
        ],
        immune: ["TYPE_GROUND"]
    },

    TYPE_PSYCHIC: {
        weak: ["TYPE_FIGHTING", "TYPE_POISON"],
        resist: ["TYPE_PSYCHIC", "TYPE_STEEL"],
        immune: ["TYPE_DARK"]
    },

    TYPE_ICE: {
        weak: [
            "TYPE_GRASS", "TYPE_GROUND",
            "TYPE_FLYING", "TYPE_DRAGON"
        ],
        resist: [
            "TYPE_FIRE", "TYPE_WATER",
            "TYPE_ICE", "TYPE_STEEL"
        ],
        immune: []
    },

    TYPE_DRAGON: {
        weak: ["TYPE_DRAGON"],
        resist: ["TYPE_STEEL"],
        immune: []
    },

    TYPE_DARK: {
        weak: ["TYPE_PSYCHIC", "TYPE_GHOST"],
        resist: [
            "TYPE_FIGHTING", "TYPE_DARK", "TYPE_STEEL"
        ],
        immune: []
    }
};

// Emerald source order: preserve per-type rounding order for dual-type targets.
const TYPE_CHART_ORDER = {"TYPE_NORMAL":[["TYPE_ROCK","resist"],["TYPE_STEEL","resist"],["TYPE_GHOST","immune"]],"TYPE_FIRE":[["TYPE_FIRE","resist"],["TYPE_WATER","resist"],["TYPE_GRASS","super"],["TYPE_ICE","super"],["TYPE_BUG","super"],["TYPE_ROCK","resist"],["TYPE_DRAGON","resist"],["TYPE_STEEL","super"]],"TYPE_WATER":[["TYPE_FIRE","super"],["TYPE_WATER","resist"],["TYPE_GRASS","resist"],["TYPE_GROUND","super"],["TYPE_ROCK","super"],["TYPE_DRAGON","resist"]],"TYPE_ELECTRIC":[["TYPE_WATER","super"],["TYPE_ELECTRIC","resist"],["TYPE_GRASS","resist"],["TYPE_GROUND","immune"],["TYPE_FLYING","super"],["TYPE_DRAGON","resist"]],"TYPE_GRASS":[["TYPE_FIRE","resist"],["TYPE_WATER","super"],["TYPE_GRASS","resist"],["TYPE_POISON","resist"],["TYPE_GROUND","super"],["TYPE_FLYING","resist"],["TYPE_BUG","resist"],["TYPE_ROCK","super"],["TYPE_DRAGON","resist"],["TYPE_STEEL","resist"]],"TYPE_ICE":[["TYPE_WATER","resist"],["TYPE_GRASS","super"],["TYPE_ICE","resist"],["TYPE_GROUND","super"],["TYPE_FLYING","super"],["TYPE_DRAGON","super"],["TYPE_STEEL","resist"],["TYPE_FIRE","resist"]],"TYPE_FIGHTING":[["TYPE_NORMAL","super"],["TYPE_ICE","super"],["TYPE_POISON","resist"],["TYPE_FLYING","resist"],["TYPE_PSYCHIC","resist"],["TYPE_BUG","resist"],["TYPE_ROCK","super"],["TYPE_DARK","super"],["TYPE_STEEL","super"],["TYPE_GHOST","immune"]],"TYPE_POISON":[["TYPE_GRASS","super"],["TYPE_POISON","resist"],["TYPE_GROUND","resist"],["TYPE_ROCK","resist"],["TYPE_GHOST","resist"],["TYPE_STEEL","immune"]],"TYPE_GROUND":[["TYPE_FIRE","super"],["TYPE_ELECTRIC","super"],["TYPE_GRASS","resist"],["TYPE_POISON","super"],["TYPE_FLYING","immune"],["TYPE_BUG","resist"],["TYPE_ROCK","super"],["TYPE_STEEL","super"]],"TYPE_FLYING":[["TYPE_ELECTRIC","resist"],["TYPE_GRASS","super"],["TYPE_FIGHTING","super"],["TYPE_BUG","super"],["TYPE_ROCK","resist"],["TYPE_STEEL","resist"]],"TYPE_PSYCHIC":[["TYPE_FIGHTING","super"],["TYPE_POISON","super"],["TYPE_PSYCHIC","resist"],["TYPE_DARK","immune"],["TYPE_STEEL","resist"]],"TYPE_BUG":[["TYPE_FIRE","resist"],["TYPE_GRASS","super"],["TYPE_FIGHTING","resist"],["TYPE_POISON","resist"],["TYPE_FLYING","resist"],["TYPE_PSYCHIC","super"],["TYPE_GHOST","resist"],["TYPE_DARK","super"],["TYPE_STEEL","resist"]],"TYPE_ROCK":[["TYPE_FIRE","super"],["TYPE_ICE","super"],["TYPE_FIGHTING","resist"],["TYPE_GROUND","resist"],["TYPE_FLYING","super"],["TYPE_BUG","super"],["TYPE_STEEL","resist"]],"TYPE_GHOST":[["TYPE_NORMAL","immune"],["TYPE_PSYCHIC","super"],["TYPE_DARK","resist"],["TYPE_STEEL","resist"],["TYPE_GHOST","super"]],"TYPE_DRAGON":[["TYPE_DRAGON","super"],["TYPE_STEEL","resist"]],"TYPE_DARK":[["TYPE_FIGHTING","resist"],["TYPE_PSYCHIC","super"],["TYPE_GHOST","super"],["TYPE_DARK","resist"],["TYPE_STEEL","resist"]],"TYPE_STEEL":[["TYPE_FIRE","resist"],["TYPE_WATER","resist"],["TYPE_ELECTRIC","resist"],["TYPE_ICE","super"],["TYPE_ROCK","super"],["TYPE_STEEL","resist"]]};

// 第三世代のサイコウェーブは Random() % 16 が 10 以下になるまで再抽選するため、
// 威力倍率は50%, 60%, ... 150%の11段階（1%刻みではない）。
function getPsywaveRollPercents(){
    return Array.from({length:11},(_,i)=>50+i*10);
}
window.getPsywaveRollPercents = getPsywaveRollPercents;

/**
 * 第三世代のめざめるパワーのタイプ・威力を個体値から算出する。
 * IVの順序: HP, Attack, Defense, Speed, Sp. Attack, Sp. Defense
 */
function calculateHiddenPowerFromIVs(ivs) {
    if (!Array.isArray(ivs) || ivs.length !== 6 ||
        ivs.some(value => !Number.isInteger(value) || value < 0 || value > 31)) {
        throw new Error("めざめるパワーには0～31の個体値が6項目必要です。");
    }
    const typeValue = ivs.reduce((sum, value, index) => sum + (value & 1) * (1 << index), 0);
    const powerValue = ivs.reduce((sum, value, index) => sum + ((value >> 1) & 1) * (1 << index), 0);
    const types = [
        "TYPE_FIGHTING", "TYPE_FLYING", "TYPE_POISON", "TYPE_GROUND",
        "TYPE_ROCK", "TYPE_BUG", "TYPE_GHOST", "TYPE_STEEL",
        "TYPE_FIRE", "TYPE_WATER", "TYPE_GRASS", "TYPE_ELECTRIC",
        "TYPE_PSYCHIC", "TYPE_ICE", "TYPE_DRAGON", "TYPE_DARK"
    ];
    return {
        type: types[Math.floor(typeValue * 15 / 63)],
        power: Math.floor(powerValue * 40 / 63) + 30
    };
}
window.calculateHiddenPowerFromIVs = calculateHiddenPowerFromIVs;

/**
 * 技の物理・特殊分類を取得
 */
function getDamageClass(type) {

    if (PHYSICAL_TYPES.includes(type)) {
        return "physical";
    }

    if (SPECIAL_TYPES.includes(type)) {
        return "special";
    }

    throw new Error("未対応のタイプです: " + type);
}


/**
 * タイプ相性を計算
 *
 * attackType: 技のタイプ
 * defenderTypes: 防御側のタイプ配列
 *
 * 例:
 * getTypeEffectiveness(
 *   "TYPE_FIGHTING",
 *   ["TYPE_NORMAL", "TYPE_NORMAL"]
 * )
 * => 2
 */
function getTypeEffectiveness(attackType, defenderTypes) {

    const chart = TYPE_CHART[attackType];

    if (!chart) {
        throw new Error("攻撃側のタイプが不正です: " + attackType);
    }

    if (!Array.isArray(defenderTypes) || defenderTypes.length === 0) {
        throw new Error("防御側のタイプデータが不正です。");
    }

    let multiplier = 1;

// 同じタイプが重複している場合は1回だけ判定する
    for (const defenderType of new Set(defenderTypes)) {

        if (!TYPE_CHART[defenderType]) {
            throw new Error(
                "防御側のタイプが不正です: " + defenderType
            );
        }

        if (chart.immune.includes(defenderType)) {
            return 0;
        }

        if (chart.weak.includes(defenderType)) {
            multiplier *= 2;
        } else if (chart.resist.includes(defenderType)) {
            multiplier *= 0.5;
        }
    }

    return multiplier;
}


// ブラウザから利用できるようにする
window.PHYSICAL_TYPES = PHYSICAL_TYPES;
window.SPECIAL_TYPES = SPECIAL_TYPES;
window.TYPE_CHART = TYPE_CHART;

/**
 * 基本ダメージ計算
 *
 * 第三世代のCalculateBaseDamageを参考にした基本部分。
 * 能力ランク・道具・特性・天候・乱数などは別途適用する。
 */
/**
 * 第3世代の基本ダメージ計算
 */
function calculateBaseDamage({
    level,
    attack,
    defense,
    power,
    damageClass = "physical"
}) {
    const values = { level, attack, defense, power };

    for (const [key, value] of Object.entries(values)) {
        if (!Number.isFinite(value) || value < 0 || !Number.isInteger(value)) {
            throw new Error("不正な計算値です: " + key);
        }
    }

    if (damageClass !== "physical" && damageClass !== "special") {
        throw new Error("攻撃分類が不正です。");
    }

    if (level === 0 || defense === 0) {
        throw new Error("レベルまたは防御側の能力値が0です。");
    }

    if (power === 0) {
        return 0;
    }

    const levelFactor = Math.floor(2 * level / 5) + 2;

    let damage = attack * power * levelFactor;
    damage = Math.floor(damage / defense);
    damage = Math.floor(damage / 50);

    // 第3世代では物理ダメージに最低1の補正がある
    if (damageClass === "physical" && damage < 1) {
        damage = 1;
    }

    return damage + 2;
}

window.calculateBaseDamage = calculateBaseDamage;

/**
 * タイプ一致・タイプ相性によるダメージ補正
 */
function applyTypeModifiers(damage, moveType, attackerTypes, defenderTypes) {
    if (!Number.isFinite(damage) || damage < 0) {
        throw new Error("ダメージが不正です");
    }

    // タイプ一致（STAB）：第3世代は1.5倍
    const hasSTAB = attackerTypes.includes(moveType);
    if (hasSTAB) {
        damage = Math.floor(damage * 1.5);
    }

    // タイプ相性
    const effectiveness = getTypeEffectiveness(moveType, defenderTypes);
    damage = Math.floor(damage * effectiveness);

    return {
        damage,
        effectiveness,
        hasSTAB
    };
}

window.applyTypeModifiers = applyTypeModifiers;
/**
 * 第3世代の能力ランク補正
 * ランク：-6 ～ +6
 */
function applyStatStage(stat, stage) {
    if (!Number.isFinite(stat) || stat <= 0) {
        throw new Error("能力値が不正です");
    }

    if (!Number.isInteger(stage) || stage < -6 || stage > 6) {
        throw new Error("能力ランクは-6～+6で指定してください");
    }

    if (stage >= 0) {
        return Math.floor(stat * (2 + stage) / 2);
    }

    return Math.floor(stat * 2 / (2 - stage));
}

window.applyStatStage = applyStatStage;
/**
 * 攻撃側・防御側の能力ランクを反映した基本ダメージ
 */
function calculateDamageWithStages({
    level,
    attack,
    defense,
    power,
    damageClass = "physical",
    attackStage = 0,
    defenseStage = 0
}) {
    const modifiedAttack = applyStatStage(attack, attackStage);
    const modifiedDefense = applyStatStage(defense, defenseStage);

    return calculateBaseDamage({
        level,
        attack: modifiedAttack,
        defense: modifiedDefense,
        power,
        damageClass
    });
}

window.calculateDamageWithStages = calculateDamageWithStages;
/**
 * 第3世代のやけどによる物理ダメージ補正
 */

function applyBurnModifier(damage, damageClass, isBurned, hasGuts = false) {
    if (!Number.isFinite(damage) || damage < 0) {
        throw new Error("ダメージが不正です");
    }

    if (damageClass !== "physical" && damageClass !== "special") {
        throw new Error("攻撃分類が不正です");
    }

    // やけどは物理技にのみ影響する
    if (isBurned && damageClass === "physical" && !hasGuts) {
        return Math.floor(damage / 2);
    }

    return damage;
}

window.applyBurnModifier = applyBurnModifier;
/**
 * 第3世代の壁によるダメージ補正
 */

/**
 * 特性による攻撃・防御能力値の補正
 *
 * statType:
 * attack     = こうげき
 * defense    = ぼうぎょ
 * spAttack   = とくこう
 */
function applyAbilityStatModifier({
    stat,
    statType,
    ability,
    moveType,
    isStatused = false
}) {
    if (!Number.isFinite(stat) || stat < 0) {
        throw new Error("能力値が不正です。");
    }

    // 英語IDの表記ゆれを吸収
    const abilityId = String(ability || "")
        .toLowerCase()
        .replace(/^ability_/, "")
        .replaceAll("-", "_");

    let multiplier = 1;

    // こんじょう：状態異常時、攻撃1.5倍
    if (
        abilityId === "guts" &&
        statType === "attack" &&
        isStatused
    ) {
        multiplier = 1.5;
    }

    // はりきり：攻撃1.5倍
    else if (
        abilityId === "hustle" &&
        statType === "attack"
    ) {
        multiplier = 1.5;
    }

    // ふしぎなうろこ：状態異常時、防御1.5倍
    else if (
        abilityId === "marvel_scale" &&
        statType === "defense" &&
        isStatused
    ) {
        multiplier = 1.5;
    }

    // あついしぼう：炎・氷技を使うとき、とくこう半減
    else if (
        abilityId === "thick_fat" &&
        statType === "spAttack" &&
        (moveType === "TYPE_FIRE" || moveType === "TYPE_ICE")
    ) {
        multiplier = 0.5;
    }

    return Math.floor(stat * multiplier);
}

window.applyAbilityStatModifier = applyAbilityStatModifier;

function applyScreenModifier(
    damage,
    damageClass,
    hasReflect = false,
    hasLightScreen = false
) {
    if (!Number.isFinite(damage) || damage < 0) {
        throw new Error("ダメージが不正です");
    }

    if (damageClass !== "physical" && damageClass !== "special") {
        throw new Error("攻撃分類が不正です");
    }

    if (damageClass === "physical" && hasReflect) {
        return Math.floor(damage / 2);
    }

    if (damageClass === "special" && hasLightScreen) {
        return Math.floor(damage / 2);
    }

    return damage;
}

window.applyScreenModifier = applyScreenModifier;
/**
 * 第3世代のタイプ強化アイテムによる能力値補正
 *
 * 技のタイプと道具のholdEffectが一致した場合、
 * 攻撃または特攻の実数値を補正する。
 */
const TYPE_BOOST_HOLD_EFFECTS = {
    HOLD_EFFECT_NORMAL_POWER: "TYPE_NORMAL",
    HOLD_EFFECT_FIGHTING_POWER: "TYPE_FIGHTING",
    HOLD_EFFECT_FLYING_POWER: "TYPE_FLYING",
    HOLD_EFFECT_POISON_POWER: "TYPE_POISON",
    HOLD_EFFECT_GROUND_POWER: "TYPE_GROUND",
    HOLD_EFFECT_ROCK_POWER: "TYPE_ROCK",
    HOLD_EFFECT_BUG_POWER: "TYPE_BUG",
    HOLD_EFFECT_GHOST_POWER: "TYPE_GHOST",
    HOLD_EFFECT_STEEL_POWER: "TYPE_STEEL",
    HOLD_EFFECT_FIRE_POWER: "TYPE_FIRE",
    HOLD_EFFECT_WATER_POWER: "TYPE_WATER",
    HOLD_EFFECT_GRASS_POWER: "TYPE_GRASS",
    HOLD_EFFECT_ELECTRIC_POWER: "TYPE_ELECTRIC",
    HOLD_EFFECT_PSYCHIC_POWER: "TYPE_PSYCHIC",
    HOLD_EFFECT_ICE_POWER: "TYPE_ICE",
    HOLD_EFFECT_DRAGON_POWER: "TYPE_DRAGON",
    HOLD_EFFECT_DARK_POWER: "TYPE_DARK"
};

/**
 * タイプ強化アイテムの補正を適用する
 *
 * @param {number} stat 攻撃または特攻の実数値
 * @param {string} moveType 技のタイプ
 * @param {object|null} itemData 道具データ
 * @returns {number} 補正後の能力値
 */
function applyTypeBoostStat(stat, moveType, itemData) {
    if (!Number.isFinite(stat) || stat < 0) {
        throw new Error("能力値が不正です。");
    }

    if (!itemData || !itemData.holdEffect) {
        return stat;
    }

    const boostType = TYPE_BOOST_HOLD_EFFECTS[itemData.holdEffect];

    if (!boostType || boostType !== moveType) {
        return stat;
    }

    const param = Number(itemData.holdEffectParam);

    if (!Number.isFinite(param) || param <= 0) {
        return stat;
    }

    return Math.floor(stat * (100 + param) / 100);
}

window.applyTypeBoostStat = applyTypeBoostStat;