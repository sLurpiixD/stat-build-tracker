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
  slots: 10, strategy: "balanced", protect: true, done: stats(0), ...overrides });
for (const strategy of ["build", "balanced", "gain"]) {
  check(run({strategy}).counts.strength <= 2, "Isoyama cap " + strategy);
  check(run({strategy, values: stats(3000,3751,2502,650), limits: stats(1,0,1,0),
    slots: 1, gains: stats(10,0,9,0)}).stat === "speed", "reallocate unsafe slot");
  check(!run({strategy, gains: stats(NaN)}).stat, "unknown gains");
}
check(run({values: stats(30000,41000,27000,5000)}).stat === "strength", "Rock Salt");
check(run({values: stats(30000,38000,27000,4000)}).stat === "dexterity", "Dex deficit");
check(!run({slots:0}).stat, "empty session");
check(run({slots:40, gains:stats(1)}).batch > run({slots:10, gains:stats(1)}).batch, "budget scaling");
check(run({gains:stats(100,100,100,101)}).counts.dexterity <= 1, "small gain advantage");
check(run({strategy:"gain", gains:stats(100,100,100,101)}).counts.dexterity === 4, "gain priority");
for (let slots = 1; slots <= 40; slots++) {
  for (const strategy of ["build","balanced","gain"]) {
    const gains = stats(33,47,101,210);
    const {counts} = run({slots,strategy,gains});
    check(Object.values(counts).reduce((a,b)=>a+b,0) <= slots, "over budget");
    const v = {...values};
    for (const k of Object.keys(counts)) {
      v[k] += counts[k]*gains[k];
      check(v.defense >= 1.25*Math.max(v.strength,v.speed,v.dexterity), "Isoyama");
      check(v.strength+v.speed >= 1.25*(v.defense+v.dexterity), "Frontline");
    }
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
    ids.spreadStrategy.value = "balanced";
    ids.spreadBudget.value = "100";
  }};
  const items = names.map(k => Object.assign(new Element(),{className:k,textContent:k+" "+values[k]}));
  const fields = names.map(()=>Object.assign(new Element(),{max:"10",min:"1",value:"1"}));
  const buttons = names.map((k,i)=>{
    const button = new Element();
    button["aria-label"] = "Train "+k;
    button.parentElement = {querySelectorAll:q=>q==="button"?[button]:[fields[i]]};
    button.click = () => {
      let blocked = false;
      doc.listeners.click({target:button,type:"click",preventDefault(){blocked=true;},stopImmediatePropagation(){}});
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
for (const k of names) ids["spreadGain-"+k].value = 200;
press();
check(fields[0].value==="2","basic cap and fill");
press(100);
press(800,false);
check(!submissions,"rapid or synthetic click");
ids.spreadEnabled.checked=true;
ids.spreadPanel.listeners.input();
press();
fields[0].max="1";
press();
check(!submissions && fields[0].value==="1","changed maximum");
root.dataset.gymId="other";
press();
check(!submissions && !ids["spreadGain-strength"].value,"gym switch");
for (const k of names) ids["spreadGain-"+k].value = 200;
press();
energy["data-energy-current"]="90";
press();
check(!submissions,"stale energy");
focus=false;
press();
focus=true;
press();
check(submissions===1 && ids.buildPlanTraining.disabled,"one manual submission");
press();
buttons[1].click();
check(submissions===1,"pending lock");
items[0].textContent="strength 30200";
refresh();
check(ids.buildPlanTraining.disabled,"wait for energy update");
energy["data-energy-current"]="80";
refresh();
refresh();
check(!ids.buildPlanTraining.disabled && ids.spreadSplit.textContent.startsWith("90 E"),"record exactly once");
check(buttons.some(b=>b.dataset.buildTraining==="locked"),"lock after update");
const reload=browser("other");
check(reload.ids.spreadSplit.textContent.startsWith("90 E"),"restore session");
reload.press();
reload.press();
check(submissions===2, "second session attempt");
const unresolved = browser("other");
check(!unresolved.ids.spreadResolve.hidden && unresolved.ids.buildPlanTraining.disabled, "reload pending");
unresolved.ids.spreadDismiss.listeners.click({isTrusted:true});
check(unresolved.ids.spreadSplit.textContent.startsWith("90 E"), "failed attempt doesn't count");
unresolved.press();
unresolved.press();
const manual = browser("other");
manual.ids.spreadRecord.listeners.click({isTrusted:true});
manual.ids.spreadRecord.listeners.click({isTrusted:true});
check(manual.ids.spreadSplit.textContent.startsWith("70 E"),"manual confirmation once");
manual.ids.spreadReset.listeners.click();
check(manual.ids.spreadSplit.textContent.startsWith("100 E"),"new budget");
console.log("Training workflow checks passed");

store.clear();
let request, calls=0;
const fakeKey="TESTONLY00000000";
const api=browser("apollo", {
  GM_getValue:()=>fakeKey, GM_xmlhttpRequest:r=>{request=r; calls++;},
  GM_deleteValue(){}, GM_setValue(){}
});
const answer = current => request.onload({status:200,responseText:JSON.stringify({bars:{energy:{current}}})});
const prior=submissions;
api.energy["data-energy-current"]="";
api.press();
api.press();
check(calls===1 && request.url.startsWith("https://api.torn.com/v2/user/bars?") &&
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
