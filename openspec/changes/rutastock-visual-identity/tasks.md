# Tareas y evidencia

## 1. Frontend móvil
- [x] 1.1 Especificar identidad, alcance, accesibilidad y reversión.
- [x] 1.2 Registrar RED de navegación Más y control de contraseña.
- [x] 1.3 Crear marca reproducible, activos locales e icono Android.
- [x] 1.4 Rediseñar login, inicio y navegación; mantener destinos existentes.
- [x] 1.5 Aplicar sistema visual y etiquetas legibles en listados/detalles.

## 2. Prototipo
- [x] 2.1 Aplicar marca y sistema visual al tablero y seis pantallas.
- [x] 2.2 Comprobar navegación JS y recursos locales sin red mediante análisis estático y arnés aislado.

## 3. Backend
- [x] 3.1 Confirmar que no se requieren cambios de API, datos ni lógica.

## 4. Validación
- [x] 4.1 Ejecutar pruebas móviles, TypeScript y ESLint y registrar resultados.
- [x] 4.2 Documentar revisión visual, límites y comprobaciones Android pendientes.
- [ ] 4.3 Revisar visualmente en Android y navegador: 320/390/430 de ancho, texto ampliado, teclado y estados offline. Compilar/reinstalar APK para comprobar icono del lanzador.

## Evidencia
Validación del 14 de diciembre de 2026:

| Comprobación | Resultado |
| --- | --- |
| RED, dos suites focalizadas | Fallo esperado: falta `MoreScreen` y falta el botón Mostrar contraseña. Cuatro pruebas previas del login seguían pasando. |
| `npm.cmd --prefix mobile test` | 20 suites y 99 pruebas aprobadas. Incluye lectura offline, bloqueo de entrega sin confirmación, cola, login y navegación Más. |
| `npm.cmd --prefix mobile run typecheck` | Aprobado. |
| `npm.cmd --prefix mobile run lint` | Aprobado. |
| `expo export --platform android` | Bundle Hermes generado; `assets/brand/logo.png` incluido como recurso local. No equivale a generar ni instalar una APK. |
| `node --check mockup/app.js` | Aprobado. |
| Análisis HTML | Enlaces internos, seis IDs de pantalla y recursos locales válidos. Enlaces `tel:` identificados como acciones del teléfono. |
| Arnés JS aislado | Seis rutas y envío de login correctos con `navigator.onLine=false` y `true`; sin API de red disponible. No verifica disposición visual. |
| `git diff --check` | Sin errores de espacios. |
| Revisión visual | No realizada: el visor rechazó `file://` por política de protocolos. No se intentó eludir la restricción. |
| APK / dispositivo | Pendiente: icono adaptativo, área segura, teclado, ampliación de texto y pruebas de supervivencia físicas. |

Se conservaron los cambios simultáneos del espacio de trabajo, incluyendo la transición de mapas internos a enlaces externos de Google Maps. No se revirtió código de terceros ni se atribuye ese cambio de comportamiento a esta identidad visual. El prototipo HTML mantiene sus seis pantallas originales de demostración.

No confundir el prototipo HTML con la aplicación nativa ni pruebas unitarias con pruebas de supervivencia en APK.
