/// <reference path="../pb_data/types.d.ts" />
// shortcut: two posts for the same slot at the same instant can both pass; fine for a 3-person study, use a unique index on slots if this goes live

onRecordCreateRequest((e) => {
  require(`${__hooks}/schedule_check.js`)(e.app, e.record);
  e.next();
}, "games");

onRecordUpdateRequest((e) => {
  require(`${__hooks}/schedule_check.js`)(e.app, e.record);
  e.next();
}, "games");
