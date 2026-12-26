exports.up = (knex) => knex.schema.alterTable('menus', (t) => {
  t.string('image_url', 500).nullable();
});

exports.down = (knex) => knex.schema.alterTable('menus', (t) => {
  t.dropColumn('image_url');
});
