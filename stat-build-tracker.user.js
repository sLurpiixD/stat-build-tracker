// ==UserScript==
// @name         Torn Battle Stat Builds
// @namespace    http://tampermonkey.net/
// @version      0.0.24
// @description  Plan build-based training, switch visible gyms on request and confirm each batch.
// @author       sLurpiixD
// @license      GPL-3.0-only
// @homepageURL  https://github.com/sLurpiixD/stat-build-tracker
// @supportURL   https://github.com/sLurpiixD/stat-build-tracker/issues
// @match        https://www.torn.com/gym.php*
// @updateURL    https://raw.githubusercontent.com/sLurpiixD/stat-build-tracker/main/stat-build-tracker.user.js
// @downloadURL  https://raw.githubusercontent.com/sLurpiixD/stat-build-tracker/main/stat-build-tracker.user.js
// @icon         https://www.torn.com/favicon.ico
// @grant        GM_addStyle
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @connect      api.torn.com
// ==/UserScript==
//
// Original tracker by kernel_panic [3572165].
// https://github.com/kernel-panic-torn/stat-build-tracker
// Modified and maintained by sLurpiixD, 2026-12-24.
// This fork adds build-based training plans, gym checks and optional Torn API access.
// Distributed under GNU GPL v3, without warranty.
// https://github.com/sLurpiixD/stat-build-tracker/blob/main/LICENSE
 
GM_addStyle(`
  #gymroot button[data-build-training="locked"] { opacity: .45 !important; cursor: not-allowed !important; }
  #gymroot button[data-build-training="next"] { outline: 2px solid #a9dc52; outline-offset: 2px; }

  #statsContainer.torn-stats-container {
    --lime: #b1e264; --muted: #bdc5c9; --line: #40464b; --inset: #191c1f;
    color-scheme: dark;
    container-type: inline-size;
    box-sizing: border-box;
    margin: 12px auto;
    width: 100%;
    max-width: 800px;
    background: #25292d;
    border: 1px solid #111416;
    border-radius: 8px;
    color: #f2f5f6;
    font: 13px/1.45 Arial, sans-serif;
    font-variant-numeric: tabular-nums;
    text-align: left;
    text-shadow: none;
    overflow-wrap: anywhere;
  }
  #statsContainer * { box-sizing: border-box; min-width: 0; }
  #statsContainer [hidden], #statsContainer :is(p,small,span):empty { display: none !important; }
  #statsContainer :is(p,form,table) { margin: 0; }
  #statsContainer .sb-heading, #statsContainer .sb-tools, #statsContainer .sb-actions {
    display: flex; align-items: center; flex-wrap: wrap; gap: 8px;
  }
  #statsContainer .sb-heading {
    padding: 11px 14px; background: #30353a; border-radius: 8px 8px 0 0;
    border-bottom: 1px solid var(--line);
  }
  #statsContainer .sb-heading svg { color: var(--lime); }
  #statsContainer .sb-heading strong { font-size: 15px; }
  #statsContainer #sbTotal { margin-left: auto; font-size: 12px; color: var(--muted); }
  #statsContainer #sbTotal b { color: #fff; font-size: 14px; margin-left: 4px; }
  #statsContainer .sb-body { padding: 12px 14px; }
  #statsContainer :is(button,select,input:not([type=checkbox])) {
    max-width: 100%; min-height: 34px; height: auto; padding: 6px 9px; margin: 0;
    font: inherit; border: 1px solid #545b62; border-radius: 5px; color: #f2f5f6;
    background: var(--inset); box-shadow: none; text-shadow: none;
  }
  #statsContainer select { appearance: auto; text-overflow: ellipsis; cursor: pointer; }
  #statsContainer button { background: #373d43; font-weight: bold; cursor: pointer; }
  #statsContainer button:hover { filter: brightness(1.16); }
  #statsContainer button:disabled { opacity: .6; cursor: wait; }
  #statsContainer :is(button,input,select,summary):focus-visible { outline: 2px solid var(--lime); outline-offset: 2px; }
  #statsContainer #buildSelector { flex: 1 1 190px; }
  #statsContainer #deleteBuild { color: #ffb6ae; }
  #statsContainer #addBuildForm { display: none; }
  #statsContainer #addBuildForm.visible, #statsContainer .sb-options {
    display: grid; gap: 9px; padding: 12px 0 0;
  }
  #statsContainer .sb-inputs { display: grid; grid-template-columns: repeat(4,1fr); gap: 8px; }
  #statsContainer #addBuildForm input { width: 100%; margin-top: 3px; }
  #statsContainer .sb-ledger { display: grid; gap: 4px; margin-top: 10px; font-size: 12px; font-variant-numeric: tabular-nums; }
  #statsContainer .sb-ledger small { color: var(--muted); }
  #statsContainer #sbSplit { color: var(--lime); }
  #statsContainer .sb-plan {
    margin-top: 12px; padding: 11px 12px; display: grid;
    grid-template-columns: 1fr auto; align-items: center; gap: 10px;
    background: #1a2021; border-left: 3px solid var(--lime); border-radius: 5px;
  }
  #statsContainer #buildPlanTraining, #statsContainer #createBuild {
    background: var(--lime); color: #18250b; border-color: transparent;
  }
  #statsContainer #buildPlanTraining { min-width: 148px; min-height: 40px; }
  #statsContainer #buildTrainingStatus { font-weight: bold; }
  #statsContainer #energySource, #statsContainer small { color: var(--muted); font-size: 12px; }
  #statsContainer :is(#buildFillStatus,#happyJumpTip,#resultNotice) { display: block; margin-top: 6px; }
  #statsContainer :is(#buildFillStatus,#happyJumpTip) { color: #f5cc89; }
  #statsContainer table { width: 100%; border-collapse: collapse; font-size: inherit; color: inherit; }
  #statsContainer :is(th,td) { padding: 7px 4px; text-align: right; vertical-align: middle; }
  #statsContainer #statsDisplay { margin-top: 8px; }
  #statsContainer #statsDisplay tr + tr, #statsContainer tbody { border-top: 1px solid var(--line); }
  #statsContainer #statsDisplay th:first-child { text-align: left; }
  #statsContainer thead th { color: var(--muted); text-transform: uppercase; font-size: 10px; letter-spacing: .7px; }
  #statsContainer .sb-value { font-weight: normal; color: var(--muted); display: inline-block; margin-left: 8px; }
  /* Torn themes may set table-cell colors directly, overriding inherited panel text. */
  #statsContainer #statsDisplay td.sb-current,
  #statsContainer #statsDisplay td.sb-target,
  #statsContainer #trackerTerms td {
    color: #fff !important;
    -webkit-text-fill-color: currentColor !important;
    text-shadow: none !important;
  }
  #statsContainer #statsDisplay td.sb-current { font-weight: 700; }
  #statsContainer #statsDisplay td.sb-target { color: #e0ebf6 !important; font-weight: 600; }
  #statsContainer .sb-gap { font-weight: bold; color: var(--lime); }
  #statsContainer .sb-low { color: #ffc27e; }
  #statsContainer .sb-high { color: #91ceff; }
  #statsContainer .sb-chart { width: 28%; padding-inline: 12px; }
  #statsContainer thead .sb-chart { text-align: center; }
  #statsContainer #buildPlanTraining { font-weight: 700; }
  #statsContainer .sb-track { position: relative; height: 6px; background: #101416; border-radius: 4px; }
  #statsContainer .sb-track i { display: block; height: 100%; background: var(--lime); border-radius: 4px; }
  #statsContainer .sb-track b { position: absolute; top: -3px; height: 12px; width: 2px; background: #fff; box-shadow: 0 0 0 1px #15191c; }
  #statsContainer details { border-top: 1px solid var(--line); padding: 0 14px; }
  #statsContainer details[open] { padding-bottom: 14px; }
  #statsContainer summary { cursor: pointer; padding: 10px 0; font-weight: bold; }
  #statsContainer summary::marker { color: var(--lime); }
  #statsContainer summary small { font-weight: normal; margin-left: 7px; }
  #statsContainer #jpPanel label, #statsContainer .sb-options label {
    display: flex; flex-wrap: wrap; align-items: center; gap: 6px;
  }
  #statsContainer #jpPanel label { justify-content: space-between; margin-top: 6px; }
  #statsContainer #jpPanel input { width: 100px; }
  #statsContainer input[type=checkbox] { accent-color: var(--lime); margin: 0; }
  #statsContainer #sbForecast input { width: 116px; max-width: 100%; }
  #statsContainer #simGain, #statsContainer #simResults, #statsContainer #jpReport, #statsContainer #specialistReport { white-space: pre-line; padding: 10px; margin: 10px 0; background: var(--inset); border-radius: 4px; }
  #statsContainer #trackerTerms :is(th,td) { text-align: left; white-space: normal; }
  #statsContainer #trackerTerms th { width: 33%; }
  #statsContainer #trackerTerms caption { color: var(--lime); }
  @container (max-width: 555px) {
    #statsContainer .sb-chart { display: none; }
    #statsContainer .sb-value { display: block; margin: 0; font-size: 11px; }
    #statsContainer .sb-inputs { grid-template-columns: repeat(2,1fr); }
    #statsContainer .sb-body { padding: 10px; }
    #statsContainer .sb-tools #buildSelector { flex-basis: 100%; width: 100%; }
  }
  @container (max-width: 420px) {
    #statsContainer .sb-plan { grid-template-columns: 1fr; }
    #statsContainer #sbTotal { margin-left: 0; }
    #statsContainer :is(th,td) { padding: 6px 2px; font-size: 12px; }
    #statsContainer thead th { letter-spacing: 0; }
    #statsContainer summary small { display: none; }
  }
`);
 
(function () {
  "use strict";
 
  const tolerance = 0.1;
  const localStorageKey = "tornCustomBuilds";
  const selectedBuildKey = "selectedBuild";
 
  const defaultBuilds = {
    "Isoyama + Frontline (30/38/27/5)": { strength: 30, defense: 38, speed: 27, dexterity: 5 },
    "Isoyama + Frontline (29/37/27/7)": { strength: 29, defense: 37, speed: 27, dexterity: 7 },
    Balanced: { strength: 25.0, defense: 25.0, speed: 25.0, dexterity: 25.0 },
    "Hank's Ratio (High Defense/Low Dexterity)": {
      strength: 27.78,
      defense: 34.72,
      speed: 27.78,
      dexterity: 9.72,
    },
    "Hank's Ratio (Low Defense/High Dexterity)": {
      strength: 27.78,
      defense: 9.72,
      speed: 27.78,
      dexterity: 34.72,
    },
    "Baldr's Ratio (Strength/Speed)": {
      strength: 30.86,
      defense: 22.22,
      speed: 24.70,
      dexterity: 22.22,
    },
    "Baldr's Ratio (Speed/Strength)": {
      strength: 24.70,
      defense: 22.22,
      speed: 30.86,
      dexterity: 22.22,
    },
    "Baldr's Ratio (Defense/Dexterity)": {
      strength: 22.22,
      defense: 30.86,
      speed: 22.22,
      dexterity: 24.70,
    },
    "Baldr's Ratio (Dexterity/Defense)": {
      strength: 22.22,
      defense: 24.70,
      speed: 22.22,
      dexterity: 30.86,
    },
  };
 
  const statNames = ["strength", "defense", "speed", "dexterity"];
  let latestStats;
  let observedRoot;

  const lockKey = "tornBuildTrainingLock";
  let lockEnabled = localStorage.getItem(lockKey) !== "off";

  function clearTrainingMarks(root) {
    root?.querySelectorAll("[data-build-training]").forEach(button => {
      button.removeAttribute("data-build-training");
      button.removeAttribute("data-build-batch");
    });
  }

  // Planner: automatic build allocation.
  // Torn Wiki, Gym. Columns: name, energy, STR, DEF, SPD, DEX.
  // Synced from torn-knowledge/data/gyms.json except Jail. Ratio gyms append rule and fee.
  const gymSnapshot = "2026-12-16";
  const gyms = [
    ["Premier Fitness",5,2,2,2,2],
    ["Average Joes",5,2.4,2.8,2.4,2.4],
    ["Woody's Workout",5,2.8,3,3.2,2.8],
    ["Beach Bods",5,3.2,3.2,3.2,0],
    ["Silver Gym",5,3.4,3.4,3.6,3.2],
    ["Pour Femme",5,3.4,3.6,3.6,3.8],
    ["Davies Den",5,3.7,3.7,0,3.7],
    ["Global Gym",5,4,4,4,4],
    ["Knuckle Heads",10,4.8,4,4.4,4.2],
    ["Pioneer Fitness",10,4.4,4.8,4.5,4.4],
    ["Anabolic Anomalies",10,5,5.2,4.5,4.5],
    ["Core",10,5,5,5.2,5],
    ["Racing Fitness",10,5,4.8,5.4,5.2],
    ["Complete Cardio",10,5.5,5.5,5.8,5.2],
    ["Legs, Bums and Tums",10,0,5.6,5.6,5.8],
    ["Deep Burn",10,6,6,6,6],
    ["Apollo Gym",10,6,6.4,6.2,6.2],
    ["Gun Shop",10,6.6,6.2,6.4,6.2],
    ["Force Training",10,6.4,6.4,6.6,6.8],
    ["Cha Cha's",10,6.4,6.8,6.4,7],
    ["Atlas",10,7,6.4,6.4,6.6],
    ["Last Round",10,6.8,7,6.6,6.6],
    ["The Edge",10,6.8,7,7,6.8],
    ["George's",10,7.3,7.3,7.3,7.3],
    ["Balboas Gym",25,0,7.5,0,7.5,"Cha Cha's Unlocked; Defense + Dexterity 25% higher than Strength + Speed.",50000000],
    ["Frontline Fitness",25,7.5,0,7.5,0,"Cha Cha's Unlocked; Strength + Speed 25% higher than Dexterity + Defense",50000000],
    ["Gym 3000",50,8,0,0,0,"George's unlocked; Strength 25% higher than your second highest stat",100000000],
    ["Mr. Isoyamas",50,0,8,0,0,"George's unlocked; Defense 25% higher than your second highest stat",100000000],
    ["Total Rebound",50,0,0,8,0,"George's unlocked; Speed 25% higher than your second highest stat",100000000],
    ["Elites",50,0,0,0,8,"George's unlocked; Dexterity 25% higher than your second highest stat",100000000],
    ["The Sports Science Lab",25,9,9,9,9],
    ["Fight Club",10,10,10,10,10],
    ["Jail Gym (Crims Gym)",5,3.4,4.5,3.4,0],
  ];
  const normalize = s => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  function lookupGym(name) {
    const alias = normalize(name).replace(/^the(?=sportsscience)/, "").replace(/gym$/, "");
    if (!alias) return null;
    return gyms.find(row => normalize(row[0]).replace(/^the(?=sportsscience)/, "").replace(/gym$/, "") === alias)
      || (/^(?:mr)?isoyamas?$/.test(alias) ? gyms.find(row => row[0].includes("Isoyama")) : null)
      || (/^(?:jail|crims)$/.test(alias) ? gyms.find(row => row[0] === "Jail Gym (Crims Gym)") : null);
  }

  function baseGain(value, happy, dots, cost) {
    const h = happy + 250;
    // Continuous fit to the Torn Wiki Gym monthly examples. The post-50M curve is approximate.
    const stat = value <= 5e7 ? value : 5e7 + 0.26 * (value - 5e7) / Math.log(value);
    return Math.max(0.01, dots * cost * ((3.480061091e-7 * Math.log(h) +
      3.091619094e-6) * stat + 6.82775184551527e-5 * h - 0.0301431777));
  }

  // Estimated energy to the next standard gym, in the same order as gyms.
  const nextEnergy = [200,500,1000,2000,2750,3000,3500,4000,6000,7000,8000,11000,
    12420,18000,18100,24140,31260,36610,46640,56520,67775,84535,106305];
  const boosters = [["Goose Juice",5],["Damp Valley",10],["Crocozade",15],
    ["Munster",20],["Santa Shooters",20],["Red Cow",25],["Rockstar Rudolph",25],
    ["Taurine Elite",30],["X-MASS",30],["Feathery Hotel Coupon",150]];
  const enhancers = ["Dumbbells","Boxing Gloves","Skateboard","Parachute"];

  function projectGain(value, happy, dots, cost, multiplier, budget) {
    let stat = value;
    for (let i = 0; i < Math.floor(budget / cost); i++) {
      stat += baseGain(stat, happy, dots, cost) * multiplier;
      happy = Math.max(0, happy - cost / 2);
    }
    return stat - value;
  }

  function compareBoosters(prices, voracity, gainPerE) {
    return boosters.flatMap(([name, base]) => {
      const price = prices[name];
      if (!Number.isSafeInteger(price) || price <= 0) return [];
      const coupon = base === 150;
      const energy = coupon ? base : Math.round(base * (100 + voracity) / 100);
      const count = coupon ? 4 : 12;
      return [{name, energy, unit: price / energy, dailyCost: price * count,
        dailyEnergy: energy * count, gainPerMillion: gainPerE * energy * 1e6 / price}];
    }).sort((a,b) => a.unit - b.unit);
  }

  // Compare a marginal 1% SE to the cost of the same expected gain from energy.
  function seThreshold(price, costPerE, gainPerE) {
    const efficient = stat => stat * 0.01 * costPerE >= price * gainPerE(stat);
    let lo = 0, hi = 1e13;
    if (!efficient(hi)) return null;
    while (hi - lo > 1) {
      const mid = Math.floor((hi + lo) / 2);
      if (efficient(mid)) hi = mid;
      else lo = mid;
    }
    return hi;
  }

  function unlockEstimate(row, progress, daily, xp) {
    const i = gyms.indexOf(row);
    if (!nextEnergy[i]) return null;
    const energy = Math.ceil(nextEnergy[i] * (100 - progress) / (100 + xp));
    return {name: gyms[i+1][0], energy, days: Math.ceil(energy / daily)};
  }

  const iso = v => v.defense >= 1.25 * Math.max(v.strength, v.speed, v.dexterity);
  const frontline = v => v.strength + v.speed >= 1.25 * (v.defense + v.dexterity);

  // Build inputs have two decimal places. Test ratios in integer basis points.
  const basis = value => Math.round(value * 100);
  function validBuild(build) {
    return statNames.every(k => Number.isFinite(build?.[k]) && build[k] >= 0 && build[k] <= 100 &&
      basis(build[k]) / 100 === build[k]) &&
      statNames.reduce((sum,k) => sum + basis(build[k]), 0) === 10000;
  }

  function dualBuild(build) {
    const units = Object.fromEntries(statNames.map(k => [k, basis(build[k])]));
    return iso(units) && frontline(units);
  }

  // A stat ratio alone cannot establish membership or progression.
  function specialistReport(values, build) {
    const target = Object.fromEntries(statNames.map(k => [k, basis(build[k])]));
    const lines = [];
    for (const name of ["Frontline Fitness", "Balboas Gym", "Mr. Isoyamas", "Gym 3000", "Total Rebound", "Elites"]) {
      const row = lookupGym(name);
      const trained = statNames.filter((k, i) => row[i + 2] > 0);
      const other = statNames.filter(k => !trained.includes(k));
      const sum = (v, keys) => keys.reduce((total,k) => total + v[k], 0);
      const gap = v => 1.25 * (trained.length === 2 ? sum(v, other) : Math.max(...other.map(k => v[k]))) - sum(v, trained);
      const missing = Math.ceil(gap(values));
      const label = trained.map(k => k === "speed" ? "SPD" : k.slice(0,3).toUpperCase()).join(" + ");
      const now = !sum(values, statNames) ? "unknown" : missing <= 0 ? "met" :
        "+" + missing.toLocaleString("en-US") + " " + label + (trained.length > 1 ? " combined" : "");
      lines.push(name + " · " + row[1] + "E · $" + row[7].toLocaleString("en-US") + "\nNow: " + now + " · Target ratio: " + (gap(target) <= 0 ? "met" : "short") + "\n" + row[6]);
    }
    return lines.join("\n\n");
  }

  // A single-stat gain can only reduce a ratio margin when its coefficient is negative.
  // An unmet rule may improve or stay level, but must not fall further behind.
  function jobPlan(v, build, stat, protect, points, rate, reserve) {
    const total = statNames.reduce((sum, k) => sum + v[k], 0);
    if (!total || !statNames.includes(stat)) return null;
    const offense = v.strength + v.speed;
    const defense = v.defense + v.dexterity;
    // If Isoyama is already short, a smaller stat can catch up to the leader without widening the gap.
    const ceiling = Math.max(v.defense / 1.25, v.strength, v.speed, v.dexterity);
    const caps = {
      strength: ceiling - v.strength,
      speed: ceiling - v.speed,
      defense: offense / 1.25 - defense,
      dexterity: Math.min(offense / 1.25 - defense, ceiling - v.dexterity)
    };
    const headroom = Math.max(0, caps[stat]);
    const pct = build[stat];
    const target = pct === 100 ? Infinity : Math.max(0, (pct * total - 100 * v[stat]) / (100 - pct));
    const budget = Math.min(target, protect ? headroom : Infinity);
    const result = { headroom, target, budget };
    if (!Number.isSafeInteger(points) || points < 0 || !Number.isFinite(rate) || rate <= 0 ||
        !Number.isFinite(reserve) || reserve < 0 || reserve >= 100 ||
        points * rate + total > Number.MAX_SAFE_INTEGER) return result;
    const project = n => ({ ...v, [stat]: v[stat] + rate * n });
    // Recover an exact whole-point boundary lost to binary division (805 / 8.05).
    function wholePoints(room) {
      if (room === Infinity) return points;
      const n = Math.min(points, Math.floor(room / rate));
      const fits = count => count * rate <= room + Number.EPSILON * room * 4;
      if (n < points && fits(n + 1)) return n + 1;
      return fits(n) ? n : Math.max(0, n - 1);
    }
    const max = wholePoints(headroom);
    const suggested = wholePoints(budget * (1 - reserve / 100));
    return { ...result, max, suggested, after: project(suggested), all: project(points) };
  }

  function manualBonuses(raw) {
    const parts = raw.trim().split(/[\s,/]+/);
    if (parts.length !== 4 || parts.some(x => !/^\d{1,2}$/.test(x) || Number(x) > 20)) return null;
    return Object.fromEntries(statNames.map((k,i) => [k, Number(parts[i])]));
  }

  function factionBonuses(lines) {
    if (!Array.isArray(lines)) return null;
    const out = {};
    for (const line of lines) {
      if (typeof line !== "string") continue;
      const s = line.toLowerCase().replace(/defence/g, "defense");
      if (!/\bgym\b|\bsteadfast\b/.test(s) || !/gain|train|steadfast/.test(s)) continue;
      const match = s.match(/\b(\d{1,2})\s*%/);
      const keys = statNames.filter(k => new RegExp("\\b" + k + "\\b").test(s));
      if (keys.length === 1 && match && +match[1] <= 20) out[keys[0]] = +match[1];
    }
    return Object.keys(out).length ? out : null;
  }

  // Estimate E needed to reach a common total without lowering any positive-target stat.
  // Reconstruct today's full demand by adding verified E back before apportioning.
  function energyShares(values, build, names, gains, slots, cost, spent) {
    const total = statNames.reduce((s,k) => s + values[k], 0);
    const horizon = Math.max(total + slots * Math.min(...names.map(k => gains[k])),
      ...statNames.filter(k => build[k] > 0).map(k => values[k] * 100 / build[k]));
    const demand = {};
    let sum = 0;
    for (const k of names) {
      const gap = Math.max(0, horizon * build[k] / 100 - values[k]);
      demand[k] = gap * cost / gains[k] + (spent[k] || 0);
      sum += demand[k];
    }
    return Object.fromEntries(names.map(k => [k, sum ? demand[k] / sum : 1 / names.length]));
  }

  function planTraining({ values, build, limits, gains, slots, protect, bounds = gains, skipAbove = false, gainAt = null,
    cost = 1, spent = {}, steadfast = {}, normal = gains, happy = 0, preferred = null }) {
    const total = statNames.reduce((sum, k) => sum + values[k], 0);
    const gap = k => build[k] - (total ? values[k] / total * 100 : 0);
    const ranked = statNames.filter(k => build[k] > 0).sort((a,b) => gap(b) - gap(a));
    const names = ranked.filter(k => limits[k] > 0 &&
      (!skipAbove || values[k] * 10000 <= basis(build[k]) * total));
    const hint = ranked.length && !names.includes(ranked[0]) && gap(ranked[0]) > 0
      ? " Switch gyms to train " + ranked[0] + ", the largest shortfall." : "";
    if (!Number.isSafeInteger(slots) || slots < 1) return { message: "No whole train fits the energy remaining." };
    if (!names.length) return { message: "No available Train button for this build." + hint };
    // Near equilibrium a strict zero-crossing causes one-train replans.
    // Allow at most the table's 0.10 percentage-point tolerance within a batch.
    const belowTarget = k => values[k] * 10000 < basis(build[k]) * total;
    const balanced = total > 0 && statNames.every(k =>
      Math.abs(values[k] * 10000 - basis(build[k]) * total) <= 10 * total);
    const qualified = iso(values) || frontline(values);
    if (names.some(k => !Number.isFinite(gains[k]) || gains[k] <= 0))
      return { message: "Could not estimate gym gains. Refresh the gym and try again." };
    const shares = energyShares(values, build, names, gains, slots, cost, spent);
    const previous = names.reduce((sum,k) => sum + (spent[k] || 0), 0);
    // A bounded ordering preference gives high Steadfast stats earlier trains,
    // while actual energy already spent prevents a bonus from taking every batch.
    const priority = k => gap(k) < -0.1 ? 0 : (steadfast[k] || 0) / 20 +
      (happy > 5500 ? 0.5 * Math.max(0, 1 - normal[k] / gains[k]) : 0);
    const due = (k,i) => (previous / cost + i + 1) * shares[k] -
      (spent[k] || 0) / cost - counts[k] + priority(k);
    let stat;
    const counts = Object.fromEntries(names.map(k => [k, 0]));
    const projected = { ...values };
    const additions = Object.fromEntries(names.map(k => [k, 0]));
    const step = (k, upper) => gainAt ?
      gainAt(k, upper ? projected[k] : values[k] + additions[k], upper) :
      (upper ? bounds[k] : gains[k]);
    let limited = false;
    // Never rely on a future batch to offset another batch crossing a cutoff.
    function fits(k) {
      if (counts[k] >= limits[k]) return false;
      // Only this stat will be submitted. Never depend on later batches to dilute its share.
      if (counts[k] && (balanced || skipAbove || belowTarget(k))) {
        const added = additions[k];
        const projectedGain = added + step(k, false);
        if (balanced && (values[k] + projectedGain) * 10000 > (basis(build[k]) + 10) * (total + projectedGain)) return false;
        if (!balanced && (values[k] + added) * 10000 >= basis(build[k]) * (total + added)) return false;
      }
      if (!protect || !qualified) return true;
      const after = { ...projected, [k]: projected[k] + step(k, true) };
      const ok = (!iso(values) || iso({ ...after, defense: values.defense })) &&
        (!frontline(values) || frontline({ ...after, strength: values.strength, speed: values.speed }));
      if (!ok) limited = true;
      return ok;
    }
    for (let i = 0; i < slots; i++) {
      const eligible = names.filter(fits);
      if (!eligible.length) break;
      // Only the first batch is submitted. Favor a safe shortfall during catch-up.
      const deficits = !stat && !balanced ? eligible.filter(belowTarget) : [];
      const choices = deficits.length ? deficits : eligible;
      const pick = !stat && choices.includes(preferred) ? preferred : choices.reduce((a,b) => due(b,i) > due(a,i) ? b : a);
      if (!stat) stat = pick;
      counts[pick]++;
      projected[pick] += step(pick, true);
      additions[pick] += step(pick, false);
    }

    if (!stat) return { message: "No estimated batch preserves the specialist cutoffs." + hint };
    return { stat, shares, batch: counts[stat], gain: additions[stat], counts, hint: (limited ? " Specialist cutoff applied." : "") + hint };
  }
  // End planner.
  const id = name => document.getElementById(name);
  const keyName = "trackerEnergyKey";
  let apiKey = GM_getValue(keyName, "");
  let snapshot = null;
  // Keep read-only forecast context separate from the short-lived training snapshot.
  let forecastReading = null;
  let reading = false;
  let requestId = 0;
  let apiError = "";
  const freshEnergy = () => snapshot && performance.now() - snapshot.at < 15000 ? snapshot.energy : null;

  function invalidateEnergy() {
    snapshot = null;
    reading = false;
    requestId++;
    resetTrainButton();
  }

  function requestEnergy(prepare, swapped = null) {
    if (!apiKey || reading || pending || !focused()) return;
    invalidateEnergy();
    reading = true;
    apiError = "";
    const token = requestId;
    const root = observedRoot;
    const requestedGym = gymContext().identity;
    const started = performance.now();
    refreshStats();
    function finish(response) {
      if (token !== requestId || !reading) return;
      reading = false;
      if (!focused() || root !== observedRoot || !root?.isConnected || pending) return;
      if (gymContext().identity !== requestedGym) {
        apiError = "Gym changed. Press Plan training again.";
        refreshStats();
        return;
      }
      let data;
      try { data = JSON.parse(response?.responseText); } catch { /* timeout or invalid JSON */ }
      const value = data?.bars?.energy?.current;
      if (response?.status !== 200 || !Number.isSafeInteger(value) || value < 0 || performance.now() - started >= 15000) {
        apiError = data?.error ? "Torn rejected the request. Check your key and API limits." :
          "Energy check failed. Retry Plan training or disconnect the key.";
        refreshStats();
        return;
      }
      snapshot = { energy: value, at: started, happy: data?.bars?.happy?.current,
        steadfast: sfEnabled() ? factionBonuses(data?.perks?.faction) : null,
        gym: data?.gym?.name || "", gymId: String(data?.gym?.id ?? ""), requestedGym };
      forecastReading = { at: snapshot.at, steadfast: snapshot.steadfast,
        gym: snapshot.gym, gymId: snapshot.gymId, requestedGym };
      refreshStats();
      if (prepare && latestStats && !pending) {
        lastAction = performance.now();
        prepareBatch(swapped);
      }
      setTimeout(() => {
        if (token === requestId && freshEnergy() == null && focused()) refreshStats();
      }, Math.max(1, 15010 - (performance.now() - started)));
    }
    try {
      GM_xmlhttpRequest({
        method: "GET", anonymous: true, redirect: "error", timeout: 10000,
        url: "https://api.torn.com/v2/user?selections=bars,gym" + (sfEnabled() ? ",perks" : "") + "&comment=StatBuildTracker&timestamp=" + Math.floor(Date.now()/1000),
        headers: { Authorization: "ApiKey " + apiKey },
        onload: finish, onerror: () => finish(), ontimeout: () => finish(), onabort: () => finish()
      });
    } catch { finish(); }
  }

  // A swap only forwards the user's explicit click to one visible Activate control.
  let swapOffer = null, switching = null, swapTimer = null;
  // Never infer ownership from Activate alone. Forget visits on reload or key changes.
  const visitedGyms = new Set();
  function ownedGym(button, card, row) {
    let owned = visitedGyms.has(row);
    for (let node = button; node && node !== observedRoot; node = node.parentElement) {
      const data = node.dataset || {};
      const flags = [data.owned, data.gymOwned, data.member, data.membership, data.purchased];
      if (flags.some(v => /^(false|0|no|none|unowned|expired|inactive|locked)$/i.test(v)) ||
          /^(true|1|yes|locked)$/i.test(data.locked) || /^(false|0|no)$/i.test(data.unlocked) ||
          /(?:^|[\s_-])(?:locked|unowned|not-owned|not-member)(?:$|[\s_-])/i.test(node.className || "")) return false;
      if (node === card || node === button) {
        if (flags.some(v => /^(true|1|yes|owned|purchased|member|active)$/i.test(v))) owned = true;
      }
    }
    const words = card.textContent || "";
    if (/\b(?:buy|purchase|join|unowned|locked|not owned|not a member|membership required)\b|\$\s*\d/i.test(words)) return false;
    return owned || /\b(?:membership (?:active|owned|purchased)|already a member)\b/i.test(words);
  }

  function gymActivations() {
    const found = new Map();
    for (const button of observedRoot.querySelectorAll('button, a, [role="button"], input[type="button"]')) {
      const label = (button.textContent || button.value || "").trim();
      const aria = button.getAttribute("aria-label") || "";
      if (!/^activate(?: gym)?$/i.test(label || aria) ||
          /buy|purchase|join|membership|\$/i.test([aria, button.title, button.value, button.getAttribute("href")].join(" ")) ||
          !button.isConnected || !button.getClientRects().length || button.disabled ||
          button.closest("[hidden], [inert], [aria-disabled=true], [aria-hidden=true], [disabled]") ||
          button.matches(":disabled") || (button.checkVisibility && !button.checkVisibility({visibilityProperty:true,opacityProperty:true}))) continue;
      for (let card = button.parentElement; card && card !== observedRoot; card = card.parentElement) {
        if (/buy membership|purchase membership/i.test(card.textContent)) break;
        const labels = [...card.querySelectorAll('[data-gym-name], h2, h3, h4, h5, strong, b, span, [class*="name" i], [class*="title" i], img[alt], [title]')];
        const rows = new Set([card.dataset?.gymName, ...labels.flatMap(el =>
          [el.dataset?.gymName, el.alt, el.title, el.textContent?.trim()])].map(lookupGym).filter(Boolean));
        if (!rows.size) continue;
        if (rows.size === 1 && [...card.querySelectorAll('button, a, [role="button"], input[type="button"]')]
          .filter(el => /^activate(?: gym)?$/i.test((el.textContent || el.value || el.getAttribute("aria-label") || "").trim())).length === 1) {
          const [row] = rows;
          if (row[0] !== "Jail Gym (Crims Gym)" && ownedGym(button, card, row)) found.set(row, found.has(row) ? null : button);
        }
        break;
      }
    }
    return [...found].filter(([,button]) => button);
  }

  function findSwap(stats, build, ctx, active, energy, plan, limits, protect, skipAbove, happy, steadfast) {
    if (!active || !unit(energy) || !active[1] || active[0] === "Jail Gym (Crims Gym)") return null;
    const total = statNames.reduce((n,k) => n + stats.values[k], 0);
    const gap = k => build[k] * total / 100 - stats.values[k];
    const missing = statNames.filter((k,i) => build[k] > 0 &&
      (!plan.stat || (gap(k) > 0 && (!active[i+2] || energy < active[1]) && gap(k) > gap(plan.stat))))
      .sort((a,b) => gap(b) - gap(a));
    if (!missing.length && !plan.stat) return null;
    const options = gymActivations();
    for (const k of [...missing, ...(plan.stat ? [plan.stat] : [])]) {
      const col = statNames.indexOf(k) + 2;
      const minimum = plan.stat && limits[k] ? active[col] : 0;
      for (const [row,button] of options.slice().sort(([a],[b]) => b[col]-a[col] || a[1]-b[1])) {
        if (row === active || row[col] <= minimum || row[1] > energy) continue;
        if (row[6]) {
          const trained = statNames.filter((stat,i) => row[i+2] > 0);
          const others = statNames.filter(stat => !trained.includes(stat)).map(stat => stats.values[stat]);
          const required = 1.25 * (trained.length === 1 ? Math.max(...others) : others.reduce((a,b) => a+b,0));
          if (trained.reduce((n,stat) => n + stats.values[stat],0) < required) continue;
        }
        // Apply the existing specialist guard to a single prospective train.
        const learned = modifiers.get([row[0], row[1], k, steadfast[k] || 0].join("/"));
        const bound = baseGain(stats.values[k], happy ?? 99999, row[col], row[1]) *
          (learned ? Math.max(1.25, learned * 1.15) : 2);
        const test = planTraining({values:stats.values, build, limits:{[k]:1}, slots:1,
          gains:{[k]:bound}, protect, skipAbove, steadfast});
        if (test.stat !== k) continue;
        const signature = JSON.stringify([ctx.identity, active[0], energy, stats.values, build, skipAbove, k, row[0]]);
        return {row,button,stat:k,signature,from:ctx.identity,build:id("buildSelector").value};
      }
    }
    return null;
  }

  function stopSwitch(message) {
    switching = null;
    clearTimeout(swapTimer);
    swapTimer = null;
    resetTrainButton();
    if (id("buildPlanTraining")) {
      id("buildPlanTraining").disabled = !!pending || reading;
      id("buildFillStatus").textContent = message;
    }
  }

  function activateGym(offer) {
    invalidateEnergy();
    switching = offer;
    const control = id("buildPlanTraining");
    control.disabled = true;
    control.textContent = "Switching…";
    id("buildFillStatus").textContent = "Waiting for " + offer.row[0] + ".";
    swapTimer = setTimeout(() => {
      if (switching === offer) stopSwitch("Gym switch unconfirmed. Check Torn and plan again.");
    }, 12000);
    try { offer.button.click(); }
    catch { stopSwitch("Could not activate this gym. Check Torn and plan again."); }
    // Same-cost swaps may produce no identifiable DOM change. Verify once, never retry the click.
    if (apiKey && switching === offer) setTimeout(() => {
      if (switching === offer && focused() && observedRoot?.isConnected &&
          observedRoot === id("gymroot") && !reading && !pending) checkSwitch(true);
    }, 1500);
  }

  function checkSwitch(verifyUnknown = false) {
    const offer = switching;
    if (!offer || !focused() || !latestStats || !observedRoot) return;
    const ctx = gymContext();
    if (offer.build !== id("buildSelector").value) return stopSwitch("Build changed. Plan again.");
    const page = lookupGym(ctx.gym);
    const apiOnly = verifyUnknown && apiKey && !page && !ctx.gymId;
    if (ctx.ambiguous || (!apiOnly && ctx.identity === offer.from) ||
        (ctx.cost && ctx.cost !== offer.row[1]) || (!apiKey && !unit(ctx.energy))) return;
    if (page !== offer.row && !(apiKey && !page && (ctx.gymId || apiOnly))) return;
    if (![...observedRoot.querySelectorAll("button")].some(b => trainButtonStat(b) === offer.stat &&
        b.getClientRects().length && !b.matches(":disabled, [aria-disabled='true']") && quantityField(b))) return;
    stopSwitch("");
    if (apiKey) requestEnergy(true, offer);
    else prepareBatch(offer);
  }

  function prepareBatch(swapped = null) {
    const build = loadBuilds()[id("buildSelector").value];
    resetTrainButton();
    updateTrainingGuide(latestStats, build, true, swapped);
    if (swapped && (recommendation?.stat !== swapped.stat || swapped.build !== id("buildSelector").value ||
        (apiKey && lookupGym(snapshot?.gym) !== swapped.row) ||
        (!apiKey && lookupGym(gymContext().gym) !== swapped.row))) {
      resetTrainButton();
      id("buildFillStatus").textContent = "Gym or recommendation changed. Verify the active gym and plan again.";
      return;
    }
    if (!swapOffer && reviewedPlan) setTrainAmount(swapped);
  }
  let pending = null;
  let guided = false;
  let forwarding = null;
  let nativeSubmit = null;
  let lastAction = -Infinity;
  const focused = () => !document.hidden && document.hasFocus();
  const unit = n => Number.isSafeInteger(n) && n > 0;
  function currentEnergy() {
    const nodes = document.querySelectorAll('[data-energy-current], #barEnergy, [class*="bar___"][class*="energy"], [class*="energy" i] [class*="bar-value"], [class*="energy" i] [class*="barValue"], [class*="energy" i] [class*="bar-value"] [class*="value"], [id="energy"] [class*="value"], [aria-label^="Energy:" i]');
    for (const el of nodes) {
      if (!el.getClientRects().length) continue;
      const raw = el.getAttribute("data-energy-current") ||
        ((el.getAttribute("aria-label") || "") + " " + el.textContent).match(/(?:energy\s*:?\s*|^)\s*([\d,]+)\s*\//i)?.[1] ||
        (el.getAttribute("aria-valuemax") && el.getAttribute("aria-valuenow"));
      if (raw && /^[\d,]+$/.test(raw)) return Number(raw.replace(/,/g, ""));
    }
    return null;
  }

  function gymContext() {
    // A gym list can contain many inactive .gymName labels. Only inspect active markers.
    const markers = [...observedRoot.querySelectorAll('[data-active-gym], [class*="currentGym"] h4, [aria-selected="true"], [aria-current="true"]')];
    const codes = new Set(), rows = new Set();
    function identify(value) {
      const v = String(value || "").trim();
      if (/^\d+$/.test(v)) codes.add(v);
      const row = lookupGym(v);
      if (row) rows.add(row);
    }
    identify(observedRoot.dataset.gymId);
    identify(observedRoot.dataset.activeGym);
    for (const el of markers) {
      if (el.closest?.("[hidden], [inert], [aria-hidden=true]") || !el.getClientRects().length) continue;
      const data = el.dataset || {};
      if (/^(false|no)$/i.test(data.activeGym)) continue;
      if (data.activeGym == null && !data.gymId && !lookupGym(data.gymName) && !lookupGym(el.textContent?.trim()) &&
          !el.matches?.('[class*="currentGym"] h4')) continue;
      identify(data.activeGym);
      identify(data.gymId);
      identify(data.gymName);
      if (lookupGym(el.textContent?.trim())) identify(el.textContent);
    }
    const ambiguous = rows.size > 1 || codes.size > 1;
    const code = [...codes][0] || "";
    const name = [...rows][0]?.[0] || "";
    const gym = ambiguous ? "" : name || code || String(observedRoot.dataset.gymId || "");
    const cost = Number(observedRoot.querySelector("[data-energy-per-train]")?.dataset.energyPerTrain ||
      observedRoot.dataset.energyPerTrain ||
      observedRoot.textContent.match(/(\d+)\s*(?:energy|E)\s*(?:per|\/)\s*train\b/i)?.[1]);
    return { gym, gymId: code, ambiguous, identity: JSON.stringify([code, name, cost, ambiguous, observedRoot.dataset.gymId || ""]),
      cost: unit(cost) ? cost : null, energy: currentEnergy() };
  }

  const dayKey = "statBuildVerifiedEnergy";
  function verifiedToday() {
    const day = new Date().toISOString().slice(0,10);
    let record;
    try { record = JSON.parse(localStorage.getItem(dayKey)); } catch { /* ignore damaged data */ }
    const spent = Object.fromEntries(statNames.map(k => {
      const amount = record?.day === day ? record.spent?.[k] : 0;
      return [k, Number.isSafeInteger(amount) && amount > 0 ? amount : 0];
    }));
    return { day, spent };
  }

  function creditBatch(p) {
    const record = verifiedToday();
    if (record.day !== p.day) return;
    record.spent[p.stat] += p.cost * p.batch;
    localStorage.setItem(dayKey, JSON.stringify(record));
  }

  const sfEnabled = () => localStorage.getItem("sbReadSteadfast") === "1";
  const statLine = (obj, suffix) => statNames.map(k => (obj[k] || 0) + suffix).join(" / ");

  const modifiers = new Map();
  let waitTimer;

  function finishAttempt(stats, ctx) {
    const p = pending;
    if (!p) return;
    const changed = statNames.filter(k => stats.values[k] !== p.before[k]);
    const delta = stats.values[p.stat] - p.before[p.stat];
    const sameGym = ctx.identity === p.pageGym && observedRoot === p.root;
    const verifiedSpend = p.live != null && unit(p.cost) && ctx.energy === p.live - p.batch * p.cost;
    const confirmed = performance.now() - p.started <= 15000 && sameGym && changed.length === 1 && delta > 0 &&
      (p.live == null || !p.cost || verifiedSpend);
    if (!confirmed && sameGym && performance.now() - p.started < 15000) return;
    clearTimeout(waitTimer);
    pending = null;
    if (p.fromTracker && confirmed && verifiedSpend) creditBatch(p);
    if (confirmed && verifiedSpend && p.canLearn) {
      const multiplier = delta / (p.batch * p.base);
      if (multiplier >= 0.5 && multiplier <= 3) modifiers.set(p.key, multiplier);
    }
    id("resultNotice").textContent = confirmed ?
      "Last batch · +" + formatNumber(delta) + " " + p.stat + (verifiedSpend ? "" : " · energy unverified") :
      "Result uncertain. Check your stats before planning again.";
  }

  function beginAttempt(plan, fromTracker = false) {
    invalidateEnergy();
    pending = { ...plan, fromTracker, root: observedRoot, before: { ...latestStats.values }, started: performance.now() };
    id("resultNotice").textContent = "";
    waitTimer = setTimeout(() => {
      if (pending && focused()) refreshStats();
    }, 15100);
  }

  function estimateTraining(stats, ctx, forecast = false) {
    const api = apiKey && freshEnergy() != null ? snapshot : null;
    const last = forecast && apiKey ? forecastReading : null;
    const sameGym = last && ctx.gym && last.requestedGym === ctx.identity &&
      (!ctx.gymId || !last.gymId || ctx.gymId === last.gymId);
    const row = lookupGym(api?.gym) || lookupGym(ctx.gym) || (sameGym ? lookupGym(last.gym) : null);
    const cost = ctx.cost || row?.[1] || null;
    const happy = Number.isFinite(api?.happy) && api.happy >= 0 ? api.happy : null;
    const manual = manualBonuses(id("sbManualSF").value);
    const cached = last && sfEnabled() ? last.steadfast : null;
    const steadfast = api?.steadfast || cached || manual || {};
    const source = api?.steadfast ? "API" : cached ? "last API read" : manual ? "manual" : "";
    const base = {}, gains = {}, keys = {}, normal = {};
    function gainAt(k, value, upper) {
      const dots = row?.[statNames.indexOf(k)+2] || 10;
      const model = baseGain(value, happy ?? (upper ? 99999 : 5000), dots, cost || 50);
      const learned = modifiers.get(keys[k]);
      if (!upper) return model * (learned ?? (1 + (steadfast[k] || 0) / 100));
      return model * (learned ? Math.max(1.25, learned * 1.15) : 2);
    }
    for (const [i,k] of statNames.entries()) {
      keys[k] = [row?.[0] || ctx.gym, cost, k, steadfast[k] || 0].join("/");
      base[k] = baseGain(stats.values[k], happy ?? 5000, row?.[i+2] || 10, cost || 50);
      gains[k] = gainAt(k, stats.values[k], false);
      normal[k] = baseGain(stats.values[k], 5025, row?.[i+2] || 10, cost || 50) * gains[k] / base[k];
    }
    return { row, cost, happy, base, gains, gainAt, keys, normal, steadfast, source };
  }

  function happyJumpTip(stat, values, mode) {
    const cutoff = mode === "dvd" ? 800000 : 400000;
    if (mode === "off" || !stat || !(values[stat] >= cutoff)) return "";
    const name = stat[0].toUpperCase() + stat.slice(1);
    return name + " reached " + cutoff / 1000 + "k. Consider regular training instead of a happy jump.";
  }

  let reviewedPlan = null;
  let preparedTrain = null;

  function resetTrainButton() {
    swapOffer = null;
    preparedTrain = null;
    const control = id("buildPlanTraining");
    if (control) {
      control.textContent = "Plan training";
      id("buildFillStatus").textContent = "";
    }
  }


  function trainButtonStat(button) {
    const label = (button.getAttribute("aria-label") || "").trim();
    const named = label.match(/^train\s+(strength|defen[cs]e|speed|dexterity)$/i);
    if (named) return named[1].toLowerCase().replace("defence", "defense");
    if (!/^train$/i.test(button.textContent.trim()) && !/^train$/i.test(label)) return null;
    for (let card = button.parentElement; card && card !== observedRoot; card = card.parentElement) {
      const words = [card.className, card.getAttribute("data-stat"), card.textContent].join(" ")
        .toLowerCase().replace(/defence/g, "defense");
      const found = statNames.filter(stat => new RegExp("(^|[^a-z])" + stat + "(?![a-z])").test(words));
      if (found.length) return found.length === 1 ? found[0] : null;
    }
    return null;
  }

  let recommendation = null;

  function updateTrainingGuide(stats, build, review = false, swapped = null) {
    if (!validBuild(build)) return;
    const ctx = gymContext();
    if (review) guided = true;
    finishAttempt(stats, ctx);
    renderForecast();
    id("deleteBuild").disabled = !!pending;
    id("buildSelector").disabled = !!pending;
    id("createBuild").disabled = !!pending;
    const buttons = new Map();
    const groups = {};
    for (const button of observedRoot.querySelectorAll("button")) {
      const k = trainButtonStat(button);
      if (!k) continue;
      buttons.set(button, k);
      if (button.getClientRects().length && !button.matches(":disabled, [aria-disabled='true']") &&
          !button.closest("[hidden], [inert]")) (groups[k] ||= []).push(button);
    }
    const {row, cost, happy, base, gains, gainAt, keys, normal, steadfast, source} = estimateTraining(stats, ctx);
    const {day, spent} = verifiedToday();
    id("sbSF").disabled = id("sbManualSF").disabled = !!pending || reading;
    id("sbEnergyDay").textContent = "Today (TCT) · verified E · " + statLine(spent, "");
    id("sbBonus").textContent = source ? "Steadfast (" + source + ") · " + statLine(steadfast, "%") :
      apiKey && sfEnabled() ? (apiKey && freshEnergy() != null ? "Steadfast unavailable · using gym estimates" : "Steadfast · checked when planning") :
      "Steadfast · set in Settings";
    const energy = apiKey ? freshEnergy() : ctx.energy;
    const waiting = apiKey && energy == null;
    const energyLabel = apiKey ? (reading ? "Checking Torn API…" : apiError ||
      (waiting ? "Torn API connected" : energy + " E · Torn API"))
      : energy == null ? "Gym quantity limit" : energy + " E · gym page";
    id("energySource").textContent = [energyLabel, row?.[0], cost && cost + " E/train"].filter(Boolean).join(" · ");
    id("energyConnect").textContent = apiKey ? "Change API key" : "Connect Torn API";
    id("energyDisconnect").hidden = !apiKey;
    id("energyConnect").disabled = !!pending || reading;
    id("energyDisconnect").disabled = !!pending;
    const priced = unit(cost) && energy != null;
    const slots = priced ? Math.min(1000, Math.floor(energy / cost)) :
      energy == null ? 10 : Math.min(10, Math.floor(energy / 50));
    const limits = {}, fields = {};
    for (const [k, list] of Object.entries(groups)) {
      if (list.length !== 1 || row?.[statNames.indexOf(k) + 2] === 0) continue;
      const field = fields[k] = quantityField(list[0]);
      if (!field) continue;
      const max = field.max?.trim() ? Number(field.max) : null;
      if (max !== null && !(unit(max) || max === 0)) continue;
      if (energy == null && max == null) continue;
      limits[k] = max == null ? slots : Math.min(slots, max);
    }
    const skipAbove = id("skipOverTarget").checked;
    const protect = dualBuild(build);
    const staleGym = apiKey && snapshot && (snapshot.requestedGym !== ctx.identity ||
      (ctx.gymId && snapshot.gymId && snapshot.gymId !== ctx.gymId));
    const mismatch = apiKey && !waiting && ctx.energy != null && energy !== ctx.energy;
    const conflict = ctx.ambiguous || staleGym || row && ((ctx.cost && ctx.cost !== row[1]) ||
      (lookupGym(ctx.gym) && lookupGym(ctx.gym)[0] !== row[0]));
    if (!conflict && row && !switching && (lookupGym(ctx.gym) === row || (!waiting && lookupGym(snapshot?.gym) === row)))
      visitedGyms.add(row);
    const plan = waiting ? { message: "" } :
      conflict ? { message: "Gym changed. Press Plan training again when the gym finishes loading." } :
      mismatch ? { message: "Energy differs · gym " + ctx.energy + " E, API " + energy + " E. Wait for them to agree and plan again." } :
      energy === 0 ? { message: "No energy available." } :
      energy == null && !Object.keys(limits).length ? { message: "Connect Torn API to read your energy." } :
      !cost && !slots ? { message: "Could not verify this gym's cost. Refresh the gym." } :
      planTraining({ values: stats.values, build, limits, gains, gainAt, slots, protect, skipAbove,
        cost: cost || 1, spent, steadfast, normal, happy, preferred: swapped?.stat || preparedTrain?.swapped?.stat });
    id("sbSplit").textContent = plan.counts && cost ?
      "Current plan · " + statLine(Object.fromEntries(statNames.map(k => [k, (plan.counts[k] || 0) * cost])), "E") : "";
    const next = plan.stat, batch = plan.batch;
    const field = fields[next], button = groups[next]?.[0];
    const signature = JSON.stringify([id("buildSelector").value, build, skipAbove, day, spent, steadfast, ctx, row?.[0], happy, energy, limits,
      stats.values, next, batch, field?.max, field?.min, field?.step]);
    recommendation = next && !pending ? { stat: next, batch, signature, button, field,
      cost, day, live: ctx.energy, pageGym: ctx.identity, key: keys[next],
      base: base[next], canLearn: !!row && happy != null && !!cost } : null;
    if (preparedTrain && (!recommendation || preparedTrain.signature !== signature ||
        preparedTrain.button !== button || preparedTrain.field !== field || field.value !== String(batch) ||
        field.validity?.valid === false)) resetTrainButton();
    reviewedPlan = recommendation?.signature || null;
    clearTrainingMarks(observedRoot);
    for (const [node] of buttons) {
      if (pending || switching || (guided && lockEnabled && (reading || (button && node !== button)))) node.dataset.buildTraining = "locked";
      else if (guided && node === button) {
        node.dataset.buildTraining = "next";
        node.dataset.buildBatch = batch;
      }
    }
    const tip = id("happyJumpTip");
    tip.textContent = happyJumpTip(next, stats.values, id("jumpGuideline").value);
    tip.hidden = !tip.textContent;
    id("buildPlanTraining").disabled = !!pending || reading;
    if (!preparedTrain) id("buildPlanTraining").textContent = pending ? "Training…" : reading ? "Checking…" : "Plan training";
    const status = id("buildTrainingStatus");
    if (switching) {
      id("buildPlanTraining").disabled = true;
      id("buildPlanTraining").textContent = "Switching…";
      return;
    }
    if ((review || swapOffer) && !swapped && !pending && !waiting && !reading && !conflict && !mismatch) {
      const offer = findSwap(stats, build, ctx, row, energy, plan, limits, protect, skipAbove, happy, steadfast);
      if (offer && (review || (offer.signature === swapOffer.signature && offer.button === swapOffer.button))) {
        swapOffer = offer;
        id("buildPlanTraining").textContent = "Swap to " + offer.row[0];
        const col = statNames.indexOf(offer.stat)+2;
        status.textContent = offer.stat + " · " + row[col] + " → " + offer.row[col] + " dots · " + offer.row[1] + " E/train";
        id("sbSplit").textContent = "";
        id("buildFillStatus").textContent = "Swap only. Review the new quantity before training.";
        clearTrainingMarks(observedRoot);
        return;
      }
    }
    if (swapOffer) resetTrainButton();
    if (pending) {
      status.textContent = "Waiting for " + pending.stat + " ×" + pending.batch + ".";
    } else if (!next) {
      status.textContent = plan.message;
    } else {
      status.textContent = "Train " + next + " ×" + batch + (cost ? " (" + batch * cost + " E)" : "") +
        (row && happy != null ? " · estimated +" + formatNumber(plan.gain) + (stats.values[next] > 5e7 ? " (50M+ model)" : "") : " · approximate") +
        " · " + stats[next + "Percentage"] + "% now / " + build[next] + "% target" + plan.hint;
    }
  }
  function quantityField(button) {
    for (let group = button.parentElement; group && group !== observedRoot; group = group.parentElement) {
      const trainButtons = [...group.querySelectorAll("button")].filter(item =>
        item.getClientRects().length && trainButtonStat(item));
      if (trainButtons.length !== 1 || trainButtons[0] !== button) return null;
      const fields = [...group.querySelectorAll('input[type="number"], input[type="text"], input[type="tel"], input:not([type])')]
        .filter(field => !field.readOnly && !field.matches(":disabled") && field.getClientRects().length);
      if (fields.length === 1) return fields[0];
      if (fields.length > 1) {
        const numeric = fields.filter(input => input.type === "number" || input.type === "tel" ||
          input.inputMode === "numeric" || /amount|quantity|reps|times|trains/i.test([input.name, input.getAttribute("aria-label")].join(" ")));
        return numeric.length === 1 ? numeric[0] : null;
      }
    }
    return null;
  }

  function setTrainAmount(swapped = null) {
    const buttons = [...observedRoot.querySelectorAll('button[data-build-training="next"][data-build-batch]')]
      .filter(button => button.getClientRects().length && !button.matches(":disabled, [aria-disabled='true']"));
    const button = buttons.length === 1 ? buttons[0] : null;
    const field = button && quantityField(button);
    const status = id("buildFillStatus");
    const quantity = Number(button?.dataset.buildBatch);
    if (!field || !Number.isSafeInteger(quantity) || quantity < 1) {
      status.textContent = "Could not identify one active gym quantity field. Enter the suggested amount manually.";
      return;
    }
    if ((field.max && quantity > Number(field.max)) || (field.min && quantity < Number(field.min))) {
      status.textContent = "The suggested amount is outside the gym field’s current limits.";
      return;
    }
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    if (field.value !== String(quantity)) {
      setter.call(field, String(quantity));
      field.dispatchEvent(new Event("input", { bubbles: true }));
      field.dispatchEvent(new Event("change", { bubbles: true }));
    }
    const stat = trainButtonStat(button);
    const label = "Train " + stat[0].toUpperCase() + stat.slice(1) + " ×" + quantity;
    if (field.value === String(quantity) && field.isConnected && button.isConnected && field.validity?.valid !== false) {
      preparedTrain = { button, field, signature: reviewedPlan, swapped };
      id("buildPlanTraining").textContent = label;
      status.textContent = "";
    } else {
      status.textContent = "Check the quantity in Torn before training.";
    }
  }

  function guardTraining(event) {
    const button = event.type === "submit" ? event.submitter : event.target.closest?.("button");
    if (!button || !observedRoot?.contains(button) || !trainButtonStat(button)) return;
    if (button === forwarding) return;
    if (event.type === "submit" && button === nativeSubmit) {
      nativeSubmit = null;
      return;
    }
    if (focused() && !pending) refreshStats();
    const plan = recommendation;
    const matches = plan && button === plan.button && plan.field.value === String(plan.batch) &&
      plan.field.validity?.valid !== false;
    if (pending || switching || (guided && lockEnabled && (reading || swapOffer || (plan && (!matches || !focused()))))) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!pending) id("buildFillStatus").textContent = "Press Plan training to refresh the quantity or turn off the lock.";
      return;
    }
    if (guided && matches && focused() && event.isTrusted) {
      beginAttempt(plan);
      // Allow the form submission belonging to this exact click.
      if (event.type === "click") nativeSubmit = button;
      setTimeout(() => {
        nativeSubmit = null;
        if (focused()) refreshStats();
      }, 0);
    }
  }
  document.addEventListener("click", guardTraining, true);
  document.addEventListener("submit", guardTraining, true);
  function readGymStats(root) {
    const values = {};
    for (const item of root.querySelectorAll("li")) {
      const label = item.textContent.trim().match(/^(strength|defen[cs]e|speed|dexterity)(?![a-z])/i);
      const name = statNames.find(stat => item.className.toString().toLowerCase().includes(stat))
        || label?.[1].toLowerCase().replace("defence", "defense");
      if (!name) continue;

      const field = item.querySelector('[class*="propertyValue"], .stat-value');
      const text = field ? field.textContent.trim() : item.textContent.trim().slice(label?.[0].length || 0);
      const number = text.match(/^\s*:?\s*(\d[\d,]*(?:\.\d+)?)(?![\d.,a-z%])/i);
      if (number) values[name] = Number(number[1].replace(/,/g, ""));
    }
    if (!statNames.every(name => Number.isFinite(values[name]))) return null;

    const total = statNames.reduce((sum, name) => sum + values[name], 0);
    const stats = { values, total: formatNumber(total), shares: {} };
    for (const name of statNames) {
      stats[name] = formatNumber(values[name]);
      stats.shares[name] = total ? values[name] / total * 100 : 0;
      stats[name + "Percentage"] = stats.shares[name].toFixed(2);
    }
    return stats;
  }

  function refreshStats() {
    if (!focused()) return;
    const stats = observedRoot && readGymStats(observedRoot);
    if (!stats) {
      recommendation = null;
      reviewedPlan = null;
      resetTrainButton();
      clearTrainingMarks(observedRoot);
      latestStats = null;
      const panel = document.getElementById("statsContainer");
      if (panel) panel.hidden = true;
      return;
    }
    latestStats = stats;
    displayStats(stats, observedRoot);
    if (switching) checkSwitch();
  }

  const gymObserver = new MutationObserver(refreshStats);

  function bindGym() {
    const root = document.getElementById("gymroot");
    if (root === observedRoot) return;
    gymObserver.disconnect();
    clearTrainingMarks(observedRoot);
    reviewedPlan = null;
    invalidateEnergy();
    observedRoot = root;
    if (root) gymObserver.observe(root, {
      childList: true, subtree: true, characterData: true,
      attributeFilter: ["disabled", "aria-disabled", "aria-label", "hidden", "inert", "max", "min", "step", "aria-selected", "aria-current", "data-active-gym", "data-gym-name", "data-owned", "data-gym-owned", "data-membership", "data-locked", "data-gym-id", "data-energy-per-train"],
    });
    refreshStats();
  }

  function formatNumber(value) {
    return parseFloat(value).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
 
  function loadBuilds() {
    const storedBuilds =
      JSON.parse(localStorage.getItem(localStorageKey)) || {};
    return { ...defaultBuilds, ...Object.fromEntries(Object.entries(storedBuilds)
      .filter(([name]) => !Object.hasOwn(defaultBuilds, name))) };
  }
 
  function saveBuilds(builds) {
    const customBuilds = Object.fromEntries(
      Object.entries(builds).filter(([key]) => !Object.hasOwn(defaultBuilds, key))
    );
    localStorage.setItem(localStorageKey, JSON.stringify(customBuilds));
  }
 
  function loadSelectedBuild() {
    return localStorage.getItem(selectedBuildKey) || "Balanced";
  }
 
  function saveSelectedBuild(build) {
    localStorage.setItem(selectedBuildKey, build);
  }
 
  function displayStats(stats, gymRoot) {
    let container = document.getElementById("statsContainer");
    const builds = loadBuilds();
 
    if (!container) {

 
      container = document.createElement("div");
      container.className = "torn-stats-container";
      container.id = "statsContainer";
 

 
      container.innerHTML = `
          <div class="sb-heading">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true">
              <path d="M2 10v4M5 6v12M19 6v12M22 10v4M5 12h14"/>
            </svg>
            <strong>Training planner</strong>
            <div id="sbTotal"></div>
          </div>
          <div class="sb-body">
            <div class="sb-tools">
              <select id="buildSelector" aria-label="Active build"></select>
              <button type="button" id="showAddBuildForm">+ Add build</button>
              <button type="button" id="deleteBuild" hidden>Delete custom build</button>
            </div>
            <form id="addBuildForm" aria-label="New custom build">
              <label>Build name<input type="text" id="buildName" required /></label>
              <div class="sb-inputs">
                <label>Strength %<input type="number" id="strengthInput" min="0" max="100" step="0.01" required /></label>
                <label>Defense %<input type="number" id="defenseInput" min="0" max="100" step="0.01" required /></label>
                <label>Speed %<input type="number" id="speedInput" min="0" max="100" step="0.01" required /></label>
                <label>Dexterity %<input type="number" id="dexterityInput" min="0" max="100" step="0.01" required /></label>
              </div>
              <div class="sb-actions">
                <button type="button" id="createBuild">Create build</button>
                <button type="button" id="discardBuild">Cancel</button>
                <small>Percentages must total 100%.</small>
              </div>
            </form>
            <div class="sb-plan">
              <div>
                <p id="energySource"></p>
                <p id="buildTrainingStatus" role="status"></p>
                <span id="buildFillStatus" role="status"></span>
              </div>
              <button type="button" id="buildPlanTraining">Plan training</button>
            </div>
            <div class="sb-ledger">
              <small>STR / DEF / SPD / DEX</small>
              <span id="sbEnergyDay"></span>
              <span id="sbSplit"></span>
              <small id="sbBonus"></small>
            </div>
            <small id="resultNotice" role="status"></small>
            <p id="happyJumpTip" hidden></p>
            <div id="statsDisplay"></div>
          </div>
          <details id="specialistPanel">
            <summary>Specialist gyms <small>Current and target ratios</small></summary>
            <small>Each gap assumes all other stats stay fixed. Check prerequisites and membership in Torn. Wiki snapshot <span id="gymSnapshot"></span>.</small>
            <div id="specialistReport"></div>
          </details>
          <details id="jpPanel">
              <summary>Job points <small>Preview company gains</small></summary>
              <label>Special <select id="jpSource">
                <option value="mine">Mining Corporation · 5★ Rock Salt · DEF</option>
                <option value="furniture">Furniture Store · 3★ Heavy Lifting · STR</option>
                <option value="fitness">Fitness Center · 5★ Roid Rage · STR</option>
                <option value="logistics">Logistics Management · 1★ Efficiency · SPD</option>
                <option value="tv">Television Network · 10★ Press Pass</option>
                <option value="custom">Other single-stat reward</option>
              </select></label>
              <label id="jpCustom" hidden>Stat <select id="jpStat">
                <option value="strength">Strength</option><option value="defense">Defense</option>
                <option value="speed">Speed</option><option value="dexterity">Dexterity</option>
              </select></label>
              <div id="jpFixed">
                <label>Available JP <input id="jpPoints" type="number" min="0" step="1"></label>
                <label>Observed gain per JP <input id="jpRate" type="number" min="0" step="any"></label>
                <label>Reserve % of gain limit <input id="jpReserve" type="number" min="0" max="99" value="10"></label>
                <label>Ratio guard <select id="jpGuard"><option value="auto">Auto · dual builds</option>
                  <option value="on">Isoyama + Frontline</option><option value="off">Target only</option>
                </select></label>
              </div>
              <div id="jpReport" role="status"></div>
              <small>Ratio checks only. Verify unlocks and stars in Torn. Gains vary. Recheck after small batches. Manual redemption only.</small>
            </details>
          <details id="sbForecast">
            <summary>Training simulator <small>Happy jumps, gym unlocks and booster prices</small></summary>
            <div class="sb-options">
              <label>Stat <select id="simStat"><option>Strength</option><option>Defense</option><option>Speed</option><option>Dexterity</option></select></label>
              <label>Session E <input id="simEnergy" type="number" min="1" max="10000" value="550"></label>
              <label>Normal happy <input id="simNormal" type="number" min="0" max="99999" value="5025"></label>
              <label>Jump happy <input id="simJump" type="number" min="0" max="99999" value="30000"></label>
              <label>Gym progress % <input id="simProgress" type="number" min="0" max="100" step="any" value="0"></label>
              <label>Gym E/day <input id="simDaily" type="number" min="1" max="10000" value="650"></label>
              <label>Extra gym XP % <input id="simXP" type="number" min="0" max="100" value="0"></label>
              <label>Can Voracity % <input id="simVoracity" type="number" min="0" max="50" step="5" value="0"></label>
            </div>
            <div id="simGain" role="status"></div>
            <small>Use your highest unlocked standard gym for progress. Estimates assume average happy loss and one stat for the entire session. These inputs never change your plan.</small>
            <details>
              <summary>Prices per item ($)</summary>
              <button type="button" id="simFetch">Fill from Torn market values</button>
              <div id="simStatus" role="status"></div>
              <div class="sb-options">
                ${boosters.map(([name], i) => `<label>${name}<input id="simPrice${i}" type="number" min="1" max="1000000000000"></label>`).join("")}
                ${enhancers.map((name, i) => `<label>${name}<input id="simSE${i}" type="number" min="1" max="1000000000000"></label>`).join("")}
              </div>
            </details>
            <div id="simResults"></div>
            <small>24h of base cooldown, full coupon refill and no event bonuses. Stat/$ uses the next train at normal happy. SE estimates ignore cooldown opportunity cost. Prices stay in this panel only.</small>
          </details>
          <details id="sbSettings">
            <summary>Settings <small>Training lock, reminders and Torn API</small></summary>
            <div class="sb-options">
              <label>Happy-jump reminder <select id="jumpGuideline"><option value="standard">Standard · 400k per stat</option><option value="dvd">10★ Adult Novelties + eDVD · 800k per stat</option><option value="off">Off</option></select></label>
            <label><input type="checkbox" id="buildTrainingLock"> Lock other Train buttons</label>
            <label><input type="checkbox" id="sbSF"> Read Steadfast from my Torn API perks when planning</label>
            <label>Manual fallback % · STR / DEF / SPD / DEX
              <input id="sbManualSF" type="text" placeholder="e.g. 10/15/20/5" maxlength="25">
            </label>
            <small id="sbManualHint">Optional · enter four whole percentages from 0 to 20.</small>
            <label><input type="checkbox" id="skipOverTarget"> Skip stats above target when planning</label>
              <div class="sb-actions">
                <button type="button" id="energyConnect">Connect Torn API</button>
            <button type="button" id="energyDisconnect" hidden>Disconnect API</button>
              </div>
              <section id="trackerTerms" hidden aria-label="Torn API terms">
              <table>
                <caption>How this tracker uses your Torn API key</caption>
                <tbody>
                  <tr><th scope="row">Data storage</th><td>Local only. Readings expire after 15 seconds. Gain estimates stay in memory until reload. Verified daily energy and manual bonuses stay in this browser.</td></tr>
                  <tr><th scope="row">Data sharing</th><td>Only you. No data goes to the developer or third parties.</td></tr>
                  <tr><th scope="row">Purpose of use</th><td>Read energy, happiness and active gym to estimate gains and plan your training.</td></tr>
                  <tr><th scope="row">Key storage and sharing</th><td>Saved in Tampermonkey for this script and sent only to api.torn.com. Disconnect to delete the saved key.</td></tr>
                  <tr><th scope="row">Key access level</th><td>Minimal Access. Reads bars and gym on connection, when planning and after a confirmed swap. Optional perks access reads Steadfast in the same request. Fill from Torn requests public item market values only when clicked.</td></tr>
                </tbody>
              </table>
              <button type="button" id="trackerEnterKey">Enter API key</button>
              <button type="button" id="trackerCancelKey">Cancel</button>
            </section>
            </div>
          </details>
        `;
 
      gymRoot.parentElement.insertBefore(container, gymRoot.nextSibling);
 
      updateBuildDropdown(document.getElementById("buildSelector"), builds);
      setupEventListeners();
    }
 
    const buildSelector = document.getElementById("buildSelector");
    container.hidden = false;
    if (gymRoot.nextElementSibling !== container) gymRoot.after(container);
    const optionsKey = JSON.stringify(Object.keys(builds));
    if (buildSelector.dataset.builds !== optionsKey) updateBuildDropdown(buildSelector, builds);
    const saved = loadSelectedBuild();
    buildSelector.value = Object.hasOwn(builds, saved) ? saved : "Balanced";
 
    updateStatsDisplay(stats, buildSelector.value, builds);
  }
  function renderForecast() {
    if (!id("sbForecast").open || !latestStats) return;
    const output = id("simGain");
    id("simResults").textContent = "";
    const ctx = gymContext();
    const {row, cost, gains, base, keys, steadfast, source} = estimateTraining(latestStats, ctx, true);
    const pageGym = lookupGym(ctx.gym);
    const live = apiKey && freshEnergy() != null ? snapshot : null;
    if (ctx.ambiguous || !row || cost !== row[1] || (pageGym && row[0] !== pageGym[0]) ||
        (live && (live.requestedGym !== ctx.identity ||
        (ctx.gymId && live.gymId && live.gymId !== ctx.gymId)))) {
      output.textContent = "Confirm the active gym via Plan training or wait for the gym to load.";
      return;
    }
    const key = id("simStat").value.toLowerCase();
    const index = statNames.indexOf(key);
    const dots = row[index + 2];
    if (index < 0 || !dots) {
      output.textContent = "Select a stat available at " + row[0] + ".";
      return;
    }
    const inputs = ["Energy","Normal","Jump","Progress","Daily","XP","Voracity"].map(k => id("sim" + k));
    if (inputs.some(node => !node.value || !node.checkValidity())) {
      output.textContent = "Check the simulation inputs and their allowed ranges.";
      return;
    }
    const [energy, normal, jump, progress, daily, xp, voracity] = inputs.map(node => node.valueAsNumber);
    const stat = latestStats.values[key];
    const factor = gains[key] / base[key];
    const minutes = source === "last API read" ? Math.max(0, Math.floor((performance.now() - forecastReading.at) / 60000)) : 0;
    const bonusLabel = source === "last API read" ? "last API read, " + (minutes ? minutes + " min ago" : "under 1 min ago") + "; refresh via Plan training" : source;
    const bonus = source ? (steadfast[key] || 0) + "% Steadfast (" + bonusLabel + ")" : "no verified Steadfast bonus; use Settings to add one";
    const factorLabel = (modifiers.has(keys[key]) ? "Observed multiplier" : "Modeled multiplier") + " ×" + factor.toFixed(3);
    const perE = value => baseGain(value, normal, dots, cost) * factor / cost;
    const simulate = happy => projectGain(stat, happy, dots, cost, factor, energy);
    const regular = simulate(normal), elevated = simulate(jump);
    const unlock = unlockEstimate(row, progress, daily, xp);
    const fmt = value => Math.round(value).toLocaleString("en-US");
    output.textContent = [
      row[0] + " · " + dots + " dots · " + Math.floor(energy/cost) + " trains · " + energy%cost + "E left",
      "Normal +" + fmt(regular) + " · Jump +" + fmt(elevated) + " · Difference " + fmt(elevated - regular),
      factorLabel + " · " + bonus,
      unlock ? unlock.name + " in ~" + fmt(unlock.energy) + "E (" + unlock.days + " days)" : "No next standard gym estimate"
    ].join("\n");
    const prices = Object.fromEntries(boosters.map(([name], i) => [name, id("simPrice" + i).valueAsNumber]));
    const ranking = compareBoosters(prices, voracity, perE(stat));
    const se = id("simSE" + index).valueAsNumber;
    const lines = ranking.map(item => item.name + " · $" + fmt(item.unit) + "/E · " +
      item.dailyEnergy + "E for $" + fmt(item.dailyCost) + "/day · " +
      item.gainPerMillion.toFixed(2) + " stat/$1m");
    if (ranking.length && Number.isSafeInteger(se) && se > 0) {
      const threshold = seThreshold(se, ranking[0].unit, perE);
      lines.unshift(enhancers[index] + " vs " + ranking[0].name + " · " +
        (threshold ? "estimated break-even near " + fmt(threshold) + " " + key : "no break-even through 10T"));
    }
    id("simResults").textContent = lines.join("\n") || "Enter prices to compare boosters and the selected stat enhancer.";
  }

  function fetchBoosterPrices(event) {
    if (!event.isTrusted || !focused() || id("simFetch").disabled) return;
    const status = id("simStatus");
    if (!apiKey) {
      status.textContent = "Connect Torn API in Settings or enter prices manually.";
      return;
    }
    const button = id("simFetch");
    const key = apiKey;
    const fields = [...boosters.map(([name], i) => [i === 9 ? name : "Can of " + name, id("simPrice" + i)]),
      ...enhancers.map((name, i) => [name, id("simSE" + i)])];
    const previous = fields.map(([,node]) => node.value);
    button.disabled = true;
    status.textContent = "Checking item values…";
    function finish(response) {
      button.disabled = false;
      status.textContent = "Prices unavailable. Enter them manually.";
      if (response?.status !== 200 || !button.isConnected || key !== apiKey) return;
      let items;
      try { items = JSON.parse(response.responseText).items; } catch { return; }
      if (!Array.isArray(items)) return;
      const prices = new Map(items.map(item => [item?.name, item?.value?.market_price]));
      let count = 0;
      fields.forEach(([name,node], i) => {
        const price = prices.get(name);
        if (node.value === previous[i] && Number.isSafeInteger(price) && price > 0) {
          node.value = price;
          count++;
        }
      });
      status.textContent = count + "/" + fields.length + " values updated. Other prices unchanged.";
      renderForecast();
    }
    try {
      GM_xmlhttpRequest({method:"GET", anonymous:true, redirect:"error", timeout:15000,
        url:"https://api.torn.com/v2/torn/items?comment=StatBuildTracker",
        headers:{Authorization:"ApiKey " + key},
        onload:finish, onerror:() => finish(), onabort:() => finish(), ontimeout:() => finish()});
    } catch { finish(); }
  }

  function setupEventListeners() {
    id("sbForecast").addEventListener("input", renderForecast);
    id("sbForecast").addEventListener("toggle", renderForecast);
    id("simFetch").addEventListener("click", fetchBoosterPrices);
    const buildSelector = document.getElementById("buildSelector");
 
    id("jpPanel").addEventListener("input", event => {
      if (["jpSource", "jpStat"].includes(event.target.id)) {
        id("jpRate").value = "";
        id("jpPoints").value = "";
      }
      if (latestStats) showJobPlan(latestStats.values, loadBuilds()[buildSelector.value]);
    });
    const redraw = () => {
      if (latestStats) updateTrainingGuide(latestStats, loadBuilds()[buildSelector.value]);
    };
    id("energyConnect").addEventListener("click", event => {
      if (!event.isTrusted || pending || reading) return;
      id("trackerTerms").hidden = false;
      id("trackerTerms").scrollIntoView?.({block:"nearest"});
    });
    id("trackerCancelKey").addEventListener("click", () => {
      id("trackerTerms").hidden = true;
    });
    id("trackerEnterKey").addEventListener("click", event => {
      if (!event.isTrusted || !focused() || pending || reading || id("trackerTerms").hidden) return;
      const key = window.prompt("Enter a Torn Minimal Access key for energy, happiness, active gym and optional Steadfast perks. Stored in Tampermonkey and sent only to api.torn.com. Cancel to leave unchanged.");
      if (!key?.trim()) return;
      if (!/^[a-zA-Z0-9]{16}$/.test(key.trim())) {
        id("resultNotice").textContent = "Expected a 16-character Torn API key.";
        return;
      }
      invalidateEnergy();
      forecastReading = null;
      visitedGyms.clear();
      modifiers.clear();
      apiKey = key.trim();
      id("trackerTerms").hidden = true;
      GM_setValue(keyName, apiKey);
      refreshStats();
      requestEnergy(false);
    });
    id("energyDisconnect").addEventListener("click", event => {
      if (!event.isTrusted || pending) return;
      invalidateEnergy();
      forecastReading = null;
      id("trackerTerms").hidden = true;
      GM_deleteValue(keyName);
      apiKey = "";
      visitedGyms.clear();
      modifiers.clear();
      apiError = "";
      refreshStats();
    });
    id("buildPlanTraining").addEventListener("click", event => {
      if (!event.isTrusted || !focused() || pending || event.detail > 1) return;
      const now = performance.now();
      if (now - lastAction < 650) return;
      lastAction = now;
      if (reading || switching) return;
      if (swapOffer) {
        const previousSwap = swapOffer;
        refreshStats();
        if (latestStats && swapOffer && swapOffer.signature === previousSwap.signature && swapOffer.button === previousSwap.button &&
            swapOffer.build === previousSwap.build && (!apiKey || freshEnergy() != null)) activateGym(swapOffer);
        else resetTrainButton();
        return;
      }
      if (apiKey && (!preparedTrain || freshEnergy() == null)) {
        requestEnergy(true);
        return;
      }
      const previous = preparedTrain;
      refreshStats();
      if (!latestStats || pending) return;
      if (previous && preparedTrain === previous && recommendation && previous.signature === recommendation.signature) {
        beginAttempt(recommendation, true);
        forwarding = previous.button;
        try { previous.button.click(); }
        finally { forwarding = null; refreshStats(); }
        return;
      }
      if (apiKey) requestEnergy(true);
      else prepareBatch();
    });
    id("buildPlanTraining").addEventListener("keydown", e => {
      if (e.repeat) e.preventDefault();
    });
    const sf = id("sbSF"), manual = id("sbManualSF");
    sf.checked = sfEnabled();
    manual.value = localStorage.getItem("sbManualSteadfast") || "";
    sf.addEventListener("change", () => {
      localStorage.setItem("sbReadSteadfast", sf.checked ? "1" : "0");
      forecastReading = null;
      invalidateEnergy();
      resetTrainButton();
      redraw();
    });
    manual.addEventListener("input", () => {
      const valid = !manual.value.trim() || manualBonuses(manual.value);
      id("sbManualHint").textContent = valid ? "Used when API bonuses are unavailable." :
        "Enter four percentages from 0 to 20, e.g. 10/15/20/5. Invalid bonuses ignored.";
      localStorage.setItem("sbManualSteadfast", valid ? manual.value : "");
      resetTrainButton();
      redraw();
    });
    const skip = id("skipOverTarget");
    skip.checked = localStorage.getItem("trackerSkipOverTarget") === "1";
    skip.addEventListener("change", () => {
      localStorage.setItem("trackerSkipOverTarget", skip.checked ? "1" : "0");
      redraw();
    });
    const guideline = id("jumpGuideline");
    guideline.value = localStorage.getItem("tornHappyJumpGuideline") || "standard";
    guideline.addEventListener("change", () => {
      localStorage.setItem("tornHappyJumpGuideline", guideline.value);
      redraw();
    });


    const toggle = document.getElementById("buildTrainingLock");
    toggle.checked = lockEnabled;
    toggle.addEventListener("change", () => {
      lockEnabled = toggle.checked;
      localStorage.setItem(lockKey, lockEnabled ? "on" : "off");
      if (latestStats) updateTrainingGuide(latestStats, loadBuilds()[buildSelector.value]);
    });

    id("deleteBuild").addEventListener("click", event => {
      const name = buildSelector.value;
      const builds = loadBuilds();
      if (!event.isTrusted || pending || Object.hasOwn(defaultBuilds, name) || !Object.hasOwn(builds, name)) return;
      if (!window.confirm('Delete custom build “' + name + '”? This switches to Balanced.')) return;
      invalidateEnergy();
      guided = false;
      recommendation = reviewedPlan = null;
      delete builds[name];
      saveBuilds(builds);
      saveSelectedBuild("Balanced");
      updateBuildDropdown(buildSelector, builds);
      buildSelector.value = "Balanced";
      if (latestStats) updateStatsDisplay(latestStats, "Balanced", builds);
      id("resultNotice").textContent = "Deleted " + name + ". Balanced selected.";
    });

    buildSelector.addEventListener("change", (e) => {
      invalidateEnergy();
      saveSelectedBuild(e.target.value);
      if (latestStats) updateStatsDisplay(latestStats, e.target.value, loadBuilds());
    });
 
    document
      .getElementById("showAddBuildForm")
      .addEventListener("click", () => {
        document.getElementById("addBuildForm").classList.add("visible");
      });
 
    id("addBuildForm").addEventListener("submit", event => event.preventDefault());
    document.getElementById("createBuild").addEventListener("click", () => {
      const newBuild = {
        strength: parseFloat(document.getElementById("strengthInput").value),
        defense: parseFloat(document.getElementById("defenseInput").value),
        speed: parseFloat(document.getElementById("speedInput").value),
        dexterity: parseFloat(document.getElementById("dexterityInput").value),
      };
 
      const buildName = document.getElementById("buildName").value.trim();
      const builds = loadBuilds();
      if (!buildName) {
        alert("Your new build must have a name");
        return;
      }
 
      if (Object.keys(builds).some(k => k.trim().toLowerCase() === buildName.toLowerCase()) ||
          Object.hasOwn(Object.prototype, buildName)) {
        alert("Choose a unique build name. Existing builds cannot be overwritten.");
        return;
      }
      if (!validBuild(newBuild)) {
        alert("Use 0–100% per stat, up to two decimal places, totaling exactly 100%.");
        return;
      }
 
      invalidateEnergy();
      builds[buildName] = newBuild;
      saveBuilds(builds);
      updateBuildDropdown(buildSelector, builds);
      buildSelector.value = buildName;
      saveSelectedBuild(buildName);
      if (latestStats) updateStatsDisplay(latestStats, buildName, builds);
      resetAndHideForm();
    });
 
    document
      .getElementById("discardBuild")
      .addEventListener("click", resetAndHideForm);
 
    function resetAndHideForm() {
      document.getElementById("addBuildForm").reset();
      document.getElementById("addBuildForm").classList.remove("visible");
    }
  }
 
  function updateBuildDropdown(selector, builds) {
    selector.dataset.builds = JSON.stringify(Object.keys(builds));
    selector.replaceChildren(...Object.keys(builds).map(name => new Option(name, name)));
  }
 
  function showJobPlan(v, build) {
    if (!validBuild(build)) return;
    const source = id("jpSource").value || "mine";
    const tv = source === "tv";
    id("jpCustom").hidden = source !== "custom";
    id("jpFixed").hidden = tv;
    const fmt = n => n.toLocaleString("en-US", { maximumFractionDigits: 2 });
    const ratios = x => {
      const gap = 1.25 * (x.defense + x.dexterity) - x.strength - x.speed;
      const need = 1.25 * Math.max(x.strength, x.speed, x.dexterity) - x.defense;
      return "Frontline " + (frontline(x) ? "✓" : "needs +" + fmt(Math.ceil(gap)) + " STR + SPD combined") +
        " · Isoyama " + (iso(x) ? "✓" : "needs +" + fmt(Math.ceil(need)) + " DEF");
    };
    const lines = ["Now · " + ratios(v)];
    const report = () => { id("jpReport").textContent = lines.join("\n"); };
    if (tv) {
      lines.push("25 JP per pass. Random reward. If a stat gains 0.25%, one pass could produce:");
      for (const k of statNames) lines.push(k + " · " + ratios({ ...v, [k]: v[k] * 1.0025 }));
      return report();
    }
    const stat = { mine: "defense", furniture: "strength", fitness: "strength",
      logistics: "speed", custom: id("jpStat").value }[source];
    const guard = id("jpGuard").value || "auto";
    const protect = guard === "on" || (guard === "auto" && dualBuild(build));
    const points = id("jpPoints").valueAsNumber;
    let rate = id("jpRate").valueAsNumber;
    const input = id("jpRate");
    input.placeholder = "Required";
    if (source !== "custom" && !input.value && !input.validity?.badInput && v[stat] <= 50000000) {
      const row = lookupGym(gymContext().gym);
      const dots = row?.[statNames.indexOf(stat) + 2];
      if (dots > 0) {
        rate = baseGain(v[stat], 5000, dots, 4.5);
        if (Number.isSafeInteger(points) && points > 0 && v[stat] + points * rate > 50000000) {
          lines.push("The full balance could take " + stat + " above 50M. Enter an observed gain per JP or preview fewer points.");
          return report();
        }
        input.placeholder = "~" + fmt(rate);
        lines.push("Rough estimate: " + fmt(rate) + " per JP · " + row[0] +
          " · 4.5 E at 5,000 happy before bonuses. Enter a measured rate to refine.");
      }
    }
    const p = jobPlan(v, build, stat, protect, points, rate, id("jpReserve").valueAsNumber);
    if (!p) return report();
    lines.push("Dual ratio guard " + (protect ? "ON" : "OFF · target only") +
      " · " + stat + " room before losing a ratio or widening a gap: " + fmt(Math.floor(p.headroom)));
    if (p.budget === 0) lines.push("Hold JP · " + (protect && !p.headroom ? "ratio limit reached." : "already at or above target."));
    if (!p.after) {
      lines.push("Enter whole JP, a positive gain per JP and a reserve below 100% for estimates.");
      return report();
    }
    lines.push("Estimated ratio limit from balance: " + fmt(p.max) + " JP");
    lines.push("Suggested: " + fmt(p.suggested) + " JP (+" + fmt(p.suggested * rate) +
      " " + stat + ") · keep " + fmt(points - p.suggested) + " JP");
    const distribution = x => {
      const sum = statNames.reduce((a,k) => a + x[k], 0);
      return statNames.map(k => (100 * x[k] / sum).toFixed(2)).join(" / ");
    };
    lines.push("STR / DEF / SPD / DEX (%)", distribution(p.after), ratios(p.after));
    if (points !== p.suggested) lines.push("If spending all · " + distribution(p.all), ratios(p.all));
    report();
  }

  function updateStatsDisplay(stats, build, builds) {
    id("deleteBuild").hidden = Object.hasOwn(defaultBuilds, build);
    const targetStats = builds[build];
    id("gymSnapshot").textContent = gymSnapshot;
    id("specialistReport").textContent = validBuild(targetStats) ? specialistReport(stats.values, targetStats) : "";
    if (!validBuild(targetStats)) {
      id("deleteBuild").disabled = false;
      id("buildPlanTraining").disabled = true;
      invalidateEnergy();
      recommendation = reviewedPlan = null;
      clearTrainingMarks(observedRoot);
      id("statsDisplay").textContent = "Invalid saved percentages. Delete this build or choose another.";
      id("jpReport").textContent = "";
      id("buildTrainingStatus").textContent = "";
      return;
    }
    updateTrainingGuide(stats, targetStats);
    showJobPlan(stats.values, targetStats);
    const rows = statNames.map(key => {
      const current = Number(stats[key + "Percentage"]);
      const target = targetStats[key];
      const diff = Math.round((current - target) * 100) / 100;
      const tone = Math.abs(diff) <= tolerance ? "" : diff < 0 ? "sb-low" : "sb-high";
      const name = key[0].toUpperCase() + key.slice(1);
      const sign = diff > 0 ? "+" : diff < 0 ? "−" : "";
      return `<tr>
        <th scope="row">${name}<span class="sb-value">${stats[key]}</span></th>
        <td class="sb-chart" aria-hidden="true">
          <div class="sb-track"><i style="width:${current}%"></i><b style="left:${target}%"></b></div>
        </td>
        <td class="sb-current">${current.toFixed(2)}%</td>
        <td class="sb-target">${target}%</td>
        <td class="sb-gap ${tone}">${sign}${Math.abs(diff).toFixed(2)}</td>
      </tr>`;
    });
    id("sbTotal").innerHTML = `Total <b>${stats.total}</b>`;
    id("statsDisplay").innerHTML = `
      <table aria-label="Build comparison. Gap is current share minus target in percentage points.">
        <thead><tr><th scope="col">Stat</th><th class="sb-chart" scope="col" title="White marker shows the target">Share</th>
          <th scope="col">Current</th><th scope="col">Target</th><th scope="col" title="Percentage points">Gap (pp)</th>
        </tr></thead>
        <tbody>${rows.join("")}</tbody>
      </table>`;
  }

  function resume() {
    if (!focused()) {
      if (switching) stopSwitch("Check the active gym and plan again.");
      invalidateEnergy();
      return;
    }
    bindGym();
    refreshStats();
  }
  window.addEventListener("focus", resume);
  window.addEventListener("blur", () => {
    if (switching) stopSwitch("Check the active gym and plan again.");
    invalidateEnergy();
  });
  document.addEventListener("visibilitychange", resume);
  document.addEventListener("input", event => {
    if (focused() && event.isTrusted && observedRoot?.contains(event.target)) refreshStats();
  }, true);
  new MutationObserver(records => {
    if (!focused()) return;
    if (observedRoot !== document.getElementById("gymroot")) bindGym();
    else if ((pending || preparedTrain) && records.some(r => !id("statsContainer")?.contains(r.target) &&
        !observedRoot?.contains(r.target))) {
      if (currentEnergy() !== (pending || recommendation)?.live) refreshStats();
    }
  }).observe(document.documentElement, { childList: true, subtree: true, characterData: true,
    attributeFilter: ["aria-valuenow", "data-energy-current"] });
  if (focused()) bindGym();
})();
