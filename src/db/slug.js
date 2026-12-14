const { randomInt } = require('crypto');

// No 0/o/1/i/l so links are easy to read aloud and retype.
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

function generateSlug(length = 6) {
  let s = '';
  for (let i = 0; i < length; i++) s += ALPHABET[randomInt(ALPHABET.length)];
  return s;
}

// Insert a party, retrying on the (unlikely) slug collision. Returns { id, slug }.
async function insertParty(db, name) {
  for (let attempt = 0; attempt < 10; attempt++) {
    const slug = generateSlug();
    const { rows } = await db.query(
      'INSERT INTO parties (name, slug) VALUES ($1, $2) ON CONFLICT (slug) DO NOTHING RETURNING id, slug',
      [name, slug]
    );
    if (rows[0]) return rows[0];
  }
  throw new Error('Could not generate a unique slug');
}

module.exports = { generateSlug, insertParty };
