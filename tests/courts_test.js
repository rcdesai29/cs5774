// Checks the slot math the grid and the Post form share. Run: node tests/courts_test.js
const assert = require('assert');
const C = require('../project5/js/courts.js');

assert.strictEqual(C.fmtRange(18 * 60, 19 * 60 + 30), '6:00–7:30 pm');
assert.strictEqual(C.fmtRange(11 * 60 + 30, 13 * 60), '11:30 am–1:00 pm');
assert.strictEqual(C.fmtRange(9 * 60, 10 * 60 + 30), '9:00–10:30 am');
assert.strictEqual(C.fmtRange(10 * 60 + 30, 12 * 60), '10:30 am–12:00 pm');

const items = [
  { id: 'g1', kind: 'game', court: 'Court 1, North Gym', start: 1080, end: 1200 },
  { id: 'c1', kind: 'closure', court: 'Court 3, North Gym', start: 1020, end: 1260 }
];
const thu = 'Thu, Dec 3';
assert.strictEqual(C.problemAt(items, thu, 'Court 2, North Gym', 1110, 90), '');
assert.match(C.problemAt(items, thu, 'Court 1, North Gym', 1170, 60), /booked 6:00–8:00 pm/);
assert.strictEqual(C.problemAt(items, thu, 'Court 1, North Gym', 1200, 60), ''); // touching ends is fine
assert.strictEqual(C.problemAt(items, thu, 'Court 1, North Gym', 1080, 60, 'g1'), ''); // moving itself
assert.match(C.problemAt(items, thu, 'Court 3, North Gym', 1200, 60), /closed by staff 5:00–9:00 pm/);
assert.match(C.problemAt(items, thu, 'Court 2, North Gym', 22 * 60 + 30, 60), /close at 11:00 pm/);
assert.match(C.problemAt(items, 'Sat, Dec 5', 'Court 2, North Gym', 7 * 60, 60), /open at 8:00 am/);

const sat = C.startTimes('Sat, Dec 5', 90);
assert.strictEqual(sat[0], 8 * 60);
assert.strictEqual(sat[sat.length - 1], 22 * 60 - 90);
console.log('courts_test: all checks pass');
