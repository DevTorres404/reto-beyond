# Documentación de la API REST — RutaStock

El backend de RutaStock expone una API REST en **NestJS** con prefijo global `/api`, validación estricta de entrada (`ValidationPipe` con `whitelist`, `forbidNonWhitelisted` y `transform`), documentación interactiva OpenAPI 3 y protección por defecto mediante **JWT Bearer + RBAC**.

---

## 1. Puntos de Acceso y Recursos de Prueba

| Recurso | URL / Ruta | Descripción |
| :--- | :--- | :--- |
| **Base URL pública (HTTPS)** | `https://rutastock-api.labtorres.me/api` | Endpoint productivo verificado en vivo mediante Cloudflare Tunnel. |
| **Sonda de salud** | `https://rutastock-api.labtorres.me/api/health` | Verificación pública de NestJS y PostgreSQL (`SELECT 1`). |
| **Swagger UI** | `https://rutastock-api.labtorres.me/api/docs` | Documentación interactiva OpenAPI 3. |
| **Esquema OpenAPI JSON** | `https://rutastock-api.labtorres.me/api/docs-json` | Especificación JSON de los 12 endpoints. |
| **Colección Postman** | `docs/api/rutastock.postman_collection.json` | Colección parametrizada con `{{baseUrl}}` y `{{accessToken}}`. |

---

## 2. Catálogo Completo de Endpoints (12 rutas)

Salvo las rutas marcadas como `@Public()`, todos los endpoints exigen el encabezado `Authorization: Bearer <accessToken>`.

| N.º | Método | Endpoint | Autenticación / Roles | Códigos HTTP | Descripción y reglas |
| :-: | :---: | :--- | :--- | :---: | :--- |
| 1 | `GET` | `/api/health` | Público (`@Public`) | `200`, `503` | Ejecuta `SELECT 1` en PostgreSQL; retorna `status`, `database`, `serverTime` (UTC ISO-8601) y `version`. |
| 2 | `POST` | `/api/auth/login` | Público (`@Public`) | `200`, `400`, `401` | Valida correo/contraseña (`bcrypt`) y estado `ACTIVO`; retorna `accessToken`, `tokenType`, `expiresAt` y perfil sin `passwordHash`. |
| 3 | `POST` | `/api/auth/logout` | JWT (cualquier rol) | `200`, `401` | Cierre de sesión idempotente con auditoría sanitizada. |
| 4 | `GET` | `/api/auth/me` | JWT (cualquier rol) | `200`, `401` | Retorna el perfil vigente del usuario autenticado. |
| 5 | `GET` | `/api/stores` | `REPARTIDOR`, `ADMINISTRADOR` | `200`, `401` | Tiendas asociadas a rutas/pedidos del repartidor (o catálogo completo para administrador). |
| 6 | `GET` | `/api/stores/:id` | `REPARTIDOR`, `ADMINISTRADOR` | `200`, `401`, `403`, `404` | Detalle comercial de tienda; `403` si la tienda no pertenece al alcance del repartidor. |
| 7 | `GET` | `/api/products` | `REPARTIDOR`, `ADMINISTRADOR` | `200`, `401` | Productos activos del catálogo y productos presentes en pedidos asignados. |
| 8 | `GET` | `/api/products/:id` | `REPARTIDOR`, `ADMINISTRADOR` | `200`, `401`, `404` | Ficha detallada de producto con SKU, unidad y `unitPrice`. |
| 9 | `GET` | `/api/orders/assigned` | `REPARTIDOR`, `ADMINISTRADOR` | `200`, `401` | Pedidos asignados con líneas (`items`) y resumen de tienda para sincronización atómica. |
| 10 | `GET` | `/api/orders/:id` | `REPARTIDOR`, `ADMINISTRADOR` | `200`, `401`, `403`, `404` | Detalle de pedido e historial de entregas; `403` si pertenece a otro repartidor (`RF12`). |
| 11 | `GET` | `/api/routes/current` | `REPARTIDOR` | `200`, `401`, `403` | Ruta vigente con `stops` ordenadas por `stopOrder ASC` (o `null` si no existe ruta activa). |
| 12 | `POST` | `/api/deliveries` | `REPARTIDOR` | `200`, `201`, `400`, `401`, `403`, `404`, `409` | Registra y confirma el resultado de entrega con autoridad de estado e idempotencia. |

---

## 3. Contrato Uniforme de Error (`ApiErrorResponse`)

`AllExceptionsFilter` normaliza toda excepción HTTP o interna a un formato único y redacta cualquier token o contraseña en los registros (`SanitizedLoggerService`, `RNF10`):

```json
{
  "statusCode": 403,
  "code": "AUTH_FORBIDDEN_RESOURCE",
  "message": "No tiene permisos para acceder al recurso solicitado.",
  "details": [],
  "timestamp": "2026-04-12T15:30:00.000Z",
  "path": "/api/orders/00000000-0000-0000-0000-000000000000"
}
```

| Código interno (`code`) | HTTP típico | Significado |
| :--- | :---: | :--- |
| `AUTH_INVALID_CREDENTIALS` | `401` | Credenciales incorrectas o usuario `INACTIVO`. |
| `AUTH_UNAUTHORIZED` | `401` | JWT ausente, inválido o expirado. |
| `AUTH_FORBIDDEN_RESOURCE` | `403` | Rol insuficiente o recurso asignado a otro repartidor. |
| `VALIDATION_ERROR` | `400` | Error de DTO o regla condicional (`recipientName` / `notes`). |
| `RESOURCE_NOT_FOUND` | `404` | Entidad no encontrada por UUID. |
| `ORDER_ALREADY_FINALIZED` | `409` | Intento de confirmar un pedido ya cerrado con otra clave. |
| `IDEMPOTENCY_KEY_MISMATCH` | `409` | Reutilización de `idempotencyKey` con distinto pedido o resultado. |
| `DATABASE_UNAVAILABLE` | `503` | PostgreSQL inaccesible durante la operación o en `/api/health`. |
| `INTERNAL_SERVER_ERROR` | `500` | Error inesperado del servidor (sin filtrar stack trace ni secretos). |

---

## 4. Semántica Transaccional e Idempotente de `POST /api/deliveries`

### 4.1 Cuerpo de solicitud (`CreateDeliveryRequestDto`)

```json
{
  "idempotencyKey": "550e8400-e29b-41d4-a716-446655440000",
  "orderId": "11111111-1111-4111-8111-111111111111",
  "routeStopId": "22222222-2222-4222-8222-222222222222",
  "result": "ENTREGADO",
  "recipientName": "María López",
  "notes": "Recibido en recepción",
  "recordedAt": "2026-04-12T15:25:00.000Z"
}
```

- Si `result === "ENTREGADO"`, `recipientName` es obligatorio.
- Si `result === "NO_ENTREGADO"` o `"INCIDENCIA"`, `notes` es obligatorio.

### 4.2 Matriz de Respuestas Idempotentes

| Escenario | HTTP | `idempotentReplay` | Efecto en PostgreSQL |
| :--- | :---: | :---: | :--- |
| Primera confirmación válida de pedido asignado | `201 Created` | `false` | Transacción ACID: inserta `Delivery`, actualiza `Order.status` y marca `RouteStop.visitStatus = VISITADA`. |
| Reintento con igual `idempotencyKey`, `driverId`, `orderId` y `result` | `200 OK` | `true` | No duplica registros; devuelve la confirmación original ya persistida. |
| Igual `idempotencyKey` con diferente `orderId`, `result` o `driverId` | `409 Conflict` | — | Rechaza con `IDEMPOTENCY_KEY_MISMATCH` sin alterar tablas. |
| Pedido ya cerrado (`ENTREGADO`) con una nueva `idempotencyKey` | `409 Conflict` | — | Rechaza con `ORDER_ALREADY_FINALIZED` sin alterar tablas. |
| Pedido asignado a otro repartidor | `403 Forbidden` | — | Rechaza con `AUTH_FORBIDDEN_RESOURCE`. |
