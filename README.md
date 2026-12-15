# RutaStock — Plataforma Móvil Offline-First de Distribución Minorista

**RutaStock** es un sistema distribuido cliente-servidor **offline-first** diseñado para repartidores de distribución minorista. Permite consultar rutas, tiendas, catálogo de productos y pedidos asignados desde una **APK Android autónoma** respaldada por **SQLite transaccional**, operar sin conexión incluso tras cierre total de la aplicación, diferenciar fallos de red frente a caídas del servidor y confirmar entregas únicamente con autorización idempotente del backend central.

---

## 1. Nombre y Descripción del Proyecto

- **Proyecto**: RutaStock (`rutastock-offline-first`)
- **Dominio**: Gestión operativa en campo para repartidores minoristas (hoja de ruta, tiendas, productos, pedidos y confirmación de entregas).
- **Propuesta técnica**: Monorrepositorio con separación estricta entre `backend/` (API REST autoritativa con NestJS, Prisma y PostgreSQL 16) y `mobile/` (APK Android nativa con React Native, Expo Router, SQLite `WAL` y `Expo SecureStore`).

---

## 2. Integrantes

- **Universidad**: Universidad Estatal Península de Santa Elena (UPSE) — Facultad de Sistemas y Telecomunicaciones, Carrera de Ingeniería de Software
- **Asignatura**: Sistemas Distribuidos y Cloud Computing (Aplicaciones Distribuidas)
- **Docente**: Ing. Anthony Pachay
- **Grupo**: Grupo 6

| Nombre completo | Rol en el proyecto | Usuario GitHub |
| :--- | :--- | :--- |
| **Damian Torres** | Arquitectura Offline-First, Backend NestJS/PostgreSQL, Infraestructura Docker/HTTPS y Build EAS | `DevTorres404` |
| **Jean Cedeño** | Frontend Móvil React Native/Expo, Persistencia SQLite y Máquina de 5 Estados | `jean920cedeno` |
| **Melanie Tomalá** | QA, Protocolo de Supervivencia (`P01`–`P10`), Colección Postman y Documentación Técnica | `MelanieTomala` |

---

## 3. Tecnologías Utilizadas y Justificación

| Capa | Tecnología | Justificación técnica |
| :--- | :--- | :--- |
| **Frontend Móvil** | React Native `0.88`, Expo SDK `58`, Expo Router, TypeScript | Compila una `.apk` autónoma con bundle y activos locales sin Expo Go ni Metro (`RF01`, `RNF11`) y unifica TypeScript de extremo a extremo. |
| **Persistencia Local** | `expo-sqlite` (`WAL`, `foreign_keys = ON`) | Permite consultas relacionales filtradas offline, aislamiento por `owner_user_id` y transacciones `BEGIN IMMEDIATE ... COMMIT / ROLLBACK` (`RF05`, `RNF08`). |
| **Seguridad Local** | `expo-secure-store` (Android Keystore) | Almacena el token JWT y metadatos mínimos de sesión cifrados fuera de SQLite (`RNF07`). |
| **Conectividad** | `@react-native-community/netinfo` + `AbortController` | Combina detección de red del SO con sonda `GET /api/health` para distinguir *Offline* de *Backend no disponible* (`RF08`). |
| **Backend Central** | NestJS `11`, TypeScript estricto, Swagger/OpenAPI 3 | Modularidad limpia, validación estricta de DTOs, JWT/RBAC y contratos autogenerados en `/api/docs` (`RNF03`, `RNF04`). |
| **Base de Datos** | PostgreSQL `16` + Prisma ORM `6` | Integridad ACID, migraciones versionadas e idempotencia por índice único `idempotency_key` en entregas (`RF04`, `RF11`). |
| **Contenedores y Borde** | Docker Compose + Cloudflare Tunnel (HTTPS) | Entorno reproducible local y exposición pública segura bajo TLS válido sin abrir puertos directos. |

---

## 4. Instalación y Ejecución Local

### Requisitos previos

- Node.js 20+ y npm
- Docker y Docker Compose (para PostgreSQL 16 y backend contenerizado)
- Android SDK / JDK 17 (solo para compilación local Gradle) o cuenta EAS CLI

### 4.1 Levantar PostgreSQL y Backend con Docker Compose

```bash
# Desde la raíz del repositorio
docker compose up -d --build

# Aplicar migraciones y cargar datos semilla idempotentes
npx --prefix backend prisma migrate deploy
npx --prefix backend prisma db seed
```

Verificar salud local:

```bash
curl -i http://127.0.0.1:3000/api/health
```

### 4.2 Ejecución local del Backend (`backend/`) en modo desarrollo

```bash
cd backend
cp .env.example .env
npm install
npx prisma generate
npx prisma migrate deploy
npx prisma db seed
npm run start:dev
```

### 4.3 Ejecución local del Frontend Móvil (`mobile/`)

```bash
cd mobile
cp .env.example .env
# Configurar EXPO_PUBLIC_API_BASE_URL (ej. https://rutastock-api.labtorres.me/api)
npm install
npm run typecheck
npm run lint
npm test
npm run start
```

---

## 5. Compilación de la APK Android

El archivo `mobile/eas.json` define perfiles `preview` y `production` con `android.buildType: "apk"` apuntando al backend HTTPS público (`https://rutastock-api.labtorres.me/api`).

### Opción A: EAS Build (recomendada)

```bash
cd mobile
npx eas-cli build --platform android --profile production
```

### Opción B: Compilación local con Expo Prebuild + Gradle

```bash
cd mobile
npx expo prebuild --platform android --clean
cd android
./gradlew assembleRelease
# Artefacto generado: mobile/android/app/build/outputs/apk/release/app-release.apk
```

---

## 6. Servicios Remotos y Despliegue HTTPS

El backend se encuentra desplegado bajo **HTTPS público válido** mediante Cloudflare Tunnel:

| Servicio | URL |
| :--- | :--- |
| **Base URL API** | `https://rutastock-api.labtorres.me/api` |
| **Sonda de salud** | `https://rutastock-api.labtorres.me/api/health` |
| **Documentación Swagger UI** | `https://rutastock-api.labtorres.me/api/docs` |
| **Esquema OpenAPI JSON** | `https://rutastock-api.labtorres.me/api/docs-json` |
| **Colección Postman** | [`docs/api/rutastock.postman_collection.json`](./docs/api/rutastock.postman_collection.json) |

Detalle completo de los 12 endpoints y contratos de error en [`docs/api.md`](./docs/api.md).

---

## 7. Arquitectura y Diagrama

RutaStock implementa una arquitectura en capas con regla de dependencia unidireccional verificada por ESLint (`mobile/.eslintrc.cjs` impide importar `expo-sqlite`, `expo-secure-store` o `HttpClient` desde pantallas y vistas).

```mermaid
flowchart LR
    APK["APK Android (app/ -> features/ -> use-cases/ -> repositories/)"]
    LOCAL[("SQLite WAL + Expo SecureStore")]
    CF["HTTPS Cloudflare Tunnel"]
    API["NestJS API (/api + JWT/RBAC)"]
    PG[("PostgreSQL 16 + Prisma")]

    APK --> LOCAL
    APK <-->|"HTTPS JSON + Bearer JWT"| CF
    CF <--> API
    API <--> PG
```

Documentación detallada y ADRs en [`docs/arquitectura.md`](./docs/arquitectura.md).

---

## 8. Persistencia Local (`SQLite` + `Expo SecureStore`)

- **SQLite (`v001_initial`, `PRAGMA user_version = 1`)**: 10 tablas (`local_users_profile`, `stores`, `products`, `orders`, `order_items`, `routes`, `route_stops`, `deliveries`, `sync_metadata`, `pending_operations`) con `WAL`, `foreign_keys = ON` y particionamiento por `owner_user_id`.
- **`Expo SecureStore` (`SessionVault`)**: resguarda exclusivamente `accessToken` y metadatos mínimos de sesión (`userId`, `role`, `expiresAt`, `initialSyncCompleted`) en Android Keystore.
- **Aislamiento multiusuario (`RF12`)**: `UserPurgeDao` borra atómicamente las 10 tablas del usuario saliente en orden hijas-antes-que-padres y limpia `SecureStore`.

Esquema completo central y local en [`docs/modelo-datos.md`](./docs/modelo-datos.md).

---

## 9. Estrategia Offline-First y Máquina de 5 Estados

Todas las lecturas se resuelven **Local-First** desde SQLite y la conectividad se modela con 5 estados explícitos combinando `NetInfo` + `HealthProbe` (`GET /api/health` con timeout de `5 s`):

| Estado | Significado | Operación permitida |
| :--- | :--- | :--- |
| **Online** | Red activa y `/api/health` `200` (`database: "up"`). | Lecturas locales, sincronización y confirmación de entregas. |
| **Offline** | Dispositivo sin conectividad (`NetInfo`). | Navegación y búsqueda 100 % en SQLite; entregas bloqueadas con aviso (`P06`). |
| **Backend no disponible** | Internet activo, pero servidor/BD inaccesible (`P09`). | Banner diferenciado; datos locales preservados sin corrupción. |
| **Sincronizando** | Descarga y actualización en progreso. | Indicador no bloqueante sobre vistas locales. |
| **Error de sincronización** | Fallo `4xx/500`, esquema inválido o error SQLite. | `ROLLBACK` automático + botón *Reintentar*. |

Detalle de flujos y arranque en frío offline (`P04`) en [`docs/estrategia-offline.md`](./docs/estrategia-offline.md).

---

## 10. Manejo de Errores, Timeouts y Recuperación

- **Timeouts finitos (`AbortController`)**: `5 s` en `GET /api/health`, `10 s` en sincronización y entregas, `2 s` en logout remoto best-effort.
- **Sincronización atómica (`ROLLBACK`)**: `FullSyncService` descarga y valida el lote completo en memoria antes de abrir `BEGIN IMMEDIATE TRANSACTION`; ante cualquier fallo ejecuta `ROLLBACK` sin alterar el snapshot previo ni `last_sync_at`.
- **Idempotencia en entregas (`idempotencyKey`)**: cada intento genera un UUID v4 mapeado **1:1** a `deliveries.idempotency_key` y `pending_operations.client_operation_id`. El backend responde `201 Created`, `200 OK` (`idempotentReplay: true`) ante reintentos idénticos o `409 Conflict` ante discrepancia o pedido ya cerrado.
- **Degradación controlada (`RF11`)**: un pedido nunca se marca como `ENTREGADO` sin respuesta `200/201` del servidor.

---

## 11. Resultados de Pruebas Automatizadas y Protocolo `P01`–`P10`

### Verificación automatizada aprobada (**174 pruebas en verde**)

- **Backend (`backend/`)**: `22` pruebas unitarias + `53` pruebas e2e = **75 pruebas aprobadas** (`typecheck` y `lint` en `0`).
- **Frontend Móvil (`mobile/`)**: **99 pruebas aprobadas** en `20` suites (`typecheck` y `lint` en `0`).
- **Total consolidado**: **174 pruebas automatizadas aprobadas**.
- **Despliegue en vivo**: `GET https://rutastock-api.labtorres.me/api/health` verificado en `200 OK` (`database: "up"`).

### Protocolo en dispositivo Android físico (`P01`–`P10` + `RF12`)

- Estado actual: **✅ COMPLETADO Y EVIDENCIADO EN ANDROID FÍSICO (`11 / 11` escenarios aprobados)** — capturas publicadas en [`evidence/screenshots/`](./evidence/screenshots/).
- Matriz completa de pasos, resultados y galería de evidencias en [`docs/pruebas.md`](./docs/pruebas.md).

---

## 12. Limitaciones Conocidas y Mejoras Opcionales

- **Confirmación de entregas estrictamente online (Niveles 1 y 2)**: por diseño (`RF11`, `P06`), las entregas no se confirman de forma optimista sin respuesta del servidor para evitar falsos positivos.
- **Mejora opcional — Nivel 3 (Cola de escritura diferida)**: la tabla SQLite `pending_operations` y la frontera `PendingOperationQueue` están preparadas y aisladas detrás del feature flag `EXPO_PUBLIC_ENABLE_OFFLINE_WRITE_QUEUE=false`, listas para habilitar sincronización diferida e incremental (`GET /api/sync/changes`) sin rediseño.

---

## 13. Descarga Directa de la APK (Expo EAS y GitHub Releases)

- **APK compilada en Expo EAS (descarga directa)**: [https://expo.dev/artifacts/eas/syigpEo8_hJqOyfXa6E0lYXEF3_LUBTFepPBpf9jcnY.apk](https://expo.dev/artifacts/eas/syigpEo8_hJqOyfXa6E0lYXEF3_LUBTFepPBpf9jcnY.apk) (Build ID: `47b92250-eed1-4835-90c9-c2e32e0f2348`)
- **Artefacto verificado**: `releases/rutastock-v1.0.0.apk` · Tamaño: `80.44 MB`
- **SHA-256**: `1860EC89A369E587967BDFB2ACC2C3FDA346C905C9AEC9EA90025DA3FFB9BBDD`
- **Repositorio público GitHub**: https://github.com/DevTorres404/reto-beyond
- **APK Release (`v1.0.0` en GitHub Releases)**: https://github.com/DevTorres404/reto-beyond/releases/download/v1.0.0/rutastock-v1.0.0.apk *(página del release: https://github.com/DevTorres404/reto-beyond/releases/tag/v1.0.0)*

---

## 14. Video de Defensa Técnica

- **Video de defensa técnica (acceso público en YouTube)**: [https://youtu.be/5kVCotKBgwc](https://youtu.be/5kVCotKBgwc) *(RETO BEYOND THE BROWSER — demostración en vivo de APK instalada, consumo HTTPS real, SQLite en modo avión, cierre total y reapertura offline, degradación controlada, recuperación de conectividad y caída/recuperación del backend)*.
