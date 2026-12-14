# Diseño: RutaStock en movimiento

## Dirección visual
Marca: monograma R con recorrido y puntos de origen/destino. Naranja profundo para acciones, grafito para la tarjeta de recorrido y texto, blanco cálido para lienzos. Los estados usan además texto: verde confirmado, ámbar pendiente y rojo incidencia. Nunca depender solo del color.

Tipografía de sistema local: títulos 28/34, secciones 20/26, cuerpo 15/22 y texto auxiliar 13/18. Espaciado basado en 4; márgenes 20; tarjetas 20–24 de radio; objetivos táctiles principales de al menos 48. Sin fuentes remotas ni nuevas dependencias de ejecución.

## Frontend móvil
1. Logo reutilizable y activos PNG/SVG locales; el PNG para icono Android se deriva de la geometría vectorial documentada. La imagen generada es la referencia creativa; la versión vectorial es el activo reproducible de producto.
2. Inicio: saludo y perfil, tarjeta oscura de progreso, próxima parada, métricas y accesos. Los datos proceden de `GetOperationalSummaryUseCase`; ningún valor ficticio se introduce en producción.
3. Navegación: Inicio, Mi ruta, Pedidos, Más. Tiendas y Productos siguen siendo rutas del navegador con `href: null`; Más conserva accesos explícitos. Sincronización mantiene su pantalla y cierre de sesión existente.
4. Login: cabecera de marca, composición gráfica local de ruta, formulario amplio y control de visibilidad de contraseña accesible. Primer ingreso requiere conexión; se explica sin mencionar SQLite.
5. Listados: nombres de tiendas como título, metadatos secundarios y estados legibles sin modificar enums, filtros ni autoridad remota.
6. Conectividad: conservar cinco estados, fecha de última actualización y acciones de reintento. Los errores de servidor siguen siendo distintos de falta de Internet.

## Prototipo y backend
El prototipo HTML comparte la paleta y marca, no representa un backend real. Sus estados pendientes no se transforman en confirmados por el rediseño. El backend y las capas de persistencia permanecen fuera del cambio.

## Accesibilidad y verificación
Texto escalable, contenido desplazable, etiquetas para marca y botones, estado seleccionado en filtros y pestañas. Reducir animación según preferencia del sistema en HTML. No añadir animación automática al cliente nativo. Pruebas de navegación/contraseña y regresión offline; revisión visual para complementar las pruebas funcionales.
