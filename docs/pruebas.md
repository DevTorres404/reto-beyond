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

> [!IMPORTANT]
> Las pruebas `P01`–`P10` y `RF12` deben ejecutarse en un **dispositivo Android físico** con la APK Release instalada de forma autónoma (sin Metro, sin Expo Go y sin cable de depuración). Mientras no se complete dicha ejecución en hardware real, su estado permanece explícitamente como **`[PENDIENTE — ejecutar en Android físico]`**.

### 2.1 Matriz de Ejecución y Evidencias

| ID | Escenario | Pasos de ejecución en Android físico | Resultado esperado | Evidencia esperada | Estado |
| :-: | :--- | :--- | :--- | :--- | :---: |
| **P01** | Instalación y arranque de APK | Instalar `rutastock-v1.0.0.apk` descargada desde GitHub Releases en Android sin Metro ni Expo Go y abrir la app. | La aplicación instala y abre pantalla de inicio de sesión de forma autónoma (`RF01`, `RNF11`). | `evidence/screenshots/P01-apk-install-launch.png` | `[PENDIENTE — ejecutar en Android físico]` |
| **P02** | Login y carga real desde backend HTTPS | Iniciar sesión con `carlos.mendoza@rutastock.local` con Internet activo apuntando a `https://rutastock-api.labtorres.me/api`. | Autenticación JWT exitosa, sincronización atómica (`Online`), carga de Ruta Norte, 5 tiendas, 12 productos y 6 pedidos reales + `last_sync_at`. | `evidence/screenshots/P02-login-sync-online.png` | `[PENDIENTE — ejecutar en Android físico]` |
| **P03** | Modo avión y reconocimiento offline | Activar modo avión en el dispositivo Android con la app abierta. | `ConnectivityBanner` cambia a **Offline** sin bloqueos ni cierres inesperados (`RF08`). | `evidence/screenshots/P03-airplane-offline-banner.png` | `[PENDIENTE — ejecutar en Android físico]` |
| **P04** | Cierre total y arranque en frío sin Internet | Con modo avión activo, forzar cierre completo del proceso desde recientes/Ajustes de Android y volver a abrir la APK. | `BootstrapSessionUseCase` valida `SecureStore` + SQLite y abre Resumen Operativo directamente en estado **Offline** (`RF06`). | `evidence/screenshots/P04-cold-start-offline.png` | `[PENDIENTE — ejecutar en Android físico]` |
| **P05** | Navegación y consulta offline en SQLite | Sin Internet, recorrer Resumen, Mi ruta, Tiendas (búsqueda), Detalle de tienda, Pedidos (filtros), Detalle de pedido y Productos. | Todas las pantallas cargan instantáneamente desde SQLite con datos consistentes y `LastSyncBadge` visible (`RF07`, `RF10`). | `evidence/screenshots/P05-offline-browse-details.png` | `[PENDIENTE — ejecutar en Android físico]` |
| **P06** | Entrega offline rechazada sin falso éxito | En modo avión, abrir un pedido `PENDIENTE` e intentar confirmar entrega. | La app bloquea la operación explicando que requiere confirmación del servidor; el pedido sigue `PENDIENTE` en SQLite (`RF11`). | `evidence/screenshots/P06-offline-delivery-blocked.png` | `[PENDIENTE — ejecutar en Android físico]` |
| **P07** | Reconexión y actualización de `last_sync_at` | Desactivar modo avión y esperar detección automática o pulsar *Actualizar ahora* en Sincronización. | Transición `Offline` → `Sincronizando` → `Online` con nueva marca horaria en `last_sync_at` (`RF09`, `RF10`). | `evidence/screenshots/P07-reconnect-sync-updated.png` | `[PENDIENTE — ejecutar en Android físico]` |
| **P08** | Cambio remoto en PostgreSQL reflejado en SQLite | Modificar un pedido o nota en PostgreSQL remoto (vía admin/SQL) y sincronizar desde la APK. | El cambio del servidor aparece reflejado en la vista local y persiste al volver a modo avión (`RF04`, `RF09`). | `evidence/screenshots/P08-remote-change-reflected.png` | `[PENDIENTE — ejecutar en Android físico]` |
| **P09** | Backend detenido con Internet activo | Mantener Wi-Fi/datos activos en el teléfono y detener temporalmente el servicio `backend` (o túnel HTTPS); pulsar *Actualizar ahora*. | La sonda `/api/health` vence a los `5 s`, muestra **Backend no disponible** (distinto de *Offline*) y mantiene consultas SQLite operativas (`RF08`). | `evidence/screenshots/P09-backend-down-internet-on.png` | `[PENDIENTE — ejecutar en Android físico]` |
| **P10** | Recuperación de backend sin reinstalar APK | Restablecer el servicio `backend` y pulsar *Actualizar ahora* sin reiniciar ni reinstalar la APK. | Transición `Backend no disponible` → `Sincronizando` → `Online` y entrega remota operable nuevamente (`RNF02`). | `evidence/screenshots/P10-backend-recovered-online.png` | `[PENDIENTE — ejecutar en Android físico]` |
| **RF12** | Logout atómico y aislamiento multiusuario | Cerrar sesión de `carlos.mendoza@rutastock.local` e iniciar sesión con `elena.vasquez@rutastock.local`. | `UserPurgeDao` purga las 10 tablas del usuario previo y `SecureStore`; solo se visualizan Ruta Sur, 3 tiendas y 3 pedidos de Elena. | `evidence/screenshots/RF12-user-isolation.png` | `[PENDIENTE — ejecutar en Android físico]` |

---

## 3. Registro de Ejecución en Dispositivo Físico

Completar tras ejecutar la matriz anterior y almacenar reportes/capturas en `evidence/test-results/` y `evidence/screenshots/`:

| Campo | Valor |
| :--- | :--- |
| **Fecha de ejecución en dispositivo** | `[PENDIENTE: YYYY-MM-DD]` |
| **Modelo Android y versión de SO** | `[PENDIENTE: Modelo / Android XX]` |
| **Versión de APK probada** | `[PENDIENTE: rutastock-v1.0.0.apk]` |
| **Reporte de resultados** | `[PENDIENTE: evidence/test-results/survival-report-v1.0.0.md]` |
