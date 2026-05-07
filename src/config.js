require('dotenv').config();

module.exports = {
  port: parseInt(process.env.PORT || '3000', 10),

  whatsapp: {
    token: process.env.WHATSAPP_TOKEN,
    phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID,
    verifyToken: process.env.WHATSAPP_VERIFY_TOKEN,
    apiVersion: 'v19.0',
  },

  admin: {
    apiKey: process.env.ADMIN_API_KEY || 'changeme',
  },

  school: {
    nombre: process.env.SCHOOL_NAME || 'Institución Educativa La Esperanza',
    nequi: process.env.PAYMENT_NEQUI || '',
    bancolombia: process.env.PAYMENT_BANCOLOMBIA || '',
    daviPlata: process.env.PAYMENT_DAVIPLATA || '',
    adminPhone: process.env.ADMIN_WHATSAPP_PHONE || '',
  },
};
