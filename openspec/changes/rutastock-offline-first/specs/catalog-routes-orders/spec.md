# Especificación: catalog-routes-orders

## Propósito

Define los contratos REST de lectura sobre datos reales aprovisionados en PostgreSQL y la experiencia móvil de 9 pantallas conectadas con consulta, búsqueda y filtrado local sobre SQLite (`RF02`, `RF04`, `RF07`, `RNF03`, `RNF04`, `RNF05`, `P02`, `P05`).

| Ámbito | Responsabilidad | Requisitos |
| :--- | :--- | :--- |
| **Backend** | `GET /api/stores`, `GET /api/stores/:id`, `GET /api/products`, `GET /api/products/:id`, `GET /api/orders/assigned`, `GET /api/orders/:id`, `GET /api/routes/current`, OpenAPI/Swagger y semillas Prisma reales. | `RF04`, `RNF03`, `P02` |
| **Frontend** | 9 pantallas funcionales conectadas vía repositorios, métricas de resumen, ruta ordenada, búsqueda local en tiendas/productos y filtro local por estado en pedidos. | `RF02`, `RF07`, `RNF04`, `RNF05`, `P05` |

## ADDED Requirements

### Requirement: [Backend] Endpoints REST de catálogo, tiendas, pedidos asignados y ruta vigente

El Backend MUST exponer contratos JSON consistentes y documentados en OpenAPI/Swagger para `GET /api/stores`, `GET /api/stores/:id`, `GET /api/products`, `GET /api/products/:id`, `GET /api/orders/assigned`, `GET /api/orders/:id` y `GET /api/routes/current`. Cada detalle de pedido SHALL incluir tienda destino, estado, total e ítems (`DetallePedido` con producto, cantidad y precio registrado), y la ruta vigente SHALL entregar sus paradas en orden secuencial de visita.

#### Scenario: Consulta autenticada de ruta y pedidos asignados

- DADO un `Repartidor` autenticado con ruta activa y pedidos en PostgreSQL
- CUANDO consulta `GET /api/routes/current` y `GET /api/orders/assigned`
- ENTONCES el Backend responde HTTP `200` únicamente con las paradas ordenadas y pedidos asignados a dicho repartidor (`P02`)

#### Scenario: Recurso inexistente en consulta de detalle

- DADO un identificador de tienda, producto o pedido inexistente
- CUANDO el cliente invoca `GET /api/stores/:id`, `GET /api/products/:id` o `GET /api/orders/:id`
- ENTONCES el Backend MUST responder HTTP `404` con mensaje estructurado

### Requirement: [Backend] Aprovisionamiento reproducible con datos reales de negocio

El Backend MUST proveer migraciones Prisma y un script `prisma/seed.ts` que cargue datos reales de distribución minorista para una empresa: al menos un `Administrador`, dos cuentas `Repartidor`, tiendas con dirección y contacto, catálogo de productos con códigos y precios, rutas vigentes y pedidos con múltiples líneas. El sistema MUST NOT sustituir la API real por arreglos estáticos en memoria (`RF04`).

#### Scenario: Ejecución reproducible de semillas en entorno limpio

- DADO una base PostgreSQL con migraciones aplicadas
- CUANDO se ejecuta el proceso de semilla del Backend
- ENTONCES quedan disponibles cuentas separadas de repartidores, catálogo, tiendas, rutas y pedidos consultables por API sin duplicar registros

### Requirement: [Frontend] Navegación conectada de nueve pantallas desacoplada por repositorios

El Frontend MUST implementar 9 pantallas funcionales conectadas (`RF02`): `Inicio de sesión`, `Inicio / Resumen`, `Mi ruta`, `Tiendas`, `Detalle de tienda`, `Pedidos`, `Detalle de pedido`, `Productos` (catálogo y detalle) y `Sincronización / Configuración`. Las pantallas MUST NOT ejecutar llamadas HTTP directas; toda consulta SHALL atravesar casos de uso y repositorios (`RNF04`).

#### Scenario: Recorrido completo entre resumen, ruta, tienda y detalle de pedido

- DADO un repartidor con datos sincronizados localmente
- CUANDO navega desde `Inicio / Resumen` hacia `Mi ruta`, abre `Detalle de tienda` y accede a `Detalle de pedido`
- ENTONCES cada pantalla renderiza datos coherentes desde SQLite con indicadores claros de estado (`RNF05`)

### Requirement: [Frontend] Métricas operativas, paradas ordenadas, búsqueda y filtrado local

El Frontend MUST resolver sobre SQLite, con o sin Internet (`RF07`, `P05`): indicadores agregados en `Inicio / Resumen` (total de paradas, pedidos por estado y última sincronización), orden secuencial de paradas en `Mi ruta`, búsqueda textual local instantánea en `Tiendas` y `Productos`, y filtrado local por estado (`PENDIENTE`, `ENTREGADO`, `INCIDENCIA`) en `Pedidos`.

#### Scenario: Búsqueda de tiendas y filtrado de pedidos en modo avión

- DADO un dispositivo en modo avión con catálogo, tiendas y pedidos previamente almacenados en SQLite
- CUANDO el repartidor busca una tienda por nombre o código de producto y filtra pedidos por estado `PENDIENTE`
- ENTONCES el Frontend MUST devolver inmediatamente las coincidencias y sus vistas de detalle sin emitir peticiones exitosas al servidor (`P05`)

#### Scenario: Estado vacío comprensible ante filtro sin coincidencias

- DADO un listado local de tiendas, productos o pedidos
- CUANDO el criterio de búsqueda o filtro no produce resultados en SQLite
- ENTONCES la pantalla MUST mostrar un estado vacío informativo sin bloquear la navegación ni borrar los datos almacenados
