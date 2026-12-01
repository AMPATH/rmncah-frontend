// Gives every user in mpdsrdb.json a test name and email (e.g. "Test Chair 01", test.chair01@mpdsr.test),
// and adds a test PCN coordinator to each PCN that has none. Users already named "Test ..." are left alone.
// Run: node scripts/test-users.cjs [emails to keep...]   (stop json-server first, start it again after)
// Pass the email you sign in with so that user keeps it, e.g. node scripts/test-users.cjs you@example.com
const fs = require('fs');

const DB = 'mpdsrdb.json';
const BACKUP = 'mpdsrdb.before-test-users.json';
const keepEmails = new Set(process.argv.slice(2).map((email) => email.trim().toLowerCase()));

if (!fs.existsSync(DB)) {
  console.error(`${DB} not found. Run this from the project folder.`);
  process.exit(1);
}

const db = JSON.parse(fs.readFileSync(DB, 'utf8'));
const users = db.users || [];
const locations = db.locations || [];

const NAMING = {
  SYSTEM_ADMIN: ['Test System Admin', 'admin'],
  COUNTY_SURVEILLANCE_LEAD: ['Test County Lead', 'county'],
  SUBCOUNTY_COORDINATOR: ['Test Sub-county Coordinator', 'subcounty'],
  PCN_COORDINATOR: ['Test PCN Coordinator', 'pcn'],
  FACILITY_CHAIR: ['Test Chair', 'chair'],
  FACILITY_REPORTER: ['Test Reporter', 'reporter'],
  CHP: ['Test CHP', 'chp'],
};

const isTestName = (name) => /^Test\s/.test(name || '');
const pad = (n) => String(n).padStart(2, '0');

// Next free number per role, after the test users that already exist.
const counters = {};
for (const [role, [prefix]] of Object.entries(NAMING)) {
  const taken = users
    .filter((user) => user.role === role && isTestName(user.fullName))
    .map((user) => Number((user.fullName.match(/(\d+)$/) || [])[1] || 1));
  counters[role] = taken.length ? Math.max(...taken) : 0;
}
const takenEmails = new Set(users.map((user) => (user.email || '').toLowerCase()));

function nextIdentity(role) {
  const [prefix, handle] = NAMING[role];
  let n = counters[role] + 1;
  let email = `test.${handle}${pad(n)}@mpdsr.test`;
  while (takenEmails.has(email)) {
    n += 1;
    email = `test.${handle}${pad(n)}@mpdsr.test`;
  }
  counters[role] = n;
  takenEmails.add(email);
  const fullName = role === 'SYSTEM_ADMIN' && n === 1 ? prefix : `${prefix} ${pad(n)}`;
  return { fullName, email };
}

const renamed = [];
for (const user of users) {
  if (isTestName(user.fullName) || !NAMING[user.role]) continue;
  const oldName = user.fullName;
  const identity = nextIdentity(user.role);
  user.fullName = identity.fullName;
  if (!keepEmails.has((user.email || '').toLowerCase())) user.email = identity.email;
  renamed.push([oldName, user.fullName, user.email]);
}

// Old names also appear in notifications ("from" and the message text).
for (const [oldName, newName] of renamed) {
  for (const note of db.notifications || []) {
    if (note.from === oldName) note.from = newName;
    if (typeof note.message === 'string' && note.message.includes(oldName)) {
      note.message = note.message.split(oldName).join(newName);
    }
  }
}

const nextUserId = (() => {
  let n = users.reduce((max, user) => {
    const match = /^u(\d+)$/.exec(user.id);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);
  return () => `u${++n}`;
})();

const added = [];
for (const pcn of locations.filter((location) => location.type === 'pcn')) {
  const covered = users.some(
    (user) => user.role === 'PCN_COORDINATOR' && user.active !== false && (user.assignedLocations || []).includes(pcn.name),
  );
  if (covered) continue;
  const identity = nextIdentity('PCN_COORDINATOR');
  users.push({
    id: nextUserId(),
    fullName: identity.fullName,
    cadre: 'PCN coordinator',
    email: identity.email,
    level: 'sub-county',
    assignedLocations: [pcn.name],
    role: 'PCN_COORDINATOR',
    active: true,
  });
  added.push([identity.fullName, identity.email, pcn.name]);
}

if (renamed.length + added.length === 0) {
  console.log('Nothing to change: every user already has a test name and every PCN has a coordinator.');
  process.exit(0);
}

fs.copyFileSync(DB, BACKUP);
db.users = users;
fs.writeFileSync(DB, JSON.stringify(db, null, 2) + '\n');
console.log(`Backed up ${DB} to ${BACKUP}.`);
if (renamed.length) {
  console.log(`\nRenamed ${renamed.length} user(s):`);
  for (const [oldName, newName, email] of renamed) console.log(`  ${oldName} -> ${newName} (${email})`);
}
if (added.length) {
  console.log(`\nAdded ${added.length} PCN coordinator(s):`);
  for (const [name, email, pcn] of added) console.log(`  ${name} (${email}) at ${pcn}`);
}
