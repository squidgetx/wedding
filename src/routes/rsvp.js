const express = require('express');
const db = require('../db');

const router = express.Router();
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VALID_RSVP = new Set(['excited', 'declined']);

// Dev-only sample party (?party_id=test): no database needed, nothing is saved.
const TEST_ENABLED = process.env.NODE_ENV !== 'production';
function testParty() {
  return {
    id: 'test',
    isTest: true,
    name: 'Test party',
    address: null,
    comments: null,
    invitees: [
      { id: 'test-1', name: 'Test Person', rsvp: null },
      { id: 'test-2', name: 'Test Guest', rsvp: null },
    ],
  };
}

async function loadParty(partyId) {
  if (TEST_ENABLED && partyId === 'test') return testParty();
  if (!partyId || !UUID_RE.test(partyId)) return null;
  const { rows } = await db.query('SELECT * FROM parties WHERE id = $1', [partyId]);
  if (!rows[0]) return null;
  const inv = await db.query('SELECT * FROM invitees WHERE party_id = $1 ORDER BY id', [partyId]);
  return { ...rows[0], invitees: inv.rows };
}

// Landing / save-the-date page
router.get('/', async (req, res, next) => {
  try {
    const party = await loadParty(req.query.party_id);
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

    // Form fields: rsvp_<inviteeId> = excited | declined
    const updates = [];
    for (const inv of party.invitees) {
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
      party.invitees.find((i) => i.id === id).rsvp = value;
    }
    const allDeclined = party.invitees.every((i) => i.rsvp === 'declined');
    if (!address && !allDeclined) {
      party.comments = comments;
      return res.status(400).render('index', { party, saved: false, error: 'Please enter your address so we can send you an invitation.' });
    }

    if (party.isTest) return res.redirect('/?party_id=test&saved=1');

    const client = await db.pool.connect();
    try {
      await client.query('BEGIN');
      for (const [id, value] of updates) {
        await client.query('UPDATE invitees SET rsvp = $1 WHERE id = $2 AND party_id = $3', [value, id, partyId]);
      }
      await client.query(
        'UPDATE parties SET address = $1, comments = $2, responded_at = now() WHERE id = $3',
        [address, comments, partyId]
      );
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    res.redirect(`/?party_id=${partyId}&saved=1`);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
