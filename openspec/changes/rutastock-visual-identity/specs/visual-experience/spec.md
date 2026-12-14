# Experiencia visual de reparto

## ADDED Requirements

### Requirement: Marca disponible sin red
La aplicación MUST empaquetar localmente logo e icono sin solicitudes externas de imágenes o fuentes.

#### Scenario: Inicio sin conexión después de inicialización
- **Dado** un usuario inicializado con datos locales válidos.
- **Cuando** abre la aplicación sin Internet.
- **Entonces** SHALL ver la marca y consultar sus datos guardados sin esperar recursos gráficos remotos.

### Requirement: Navegación operativa simplificada
La aplicación MUST presentar Inicio, Mi ruta, Pedidos y Más, manteniendo Tiendas, Productos y Sincronización accesibles.

#### Scenario: Accesos desde Más
- **Dado** un usuario autenticado.
- **Cuando** selecciona Tiendas, Productos o Sincronización desde Más.
- **Entonces** SHALL abrir la pantalla correspondiente sin perder su sesión ni los datos locales.

### Requirement: Prioridad de la siguiente visita
Inicio SHOULD mostrar progreso y próxima parada antes del desglose de pedidos. La aplicación MUST utilizar los datos del resumen existente y no inventar cifras, tiempos estimados ni posiciones GPS.

#### Scenario: Sin ruta asignada
- **Dado** que no hay ruta activa.
- **Cuando** se abre Inicio.
- **Entonces** SHALL mostrar un estado vacío y mantener la navegación disponible.

### Requirement: Visibilidad de contraseña
El formulario MUST ocultar inicialmente la contraseña y permitir mostrarla/ocultarla mediante un botón etiquetado sin cambiar el valor introducido.

#### Scenario: Cambio de visibilidad
- **Dado** un texto escrito en contraseña.
- **Cuando** se pulsa Mostrar y después Ocultar.
- **Entonces** SHALL alternar la visibilidad conservando el texto y las validaciones.

### Requirement: Estados y autoridad del servidor
La presentación MUST distinguir Online, Offline, Backend no disponible, Sincronizando y Error de sincronización; SHALL conservar última sincronización, reintento y datos previos ante fallos. Las operaciones locales pendientes MUST NOT presentarse como entregas confirmadas.

#### Scenario: Entrega sin respuesta remota
- **Dado** falta de Internet o servidor no disponible.
- **Cuando** se registra o consulta una operación sin confirmación remota.
- **Entonces** SHALL permanecer bloqueada o pendiente según la política existente, nunca confirmada por un cambio visual.

#### Scenario: Cierre de sesión
- **Dado** un usuario con información descargada.
- **Cuando** cierra sesión desde Sincronización.
- **Entonces** SHALL mantenerse el aislamiento y limpieza de datos existente.
