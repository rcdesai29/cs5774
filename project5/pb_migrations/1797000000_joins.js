/// <reference path="../pb_data/types.d.ts" />
// Joins: one record per player who joined someone else's game. pb_hooks/joins.pb.js does the
// own-game, full-game and count checks; the unique index stops joining the same game twice.
migrate((app) => {
  const games = app.findCollectionByNameOrId("games");
  const users = app.findCollectionByNameOrId("users");
  const joins = new Collection({
    name: "joins",
    type: "base",
    // Open decision: who may see a game's roster? Until settled, players only see their own joins.
    listRule: "user = @request.auth.id",
    viewRule: "user = @request.auth.id",
    createRule: "@request.auth.id != \"\" && @request.body.user = @request.auth.id",
    updateRule: null,
    deleteRule: null, // 1797000001_joins_leave.js opens this up for leaving
    fields: [
      { name: "game", type: "relation", required: true, collectionId: games.id, maxSelect: 1, cascadeDelete: true },
      { name: "user", type: "relation", required: true, collectionId: users.id, maxSelect: 1, cascadeDelete: true },
      { name: "created", type: "autodate", onCreate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_joins_game_user ON joins (game, user)"],
  });
  app.save(joins);
}, (app) => {
  app.delete(app.findCollectionByNameOrId("joins"));
});
