/// <reference path="../pb_data/types.d.ts" />
// Study reset: the tester (the account participants use) owns only the two Task 3 games, so the
// profile starts with just those. Every other seed game the tester owned goes to the seed user Jordan.
migrate((app) => {
  let tester, jordan;
  try {
    tester = app.findAuthRecordByEmail("users", "tester@recpickup.test");
    jordan = app.findAuthRecordByEmail("users", "jordan@recpickup.test");
  } catch (e) {
    return; // fresh pb_data without the seed accounts: nothing to move
  }
  const task3 = [
    { date: "Fri, Dec 4", court: "Court 2, North Gym", start: 1020 }, // Set A, task 3
    { date: "Wed, Dec 2", court: "Court 4, South Gym", start: 1080 }, // Set B, task 3
  ];
  const games = app.findRecordsByFilter("games", "owner = {:id}", "", 0, 0, { id: tester.id });
  for (const g of games) {
    const keep = task3.some((t) => t.date === g.getString("date") && t.court === g.getString("court") && t.start === g.getInt("start_min"));
    if (!keep) {
      g.set("owner", jordan.id);
      app.save(g);
    }
  }
}, (app) => {
  // no down step: the original owners of the moved seed games aren't recorded
});
