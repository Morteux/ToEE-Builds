/* D&D 3.5 rules helpers used to compute a character at any level. */
(function () {
  "use strict";

  const ABILITIES = ["str", "dex", "con", "int", "wis", "cha"];
  const ABILITY_NAMES = {
    str: "Strength", dex: "Dexterity", con: "Constitution",
    int: "Intelligence", wis: "Wisdom", cha: "Charisma",
  };

  const RACES = {
    human:    { name: "Human",    adj: {}, notes: "Bonus feat at level 1, +1 skill point per level." },
    elf:      { name: "Elf",      adj: { dex: 2, con: -2 }, notes: "Immune to sleep, +2 vs enchantment, low-light vision." },
    halfling: { name: "Halfling", adj: { str: -2, dex: 2 }, notes: "Small size (+1 AC/attack), +1 all saves, +1 thrown/slings." },
    dwarf:    { name: "Dwarf",    adj: { con: 2, cha: -2 }, notes: "Darkvision, stability, +2 vs poison and spells." },
    gnome:    { name: "Gnome",    adj: { con: 2, str: -2 }, notes: "Small size, +2 vs illusions." },
    halfelf:  { name: "Half-Elf", adj: {}, notes: "Immune to sleep, +2 vs enchantment." },
    halforc:  { name: "Half-Orc", adj: { str: 2, int: -2, cha: -2 }, notes: "Darkvision." },
  };

  // bab: "full" | "3/4" | "1/2"; good saves listed.
  const CLASSES = {
    fighter: { name: "Fighter", hd: 10, bab: "full", good: ["fort"], skills: 2 },
    cleric:  { name: "Cleric",  hd: 8,  bab: "3/4",  good: ["fort", "will"], skills: 2 },
    wizard:  { name: "Wizard",  hd: 4,  bab: "1/2",  good: ["will"], skills: 2 },
    rogue:   { name: "Rogue",   hd: 6,  bab: "3/4",  good: ["ref"], skills: 8 },
    druid:   { name: "Druid",   hd: 8,  bab: "3/4",  good: ["fort", "will"], skills: 4 },
    barbarian: { name: "Barbarian", hd: 12, bab: "full", good: ["fort"], skills: 4 },
    bard:    { name: "Bard",    hd: 6,  bab: "3/4",  good: ["ref", "will"], skills: 6 },
    monk:    { name: "Monk",    hd: 8,  bab: "3/4",  good: ["fort", "ref", "will"], skills: 4 },
    paladin: { name: "Paladin", hd: 10, bab: "full", good: ["fort"], skills: 2 },
    ranger:  { name: "Ranger",  hd: 8,  bab: "full", good: ["fort", "ref"], skills: 6 },
    sorcerer:{ name: "Sorcerer",hd: 4,  bab: "1/2",  good: ["will"], skills: 2 },
  };

  const mod = (score) => Math.floor((score - 10) / 2);
  const fmt = (n) => (n >= 0 ? "+" + n : String(n));

  function babFor(type, lvl) {
    if (type === "full") return lvl;
    if (type === "3/4") return Math.floor((lvl * 3) / 4);
    return Math.floor(lvl / 2);
  }
  const saveFor = (good, lvl) => (good ? 2 + Math.floor(lvl / 2) : Math.floor(lvl / 3));

  /**
   * Compute a character snapshot at a given character level.
   * Supports multiclass: each entry in char.levels names its class.
   */
  function snapshot(char, level) {
    const race = RACES[char.race] || RACES.human;
    const scores = {};
    ABILITIES.forEach((a) => {
      scores[a] = char.base[a] + (race.adj[a] || 0);
    });

    const classLevels = {};
    const feats = [];
    const features = [];
    let hp = 0;

    char.levels.slice(0, level).forEach((entry, i) => {
      const cls = entry.class || char.class;
      classLevels[cls] = (classLevels[cls] || 0) + 1;
      if (entry.ability) scores[entry.ability] += 1;
      (entry.feats || []).forEach((f) => feats.push({ name: f, level: i + 1 }));
      (entry.features || []).forEach((f) => features.push({ name: f, level: i + 1 }));
    });

    // HP: max at level 1, average (rounded up) afterwards, plus Con each level.
    const conMod = mod(scores.con);
    let first = true;
    char.levels.slice(0, level).forEach((entry) => {
      const hd = CLASSES[entry.class || char.class].hd;
      hp += (first ? hd : Math.ceil((hd + 1) / 2)) + conMod;
      first = false;
    });
    if (feats.some((f) => f.name === "Toughness")) hp += 3;

    let bab = 0;
    const saves = { fort: 0, ref: 0, will: 0 };
    Object.entries(classLevels).forEach(([cls, lv]) => {
      const c = CLASSES[cls];
      bab += babFor(c.bab, lv);
      ["fort", "ref", "will"].forEach((s) => (saves[s] += saveFor(c.good.includes(s), lv)));
    });
    saves.fort += mod(scores.con);
    saves.ref += mod(scores.dex);
    saves.will += mod(scores.wis);
    if (char.race === "halfling") ["fort", "ref", "will"].forEach((s) => (saves[s] += 1));
    if (feats.some((f) => f.name === "Iron Will")) saves.will += 2;
    if (feats.some((f) => f.name === "Great Fortitude")) saves.fort += 2;
    if (feats.some((f) => f.name === "Lightning Reflexes")) saves.ref += 2;

    const attacks = [];
    for (let b = bab; b > 0 || attacks.length === 0; b -= 5) {
      attacks.push(b);
      if (attacks.length >= 4) break;
    }

    return { scores, classLevels, feats, features, hp, bab, attacks, saves };
  }

  window.Rules = { ABILITIES, ABILITY_NAMES, RACES, CLASSES, mod, fmt, snapshot };
})();
