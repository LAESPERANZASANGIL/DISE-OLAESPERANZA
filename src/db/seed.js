/**
 * Datos de ejemplo para pruebas.
 * Ejecutar: node src/db/seed.js
 */
require('dotenv').config();
const { getDb } = require('./index');

const db = getDb();

db.prepare(`INSERT OR IGNORE INTO students (id, nombre, grado, grupo) VALUES
  ('EST001', 'Ana María López',    '5°', 'A'),
  ('EST002', 'Carlos Pérez',       '3°', 'B'),
  ('EST003', 'Sofía Rodríguez',    '1°', 'A')
`).run();

db.prepare(`INSERT OR IGNORE INTO parents (nombre, telefono, student_id) VALUES
  ('Martha López',   '573001111111', 'EST001'),
  ('José Pérez',     '573002222222', 'EST002'),
  ('Lucía Gómez',    '573003333333', 'EST003')
`).run();

const insertPayment = db.prepare(`
  INSERT OR IGNORE INTO payments (student_id, concepto, monto, fecha_vencimiento, estado) VALUES (?, ?, ?, ?, ?)
`);

const payments = [
  ['EST001', 'Pensión Mayo 2025',       180000, '2025-05-15', 'pendiente'],
  ['EST001', 'Transporte Escolar Mayo', 80000,  '2025-05-10', 'pendiente'],
  ['EST001', 'Pensión Abril 2025',      180000, '2025-04-15', 'pagado'],
  ['EST002', 'Pensión Mayo 2025',       180000, '2025-05-15', 'pendiente'],
  ['EST002', 'Seguro Estudiantil',      25000,  '2025-05-30', 'pendiente'],
  ['EST003', 'Pensión Mayo 2025',       180000, '2025-05-15', 'pendiente'],
];

for (const p of payments) insertPayment.run(...p);

console.log('✅ Datos de ejemplo cargados correctamente.');
console.log('   Estudiantes: EST001, EST002, EST003');
console.log('   Teléfonos de prueba: 573001111111, 573002222222, 573003333333');
