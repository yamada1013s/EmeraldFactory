
/**
 * ポケットモンスター エメラルド
 * バトルファクトリー用 実数値計算
 */

// 能力値の日本語名
const STAT_NAMES = {
    hp: "HP",
    attack: "こうげき",
    defense: "ぼうぎょ",
    speed: "すばやさ",
    spAttack: "とくこう",
    spDefense: "とくぼう"
};

/**
 * 実数値を計算する
 *
 * baseStats: 種族値
 * ivs: 個体値
 * evs: 努力値
 * level: レベル
 * nature: 性格補正 { up: "attack", down: "speed" }
 */
function calculateStats(baseStats, ivs, evs, level, nature) {

    const stats = {};

    for (const key of Object.keys(STAT_NAMES)) {

        const base = baseStats[key];
        const iv = ivs[key];
        const ev = evs[key];

        if (
            !Number.isFinite(base) ||
            !Number.isFinite(iv) ||
            !Number.isFinite(ev)
        ) {
            throw new Error("能力値の入力データが不正です: " + key);
        }

        // 努力値は4で割った整数部分を使用
        const evValue = Math.floor(ev / 4);

        // 能力値の基本計算
        let value = Math.floor(
            ((2 * base + iv + evValue) * level) / 100
        );

        if (key === "hp") {

            // HPの計算
            value += level + 10;

        } else {

            // HP以外の能力値
            value += 5;

            // 性格補正
            if (nature && nature.up === key) {
                value = Math.floor(value * 1.1);
            } else if (nature && nature.down === key) {
                value = Math.floor(value * 0.9);
            }
        }

        stats[key] = value;
    }

    return stats;
}


// 性格IDと能力値補正の対応表
const NATURE_EFFECTS = {
    hardy: [null, null],
    lonely: ["attack", "defense"],
    brave: ["attack", "speed"],
    adamant: ["attack", "spAttack"],
    naughty: ["attack", "spDefense"],

    bold: ["defense", "attack"],
    docile: [null, null],
    relaxed: ["defense", "speed"],
    impish: ["defense", "spAttack"],
    lax: ["defense", "spDefense"],

    timid: ["speed", "attack"],
    hasty: ["speed", "defense"],
    serious: [null, null],
    jolly: ["speed", "spAttack"],
    naive: ["speed", "spDefense"],

    modest: ["spAttack", "attack"],
    mild: ["spAttack", "defense"],
    quiet: ["spAttack", "speed"],
    bashful: [null, null],
    rash: ["spAttack", "spDefense"],

    calm: ["spDefense", "attack"],
    gentle: ["spDefense", "defense"],
    sassy: ["spDefense", "speed"],
    careful: ["spDefense", "spAttack"],
    quirky: [null, null]
};

// ランク・レベルモードから個体値範囲を取得
function getRentalIvRange(rental, levelMode, rank) {

    const range = (rental.ivRangeByRank || []).find(item =>
        item.levelMode === levelMode &&
        item.rank === rank
    );

    if (!range) {
        throw new Error("指定されたランクの個体値データがありません。");
    }

    return {
        min: range.min,
        max: range.max
    };
}

// レンタルポケモンの実数値を計算
function calculateRentalStats(
    rental,
    levelMode,
    rank,
    ivs = null,
    ivRangeOverride = null
) {

    const level = levelMode === "Lv.50" ? 50 :
        levelMode === "オープンレベル" ? 100 : null;

    if (level === null) {
        throw new Error("レベルモードが不正です。");
    }

    const ivRange = ivRangeOverride || getRentalIvRange(
        rental,
        levelMode,
        rank
    );

    // 個体値の初期値は最大値
    const selectedIvs = {};

    for (const key of Object.keys(STAT_NAMES)) {

        const value = ivs && ivs[key] !== undefined
            ? ivs[key]
            : ivRange.max;

        if (
            !Number.isInteger(value) ||
            value < ivRange.min ||
            value > ivRange.max
        ) {
            throw new Error("個体値が範囲外です: " + key);
        }

        selectedIvs[key] = value;
    }

    // 努力値のキーを計算用に変換
    const sourceEvs = rental.evSpread.evs;

    const evs = {
        hp: sourceEvs.HP,
        attack: sourceEvs.ATTACK,
        defense: sourceEvs.DEFENSE,
        speed: sourceEvs.SPEED,
        spAttack: sourceEvs.SP_ATTACK,
        spDefense: sourceEvs.SP_DEFENSE
    };

    // 性格補正を取得
    const natureEffect = NATURE_EFFECTS[rental.nature.id];

    if (!natureEffect) {
        throw new Error("性格データが見つかりません: " + rental.nature.id);
    }

    const nature = {
        up: natureEffect[0],
        down: natureEffect[1]
    };

    const stats = calculateStats(
        rental.speciesData.baseStats,
        selectedIvs,
        evs,
        level,
        nature
    );

    return {
        level: level,
        levelMode: levelMode,
        rank: rank,
        ivRange: ivRange,
        ivs: selectedIvs,
        stats: stats
    };
}


/**
 * 個体値の最低値・最高値で実数値を比較する
 */
function calculateRentalStatsRange(rental, levelMode, rank, ivRangeOverride = null) {

    const range = ivRangeOverride || getRentalIvRange(
        rental,
        levelMode,
        rank
    );

    const minIvs = {};
    const maxIvs = {};

    for (const key of Object.keys(STAT_NAMES)) {
        minIvs[key] = range.min;
        maxIvs[key] = range.max;
    }

    const minResult = calculateRentalStats(
        rental,
        levelMode,
        rank,
        minIvs,
        range
    );

    const maxResult = calculateRentalStats(
        rental,
        levelMode,
        rank,
        maxIvs,
        range
    );

    const statRanges = {};

    for (const key of Object.keys(STAT_NAMES)) {
        statRanges[key] = {
            min: minResult.stats[key],
            max: maxResult.stats[key]
        };
    }

    return {
        ivRange: range,
        minStats: minResult.stats,
        maxStats: maxResult.stats,
        statRanges: statRanges
    };
}

// ブラウザから利用できるようにする
window.calculateStats = calculateStats;
window.calculateRentalStats = calculateRentalStats;
window.calculateRentalStatsRange = calculateRentalStatsRange;
window.getRentalIvRange = getRentalIvRange;
window.STAT_NAMES = STAT_NAMES;
window.NATURE_EFFECTS = NATURE_EFFECTS;


// 仮計算用：現在のレベル区分に個体値範囲がない場合のみ、反対側の登録範囲を参照する。
function getProvisionalRentalIvRange(rental, levelMode, rank) {
    const fallbackMode = levelMode === "Lv.50" ? "オープンレベル" : "Lv.50";
    const range = (rental.ivRangeByRank || []).find(item =>
        item.levelMode === fallbackMode && item.rank === rank
    );
    if (!range) throw new Error("仮計算に使える個体値範囲も登録されていません。");
    return { min: range.min, max: range.max };
}
window.getProvisionalRentalIvRange = getProvisionalRentalIvRange;
