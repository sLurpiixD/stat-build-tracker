// ==UserScript==
// @name         Torn Battle Stat Builds
// @namespace    http://tampermonkey.net/
// @version      0.0.11
// @description  Display current stats and target percentages based on build selection in Torn, with custom builds, storage, and conditional highlighting.
// @author       kernel_panic [3572165]
// @match        https://www.torn.com/gym.php*
// @updateURL    https://raw.githubusercontent.com/sLurpiixD/stat-build-tracker/main/stat-build-tracker.user.js
// @downloadURL  https://raw.githubusercontent.com/sLurpiixD/stat-build-tracker/main/stat-build-tracker.user.js
// @icon         https://www.torn.com/favicon.ico
// @grant        GM_addStyle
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
  select {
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
 
  body {
      overflow-x: hidden;
  }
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

  function allocateSession(names, gains, build, shares, done, trains) {
    const gap = k => build[k] - shares[k];
    const ranked = [...names].sort((a, b) => gains[b] - gains[a] || gap(b) - gap(a));
    const counts = Object.fromEntries(ranked.map(k => [k, 0]));
    const leader = ranked[0];
    const amount = k => done[k] + counts[k];
    const weight = k => gains[k] / gains[leader] * Math.max(1, build[k] + gap(k));
    for (let i = 0; i < trains; i++) {
      const fresh = ranked.find(k => amount(k) === 0);
      let pick = fresh || ranked.reduce((a, b) =>
        weight(b) / (1 + amount(b)) > weight(a) / (1 + amount(a)) ? b : a);
      if (pick !== leader && amount(pick) + 1 >= amount(leader)) {
        // Preserve a strict lead when possible, with a 1/1 split for a two-train session.
        const needLead = !fresh || (i === trains - 1 && ranked.some(k => k !== leader && amount(k) > 0));
        if (needLead) pick = leader;
      }
      counts[pick]++;
    }
    return counts;
  }

  function safeBatch(v, stat, gain, count) {
    const iso = x => x.defense >= 1.25 * Math.max(x.strength, x.speed, x.dexterity);
    const frontline = x => x.strength + x.speed >= 1.25 * (x.defense + x.dexterity);
    while (count > 0) {
      const after = { ...v, [stat]: v[stat] + count * gain };
      if ((!iso(v) || iso(after)) && (!frontline(v) || frontline(after))) break;
      count--;
    }
    return count;
  }

  const id = name => document.getElementById(name);
  const freshSession = () => Object.fromEntries(statNames.map(k => [k, 0]));
  let completed = freshSession();
  let spent = 0;

  function sessionPlan(stats, build, available) {
    const budget = Number(id("spreadBudget").value);
    const cost = id("spreadCost").valueAsNumber;
    const energy = id("spreadEnergy").valueAsNumber;
    const remaining = Math.max(0, budget - spent);
    const split = id("spreadSplit");
    split.textContent = remaining + " E left in the session.";
    if (!Number.isInteger(cost) || cost < 1 || !Number.isSafeInteger(energy) || energy < 0)
      return { message: "Enter your available E and the active gym’s energy cost per train." };
    const slots = Math.floor(Math.min(remaining, energy) / cost);
    if (!slots) return { message: "No whole train fits the remaining energy." };
    const names = statNames.filter(k => available.has(k) && build[k] > 0);
    if (!names.length) return { message: "Waiting for a trainable stat with a positive target." };
    const gains = Object.fromEntries(names.map(k => [k, id("spreadGain-" + k).valueAsNumber]));
    if (names.some(k => !Number.isFinite(gains[k]) || gains[k] <= 0))
      return { message: "Enter estimated points per train for each available target stat." };
    const counts = allocateSession(names, gains, build, stats.shares, completed, slots);
    split.textContent += " Estimated split: " + names.filter(k => counts[k]).map(k =>
      k + " ×" + counts[k] + " (" + counts[k] * cost + " E)").join(" · ");
    const priority = names.sort((a,b) => (build[b] - stats.shares[b]) - (build[a] - stats.shares[a]) || gains[b] - gains[a]);
    const protect = id("buildSelector").value === "Isoyama + Frontline (30/38/27/5)";
    for (const stat of priority) {
      const batch = protect ? safeBatch(stats.values, stat, gains[stat], counts[stat]) : counts[stat];
      if (batch) return { stat, batch, message: "Train " + stat + " ×" + batch + " (" + batch * cost + " E)"
        + (batch < counts[stat] ? " · reduced to preserve a specialist gym cutoff." : "") };
    }
    return { message: "No estimated batch preserves the specialist gym cutoffs." };
  }

  function happyJumpTip(stat, values, mode) {
    const cutoff = mode === "dvd" ? 800000 : 400000;
    if (mode === "off" || !stat || !(values[stat] >= cutoff)) return "";
    const name = stat[0].toUpperCase() + stat.slice(1);
    return name + " has reached the " + cutoff.toLocaleString("en-US") +
      " per-stat guideline. Prefer regular training over stacking energy for a happy jump.";
  }

  // Use a short cycle so the next gym update can steer training toward the build again.
  function buildBatch(next, build, shares, available, maxTrains) {
    const slots = Number.isSafeInteger(maxTrains) ? Math.max(0, Math.min(10, maxTrains)) : 10;
    if (!slots) return 0;
    const weight = stat => Math.max(0, 2 * build[stat] - shares[stat]);
    const totalWeight = [...available].filter(stat => build[stat] > 0)
      .reduce((sum, stat) => sum + weight(stat), 0);
    return totalWeight ? Math.max(1, Math.round(slots * weight(next) / totalWeight)) : 1;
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

  function updateTrainingGuide(stats, build, review = false) {
    const buttons = new Map();
    for (const button of observedRoot.querySelectorAll("button")) {
      const stat = trainButtonStat(button);
      if (stat) buttons.set(button, stat);
    }

    const available = new Set();
    for (const [button, stat] of buttons) {
      if (button.getClientRects().length && !button.matches(":disabled, [aria-disabled='true']") && !button.closest("[hidden], [inert]")) {
        available.add(stat);
      }
    }

    let next = null;
    let largestGap = -Infinity;
    for (const stat of statNames) {
      if (!available.has(stat) || !(build[stat] > 0)) continue;
      const gap = build[stat] - stats.shares[stat];
      if (gap > largestGap) {
        next = stat;
        largestGap = gap;
      }
    }

    const plan = id("spreadEnabled").checked ? sessionPlan(stats, build, available) : null;
    if (plan) next = plan.stat;
    const candidates = [...buttons].filter(([button, stat]) =>
      stat === next && button.getClientRects().length && !button.matches(":disabled, [aria-disabled='true']"));
    const field = candidates.length === 1 ? quantityField(candidates[0][0]) : null;
    const batch = plan ? plan.batch : next && buildBatch(next, build, stats.shares, available, field?.max?.trim() ? Number(field.max) : NaN);
    const signature = JSON.stringify([id("buildSelector").value, !!plan, next, batch, stats.values]);
    if (review) {
      reviewedPlan = next && batch ? signature : null;
      id("buildFillStatus").textContent = "";
    }
    if (reviewedPlan !== signature) reviewedPlan = null;
    if (preparedTrain && (preparedTrain.signature !== reviewedPlan ||
        preparedTrain.button !== candidates[0]?.[0] || candidates.length !== 1 ||
        preparedTrain.field !== field || field.value !== String(batch))) resetTrainButton();
    const ready = reviewedPlan !== null;
    clearTrainingMarks(observedRoot);
    for (const [button, stat] of buttons) {
      if (ready && stat === next) {
        button.dataset.buildTraining = "next";
        if (batch) button.dataset.buildBatch = batch;
      }
      else if (ready && lockEnabled && next) button.dataset.buildTraining = "locked";
    }
    if (!ready && !review) id("buildFillStatus").textContent = "";
    const tip = id("happyJumpTip");
    tip.textContent = happyJumpTip(next, stats.values, id("jumpGuideline").value);
    tip.hidden = !tip.textContent;
    const status = document.getElementById("buildTrainingStatus");
    if (!ready && !review) status.textContent = "Click Plan training to check your selected build.";
    else if (plan) status.textContent = plan.message;
    else if (next && !batch) status.textContent = "No whole train is available.";
    else if (next) {
      const name = next[0].toUpperCase() + next.slice(1);
      status.textContent = "Train " + name + " ×" + batch + " · " + stats[next + "Percentage"] + "% now / " + build[next] + "% target";
    } else {
      status.textContent = "No enabled Train button was found for a stat in your build. Check which stats your current gym offers and your available energy.";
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
    if (field.value === String(quantity) && field.isConnected && button.isConnected) {
      preparedTrain = { button, field, signature: reviewedPlan };
      id("buildPlanTraining").textContent = label;
      status.textContent = "Quantity set. Press " + label + " to train.";
    } else {
      status.textContent = "Check the quantity in Torn before training.";
    }
  }

  function guardTraining(event) {
    const button = event.type === "submit" ? event.submitter : event.target.closest?.("button");
    if (button === preparedTrain?.button && preparedTrain) resetTrainButton();
    if (button?.dataset.buildBatch && observedRoot?.contains(button) && id("spreadEnabled").checked) {
      id("spreadStat").value = trainButtonStat(button);
      const field = quantityField(button);
      id("spreadQty").value = field ? field.value : button.dataset.buildBatch;
    }
    if (button?.dataset.buildTraining === "locked" && observedRoot?.contains(button)) {
      event.preventDefault();
      event.stopImmediatePropagation();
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
    const stats = observedRoot && readGymStats(observedRoot);
    if (!stats) {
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
      attributeFilter: ["disabled", "aria-disabled", "aria-label", "hidden", "inert"],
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
            <details id="spreadPanel"><summary>Session energy planner</summary>
              <label><input type="checkbox" id="spreadEnabled"> Use gain-weighted spread</label>
              <p><label>Session budget (E) <select id="spreadBudget"><option>100</option><option>150</option><option>400</option></select></label>
              <label>Available E <input type="number" min="0" id="spreadEnergy"></label>
              <label>E per train <input type="number" min="1" id="spreadCost"></label></p>
              <p>Estimated points per train at this gym (last gain ÷ number of trains)</p>
              ${statNames.map(k => `<label>${k} <input type="number" min="0" step="any" id="spreadGain-${k}"></label>`).join(" ")}
              <p id="spreadSplit"></p>
              <p>After a successful train, record the actual batch.</p>
              <select id="spreadStat" aria-label="Stat trained">${statNames.map(k => `<option>${k}</option>`).join("")}</select>
              <input type="number" min="1" step="1" id="spreadQty" aria-label="Completed trains">
              <button type="button" id="spreadRecord">Record batch</button>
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
    id("buildPlanTraining").addEventListener("click", event => {
      if (!event.isTrusted) return;
      const previous = preparedTrain;
      refreshStats();
      if (previous && preparedTrain === previous && latestStats && reviewedPlan === previous.signature) {
        resetTrainButton();
        previous.button.click();
        return;
      }
      if (latestStats) updateTrainingGuide(latestStats, builds[buildSelector.value], true);
      if (latestStats && reviewedPlan) setTrainAmount();
    });
    const guideline = id("jumpGuideline");
    guideline.value = localStorage.getItem("tornHappyJumpGuideline") || "standard";
    guideline.addEventListener("change", () => {
      localStorage.setItem("tornHappyJumpGuideline", guideline.value);
      redraw();
    });
    id("spreadPanel").addEventListener("input", redraw);
    id("spreadReset").addEventListener("click", () => {
      spent = 0;
      completed = freshSession();
      id("spreadEnergy").value = "";
      id("spreadQty").value = "";
      redraw();
    });
    id("spreadRecord").addEventListener("click", () => {
      const qty = id("spreadQty").valueAsNumber;
      const cost = id("spreadCost").valueAsNumber;
      const energy = id("spreadEnergy").valueAsNumber;
      if (![qty, cost, energy].every(Number.isSafeInteger) || qty < 1 || cost < 1 || qty * cost > energy) {
        alert("Check the actual quantity, energy per train and available energy before recording.");
        return;
      }
      completed[id("spreadStat").value] += qty;
      spent += qty * cost;
      id("spreadEnergy").value = energy - qty * cost;
      id("spreadQty").value = "";
      redraw();
    });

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
 
  new MutationObserver(bindGym).observe(document.documentElement, { childList: true, subtree: true });
  bindGym();
})();
