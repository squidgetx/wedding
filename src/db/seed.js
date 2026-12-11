// Dev-only sample data. Prints the RSVP URL for each party.
const { pool } = require('./index');

const parties = [
  { name: 'Irene & Jonathan', invitees: ['Irene', 'Jonathan'] },
  { name: 'Solo guest', invitees: ['Justin'] },
];

(async () => {
  const base = process.env.BASE_URL || `http://localhost:${process.env.PORT || 3000}`;
  for (const p of parties) {
    const { rows } = await pool.query(
      'INSERT INTO parties (name) VALUES ($1) RETURNING id',
      [p.name]
    );
    const id = rows[0].id;
    for (const name of p.invitees) {
      await pool.query('INSERT INTO invitees (party_id, name) VALUES ($1, $2)', [id, name]);
    }
    console.log(`${p.name}: ${base}/?party_id=${id}`);
  }
  await pool.end();
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
