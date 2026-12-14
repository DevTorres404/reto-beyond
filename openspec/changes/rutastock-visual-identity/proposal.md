# RutaStock: identidad visual y experiencia de reparto

## Problema y resultado
La aplicación móvil usa texto pequeño, mayúsculas y tarjetas de igual importancia. La próxima parada queda detrás de las estadísticas y cinco destinos compiten en la barra inferior. El acceso presenta detalles de implementación al repartidor.

El cambio incorpora una marca propia basada en una R que representa una ruta, una paleta naranja/grafito con superficies cálidas, jerarquía legible y una experiencia centrada en la siguiente visita.

## Alcance
- **Frontend móvil:** marca local, icono Android, login, inicio, cuatro pestañas (Inicio, Mi ruta, Pedidos, Más), acceso a tiendas/productos/sincronización y actualización del sistema visual compartido.
- **Prototipo:** aplicar la identidad al tablero y las seis pantallas HTML, conservando navegación local sin dependencias.
- **Backend:** sin cambios en contratos REST, autorización, modelo PostgreSQL o confirmación de entregas.
- **Persistencia:** sin migraciones ni cambios de repositorios, sesión o cola de operaciones.

## Riesgos y reversión
Verificar nombres largos y pantallas estrechas; recursos de marca empaquetados sin descargas. Los estados de negocio conservan sus valores internos aunque cambien sus etiquetas. Revertir únicamente los archivos de presentación, activos y configuración de icono de este cambio; conservar SQLite, credenciales y cambios ajenos.

## Validación
Pruebas de navegación y contraseña en RED/GREEN, suite móvil, TypeScript y ESLint; comprobación visual del prototipo y revisión de rutas. La instalación y verificación en Android se reportan por separado y no se presuponen a partir de Jest.
