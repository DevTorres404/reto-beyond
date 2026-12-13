# Especificación: android-packaging-and-survival

## Propósito

Define el empaquetado temprano y autónomo de la APK Android, la gestión segura de configuración por entorno, la verificación trazable del protocolo de supervivencia `P01`–`P10` y los entregables públicos del reto *Beyond The Browser* (`RF01`, `RNF04`, `RNF07`, `RNF09`, `RNF11`, `P01`–`P10`).

| Ámbito | Responsabilidad | Requisitos |
| :--- | :--- | :--- |
| **Frontend** | Compilación APK Android independiente con bundle y recursos locales (sin Expo Go, Metro Bundler ni IDE) y validación temprana de humo en dispositivo. | `RF01`, `RNF09`, `RNF11`, `P01` |
| **Transversal** | `.env.example` sin secretos, HTTPS público, evidencias trazables `P01`–`P10`, GitHub Release con `.apk`, `README.md`, video (5–8 min) y PDF verificado en sesión privada. | `RNF07`, `RNF09`, `P01`–`P10` |

## ADDED Requirements

### Requirement: [Frontend] Compilación autónoma y verificación temprana de APK Android

El Frontend MUST compilarse como un paquete `.apk` instalable en Android con su bundle JavaScript, activos gráficos y dependencias nativas (`SQLite`, `SecureStore`) integrados localmente (`RF01`, `RNF11`). La aplicación compilada MUST iniciar y operar en un dispositivo Android sin Expo Go, sin Metro Bundler y sin conexión a un IDE, y MUST NOT consistir en un envoltorio WebView hacia una página remota.

#### Scenario: Instalación y ejecución autónoma de APK en dispositivo físico

- DADO el archivo `.apk` generado sin ningún servidor de desarrollo ni ordenador conectado en la red local
- CUANDO se instala y abre por primera vez en un dispositivo Android (`P01`)
- ENTONCES la aplicación carga su interfaz nativa completa sin errores de bundle ni dependencia de Expo Go

### Requirement: [Transversal] Configuración por entorno y ausencia total de secretos

El repositorio y el binario APK MUST externalizar las variables de configuración (`API_BASE_URL` bajo HTTPS en despliegue público, cadena de conexión PostgreSQL y clave `JWT_SECRET` en servidor) y proveer archivos `.env.example` documentados sin valores sensibles (`RNF07`, `RNF09`). El control de versiones y el paquete móvil MUST NOT contener contraseñas, claves privadas ni tokens reales.

#### Scenario: Auditoría de repositorio limpio y comunicación HTTPS pública

- DADO el repositorio público preparado para distribución y la APK apuntando al Backend desplegado
- CUANDO se inspeccionan los archivos versionados y el tráfico hacia el entorno público
- ENTONCES solo existen plantillas `.env.example` sin secretos y las peticiones remotas públicas utilizan HTTPS

### Requirement: [Transversal] Cumplimiento trazable del protocolo de supervivencia P01 a P10

El sistema integrado (APK instalada en Android + Backend con PostgreSQL) MUST superar y documentar con evidencias verificables (`docs/pruebas.md` y `evidence/`) las diez pruebas obligatorias: instalación APK (`P01`), login y datos reales (`P02`), modo avión (`P03`), cierre total y reinicio offline (`P04`), lectura offline de listados y detalles (`P05`), operación remota offline sin falso éxito (`P06`), reconexión y sincronización (`P07`), cambio en servidor reflejado localmente (`P08`), caída del Backend con Internet activo (`P09`) y recuperación del Backend sin reinstalar la APK (`P10`).

#### Scenario: Ejecución extremo a extremo del protocolo P01–P10 sobre la APK instalada

- DADO la APK final instalada en un dispositivo Android conectada al Backend desplegado
- CUANDO se ejecutan secuencialmente los procedimientos `P01` a `P10`
- ENTONCES cada prueba cumple su resultado esperado sin cierres inesperados y genera captura o grabación trazable por identificador

### Requirement: [Transversal] Empaquetado de entregables públicos y validación en sesión privada

El proyecto MUST publicar en un repositorio público de GitHub el código completo de `mobile/` y `backend/`, documentación arquitectónica (`docs/`, `README.md` con los 14 apartados exigidos), el binario `.apk` descargable desde **GitHub Releases**, un video de demostración real de 5 a 8 minutos con participación de todos los integrantes y un documento único `GrupoXX_BeyondTheBrowser.pdf`. Todos los enlaces públicos SHALL verificarse sin sesión autenticada.

#### Scenario: Verificación de acceso público desde ventana de navegación privada

- DADO el documento `GrupoXX_BeyondTheBrowser.pdf` con enlaces al repositorio, APK en GitHub Releases y video de defensa
- CUANDO un evaluador abre cada enlace desde una ventana privada o dispositivo sin sesión iniciada
- ENTONCES todos los recursos cargan y permiten su visualización o descarga directa sin solicitar permisos adicionales
