// node tools/sync-gyms.cjs ../torn-knowledge/data/gyms.json [--write]
const fs = require("node:fs");
const assert = require("node:assert/strict");
const file = require("node:path").resolve(__dirname,"../stat-build-tracker.user.js");
const script = fs.readFileSync(file, "utf8");
const {saved, gyms, source} = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
assert.equal(source, "https://wiki.torn.com/wiki/Gym");
assert.match(saved, /^\d{4}-\d\d-\d\d$/);
assert.equal(gyms.length, 32);
const pattern = /  const gymSnapshot = [^\n]+\n  const gyms = \[\n([\s\S]*?)    \["Jail Gym/;
const current = script.match(pattern);
assert(current, "Missing gym bundle");
const previous = JSON.parse("[" + current[1].trim().slice(0,-1) + "]");
const rows = gyms.map(({name,energy,strength,defense,speed,dexterity,requirement,fee},i) => {
  assert.equal(name, previous[i][0], "Review changed gym names or order");
  assert(Number.isInteger(energy) && energy > 0);
  const dots = [strength,defense,speed,dexterity];
  assert(dots.every(d => Number.isFinite(d) && d >= 0 && d <= 10));
  const row = [name,energy,...dots];
  if (previous[i].length === 8) {
    assert.match(requirement, /25% higher/);
    assert(Number.isSafeInteger(fee) && fee > 0);
    assert.deepEqual(dots.map(Boolean),previous[i].slice(2,6).map(Boolean),"Review specialist stat rules");
    row.push(requirement,fee);
  }
  return "    " + JSON.stringify(row) + ",";
});
const bundle = '  const gymSnapshot = "' + saved + '";\n  const gyms = [\n' + rows.join("\n") + '\n    ["Jail Gym';
if (process.argv[3] === "--write") fs.writeFileSync(file,script.replace(pattern, () => bundle));
else assert.equal(bundle,current[0],"Gym data differs. Review the source before syncing with --write.");
