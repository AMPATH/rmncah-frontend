// Adds a PCN under each sub-county in mpdsrdb.json, moves that sub-county's facilities into it,
// and moves PCN coordinators from the sub-county to the PCN. Safe to run more than once.
// Run: node scripts/add-pcns.cjs   (stop json-server first, then start it again after)
const fs = require('fs');

const DB = 'mpdsrdb.json';
const BACKUP = 'mpdsrdb.before-pcns.json';

if (!fs.existsSync(DB)) {
  console.error(`${DB} not found. Run this from the project folder.`);
  process.exit(1);
}

const db = JSON.parse(fs.readFileSync(DB, 'utf8'));
const locations = db.locations || [];
const users = db.users || [];

const pcnNameFor = (subCounty) => subCounty.replace(/\s*sub-county$/i, '').trim() + ' PCN';
const nextId = (() => {
  let n = locations.reduce((max, location) => {
    const match = /^l(\d+)$/.exec(location.id);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);
  return () => `l${++n}`;
})();

let pcnsAdded = 0;
let facilitiesMoved = 0;
let coordinatorsMoved = 0;

for (const subCounty of locations.filter((location) => location.type === 'sub-county')) {
  const pcnName = pcnNameFor(subCounty.name);
  if (!locations.some((location) => location.name === pcnName)) {
    locations.push({ id: nextId(), name: pcnName, type: 'pcn', parent: subCounty.name });
    pcnsAdded += 1;
  }
  for (const facility of locations) {
    if (facility.type === 'facility' && facility.parent === subCounty.name) {
      facility.parent = pcnName;
      facilitiesMoved += 1;
    }
  }
  for (const user of users) {
    if (user.role === 'PCN_COORDINATOR' && (user.assignedLocations || []).includes(subCounty.name)) {
      user.assignedLocations = user.assignedLocations.map((place) => (place === subCounty.name ? pcnName : place));
      coordinatorsMoved += 1;
    }
  }
}

if (pcnsAdded + facilitiesMoved + coordinatorsMoved === 0) {
  console.log('Nothing to change: every sub-county already has its PCN.');
  process.exit(0);
}

fs.copyFileSync(DB, BACKUP);
db.locations = locations;
db.users = users;
fs.writeFileSync(DB, JSON.stringify(db, null, 2) + '\n');
console.log(`Backed up ${DB} to ${BACKUP}.`);
console.log(`Added ${pcnsAdded} PCN(s), moved ${facilitiesMoved} facility(ies) and ${coordinatorsMoved} PCN coordinator(s).`);
