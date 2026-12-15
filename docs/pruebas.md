# Pruebas Automatizadas y Protocolo de Supervivencia — RutaStock

Este documento resume la verificación automatizada ejecutada sobre el código actual y define el **Protocolo de Pruebas de Supervivencia (`P01`–`P10`) + aislamiento multiusuario (`RF12`)** listo para ejecutarse y evidenciarse en un dispositivo Android físico con la APK compilada.

---

## 1. Resultados de Verificación Automatizada (Ejecutados)

| Componente | Suite / Verificación | Comando | Resultado | Estado |
| :--- | :--- | :--- | :--- | :---: |
| **Backend (`backend/`)** | Pruebas unitarias (Jest) | `npm --prefix backend test` | **22** pruebas aprobadas | ✅ Aprobado |
| **Backend (`backend/`)** | Pruebas E2E (Supertest + PostgreSQL) | `npm --prefix backend run test:e2e` | **53** pruebas aprobadas | ✅ Aprobado |
| **Backend (`backend/`)** | Total pruebas automatizadas | — | **75** pruebas (`22` unit + `53` e2e) | ✅ Aprobado |
| **Backend (`backend/`)** | Tipado estricto y lint | `npm --prefix backend run typecheck` · `lint` | Código de salida `0` | ✅ Aprobado |
| **Frontend Móvil (`mobile/`)** | Pruebas unitarias e integración (Jest) | `npm --prefix mobile test` | **99** pruebas en **20** suites aprobadas | ✅ Aprobado |
| **Frontend Móvil (`mobile/`)** | Tipado estricto y lint (incl. fronteras de capa) | `npm --prefix mobile run typecheck` · `lint` | Código de salida `0` | ✅ Aprobado |
| **Despliegue HTTPS en vivo** | Sonda pública de salud | `GET https://rutastock-api.labtorres.me/api/health` | `200 OK` (`status: "ok"`, `database: "up"`) | ✅ Verificado |

### Cobertura Funcional Cubierta por Suites Automatizadas

- **Backend (75 pruebas)**: `AllExceptionsFilter`, `SanitizedLoggerService` (cero fugas de JWT/contraseñas), `/api/health` (`200` vs `503`), login/logout/me, RBAC y aislamiento `403` entre repartidores, lecturas de tiendas/productos/pedidos/rutas, `GET /api/sync/changes` incremental y `POST /api/deliveries` (`201`, replay idempotente `200`, `409 IDEMPOTENCY_KEY_MISMATCH`, `409 ORDER_ALREADY_FINALIZED`, validaciones condicionales).
- **Mobile (99 pruebas / 20 suites)**: migración SQLite `v001_initial`, `UserPurgeDao` atómico (`RF12`), `SessionVault`, `HttpClient` con `AbortController`, `HealthProbe`, máquina de 5 estados, `FullSyncService` con `COMMIT`/`ROLLBACK`, `BootstrapSessionUseCase` offline (`P04`), repositorios Local-First (`P05`), `ConfirmDeliveryUseCase` con degradación controlada (`RF11`, `P06`), cola Nivel 3, enlaces Google Maps de Santa Elena, refresco por foco/sincronización y pantallas/componentes clave.

---

## 2. Protocolo de Pruebas de Supervivencia en Android Físico (`P01`–`P10` + `RF12`)

> [!NOTE]
> Todas las pruebas `P01`–`P10` y `RF12` fueron ejecutadas y evidenciadas el **2026-12-14** en un **dispositivo Android físico** con `rutastock-v1.0.0.apk` instalada de forma autónoma (sin Metro, sin Expo Go y sin cable de depuración), contra el backend HTTPS en producción (`https://rutastock-api.labtorres.me/api`).

### 2.1 Matriz de Ejecución y Evidencias

| ID | Escenario | Pasos de ejecución en Android físico | Resultado esperado | Evidencia capturada | Estado |
| :-: | :--- | :--- | :--- | :--- | :---: |
| **P01** | Instalación y arranque de APK | Instalar `rutastock-v1.0.0.apk` descargada desde GitHub Releases en Android sin Metro ni Expo Go y abrir la app. | La aplicación instala y abre pantalla de inicio de sesión de forma autónoma (`RF01`, `RNF11`). | [`P01-apk-install-launch.png`](../evidence/screenshots/P01-apk-install-launch.png) | ✅ Aprobado |
| **P02** | Login y carga real desde backend HTTPS | Iniciar sesión con `carlos.mendoza@rutastock.local` con Internet activo apuntando a `https://rutastock-api.labtorres.me/api`. | Autenticación JWT exitosa, sincronización atómica (`Online`), carga de Ruta Santa Elena — La Libertad, 4 tiendas reales, 12 productos y 4 pedidos + `last_sync_at`. | [`P02-login-sync-online.png`](../evidence/screenshots/P02-login-sync-online.png) | ✅ Aprobado |
| **P03** | Modo avión y reconocimiento offline | Activar modo avión en el dispositivo Android con la app abierta. | `ConnectivityBanner` cambia a **Offline** sin bloqueos ni cierres inesperados (`RF08`). | [`P03-airplane-offline-banner.png`](../evidence/screenshots/P03-airplane-offline-banner.png) | ✅ Aprobado |
| **P04** | Cierre total y arranque en frío sin Internet | Con modo avión activo, forzar cierre completo del proceso desde recientes/Ajustes de Android y volver a abrir la APK. | `BootstrapSessionUseCase` valida `SecureStore` + SQLite y abre Resumen Operativo directamente en estado **Offline** (`RF06`). | [`P04-cold-start-offline.png`](../evidence/screenshots/P04-cold-start-offline.png) | ✅ Aprobado |
| **P05** | Navegación y consulta offline en SQLite | Sin Internet, recorrer Resumen, Mi ruta, Tiendas (búsqueda), Detalle de tienda, Pedidos (filtros), Detalle de pedido y Productos. | Todas las pantallas cargan instantáneamente desde SQLite con datos consistentes y `LastSyncBadge` visible (`RF07`, `RF10`). | [`P05-offline-browse-details.png`](../evidence/screenshots/P05-offline-browse-details.png) | ✅ Aprobado |
| **P06** | Entrega offline rechazada sin falso éxito | En modo avión, abrir un pedido `PENDIENTE` e intentar confirmar entrega. | La app bloquea la operación explicando que requiere confirmación del servidor; el pedido sigue `PENDIENTE` en SQLite (`RF11`). | [`P06-offline-delivery-blocked.png`](../evidence/screenshots/P06-offline-delivery-blocked.png) | ✅ Aprobado |
| **P07** | Reconexión y actualización de `last_sync_at` | Desactivar modo avión y esperar detección automática o pulsar *Actualizar ahora* en Sincronización. | Transición `Offline` → `Sincronizando` → `Online` con nueva marca horaria en `last_sync_at` (`RF09`, `RF10`). | [`P07-reconnect-sync-updated.png`](../evidence/screenshots/P07-reconnect-sync-updated.png) | ✅ Aprobado |
| **P08** | Cambio remoto en PostgreSQL reflejado en SQLite | Modificar la nota de `ORD-2026-1001` en PostgreSQL remoto y sincronizar desde la APK. | El cambio del servidor (`[ACTUALIZADO EN SERVIDOR P08]`) aparece reflejado en la vista local y persiste al volver a modo avión (`RF04`, `RF09`). | [`P08-remote-change-reflected.png`](../evidence/screenshots/P08-remote-change-reflected.png) | ✅ Aprobado |
| **P09** | Backend detenido con Internet activo | Mantener Wi-Fi/datos activos en el teléfono y detener temporalmente el servicio `backend`; pulsar *Actualizar ahora*. | La sonda `/api/health` vence a los `5 s`, muestra **Backend no disponible** (distinto de *Offline*) y mantiene consultas SQLite operativas (`RF08`). | [`P09-backend-down-internet-on.png`](../evidence/screenshots/P09-backend-down-internet-on.png) | ✅ Aprobado |
| **P10** | Recuperación de backend sin reinstalar APK | Restablecer el servicio `backend` y pulsar *Actualizar ahora* sin reiniciar ni reinstalar la APK. | Transición `Backend no disponible` → `Sincronizando` → `Online` y entrega remota operable nuevamente (`RNF02`). | [`P10-backend-recovered-online.png`](../evidence/screenshots/P10-backend-recovered-online.png) | ✅ Aprobado |
| **RF12** | Logout atómico y aislamiento multiusuario | Cerrar sesión de `carlos.mendoza@rutastock.local` e iniciar sesión con `elena.vasquez@rutastock.local`. | `UserPurgeDao` purga las 10 tablas del usuario previo y `SecureStore`; solo se visualizan Ruta La Libertad Sur y las 4 tiendas/pedidos de Elena. | [`RF12-user-isolation.png`](../evidence/screenshots/RF12-user-isolation.png) | ✅ Aprobado |

---

## 3. Registro de Ejecución en Dispositivo Físico

| Campo | Valor |
| :--- | :--- |
| **Fecha de ejecución en dispositivo** | `2026-12-14` |
| **Entorno de ejecución** | Dispositivo Android físico (APK autónoma sin Metro ni Expo Go) |
| **Versión de APK probada** | `rutastock-v1.0.0.apk` (`80.44 MB`, SHA-256 `1860EC89A369E587967BDFB2ACC2C3FDA346C905C9AEC9EA90025DA3FFB9BBDD`) |
| **Video de demostración y defensa** | https://youtu.be/5kVCotKBgwc |
| **Evidencias fotográficas** | 11 capturas en [`evidence/screenshots/`](../evidence/screenshots/) (`P01`–`P10` + `RF12`) |
