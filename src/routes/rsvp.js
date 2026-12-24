const express = require('express');
const db = require('../db');

const router = express.Router();
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VALID_RSVP = new Set(['excited', 'declined']);

// A party is addressed by its short slug (/k7m2qx); the full UUID also works.
async function loadParty(ref) {
  if (!ref || typeof ref !== 'string') return null;
  const byId = UUID_RE.test(ref);
  if (!byId && !/^[a-z0-9]{1,32}$/i.test(ref)) return null;
  const { rows } = await db.query(`SELECT * FROM parties WHERE ${byId ? 'id' : 'slug'} = $1`, [byId ? ref : ref.toLowerCase()]);
  if (!rows[0]) return null;
  const inv = await db.query('SELECT * FROM guests WHERE party_id = $1 ORDER BY id', [rows[0].id]);
  return { ...rows[0], guests: inv.rows };
}

// Landing / save-the-date page. ?party_id= is the older link form, still honoured.
router.get('/', async (req, res, next) => {
  try {
    const party = await loadParty(req.query.party_id);
    res.render('index', { party, saved: req.query.saved === '1', error: null });
  } catch (err) {
    next(err);
  }
});

// A party's own link: /<slug>. An unknown code shows the page without the RSVP form.
router.get('/:slug', async (req, res, next) => {
  if (!/^([a-z0-9]{6}|test)$/i.test(req.params.slug)) return next();
  try {
    const party = await loadParty(req.params.slug);
    res.render('index', { party, saved: req.query.saved === '1', error: null });
  } catch (err) {
    next(err);
  }
});

// Submit RSVP
router.post('/rsvp', async (req, res, next) => {
  try {
    const partyId = req.body.party_id;
    const party = await loadParty(partyId);
    if (!party) return res.status(404).render('index', { party: null, saved: false, error: null });

    // Form fields: rsvp_<guestId> = excited | declined
    const updates = [];
    for (const inv of party.guests) {
      const value = req.body[`rsvp_${inv.id}`];
      if (value !== undefined) {
        if (!VALID_RSVP.has(value)) return res.status(400).send('Invalid RSVP value');
        updates.push([inv.id, value]);
      }
    }

    const address = (req.body.address || '').trim().slice(0, 1000) || null;
    const comments = (req.body.comments || '').trim().slice(0, 5000) || null;

    // RSVP choices are optional. Address is required unless everyone in the party declined.
    for (const [id, value] of updates) {
      party.guests.find((i) => i.id === id).rsvp = value;
    }
    const allDeclined = party.guests.every((i) => i.rsvp === 'declined');
    if (!address && !allDeclined) {
      party.comments = comments;
      return res.status(400).render('index', { party, saved: false, error: 'Please enter your address so we can send you an invitation.' });
    }

    const client = await db.pool.connect();
    try {
      await client.query('BEGIN');
      for (const [id, value] of updates) {
        await client.query('UPDATE guests SET rsvp = $1 WHERE id = $2 AND party_id = $3', [value, id, party.id]);
      }
      await client.query(
        'UPDATE parties SET address = $1, comments = $2, responded_at = now() WHERE id = $3',
        [address, comments, party.id]
      );
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    res.redirect(`/${party.slug}?saved=1`);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
