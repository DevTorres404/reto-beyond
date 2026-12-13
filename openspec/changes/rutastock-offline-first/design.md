# Diseño Técnico: RutaStock — Plataforma Móvil Offline-First de Distribución Minorista

**RutaStock** es un sistema distribuido cliente-servidor en monorrepositorio con separación estricta entre **Backend (`backend/`)** y **Frontend Móvil (`mobile/`)**. La aplicación Android empaqueta localmente todos sus activos en una **APK autónoma** (React Native + Expo + TypeScript), resuelve toda lectura mediante estrategia **Local-First sobre SQLite transaccional**, distingue entre falta de Internet e indisponibilidad del servidor con una **máquina de 5 estados**, y delega en el **Backend (NestJS + Prisma + PostgreSQL)** la autoridad exclusiva de autenticación JWT, autorización por roles y confirmación idempotente de entregas.

---

## 1. Visión General de Arquitectura y Decisiones Clave (ADRs)

| ID | Área | Decisión Adoptada | Requisitos |
| :--- | :--- | :--- | :--- |
| **ADR-01** | Plataforma Móvil y APK | React Native + Expo Prebuild / EAS Build (`.apk` autónoma) + TypeScript | `RF01`, `RF02`, `RNF09`, `RNF11`, `P01` |
| **ADR-02** | Persistencia y Seguridad Local | `expo-sqlite` transaccional (`WAL`) + `expo-secure-store` | `RF03`, `RF05`, `RF06`, `RF12`, `RNF07`, `RNF08`, `P04` |
| **ADR-03** | Acceso a Datos y Conectividad | Repositorio Local-First + Máquina de 5 estados (`NetInfo` + `GET /api/health`) | `RF07`–`RF10`, `RNF01`, `RNF02`, `RNF06`, `P03`–`P10` |
| **ADR-04** | Backend y Autoridad de Estado | NestJS + Prisma + PostgreSQL + JWT/RBAC + `idempotencyKey` en entregas | `RF03`, `RF04`, `RF11`, `RNF03`, `RNF04`, `RNF07`, `P02`, `P08` |
| **ADR-05** | Escritura Offline y Degradación | Niveles 1 y 2 obligatorios + escritura confirmada + frontera `PendingOperationQueue` (Nivel 3) | `RF11`, `RNF08`, `P06` |

### ADR-01: React Native + Expo Prebuild / EAS Build y TypeScript para APK Autónoma

- **Elección**: Construir `mobile/` con **React Native + Expo SDK + TypeScript estricto** y **Expo Router**, compilando binarios Android `.apk` autónomos (con bundle JS y activos incrustados) vía **EAS Build** o compilación local con `expo prebuild` + Gradle (`assembleRelease`).
- **Alternativas descartadas**:
  - *Expo Go*: incumple `RF01` y `RNF11` al depender de un contenedor de desarrollo externo.
  - *PWA (TWA / WebView)*: mayor fragilidad en Android para transacciones SQLite relacionales, arranque en frío offline (`P04`) y almacenamiento seguro nativo.
  - *Capacitor / Ionic*: menor integración nativa con SQLite transaccional síncrono y menor fluidez en listas operativas.
  - *Flutter (Dart)*: aunque viable para APK y SQLite, introduce un segundo lenguaje frente a TypeScript en `backend/`, duplicando validación de contratos DTO.
- **Justificación**: Unifica TypeScript de extremo a extremo, empaqueta activos dentro de la APK para arranque sin red (`P01`, `P04`) y permite validar una APK de humo desde la primera etapa técnica.

### ADR-02: SQLite Transaccional (`expo-sqlite`) + `Expo SecureStore`

- **Elección**: Usar **`expo-sqlite`** (`WAL` + `foreign_keys = ON`) para entidades de negocio y metadatos de sincronización, y **`expo-secure-store`** (Android Keystore cifrado) exclusivamente para el JWT y metadatos mínimos de sesión.
- **Alternativas descartadas**:
  - *Estado volátil en memoria*: prohibido por el reto; pierde datos al cerrar el proceso (`P04`).
  - *AsyncStorage / MMKV como base principal*: almacenes clave-valor sin consultas relacionales filtradas ni `ROLLBACK` atómico multi-tabla ante cortes de sincronización (`RNF08`).
  - *Tokens JWT en SQLite o AsyncStorage sin cifrar*: vulnera `RNF07`.
- **Justificación**: Modela relaciones ruta-parada-tienda-pedido-líneas con búsquedas instantáneas (`RF07`), aislamiento por `owner_user_id` (`RF12`) y reemplazo atómico (`BEGIN IMMEDIATE ... COMMIT / ROLLBACK`).

### ADR-03: Patrón Repositorio Local-First y Máquina de 5 Estados con Sonda `/api/health`

- **Elección**: Aislar las pantallas mediante **Casos de Uso -> Repositorios Local-First** coordinados con **`ConnectivityAndSyncManager`**, que modela 5 estados (`ONLINE`, `OFFLINE`, `BACKEND_UNAVAILABLE`, `SYNCING`, `SYNC_ERROR`) combinando `@react-native-community/netinfo` con una sonda `GET /api/health` sujeta a timeout de `5 000 ms` (`AbortController`).
- **Alternativas descartadas**:
  - *Llamadas HTTP directas en pantallas*: acopla UI a la red, bloquea el renderizado y rompe la autonomía offline (`RNF04`, `RNF06`).
  - *Confiar solo en `NetInfo.isConnected`*: tener Wi-Fi o datos móviles no implica que el servidor NestJS o PostgreSQL respondan (`RF08`, `P09`, `P10`).
- **Justificación**: Ofrece respuesta local inmediata desde SQLite, distingue caída de red frente a caída de backend (`P09`) y recupera comunicación sin reinstalar la APK (`P10`).

### ADR-04: NestJS + Prisma + PostgreSQL con JWT, RBAC e Idempotencia

- **Elección**: Implementar `backend/` con **NestJS + TypeScript**, **Prisma ORM** y **PostgreSQL**, autenticación **JWT Bearer**, control de roles (`REPARTIDOR`, `ADMINISTRADOR`), documentación **OpenAPI/Swagger** y confirmación transaccional en `POST /api/deliveries` con `idempotencyKey` único.
- **Alternativas descartadas**:
  - *Mocks o JSON Server*: prohibidos por las restricciones del reto (`RF04`).
  - *Mutaciones sin idempotencia ni validación de asignación*: provocan entregas duplicadas ante reintentos en redes móviles inestables o modificación de pedidos ajenos.
- **Justificación**: Garantiza contratos tipados y documentados (`RNF03`), modularidad limpia (`RNF04`) e integridad ACID donde el servidor es la única autoridad del estado de pedidos y entregas.

### ADR-05: Degradación Controlada Obligatoria y Frontera Limpia para Nivel 3

- **Elección**: Garantizar como base obligatoria los **Niveles 1 y 2 offline** más **escritura remota confirmada (`RF11`)**: un pedido solo pasa a confirmado en SQLite tras recibir HTTP `200/201` del backend. Se deja preparada la interfaz `PendingOperationQueue` y la tabla `pending_operations` detrás de `ENABLE_OFFLINE_WRITE_QUEUE=false` para habilitar el Nivel 3 opcional sin rediseño.
- **Alternativas descartadas**:
  - *Confirmación optimista sin respuesta del servidor*: prohibida por `RF11` y `P06`.
  - *Incluir escritura offline asíncrona en el camino crítico inicial*: riesgo alto sobre los entregables obligatorios (`RF01`–`RF12`, `P01`–`P10`).
- **Justificación**: Asegura cumplimiento estricto de `P06` y conserva extensibilidad limpia compatible con `idempotencyKey`.

---

## 2. Diagramas de Arquitectura y Secuencia

### 2.1 Diagrama de Componentes (Frontend Móvil <-> Backend)

```mermaid
flowchart TD
    subgraph MOBILE["Frontend Móvil Android (mobile/)"]
        UI["Presentación (9 Pantallas Expo Router + Banners)"]
        UC["Casos de Uso (src/use-cases/)"]
        REPO["Repositorios Local-First (src/repositories/)"]
        SYNC["ConnectivityAndSyncManager (5 Estados)"]
        QUEUE["PendingOperationQueue (Extensión Nivel 3)"]
        HTTP["HttpClient + AbortController (src/services/http/)"]
        SQLITE[("SQLite Transaccional (expo-sqlite)")]
        SECURE[("SessionVault (expo-secure-store)")]

        UI --> UC
        UI --> SYNC
        UC --> REPO
        REPO --> SQLITE
        REPO --> HTTP
        REPO -.-> QUEUE
        QUEUE -.-> SQLITE
        SYNC --> HTTP
        SYNC --> SQLITE
        HTTP --> SECURE
        UC --> SECURE
    end

    subgraph BACKEND["Backend Central (backend/)"]
        API["API REST NestJS + Swagger"]
        GUARDS["JwtAuthGuard + RolesGuard + ValidationPipe"]
        HEALTH["HealthModule (GET /api/health)"]
        AUTH["AuthModule (login, logout, me)"]
        CATALOG["StoresModule + ProductsModule"]
        OPS["RoutesModule + OrdersModule"]
        DELIV["DeliveriesModule (Autoridad + Idempotencia)"]
        PRISMA["PrismaService (Transacciones ACID)"]
        PG[("PostgreSQL Central")]

        API --> GUARDS
        API --> HEALTH
        GUARDS --> AUTH
        GUARDS --> CATALOG
        GUARDS --> OPS
        GUARDS --> DELIV
        HEALTH --> PRISMA
        AUTH --> PRISMA
        CATALOG --> PRISMA
        OPS --> PRISMA
        DELIV --> PRISMA
        PRISMA --> PG
    end

    HTTP <-->|"HTTPS JSON + Bearer JWT"| API
```

### 2.2 Secuencia 1: Inicio de Sesión y Primera Sincronización Atómica (`P02`)

```mermaid
sequenceDiagram
    actor R as "Repartidor"
    participant UI as "Pantalla Login"
    participant AuthUC as "LoginAndBootstrapUseCase"
    participant Sec as "SessionVault"
    participant Sync as "ConnectivityAndSyncManager"
    participant DB as "SQLite Local"
    participant API as "Backend NestJS"

    R->>UI: Ingresa credenciales e inicia sesión
    UI->>AuthUC: execute(email, password)
    AuthUC->>API: POST /api/auth/login
    API-->>AuthUC: 200 OK (accessToken, user, expiresAt)
    AuthUC->>DB: Purga preventiva si existe otro owner_user_id previo
    AuthUC->>Sec: Guarda JWT, userId, role y metadatos
    AuthUC->>Sync: runFullSync(userId)
    Sync->>Sync: Estado -> SYNCING
    Sync->>API: GET /api/health (timeout 5s)
    API-->>Sync: 200 OK (status: ok, database: up)
    Sync->>API: Descarga paralela (stores, products, orders/assigned, routes/current)
    API-->>Sync: 200 OK (Payloads JSON reales)
    Sync->>Sync: Valida esquemas en memoria antes de abrir SQL
    Sync->>DB: BEGIN IMMEDIATE TRANSACTION
    Sync->>DB: Upsert perfil, tiendas, productos, pedidos, ítems y ruta (owner_user_id)
    Sync->>DB: Actualiza sync_metadata.last_sync_at (UTC)
    Sync->>DB: COMMIT
    Sync->>Sync: Estado -> ONLINE
    Sync-->>AuthUC: SyncResult(success, lastSyncAt)
    AuthUC-->>UI: Redirige a Resumen Operativo
```

### 2.3 Secuencia 2: Arranque en Frío Sin Conexión (`P04`) y Consulta Local-First (`P05`)

```mermaid
sequenceDiagram
    actor R as "Repartidor (Modo Avión)"
    participant App as "APK Autónoma"
    participant Boot as "BootstrapSessionUseCase"
    participant Sec as "SessionVault"
    participant Sync as "ConnectivityAndSyncManager"
    participant Repo as "OrderRepository"
    participant DB as "SQLite Local"

    R->>App: Abre APK tras cierre total del proceso en Android
    App->>DB: Abre SQLite + verifica PRAGMA user_version
    App->>Boot: restoreOfflineCapableSession()
    Boot->>Sec: Lee session_meta (userId, initialSyncCompleted)
    Sec-->>Boot: Sesión inicializada encontrada
    Boot->>DB: Verifica local_users_profile y sync_metadata.last_sync_at
    DB-->>Boot: Snapshot local válido
    App->>Sync: startWatcher() -> NetInfo sin red -> Estado OFFLINE
    Boot-->>App: Acceso offline concedido -> Resumen Operativo
    R->>App: Navega a Pedidos y Detalle de Pedido
    App->>Repo: getAssignedOrders(userId) / getOrderDetail(userId, orderId)
    Repo->>DB: SELECT inmediato por owner_user_id
    DB-->>Repo: Filas persistidas en SQLite
    Repo-->>App: Renderiza sin espera de red + ConnectivityBanner + LastSyncBadge
```

### 2.4 Secuencia 3: Confirmación de Entrega Online vs Degradación Controlada (`P06`, `P09`)

```mermaid
sequenceDiagram
    actor R as "Repartidor"
    participant UI as "Detalle de Pedido"
    participant DelivUC as "ConfirmDeliveryUseCase"
    participant Repo as "DeliveryRepository"
    participant Sync as "ConnectivityAndSyncManager"
    participant DB as "SQLite Local"
    participant API as "Backend NestJS"

    R->>UI: Confirma resultado de entrega en modal
    UI->>DelivUC: execute(orderId, result, recipientName, notes)
    alt Estado actual == OFFLINE (P06)
        DelivUC->>Sync: getState()
        Sync-->>DelivUC: OFFLINE
        DelivUC-->>UI: Bloquea operación (requiere confirmación del servidor)
        UI-->>R: Informa imposibilidad; pedido sigue PENDIENTE en SQLite
    else Red activa: envío con idempotencyKey
        DelivUC->>Repo: confirmRemoteDelivery(dto)
        Repo->>API: POST /api/deliveries (timeout 10s, Bearer JWT)
        alt Backend caído o Timeout (P09)
            API--xRepo: AbortError / HTTP 503
            Repo->>Sync: markBackendUnavailable() -> BACKEND_UNAVAILABLE
            Repo-->>DelivUC: BackendUnavailableError
            DelivUC-->>UI: Informa fallo del servidor sin alterar estado local
        else Confirmación exitosa 200/201
            API-->>Repo: 201 Created (delivery, updatedOrder, updatedRouteStop)
            Repo->>DB: BEGIN IMMEDIATE -> Actualiza orders, route_stops y deliveries -> COMMIT
            Repo-->>DelivUC: Entrega confirmada
            DelivUC-->>UI: Muestra estado ENTREGADO con hora oficial confirmedAt
        end
    end
```

### 2.5 Secuencia 4: Reconexión y Recuperación ante Caída de Red o Backend (`P07`, `P08`, `P10`)

```mermaid
sequenceDiagram
    actor R as "Repartidor"
    participant Trigger as "NetInfo / Botón Manual"
    participant Sync as "ConnectivityAndSyncManager"
    participant API as "Backend NestJS"
    participant DB as "SQLite Local"
    participant UI as "Interfaz Móvil"

    Trigger->>Sync: Red detectada o clic en Actualizar ahora
    Sync->>API: GET /api/health (timeout 5s)
    alt Backend sigue detenido (P09)
        API--xSync: Timeout / HTTP 503
        Sync->>UI: Estado -> BACKEND_UNAVAILABLE (preserva datos y last_sync_at)
    else Backend restablecido (P07, P08, P10)
        API-->>Sync: 200 OK (database: up)
        Sync->>UI: Estado -> SYNCING (no bloqueante)
        Sync->>API: Solicita lote actualizado del repartidor
        alt Respuesta inválida o error HTTP 500
            API-->>Sync: Error / Esquema inválido
            Sync->>UI: Aborta antes de SQL -> Estado SYNC_ERROR + botón Reintentar
        else Lote válido con modificaciones remotas (P08)
            API-->>Sync: 200 OK (datos actualizados en servidor)
            Sync->>DB: BEGIN IMMEDIATE -> Reemplaza snapshot del usuario + nuevo last_sync_at -> COMMIT
            Sync->>UI: Estado -> ONLINE + actualiza vistas con cambios remotos
        end
    end
```

---

## 3. Arquitectura Detallada del Backend (`backend/`)

### 3.1 Estructura Modular NestJS

| Módulo | Ruta Base | Responsabilidad |
| :--- | :--- | :--- |
| `PrismaModule` | `src/prisma/` | `PrismaService` global, pool de conexiones PostgreSQL y cierre limpio. |
| `Common` | `src/common/` | `JwtAuthGuard`, `RolesGuard`, `@Roles()`, `@CurrentUser()`, `@Public()`, `AllExceptionsFilter` y logger sanitizado sin tokens ni contraseñas (`RNF10`). |
| `HealthModule` | `src/health/` | `GET /api/health` público con `SELECT 1` sobre PostgreSQL (`P09`, `P10`). |
| `AuthModule` | `src/auth/` | Login con `bcrypt`, emisión JWT, `GET /api/auth/me` y `POST /api/auth/logout`. |
| `UsersModule` | `src/users/` | Consulta de usuarios y verificación de cuenta `ACTIVO` en estrategia JWT. |
| `StoresModule` | `src/stores/` | `GET /api/stores` y `GET /api/stores/:id` filtrados por alcance de rol. |
| `ProductsModule` | `src/products/` | `GET /api/products` y `GET /api/products/:id` (catálogo distribuido). |
| `OrdersModule` | `src/orders/` | `GET /api/orders/assigned` (con ítems y tienda) y `GET /api/orders/:id` validando propiedad. |
| `RoutesModule` | `src/routes/` | `GET /api/routes/current` con paradas ordenadas por `stopOrder` ascendente. |
| `DeliveriesModule` | `src/deliveries/` | `POST /api/deliveries` transaccional (`prisma.$transaction`), autoridad de estado e idempotencia. |

### 3.2 Esquema PostgreSQL en Prisma (`backend/prisma/schema.prisma`)

```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

enum Role {
  ADMINISTRADOR
  REPARTIDOR
}

enum RecordStatus {
  ACTIVO
  INACTIVO
}

enum OrderStatus {
  PENDIENTE
  ENTREGADO
  NO_ENTREGADO
  INCIDENCIA
}

enum RouteStatus {
  PLANIFICADA
  EN_PROGRESO
  COMPLETADA
}

enum VisitStatus {
  PENDIENTE
  VISITADA
  OMITIDA
}

enum DeliveryResult {
  ENTREGADO
  NO_ENTREGADO
  INCIDENCIA
}

model User {
  id             String       @id @default(uuid()) @db.Uuid
  email          String       @unique
  passwordHash   String       @map("password_hash")
  fullName       String       @map("full_name")
  phone          String?
  role           Role         @default(REPARTIDOR)
  status         RecordStatus @default(ACTIVO)
  createdAt      DateTime     @default(now()) @map("created_at")
  updatedAt      DateTime     @updatedAt @map("updated_at")
  assignedOrders Order[]      @relation("DriverOrders")
  routes         Route[]      @relation("DriverRoutes")
  deliveries     Delivery[]   @relation("DriverDeliveries")

  @@map("users")
}

model Store {
  id           String       @id @default(uuid()) @db.Uuid
  code         String       @unique
  name         String
  address      String
  reference    String?
  contactName  String       @map("contact_name")
  contactPhone String       @map("contact_phone")
  zone         String
  status       RecordStatus @default(ACTIVO)
  createdAt    DateTime     @default(now()) @map("created_at")
  updatedAt    DateTime     @updatedAt @map("updated_at")
  orders       Order[]
  routeStops   RouteStop[]

  @@index([zone, status])
  @@map("stores")
}

model Product {
  id          String       @id @default(uuid()) @db.Uuid
  sku         String       @unique
  name        String
  description String
  unit        String
  unitPrice   Decimal      @map("unit_price") @db.Decimal(10, 2)
  status      RecordStatus @default(ACTIVO)
  createdAt   DateTime     @default(now()) @map("created_at")
  updatedAt   DateTime     @updatedAt @map("updated_at")
  orderItems  OrderItem[]

  @@index([status])
  @@map("products")
}

model Order {
  id               String      @id @default(uuid()) @db.Uuid
  orderNumber      String      @unique @map("order_number")
  storeId          String      @map("store_id") @db.Uuid
  assignedDriverId String      @map("assigned_driver_id") @db.Uuid
  scheduledDate    DateTime    @map("scheduled_date") @db.Date
  status           OrderStatus @default(PENDIENTE)
  totalAmount      Decimal     @map("total_amount") @db.Decimal(12, 2)
  notes            String?
  createdAt        DateTime    @default(now()) @map("created_at")
  updatedAt        DateTime    @updatedAt @map("updated_at")
  store            Store       @relation(fields: [storeId], references: [id])
  assignedDriver   User        @relation("DriverOrders", fields: [assignedDriverId], references: [id])
  items            OrderItem[]
  routeStops       RouteStop[]
  deliveries       Delivery[]

  @@index([assignedDriverId, status])
  @@index([storeId])
  @@map("orders")
}

model OrderItem {
  id           String  @id @default(uuid()) @db.Uuid
  orderId      String  @map("order_id") @db.Uuid
  productId    String  @map("product_id") @db.Uuid
  quantity     Int
  unitPrice    Decimal @map("unit_price") @db.Decimal(10, 2)
  lineSubtotal Decimal @map("line_subtotal") @db.Decimal(12, 2)
  order        Order   @relation(fields: [orderId], references: [id], onDelete: Cascade)
  product      Product @relation(fields: [productId], references: [id])

  @@unique([orderId, productId])
  @@map("order_items")
}

model Route {
  id        String      @id @default(uuid()) @db.Uuid
  code      String      @unique
  name      String
  driverId  String      @map("driver_id") @db.Uuid
  routeDate DateTime    @map("route_date") @db.Date
  status    RouteStatus @default(EN_PROGRESO)
  createdAt DateTime    @default(now()) @map("created_at")
  updatedAt DateTime    @updatedAt @map("updated_at")
  driver    User        @relation("DriverRoutes", fields: [driverId], references: [id])
  stops     RouteStop[]

  @@index([driverId, routeDate, status])
  @@map("routes")
}

model RouteStop {
  id          String      @id @default(uuid()) @db.Uuid
  routeId     String      @map("route_id") @db.Uuid
  storeId     String      @map("store_id") @db.Uuid
  orderId     String?     @map("order_id") @db.Uuid
  stopOrder   Int         @map("stop_order")
  visitStatus VisitStatus @default(PENDIENTE) @map("visit_status")
  visitNotes  String?     @map("visit_notes")
  visitedAt   DateTime?   @map("visited_at")
  updatedAt   DateTime    @updatedAt @map("updated_at")
  route       Route       @relation(fields: [routeId], references: [id], onDelete: Cascade)
  store       Store       @relation(fields: [storeId], references: [id])
  order       Order?      @relation(fields: [orderId], references: [id])
  deliveries  Delivery[]

  @@unique([routeId, stopOrder])
  @@index([routeId, visitStatus])
  @@map("route_stops")
}

model Delivery {
  id             String         @id @default(uuid()) @db.Uuid
  idempotencyKey String         @unique @map("idempotency_key") @db.Uuid
  orderId        String         @map("order_id") @db.Uuid
  routeStopId    String?        @map("route_stop_id") @db.Uuid
  driverId       String         @map("driver_id") @db.Uuid
  result         DeliveryResult
  recipientName  String?        @map("recipient_name")
  notes          String?
  recordedAt     DateTime       @map("recorded_at")
  confirmedAt    DateTime       @default(now()) @map("confirmed_at")
  order          Order          @relation(fields: [orderId], references: [id])
  routeStop      RouteStop?     @relation(fields: [routeStopId], references: [id])
  driver         User           @relation("DriverDeliveries", fields: [driverId], references: [id])

  @@index([orderId])
  @@index([driverId, confirmedAt])
  @@map("deliveries")
}
```

### 3.3 Contratos de API REST, DTOs y OpenAPI / Swagger

Prefijo global `api`, Swagger disponible en `api/docs`, validación global `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })` y autenticación `Authorization: Bearer <accessToken>`.

| Método | Endpoint | Roles | HTTP | Regla de Negocio |
| :---: | :--- | :---: | :---: | :--- |
| `GET` | `/api/health` | Público | `200`, `503` | Comprueba NestJS + `SELECT 1` en PostgreSQL; incluye `serverTime`. |
| `POST` | `/api/auth/login` | Público | `200`, `400`, `401` | Valida credenciales y usuario `ACTIVO`; retorna JWT + `expiresAt` + perfil. |
| `POST` | `/api/auth/logout` | JWT | `200`, `401` | Registra cierre de sesión en auditoría; operación idempotente. |
| `GET` | `/api/auth/me` | JWT | `200`, `401` | Perfil vigente del usuario autenticado. |
| `GET` | `/api/stores` | `REPARTIDOR`, `ADMINISTRADOR` | `200`, `401` | Tiendas asignadas a rutas/pedidos del repartidor (o todas para administrador). |
| `GET` | `/api/stores/:id` | `REPARTIDOR`, `ADMINISTRADOR` | `200`, `401`, `403`, `404` | Detalle comercial y pedidos relacionados visibles para el usuario. |
| `GET` | `/api/products` | `REPARTIDOR`, `ADMINISTRADOR` | `200`, `401` | Catálogo activo + productos incluidos en pedidos asignados. |
| `GET` | `/api/products/:id` | `REPARTIDOR`, `ADMINISTRADOR` | `200`, `401`, `404` | Ficha completa del producto. |
| `GET` | `/api/orders/assigned` | `REPARTIDOR`, `ADMINISTRADOR` | `200`, `401` | Pedidos del repartidor con líneas (`items`) y resumen de tienda para sync atómica. |
| `GET` | `/api/orders/:id` | `REPARTIDOR`, `ADMINISTRADOR` | `200`, `401`, `403`, `404` | Detalle completo de pedido e historial de entregas (`403` si es de otro repartidor). |
| `GET` | `/api/routes/current` | `REPARTIDOR` | `200`, `401` | Ruta vigente con `stops` ordenadas por `stopOrder` (`null` si no tiene ruta activa). |
| `POST` | `/api/deliveries` | `REPARTIDOR` | `200`, `201`, `400`, `401`, `403`, `404`, `409` | Registra resultado de entrega con autoridad de estado e idempotencia por UUID. |

```typescript
export interface LoginRequestDto {
  email: string;
  password: string;
}

export interface LoginResponseDto {
  accessToken: string;
  tokenType: 'Bearer';
  expiresAt: string;
  user: {
    id: string;
    email: string;
    fullName: string;
    phone: string | null;
    role: 'REPARTIDOR' | 'ADMINISTRADOR';
  };
}

export interface HealthResponseDto {
  status: 'ok' | 'degraded';
  database: 'up' | 'down';
  serverTime: string;
  version: string;
}

export interface CreateDeliveryRequestDto {
  idempotencyKey: string; // UUID v4 generado por el cliente
  orderId: string;
  routeStopId?: string;
  result: 'ENTREGADO' | 'NO_ENTREGADO' | 'INCIDENCIA';
  recipientName?: string; // Requerido si result === 'ENTREGADO'
  notes?: string;         // Requerido si result !== 'ENTREGADO'
  recordedAt: string;
}

export interface DeliveryConfirmedResponseDto {
  idempotentReplay: boolean;
  delivery: {
    id: string;
    idempotencyKey: string;
    orderId: string;
    routeStopId: string | null;
    driverId: string;
    result: 'ENTREGADO' | 'NO_ENTREGADO' | 'INCIDENCIA';
    recipientName: string | null;
    notes: string | null;
    recordedAt: string;
    confirmedAt: string;
  };
  updatedOrder: { id: string; status: 'ENTREGADO' | 'NO_ENTREGADO' | 'INCIDENCIA'; updatedAt: string };
  updatedRouteStop: { id: string; visitStatus: 'VISITADA'; visitedAt: string } | null;
}

export interface ApiErrorResponse {
  statusCode: number;
  code:
    | 'AUTH_INVALID_CREDENTIALS'
    | 'AUTH_UNAUTHORIZED'
    | 'AUTH_FORBIDDEN_RESOURCE'
    | 'VALIDATION_ERROR'
    | 'RESOURCE_NOT_FOUND'
    | 'ORDER_ALREADY_FINALIZED'
    | 'IDEMPOTENCY_KEY_MISMATCH'
    | 'DATABASE_UNAVAILABLE'
    | 'INTERNAL_SERVER_ERROR';
  message: string;
  details?: string[];
  timestamp: string;
  path: string;
}
```

**Reglas transaccionales de `POST /api/deliveries`**:
1. Si `order.assignedDriverId !== currentUser.id` → `403 AUTH_FORBIDDEN_RESOURCE`.
2. Si existe `Delivery` con igual `idempotencyKey`: retorna `200 OK` (`idempotentReplay: true`) si coinciden `driverId`, `orderId` y `result`; o `409 IDEMPOTENCY_KEY_MISMATCH` si difieren.
3. Si el pedido ya está `ENTREGADO` con otra clave → `409 ORDER_ALREADY_FINALIZED`.
4. En transacción ACID: inserta `Delivery`, actualiza `Order.status = dto.result` y marca `RouteStop` asociada como `VISITADA`.

### 3.4 Estrategia de Semillas (`backend/prisma/seed.ts`)

Semilla idempotente con UUIDs deterministas para una distribuidora minorista real:
- **1 `ADMINISTRADOR`** (`admin@rutastock.local`) para pruebas de cambio remoto (`P08`).
- **2 `REPARTIDOR`** independientes para verificar aislamiento de sesión (`RF12`):
  - `carlos.mendoza@rutastock.local` (Ruta Norte: 5 paradas, 5 tiendas, 6 pedidos).
  - `elena.vasquez@rutastock.local` (Ruta Sur: 3 paradas, 3 tiendas distintas, 3 pedidos).
- **12 productos** con SKU, unidad (`CAJA x12`, `PACK x6`, `UNIDAD`) y precios reales, más **8 tiendas minoristas** con dirección, zona y contacto.

---

## 4. Arquitectura Detallada del Frontend Móvil (`mobile/`)

### 4.1 Capas y Regla de Dependencia Unidireccional

`app/ (Expo Router)` → `src/features/* (UI)` → `src/use-cases/*` → `src/repositories/*` → `{ src/database/*, src/services/http/*, src/services/security/* }`.
Ninguna pantalla o componente importa `fetch`, `HttpClient`, `expo-sqlite` ni `expo-secure-store` directamente (`RNF04`).

### 4.2 Esquema SQLite Local y Migraciones (`PRAGMA user_version`)

`DatabaseClient` activa `PRAGMA journal_mode = WAL;` y `PRAGMA foreign_keys = ON;`, aplicando migraciones versionadas con `PRAGMA user_version = 1`. Toda tabla operativa incluye `owner_user_id` e índices compuestos para aislamiento por usuario (`RF12`):

```sql
CREATE TABLE IF NOT EXISTS local_users_profile (
  user_id TEXT PRIMARY KEY NOT NULL,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT,
  role TEXT NOT NULL CHECK (role IN ('REPARTIDOR', 'ADMINISTRADOR')),
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS stores (
  id TEXT NOT NULL,
  owner_user_id TEXT NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  address TEXT NOT NULL,
  reference TEXT,
  contact_name TEXT NOT NULL,
  contact_phone TEXT NOT NULL,
  zone TEXT NOT NULL,
  status TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (owner_user_id, id)
);
CREATE INDEX IF NOT EXISTS idx_stores_owner_name ON stores (owner_user_id, name);

CREATE TABLE IF NOT EXISTS products (
  id TEXT NOT NULL,
  owner_user_id TEXT NOT NULL,
  sku TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  unit TEXT NOT NULL,
  unit_price REAL NOT NULL,
  status TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (owner_user_id, id)
);
CREATE INDEX IF NOT EXISTS idx_products_owner_name ON products (owner_user_id, name);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT NOT NULL,
  owner_user_id TEXT NOT NULL,
  order_number TEXT NOT NULL,
  store_id TEXT NOT NULL,
  store_name TEXT NOT NULL,
  scheduled_date TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('PENDIENTE', 'ENTREGADO', 'NO_ENTREGADO', 'INCIDENCIA')),
  total_amount REAL NOT NULL,
  notes TEXT,
  sync_origin TEXT NOT NULL DEFAULT 'SERVER_CONFIRMED' CHECK (sync_origin IN ('SERVER_CONFIRMED', 'LOCAL_PENDING')),
  updated_at TEXT NOT NULL,
  PRIMARY KEY (owner_user_id, id)
);
CREATE INDEX IF NOT EXISTS idx_orders_owner_status ON orders (owner_user_id, status);
CREATE INDEX IF NOT EXISTS idx_orders_owner_store ON orders (owner_user_id, store_id);

CREATE TABLE IF NOT EXISTS order_items (
  id TEXT NOT NULL,
  owner_user_id TEXT NOT NULL,
  order_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  product_sku TEXT NOT NULL,
  product_name TEXT NOT NULL,
  product_unit TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  unit_price REAL NOT NULL,
  line_subtotal REAL NOT NULL,
  PRIMARY KEY (owner_user_id, id),
  FOREIGN KEY (owner_user_id, order_id) REFERENCES orders (owner_user_id, id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_order_items_owner_order ON order_items (owner_user_id, order_id);

CREATE TABLE IF NOT EXISTS routes (
  id TEXT NOT NULL,
  owner_user_id TEXT NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  route_date TEXT NOT NULL,
  status TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (owner_user_id, id)
);

CREATE TABLE IF NOT EXISTS route_stops (
  id TEXT NOT NULL,
  owner_user_id TEXT NOT NULL,
  route_id TEXT NOT NULL,
  store_id TEXT NOT NULL,
  store_name TEXT NOT NULL,
  store_address TEXT NOT NULL,
  order_id TEXT,
  order_number TEXT,
  order_status TEXT,
  stop_order INTEGER NOT NULL,
  visit_status TEXT NOT NULL CHECK (visit_status IN ('PENDIENTE', 'VISITADA', 'OMITIDA')),
  visit_notes TEXT,
  visited_at TEXT,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (owner_user_id, id),
  FOREIGN KEY (owner_user_id, route_id) REFERENCES routes (owner_user_id, id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_route_stops_owner_order ON route_stops (owner_user_id, route_id, stop_order);

CREATE TABLE IF NOT EXISTS deliveries (
  id TEXT NOT NULL,
  owner_user_id TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  order_id TEXT NOT NULL,
  route_stop_id TEXT,
  result TEXT NOT NULL CHECK (result IN ('ENTREGADO', 'NO_ENTREGADO', 'INCIDENCIA')),
  recipient_name TEXT,
  notes TEXT,
  recorded_at TEXT NOT NULL,
  confirmed_at TEXT NOT NULL,
  PRIMARY KEY (owner_user_id, id),
  UNIQUE (owner_user_id, idempotency_key)
);

CREATE TABLE IF NOT EXISTS sync_metadata (
  owner_user_id TEXT NOT NULL,
  scope TEXT NOT NULL,
  last_sync_at TEXT,
  last_attempt_at TEXT,
  last_status TEXT NOT NULL CHECK (last_status IN ('IDLE', 'SUCCESS', 'ERROR')),
  last_error_code TEXT,
  last_error_message TEXT,
  PRIMARY KEY (owner_user_id, scope)
);

-- Reservada para Nivel 3 opcional (inactiva con ENABLE_OFFLINE_WRITE_QUEUE=false)
CREATE TABLE IF NOT EXISTS pending_operations (
  client_operation_id TEXT PRIMARY KEY NOT NULL,
  owner_user_id TEXT NOT NULL,
  operation_type TEXT NOT NULL CHECK (operation_type IN ('CREATE_DELIVERY')),
  entity_id TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('PENDIENTE', 'ENVIANDO', 'SINCRONIZADA', 'CONFLICTO', 'ERROR')),
  retry_count INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pending_ops_owner_status ON pending_operations (owner_user_id, status);
```

### 4.3 Diseño de `ConnectivityAndSyncManager` (Máquina de 5 Estados)

| Estado | Disparo / Condición | Efecto en UI y Datos |
| :--- | :--- | :--- |
| `ONLINE` | `NetInfo.isConnected` + `GET /api/health` (`200`, `database: 'up'`, timeout `5 s`). | Lecturas Local-First + refresco; confirmación de entregas habilitada. |
| `OFFLINE` | `NetInfo.isConnected === false`. | Consultas SQLite 100 % activas; entregas remotas bloqueadas con explicación (`P03`, `P05`, `P06`). |
| `BACKEND_UNAVAILABLE` | Red activa en SO, pero `/api/health` o endpoint da timeout, error TCP o HTTP `502/503/504` (`P09`). | Banner específico (*"Con Internet · Servidor no disponible"*); conserva SQLite intacto. |
| `SYNCING` | Descarga inicial o actualización en curso tras validar `/api/health`. | Indicador de progreso no bloqueante sobre las vistas locales (`RNF06`). |
| `SYNC_ERROR` | Error `4xx/500`, validación de esquema fallida o excepción SQLite. | `ROLLBACK` automático; preserva snapshot y `last_sync_at` previos + botón *Reintentar* (`RNF08`). |

- **Timeouts finitos (`AbortController`)**: `5 000 ms` en `/api/health`, `10 000 ms` en sincronización y entregas, `2 000 ms` en logout remoto.
- **Sincronización transaccional**: descarga todo el lote en memoria → valida estructura de payloads antes de tocar SQLite → abre `BEGIN IMMEDIATE TRANSACTION` → actualiza datos del `owner_user_id` y `sync_metadata.last_sync_at` → `COMMIT` (o `ROLLBACK` ante cualquier fallo).

### 4.4 Sesión Segura (`SecureStore`), Arranque Offline (`P04`) y Cierre Atómico (`RF12`)

- **`SessionVault` (`expo-secure-store`)**: almacena `rutastock.access_token` y `rutastock.session_meta` (`{ userId, role, expiresAt, initialSyncCompleted }`).
- **Arranque en frío sin red (`P04`)**: `BootstrapSessionUseCase` comprueba `initialSyncCompleted === true` en `SecureStore` junto con perfil existente en `local_users_profile` y `last_sync_at IS NOT NULL` en SQLite. Si es válido, abre inmediatamente las vistas privadas en estado `OFFLINE` sin esperar red. Si nunca hubo inicialización previa, exige primer login online.
- **Cierre de sesión atómico (`LogoutUseCase` — `RF12`)**: 1) intento best-effort `POST /api/auth/logout` (`2 s`); 2) cancela sync activa; 3) `BEGIN IMMEDIATE` borrando registros de todas las tablas SQLite del `owner_user_id` + `COMMIT`; 4) limpia `SecureStore`; 5) redirige a `/(auth)/login`. Al iniciar sesión con otra cuenta, purga preventivamente cualquier residuo previo de otro `owner_user_id`.

### 4.5 Mapa de las 9 Pantallas y Componentes Transversales

| N.º | Ruta Expo Router | Pantalla | Casos de Uso Principales |
| :-: | :--- | :--- | :--- |
| 1 | `app/(auth)/login.tsx` | Inicio de sesión | `LoginAndBootstrapUseCase` |
| 2 | `app/(app)/(tabs)/index.tsx` | Inicio / Resumen operativo | `GetOperationalSummaryUseCase` |
| 3 | `app/(app)/(tabs)/route.tsx` | Mi ruta | `GetCurrentRouteUseCase` |
| 4 | `app/(app)/(tabs)/stores.tsx` | Tiendas (búsqueda SQLite) | `SearchStoresUseCase` |
| 5 | `app/(app)/stores/[id].tsx` | Detalle de tienda | `GetStoreDetailUseCase` |
| 6 | `app/(app)/(tabs)/orders.tsx` | Pedidos (filtros por estado) | `ListAssignedOrdersUseCase` |
| 7 | `app/(app)/orders/[id].tsx` | Detalle de pedido y entrega | `GetOrderDetailUseCase`, `ConfirmDeliveryUseCase` |
| 8 | `app/(app)/(tabs)/products.tsx` | Productos y detalle | `SearchProductsUseCase` |
| 9 | `app/(app)/sync.tsx` | Sincronización y configuración | `ManualSyncUseCase`, `LogoutUseCase` |

- **Componentes transversales (`mobile/src/components/`)**: `ConnectivityBanner` (5 estados diferenciados), `LastSyncBadge` (fecha/hora exacta de `last_sync_at`, `RF10`) y `DeliveryConfirmationModal` (captura resultado, genera `idempotencyKey` y aplica degradación controlada `RF11`).

### 4.6 Manejo de Errores y Degradación Controlada

| Escenario | Respuesta Controlada |
| :--- | :--- |
| Sin Internet (`P03`, `P05`) | Estado `OFFLINE`, lectura SQLite inmediata y bloqueo preventivo de entregas con mensaje claro. |
| Backend caído con red activa (`P09`) | Estado `BACKEND_UNAVAILABLE`, datos locales intactos y distinción explícita respecto a falta de Internet. |
| Timeout (`RNF02`, `RNF06`) | `AbortController` corta la espera a los `5 s`/`10 s` sin congelar pantallas. |
| Respuesta inválida o error SQLite (`RNF08`) | Rechazo previo o `ROLLBACK`; nunca sobrescribe registros válidos ni altera `last_sync_at`. |
| Entrega no confirmada (`RF11`, `P06`) | Nunca marca `ENTREGADO` sin HTTP `200/201`; conserva estado previo e informa la causa. |
| Sesión expirada (`401`) | Detiene mutaciones remotas al reconectar y solicita reautenticación segura. |

---

## 5. Árbol de Archivos Planificado (`File Changes`)

### 5.1 Backend (`backend/`)

| Archivo / Directorio | Acción | Propósito |
| :--- | :---: | :--- |
| `backend/package.json`, `tsconfig.json`, `nest-cli.json`, `.env.example` | Crear | Configuración NestJS, scripts Prisma/Jest y variables de entorno sin secretos. |
| `backend/prisma/schema.prisma`, `backend/prisma/seed.ts` | Crear | Modelo PostgreSQL completo y semillas con 1 admin + 2 repartidores + datos reales. |
| `backend/src/main.ts`, `backend/src/app.module.ts` | Crear | Prefijo `api`, `ValidationPipe`, `AllExceptionsFilter` y Swagger en `api/docs`. |
| `backend/src/prisma/*`, `backend/src/common/*` | Crear | `PrismaService`, `JwtAuthGuard`, `RolesGuard`, decoradores y logger sanitizado (`RNF10`). |
| `backend/src/health/*`, `backend/src/auth/*`, `backend/src/users/*` | Crear | Sonda `/api/health`, autenticación JWT (`login`, `logout`, `me`) y usuarios. |
| `backend/src/stores/*`, `products/*`, `orders/*`, `routes/*`, `deliveries/*` | Crear | Controladores, servicios y DTOs de catálogo, ruta, pedidos y entregas idempotentes. |
| `backend/test/*.e2e-spec.ts` | Crear | Pruebas e2e Supertest de contratos REST, autorización por rol e idempotencia. |

### 5.2 Frontend Móvil (`mobile/`)

| Archivo / Directorio | Acción | Propósito |
| :--- | :---: | :--- |
| `mobile/package.json`, `tsconfig.json`, `app.config.ts`, `eas.json`, `.env.example` | Crear | Proyecto Expo + TypeScript, plugins nativos y perfiles de compilación `.apk`. |
| `mobile/app/_layout.tsx`, `(auth)/login.tsx`, `(app)/_layout.tsx`, `(app)/sync.tsx` | Crear | Bootstrap offline (`P04`), pantalla Login, shell autenticado y pantalla Sincronización. |
| `mobile/app/(app)/(tabs)/_layout.tsx`, `index.tsx`, `route.tsx`, `stores.tsx`, `orders.tsx`, `products.tsx` | Crear | Navegación principal de Resumen, Mi ruta, Tiendas, Pedidos y Productos. |
| `mobile/app/(app)/stores/[id].tsx`, `mobile/app/(app)/orders/[id].tsx` | Crear | Pantallas de Detalle de tienda y Detalle de pedido con confirmación de entrega. |
| `mobile/src/components/*` | Crear | `ConnectivityBanner`, `LastSyncBadge`, `DeliveryConfirmationModal`, estados vacíos/error. |
| `mobile/src/database/*` | Crear | `DatabaseClient.ts`, migraciones `PRAGMA user_version` y `UserPurgeDao.ts`. |
| `mobile/src/services/security/SessionVault.ts`, `mobile/src/services/http/*` | Crear | Almacenamiento seguro en `SecureStore` y `HttpClient` con `AbortController` y errores tipados. |
| `mobile/src/sync/*` | Crear | `ConnectivityAndSyncManager`, validadores de payload y frontera `PendingOperationQueue`. |
| `mobile/src/repositories/*`, `mobile/src/use-cases/*`, `mobile/src/features/*` | Crear | Repositorios Local-First, casos de uso desacoplados y vistas por dominio. |

### 5.3 Transversal (`Raíz`, `docs/`, `evidence/`)

| Archivo / Directorio | Acción | Propósito |
| :--- | :---: | :--- |
| `docker-compose.yml`, `.env.example`, `.gitignore`, `README.md` | Crear / Modificar | PostgreSQL local, plantillas limpias (`RNF07`) y documentación principal del reto. |
| `docs/arquitectura.md`, `modelo-datos.md`, `api.md`, `estrategia-offline.md`, `pruebas.md` | Crear | Documentación técnica detallada y matriz de verificación `P01`–`P10`. |
| `evidence/screenshots/`, `evidence/test-results/` | Crear | Evidencias verificables de las pruebas de supervivencia en Android. |

---

## 6. Estrategia de Pruebas (`Strict TDD`), Empaquetado APK y Despliegue

### 6.1 Pruebas Automatizadas y Activación de `Strict TDD Mode`

Tras el scaffolding inicial de `backend/` y `mobile/`, se activará `strict_tdd: true` en `openspec/config.yaml` para aplicar ciclos **RED → GREEN → REFACTOR**:

| Nivel | Herramientas | Cobertura Crítica |
| :--- | :--- | :--- |
| **Unitarias Backend** | `Jest` + `@nestjs/testing` | `AuthService`, filtrado por rol, validación de estados e idempotencia en `DeliveriesService`. |
| **E2E Backend** | `Jest` + `Supertest` | `/api/health`, login JWT, aislamiento entre repartidores (`403`) y replay idempotente en `/api/deliveries`. |
| **Unitarias / Integración Móvil** | `jest-expo` | Máquina de 5 estados, timeouts `AbortController`, repositorios Local-First, `ROLLBACK` ante payload corrupto, degradación en entregas (`RF11`) y purga por usuario en logout (`RF12`). |
| **Supervivencia en Dispositivo** | APK Android real | Protocolo íntegro `P01` a `P10` sin Metro Bundler ni Expo Go. |

### 6.2 Configuración de Compilación APK (`mobile/eas.json` y Gradle)

```json
{
  "cli": { "version": ">= 12.0.0" },
  "build": {
    "preview": { "distribution": "internal", "android": { "buildType": "apk" } },
    "production": { "android": { "buildType": "apk" } }
  }
}
```

- **Alternativa local sin cola cloud**: `npx expo prebuild --platform android` + `./gradlew assembleRelease` genera la APK autónoma con bundle JS local.
- **Variables `.env.example`**: `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `PORT` en `backend/`; `EXPO_PUBLIC_API_BASE_URL` (HTTPS en producción `RNF07`), `EXPO_PUBLIC_HEALTH_TIMEOUT_MS=5000` y `EXPO_PUBLIC_HTTP_TIMEOUT_MS=10000` en `mobile/`.

---

## 7. Matriz de Amenazas, Despliegue Incremental y Preguntas Abiertas

- **Matriz de Amenazas (`Threat Matrix`)**: `N/A` para fronteras de shell, subprocesos o automatización VCS. Los vectores propios del sistema móvil-API se mitigan con `Expo SecureStore`, `JwtAuthGuard` + `RolesGuard`, HTTPS, logs sanitizados (`RNF10`) y purga SQLite por `owner_user_id` (`RF12`).
- **Despliegue Incremental y Reversión**: 4 hitos etiquetados sin migración heredada — `v0.1.0-apk-smoke` (scaffolding + runners TDD + primera APK instalada `P01`), `v0.2.0-online` (API NestJS/Prisma + 9 pantallas online `P02`), `v0.3.0-offline` (Local-First + 5 estados + `P03`–`P10`) y `v1.0.0` (backend HTTPS público + GitHub Release con APK + video y PDF verificados).
- **Preguntas Abiertas (No Bloqueantes)**:
  - [ ] Confirmar proveedor PaaS con HTTPS público para desplegar `backend/` + PostgreSQL antes de compilar la APK final `v1.0.0`.
  - [ ] Confirmar identificador definitivo `android.package` en `mobile/app.config.ts` (propuesto: `ec.edu.upse.rutastock`).
