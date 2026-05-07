const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const DB_PATH = path.join(__dirname, '../../data/school.db');

let db;

function getDb() {
  if (!db) {
    const dir = path.dirname(DB_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    initSchema(db);
  }
  return db;
}

function initSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS students (
      id        TEXT PRIMARY KEY,
      nombre    TEXT NOT NULL,
      grado     TEXT NOT NULL,
      grupo     TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS parents (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre      TEXT NOT NULL DEFAULT 'Sin nombre',
      telefono    TEXT UNIQUE NOT NULL,
      student_id  TEXT NOT NULL,
      FOREIGN KEY (student_id) REFERENCES students(id)
    );

    CREATE TABLE IF NOT EXISTS payments (
      id                 INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id         TEXT NOT NULL,
      concepto           TEXT NOT NULL,
      monto              REAL NOT NULL,
      fecha_vencimiento  TEXT,
      estado             TEXT NOT NULL DEFAULT 'pendiente',
      FOREIGN KEY (student_id) REFERENCES students(id)
    );

    CREATE TABLE IF NOT EXISTS conversations (
      telefono       TEXT PRIMARY KEY,
      estado         TEXT NOT NULL DEFAULT 'idle',
      datos          TEXT NOT NULL DEFAULT '{}',
      actualizado_en TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS confirmaciones (
      id                   INTEGER PRIMARY KEY AUTOINCREMENT,
      payment_id           INTEGER NOT NULL,
      telefono             TEXT NOT NULL,
      whatsapp_message_id  TEXT,
      media_id             TEXT,
      notas                TEXT,
      estado               TEXT NOT NULL DEFAULT 'pendiente',
      creado_en            TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (payment_id) REFERENCES payments(id)
    );
  `);
}

module.exports = { getDb };
