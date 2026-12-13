# Tareas de Frontend Móvil — RutaStock (`mobile/`)

Checklist ejecutable para el carril **Frontend Móvil** de **RutaStock** (`openspec/changes/rutastock-offline-first`). Marca cada casilla `- [ ]` → `- [x]` al verificar su criterio **Verificar**.

- **Stack**: `React Native` + `Expo` + `TypeScript` (strict) + `Expo Router` + `SQLite` (`expo-sqlite`) + `Expo SecureStore` + `NetInfo` + `jest-expo`
- **Referencia visual UI (9 pantallas)**: carpeta [`mockup/`](../../../mockup/) (`mockup/app.html`, `mockup/styles.css`, `mockup/app.js`, `mockup/index.html`) como guía visual y de interacción para las 9 pantallas de la Fase 13.
- **Índice maestro**: [tasks.md](./tasks.md) · **Carril paralelo**: [tasks-backend.md](./tasks-backend.md)
- **Progreso**: `33 / 38` tareas obligatorias completadas (`0 / 3` opcionales Nivel 3)

> [!NOTE]
> **Armonización obligatoria DTO ↔ SQLite (`idempotencyKey` ↔ `client_operation_id`)**:
> En todas las tareas de entregas y sincronización (Fases 9, 11, 13 y 16), el campo `idempotencyKey` (UUID v4) enviado en el DTO HTTP `CreateDeliveryRequestDto` (`POST /api/deliveries`) corresponde **1:1** con el identificador `client_operation_id` de las especificaciones en SQLite local (`deliveries.idempotency_key` y `pending_operations.client_operation_id`).

---

## Unidades de Trabajo Sugeridas (Frontend — PRs `<= 400` líneas)

| Unit | Goal | Likely PR | Focused test command | Runtime harness | Rollback boundary |
|------|------|-----------|----------------------|-----------------|-------------------|
| 7 | `[Frontend]` Scaffolding Expo + TS + Router, `jest-expo` y APK de humo `v0.1.0-apk-smoke` (Fase 8, ~290 lín.) | `PR-07` | `npm --prefix mobile test` | Instalación de `.apk` de humo en Android físico sin Metro ni Expo Go (`P01`) | Revertir `mobile/` inicial o volver al tag `v0.1.0-apk-smoke` |
| 8 | `[Frontend]` Motor SQLite (`PRAGMA user_version`), tablas por `owner_user_id`, purga y `SessionVault` (Fase 9, ~340 lín.) | `PR-08` | `npm --prefix mobile test -- src/database src/services/security` | N/A (capa local validada en arnés de integración SQLite/SecureStore) | Revertir `mobile/src/database/` y `mobile/src/services/security/` |
| 9 | `[Frontend]` `HttpClient` (`AbortController`), logger sanitizado y máquina de 5 estados (Fase 10, ~340 lín.) | `PR-09` | `npm --prefix mobile test -- src/services/http src/sync` | Sonda desde dispositivo a `/api/health` alternando red y caída de backend | Revertir `mobile/src/services/http/` y `mobile/src/sync/` |
| 10 | `[Frontend]` Repositorios Local-First y sincronización atómica con `ROLLBACK` (Fase 11, ~380 lín.) | `PR-10` | `npm --prefix mobile test -- src/repositories` | Sync real hacia SQLite + corte inducido preservando `last_sync_at` | Revertir `mobile/src/repositories/` y `FullSyncService` |
| 11 | `[Frontend]` Casos de uso Auth/Bootstrap offline/Logout + banners + Pantallas 1–3 (Fase 12 + `13.1`–`13.3`, ~370 lín.) | `PR-11` | `npm --prefix mobile test -- src/use-cases src/components` | Login real, cierre forzado en Android y reapertura en modo avión (`P02`–`P04`) | Revertir `src/use-cases/auth*`, `src/components/` y pantallas 1–3 |
| 12 | `[Frontend]` Pantallas 4–9 (Tiendas, Detalle tienda, Pedidos, Detalle pedido + entrega, Productos, Sync) (`13.4`–`13.8`, ~390 lín.) | `PR-12` | `npm --prefix mobile test -- src/features` | Recorrido offline de 9 pantallas (`P05`) y bloqueo degradado de entrega (`P06`) | Revertir pantallas `stores*`, `orders*`, `products.tsx`, `sync.tsx` y modal entrega |
| 13 | `[Ambos — Frontend]` Protocolo `P01`–`P10`, auditoría, APK `v1.0.0` en Releases, `README.md`, video y PDF (Fases 14–15) | `PR-13` | `npm --prefix mobile test` | Ejecución completa `P01`–`P10` en Android real + validación en modo incógnito | Revertir `docs/`, `evidence/`, `README.md` o republicar tag `v1.0.0` |
| 14 | `[Opcional — Frontend]` Nivel 3: Cola `pending_operations` (`PENDIENTE` vs `SINCRONIZADA`) y UI de cola/conflictos (Fase 16) | `PR-14` | `npm --prefix mobile test -- pending-operations` | `EXPO_PUBLIC_ENABLE_OFFLINE_WRITE_QUEUE=false` restaura comportamiento base `RF11` | Apagar flag `ENABLE_OFFLINE_WRITE_QUEUE=false` o revertir `PR-14` |

---

## Fases de Implementación Frontend Móvil (`mobile/`)

### Fase 8: [Frontend] Scaffolding Expo + TypeScript, Activación TDD y Compilación Temprana APK de Humo (`PR-07`)

- [x] **8.1** Inicializar `mobile/` con React Native + Expo + TypeScript estricto (`mobile/package.json`, `mobile/tsconfig.json` con `strict: true`, `mobile/.eslintrc.cjs`, `mobile/.env.example` con `EXPO_PUBLIC_API_BASE_URL`, `EXPO_PUBLIC_HEALTH_TIMEOUT_MS=5000`, `EXPO_PUBLIC_HTTP_TIMEOUT_MS=10000`, `EXPO_PUBLIC_ENABLE_OFFLINE_WRITE_QUEUE=false`), instalando `expo-router`, `expo-sqlite`, `expo-secure-store` y `@react-native-community/netinfo`. **Verificar**: `npm --prefix mobile run typecheck` y `npm --prefix mobile run lint` pasan en verde (`RNF04`, `RNF07`).
- [x] **8.2** Estructurar directorios por capas (`mobile/app/`, `src/components/`, `src/features/`, `src/use-cases/`, `src/repositories/`, `src/sync/`, `src/database/`, `src/services/http/`, `src/services/security/`) con regla ESLint `no-restricted-imports` que prohíba a `app/` y `src/features/` importar `HttpClient`, `expo-sqlite` o `expo-secure-store`. **Verificar**: `npm --prefix mobile run lint` falla ante cualquier violación de capas (`RNF04`).
- [x] **8.3** Configurar `jest-expo` y `@testing-library/react-native` en `mobile/jest.config.js` con dobles deterministas de módulos nativos, y activar `strict_tdd: true`, `testing.strict_tdd_effective: true` y `rules.apply.tdd: true` en `openspec/config.yaml`. **Verificar**: `npm --prefix mobile test` pasa en verde.
- [x] **8.4** Configurar `mobile/app.config.ts` (`android.package`, plugins nativos) y `mobile/eas.json` (`"buildType": "apk"` en `preview` y `production`), compilar la **APK temprana `v0.1.0-apk-smoke`** (EAS Build o `expo prebuild --platform android` + `./gradlew assembleRelease`) e instalarla en un dispositivo Android sin Metro ni Expo Go. **Verificar**: la APK instala y arranca en modo avión sin errores nativos (`RF01`, `RNF09`, `RNF11`, `P01`).

### Fase 9: [Frontend] Motor SQLite Transaccional por Usuario y Bóveda de Sesión (`PR-08`)

- [x] **9.1** **[RED]** Escribir pruebas fallidas en `mobile/src/database/__tests__/DatabaseClient.spec.ts` y `mobile/src/services/security/__tests__/SessionVault.spec.ts` cubriendo: migración `PRAGMA user_version = 1`, `ROLLBACK` ante excepción intermedia en `runInTransaction`, aislamiento por `owner_user_id`, purga completa de usuario y ciclo de vida en `Expo SecureStore`. **Verificar**: suite falla en estado RED (`RF05`, `RF12`, `RNF08`).
- [x] **9.2** **[GREEN]** Implementar `mobile/src/database/DatabaseClient.ts` (`WAL`, `foreign_keys = ON`, `BEGIN IMMEDIATE ... COMMIT / ROLLBACK` y recuperación limpia si falla una migración) y `mobile/src/database/migrations/v001_initial.ts` con `local_users_profile`, `stores`, `products`, `orders`, `order_items`, `routes`, `route_stops`, `deliveries` (donde `deliveries.idempotency_key` mapea **1:1** con `idempotencyKey` HTTP y `client_operation_id`), `sync_metadata` y `pending_operations` (inactiva para Nivel 3), indexadas por `owner_user_id`. **Verificar**: tests de DDL y transacciones pasan en verde (`RF05`, `RNF08`).
- [x] **9.3** **[GREEN]** Implementar `mobile/src/database/UserPurgeDao.ts` para borrar en una transacción atómica todos los registros de un `owner_user_id` saliente o previo. **Verificar**: prueba confirma `0` filas residuales del usuario purgado (`RF12`).
- [x] **9.4** **[GREEN/REFACTOR]** Implementar `mobile/src/services/security/SessionVault.ts` sobre `expo-secure-store` para `rutastock.access_token` y `rutastock.session_meta` (`userId`, `role`, `expiresAt`, `initialSyncCompleted`), sin almacenar tokens en SQLite ni texto plano. **Verificar**: `npm --prefix mobile test -- src/database src/services/security` pasa al 100 % (`RF03`, `RF06`, `RNF07`).

### Fase 10: [Frontend] Cliente HTTP con Timeouts Finitos, Logger Sanitizado y Máquina de 5 Estados (`PR-09`)

- [x] **10.1** **[RED]** Escribir pruebas fallidas en `mobile/src/services/http/__tests__/HttpClient.spec.ts` y `mobile/src/sync/__tests__/ConnectivityAndSyncManager.spec.ts` validando timeouts con `AbortController` (`5 s` en `/api/health`, `10 s` en API), errores tipados (`NetworkOfflineError`, `TimeoutError`, `BackendUnavailableError`, `UnauthorizedError`, `MalformedPayloadError`), logs sin JWT y transiciones entre `ONLINE`, `OFFLINE`, `BACKEND_UNAVAILABLE`, `SYNCING` y `SYNC_ERROR`. **Verificar**: suite falla en estado RED (`RF08`, `RNF02`, `RNF06`, `RNF10`).
- [x] **10.2** **[GREEN]** Implementar `mobile/src/services/observability/SanitizedLogger.ts` y `mobile/src/services/http/HttpClient.ts` con lectura Bearer desde `SessionVault`, `AbortController` y clasificación estructurada de fallos. **Verificar**: tests de `HttpClient` y logger pasan en verde (`RNF02`, `RNF06`, `RNF10`).
- [x] **10.3** **[GREEN]** Implementar `HealthProbe` (`GET /api/health` con timeout `5 s` comprobando `database === 'up'`) y `mobile/src/sync/ConnectivityAndSyncManager.ts` combinando `NetInfo` + `HealthProbe` para diferenciar modo avión/sin red (`OFFLINE`, `P03`) frente a backend caído con Internet activo (`BACKEND_UNAVAILABLE`, `P09`). **Verificar**: pruebas de los 5 estados pasan en verde (`RF08`, `P03`, `P09`).
- [x] **10.4** **[GREEN/REFACTOR]** Añadir hook reactivo `useConnectivityState` y reconexión con debounce en `ConnectivityAndSyncManager` para transicionar de `OFFLINE` o `BACKEND_UNAVAILABLE` a `SYNCING` → `ONLINE` cuando `/api/health` responda `200` sin reinstalar la APK (`P07`, `P10`). **Verificar**: `npm --prefix mobile test -- src/services/http src/sync` pasa al 100 %.

### Fase 11: [Frontend] Repositorios Local-First y Sincronización Completa Atómica con Rollback (`PR-10`)

- [x] **11.1** **[RED]** Escribir pruebas fallidas en `mobile/src/repositories/__tests__/` para `StoreRepository`, `ProductRepository`, `OrderRepository`, `RouteRepository`, `DeliveryRepository` y `FullSyncService` verificando: resolución inmediata desde SQLite en `OFFLINE`, `ROLLBACK` conservando snapshot previo y `last_sync_at` (`T1`) ante error HTTP/JSON corrupto, y rechazo de confirmación local de entregas sin HTTP `200/201`. **Verificar**: suite falla en estado RED (`RF07`, `RF09`–`RF11`, `RNF08`).
- [x] **11.2** **[GREEN]** Implementar `mobile/src/repositories/AuthRepository.ts`, `StoreRepository.ts` (listado, detalle y búsqueda local SQLite por nombre/código/zona) y `ProductRepository.ts` (catálogo, detalle y búsqueda SQLite por nombre/SKU) con lectura Local-First por `owner_user_id`. **Verificar**: tests pasan en verde (`RF03`, `RF07`, `RNF01`).
- [x] **11.3** **[GREEN]** Implementar `mobile/src/repositories/OrderRepository.ts` (resumen por estado, filtros locales `PENDIENTE`/`ENTREGADO`/`NO_ENTREGADO`/`INCIDENCIA` y detalle con `order_items`) y `RouteRepository.ts` (`route_stops` ordenadas por `stop_order ASC`). **Verificar**: tests de consulta offline pasan en verde (`RF07`, `P05`).
- [x] **11.4** **[GREEN]** Implementar `mobile/src/repositories/DeliveryRepository.ts` y la interfaz frontera `mobile/src/sync/PendingOperationQueue.ts` (`ENABLE_OFFLINE_WRITE_QUEUE=false` por defecto): genera UUID v4 enviado como `idempotencyKey` en `POST /api/deliveries` (mapeo **1:1** con `client_operation_id` en SQLite), solo muta `orders`, `route_stops` y `deliveries` tras HTTP `200/201`, y bloquea/rechaza en `OFFLINE` o `BACKEND_UNAVAILABLE` conservando `PENDIENTE`. **Verificar**: tests de entrega confirmada y degradación controlada (`RF11`, `P06`) pasan en verde.
- [x] **11.5** **[GREEN/REFACTOR]** Implementar `mobile/src/sync/PayloadValidators.ts` y `FullSyncService.ts` (`runFullSync(userId)`): descarga paralela (`auth/me`, `stores`, `products`, `orders/assigned`, `routes/current`), validación en memoria previa a SQL, escritura en `BEGIN IMMEDIATE ... COMMIT` actualizando `sync_metadata.last_sync_at`, o `ROLLBACK` + `SYNC_ERROR` ante cualquier fallo. **Verificar**: `npm --prefix mobile test -- src/repositories src/sync` pasa al 100 % (`RF09`, `RF10`, `RNF08`, `P07`, `P08`).

### Fase 12: [Frontend] Casos de Uso de Autenticación, Arranque Offline en Frío y Cierre de Sesión Atómico (`PR-11`)

- [x] **12.1** **[RED]** Escribir pruebas fallidas en `mobile/src/use-cases/__tests__/auth-session.use-cases.spec.ts` para: login + purga preventiva de otro `owner_user_id` + sync inicial (`LoginAndBootstrapUseCase`); arranque en frío en modo avión tras cierre total cuando `initialSyncCompleted === true` y existe `last_sync_at` (`BootstrapSessionUseCase`, `P04`); bloqueo sin sync previa o tras `401`; y purga SQLite + `SecureStore` en `LogoutUseCase` (`RF12`). **Verificar**: suite falla en estado RED.
- [x] **12.2** **[GREEN]** Implementar `mobile/src/use-cases/auth/LoginAndBootstrapUseCase.ts` y `BootstrapSessionUseCase.ts`, conectándolos en `mobile/app/_layout.tsx` para abrir `/(app)/(tabs)` sin red cuando la sesión local es válida, o `/(auth)/login` si no está inicializada. **Verificar**: tests de arranque offline (`RF06`, `P04`) pasan en verde.
- [x] **12.3** **[GREEN/REFACTOR]** Implementar `mobile/src/use-cases/auth/LogoutUseCase.ts` (`POST /api/auth/logout` best-effort `2 s`, cancelación de sync activa, `UserPurgeDao.purgeUserData(userId)` atómico, `SessionVault.clear()` y redirección a login) más invalidación controlada ante `401`. **Verificar**: `npm --prefix mobile test -- auth-session.use-cases` pasa al 100 % (`RF12`).

### Fase 13: [Frontend] Componentes Transversales Offline y Sistema Conectado de 9 Pantallas (`PR-11` y `PR-12`)

> **Guía visual**: tomar como referencia de diseño, jerarquía visual y flujos de las 9 pantallas los prototipos ubicados en `mockup/` (`mockup/app.html`, `mockup/styles.css`, `mockup/app.js`, `mockup/index.html`).

- [x] **13.1** **[RED → GREEN]** Crear tests y componentes en `mobile/src/components/` (siguiendo la referencia visual de `mockup/`): `ConnectivityBanner.tsx` (mensajes diferenciados para los 5 estados `Online`, `Offline`, `Backend no disponible`, `Sincronizando` no bloqueante y `Error de sincronización` con botón *Reintentar*), `LastSyncBadge.tsx` (`last_sync_at`, `RF10`) y `EmptyOrErrorState.tsx` (`RNF05`, `RNF06`). **Verificar**: `npm --prefix mobile test -- src/components` pasa en verde.
- [x] **13.2** **[RED → GREEN]** Implementar **Pantalla 1 — Inicio de sesión** (`mobile/app/(auth)/login.tsx` + `src/features/auth/LoginScreen.tsx`, referencia visual `mockup/`) vía `LoginAndBootstrapUseCase`, con indicador de carga finito y mensajes precisos ante `401`, falta de red o servidor no disponible. **Verificar**: test comprueba flujo de login y errores sin HTTP directo (`RF02`, `RF03`, `P02`).
- [x] **13.3** **[RED → GREEN]** Configurar layouts autenticados (`mobile/app/(app)/_layout.tsx` y `(tabs)/_layout.tsx` con `ConnectivityBanner` y `LastSyncBadge`) e implementar **Pantalla 2 — Inicio / Resumen operativo** (`(tabs)/index.tsx` + `GetOperationalSummaryUseCase`) y **Pantalla 3 — Mi ruta** (`(tabs)/route.tsx` + `GetCurrentRouteUseCase` con paradas ordenadas y enlaces a tienda/pedido), alineados visualmente con `mockup/`. **Verificar**: tests renderizan datos desde SQLite en `OFFLINE` (`RF02`, `RF07`, `P05`).
- [x] **13.4** **[RED → GREEN]** Implementar **Pantalla 4 — Tiendas** (`mobile/app/(app)/(tabs)/stores.tsx` + `SearchStoresUseCase` con búsqueda local instantánea en SQLite) y **Pantalla 5 — Detalle de tienda** (`mobile/app/(app)/stores/[id].tsx` + `GetStoreDetailUseCase` con dirección, contacto y pedidos asociados), tomando como guía `mockup/`. **Verificar**: tests validan búsqueda y detalle offline (`RF02`, `RF07`, `P05`).
- [x] **13.5** **[RED → GREEN]** Implementar **Pantalla 6 — Pedidos** (`mobile/app/(app)/(tabs)/orders.tsx` + `ListAssignedOrdersUseCase`, referencia `mockup/`) con filtros locales por estado (`TODOS`, `PENDIENTE`, `ENTREGADO`, `NO_ENTREGADO`, `INCIDENCIA`) y estado vacío claro. **Verificar**: test valida filtrado sobre SQLite sin conexión (`RF02`, `RF07`, `P05`).
- [x] **13.6** **[RED → GREEN]** Implementar **Pantalla 7 — Detalle de pedido** (`mobile/app/(app)/orders/[id].tsx` + `GetOrderDetailUseCase`) y `DeliveryConfirmationModal.tsx` vía `ConfirmDeliveryUseCase` (usando `idempotencyKey` UUID v4 mapeado **1:1** a `client_operation_id`, referencia `mockup/`): muestra líneas, cantidades, totales y estado; en `OFFLINE`, `BACKEND_UNAVAILABLE` o fallo/timeout de `POST /api/deliveries`, **impide marcar como entregada, informa que se requiere confirmación del servidor y mantiene el pedido `PENDIENTE` (`RF11`, `P06`)**. **Verificar**: tests validan confirmación `201` y degradación estricta en `OFFLINE`/`BACKEND_UNAVAILABLE`.
- [x] **13.7** **[RED → GREEN]** Implementar **Pantalla 8 — Productos** (`mobile/app/(app)/(tabs)/products.tsx` + vista de detalle local + `SearchProductsUseCase`, referencia `mockup/`) mostrando SKU, descripción, unidad, precio y estado desde SQLite. **Verificar**: test valida búsqueda por SKU/nombre y detalle offline (`RF02`, `RF07`, `P05`).
- [x] **13.8** **[RED → GREEN]** Implementar **Pantalla 9 — Sincronización y configuración** (`mobile/app/(app)/sync.tsx` + `ManualSyncUseCase` + `LogoutUseCase`, referencia `mockup/`) mostrando estado separado de red vs servidor (`/api/health`), `last_sync_at`, último error, botón *Actualizar ahora* y *Cerrar sesión segura*. **Verificar**: tests validan sincronización manual y purga en logout (`RF08`–`RF10`, `RF12`).

---

## Integración, Supervivencia `P01`–`P10` y Entrega (Responsabilidad Frontend — `PR-13`)

> Incluye tanto las tareas exclusivas de Frontend (`14.3`, `15.1`) como las tareas compartidas (`[Ambos]`) de las Fases 14 y 15 ejecutadas en dispositivo Android real.

- [ ] **14.1** **[Ambos]** Apuntar `mobile/` al endpoint **HTTPS** público del `backend/`, compilar la APK candidata (`v1.0.0-rc1`) e instalarla en un terminal físico Android sin servidor de desarrollo, sin IDE, sin Metro y sin Expo Go. **Verificar**: arranque autónomo contra backend HTTPS real (`RF01`, `RNF07`, `RNF11`).
- [ ] **14.2** **[Ambos]** Ejecutar y guardar evidencias en `evidence/screenshots/` y `evidence/test-results/` para **`P01`** (instalación y ejecución de APK) y **`P02`** (login con `carlos.mendoza@rutastock.local` y carga de ruta, tiendas, productos y pedidos reales desde PostgreSQL). **Verificar**: evidencias `P01` y `P02` completas (`RF01`, `RF03`, `RF04`).
- [ ] **14.3** **[Frontend]** Ejecutar y evidenciar en modo avión real (Wi-Fi y datos desactivados): **`P03`** (detección de estado `Offline`), **`P04`** (cierre total forzado en Android y reapertura sin red restaurando sesión y datos), **`P05`** (consulta, búsqueda y navegación offline de listados y detalles) y **`P06`** (intento de entrega offline rechazado sin falso éxito, conservando `PENDIENTE`). **Verificar**: evidencias `P03`–`P06` sin cierres inesperados ni bloqueos (`RF05`–`RF08`, `RF11`).
- [ ] **14.4** **[Ambos]** Ejecutar y evidenciar recuperación y resiliencia remota: **`P07`** (reconexión y actualización de `last_sync_at`), **`P08`** (modificación de dato en PostgreSQL reflejada localmente tras sincronizar), **`P09`** (detención del `backend` manteniendo Internet activo en el móvil → estado `Backend no disponible` con consulta local operativa), **`P10`** (restablecimiento del `backend` → `Sincronizando` → `Online` sin reinstalar APK) y **aislamiento `RF12`** (logout e ingreso con `elena.vasquez@rutastock.local` sin rastros del usuario previo). **Verificar**: evidencias `P07`–`P10` y `RF12` registradas en `docs/pruebas.md`.
- [x] **14.5** **[Ambos]** Realizar auditoría final de seguridad y pruebas: verificar cero `.env`/secretos/tokens en historial Git, plantillas `.env.example` completas, logs sin credenciales (`RNF10`) y `100 %` de aprobación en `npm --prefix backend test`, `npm --prefix backend run test:e2e` y `npm --prefix mobile test`. **Verificar**: suites automatizadas y escaneo de secretos en verde (`RNF07`, `RNF10`).
- [x] **15.1** **[Frontend]** Compilar el binario final `rutastock-v1.0.0.apk` contra el Backend HTTPS público, calcular su hash SHA-256 y validar instalación limpia en dispositivo Android. **Verificar**: `releases/rutastock-v1.0.0.apk` (`80.39 MB`, SHA-256 `5AB9497269BE341A9441ABADEA24A3814A26991561489A807F9A31D73EA1BACB`) compilado vía EAS Build contra `https://rutastock-api.labtorres.me` (`RF01`, `RNF11`).
- [x] **15.2** **[Ambos]** Publicar repositorio público en GitHub con `backend/`, `mobile/`, `docs/` y `evidence/`, etiquetar `v1.0.0` y crear **GitHub Release `v1.0.0`** adjuntando `rutastock-v1.0.0.apk`. **Verificar**: https://github.com/DevTorres404/reto-beyond y https://github.com/DevTorres404/reto-beyond/releases/tag/v1.0.0 publicados con `rutastock-v1.0.0.apk`.
- [x] **15.3** **[Ambos]** Completar `docs/arquitectura.md`, `docs/modelo-datos.md`, `docs/api.md`, `docs/estrategia-offline.md`, `docs/pruebas.md` y el **`README.md` raíz con los 14 puntos obligatorios** (1. nombre/descripción, 2. integrantes, 3. tecnologías/justificación, 4. instalación, 5. compilación APK, 6. servicios remotos, 7. arquitectura/diagrama, 8. persistencia local, 9. estrategia offline, 10. errores/recuperación, 11. resultados `P01`–`P10`, 12. limitaciones/opcionales, 13. enlace APK, 14. enlace video). **Verificar**: checklist confirma cumplimiento íntegro de los 14 apartados (`RNF09`). *(Pendiente solo pegar URLs finales de GitHub Release y video tras publicación.)*
- [ ] **15.4** **[Ambos]** Grabar y publicar con acceso público el **video de defensa técnica (5 a 8 minutos)** con todos los integrantes demostrando en dispositivo real APK, consumo remoto, SQLite, modo avión, cierre y reinicio offline, consulta local, reconexión, caída/recuperación del backend y conclusiones. **Verificar**: duración `5:00`–`8:00` min y reproducción pública sin permisos.
- [x] **15.5** **[Ambos]** Generar **`GrupoXX_BeyondTheBrowser.pdf`** con los 9 campos requeridos (asignatura, proyecto, integrantes, tecnología, descripción, enlace repo GitHub, enlace APK en Releases, enlace video y ejecutables adicionales si aplica) y verificar cada enlace en navegación privada. **Verificar**: `docs/entregables/Grupo06_BeyondTheBrowser.pdf` compilado con Tectonic (`exit 0`). *(Recompilar y verificar enlaces en incógnito al pegar URLs de GitHub y video.)*

---

## Opcional — Nivel 3 (Frontend — `PR-14`)

> [!WARNING]
> **Bloqueada hasta completar el 100 % de las tareas obligatorias**: Estas tareas son estrictamente opcionales y solo pueden iniciarse tras verificar `RF01`–`RF12` y `P01`–`P10` en APK real. Permanecen aisladas bajo `EXPO_PUBLIC_ENABLE_OFFLINE_WRITE_QUEUE` (`false` por defecto).

- [ ] **16.2** **[Opcional — Frontend]** Implementar con TDD `mobile/src/sync/SqlitePendingOperationQueue.ts` sobre `pending_operations`: con `ENABLE_OFFLINE_WRITE_QUEUE=true`, guarda entregas offline con `client_operation_id` UUID v4 (mapeado **1:1** a `idempotencyKey`), estado `PENDIENTE` y `orders.sync_origin = 'LOCAL_PENDING'` sin presentarlas como confirmadas. **Verificar**: test confirma persistencia `PENDIENTE` tras reinicio (`RNF08`).
- [ ] **16.3** **[Opcional — Frontend]** Implementar vaciado FIFO al reconectar enviando `POST /api/deliveries` con `idempotencyKey = client_operation_id`, marcando `SINCRONIZADA` tras HTTP `200/201` o `CONFLICTO` visible ante HTTP `409` sin sobrescritura silenciosa. **Verificar**: tests de replay y conflicto `409` pasan en verde.
- [ ] **16.4** **[Opcional — Frontend]** Añadir etiquetas diferenciadas `PENDIENTE (no confirmada)` vs `SINCRONIZADA` y bandeja de cola/conflictos en `Pedidos`, `Detalle de pedido` y `Sincronización`. **Verificar**: validación visual en APK distingue ambos estados.

---

## Matriz de Trazabilidad Frontend (`RF01`–`RF12`, `RNF01`–`RNF11`, `P01`–`P10`)

### 1. Requisitos Funcionales (`RF01`–`RF12`)

| ID | Requisito | Tareas Frontend (`mobile/`) | Integración (`Frontend` / `Ambos`) |
| :--- | :--- | :--- | :--- |
| **RF01** | APK instalable e independiente | `8.4` | `14.1`, `14.2`, `15.1`, `15.2` |
| **RF02** | Navegación funcional (9 pantallas) | `8.2`, `13.2`–`13.8` | `14.2`, `14.3` |
| **RF03** | Autenticación y sesión | `9.4`, `11.2`, `12.1`–`12.3`, `13.2` | `14.2`, `14.4` |
| **RF04** | API real (lecturas + escritura) | `10.2`, `11.2`–`11.5`, `13.6` | `14.2`, `14.4` |
| **RF05** | Persistencia local SQLite | `9.1`, `9.2`, `11.1`–`11.5` | `14.3` |
| **RF06** | Inicio sin conexión | `9.4`, `12.1`, `12.2` | `14.3` |
| **RF07** | Consulta offline (listas y detalles) | `11.1`–`11.3`, `13.3`–`13.7` | `14.3` |
| **RF08** | Estado red vs disponibilidad backend | `10.1`, `10.3`, `10.4`, `13.1`, `13.8` | `14.3`, `14.4` |
| **RF09** | Actualización al reconectar / manual | `10.4`, `11.5`, `13.8` | `14.4` |
| **RF10** | Fecha/hora de última actualización | `9.2`, `11.5`, `13.1`, `13.3`, `13.8` | `14.4` |
| **RF11** | Degradación controlada en entregas | `11.1`, `11.4`, `13.6` *(+ opcional `16.2`–`16.4`)* | `14.3` |
| **RF12** | Logout seguro y aislamiento usuario | `9.1`–`9.4`, `12.1`, `12.3`, `13.8` | `14.4`, `14.5` |

### 2. Requisitos No Funcionales (`RNF01`–`RNF11`)

| ID | Atributo | Tareas Frontend (`mobile/`) | Integración (`Frontend` / `Ambos`) |
| :--- | :--- | :--- | :--- |
| **RNF01** | Disponibilidad local | `9.2`, `11.2`, `11.3`, `12.2`, `13.3`–`13.7` | `14.3`, `14.4` |
| **RNF02** | Resiliencia ante fallos y timeouts | `10.1`–`10.4`, `11.4`, `11.5`, `13.1`, `13.6` | `14.3`, `14.4` |
| **RNF03** | Interoperabilidad y contratos REST | `10.2`, `11.5` | `14.2`, `15.3` |
| **RNF04** | Mantenibilidad y capas | `8.1`, `8.2`, `11.2`–`11.4`, `12.2`, `13.2`–`13.8` | `15.3` |
| **RNF05** | Usabilidad y feedback | `13.1`–`13.8` | `14.2`–`14.4` |
| **RNF06** | Rendimiento y timeouts finitos | `10.1`–`10.3`, `11.2`, `11.3`, `13.1`, `13.2` | `14.3`, `14.4` |
| **RNF07** | Seguridad (`SecureStore`, HTTPS) | `8.1`, `9.4`, `12.3` | `14.1`, `14.5` |
| **RNF08** | Integridad (`ROLLBACK`, `last_sync_at`) | `9.1`, `9.2`, `11.1`, `11.4`, `11.5` *(+ opcional `16.2`, `16.3`)* | `14.3`, `14.4` |
| **RNF09** | Portabilidad y compilación | `8.1`, `8.4` | `15.1`, `15.3` |
| **RNF10** | Observabilidad sin secretos | `10.1`, `10.2` | `14.5` |
| **RNF11** | Independencia de ejecución | `8.4` | `14.1`–`14.3`, `15.1` |

### 3. Protocolo de Pruebas de Supervivencia (`P01`–`P10`)

| Prueba | Escenario | Tareas Frontend (`mobile/`) | Evidencia (`Frontend` / `Ambos`) |
| :---: | :--- | :--- | :--- |
| **P01** | Instalación y arranque de APK en Android | `8.4` | `14.1`, `14.2`, `15.1`, `15.2` |
| **P02** | Login y consulta de datos reales | `11.5`, `12.2`, `13.2`, `13.3` | `14.2` |
| **P03** | Modo avión y reconocimiento offline | `10.3`, `10.4`, `13.1` | `14.3` |
| **P04** | Cierre total y reapertura sin Internet | `9.2`, `9.4`, `12.2` | `14.3` |
| **P05** | Navegación y consulta offline en SQLite | `11.2`, `11.3`, `13.3`–`13.7` | `14.3` |
| **P06** | Entrega offline rechazada sin falso éxito | `11.4`, `13.6` | `14.3` |
| **P07** | Reconexión y sincronización local | `10.4`, `11.5`, `13.8` | `14.4` |
| **P08** | Cambio en servidor reflejado en SQLite | `11.5`, `13.5`, `13.8` | `14.4` |
| **P09** | Backend detenido con Internet activo | `10.3`, `13.1`, `13.6`, `13.8` | `14.4` |
| **P10** | Recuperación de backend sin reinstalar APK | `10.4`, `11.5`, `13.1`, `13.8` | `14.4` |
