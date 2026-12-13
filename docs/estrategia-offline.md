# Estrategia Offline-First y Resiliencia — RutaStock

RutaStock garantiza operación continua en campo mediante una arquitectura **Local-First**: toda consulta de resumen operativo, ruta, tiendas, productos y pedidos se resuelve directamente desde **SQLite transaccional**, mientras el estado de red y disponibilidad del backend se controla con una **máquina de 5 estados** y timeouts finitos que impiden bloqueos de interfaz (`RNF01`, `RNF02`, `RNF06`).

---

## 1. Estrategia de Lectura Local-First

1. Las pantallas y casos de uso leen primero de **SQLite local** filtrando siempre por `owner_user_id`.
2. Ninguna pantalla espera una respuesta HTTP para renderizar listas o detalles ya sincronizados (`RF07`, `P05`).
3. La sincronización remota (`FullSyncService`) se ejecuta en segundo plano o bajo demanda (*Actualizar ahora*) sin bloquear la navegación ni borrar datos locales válidos.
4. `LastSyncBadge` expone en la interfaz la marca exacta `sync_metadata.last_sync_at` de la última sincronización confirmada (`RF10`).

---

## 2. Máquina de 5 Estados de Conectividad y Sincronización

`ConnectivityAndSyncManager` combina `@react-native-community/netinfo` con `HealthProbe` (`GET /api/health`) para distinguir con precisión entre falta de conexión en el dispositivo y caída del servidor remoto (`RF08`, `P09`, `P10`).

```mermaid
stateDiagram-v2
    [*] --> Offline: "Sin red (NetInfo)"
    [*] --> Online: "Red activa + /api/health 200"
    [*] --> BackendNoDisponible: "Red activa + /api/health fallo o timeout"

    Online --> Offline: "NetInfo pierde red"
    Online --> Sincronizando: "Sync manual o refresco"
    Online --> BackendNoDisponible: "Timeout / 502 / 503 / 504"

    Offline --> Sincronizando: "Red restaurada + /api/health 200"
    Offline --> BackendNoDisponible: "Red restaurada + /api/health falla"

    BackendNoDisponible --> Offline: "NetInfo pierde red"
    BackendNoDisponible --> Sincronizando: "/api/health responde 200"

    Sincronizando --> Online: "COMMIT SQLite exitoso"
    Sincronizando --> ErrorSincronizacion: "HTTP 4xx/500, esquema inválido o fallo SQLite"
    Sincronizando --> BackendNoDisponible: "Timeout o fallo TCP durante sync"

    ErrorSincronizacion --> Sincronizando: "Reintentar"
    ErrorSincronizacion --> Offline: "NetInfo pierde red"
```

| Estado visible | Código interno | Condición de activación | Comportamiento en UI y datos |
| :--- | :--- | :--- | :--- |
| **Online** | `ONLINE` | `NetInfo.isConnected` + `GET /api/health` (`200`, `database: "up"`). | Lecturas Local-First, refresco disponible y confirmación remota de entregas habilitada. |
| **Offline** | `OFFLINE` | `NetInfo.isConnected === false` (p. ej. modo avión). | Consultas SQLite 100 % operativas; confirmación de entregas bloqueada con aviso claro (`P03`, `P05`, `P06`). |
| **Backend no disponible** | `BACKEND_UNAVAILABLE` | Dispositivo con Internet, pero `HealthProbe` o API sufre timeout, error TCP o HTTP `502/503/504`. | Banner diferenciado (*Con Internet · Servidor no disponible*); SQLite y `last_sync_at` intactos (`P09`). |
| **Sincronizando** | `SYNCING` | Descarga de lote en curso tras sonda `/api/health` exitosa. | Indicador no bloqueante sobre las vistas locales (`RNF06`). |
| **Error de sincronización** | `SYNC_ERROR` | Respuesta `4xx/500`, payload inválido o excepción SQLite. | `ROLLBACK` automático; preserva snapshot previo y muestra acción *Reintentar* (`RNF08`). |

---

## 3. Política de Timeouts (`AbortController`)

| Operación | Timeout | Variable de entorno | Propósito |
| :--- | :---: | :--- | :--- |
| Sonda `HealthProbe` (`GET /api/health`) | `5 000 ms` (`5 s`) | `EXPO_PUBLIC_HEALTH_TIMEOUT_MS` | Detectar caída del backend rápidamente sin esperar timeouts largos del SO. |
| Operaciones API (sincronización y entregas) | `10 000 ms` (`10 s`) | `EXPO_PUBLIC_HTTP_TIMEOUT_MS` | Acotar descargas y mutaciones evitando congelamiento de UI. |
| Logout remoto best-effort (`POST /api/auth/logout`) | `2 000 ms` (`2 s`) | Constante interna | Garantizar purga local inmediata aunque el servidor no responda. |

---

## 4. Sincronización Atómica (`FullSyncService`)

Para evitar corrupción o snapshots parciales ante cortes de red a mitad de descarga (`RNF08`):

1. **Verificación previa**: ejecuta `HealthProbe` (`5 s`). Si falla, transita a `BACKEND_UNAVAILABLE` sin abrir transacción.
2. **Descarga en memoria**: solicita los recursos del repartidor (`/api/stores`, `/api/products`, `/api/orders/assigned`, `/api/routes/current`) con timeout de `10 s`.
3. **Validación antes de SQL**: verifica la estructura de los payloads en memoria; si algo es inválido, aborta hacia `SYNC_ERROR`.
4. **Escritura atómica**: abre `BEGIN IMMEDIATE TRANSACTION` en SQLite, reemplaza/actualiza las tablas del `owner_user_id`, graba `sync_metadata.last_sync_at` en UTC y ejecuta `COMMIT`.
5. **Recuperación ante error**: cualquier excepción dispara `ROLLBACK`, conservando íntegros los datos y la marca de tiempo de la última sincronización válida.

---

## 5. Arranque en Frío Sin Conexión (`P04`)

Al abrir la APK tras un cierre total del proceso sin Internet (`RF06`, `P04`):

1. `DatabaseClient` abre SQLite, habilita `WAL` y `foreign_keys = ON`, y verifica `PRAGMA user_version = 1`.
2. `BootstrapSessionUseCase` consulta `SessionVault` (`Expo SecureStore`) verificando `initialSyncCompleted === true` y `userId`.
3. Confirma que `local_users_profile` y `sync_metadata.last_sync_at` existen en SQLite para ese usuario.
4. Concede acceso inmediato a las vistas privadas en estado `OFFLINE` sin realizar llamadas de red bloqueantes.
5. Si el dispositivo nunca completó un primer login y sincronización, redirige a `/(auth)/login` indicando que se requiere conexión inicial.

---

## 6. Degradación Controlada de Entregas (`RF11`, `P06`) y Frontera Nivel 3

### 6.1 Comportamiento Obligatorio (Niveles 1 y 2)

- El backend es la **única autoridad** para cambiar un pedido a `ENTREGADO`, `NO_ENTREGADO` o `INCIDENCIA`.
- Si el estado es `OFFLINE` o `BACKEND_UNAVAILABLE`, `ConfirmDeliveryUseCase` bloquea el envío y comunica claramente que la confirmación requiere respuesta del servidor.
- Si `POST /api/deliveries` falla o vence el timeout de `10 s`, el pedido permanece en su estado anterior (`PENDIENTE`) en SQLite. **Nunca se muestra un falso éxito local (`P06`).**
- Solo al recibir HTTP `200/201` se actualiza SQLite en transacción atómica con la hora oficial `confirmedAt`.

### 6.2 Extensión Opcional Aislada (Nivel 3)

La infraestructura para una cola de escritura diferida permanece aislada y desactivada por defecto:

- **Feature flag**: `EXPO_PUBLIC_ENABLE_OFFLINE_WRITE_QUEUE=false` (en `mobile/.env.example` y `mobile/eas.json`).
- **Tabla reservada**: `pending_operations` con `client_operation_id` mapeado **1:1** a `idempotencyKey`.
- Mientras el flag sea `false`, la cola no encola escrituras ni altera la regla estricta de degradación controlada (`RF11`).
