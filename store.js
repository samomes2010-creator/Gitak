'use strict';
/* Хранилище: учителя, викторины, сессии.
   Без DATABASE_URL — файл data.json (на бесплатном Render стирается при перезапуске).
   С DATABASE_URL (Neon / Supabase Postgres) — данные сохраняются навсегда. */
const fs = require('fs');
const path = require('path');

const FILE = path.join(process.env.DATA_DIR || __dirname, 'data.json');
const store = { db: { users: {}, quizzes: {}, sessions: {} } };
let pool = null;
let timer = null;

store.init = async function () {
  if (process.env.DATABASE_URL) {
    const { Pool } = require('pg');
    const local = /localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL);
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: local ? false : { rejectUnauthorized: false },
      max: 3
    });
    await pool.query('create table if not exists gitak_data (id int primary key, doc jsonb not null)');
    const r = await pool.query('select doc from gitak_data where id = 1');
    if (r.rows[0]) store.db = r.rows[0].doc;
    console.log('Storage: Postgres');
  } else {
    try { store.db = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { /* первый запуск */ }
    console.log('Storage: file ' + FILE + ' (данные пропадут при перезапуске на бесплатном Render)');
  }
  store.db.users = store.db.users || {};
  store.db.quizzes = store.db.quizzes || {};
  store.db.sessions = store.db.sessions || {};
  const now = Date.now();
  Object.keys(store.db.sessions).forEach(function (k) {
    if (now - store.db.sessions[k].t > 30 * 864e5) delete store.db.sessions[k];
  });
};

async function flush() {
  const s = JSON.stringify(store.db);
  try {
    if (pool) {
      await pool.query(
        'insert into gitak_data (id, doc) values (1, $1::jsonb) on conflict (id) do update set doc = excluded.doc', [s]);
    } else {
      fs.writeFileSync(FILE + '.tmp', s);
      fs.renameSync(FILE + '.tmp', FILE);
    }
  } catch (e) { console.error('Save error:', e.message); }
}

store.save = function () {
  clearTimeout(timer);
  timer = setTimeout(flush, 400);
};
store.flush = flush;

module.exports = store;
