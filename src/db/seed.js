// Dev-only sample data. Prints the RSVP URL for each party.
const { pool } = require('./index');

const parties = [
  { name: 'Irene & Jonathan', guests: ['Irene', 'Jonathan'] },
  { name: 'Solo guest', guests: ['Justin'] },
];

(async () => {
  const base = process.env.BASE_URL || `http://localhost:${process.env.PORT || 3000}`;
  for (const p of parties) {
    const { rows } = await pool.query(
      'INSERT INTO parties (name) VALUES ($1) RETURNING id',
      [p.name]
    );
    const id = rows[0].id;
    for (const name of p.guests) {
      await pool.query('INSERT INTO guests (party_id, name) VALUES ($1, $2)', [id, name]);
    }
    console.log(`${p.name}: ${base}/?party_id=${id}`);
  }
  await pool.end();
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
