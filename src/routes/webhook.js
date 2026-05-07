const express = require('express');
const router = express.Router();
const config = require('../config');
const { handleMessage } = require('../handlers/paymentFlow');
const { getDb } = require('../db/index');
const wa = require('../services/whatsapp');

// Meta verification handshake
router.get('/', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === config.whatsapp.verifyToken) {
    console.log('✅ Webhook verificado por Meta');
    return res.send(challenge);
  }
  res.sendStatus(403);
});

// Incoming messages
router.post('/', async (req, res) => {
  res.sendStatus(200); // acknowledge immediately

  try {
    const body = req.body;
    if (body.object !== 'whatsapp_business_account') return;

    const messages = body.entry?.[0]?.changes?.[0]?.value?.messages;
    if (!messages?.length) return;

    const db = getDb();

    for (const message of messages) {
      const phone = message.from;

      // Mark as read (non-blocking)
      wa.markAsRead(message.id).catch(() => {});

      await handleMessage(phone, message, db);
    }
  } catch (err) {
    console.error('❌ Error en webhook:', err.message);
  }
});

module.exports = router;
