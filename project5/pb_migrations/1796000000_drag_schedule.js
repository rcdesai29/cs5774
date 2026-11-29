/// <reference path="../pb_data/types.d.ts" />
// Project 5: games get start_min/end_min (minutes after midnight), staff closures get their own
// collection, the old seed games move to the study week, and the study scenarios are seeded.
migrate((app) => {
  const games = app.findCollectionByNameOrId("games");
  games.fields.add(new NumberField({ name: "start_min", onlyInt: true, min: 0, max: 1440 }));
  games.fields.add(new NumberField({ name: "end_min", onlyInt: true, min: 0, max: 1440 }));
  app.save(games);

  // Anyone can read closures; only superusers (staff, via the dashboard) can change them
  const closures = new Collection({
    name: "closures",
    type: "base",
    listRule: "",
    viewRule: "",
    createRule: null,
    updateRule: null,
    deleteRule: null,
    fields: [
      { name: "court", type: "text", required: true, max: 80 },
      { name: "date", type: "text", required: true, max: 40 },
      { name: "start_min", type: "number", required: true, onlyInt: true, min: 0, max: 1440 },
      { name: "end_min", type: "number", required: true, onlyInt: true, min: 0, max: 1440 },
      { name: "reason", type: "text", max: 200 },
    ],
  });
  app.save(closures);

  // P4 seed games were the week of Sep 28; move each to the same weekday of the study week
  const newDate = {
    "Mon, Sep 28": "Mon, Nov 30", "Tue, Sep 29": "Tue, Dec 1", "Wed, Sep 30": "Wed, Dec 2",
    "Thu, Oct 1": "Thu, Dec 3", "Fri, Oct 2": "Fri, Dec 4", "Sat, Oct 3": "Sat, Dec 5", "Sun, Oct 4": "Sun, Dec 6",
  };
  const toMin = (h, m, mer) => ((+h % 12) + (mer === "pm" ? 12 : 0)) * 60 + +m;
  for (const g of app.findAllRecords("games")) {
    if (newDate[g.getString("date")]) {
      g.set("date", newDate[g.getString("date")]);
    }
    // "6:00–7:30 pm" or "11:30 am–1:00 pm"; anything else is left without a start and stays off the grid
    const t = /^(\d+):(\d\d)\s*(am|pm)?–(\d+):(\d\d)\s*(am|pm)$/.exec(g.getString("time"));
    if (t) {
      g.set("start_min", toMin(t[1], t[2], t[3] || t[6]));
      g.set("end_min", toMin(t[4], t[5], t[6]));
    }
    app.save(g);
  }

  let tester;
  try {
    tester = app.findAuthRecordByEmail("users", "tester@recpickup.test");
  } catch (e) {
    return; // fresh pb_data without the test account: nothing to seed
  }

  const users = app.findCollectionByNameOrId("users");
  const jordan = new Record(users);
  jordan.set("email", "jordan@recpickup.test");
  jordan.set("name", "Jordan Lee");
  jordan.set("verified", true);
  jordan.setPassword($security.randomString(24)); // seed-only owner for "someone else's" games; nobody signs in as Jordan
  app.save(jordan);

  const h = (s) => { const [hh, mm] = s.split(":"); return +hh * 60 + +mm; };
  const fmt = (s, e) => {
    const t = (m, mer) => { const hh = Math.floor(m / 60) % 12 || 12; return hh + ":" + String(m % 60).padStart(2, "0") + (mer ? " " + (m >= 720 ? "pm" : "am") : ""); };
    const same = (s >= 720) === (e >= 720);
    return t(s, !same) + "–" + t(e, true);
  };
  const B = (n) => (n === 4 ? "Court 4, South Gym" : "Court " + n + ", North Gym");
  const T = (n) => "Tennis Court " + n + ", Tennis Center";

  const gamesCol = app.findCollectionByNameOrId("games");
  const addGame = (owner, sport, date, court, start, end, notes) => {
    const r = new Record(gamesCol);
    const basketball = sport === "Basketball";
    r.set("sport", sport);
    r.set("date", date);
    r.set("court", court);
    r.set("start_min", h(start));
    r.set("end_min", h(end));
    r.set("time", fmt(h(start), h(end)));
    r.set("min_players", basketball ? 6 : 2);
    r.set("max_players", basketball ? 10 : 4);
    r.set("joined", basketball ? 5 : 2);
    r.set("notes", notes || "");
    r.set("owner", owner.id);
    app.save(r);
  };
  const addClosure = (date, court, start, end, reason) => {
    const r = new Record(closures);
    r.set("date", date);
    r.set("court", court);
    r.set("start_min", h(start));
    r.set("end_min", h(end));
    r.set("reason", reason);
    app.save(r);
  };

  // Set A, task 1: basketball Thursday evening
  addGame(jordan, "Basketball", "Thu, Dec 3", B(1), "18:00", "20:00", "5v5, winners stay on.");
  addGame(jordan, "Basketball", "Thu, Dec 3", B(2), "17:30", "19:30");
  addGame(jordan, "Basketball", "Thu, Dec 3", B(4), "18:30", "20:30");
  addClosure("Thu, Dec 3", B(3), "17:00", "21:00", "Volleyball club practice");
  // Set A, task 2: tennis Saturday morning
  addGame(jordan, "Tennis", "Sat, Dec 5", T(1), "08:00", "10:00");
  addGame(jordan, "Tennis", "Sat, Dec 5", T(1), "10:30", "12:00");
  addGame(jordan, "Tennis", "Sat, Dec 5", T(2), "08:00", "09:00");
  addGame(jordan, "Tennis", "Sat, Dec 5", T(2), "10:30", "12:00");
  // Set A, task 3: the tester's Friday game is on a court staff just closed
  addGame(tester, "Basketball", "Fri, Dec 4", B(2), "17:00", "18:30", "Friday run. All levels.");
  addClosure("Fri, Dec 4", B(2), "16:00", "23:00", "Floor repair");
  addGame(jordan, "Basketball", "Fri, Dec 4", B(1), "17:00", "19:00");
  addGame(jordan, "Basketball", "Fri, Dec 4", B(3), "16:30", "18:00");
  addGame(jordan, "Basketball", "Fri, Dec 4", B(4), "17:00", "18:00");
  // Set B, task 1: basketball Tuesday evening
  addGame(jordan, "Basketball", "Tue, Dec 1", B(1), "19:00", "21:00");
  addGame(jordan, "Basketball", "Tue, Dec 1", B(2), "18:30", "20:00");
  addGame(jordan, "Basketball", "Tue, Dec 1", B(4), "19:00", "20:30");
  addClosure("Tue, Dec 1", B(3), "18:00", "22:00", "Intramural finals");
  // Set B, task 2: tennis Sunday morning
  addGame(jordan, "Tennis", "Sun, Dec 6", T(1), "09:00", "10:30");
  addGame(jordan, "Tennis", "Sun, Dec 6", T(2), "08:00", "09:30");
  addGame(jordan, "Tennis", "Sun, Dec 6", T(2), "11:00", "12:00");
  addClosure("Sun, Dec 6", T(3), "08:00", "13:00", "Resurfacing");
  // Set B, task 3: the tester's Wednesday game is on a closed court
  addGame(tester, "Basketball", "Wed, Dec 2", B(4), "18:00", "19:30", "Wednesday shootaround.");
  addClosure("Wed, Dec 2", B(4), "15:00", "23:00", "Lights out");
  addGame(jordan, "Basketball", "Wed, Dec 2", B(1), "18:00", "20:00");
  addGame(jordan, "Basketball", "Wed, Dec 2", B(2), "18:00", "19:00");
  addGame(jordan, "Basketball", "Wed, Dec 2", B(3), "17:30", "19:30");
}, (app) => {
  app.delete(app.findCollectionByNameOrId("closures"));
  const games = app.findCollectionByNameOrId("games");
  games.fields.removeByName("start_min");
  games.fields.removeByName("end_min");
  app.save(games);
});
