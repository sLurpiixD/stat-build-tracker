// Run with node tests/tracker.cjs. No network, dependencies or game account.
const source = require("node:fs").readFileSync(require("node:path").join(__dirname, "../stat-build-tracker.user.js"), "utf8");
function check(ok, message) { if (!ok) throw Error(message); }
const names = ["strength", "defense", "speed", "dexterity"];
const stats = (...values) => Object.fromEntries(names.map((k,i) => [k, values[i] ?? values[0]]));
const values = stats(30000,38000,27000,5000);
const build = stats(30,38,27,5);
const plan = new Function("statNames", source.slice(source.indexOf("  // Planner:"), source.indexOf("  // End planner")) +
  "return planTraining;")(names);
const run = overrides => plan({ values, build, limits: stats(40), gains: stats(200),
  slots: 10, protect: true, ...overrides });
check(run({}).counts.strength <= 2, "Isoyama cap");
check(run({values: stats(3000,3751,2502,650), limits: stats(1,0,1,0),
  slots: 1, gains: stats(10,0,9,0)}).stat === "speed", "reallocate unsafe slot");
check(!run({gains: stats(NaN)}).stat, "unknown gains");
check(run({values: stats(30000,41000,27000,5000)}).stat === "strength", "Rock Salt");
check(run({values: stats(30000,38000,27000,4000)}).stat === "dexterity", "Dex deficit");
check(!run({slots:0}).stat, "no affordable trains");
check(run({slots:40, gains:stats(1)}).batch > run({slots:10, gains:stats(1)}).batch, "available energy scaling");
check(run({gains:stats(100,100,100,101)}).counts.dexterity <= 1, "small gain advantage");
for (let slots = 1; slots <= 40; slots++) {
  const gains = stats(33,47,101,210);
  const {counts} = run({slots,gains});
  check(Object.values(counts).reduce((a,b)=>a+b,0) <= slots, "over budget");
  const v = {...values};
  for (const k of Object.keys(counts)) {
    v[k] += counts[k]*gains[k];
    check(v.defense >= 1.25*Math.max(v.strength,v.speed,v.dexterity), "Isoyama");
    check(v.strength+v.speed >= 1.25*(v.defense+v.dexterity), "Frontline");
  }
}
console.log("Planner checks passed");

// Minimal browser fixture. Execute the distributed userscript including its event handlers.
const store = new Map();
const storage = { getItem:k=>store.get(k) ?? null, setItem:(k,v)=>store.set(k,v), removeItem:k=>store.delete(k) };
storage.setItem("selectedBuild","Isoyama + Frontline (30/38/27/5)");
let time = 0, submissions = 0, focus = true;
class Element {
  constructor() {
    this.dataset = {};
    this.listeners = {};
    this.textContent = "";
    this.isConnected = true;
    this.value = "";
  }
  get value() { return this._v; }
  set value(v) { this._v = String(v); }
  get valueAsNumber() { return this.value === "" ? NaN : Number(this.value); }
  getClientRects() { return [1]; }
  matches() { return false; }
  closest(sel) { return sel === "button" ? this : null; }
  getAttribute(key) { return this[key] ?? ""; }
  removeAttribute(key) { delete this.dataset[key === "data-build-batch" ? "buildBatch" : "buildTraining"]; }
  addEventListener(type, fn) { this.listeners[type] = fn; }
  dispatchEvent() {}
  replaceChildren() {}
  querySelector() { return null; }
}
function browser(gymId="apollo", extras={}) {
  const ids = {}, root = ids.gymroot = new Element();
  const doc = new Element();
  doc.getElementById = k => ids[k];
  doc.hasFocus = () => focus;
  doc.createElement = () => new Element();
  const energy = new Element();
  energy["data-energy-current"] = "100";
  doc.querySelectorAll = () => [energy];
  root.dataset = {gymId,energyPerTrain:"10"};
  root.parentElement = {insertBefore(panel) {
    root.nextElementSibling = ids.statsContainer = panel;
    for (const [,tag,key] of panel.innerHTML.matchAll(/<([^<>]*?)id="([^"]+)"/g)) {
      check(!ids[key],"duplicate id " + key);
      ids[key] = new Element();
      if (tag.includes('type="checkbox"')) ids[key].type = "checkbox";
    }
  }};
  const items = names.map(k => Object.assign(new Element(),{className:k,textContent:k+" "+values[k]}));
  const fields = names.map(()=>Object.assign(new Element(),{max:"10",min:"1",value:"1"}));
  const buttons = names.map((k,i)=>{
    const button = new Element();
    button["aria-label"] = "Train "+k;
    button.parentElement = {querySelectorAll:q=>q==="button"?[button]:[fields[i]]};
    button.click = (isTrusted=false) => {
      let blocked = false;
      doc.listeners.click({target:button,isTrusted,type:"click",preventDefault(){blocked=true;},stopImmediatePropagation(){}});
      if (!blocked) submissions++;
    };
    return button;
  });
  root.contains = b => buttons.includes(b);
  root.querySelectorAll = q => q==="li"?items:q==="button"?buttons:
    buttons.filter(b=>q.includes("next")?b.dataset.buildTraining==="next":b.dataset.buildTraining);
  const env = {document:doc,window:new Element(),HTMLInputElement:Element,Option:Element,Event:Element,
    MutationObserver:class { observe(){} disconnect(){} },GM_addStyle(){},localStorage:storage,
    sessionStorage:storage,performance:{now:()=>time},setTimeout(){},clearTimeout(){}, GM_getValue:()=>"", ...extras};
  new Function(...Object.keys(env), source)(...Object.values(env));
  const press = (dt=800, isTrusted=true) => {
    time+=dt;
    ids.buildPlanTraining.listeners.click({isTrusted,detail:1});
  };
  return {ids,buttons,fields,energy,items,root,press,refresh:env.window.listeners.focus};
}
let {ids,buttons,fields,energy,items,root,press,refresh} = browser();
press();
check(!ids.spreadPanel && !ids.spreadReset && !source.includes("Enter estimated points"),"no session chores");
check(ids.buildPlanTraining.textContent.startsWith("Train "),"automatic page-only plan");
press(100);
press(800,false);
check(!submissions,"rapid or synthetic click");
fields.forEach(f=>f.max="1");
press();
check(!submissions && ids.buildPlanTraining.textContent.endsWith("×1"),"changed maximum");
root.dataset.gymId="other";
press();
check(!submissions,"gym switch");
energy["data-energy-current"]="90";
press();
check(!submissions,"stale energy");
const chosen=buttons.findIndex(b=>b.dataset.buildTraining==="next");
focus=false;
press();
focus=true;
press();
check(submissions===1 && ids.buildPlanTraining.disabled,"one manual submission");
press();
buttons[1].click();
check(submissions===1,"pending lock");
items[chosen].textContent=names[chosen]+" "+(values[names[chosen]]+20);
refresh();
check(ids.buildPlanTraining.disabled,"wait for energy update");
energy["data-energy-current"]="80";
refresh();
refresh();
check(!ids.buildPlanTraining.disabled && ids.resultNotice.textContent.includes("+20"), "automatic result");
energy["data-energy-current"]="400";
press();
press();
check(submissions===2,"next batch without reset");
time+=16000;
refresh();
check(!ids.buildPlanTraining.disabled && ids.resultNotice.textContent.includes("uncertain"),"recover after timeout");
console.log("Training workflow checks passed");

store.clear();
let request, calls=0;
const fakeKey="TESTONLY00000000";
const api=browser("apollo", {
  GM_getValue:()=>fakeKey, GM_xmlhttpRequest:r=>{request=r; calls++;},
  GM_deleteValue(){}, GM_setValue(){}
});
const answer = current => request.onload({status:200,responseText:JSON.stringify({bars:{energy:{current},happy:{current:5000}},gym:{name:"Apollo Gym"}})});
const prior=submissions;
api.energy["data-energy-current"]="";
delete api.root.dataset.energyPerTrain;
api.press();
api.press();
check(calls===1 && request.url.startsWith("https://api.torn.com/v2/user?selections=bars,gym&") &&
  !request.url.includes(fakeKey) && request.headers.Authorization==="ApiKey "+fakeKey,"API scope");
answer(0);
check(api.ids.energySource.textContent.startsWith("0 E") && !api.ids.buildPlanTraining.disabled,"zero energy");
api.press();
request.onerror();
check(api.ids.energySource.textContent.includes("failed"),"API error");
api.press();
answer(10);
check(api.fields[3].value==="1" && api.ids.buildPlanTraining.textContent.includes("Dexterity") && api.ids.energySource.textContent.includes("10 E"),"API budget");
api.press(16000);
check(submissions===prior && calls===4,"expired snapshot needs refresh");
answer(20);
api.press();
check(submissions===prior+1 && calls===4,"two presses, one request");
api.items[3].textContent="dexterity 5010";
api.refresh();
check(!api.ids.buildPlanTraining.disabled,"API snapshot never used to confirm spending");
api.press();
api.ids.energyDisconnect.listeners.click({isTrusted:true});
answer(80);
check(!api.ids.energySource.textContent.includes("80 E") && !JSON.stringify([...store]).includes(fakeKey),"discard old response and isolate key");
console.log("API fixture checks passed");

storage.setItem("selectedBuild","Isoyama + Frontline (30/38/27/5)");
const guided=browser("",{GM_getValue:()=>fakeKey,GM_xmlhttpRequest:r=>{request=r;}});
delete guided.root.dataset.energyPerTrain;
guided.energy["data-energy-current"]="";
guided.fields.forEach(f=>f.max="");
const first=submissions;
guided.press();
answer(100);
check(guided.fields[1].value==="3" && guided.ids.buildTrainingStatus.textContent.includes("Train defense") && guided.ids.buildTrainingStatus.textContent.includes("estimated +"),"automatic protected plan");
guided.press();
check(submissions===first+1,"first two presses");
guided.items[1].textContent="defense 38100";
guided.refresh();
guided.press();
answer(400);
check(guided.ids.buildPlanTraining.textContent.startsWith("Train ") &&
  guided.ids.energySource.textContent.includes("400 E"),"refill without setup");
guided.press();
check(submissions===first+2,"second two presses");
time+=16000;
guided.refresh();
guided.press();
request.onload({status:200,responseText:JSON.stringify({bars:{energy:{current:150},happy:{current:5000}},gym:{name:"Frontline Fitness"}})});
check(guided.ids.energySource.textContent.includes("25 E/train") &&
  ["Strength","Speed"].some(k=>guided.ids.buildPlanTraining.textContent.includes(k)),"specialist gym automatically detected");
console.log("Selected-build API flow passed");

let prompts = 0;
const setup = browser("apollo", {window:{listeners:{},addEventListener(){},prompt(){prompts++;return null;}}});
const controls = setup.ids;
controls.energyConnect.listeners.click({isTrusted:true});
check(controls.trackerTerms.hidden === false && !prompts, "show API terms before asking for a key");
controls.trackerEnterKey.listeners.click({isTrusted:false});
check(!prompts, "ignore scripted key prompt");
controls.trackerEnterKey.listeners.click({isTrusted:true});
check(prompts === 1, "manual key entry");
controls.trackerCancelKey.listeners.click();
controls.trackerEnterKey.listeners.click({isTrusted:true});
check(controls.trackerTerms.hidden && prompts === 1, "cancel hides terms and blocks entry");
console.log("API disclosure checks passed");

const jobPlan = new Function("statNames", source.slice(source.indexOf("  // Planner:"), source.indexOf("  // End planner")) +
  "return jobPlan;")(names);
const dual = stats(29,37,27,7);
const checkJP = (v, k, rate=1, points=500000, reserve=0, protect=true) =>
  jobPlan(v, dual, k, protect, points, rate, reserve);
const recovering = stats(600,780,550,260);
const exact = stats(2900000,3700000,2700000,700000);
names.forEach((k,i) => {
  check(checkJP(exact,k).max === [60000,80000,260000,80000][i], k+" cap");
  check(checkJP(exact,k).suggested === 0, "exact target");
  check(checkJP(recovering,k).max === [24,0,74,0][i], k+" recovery");
});
check(checkJP(recovering,"defense",1,50,10,false).suggested > 0, "target only");
check(checkJP(recovering,"strength",1.5,50,10).suggested === 14, "fractional with reserve");
check(checkJP(recovering,"speed",1,3).suggested === 3, "available points");
check(!checkJP(exact,"defense",0).after && !checkJP(exact,"speed",1,2.5).after, "invalid input");
const beforeJP = submissions;
const jp = browser().ids;
jp.jpSource.value = "mine";
jp.jpReserve.value = 10;
jp.jpPanel.listeners.input({target:jp.jpPoints});
check(jp.jpReport.textContent.includes("Rough estimate"), "known gym estimate");
jp.jpRate.value = 100;
jp.jpPoints.value = 100;
const editJP = target => jp.jpPanel.listeners.input({target});
editJP(jp.jpRate);
check(jp.jpReport.textContent.includes("If spending all"), "spend-all preview");
jp.jpSource.value = "tv";
editJP({id:"jpSource"});
check(jp.jpRate.value === "" && jp.jpReport.textContent.includes("dexterity ·"), "random stat preview");
jp.skipOverTarget.checked = true;
jp.skipOverTarget.listeners.change();
check(submissions === beforeJP && jp.jpFixed.hidden, "preview stays local");
const onlyHigh = browser();
onlyHigh.fields.forEach((f,i) => f.max = i === 1 ? "10" : "0");
onlyHigh.ids.buildSelector.value = "Balanced";
onlyHigh.ids.skipOverTarget.checked = true;
onlyHigh.ids.skipOverTarget.listeners.change();
check(!onlyHigh.ids.buildTrainingStatus.textContent.startsWith("Train defense"), "skip available above-target stat");
onlyHigh.ids.skipOverTarget.checked = false;
onlyHigh.ids.skipOverTarget.listeners.change();
check(onlyHigh.ids.buildTrainingStatus.textContent.startsWith("Train defense"), "allow above-target stat when off");
console.log("Job point checks passed");

const behindIso = stats(400,500,700,100);
const catchUp = checkJP(behindIso,"strength",1,500,10);
check(catchUp.max === 300 && catchUp.suggested === 117, "catch up to the leading stat without widening the Isoyama gap");
check(checkJP(behindIso,"speed").max === 0, "do not increase the leading stat during recovery");
const threshold = browser("George's");
threshold.items.forEach((item,i) => item.textContent = names[i]+" "+[39000000,50000000,39000000,8000000][i]);
threshold.ids.jpSource.value="mine";
threshold.ids.jpReserve.value=10;
threshold.ids.jpPoints.value=100;
threshold.refresh();
check(threshold.ids.jpReport.textContent.includes("above 50M") &&
  !threshold.ids.jpReport.textContent.includes("Suggested:"), "fallback stops at 50M");
threshold.ids.jpRate.value=5000;
threshold.refresh();
check(threshold.ids.jpReport.textContent.includes("Suggested:"), "observed rate allowed past 50M");
console.log("JP recovery and model boundary checks passed");

const {validBuild, dualBuild, baseGain} = new Function("statNames",
  source.slice(source.indexOf("  // Planner:"), source.indexOf("  // End planner")) +
  "return {validBuild, dualBuild, baseGain};")(names);
const boundary = stats(28.44,35.55,28,8.01);
check(validBuild(boundary) && dualBuild(boundary), "exact decimal dual ratio");
check(validBuild(stats(29.05,37.1,27.2,6.65)), "decimal sum");
check(!validBuild(stats(110,-10,0,0)) && !validBuild(stats(33.333,33.333,33.334,0)), "invalid percentages");
check(jobPlan(stats(28000,35000,27500,8100),boundary,"strength",dualBuild(boundary),10,8.05,10).suggested===0,"boundary guard");
check(jobPlan(stats(29195,37500,27000,6000),build,"strength",true,100,8.05,0).suggested===100,"805 / 8.05");
check(jobPlan(stats(29195,37500,27000,6000),build,"strength",true,100,8.050001,0).suggested===99,"over boundary");
const growth = x => baseGain(x,5000,7.3,10);
check(growth(5e7+1)>growth(5e7) && growth(1e9)>growth(5e7) &&
  growth(1e9)<growth(5e7)*1.5 && growth(1e10)>growth(1e9),"diminishing growth");
check(run({values:stats(2497,2501,2501,2501),build:stats(25),limits:stats(15),slots:15,
  gains:stats(25.07),skipAbove:true}).batch===1, "stop when target is reached");
console.log("Precision and projected gain checks passed");

store.clear();
let confirmedDelete=false, promptCount=0, alerts=0;
const ui = browser("Apollo Gym", {
  window:{listeners:{},addEventListener(k,fn){this.listeners[k]=fn;},
    confirm(){promptCount++;return confirmedDelete;}},
  alert(){alerts++}
});
const controls2 = ui.ids;
controls2.addBuildForm.reset=()=>{};
controls2.addBuildForm.classList={remove(){}};
function create(name, values) {
  controls2.buildName.value=name;
  names.forEach((k,i)=>controls2[k+"Input"].value=values[i]);
  controls2.createBuild.listeners.click();
}
const remove = () => controls2.deleteBuild.listeners.click({isTrusted:true});
remove();
check(!promptCount && controls2.deleteBuild.hidden,"preset protected");
create(" balanced ",[30,38,27,5]);
create("Invalid",[110,-10,0,0]);
create("Valid",[29.05,37.1,27.2,6.65]);
create("VALID",[25,25,25,25]);
check(alerts===3 && controls2.buildSelector.value==="Valid" && !controls2.deleteBuild.hidden,"custom validation");
create("Other",[30,38,27,5]);
ui.press();
check(controls2.buildPlanTraining.textContent.startsWith("Train "),"prepared before deletion");
remove();
check(promptCount===1 && controls2.buildSelector.value==="Other","cancel deletion");
confirmedDelete=true;
remove();
const savedBuilds=JSON.parse(storage.getItem("tornCustomBuilds"));
check(!savedBuilds.Other && savedBuilds.Valid && controls2.buildSelector.value==="Balanced" &&
  controls2.deleteBuild.hidden && controls2.buildPlanTraining.textContent==="Plan training","delete one and disarm");
check(browser().ids.buildSelector.value==="Balanced","saved fallback");
const prev=submissions;
ui.press();
check(submissions===prev,"no stale submission after deletion");
console.log("Custom build lifecycle passed");

store.clear();
let fetchRequest;
const live=browser("17",{GM_getValue:()=>fakeKey,GM_xmlhttpRequest:r=>fetchRequest=r});
function reply(e) {
  fetchRequest.onload({status:200,responseText:JSON.stringify({
    bars:{energy:{current:e},happy:{current:5000}},gym:{id:17,name:"Apollo Gym"}})});
}
live.energy["data-energy-current"]="10";
live.fields.forEach((f,i)=>f.max=i===0?"100":"0");
live.press();reply(150);
check(live.ids.buildTrainingStatus.textContent.includes("Energy differs") &&
  !live.ids.buildPlanTraining.textContent.startsWith("Train "),"energy conflict blocks");
live.press();
live.root.dataset.gymId="28";
reply(10);
check(live.ids.energySource.textContent.includes("Gym changed"),"gym switched mid-request");
live.press();reply(10);
check(live.ids.buildTrainingStatus.textContent.includes("Gym changed"),"stale API gym ID");
live.root.dataset.gymId="17";
live.press();reply(10);
live.energy["data-energy-current"]="0";
live.press();
check(submissions===prev,"changed energy before confirm");
reply(0);
live.energy["data-energy-current"]="10";
live.press();reply(10);
live.press();
check(submissions===prev+1,"fresh reviewed batch");
live.items[0].textContent="strength 30045";
live.refresh();
check(live.ids.buildPlanTraining.disabled,"stat change alone cannot confirm visible energy");
live.energy["data-energy-current"]="0";
live.refresh();
check(!live.ids.buildPlanTraining.disabled && live.ids.resultNotice.textContent.includes("+45"),"matching energy confirms");
console.log("Energy and gym conflict checks passed");

const presets = new Function(source.slice(source.indexOf("  const defaultBuilds"), source.indexOf("  const statNames")) +
  "return defaultBuilds;")();
check(Object.values(presets).every(validBuild), "every preset totals 100%");

const styles = source.slice(source.indexOf("GM_addStyle("), source.indexOf("(function ()"));
check(!styles.includes("data-build-batch"), "native buttons have no extra quantity label");
const layout = browser("Apollo Gym");
check(layout.ids.statsDisplay.innerHTML.includes("Gap (pp)") &&
  layout.ids.statsDisplay.innerHTML.match(/scope="row"/g).length === 4, "four aligned stat comparisons");
check(layout.ids.sbSettings && layout.ids.jpPanel && layout.ids.sbTotal.innerHTML.includes("100,000"),"planner layout");
check(layout.ids.statsContainer.innerHTML.indexOf('id="buildPlanTraining"') <
  layout.ids.statsContainer.innerHTML.indexOf('id="sbSettings"'), "main action outside settings");
console.log("Panel layout checks passed");

const { factionBonuses, manualBonuses, energyShares } = new Function("statNames",
  source.slice(source.indexOf("  // Planner:"), source.indexOf("  // End planner")) +
  "return { factionBonuses, manualBonuses, energyShares };")(names);
check(!manualBonuses("10/20/30/5") && !manualBonuses("10/5") &&
  manualBonuses("5 / 20 / 0 / 9").defense === 20, "validate manual Steadfast");
const lines = ["Increases strength gym gains by 5%", "+20% to defence gym gains",
  "Speed training increases gym gains by 10%", "Gain 15% passive dexterity", null];
const parsed = factionBonuses(lines);
check(parsed.strength===5 && parsed.defense===20 && parsed.speed===10 &&
  !parsed.dexterity && !factionBonuses({}) && !factionBonuses([]), "only faction training bonuses");
const weights = energyShares(stats(10000), stats(25), names, stats(10,20,10,10), 20, 10, {});
check(weights.strength === 2*weights.defense, "twice the gain requires half the energy");
const neutral = {values:stats(100000),build:stats(25),limits:stats(20),gains:stats(20),
  slots:12,protect:false,cost:10,steadfast:stats(0,20,0,0)};
check(plan(neutral).stat==="defense", "high Steadfast first");
check(plan({...neutral,spent:stats(0,100,0,0)}).stat!=="defense", "account for previous batch");
check(plan({...neutral,steadfast:{},happy:20000,normal:stats(19,19,12,19)}).stat==="speed",
  "prefer larger relative benefit from a happy jump");
check(plan({...neutral,values:stats(100000,120000,100000,100000),skipAbove:true}).stat!=="defense",
  "no bonus bypass for above-target stats");
check(plan({...neutral,build:stats(40,0,30,30)}).counts.defense===undefined,"zero target excluded");
store.clear();
storage.setItem("selectedBuild","Isoyama + Frontline (29/37/27/7)");
let stamp = Date.UTC(2026,6,1,23,59);
class Clock extends Date { constructor(){ super(stamp); } static now(){ return stamp; } }
const sim=browser("Apollo Gym",{Date:Clock,GM_getValue:()=>fakeKey,GM_xmlhttpRequest:r=>{ request=r; }});
sim.items.forEach((item,i)=>item.textContent=names[i]+" "+[600000,780000,555000,258000][i]);
sim.fields.forEach(f=>f.max="15");
sim.energy["data-energy-current"]="150";
sim.ids.sbSF.checked=true;
sim.ids.sbSF.listeners.change();
sim.press();
check(request.url.includes("selections=bars,gym,perks&"), "perks enabled explicitly");
const withPerks = () => request.onload({status:200,responseText:JSON.stringify({
  bars:{energy:{current:150},happy:{current:20898}},gym:{name:"Apollo Gym"},perks:{faction:lines}})});
withPerks();
check(sim.ids.sbBonus.textContent.includes("5% / 20% / 10% / 0%") &&
  sim.ids.buildPlanTraining.textContent.includes("Defense") &&
  sim.ids.sbSplit.textContent.endsWith("/ 0E"), "API Steadfast and projected split");
const batchE = Number(sim.fields[1].value)*10;
check(!storage.getItem("statBuildVerifiedEnergy"), "preview does not change history");
sim.press();
sim.items[1].textContent="defense 782000";
sim.refresh();
check(!storage.getItem("statBuildVerifiedEnergy"), "do not credit a stat change alone");
sim.energy["data-energy-current"]=String(150-batchE);
sim.refresh();
sim.refresh();
check(JSON.parse(storage.getItem("statBuildVerifiedEnergy")).spent.defense===batchE,"credit verified batch once");
const reload=browser("Apollo Gym",{Date:Clock});
check(reload.ids.sbEnergyDay.textContent.includes("0 / "+batchE+" / 0 / 0"),"verified E survives reload");
stamp+=120000;
reload.refresh();
check(reload.ids.sbEnergyDay.textContent.includes("0 / 0 / 0 / 0"),"TCT reset");
reload.ids.sbManualSF.value="20/10/5/0";
reload.ids.sbManualSF.listeners.input();
check(reload.ids.sbBonus.textContent.includes("manual"), "manual offline fallback");
sim.ids.sbSF.checked=false;
sim.ids.sbSF.listeners.change();
sim.press();
check(request.url.includes("selections=bars,gym&"),"perks can be disabled");
console.log("Energy shares, Steadfast and TCT ledger checks passed");

const small = {...neutral,values:stats(10000),gains:stats(23.35),slots:15};
for (const skipAbove of [false,true]) {
  const result = plan({...small,skipAbove});
  check(result.batch===2 && (10000+result.gain)/(40000+result.gain)<=0.251,
    "cap balanced batches at target regardless of skip setting");
}
check(plan({...small,values:stats(9960,10040,10000,10000)}).counts.defense===1,
  "allow only one train at the inclusive upper boundary");
const bonusCatchUp = {...neutral,values:stats(35000,25000,20000,20000),slots:1};
check(plan(bonusCatchUp).stat==="speed","on-target Steadfast cannot displace a shortfall");
check(plan({...bonusCatchUp,steadfast:stats(0,20,0,10)}).stat==="dexterity",
  "Steadfast still orders eligible shortfalls");
check(plan({...bonusCatchUp,limits:stats(0,1,0,0)}).stat==="defense",
  "allow a safe fallback if no deficit can be trained");

store.clear();
storage.setItem("selectedBuild","Isoyama + Frontline (30/38/27/5)");
const nativeGym=browser();
nativeGym.press();
nativeGym.ids.buildTrainingLock.checked=false;
nativeGym.ids.buildTrainingLock.listeners.change();
const nativeIndex=nativeGym.buttons.findIndex(b=>b.dataset.buildTraining==="next");
const nativeCost=Number(nativeGym.fields[nativeIndex].value)*10;
nativeGym.buttons[nativeIndex].click(true);
nativeGym.items[nativeIndex].textContent=names[nativeIndex]+" "+(values[names[nativeIndex]]+20);
nativeGym.energy["data-energy-current"]=String(100-nativeCost);
nativeGym.refresh();
check(nativeGym.ids.resultNotice.textContent.includes("+20"),"observe matching native train");
check(!storage.getItem("statBuildVerifiedEnergy"),"exclude matching native train from tracker ledger");
console.log("Batch tolerance, catch-up priority and native training checks passed");

const report = new Function("statNames", source.slice(source.indexOf("  // Planner:"), source.indexOf("  // End planner")) +
  "return specialistReport;")(names);
check(layout.ids.specialistReport.textContent.includes("Frontline Fitness"), "specialist panel");
check(report(values, build).match(/Now: met · Target ratio: met/g)?.length === 2, "dual ratio build");
check(report(stats(50,40,0,0),build).startsWith("Frontline Fitness · 25E · $50,000,000\nNow: met"), "exact cutoff");
check(report(stats(49,40,0,0),build).includes("+1 STR + SPD combined"), "combined shortfall");
check(report(stats(50,0,40,0),build).includes("+63 DEF"), "single stat gap vs strongest other");
check(report(stats(0),build).match(/Now: unknown/g)?.length === 6, "zero stats");
console.log("Specialist ratio checks passed");

{
const forecast = new Function("statNames", source.slice(source.indexOf("  // Planner:"), source.indexOf("  // End planner")) +
  "return {compareBoosters, projectGain, unlockEstimate, lookupGym, seThreshold, baseGain};")(names);
const prices = {"Goose Juice":240000, "Munster":1200000, "Feathery Hotel Coupon":6000000, "Red Cow":-1};
const ranked = forecast.compareBoosters(prices,50,30);
check(ranked.length === 3 && ranked[0].energy === 8 && ranked[0].dailyCost === 2880000, "can rounding and daily cost");
check(ranked[0].gainPerMillion === 1000 && ranked[1].gainPerMillion === 750, "gain divided by full price");
check(ranked[2].dailyEnergy === 600, "coupon unaffected by Voracity");
check(forecast.unlockEstimate(forecast.lookupGym("Apollo"),50,650,0).days === 25, "Apollo progress");
check(forecast.unlockEstimate(forecast.lookupGym("Apollo"),50,650,30).energy === 12024, "XP boost");
check(!forecast.unlockEstimate(forecast.lookupGym("George's"),0,650,0), "end of standard gyms");
check(forecast.seThreshold(1000000,1000,()=>10) === 1000000, "SE marginal equality");
const first = forecast.baseGain(30000,5000,6,10);
check(Math.abs(forecast.projectGain(30000,5000,6,10,1,29) - first -
  forecast.baseGain(30000+first,4995,6,10)) < 1e-8, "whole trains with changing happiness");
let marketRequest;
const view = browser("Apollo Gym",{GM_getValue:()=>fakeKey,GM_xmlhttpRequest:r=>marketRequest=r}).ids;
view.sbForecast.open = true;
view.simStat.value = "Strength";
for (const [key,value] of Object.entries({Energy:550,Normal:5025,Jump:30000,Progress:50,Daily:650,XP:0,Voracity:50})) {
  view["sim"+key].value = value;
  view["sim"+key].checkValidity = () => true;
}
view.sbForecast.listeners.toggle();
check(view.simGain.textContent.includes("Gun Shop") && !marketRequest,"simulation is local");
view.simFetch.listeners.click({isTrusted:false});
check(!marketRequest,"synthetic price request ignored");
view.simFetch.listeners.click({isTrusted:true});
check(marketRequest.url.includes("/v2/torn/items?") && !marketRequest.url.includes(fakeKey), "public values request");
view.simPrice3.value = "1300000";
marketRequest.onload({status:200,responseText:JSON.stringify({items:[
  {name:"Can of Goose Juice", value:{market_price:240000}},
  {name:"Can of Munster", value:{market_price:1200000}},
  {name:"Dumbbells", value:{market_price:444000000}}
]})});
check(view.simPrice3.value === "1300000" && view.simResults.textContent.includes("Dumbbells vs Goose Juice"), "preserve price edits and show SE");
console.log("Training simulator and price checks passed");
}

{
function openForecast(fixture, stat="Defense") {
  fixture.ids.sbForecast.open=true;
  fixture.ids.simStat.value=stat;
  for (const [key,value] of Object.entries({Energy:550,Normal:5025,Jump:30000,Progress:50,Daily:650,XP:0,Voracity:50})) {
    fixture.ids["sim"+key].value=value;
    fixture.ids["sim"+key].checkValidity=()=>true;
  }
  fixture.ids.simPrice0.value="240000";
  fixture.ids.simSE1.value="450000000";
  fixture.ids.sbForecast.listeners.toggle();
}
const makeAPI = (gym="Apollo Gym") => {
  let req, calls=0;
  const fixture=browser(gym,{GM_getValue:()=>fakeKey, GM_xmlhttpRequest:r=>{req=r;calls++;}, GM_deleteValue(){}, GM_setValue(){}});
  fixture.items.forEach((item,i)=>item.textContent=names[i]+" "+[620339,796972,579002,257913][i]);
  return {fixture, request:()=>req, calls:()=>calls,
    read:(faction,gymInfo={name:"Apollo Gym"})=>req.onload({status:200,responseText:JSON.stringify({
      bars:{energy:{current:100},happy:{current:5025}},gym:gymInfo,perks:{faction}})})};
};
store.clear();
const cached = makeAPI(), forecastView=cached.fixture;
forecastView.ids.sbSF.checked=true;
forecastView.ids.sbSF.listeners.change();
openForecast(forecastView);
check(forecastView.ids.simGain.textContent.includes("no verified Steadfast"),"unread bonus is labeled");
forecastView.press();
cached.read(["Increases defense gym gains by 20%"]);
const gainLine=()=>forecastView.ids.simGain.textContent.split("\n")[1];
const gainsFresh=gainLine(), pricesFresh=forecastView.ids.simResults.textContent;
check(forecastView.ids.simGain.textContent.includes("×1.200") &&
  forecastView.ids.simGain.textContent.includes("20% Steadfast (API)"),"fresh bonus and multiplier labeled");
time+=16000;
const reads=cached.calls(), submits=submissions;
forecastView.ids.sbForecast.listeners.input();
check(gainLine()===gainsFresh && forecastView.ids.simResults.textContent===pricesFresh &&
  forecastView.ids.simGain.textContent.includes("last API read") &&
  cached.calls()===reads,"forecast keeps bonus and economic calculations after energy expires without requests");
forecastView.press();
check(cached.calls()===reads+1 && submissions===submits && gainLine()===gainsFresh,
  "expired energy still requires planning again; bonus retained while reading");
cached.read(["Increases defense gym gains by 10%"]);
check(gainLine()!==gainsFresh && forecastView.ids.simGain.textContent.includes("10% Steadfast (API)"),
  "new API bonuses replace cached values");
time+=16000;
forecastView.press();
cached.read([]);
check(forecastView.ids.simGain.textContent.includes("no verified Steadfast") &&
  forecastView.ids.simGain.textContent.includes("×1.000"),"missing perks clears old bonus");
time+=16000;
forecastView.press();
cached.read(["Increases defense gym gains by 20%"]);
forecastView.ids.sbSF.checked=false;
forecastView.ids.sbSF.listeners.change();
check(forecastView.ids.simGain.textContent.includes("×1.000"),"disable perk reading clears cached bonus");
forecastView.ids.sbSF.checked=true;
forecastView.ids.sbSF.listeners.change();
check(forecastView.ids.simGain.textContent.includes("no verified Steadfast"),"re-enabling does not revive stale cache");
forecastView.press();
cached.read(["Increases defense gym gains by 20%"]);
forecastView.ids.energyDisconnect.listeners.click({isTrusted:true});
check(forecastView.ids.simGain.textContent.includes("×1.000"),"disconnect clears cached bonus");
forecastView.ids.sbManualSF.value="0/15/0/0";
forecastView.ids.sbManualSF.listeners.input();
check(forecastView.ids.simGain.textContent.includes("15% Steadfast (manual)") &&
  forecastView.ids.simGain.textContent.includes("×1.150"),"manual bonus labeled");

store.clear();
const numeric=makeAPI("17");
openForecast(numeric.fixture);
numeric.fixture.press();
numeric.read([], {name:"Apollo Gym",id:17});
check(numeric.fixture.ids.simGain.textContent.includes("Apollo Gym"),"numeric gym ID resolved by API");
time+=16000;
numeric.fixture.ids.sbForecast.listeners.input();
check(numeric.fixture.ids.simGain.textContent.includes("Apollo Gym"),"matching gym identity stays usable in forecast");
numeric.fixture.root.dataset.gymId="18";
numeric.fixture.refresh();
check(numeric.fixture.ids.simGain.textContent.includes("Confirm the active gym"),"cached gym never follows a gym switch");
numeric.fixture.press();
numeric.read([], {name:"Gun Shop",id:18});
check(numeric.fixture.ids.simGain.textContent.includes("Gun Shop"),"new gym read replaces prior gym");
numeric.fixture.root.dataset.gymId="Apollo Gym";
numeric.fixture.refresh();
check(numeric.fixture.ids.simGain.textContent.includes("Confirm the active gym"),"fresh API gym mismatch is rejected");
time+=16000;
numeric.fixture.ids.sbForecast.listeners.input();
check(numeric.fixture.ids.simGain.textContent.includes("Apollo Gym"),"expired gym data does not block recognized page gym");

const anonymousGym=makeAPI("");
openForecast(anonymousGym.fixture);
anonymousGym.fixture.press();
anonymousGym.read([],{name:"Apollo Gym",id:17});
check(anonymousGym.fixture.ids.simGain.textContent.includes("Apollo Gym"),"fresh lookup supports unknown page gym");
time+=16000;
anonymousGym.fixture.ids.sbForecast.listeners.input();
check(anonymousGym.fixture.ids.simGain.textContent.includes("Confirm the active gym"),"do not reuse a gym without identifiable page context");

store.clear();
for (const alias of ["jail","crims","Jail Gym (Crims Gym)"]) {
  const jail=browser(alias);
  jail.root.dataset.energyPerTrain="5";
  openForecast(jail);
  jail.refresh();
  check(jail.ids.simGain.textContent.includes("Jail Gym") && jail.ids.simGain.textContent.includes("110 trains"),
    "recognized jail alias supports forecast");
}
console.log("Forecast cache, training freshness, gym identity and bonus source regression checks passed");
}


{
function swapFixture(active="Gun Shop", options={}, low=1) {
  store.clear();
  storage.setItem("selectedBuild","Balanced");
  const f=browser(active, options);
  const original=f.root.querySelectorAll, actions=[];
  f.root.querySelectorAll=q=>q.startsWith("button, a,") ? actions : original(q);
  f.items.forEach((item,i)=>item.textContent=names[i]+" "+(i===low?10000:30000));
  f.addGym=(name, label="Activate")=>{
    const action=new Element();
    action.textContent=label;
    action.calls=0;
    action.click=()=>{action.calls++;};
    const title=Object.assign(new Element(),{textContent:name});
    action.parentElement={parentElement:f.root,dataset:{owned:"true"},textContent:name+" "+label,
      querySelectorAll:q=>q.startsWith("button, a,")?[action]:[title]};
    actions.push(action);
    return action;
  };
  f.move=(name,cost=10)=>{
    f.root.dataset.gymId=name;
    f.root.dataset.energyPerTrain=String(cost);
    f.refresh();
  };
  f.label=()=>f.ids.buildPlanTraining.textContent;
  return f;
}
const initial=submissions;
const g=swapFixture(), apollo=g.addGym("Apollo Gym");
g.addGym("George's","Buy membership");
g.press();
check(g.label()==="Swap to Apollo Gym" && !apollo.calls,"plan selects higher defense dots, no auto click");
g.press(100);
g.press(800,false);
check(!apollo.calls,"rapid and synthetic swaps blocked");
g.press();
check(apollo.calls===1 && submissions===initial && g.ids.buildPlanTraining.disabled,"swap never trains");
g.press();
check(apollo.calls===1,"no repeat activation");
g.move("Apollo Gym");
check(g.label().startsWith("Train Defense") && submissions===initial,"prepare after observed switch");
g.press();
check(submissions===initial+1,"third press submits a single batch");
const stay=swapFixture("Gun Shop",{},0);
stay.addGym("Apollo Gym");
stay.press();
check(stay.label().startsWith("Train Strength"),"keep better gym");
stay.press();
check(submissions===initial+2,"two clicks for active best gym");
const tie=swapFixture();
tie.addGym("Gun Shop");
tie.addGym("Gun Shop","Join");
tie.addGym("Mr. Isoyamas").disabled=true;
tie.addGym("George's").getClientRects=()=>[];
tie.addGym("Apollo Gym");
tie.addGym("Apollo Gym");
tie.press();
check(tie.label().startsWith("Train Defense"),"ignore hidden, disabled and duplicate controls");
const changed=swapFixture(), lost=changed.addGym("Apollo Gym");
changed.press();
lost.disabled=true;
changed.press();
check(lost.calls===0 && submissions===initial+2,"vanished offer cannot fall through to train");
const invalidSpecialist=swapFixture();
invalidSpecialist.addGym("Mr. Isoyamas");
invalidSpecialist.press();
check(invalidSpecialist.label().startsWith("Train Defense"),"ignore specialist outside current ratio");
function defenseBuild() {
  const f=swapFixture();
  f.ids.buildSelector.value="Isoyama + Frontline (29/37/27/7)";
  f.ids.buildSelector.listeners.change({target:f.ids.buildSelector});
  f.items.forEach((item,i)=>item.textContent=names[i]+" "+[620339,796972,579002,257913][i]);
  f.ids.sbManualSF.value="0/20/0/0";
  f.ids.sbManualSF.listeners.input();
  return f;
}
const specialist=defenseBuild();
specialist.addGym("Apollo Gym");
const isoAction=specialist.addGym("Mr. Isoyamas");
specialist.press();
check(specialist.label()==="Swap to Mr. Isoyamas","prefer most dots");
specialist.press();
specialist.move("Mr. Isoyamas",50);
check(isoAction.calls===1 && specialist.label()==="Train Defense ×2" && specialist.fields[1].value==="2",
  "recalculate using new 50E cost");
const cheap=defenseBuild();
cheap.energy["data-energy-current"]="40";
cheap.addGym("Mr. Isoyamas");
cheap.addGym("Apollo Gym");
cheap.press();
check(cheap.label()==="Swap to Apollo Gym","skip unaffordable gym");
const blocked=swapFixture("Frontline Fitness");
blocked.move("Frontline Fitness",25);
blocked.addGym("Gun Shop");
blocked.press();
check(blocked.label()==="Swap to Gun Shop","can leave a specialist for a missing stat");
let reads=0,req;
const connected=swapFixture("Gun Shop",{GM_getValue:()=>fakeKey,GM_xmlhttpRequest:r=>{reads++;req=r;}});
const respond=name=>req.onload({status:200,responseText:JSON.stringify({bars:{energy:{current:100},happy:{current:5025}},gym:{name}})});
const apiAction=connected.addGym("Apollo Gym");
connected.press(); respond("Gun Shop");
check(connected.label()==="Swap to Apollo Gym","API swap offered");
connected.press();
check(apiAction.calls===1 && reads===1,"swap waits for destination");
connected.move("Apollo Gym");
check(reads===2,"refresh API once after switch");
connected.buttons[2].click(true);
check(submissions===initial+2 && connected.buttons.every(b=>b.dataset.buildTraining==="locked"),
  "lock covers native clicks during post-swap API verification");
respond("Apollo Gym");
check(connected.label().startsWith("Train Defense") && submissions===initial+2,"verified API swap ready");
connected.press();
check(submissions===initial+3,"API click confirms only once");
const conflict=swapFixture("Gun Shop",{GM_getValue:()=>fakeKey,GM_xmlhttpRequest:r=>{req=r;}});
conflict.addGym("Apollo Gym");
conflict.press();respond("Gun Shop");conflict.press();conflict.move("Apollo Gym");respond("Gun Shop");
check(conflict.label()==="Plan training" && submissions===initial+3,"reject stale API after activation");
let timeout;
const stuck=swapFixture("Gun Shop",{setTimeout:(fn,delay)=>{if(delay===12000)timeout=fn;}});
const stuckButton=stuck.addGym("Apollo Gym");
stuck.press();stuck.press();timeout();
check(!stuck.ids.buildPlanTraining.disabled && stuck.label()==="Plan training" && stuckButton.calls===1 &&
  submissions===initial+3,"timeout does not retry, train or strand the button");
console.log("Gym swap checks passed");

for(const attrs of [{},{owned:"false"},{owned:"true",locked:"true"},{owned:"true",membership:"expired"}]) {
  const x=swapFixture(), action=x.addGym("Apollo Gym");
  action.parentElement.dataset=attrs;
  x.press();
  check(x.label().startsWith("Train Defense") && !action.calls,"ignore unconfirmed or locked membership");
}
const unowned=swapFixture(), paid=unowned.addGym("Apollo Gym");
paid.parentElement.textContent+=" $7,500,000";
unowned.press();
check(unowned.label().startsWith("Train Defense"),"skip price prompt even with positive ownership marker");
const revoked=swapFixture(), dropped=revoked.addGym("Apollo Gym");
revoked.press(); dropped.parentElement.dataset.owned="false"; revoked.press();
check(!dropped.calls && revoked.label()==="Plan training","recheck ownership at click time");
const known=swapFixture("Apollo Gym");
known.move("Gun Shop");
const priorGym=known.addGym("Apollo Gym");
priorGym.parentElement.dataset={};
known.press();
check(known.label()==="Swap to Apollo Gym","previously active gym accepted in same page session");
const inactive=swapFixture();
inactive.root.querySelector=q=>q.includes("gymName")?{textContent:"Apollo Gym",dataset:{}}:null;
inactive.addGym("Apollo Gym");
inactive.press();
check(inactive.label()==="Swap to Apollo Gym" && inactive.ids.energySource.textContent.includes("Gun Shop"),
  "inactive label cannot override current gym");
const query=inactive.root.querySelectorAll;
inactive.root.querySelectorAll=q=>q.startsWith("[data-active-gym]")?[Object.assign(new Element(),{dataset:{activeGym:"Apollo Gym"}})]:query(q);
inactive.refresh();
check(inactive.label()==="Plan training" && inactive.ids.buildTrainingStatus.textContent.includes("Gym changed"),
  "conflicting active markers block swap and training");

for (const result of ["Apollo Gym","Gun Shop"]) {
  let timer, count=0;
  const x=swapFixture("",{GM_getValue:()=>fakeKey,GM_xmlhttpRequest:r=>{req=r;count++;},
    setTimeout:(fn,ms)=>{if(ms===1500)timer=fn;}});
  const action=x.addGym("Apollo Gym");
  x.press();respond("Gun Shop");x.press();
  check(action.calls===1 && count===1 && timer,"wait for API-only switch");
  timer();timer();
  check(count===2 && action.calls===1,"exactly one API-only verification and activation");
  x.buttons[2].click(true);
  respond(result);
  check(submissions===initial+3 && (result==="Apollo Gym"?x.label().startsWith("Train Defense"):x.label()==="Plan training"),
    "only the verified destination can prepare a batch");
}
for(const e of [10,20,30,40]) {
  const x=defenseBuild();
  x.items.forEach((item,i)=>item.textContent=names[i]+" "+[290000,370000,270000,70000][i]);
  x.energy["data-energy-current"]=String(e);
  x.move("Mr. Isoyamas",50);
  x.addGym("Gun Shop");x.addGym("Apollo Gym");
  x.ids.skipOverTarget.checked=true;
  x.press();
  check(x.label().startsWith("Swap to "),"exact target can use affordable gym at "+e+"E");
  const dest=x.label().slice(8);
  x.press();x.move(dest,10);
  const batch=Number(x.label().split("×")[1]);
  check(x.label().startsWith("Train ") && batch>0 && batch*10<=e && submissions===initial+3,
    "balanced swap respects whole trains and never spends energy by itself");
}
console.log("Ownership, active identity, swap lock, API-only and remaining energy checks passed");
}
