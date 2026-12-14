require('dotenv').config();
const { Pool } = require('pg');

const url = process.env.DATABASE_URL || '';
// Render's external URLs require SSL; internal and local ones don't.
const ssl = /\.render\.com/.test(url) ? { rejectUnauthorized: false } : undefined;

const pool = new Pool({ connectionString: url, ssl });

module.exports = { pool, query: (text, params) => pool.query(text, params) };
