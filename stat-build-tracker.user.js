// ==UserScript==
// @name         Torn Battle Stat Builds
// @namespace    http://tampermonkey.net/
// @version      0.0.13
// @description  Display current stats and target percentages based on build selection in Torn, with custom builds, storage, and conditional highlighting.
// @author       kernel_panic [3572165]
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
 
GM_addStyle(`
  [data-build-training="locked"] { opacity: .45 !important; cursor: not-allowed !important; }
  [data-build-training="next"] { outline: 2px solid #94d82d; outline-offset: 2px; }

  button[data-build-batch]::after { content: " ×" attr(data-build-batch); }
  #spreadPanel { margin: 12px 0; }
  #spreadPanel label { display: inline-block; margin: 3px; }
  #spreadPanel input[type=number] { width: 6em; }
  .torn-stats-container {
    background: #333;
    color: #f0f0f0;
    padding: 20px 10px;
    margin: 10px auto;
    text-align: center;
    font-family: Arial, sans-serif;
    font-size: 14px;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
    width: 100%;
    max-width: 800px;
    box-sizing: border-box;
    position: relative;
    overflow: hidden;
  }
  .torn-stats-container span {
    font-weight: bold;
  }
  .build-dropdown {
    margin-bottom: 10px;
  }
  .stat-row {
    padding: 5px 0;
    color: #94d82d;
  }
  .stat-row.low {
    color: #cc7032;
  }
  .stat-row.high {
    color: #cccc32;
  }
  .stat-message {
    font-size: 12px;
    color: #ddd;
    margin-top: 5px;
  }
  .add-build-form {
    display: none;
    margin: 10px 0;
  }
  .add-build-form input {
    width: 100%;
    padding: 8px 12px;
    margin: 5px 0;
    font-size: 14px;
    border: 1px solid #ccc;
    border-radius: 4px;
    border-color: #555;
    background-color: #111;
    color: #f0f0f0;
    box-sizing: border-box;
  }
  .add-build-form input:focus {
      outline: none;
      border-color: #fff;
      box-shadow: 0 0 3px #fff;
  }
 
  .add-build-form.visible {
    display: block;
  }
  .form-row {
    margin: 5px 0;
  }
  .add-build-button,
  .form-button {
    background: linear-gradient(to bottom, #000000 0%, #111111 5%, #333333 25%, #444444 50%, #333333 75%, #111111 95%, #000000 100%);
    color: #fff;
    padding: 10px 20px;
    font-size: 10px;
    font-weight: bold;
    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.5);
    border: 1px solid #000;
    border-radius: 5px;
    box-shadow: inset 0 1px 1px rgba(255, 255, 255, 0.1), 0 2px 4px rgba(0, 0, 0, 0.5);
    cursor: pointer;
    display: inline-block;
    text-align: center;
    min-width: 120px;
    transition: all 0.2s ease-in-out;
    margin: 10px 0 0 0;
  }
  .add-build-button:hover,
  .form-button:hover {
    background: linear-gradient(to bottom, #444444 0%, #333333 25%, #222222 50%, #333333 75%, #444444 100%);
    border-color: #111;
    box-shadow: inset 0 1px 2px rgba(255, 255, 255, 0.2), 0 3px 6px rgba(0, 0, 0, 0.7);
  }
  .add-build-btn:active,
  .form-button:active {
    background: linear-gradient(to bottom, #333333 0%, #111111 100%);
    box-shadow: inset 0 2px 4px rgba(0, 0, 0, 0.8);
    transform: translateY(1px);
  }
  .add-build-btn:disabled,
  .form-button:disabled {
    background: linear-gradient(to bottom, #888888 0%, #666666 100%);
    color: #ccc;
    cursor: not-allowed;
    box-shadow: none;
  }
 
  #buildSelector {
      width: 100%;
      padding: 8px 0;
      margin: 5px 0;
      font-size: 14px;
      text-align: center;
      border: 1px solid #ccc;
      border-radius: 5px;
      background-color: #111;
      color: #f0f0f0;
      box-sizing: border-box;
      appearance: none;
      background-repeat: no-repeat;
      background-position: right 12px center;
      background-size: 16px;
      cursor: pointer;
      overflow: hidden;
      z-index: 11;
      position: relative;
  }
 
  #buildSelector option {
      background-color: #222;
      color: #f0f0f0;
      text-align: center;
      overflow-x: hidden;
      width: 100%;
  }
  .torn-stats-container select {
      max-height: 200px;
      overflow-y: auto;
  }
 
  #buildSelector option:hover {
      background-color: #a5d8ff;
      color: white;
  }
 
  #buildSelector:focus {
      outline: none;
      border-color: #a5d8ff;
      box-shadow: 0 0 3px #a5d8ff;
      max-height: 250px;
      overflow-y: auto;
  }
 
  .torn-stats-container .build-dropdown {
      position: relative;
      z-index: 10;
      width: 100%;
  }
 
  #spreadResolve[hidden] { display: none; }
`);
 
(function () {
  "use strict";
 
  const tolerance = 0.1;
  const localStorageKey = "tornCustomBuilds";
  const selectedBuildKey = "selectedBuild";
 
  const defaultBuilds = {
    "Isoyama + Frontline (30/38/27/5)": { strength: 30, defense: 38, speed: 27, dexterity: 5 },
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
      speed: 24.68,
      dexterity: 22.22,
    },
    "Baldr's Ratio (Speed/Strength)": {
      strength: 24.68,
      defense: 22.22,
      speed: 30.86,
      dexterity: 22.22,
    },
    "Baldr's Ratio (Defense/Dexterity)": {
      strength: 22.22,
      defense: 30.86,
      speed: 22.22,
      dexterity: 24.68,
    },
    "Baldr's Ratio (Dexterity/Defense)": {
      strength: 22.22,
      defense: 24.68,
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

  // Planner: pure functions shared by basic and budgeted training.
  const iso = v => v.defense >= 1.25 * Math.max(v.strength, v.speed, v.dexterity);
  const frontline = v => v.strength + v.speed >= 1.25 * (v.defense + v.dexterity);

  function planTraining({ values, build, limits, gains, slots, strategy, protect, done }) {
    const total = statNames.reduce((sum, k) => sum + values[k], 0);
    const gap = k => build[k] - (total ? values[k] / total * 100 : 0);
    const ranked = statNames.filter(k => build[k] > 0).sort((a,b) => gap(b) - gap(a));
    const names = ranked.filter(k => limits[k] > 0);
    const hint = ranked.length && !names.includes(ranked[0]) && gap(ranked[0]) > 0
      ? " Switch gyms to train " + ranked[0] + ", the largest shortfall." : "";
    if (!Number.isSafeInteger(slots) || slots < 1) return { message: "No whole train fits the energy remaining." };
    if (!names.length) return { message: "No available Train button for this build." + hint };
    const qualified = iso(values) || frontline(values);
    const missing = names.filter(k => !Number.isFinite(gains[k]) || gains[k] <= 0);
    if (missing.length && ((protect && qualified) || strategy !== "build"))
      return { message: "Enter estimated points per train for " + missing.join(", ") + " in Training settings." };
    const peak = Math.max(...names.map(k => gains[k] || 1));
    const weight = k => Math.max(0.01, build[k] + gap(k)) *
      (strategy === "balanced" ? 0.75 + 0.25 * gains[k] / peak : 1);
    const counts = Object.fromEntries(names.map(k => [k, 0]));
    const projected = { ...values };
    let limited = false;
    // Never rely on a future batch to offset another batch crossing a cutoff.
    function fits(k) {
      if (counts[k] >= limits[k]) return false;
      if (!protect || !qualified) return true;
      const after = { ...projected, [k]: projected[k] + gains[k] };
      const ok = (!iso(values) || iso({ ...after, defense: values.defense })) &&
        (!frontline(values) || frontline({ ...after, strength: values.strength, speed: values.speed }));
      if (!ok) limited = true;
      return ok;
    }
    for (let i = 0; i < slots; i++) {
      const eligible = names.filter(fits);
      if (!eligible.length) break;
      let pick;
      if (strategy === "gain") {
        eligible.sort((a,b) => gains[b] - gains[a]);
        const leader = eligible[0];
        const amount = k => done[k] + counts[k];
        const score = k => weight(k) * gains[k] / (1 + amount(k));
        const fresh = eligible.find(k => !amount(k));
        pick = fresh || eligible.reduce((a,b) => score(b) > score(a) ? b : a);
        if (pick !== leader && amount(pick) + 1 >= amount(leader) &&
            (!fresh || (i === slots - 1 && names.some(k => k !== leader && amount(k)))))
          pick = leader;
      } else if (!i && gap(eligible[0]) > 0) {
        pick = eligible[0];
      } else {
        pick = eligible.reduce((a,b) => weight(b) / (counts[b] + 0.5) >
          weight(a) / (counts[a] + 0.5) ? b : a);
      }
      counts[pick]++;
      projected[pick] += gains[pick] || 0;
    }
    const stat = names.find(k => counts[k]);
    if (!stat) return { message: "No estimated batch preserves the specialist cutoffs." + hint };
    return { stat, batch: counts[stat], counts, hint: (limited ? " Specialist cutoff applied." : "") + hint };
  }
  // End planner.
  const id = name => document.getElementById(name);
  const freshSession = () => Object.fromEntries(statNames.map(k => [k, 0]));
  let completed = freshSession();
  let spent = 0;

  const keyName = "trackerEnergyKey";
  let apiKey = GM_getValue(keyName, "");
  let snapshot = null;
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

  function requestEnergy(prepare) {
    if (!apiKey || reading || pending || !focused()) return;
    invalidateEnergy();
    reading = true;
    apiError = "";
    const token = requestId;
    const root = observedRoot;
    const started = performance.now();
    refreshStats();
    function finish(response) {
      if (token !== requestId || !reading) return;
      reading = false;
      if (!focused() || root !== observedRoot || !root?.isConnected || pending) return;
      let data;
      try { data = JSON.parse(response?.responseText); } catch { /* timeout or invalid JSON */ }
      const value = data?.bars?.energy?.current;
      if (response?.status !== 200 || !Number.isSafeInteger(value) || value < 0 || performance.now() - started >= 15000) {
        apiError = data?.error ? "Torn rejected the request. Check your key and API limits." :
          "Energy check failed. Retry Plan training or disconnect the key.";
        refreshStats();
        return;
      }
      snapshot = { energy: value, at: started };
      refreshStats();
      if (prepare && latestStats && !pending) {
        lastAction = performance.now();
        prepareBatch();
      }
      setTimeout(() => {
        if (token === requestId && freshEnergy() == null && focused()) refreshStats();
      }, Math.max(1, 15010 - (performance.now() - started)));
    }
    try {
      GM_xmlhttpRequest({
        method: "GET", anonymous: true, redirect: "error", timeout: 10000,
        url: "https://api.torn.com/v2/user/bars?comment=StatBuildTracker&timestamp=" + Math.floor(Date.now()/1000),
        headers: { Authorization: "ApiKey " + apiKey },
        onload: finish, onerror: () => finish(), ontimeout: () => finish(), onabort: () => finish()
      });
    } catch { finish(); }
  }

  function prepareBatch() {
    updateTrainingGuide(latestStats, loadBuilds()[id("buildSelector").value], true);
    if (reviewedPlan) setTrainAmount();
  }
  const sessionKey = "tornGymSession12";
  const settings = ["spreadEnabled", "spreadBudget", "spreadEnergy", "spreadCost", "spreadStrategy",
    "protectGyms", ...statNames.map(k => "spreadGain-" + k)];
  let pending = null;
  let activeGym = "";
  let guided = false;
  let forwarding = null;
  let nativeSubmit = null;
  let lastAction = -Infinity;
  const focused = () => !document.hidden && document.hasFocus();
  const unit = n => Number.isSafeInteger(n) && n > 0;
  const readSettings = () => settings.map(key => key === "spreadEnergy" && apiKey ? "" : id(key).type === "checkbox" ? id(key).checked : id(key).value);

  function saveSession() {
    try {
      sessionStorage.setItem(sessionKey, JSON.stringify({
        inputs: readSettings(), spent, completed, activeGym, pending
      }));
    } catch { id("spreadNotice").textContent = "Session storage unavailable."; }
  }

  function restoreSession() {
    try {
      const data = JSON.parse(sessionStorage.getItem(sessionKey));
      if (!data || data.inputs.length !== settings.length || !Number.isSafeInteger(data.spent) ||
          data.spent < 0 || !statNames.every(k => Number.isSafeInteger(data.completed[k]) && data.completed[k] >= 0)) return;
      settings.forEach((key,i) => {
        const field = id(key);
        field[field.type === "checkbox" ? "checked" : "value"] = data.inputs[i];
      });
      ({ spent, completed, activeGym, pending } = data);
      if (pending) pending.manual = true;
    } catch { sessionStorage.removeItem(sessionKey); }
  }

  function currentEnergy() {
    const nodes = document.querySelectorAll('[data-energy-current], #barEnergy, [class*="bar___"][class*="energy"], [class*="energy" i] [class*="bar-value"], [class*="energy" i] [class*="barValue"], [class*="energy" i] [class*="bar-value"] [class*="value"], [id="energy"] [class*="value"], [aria-label^="Energy:" i]');
    for (const el of nodes) {
      if (!el.getClientRects().length) continue;
      const raw = el.getAttribute("data-energy-current") || el.getAttribute("aria-valuenow") ||
        ((el.getAttribute("aria-label") || "") + " " + el.textContent).match(/(?:energy\s*:?\s*|^)\s*([\d,]+)\s*\//i)?.[1];
      if (raw && /^[\d,]+$/.test(raw)) return Number(raw.replace(/,/g, ""));
    }
    return null;
  }

  function gymContext() {
    const label = observedRoot.querySelector('[data-active-gym], [class*="gymName"], [class*="gym-name"], [class*="currentGym"] h4, [aria-selected="true"]');
    const gym = observedRoot.dataset.gymId || label?.dataset.activeGym || label?.textContent.trim() || "";
    const cost = Number(observedRoot.querySelector("[data-energy-per-train]")?.dataset.energyPerTrain ||
      observedRoot.dataset.energyPerTrain ||
      observedRoot.textContent.match(/(\d+)\s*(?:energy|E)\s*(?:per|\/)\s*train\b/i)?.[1]);
    return { gym, cost: unit(cost) ? cost : null, energy: currentEnergy() };
  }

  function settle(success) {
    const p = pending;
    if (!p) return;
    pending = null;
    clearTimeout(waitTimer);
    if (success) {
      if (p.spread) {
        completed[p.stat] += p.batch;
        spent += p.batch * p.cost;
      }
      if (!apiKey && p.cost && p.energy != null)
        id("spreadEnergy").value = Math.max(0, p.energy - p.batch * p.cost);
    }
    id("spreadNotice").textContent = success ? "Recorded " + p.stat + " ×" + p.batch + "." : "Attempt dismissed. Check your energy before planning.";
    saveSession();
  }

  let waitTimer;
  function checkResult(stats, ctx) {
    if (!pending || pending.manual) return;
    const p = pending;
    const changed = statNames.filter(k => stats.values[k] !== p.before[k]);
    if (Date.now() - p.time > 15000 || ctx.gym !== p.gym ||
        changed.some(k => k !== p.stat)) {
      p.manual = true;
      saveSession();
      return;
    }
    if (stats.values[p.stat] > p.before[p.stat] &&
        (p.live == null || !p.cost || ctx.energy === p.live - p.batch * p.cost))
      settle(true);
  }

  function beginAttempt(plan) {
    invalidateEnergy();
    const { stat, batch, cost, energy, live, gym, spread } = plan;
    pending = { stat, batch, cost, energy, live, gym, spread,
      before: { ...latestStats.values }, time: Date.now() };
    resetTrainButton();
    saveSession();
    waitTimer = setTimeout(() => {
      if (pending) {
        pending.manual = true;
        if (focused()) refreshStats();
      }
    }, 15500);
  }
  function happyJumpTip(stat, values, mode) {
    const cutoff = mode === "dvd" ? 800000 : 400000;
    if (mode === "off" || !stat || !(values[stat] >= cutoff)) return "";
    const name = stat[0].toUpperCase() + stat.slice(1);
    return name + " has reached the " + cutoff.toLocaleString("en-US") +
      " per-stat guideline. Prefer regular training over stacking energy for a happy jump.";
  }

  let reviewedPlan = null;
  let preparedTrain = null;

  function resetTrainButton() {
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

  function updateTrainingGuide(stats, build, review = false) {
    const ctx = gymContext();
    if (review) guided = true;
    checkResult(stats, ctx);
    if (ctx.gym && activeGym && activeGym !== ctx.gym) {
      id("spreadCost").value = "";
      for (const k of statNames) id("spreadGain-" + k).value = "";
      id("spreadNotice").textContent = "Gym changed. Check the cost and enter fresh gain estimates.";
    }
    if (ctx.gym && ctx.gym !== activeGym) {
      activeGym = ctx.gym;
      saveSession();
    }
    const buttons = new Map();
    const groups = {};
    for (const button of observedRoot.querySelectorAll("button")) {
      const k = trainButtonStat(button);
      if (!k) continue;
      buttons.set(button, k);
      if (button.getClientRects().length && !button.matches(":disabled, [aria-disabled='true']") &&
          !button.closest("[hidden], [inert]")) (groups[k] ||= []).push(button);
    }
    const spread = id("spreadEnabled").checked;
    const strategy = spread ? id("spreadStrategy").value : "build";
    const gains = Object.fromEntries(statNames.map(k => [k, id("spreadGain-" + k).valueAsNumber]));
    const remaining = Number(id("spreadBudget").value) - spent;
    const cost = ctx.cost || id("spreadCost").valueAsNumber || null;
    const inputE = id("spreadEnergy").valueAsNumber;
    const energy = apiKey ? freshEnergy() : ctx.energy ?? (Number.isSafeInteger(inputE) ? inputE : null);
    const waiting = apiKey && energy == null;
    const energyLabel = apiKey ? (reading ? "Checking Torn API…" : apiError ||
      (waiting ? "Torn API connected. Press Plan training to check E." : energy + " E · Torn API"))
      : energy == null ? "Energy unavailable · Connect Torn API or enter E" :
        energy + (ctx.energy == null ? " E · manual" : " E · gym page");
    id("energySource").textContent = energyLabel;
    id("energyConnect").textContent = apiKey ? "Change API key" : "Connect Torn API";
    id("energyDisconnect").hidden = !apiKey;
    id("energyConnect").disabled = !!pending || reading;
    id("energyDisconnect").disabled = !!pending;
    id("spreadEnergy").disabled = !!apiKey;
    if (apiKey) id("spreadEnergy").value = energy ?? "";
    const priced = unit(cost) && energy != null && energy >= 0;
    const slots = priced ? Math.floor(Math.min(spread ? remaining : 10 * cost, energy) / cost) : 10;
    const limits = {}, fields = {};
    let missingEnergy = false;
    for (const [k, list] of Object.entries(groups)) {
      if (list.length !== 1) continue;
      const field = fields[k] = quantityField(list[0]);
      if (!field) continue;
      const max = field.max?.trim() ? Number(field.max) : null;
      if (max !== null && !(unit(max) || max === 0)) continue;
      if (!priced && max == null) {
        missingEnergy = true;
        continue;
      }
      limits[k] = max == null ? slots : Math.min(slots, max);
    }
    const forcedProtection =  id("buildSelector").value === "Isoyama + Frontline (30/38/27/5)" ||
      (build.strength === 30 && build.defense === 38 && build.speed === 27 && build.dexterity === 5);
    const protect = forcedProtection || id("protectGyms").checked;
    id("protectGyms").disabled = forcedProtection;
    const plan = waiting ? { message: "" } : energy === 0 ? { message: "No energy available." } :
      apiKey && !unit(cost) ? { message: "Set E per train in Training settings for this gym." } :
      (!priced && (spread || missingEnergy || energy === 0 ||
      (cost != null && !unit(cost)) || (energy != null && energy < 0))) ? { message: "Check available E and cost per train in Training settings." } :
      planTraining({ values: stats.values, build, limits, gains, slots, strategy, protect, done: completed });
    const next = plan.stat, batch = plan.batch;
    const field = fields[next], button = groups[next]?.[0];
    const signature = JSON.stringify([id("buildSelector").value, build, readSettings(), ctx, energy, limits, spent,
      stats.values, next, batch, field?.max, field?.min, field?.step]);
    recommendation = next && !pending ? { stat: next, batch, signature, button, field,
      spread, cost, energy, live: apiKey ? null : ctx.energy, gym: ctx.gym } : null;
    if (preparedTrain && (!recommendation || preparedTrain.signature !== signature ||
        preparedTrain.button !== button || preparedTrain.field !== field || field.value !== String(batch) ||
        field.validity?.valid === false)) resetTrainButton();
    reviewedPlan = recommendation?.signature || null;
    clearTrainingMarks(observedRoot);
    for (const [node] of buttons) {
      if (pending || (guided && lockEnabled && node !== button)) node.dataset.buildTraining = "locked";
      else if (guided && node === button) {
        node.dataset.buildTraining = "next";
        node.dataset.buildBatch = batch;
      }
    }
    const tip = id("happyJumpTip");
    tip.textContent = happyJumpTip(next, stats.values, id("jumpGuideline").value);
    tip.hidden = !tip.textContent;
    id("spreadSplit").textContent = spread ? Math.max(0, remaining) + " E left. " +
      (plan.counts ? "Estimated split · " + Object.entries(plan.counts).filter(([,n]) => n)
        .map(([k,n]) => k + " ×" + n + " (" + n * cost + " E)").join(" · ") : "") : "";
    id("spreadContext").textContent = (ctx.gym || "Verify active gym") + " · " +
      energyLabel + " · " +
      (ctx.cost ? ctx.cost + " E/train live" : "Manual cost");
    id("buildPlanTraining").disabled = !!pending || reading;
    id("spreadResolve").hidden = !pending?.manual;
    id("spreadReset").disabled = !!pending;
    id("spreadInputs").disabled = !!pending;
    const status = id("buildTrainingStatus");
    if (pending) {
      status.textContent = (pending.manual ? "Check Torn's result for " : "Waiting for ") +
        pending.stat + " ×" + pending.batch + ".";
    } else if (waiting) {
      status.textContent = "";
    } else if (!next) {
      status.textContent = plan.message + (guided && lockEnabled ? " Turn off the lock to train manually." : "");
      if (review) id("spreadPanel").open = true;
    } else {
      status.textContent = "Train " + next + " ×" + batch + (unit(cost) ? " (" + batch * cost + " E)" : "") +
        " · " + stats[next + "Percentage"] + "% now / " + build[next] + "% target" + plan.hint +
        (protect ? " Estimated protection active." : "") +
        (!priced ? " Check energy and gym cost before training." : "");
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

  function setTrainAmount() {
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
      preparedTrain = { button, field, signature: reviewedPlan };
      id("buildPlanTraining").textContent = label;
      status.textContent = "Quantity set. Press " + label + " to train.";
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
    if (pending || (guided && lockEnabled && (!matches || !focused()))) {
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
  }

  const gymObserver = new MutationObserver(refreshStats);

  function bindGym() {
    const root = document.getElementById("gymroot");
    if (root === observedRoot) return;
    gymObserver.disconnect();
    clearTrainingMarks(observedRoot);
    reviewedPlan = null;
    resetTrainButton();
    observedRoot = root;
    if (root) gymObserver.observe(root, {
      childList: true, subtree: true, characterData: true,
      attributeFilter: ["disabled", "aria-disabled", "aria-label", "hidden", "inert", "max", "min", "step", "aria-selected", "data-gym-id", "data-energy-per-train"],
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
    return { ...defaultBuilds, ...storedBuilds };
  }
 
  function saveBuilds(builds) {
    const customBuilds = Object.fromEntries(
      Object.entries(builds).filter(([key]) => !(key in defaultBuilds))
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
            <hr class="page-head-delimiter">
            <div class="build-dropdown">
                <select id="buildSelector"></select>
            </div>
            <button type="button" class="form-button" id="buildPlanTraining">Plan training</button>
            <p id="buildTrainingStatus"></p>
            <span id="buildFillStatus" role="status"></span>
            <p id="happyJumpTip" hidden></p>
            <label>Happy-jump reminder <select id="jumpGuideline"><option value="standard">Standard · 400k per stat</option><option value="dvd">10★ Adult Novelties + eDVD · 800k per stat</option><option value="off">Off</option></select></label>
            <label><input type="checkbox" id="buildTrainingLock"> Lock other Train buttons</label>
            <p id="energySource" role="status"></p>
            <button type="button" id="energyConnect">Connect Torn API</button>
            <button type="button" id="energyDisconnect" hidden>Disconnect API</button>
            <p id="spreadNotice" role="status"></p>
            <div id="spreadResolve" hidden>
              <button type="button" id="spreadRecord">Confirmed successful</button>
              <button type="button" id="spreadDismiss">Did not train</button>
            </div>
            <details id="spreadPanel"><summary>Training settings &amp; session energy</summary>
              <p id="spreadContext"></p>
              <fieldset id="spreadInputs" style="border:0;min-width:0;padding:0">
              <label><input type="checkbox" id="protectGyms"> Preserve Isoyama and Frontline (always on for 30/38/27/5)</label>
              <label><input type="checkbox" id="spreadEnabled"> Use session budget</label>
              <label>Session strategy <select id="spreadStrategy">
                <option value="balanced">Balanced</option><option value="build">Build Priority</option>
                <option value="gain">Gain Priority</option></select></label>
              <p>Visible live values override manual entries. Check these after switching gyms.</p>
              <p><label>Session budget (E) <select id="spreadBudget"><option>100</option><option>150</option><option>400</option></select></label>
              <label>Available E <input type="number" min="0" id="spreadEnergy"></label>
              <label>E per train <input type="number" min="1" id="spreadCost"></label></p>
              <p>Estimated points per train at this gym (last gain ÷ number of trains)</p>
              ${statNames.map(k => `<label>${k} <input type="number" min="0" step="any" id="spreadGain-${k}"></label>`).join(" ")}
              </fieldset>
              <p id="spreadSplit"></p>
              <button type="button" id="spreadReset">New session</button>
            </details>
            <div id="statsDisplay"></div>
            <button class="add-build-button" id="showAddBuildForm">ADD BUILD</button>
            <form class="add-build-form" id="addBuildForm">
                <div class="form-row"><input type="text" id="buildName" placeholder="Build Name" required /></div>
                <div class="form-row"><input type="number" id="strengthInput" placeholder="Strength %" step="0.01" required /></div>
                <div class="form-row"><input type="number" id="defenseInput" placeholder="Defense %" step="0.01" required /></div>
                <div class="form-row"><input type="number" id="speedInput" placeholder="Speed %" step="0.01" required /></div>
                <div class="form-row"><input type="number" id="dexterityInput" placeholder="Dexterity %" step="0.01" required /></div>
                <button type="button" class="form-button" id="createBuild">CREATE</button>
                <button type="button" class="form-button discard" id="discardBuild">DISCARD</button>
            </form>
        `;
 
      gymRoot.parentElement.insertBefore(container, gymRoot.nextSibling);
 
      updateBuildDropdown(document.getElementById("buildSelector"), builds);
      setupEventListeners(builds);
    }
 
    const buildSelector = document.getElementById("buildSelector");
    container.hidden = false;
    if (gymRoot.nextElementSibling !== container) gymRoot.after(container);
    const saved = loadSelectedBuild();
    buildSelector.value = Object.hasOwn(builds, saved) ? saved : "Balanced";
 
    updateStatsDisplay(stats, buildSelector.value, builds);
  }
  function setupEventListeners(builds) {
    const buildSelector = document.getElementById("buildSelector");
 
    const redraw = () => {
      if (latestStats) updateTrainingGuide(latestStats, builds[buildSelector.value]);
    };
    restoreSession();
    id("energyConnect").addEventListener("click", event => {
      if (!event.isTrusted || pending || reading) return;
      const key = window.prompt("Enter a Torn Minimal Access key for your energy bar. Stored in Tampermonkey and sent only to api.torn.com. Cancel to leave unchanged.");
      if (!key?.trim()) return;
      if (!/^[a-zA-Z0-9]{16}$/.test(key.trim())) {
        id("spreadNotice").textContent = "Expected a 16-character Torn API key.";
        return;
      }
      invalidateEnergy();
      apiKey = key.trim();
      GM_setValue(keyName, apiKey);
      refreshStats();
      requestEnergy(false);
    });
    id("energyDisconnect").addEventListener("click", event => {
      if (!event.isTrusted || pending) return;
      invalidateEnergy();
      GM_deleteValue(keyName);
      apiKey = "";
      id("spreadEnergy").value = "";
      apiError = "";
      refreshStats();
    });
    id("buildPlanTraining").addEventListener("click", event => {
      if (!event.isTrusted || !focused() || pending || event.detail > 1) return;
      const now = performance.now();
      if (now - lastAction < 650) return;
      lastAction = now;
      if (reading) return;
      if (apiKey && (!preparedTrain || freshEnergy() == null)) {
        requestEnergy(true);
        return;
      }
      const previous = preparedTrain;
      refreshStats();
      if (!latestStats || pending) return;
      if (previous && preparedTrain === previous && recommendation && previous.signature === recommendation.signature) {
        beginAttempt(recommendation);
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
    const guideline = id("jumpGuideline");
    guideline.value = localStorage.getItem("tornHappyJumpGuideline") || "standard";
    guideline.addEventListener("change", () => {
      localStorage.setItem("tornHappyJumpGuideline", guideline.value);
      redraw();
    });
    id("spreadPanel").addEventListener("input", () => {
      saveSession();
      redraw();
    });
    id("spreadReset").addEventListener("click", () => {
      if (pending) return;
      spent = 0;
      completed = freshSession();
      id("spreadEnergy").value = "";
      id("spreadNotice").textContent = "New session. Check your available energy.";
      resetTrainButton();
      saveSession();
      redraw();
    });
    for (const key of ["spreadRecord", "spreadDismiss"]) {
      id(key).addEventListener("click", event => {
        if (!event.isTrusted || !pending?.manual) return;
        settle(key === "spreadRecord");
        refreshStats();
      });
    }

    const toggle = document.getElementById("buildTrainingLock");
    toggle.checked = lockEnabled;
    toggle.addEventListener("change", () => {
      lockEnabled = toggle.checked;
      localStorage.setItem(lockKey, lockEnabled ? "on" : "off");
      if (latestStats) updateTrainingGuide(latestStats, builds[buildSelector.value]);
    });

    buildSelector.addEventListener("change", (e) => {
      saveSelectedBuild(e.target.value);
      if (latestStats) updateStatsDisplay(latestStats, e.target.value, builds);
    });
 
    document
      .getElementById("showAddBuildForm")
      .addEventListener("click", () => {
        document.getElementById("addBuildForm").classList.add("visible");
      });
 
    document.getElementById("createBuild").addEventListener("click", () => {
      const newBuild = {
        strength: parseFloat(document.getElementById("strengthInput").value),
        defense: parseFloat(document.getElementById("defenseInput").value),
        speed: parseFloat(document.getElementById("speedInput").value),
        dexterity: parseFloat(document.getElementById("dexterityInput").value),
      };
 
      const buildName = document.getElementById("buildName").value.trim();
      const totalPercentage = Object.values(newBuild).reduce(
        (sum, val) => sum + val,
        0
      );
 
      if (!buildName) {
        alert("Your new build must have a name");
        return;
      }
 
      if (totalPercentage !== 100) {
        alert("The total percentage of all stats must equal 100%.");
        return;
      }
 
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
    selector.replaceChildren(...Object.keys(builds).map(name => new Option(name, name)));
  }
 
  function updateStatsDisplay(stats, build, builds) {
    const targetStats = builds[build];
    updateTrainingGuide(stats, targetStats);
    const statsDisplay = document.getElementById("statsDisplay");
 
    const rows = [
      createStatRow(
        "Strength",
        stats.strength,
        stats.strengthPercentage,
        targetStats.strength
      ),
      createStatRow(
        "Defense",
        stats.defense,
        stats.defensePercentage,
        targetStats.defense
      ),
      createStatRow(
        "Speed",
        stats.speed,
        stats.speedPercentage,
        targetStats.speed
      ),
      createStatRow(
        "Dexterity",
        stats.dexterity,
        stats.dexterityPercentage,
        targetStats.dexterity
      ),
    ];
 
    statsDisplay.innerHTML = rows.join("");
    statsDisplay.innerHTML += `<p>Total: <span>${stats.total}</span></p>`;
  }
 
  function createStatRow(
    statName,
    statValue,
    currentPercentage,
    targetPercentage
  ) {
    const current = parseFloat(currentPercentage);
    let rowClass = "";
    //let message = "";
 
    if (current < targetPercentage - tolerance) {
      rowClass = "low";
      //message = "Increase this stat to meet the target.";
    } else if (current > targetPercentage + tolerance) {
      rowClass = "high";
      //message = "This stat is above the target. Focus on other stats.";
    }
 
    return `
      <div class="stat-row ${rowClass}">
        <p>${statName}: <span>${statValue} (${currentPercentage}%)</span> | Target: <span>${targetPercentage}% ± ${tolerance}</span></p>
      </div>
    `;
  }
 
  function resume() {
    if (!focused()) {
      invalidateEnergy();
      return;
    }
    bindGym();
    refreshStats();
  }
  window.addEventListener("focus", resume);
  window.addEventListener("blur", () => invalidateEnergy());
  document.addEventListener("visibilitychange", resume);
  document.addEventListener("input", event => {
    if (focused() && event.isTrusted && observedRoot?.contains(event.target)) refreshStats();
  }, true);
  new MutationObserver(records => {
    if (!focused()) return;
    if (observedRoot !== document.getElementById("gymroot")) bindGym();
    else if (pending && records.some(r => !id("statsContainer")?.contains(r.target) &&
        !observedRoot?.contains(r.target))) {
      if (currentEnergy() !== pending.live) refreshStats();
    }
  }).observe(document.documentElement, { childList: true, subtree: true, characterData: true,
    attributeFilter: ["aria-valuenow", "data-energy-current"] });
  if (focused()) bindGym();
})();
