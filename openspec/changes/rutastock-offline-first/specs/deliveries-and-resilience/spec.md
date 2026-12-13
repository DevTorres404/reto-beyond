# Especificación: deliveries-and-resilience

## Propósito

Define la autoridad transaccional e idempotencia del registro de entregas en el servidor, la degradación controlada sin falsos positivos en el cliente móvil, el manejo resiliente de errores/timeouts, la observabilidad sanitizada y la frontera opcional de cola offline Nivel 3 (`RF04`, `RF11`, `RNF02`, `RNF06`, `RNF08`, `RNF10`, `P06`).

| Ámbito | Responsabilidad | Requisitos |
| :--- | :--- | :--- |
| **Backend** | `POST /api/deliveries` con validación de propiedad, transición de estado permitida, idempotencia por clave de operación y actualización transaccional (pedido + visita + entrega). | `RF04`, `RNF02`, `RNF08` |
| **Frontend** | Registro de entrega con degradación controlada estricta, timeouts finitos, clasificación estructurada de errores, logs sin secretos y frontera opcional Nivel 3 (`PENDIENTE` vs `SINCRONIZADA`). | `RF11`, `RNF02`, `RNF06`, `RNF08`, `RNF10`, `P06` |

## ADDED Requirements

### Requirement: [Backend] Registro transaccional de entregas con autoridad de estado e idempotencia

El Backend MUST exponer `POST /api/deliveries` como única autoridad para confirmar entregas o incidencias de visita (`RF04`). El servidor SHALL verificar que el pedido esté asignado al `Repartidor` autenticado, validar que la transición de estado sea legal, garantizar idempotencia mediante `client_operation_id` (evitando duplicados en reintentos) y actualizar en una única transacción PostgreSQL las entidades `Entrega`, `Visita` y `Pedido`.

#### Scenario: Confirmación atómica e idempotente de entrega asignada

- DADO un pedido `PENDIENTE` asignado al repartidor autenticado y un `client_operation_id` único
- CUANDO el cliente envía `POST /api/deliveries` (incluso si reintenta con la misma clave tras un microcorte)
- ENTONCES el Backend actualiza pedido, visita y entrega una sola vez y responde HTTP `200` o `201` con el estado confirmado

#### Scenario: Rechazo por pedido ajeno o transición inválida

- DADO un pedido ya cerrado o asignado a otro repartidor
- CUANDO se invoca `POST /api/deliveries`
- ENTONCES el Backend MUST rechazar la mutación con HTTP `403` (propiedad) o `409`/`422` (transición inválida) sin alterar registros

### Requirement: [Frontend] Degradación controlada estricta en confirmación de entregas

En el flujo obligatorio de la versión 1, el Frontend MUST exigir confirmación HTTP `200`/`201` válida de `POST /api/deliveries` antes de marcar cualquier pedido o visita como entregado (`RF11`). Si el dispositivo está en `Offline`, `Backend no disponible`, o la petición sufre timeout/error, el Frontend MUST NOT presentar éxito simulado ni mutar el pedido a confirmado en SQLite (`P06`).

#### Scenario: Intento de confirmar entrega en modo avión o con Backend caído

- DADO un pedido `PENDIENTE` abierto en `Detalle de pedido` mientras el estado es `Offline` o `Backend no disponible`
- CUANDO el repartidor intenta registrar la entrega
- ENTONCES el Frontend bloquea o rechaza la confirmación, conserva el estado `PENDIENTE` en SQLite e informa que se requiere confirmación del servidor (`P06`)

### Requirement: [Frontend] Timeouts finitos y manejo estructurado de fallos remotos y locales

El Frontend MUST configurar timeouts finitos en todas las peticiones HTTP (`RNF06`) y SHALL clasificar de forma tipada errores de red, timeouts, HTTP `4xx`/`5xx`, respuestas malformadas y fallos de escritura SQLite, evitando cierres inesperados, pantallas en blanco o indicadores de carga infinitos (`RNF02`).

#### Scenario: Cancelación limpia ante timeout de red durante registro o consulta

- DADO una solicitud HTTP hacia el Backend que supera el umbral máximo de espera configurado
- CUANDO vence el timeout del cliente HTTP
- ENTONCES el Frontend cancela la espera, libera el indicador de carga, preserva el estado local previo y muestra retroalimentación accionable

### Requirement: [Transversal] Observabilidad diagnóstica sin exposición de secretos

Tanto Frontend como Backend MUST registrar eventos relevantes (errores de red, sincronizaciones, lecturas de respaldo local y mutaciones de entrega) omitiendo o redactando tokens JWT, contraseñas, cabeceras `Authorization` y credenciales (`RNF10`, `RNF07`).

#### Scenario: Registro sanitizado ante fallo autenticado

- DADO un error HTTP o excepción durante una operación con sesión activa
- CUANDO el subsistema de logging escribe el evento diagnóstico
- ENTONCES el registro incluye operación, código de estado, marca temporal y causa técnica, pero MUST NOT contener el JWT ni credenciales

### Requirement: [Frontend] Frontera delimitada para cola persistente opcional de Nivel 3

La escritura offline mediante cola persistente (`pending_operations`) MAY habilitarse únicamente después de verificar íntegramente `RF01`–`RF12` y `P01`–`P10`. Si se activa, toda entrega registrada sin conexión MUST guardarse con `client_operation_id` UUID y estado explícito `PENDIENTE`, MUST NOT mostrarse como confirmada hasta recibir aceptación del Backend (`SINCRONIZADA`) y SHALL exponer conflictos de negocio sin sobrescritura silenciosa (`RNF08`).

#### Scenario: Diferenciación visual y de datos entre entrega pendiente y sincronizada

- DADO el módulo opcional de Nivel 3 habilitado y un registro creado sin conexión
- CUANDO se almacena en `pending_operations` y posteriormente el Backend lo acepta o rechaza por conflicto
- ENTONCES permanece etiquetado como `PENDIENTE` (no confirmado) mientras está offline y solo pasa a `SINCRONIZADA` tras HTTP `2xx` o a revisión manual ante conflicto
