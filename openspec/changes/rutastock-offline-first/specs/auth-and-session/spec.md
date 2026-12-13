# Especificación: auth-and-session

## Propósito

Define la autenticación JWT, el control de roles, la persistencia segura de sesión, el arranque en frío sin conexión y la limpieza atómica de datos por usuario entre **Backend (`backend/`)** y **Frontend (`mobile/`)** (`RF03`, `RF06`, `RF12`, `RNF07`, `P02`, `P04`).

| Ámbito | Responsabilidad | Requisitos |
| :--- | :--- | :--- |
| **Backend** | `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, hash de contraseñas, JWT, roles (`Repartidor`, `Administrador`) y aislamiento por repartidor. | `RF03`, `RNF07`, `P02` |
| **Frontend** | Pantalla `Inicio de sesión`, token en `Expo SecureStore`, arranque offline tras sincronización inicial, manejo de `401` y purga SQLite + `SecureStore` al cerrar sesión. | `RF03`, `RF06`, `RF12`, `P04` |

## ADDED Requirements

### Requirement: [Backend] Autenticación JWT y gestión de sesión remota

El Backend MUST exponer `POST /api/auth/login`, `GET /api/auth/me` y `POST /api/auth/logout`. El servidor SHALL almacenar contraseñas únicamente mediante hash criptográfico seguro (bcrypt o argon2), emitir tokens JWT firmados con identificador de usuario, rol (`Repartidor` o `Administrador`) y expiración, y rechazar credenciales inválidas o cuentas inactivas con HTTP `401`.

#### Scenario: Inicio de sesión válido de repartidor

- DADO un usuario activo con rol `Repartidor` registrado en PostgreSQL
- CUANDO el cliente envía credenciales válidas a `POST /api/auth/login`
- ENTONCES el Backend responde HTTP `200` con el token JWT y el perfil del usuario sin exponer el hash de contraseña

#### Scenario: Rechazo por credenciales inválidas o token expirado

- DADO un intento de login con contraseña incorrecta o una petición a `GET /api/auth/me` con JWT expirado
- CUANDO el Backend procesa la solicitud
- ENTONCES el Backend MUST responder HTTP `401` con estructura de error uniforme y denegar el acceso

### Requirement: [Backend] Autorización por roles y aislamiento de datos por repartidor

El Backend MUST validar el rol en cada ruta protegida y SHALL restringir las consultas operativas de un `Repartidor` exclusivamente a su perfil, ruta, tiendas y pedidos asignados, permitiendo alcance global únicamente al rol `Administrador`.

#### Scenario: Bloqueo de acceso cruzado entre repartidores

- DADO un usuario autenticado como `Repartidor A`
- CUANDO solicita un pedido o recurso asignado al `Repartidor B`
- ENTONCES el Backend MUST rechazar la operación con HTTP `403` o `404` sin filtrar datos ajenos

### Requirement: [Frontend] Inicio de sesión y persistencia segura en Expo SecureStore

El Frontend MUST autenticar al usuario desde la pantalla `Inicio de sesión` a través de `AuthRepository` y SHALL almacenar el token JWT y metadatos de sesión exclusivamente en `Expo SecureStore`. La aplicación MUST NOT persistir contraseñas ni tokens en texto plano, código fuente o tablas SQLite sin protección.

#### Scenario: Persistencia segura tras autenticación inicial

- DADO un dispositivo con conexión activa al Backend
- CUANDO el repartidor inicia sesión exitosamente en `Inicio de sesión`
- ENTONCES el Frontend guarda el JWT en `Expo SecureStore` y dispara la sincronización inicial asociada a su `user_id`

### Requirement: [Frontend] Arranque en frío sin conexión e invalidación por expiración

Tras completar al menos una autenticación y sincronización inicial exitosa, el Frontend MUST permitir cerrar completamente la aplicación y reabrirla sin conexión (`RF06`, `P04`), restaurando la sesión desde `Expo SecureStore` cuando coincida con el `user_id` de SQLite. Ante respuesta HTTP `401` en línea o ausencia de sincronización previa, el Frontend SHALL exigir nueva autenticación.

#### Scenario: Arranque en frío en modo avión con sesión inicializada

- DADO un repartidor con sesión vigente en `Expo SecureStore` y datos previamente sincronizados en SQLite
- CUANDO se fuerza el cierre total de la aplicación y se reabre en modo avión
- ENTONCES el Frontend MUST cargar directamente la navegación autenticada sin depender del servidor (`P04`)

#### Scenario: Bloqueo de arranque offline sin inicialización previa o tras 401

- DADO un dispositivo sin sesión almacenada o cuya sesión recibió HTTP `401` al validar con el Backend
- CUANDO el usuario abre la aplicación o ejecuta una operación autenticada
- ENTONCES el Frontend invalida el token local, informa el motivo y redirige a `Inicio de sesión`

### Requirement: [Frontend] Cierre de sesión seguro y aislamiento local por usuario

Al cerrar sesión o detectar un inicio de sesión con un `user_id` distinto al persistido, el Frontend MUST eliminar las credenciales de `Expo SecureStore` y purgar en una transacción SQLite todos los registros y metadatos del usuario saliente (`RF12`).

#### Scenario: Purga local completa al cerrar sesión en dispositivo compartido

- DADO un `Repartidor A` con pedidos y tiendas almacenados en SQLite
- CUANDO ejecuta `Cerrar sesión` desde `Sincronización / Configuración`
- ENTONCES el Frontend borra el JWT de `Expo SecureStore`, vacía las tablas de usuario en SQLite y redirige a `Inicio de sesión`
