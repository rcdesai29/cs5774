/// <reference path="../pb_data/types.d.ts" />
// Players can leave a game they joined. pb_hooks/joins.pb.js lowers the game's count.
migrate((app) => {
  const joins = app.findCollectionByNameOrId("joins");
  joins.deleteRule = "user = @request.auth.id";
  app.save(joins);
}, (app) => {
  const joins = app.findCollectionByNameOrId("joins");
  joins.deleteRule = null;
  app.save(joins);
});
