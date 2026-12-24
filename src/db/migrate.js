const fs = require('fs');
const path = require('path');
const { pool } = require('./index');

(async () => {
  // Sent as one query, so the whole file applies in a single transaction.
  await pool.query(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
  console.log('Schema applied.');
  await pool.end();
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
