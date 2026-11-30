/// <reference path="../pb_data/types.d.ts" />
// shortcut: two joins for the last spot at the same instant can both pass; fine for a 3-person study, move the count into a transaction if this goes live

onRecordCreateRequest((e) => {
  // the create rule already requires this; checked again so the hook never trusts the body alone
  if (!e.auth || e.auth.id !== e.record.getString("user")) {
    throw new ForbiddenError("You can only join games as yourself.");
  }
  let game;
  try {
    game = e.app.findRecordById("games", e.record.getString("game"));
  } catch (err) {
    throw new BadRequestError("That game doesn't exist.");
  }
  if (game.getString("owner") === e.auth.id) {
    throw new BadRequestError("You posted this game, so you're already in it.");
  }
  if (game.getInt("joined") >= game.getInt("max_players")) {
    throw new BadRequestError("This game is full.");
  }
  const already = e.app.findRecordsByFilter("joins", "game = {:game} && user = {:user}", "", 1, 0,
    { game: game.id, user: e.auth.id });
  if (already.length) {
    throw new BadRequestError("You already joined this game.");
  }
  e.next();
  game.set("joined", game.getInt("joined") + 1);
  e.app.save(game);
}, "joins");

// Leaving: the delete rule allows only the player's own join; this gives the spot back
onRecordDeleteRequest((e) => {
  e.next();
  let game;
  try {
    game = e.app.findRecordById("games", e.record.getString("game"));
  } catch (err) {
    return; // the game itself is gone, so there's no count to lower
  }
  game.set("joined", Math.max(0, game.getInt("joined") - 1));
  e.app.save(game);
}, "joins");
