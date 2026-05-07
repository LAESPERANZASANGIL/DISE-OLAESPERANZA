const express = require('express');
const router = express.Router();
const { getDb } = require('../db/index');
const adminAuth = require('../middleware/adminAuth');

router.use(adminAuth);

// ─── Students ────────────────────────────────────────────────────────────────

router.get('/students', (req, res) => {
  const db = getDb();
  res.json(db.prepare('SELECT * FROM students ORDER BY nombre').all());
});

router.post('/students', (req, res) => {
  const { id, nombre, grado, grupo } = req.body;
  if (!id || !nombre || !grado || !grupo) {
    return res.status(400).json({ error: 'Campos requeridos: id, nombre, grado, grupo' });
  }
  const db = getDb();
  db.prepare('INSERT OR REPLACE INTO students (id, nombre, grado, grupo) VALUES (?, ?, ?, ?)').run(id, nombre, grado, grupo);
  res.status(201).json({ id, nombre, grado, grupo });
});

router.delete('/students/:id', (req, res) => {
  const db = getDb();
  db.prepare('DELETE FROM students WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ─── Parents ─────────────────────────────────────────────────────────────────

router.get('/parents', (req, res) => {
  const db = getDb();
  res.json(
    db.prepare(`
      SELECT pa.*, st.nombre AS student_nombre, st.grado, st.grupo
      FROM parents pa JOIN students st ON st.id = pa.student_id
      ORDER BY pa.nombre
    `).all(),
  );
});

router.post('/parents', (req, res) => {
  const { nombre, telefono, student_id } = req.body;
  if (!telefono || !student_id) {
    return res.status(400).json({ error: 'Campos requeridos: telefono, student_id' });
  }
  const db = getDb();
  const result = db
    .prepare('INSERT OR REPLACE INTO parents (nombre, telefono, student_id) VALUES (?, ?, ?)')
    .run(nombre || 'Sin nombre', telefono, student_id);
  res.status(201).json({ id: result.lastInsertRowid, nombre, telefono, student_id });
});

// ─── Payments ────────────────────────────────────────────────────────────────

router.get('/payments', (req, res) => {
  const db = getDb();
  const { student_id, estado } = req.query;
  let sql = `
    SELECT p.*, s.nombre AS student_nombre, s.grado, s.grupo
    FROM payments p JOIN students s ON s.id = p.student_id
    WHERE 1=1
  `;
  const params = [];
  if (student_id) { sql += ' AND p.student_id = ?'; params.push(student_id); }
  if (estado)     { sql += ' AND p.estado = ?';     params.push(estado); }
  sql += ' ORDER BY p.fecha_vencimiento';
  res.json(db.prepare(sql).all(...params));
});

router.post('/payments', (req, res) => {
  const { student_id, concepto, monto, fecha_vencimiento } = req.body;
  if (!student_id || !concepto || !monto) {
    return res.status(400).json({ error: 'Campos requeridos: student_id, concepto, monto' });
  }
  const db = getDb();
  const result = db
    .prepare('INSERT INTO payments (student_id, concepto, monto, fecha_vencimiento) VALUES (?, ?, ?, ?)')
    .run(student_id, concepto, parseFloat(monto), fecha_vencimiento || null);
  res.status(201).json({ id: result.lastInsertRowid, student_id, concepto, monto, fecha_vencimiento, estado: 'pendiente' });
});

router.put('/payments/:id', (req, res) => {
  const { concepto, monto, fecha_vencimiento, estado } = req.body;
  const db = getDb();
  db.prepare(`
    UPDATE payments SET
      concepto = COALESCE(?, concepto),
      monto = COALESCE(?, monto),
      fecha_vencimiento = COALESCE(?, fecha_vencimiento),
      estado = COALESCE(?, estado)
    WHERE id = ?
  `).run(concepto, monto ? parseFloat(monto) : null, fecha_vencimiento, estado, req.params.id);
  res.json(db.prepare('SELECT * FROM payments WHERE id = ?').get(req.params.id));
});

router.delete('/payments/:id', (req, res) => {
  getDb().prepare('DELETE FROM payments WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ─── Confirmaciones ───────────────────────────────────────────────────────────

router.get('/confirmaciones', (req, res) => {
  const db = getDb();
  res.json(
    db.prepare(`
      SELECT c.*, p.concepto, p.monto, s.nombre AS student_nombre
      FROM confirmaciones c
      JOIN payments p ON p.id = c.payment_id
      JOIN students s ON s.id = p.student_id
      ORDER BY c.creado_en DESC
    `).all(),
  );
});

router.put('/confirmaciones/:id', (req, res) => {
  const { estado, notas } = req.body;
  if (!['aprobado', 'rechazado'].includes(estado)) {
    return res.status(400).json({ error: 'estado debe ser "aprobado" o "rechazado"' });
  }

  const db = getDb();
  const conf = db.prepare('SELECT * FROM confirmaciones WHERE id = ?').get(req.params.id);
  if (!conf) return res.status(404).json({ error: 'No encontrado' });

  db.prepare("UPDATE confirmaciones SET estado = ?, notas = ? WHERE id = ?").run(estado, notas || null, conf.id);

  // Mark payment as paid when approved
  if (estado === 'aprobado') {
    db.prepare("UPDATE payments SET estado = 'pagado' WHERE id = ?").run(conf.payment_id);
  }

  res.json({ ok: true, estado });
});

module.exports = router;
