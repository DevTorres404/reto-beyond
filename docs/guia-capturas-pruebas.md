# Guía Paso a Paso para Capturas de Evidencia (`P01`–`P10` + `RF12`)

Esta guía detalla exactamente qué hacer en tu dispositivo **Android físico** (y qué comandos ejecutar en `server-torres` cuando aplica) para obtener las **11 capturas obligatorias** del Protocolo de Supervivencia y guardarlas con los nombres exactos en `evidence/screenshots/`.

---

## Preparación previa (antes de empezar)

1. **Descargar e instalar la APK** en tu celular Android (sin conectar a Metro ni Expo Go):
   - GitHub Release `v1.0.0`: `https://github.com/DevTorres404/reto-beyond/releases/download/v1.0.0/rutastock-v1.0.0.apk`
   - Expo EAS directo: `https://expo.dev/artifacts/eas/syigpEo8_hJqOyfXa6E0lYXEF3_LUBTFepPBpf9jcnY.apk`
2. **Credenciales de prueba (producción `https://rutastock-api.labtorres.me`)**:
   - **Repartidor 1 (Ruta Santa Elena — La Libertad)**: `carlos.mendoza@rutastock.local` / `RutaStock2026!`
   - **Repartidor 2 (Ruta La Libertad Sur — Santa Elena)**: `elena.vasquez@rutastock.local` / `RutaStock2026!`
3. **Consejo clave para todas las capturas**: deja visible la **barra de estado de Android** (hora, ícono de Wi-Fi/4G o ícono de **Modo Avión**), porque demuestra visualmente el estado real de la red en cada prueba.

---

## Secuencia de las 11 Capturas (`P01`–`P10` + `RF12`)

### 1. `P01` — Instalación y arranque autónomo de la APK
- **Nombre del archivo**: `evidence/screenshots/P01-apk-install-launch.png`
- **Qué hacer**:
  1. Instala `rutastock-v1.0.0.apk` en el celular Android.
  2. Abre la app **RutaStock** desde el ícono del lanzador de Android (asegúrate de que aparezca la pantalla de **Inicio de sesión** con el logo de RutaStock).
- **Qué debe verse en la captura**: la pantalla de **Inicio de sesión** cargada limpiamente desde la APK instalada (opcional: también puedes tomar una captura previa del ícono de RutaStock instalado en el menú de Android).

---

### 2. `P02` — Inicio de sesión y carga real desde el Backend HTTPS
- **Nombre del archivo**: `evidence/screenshots/P02-login-sync-online.png`
- **Qué hacer**:
  1. Con Wi-Fi o datos móviles activos, inicia sesión con `carlos.mendoza@rutastock.local` y `RutaStock2026!`.
  2. Espera a que termine la sincronización inicial y cargue la pantalla **Inicio / Resumen operativo**.
- **Qué debe verse en la captura**:
  - Estado **Online** en la barra superior + fecha/hora de **Última sincronización**.
  - Datos reales de **Ruta Santa Elena — La Libertad** (4 pedidos, tarjeta de **Próxima parada**: *Despensa Su Economía*, Av. Francisco Pizarro y 10 de Agosto, Santa Elena).

---

### 3. `P03` — Activación de modo avión y detección Offline
- **Nombre del archivo**: `evidence/screenshots/P03-airplane-offline-banner.png`
- **Qué hacer**:
  1. Con la app abierta en **Inicio** o **Mi ruta**, baja el panel de Android y activa **Modo Avión** (verifica que Wi-Fi y datos móviles queden apagados).
  2. Regresa a la app y espera 1–2 segundos.
- **Qué debe verse en la captura**:
  - Ícono de **Modo Avión** visible en la barra de estado de Android.
  - Banner naranja/oscuro **Offline** visible arriba, manteniendo los datos locales de Santa Elena en pantalla sin errores ni cierres.

---

### 4. `P04` — Cierre total y arranque en frío sin Internet
- **Nombre del archivo**: `evidence/screenshots/P04-cold-start-offline.png`
- **Qué hacer**:
  1. **Manteniendo el Modo Avión activado**, abre el selector de apps recientes de Android y desliza **RutaStock** para cerrarla por completo (o ve a *Ajustes → Apps → RutaStock → Forzar detención*).
  2. Vuelve a abrir **RutaStock** desde su ícono sin activar Internet.
- **Qué debe verse en la captura**:
  - Ícono de **Modo Avión** en la barra superior de Android.
  - La app abierta directamente en **Inicio / Resumen operativo** (sin quedarse colgada ni pedir login) mostrando el banner **Offline**, los contadores locales y la marca de **Última sincronización**.

---

### 5. `P05` — Navegación y consulta offline sobre SQLite
- **Nombre del archivo**: `evidence/screenshots/P05-offline-browse-details.png`
- **Qué hacer**:
  1. Todavía en **Modo Avión**, navega por **Mi ruta**, **Tiendas** (prueba buscar `"Despensa"`), entra al **Detalle de tienda** (*Despensa Su Economía* o *Mantekilla Markett*) y abre **Pedidos** o **Productos**.
  2. Toma la captura en **Mi ruta** o en **Detalle de tienda / Pedidos** donde se vean claramente los datos de Santa Elena + el botón **Abrir en Google Maps** + el aviso de modo offline.
- **Qué debe verse en la captura**:
  - Ícono de **Modo Avión** activo + banner **Offline**.
  - Listado o detalle completo cargado desde SQLite (dirección de Santa Elena, productos o paradas) y `Última sync` visible.

---

### 6. `P06` — Intento de confirmar entrega sin conexión (Degradación controlada)
- **Nombre del archivo**: `evidence/screenshots/P06-offline-delivery-blocked.png`
- **Qué hacer**:
  1. Todavía en **Modo Avión**, ve a **Pedidos** y abre el detalle de un pedido en estado `PENDIENTE` (por ejemplo, `ORD-2026-1001`).
  2. Desplázate hasta la sección de confirmación de entrega.
- **Qué debe verse en la captura**:
  - Ícono de **Modo Avión** activo.
  - Pedido en estado `PENDIENTE`.
  - Banner/aviso de **degradación controlada** indicando que **se requiere confirmación del servidor** y el botón de confirmar bloqueado/controlado (nunca marcado como entregado).

---

### 7. `P07` — Reconexión y actualización de `last_sync_at`
- **Nombre del archivo**: `evidence/screenshots/P07-reconnect-sync-updated.png`
- **Qué hacer**:
  1. Desactiva el **Modo Avión** y espera a que el teléfono recupere Wi-Fi o datos móviles.
  2. Ve a la pantalla **Sincronización** (o espera el refresco automático) y pulsa **Actualizar ahora**.
- **Qué debe verse en la captura**:
  - Wi-Fi/datos activos en la barra de Android.
  - Estado **Online** y una **nueva hora** en **Última sincronización exitosa** (más reciente que la de `P02`/`P04`).

---

### 8. `P08` — Cambio remoto en PostgreSQL reflejado localmente
- **Nombre del archivo**: `evidence/screenshots/P08-remote-change-reflected.png`
- **Qué hacer**:
  1. Desde tu PC, modifica la nota del pedido `ORD-2026-1001` directamente en el PostgreSQL de `server-torres`:
     ```powershell
     ssh ubuntu@server-torres 'cd ~/apps/reto-beyond && set -a && . ./.env && set +a && docker exec rutastock-postgres psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "UPDATE orders SET notes = '\''[ACTUALIZADO EN SERVIDOR P08] Entregar con factura firmada.'\'', updated_at = NOW() WHERE order_number = '\''ORD-2026-1001'\'';"'
     ```
  2. En el celular, ve a **Sincronización** y pulsa **Actualizar ahora**.
  3. Abre el pedido `ORD-2026-1001` en la app (puedes activar Modo Avión después para comprobar que el cambio quedó guardado en SQLite).
- **Qué debe verse en la captura**: el detalle del pedido `ORD-2026-1001` mostrando exactamente el texto `[ACTUALIZADO EN SERVIDOR P08] Entregar con factura firmada.`.

---

### 9. `P09` — Backend detenido con Internet activo en el celular
- **Nombre del archivo**: `evidence/screenshots/P09-backend-down-internet-on.png`
- **Qué hacer**:
  1. **Deja el Wi-Fi / datos móviles ACTIVOS** en el teléfono.
  2. Desde tu PC, detén únicamente el contenedor `backend` en `server-torres` (sin tocar la base de datos):
     ```powershell
     ssh ubuntu@server-torres "cd ~/apps/reto-beyond && docker compose stop backend"
     ```
  3. En el celular, ve a **Sincronización** (o **Inicio**) y pulsa **Actualizar ahora**; espera ~5 segundos a que venza la sonda `/api/health`.
- **Qué debe verse en la captura**:
  - Ícono de **Wi-Fi / 4G ACTIVO** en la barra de Android (NO modo avión).
  - Estado **Backend no disponible** (diferenciado claramente de *Offline*) y los datos locales de Santa Elena todavía accesibles.

---

### 10. `P10` — Recuperación del Backend sin reinstalar la APK
- **Nombre del archivo**: `evidence/screenshots/P10-backend-recovered-online.png`
- **Qué hacer**:
  1. Desde tu PC, vuelve a iniciar el contenedor `backend` en `server-torres`:
     ```powershell
     ssh ubuntu@server-torres "cd ~/apps/reto-beyond && docker compose start backend"
     ```
  2. Espera ~5 segundos y verifica en tu PC que `https://rutastock-api.labtorres.me/api/health` responde `200 OK`.
  3. En el celular (**sin reinstalar ni borrar datos de la app**), pulsa **Actualizar ahora** en **Sincronización**.
- **Qué debe verse en la captura**:
  - Retorno limpio a estado **Online** con nueva marca horaria de sincronización (y opcionalmente, confirmación exitosa de entrega si deseas mostrar también escritura remota).

---

### 11. `RF12` — Cierre de sesión seguro y aislamiento multiusuario
- **Nombre del archivo**: `evidence/screenshots/RF12-user-isolation.png`
- **Qué hacer**:
  1. En **Sincronización**, pulsa **Cerrar sesión segura** (esto limpia `SecureStore` y purga las tablas locales de Carlos Mendoza en SQLite).
  2. Inicia sesión con la segunda cuenta: `elena.vasquez@rutastock.local` / `RutaStock2026!`.
  3. Abre **Inicio** o **Mi ruta**.
- **Qué debe verse en la captura**:
  - Datos exclusivos de **Elena Vásquez**: **Ruta La Libertad Sur — Santa Elena** (*Minimarket Salinas*, *Despensa Eugenio Espejo*, *Bazar y Despensa K y B*, *Tienda Lolita*) sin ningún rastro de las tiendas o pedidos de Carlos Mendoza.

---

## Cómo entregar las capturas después de tomarlas

1. Copia las 11 imágenes desde tu celular a la carpeta:
   `c:\Users\Damian\Documents\workspace\reto-beyond\evidence\screenshots\`
2. Anota estos 2 datos de tu celular para completar la tabla en `docs/pruebas.md`:
   - **Modelo del teléfono** (ej. *Samsung Galaxy A54* / *Xiaomi Redmi Note 13*)
   - **Versión de Android** (ej. *Android 14*)
3. **Bono para el video (5–8 min)**: puedes grabar la pantalla del celular haciendo este mismo recorrido (`P02` → `P03` → `P04` → `P05` → `P06` → `P07` → `P09` → `P10` → `RF12`) y narrarlo entre los 3 integrantes para cubrir todos los puntos de la Sección 12 del reto en una sola toma limpia.
