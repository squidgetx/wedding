const fs = require('fs');
const path = require('path');
const { pool } = require('./index');
const { generateSlug } = require('./slug');

(async () => {
  const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await pool.query(sql);
  // Give any existing party without a slug one, then require it from now on.
  const { rows } = await pool.query('SELECT id FROM parties WHERE slug IS NULL');
  for (const { id } of rows) {
    for (;;) {
      const r = await pool.query(
        'UPDATE parties SET slug = $1 WHERE id = $2 AND NOT EXISTS (SELECT 1 FROM parties WHERE slug = $1)',
        [generateSlug(), id]
      );
      if (r.rowCount) break;
    }
  }
  await pool.query('ALTER TABLE parties ALTER COLUMN slug SET NOT NULL');
  console.log(`Schema applied (${rows.length} slugs backfilled).`);
  await pool.end();
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
