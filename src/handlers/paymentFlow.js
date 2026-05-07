const wa = require('../services/whatsapp');
const config = require('../config');

// ─── Helpers ────────────────────────────────────────────────────────────────

function cop(amount) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    minimumFractionDigits: 0,
  }).format(amount);
}

function paymentDataText() {
  const lines = ['💳 *Datos para el pago:*'];
  if (config.school.nequi) lines.push(`• Nequi: *${config.school.nequi}*`);
  if (config.school.bancolombia) lines.push(`• Bancolombia: ${config.school.bancolombia}`);
  if (config.school.daviPlata) lines.push(`• Daviplata: *${config.school.daviPlata}*`);
  lines.push('');
  lines.push('📸 Después de pagar, envía el *comprobante* (foto o captura) por este chat.');
  return lines.join('\n');
}

// ─── Conversation state helpers ──────────────────────────────────────────────

function getConv(db, phone) {
  return db
    .prepare('SELECT * FROM conversations WHERE telefono = ?')
    .get(phone) || { telefono: phone, estado: 'idle', datos: '{}' };
}

function setConv(db, phone, estado, datos = {}) {
  db.prepare(`
    INSERT INTO conversations (telefono, estado, datos, actualizado_en)
    VALUES (?, ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(telefono) DO UPDATE SET
      estado = excluded.estado,
      datos  = excluded.datos,
      actualizado_en = excluded.actualizado_en
  `).run(phone, estado, JSON.stringify(datos));
}

// ─── Message parsing ─────────────────────────────────────────────────────────

function parseMessage(msg) {
  const type = msg.type;
  let text = '';
  let interactiveId = '';
  let mediaId = '';

  if (type === 'text') {
    text = (msg.text?.body || '').trim();
  } else if (type === 'interactive') {
    const ia = msg.interactive;
    interactiveId =
      ia.type === 'button_reply'
        ? ia.button_reply.id
        : ia.list_reply?.id || '';
  } else if (type === 'image' || type === 'document') {
    mediaId = (msg.image || msg.document)?.id || '';
  }

  return { type, text, interactiveId, mediaId };
}

// ─── View builders ───────────────────────────────────────────────────────────

async function sendMenu(phone, student) {
  await wa.sendButtons(
    phone,
    `🏫 *${config.school.nombre}*\n\n👤 Estudiante: *${student.nombre}*\n📚 Grado: ${student.grado}${student.grupo}\n\n¿En qué te ayudamos?`,
    [
      { id: 'ver_pagos', title: '💳 Pagos pendientes' },
      { id: 'ver_historial', title: '📋 Historial' },
      { id: 'ayuda', title: '❓ Ayuda' },
    ],
  );
}

async function sendPendingPayments(phone, studentId, db) {
  const payments = db
    .prepare("SELECT * FROM payments WHERE student_id = ? AND estado = 'pendiente' ORDER BY fecha_vencimiento")
    .all(studentId);

  if (payments.length === 0) {
    await wa.sendText(phone, '✅ ¡Sin pagos pendientes! Estás al día.');
    return false;
  }

  const body = `💳 *Pagos pendientes:* ${payments.length}\n\nSelecciona el concepto que deseas pagar:`;

  if (payments.length <= 3) {
    await wa.sendButtons(
      phone,
      body,
      payments.map(p => ({ id: `pay_${p.id}`, title: p.concepto.substring(0, 20) })),
    );
  } else {
    await wa.sendList(phone, body, 'Ver lista', [
      {
        title: 'Pendientes',
        rows: payments.map(p => ({
          id: `pay_${p.id}`,
          title: p.concepto.substring(0, 24),
          description: cop(p.monto),
        })),
      },
    ]);
  }
  return true;
}

async function sendHistory(phone, studentId, db) {
  const rows = db
    .prepare(`
      SELECT p.concepto, p.monto, p.estado,
             MAX(c.estado) as conf_estado
      FROM payments p
      LEFT JOIN confirmaciones c ON c.payment_id = p.id
      WHERE p.student_id = ?
      GROUP BY p.id
      ORDER BY p.id DESC
      LIMIT 10
    `)
    .all(studentId);

  if (rows.length === 0) {
    await wa.sendText(phone, 'No hay pagos registrados aún.');
    return;
  }

  const lines = ['📋 *Historial de pagos:*', ''];
  for (const r of rows) {
    const icon =
      r.estado === 'pagado'
        ? '✅'
        : r.conf_estado === 'pendiente'
        ? '⏳'
        : '❌';
    lines.push(`${icon} ${r.concepto} — ${cop(r.monto)}`);
  }
  await wa.sendText(phone, lines.join('\n'));
}

// ─── Main handler ─────────────────────────────────────────────────────────────

async function handleMessage(phone, rawMessage, db) {
  const { text, interactiveId, mediaId } = parseMessage(rawMessage);

  // Shortcut: any greeting or "menu" restarts the flow
  const isGreeting = /^(hola|hello|hi|menu|menú|inicio|start|buenas|buenos|🙋)$/i.test(text);

  const conv = getConv(db, phone);
  const data = JSON.parse(conv.datos || '{}');
  const state = conv.estado;

  // Look up parent and their linked student
  const parent = db
    .prepare(`
      SELECT pa.*, st.nombre AS student_nombre, st.grado, st.grupo
      FROM parents pa
      JOIN students st ON st.id = pa.student_id
      WHERE pa.telefono = ?
    `)
    .get(phone);

  // ── Unknown parent ───────────────────────────────────────────────────────
  if (!parent && state !== 'awaiting_student_id') {
    await wa.sendText(
      phone,
      `👋 Bienvenido al sistema de pagos de *${config.school.nombre}*.\n\nPor favor escribe el *código del estudiante* para continuar:`,
    );
    setConv(db, phone, 'awaiting_student_id');
    return;
  }

  if (state === 'awaiting_student_id') {
    const student = db
      .prepare('SELECT * FROM students WHERE id = ?')
      .get(text.toUpperCase());

    if (!student) {
      await wa.sendText(phone, '❌ Código no encontrado. Verifica e intenta de nuevo.\n\nEscribe el *código del estudiante*:');
      return;
    }

    db.prepare('INSERT OR IGNORE INTO parents (telefono, student_id) VALUES (?, ?)').run(phone, student.id);

    await wa.sendText(phone, `✅ Estudiante: *${student.nombre}* (${student.grado}${student.grupo})`);
    await sendMenu(phone, { nombre: student.nombre, grado: student.grado, grupo: student.grupo });
    setConv(db, phone, 'menu', { student_id: student.id });
    return;
  }

  // ── Greet / reset to menu ────────────────────────────────────────────────
  if (isGreeting || state === 'idle') {
    await sendMenu(phone, { nombre: parent.student_nombre, grado: parent.grado, grupo: parent.grupo });
    setConv(db, phone, 'menu', { student_id: parent.student_id });
    return;
  }

  // ── Menu state ───────────────────────────────────────────────────────────
  if (state === 'menu') {
    if (interactiveId === 'ver_pagos' || text === '1') {
      const hasPending = await sendPendingPayments(phone, parent.student_id, db);
      setConv(db, phone, hasPending ? 'selecting_payment' : 'menu', { student_id: parent.student_id });
      return;
    }
    if (interactiveId === 'ver_historial' || text === '2') {
      await sendHistory(phone, parent.student_id, db);
      setConv(db, phone, 'menu', { student_id: parent.student_id });
      return;
    }
    if (interactiveId === 'ayuda' || text === '3') {
      await wa.sendText(phone, `📞 Para soporte dirígete a la secretaría de *${config.school.nombre}*.\n\nEscribe *menú* para volver.`);
      return;
    }
    await sendMenu(phone, { nombre: parent.student_nombre, grado: parent.grado, grupo: parent.grupo });
    return;
  }

  // ── Selecting payment ────────────────────────────────────────────────────
  if (state === 'selecting_payment') {
    const payId = interactiveId.startsWith('pay_')
      ? parseInt(interactiveId.replace('pay_', ''), 10)
      : /^\d+$/.test(text)
      ? parseInt(text, 10)
      : null;

    if (!payId) {
      await wa.sendText(phone, 'Escribe *menú* para volver al inicio.');
      return;
    }

    const payment = db
      .prepare("SELECT * FROM payments WHERE id = ? AND student_id = ? AND estado = 'pendiente'")
      .get(payId, parent.student_id);

    if (!payment) {
      await wa.sendText(phone, '❌ Pago no válido. Escribe *menú* para volver.');
      setConv(db, phone, 'menu', {});
      return;
    }

    const lines = [
      `💰 *${payment.concepto}*`,
      `Monto: *${cop(payment.monto)}*`,
      payment.fecha_vencimiento ? `Vencimiento: ${payment.fecha_vencimiento}` : null,
      '',
      paymentDataText(),
    ].filter(l => l !== null);

    await wa.sendText(phone, lines.join('\n'));
    setConv(db, phone, 'awaiting_confirmation', { payment_id: payId, student_id: parent.student_id });
    return;
  }

  // ── Awaiting confirmation (receipt image) ────────────────────────────────
  if (state === 'awaiting_confirmation') {
    if (text.toLowerCase() === 'cancelar') {
      await wa.sendText(phone, '↩️ Cancelado. Escribe *menú* para volver al inicio.');
      setConv(db, phone, 'menu', {});
      return;
    }

    if (!mediaId) {
      await wa.sendText(
        phone,
        '📸 Por favor envía la *foto o captura del comprobante* de pago.\n\nEscribe *cancelar* para volver al menú.',
      );
      return;
    }

    db.prepare(`
      INSERT INTO confirmaciones (payment_id, telefono, whatsapp_message_id, media_id, estado)
      VALUES (?, ?, ?, ?, 'pendiente')
    `).run(data.payment_id, phone, rawMessage.id, mediaId);

    await wa.sendText(
      phone,
      '✅ *¡Comprobante recibido!*\n\nTu pago quedó en revisión. La institución lo confirmará pronto.\n\nEscribe *menú* si necesitas algo más.',
    );

    // Alert the school admin
    if (config.school.adminPhone) {
      const student = db.prepare('SELECT * FROM students WHERE id = ?').get(parent.student_id);
      const payment = db.prepare('SELECT * FROM payments WHERE id = ?').get(data.payment_id);
      wa.sendText(
        config.school.adminPhone,
        `🔔 *Nuevo comprobante*\n\nEstudiante: ${student.nombre}\nConcepto: ${payment.concepto}\nMonto: ${cop(payment.monto)}\nPadre/tel: ${phone}\n\nRevisa el panel admin para confirmar.`,
      ).catch(() => {});
    }

    setConv(db, phone, 'menu', {});
    return;
  }

  // Fallback
  await sendMenu(phone, { nombre: parent.student_nombre, grado: parent.grado, grupo: parent.grupo });
  setConv(db, phone, 'menu', { student_id: parent.student_id });
}

module.exports = { handleMessage };
