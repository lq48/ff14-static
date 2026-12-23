// FFLogs 的職業名稱 → 網站的職業代碼（common.js 的 JOB）
export const FFLOGS_JOB = {
  Paladin: "PLD", Warrior: "WAR", DarkKnight: "DRK", Gunbreaker: "GNB", WhiteMage: "WHM", Scholar: "SCH", Astrologian: "AST", Sage: "SGE",
  Monk: "MNK", Dragoon: "DRG", Ninja: "NIN", Samurai: "SAM", Reaper: "RPR", Viper: "VPR", Bard: "BRD", Machinist: "MCH", Dancer: "DNC",
  BlackMage: "BLM", Summoner: "SMN", RedMage: "RDM", Pictomancer: "PCT"
};
export const jobCode = t => FFLOGS_JOB[String(t || "").replace(/\s/g, "")] || "";
