// Server-side double-booking check for games. Loaded by schedule.pb.js.
// The page checks the same thing first; this catches stale pages and direct API calls.
module.exports = (app, record) => {
  const start = record.getInt("start_min");
  const end = record.getInt("end_min");
  const date = record.getString("date");
  const court = record.getString("court");

  const original = record.original();
  if (!record.isNew() && ["date", "court", "start_min", "end_min"].every((f) => original.get(f) == record.get(f))) {
    return; // time and place unchanged (e.g. only notes edited), even if staff closed the court since
  }

  const weekend = /^(Sat|Sun)/.test(date);
  const open = weekend ? 480 : 360;
  const close = weekend ? 1320 : 1380;
  if (start % 30 || end % 30 || end <= start || start < open || end > close) {
    throw new BadRequestError("Pick a start and end on the half hour, inside court hours.");
  }

  const fmt = (m, mer) => {
    const h = Math.floor(m / 60) % 12 || 12;
    return h + ":" + String(m % 60).padStart(2, "0") + (mer ? " " + (m >= 720 ? "pm" : "am") : "");
  };
  const range = (s, e) => fmt(s, (s >= 720) !== (e >= 720)) + "–" + fmt(e, true);
  const params = { court: court, date: date, id: record.id, start: start, end: end };
  const overlap = "court = {:court} && date = {:date} && start_min < {:end} && end_min > {:start}";
  const place = court.split(",")[0];

  const games = app.findRecordsByFilter("games", overlap + " && id != {:id}", "", 1, 0, params);
  if (games.length) {
    throw new BadRequestError(place + " is already booked " + range(games[0].getInt("start_min"), games[0].getInt("end_min")) + ". Pick another slot.");
  }
  const closed = app.findRecordsByFilter("closures", overlap, "", 1, 0, params);
  if (closed.length) {
    throw new BadRequestError(place + " is closed by staff " + range(closed[0].getInt("start_min"), closed[0].getInt("end_min")) + ". Pick another slot.");
  }
  record.set("time", range(start, end)); // keep the display text in step with the numbers
};
