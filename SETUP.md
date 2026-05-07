# Canal de Pagos por WhatsApp — IE La Esperanza San Gil

## Requisitos

- Node.js 18+
- Una cuenta de **Meta for Developers** con una App de WhatsApp Business
- Un servidor con URL pública (o usar [ngrok](https://ngrok.com) para pruebas)

---

## 1. Configurar la App de Meta

1. Ir a [developers.facebook.com](https://developers.facebook.com) → crear App → tipo **Business**.
2. Agregar el producto **WhatsApp**.
3. Copiar:
   - **Token de acceso** (temporal para pruebas o permanente vía System User)
   - **Phone Number ID** del número de prueba o el tuyo
4. En *Webhooks* → configurar la URL: `https://TU_DOMINIO/webhook`
   - Verify Token: el valor que pongas en `WHATSAPP_VERIFY_TOKEN`
   - Suscribir a: `messages`

---

## 2. Variables de entorno

```bash
cp .env.example .env
# Editar .env con tus valores reales
```

Campos clave:

| Variable | Descripción |
|---|---|
| `WHATSAPP_TOKEN` | Token de acceso de Meta |
| `WHATSAPP_PHONE_NUMBER_ID` | ID del número WhatsApp Business |
| `WHATSAPP_VERIFY_TOKEN` | Token que inventas tú para el webhook |
| `ADMIN_API_KEY` | Clave para proteger el panel admin |
| `PAYMENT_NEQUI` | Número Nequi para recibir pagos |
| `PAYMENT_BANCOLOMBIA` | Datos cuenta Bancolombia |
| `PAYMENT_DAVIPLATA` | Número Daviplata |
| `ADMIN_WHATSAPP_PHONE` | Número del admin (ej: `5731XXXXXXXX`) |

---

## 3. Instalar y arrancar

```bash
npm install
node src/db/seed.js   # carga datos de ejemplo (opcional)
npm start             # producción
npm run dev           # desarrollo con recarga automática
```

---

## 4. Flujo de conversación

```
Padre escribe → Bot pide código de estudiante (primera vez)
             → Muestra menú principal
             → "💳 Pagos pendientes" → lista de cobros
             → Selecciona un cobro → datos bancarios
             → Padre realiza el pago (Nequi/Bancolombia/Daviplata)
             → Envía foto del comprobante
             → Bot confirma recepción + alerta al admin
             → Admin aprueba en el panel → pago marcado como pagado
```

---

## 5. API de administración

Todos los endpoints requieren el header `X-Api-Key: <ADMIN_API_KEY>`.

### Estudiantes
| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/api/admin/students` | Listar estudiantes |
| `POST` | `/api/admin/students` | Crear estudiante `{id, nombre, grado, grupo}` |
| `DELETE` | `/api/admin/students/:id` | Eliminar estudiante |

### Padres
| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/api/admin/parents` | Listar padres |
| `POST` | `/api/admin/parents` | Crear padre `{nombre, telefono, student_id}` |

### Cobros / Pagos
| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/api/admin/payments` | Listar (filtros: `?student_id=&estado=`) |
| `POST` | `/api/admin/payments` | Crear cobro `{student_id, concepto, monto, fecha_vencimiento}` |
| `PUT` | `/api/admin/payments/:id` | Actualizar cobro |
| `DELETE` | `/api/admin/payments/:id` | Eliminar cobro |

### Comprobantes
| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/api/admin/confirmaciones` | Ver comprobantes recibidos |
| `PUT` | `/api/admin/confirmaciones/:id` | Aprobar/rechazar `{estado: "aprobado"\|"rechazado", notas?}` |

### Ejemplo — crear cobro de pensión

```bash
curl -X POST https://TU_DOMINIO/api/admin/payments \
  -H "X-Api-Key: clave_admin_segura" \
  -H "Content-Type: application/json" \
  -d '{
    "student_id": "EST001",
    "concepto": "Pensión Junio 2025",
    "monto": 180000,
    "fecha_vencimiento": "2025-06-15"
  }'
```

### Ejemplo — aprobar comprobante

```bash
curl -X PUT https://TU_DOMINIO/api/admin/confirmaciones/1 \
  -H "X-Api-Key: clave_admin_segura" \
  -H "Content-Type: application/json" \
  -d '{"estado": "aprobado"}'
```

---

## 6. Pruebas locales con ngrok

```bash
ngrok http 3000
# Copia la URL https://xxxx.ngrok.io y úsala como webhook en Meta
```

---

## Estructura del proyecto

```
src/
  app.js                # Servidor Express
  config.js             # Variables de entorno
  db/
    index.js            # SQLite + esquema
    seed.js             # Datos de ejemplo
  handlers/
    paymentFlow.js      # Lógica del bot (máquina de estados)
  middleware/
    adminAuth.js        # Autenticación API key
  routes/
    webhook.js          # POST /webhook (Meta)
    admin.js            # /api/admin/*
  services/
    whatsapp.js         # Cliente Meta Cloud API
data/
  school.db             # Base de datos SQLite (se crea automáticamente)
```
