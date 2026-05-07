const axios = require('axios');
const config = require('../config');

function messagesUrl() {
  return `https://graph.facebook.com/${config.whatsapp.apiVersion}/${config.whatsapp.phoneNumberId}/messages`;
}

function authHeaders() {
  return {
    Authorization: `Bearer ${config.whatsapp.token}`,
    'Content-Type': 'application/json',
  };
}

async function sendText(to, body) {
  return axios.post(messagesUrl(), {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to,
    type: 'text',
    text: { body },
  }, { headers: authHeaders() });
}

/**
 * @param {string} to
 * @param {string} bodyText
 * @param {{ id: string, title: string }[]} buttons  max 3, title max 20 chars
 */
async function sendButtons(to, bodyText, buttons) {
  return axios.post(messagesUrl(), {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to,
    type: 'interactive',
    interactive: {
      type: 'button',
      body: { text: bodyText },
      action: {
        buttons: buttons.map(b => ({
          type: 'reply',
          reply: { id: b.id, title: b.title.substring(0, 20) },
        })),
      },
    },
  }, { headers: authHeaders() });
}

/**
 * @param {string} to
 * @param {string} bodyText
 * @param {string} buttonText  label for the list-open button
 * @param {{ title: string, rows: { id: string, title: string, description?: string }[] }[]} sections
 */
async function sendList(to, bodyText, buttonText, sections) {
  return axios.post(messagesUrl(), {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to,
    type: 'interactive',
    interactive: {
      type: 'list',
      body: { text: bodyText },
      action: { button: buttonText, sections },
    },
  }, { headers: authHeaders() });
}

async function markAsRead(messageId) {
  return axios.post(messagesUrl(), {
    messaging_product: 'whatsapp',
    status: 'read',
    message_id: messageId,
  }, { headers: authHeaders() });
}

module.exports = { sendText, sendButtons, sendList, markAsRead };
