# CONTEXT.md

# Proyecto Beyond The Browser: Distribución de productos a tiendas

**Nombre provisional:** RutaStock\
**Tipo de solución:** Aplicación móvil Offline First para distribución y
entrega de productos a tiendas.\
**Asignatura:** Aplicaciones Distribuidas\
**Institución:** Universidad Estatal Península de Santa Elena (UPSE)\
**Versión del documento:** 1.0\
**Estado:** Contextualización y especificación inicial del proyecto.

------------------------------------------------------------------------

## 1. Contexto del proyecto

El proyecto consiste en desarrollar una solución móvil para apoyar a
empresas distribuidoras que abastecen de productos a tiendas,
minimercados y pequeños comercios. La aplicación será utilizada
principalmente por repartidores o vendedores que realizan recorridos,
consultan pedidos, verifican productos y registran entregas.

En este tipo de actividad, los trabajadores pueden desplazarse por
sectores donde la conexión a Internet es inestable o inexistente. Una
aplicación que dependa permanentemente de un servidor remoto puede
impedir la consulta de pedidos, el registro de entregas y la continuidad
del trabajo.

Por este motivo, la solución se desarrollará bajo el enfoque **Offline
First**: la información necesaria se descargará desde el backend y se
almacenará de manera persistente en el dispositivo. El usuario podrá
consultar los datos previamente sincronizados incluso después de cerrar
completamente la aplicación y volver a abrirla sin conexión.

Cuando se recupere la comunicación, la aplicación permitirá actualizar
la información local y enviar al servidor las operaciones que
correspondan. Las operaciones que necesiten confirmación del backend
nunca se mostrarán como exitosas si el servidor no las ha confirmado.

El proyecto deberá cumplir el reto **Beyond The Browser**, por lo que no
se limitará a crear una interfaz móvil conectada a una API. Deberá
demostrar instalación independiente mediante APK, autenticación, consumo
de datos reales, persistencia local, consulta offline, recuperación ante
fallos y distribución de una versión funcional.

## 2. Problema que se busca resolver

Las empresas distribuidoras necesitan coordinar pedidos y entregas en
diferentes establecimientos. Durante una ruta pueden presentarse
situaciones como:

-   Pérdida de conexión a Internet en determinados sectores.
-   Dificultad para consultar pedidos si el backend no responde.
-   Interrupción del trabajo por depender de información disponible
    únicamente en línea.
-   Falta de registro oportuno de entregas y novedades.
-   Desactualización de la información entre el personal de distribución
    y la administración.
-   Riesgo de informar una entrega como completada sin que exista
    confirmación del servidor.

La aplicación busca reducir estos problemas manteniendo disponibles en
el dispositivo los pedidos y datos previamente sincronizados, y
controlando cuidadosamente las operaciones que requieren comunicación
con el backend.

## 3. Objetivo general

Desarrollar una aplicación móvil de distribución de productos a tiendas,
integrada con servicios backend y diseñada bajo el enfoque Offline
First, que permita consultar pedidos, gestionar recorridos y registrar
entregas, manteniendo la disponibilidad de la información previamente
sincronizada y recuperando la comunicación con el servidor cuando exista
conectividad.

## 4. Objetivos específicos

1.  Diseñar e implementar una aplicación móvil instalable en Android,
    con navegación funcional y autenticación integrada con el backend.
2.  Desarrollar o integrar una API que proporcione información real
    sobre usuarios, tiendas, productos, pedidos y entregas.
3.  Implementar persistencia local para conservar la información
    descargada y permitir su consulta después de cerrar y reiniciar la
    aplicación sin Internet.
4.  Gestionar el estado de conectividad y la disponibilidad del backend,
    diferenciando ambos escenarios.
5.  Implementar mecanismos de actualización y sincronización que
    mantengan los datos locales consistentes con el servidor.
6.  Controlar los errores y las operaciones no confirmadas, evitando
    presentar resultados inexistentes como exitosos.
7.  Compilar, instalar y probar una APK independiente del entorno de
    desarrollo.
8.  Documentar y demostrar el cumplimiento de las pruebas de
    supervivencia establecidas en el reto.

## 5. Modelo de negocio y alcance funcional

### 5.1 Modelo de negocio

La solución representa una plataforma de apoyo operativo para empresas
distribuidoras que venden y entregan productos a tiendas minoristas.

La empresa distribuidora administra su catálogo, clientes, pedidos y
personal. El personal de reparto utiliza la aplicación móvil para
consultar la información de su ruta, revisar los pedidos asignados y
registrar el resultado de cada visita.

El sistema puede plantearse como una herramienta interna para una
distribuidora o, como evolución futura, como un servicio de software
para varias empresas. Para la primera versión académica se recomienda
trabajar con **una empresa distribuidora**, con usuarios y roles
definidos, evitando ampliar innecesariamente el alcance.

### 5.2 Actores y roles

  -----------------------------------------------------------------------
  Actor                               Responsabilidades
  ----------------------------------- -----------------------------------
  Administrador                       Gestiona usuarios, tiendas,
                                      productos, pedidos y asignaciones.
                                      Puede consultar el estado de las
                                      entregas.

  Repartidor                          Consulta su ruta y pedidos
                                      asignados, revisa detalles y
                                      registra resultados de las visitas
                                      y entregas.

  Backend                             Autentica usuarios, conserva la
                                      información central y valida las
                                      operaciones que modifican el estado
                                      del negocio.

  Aplicación móvil                    Presenta la información, mantiene
                                      una copia local persistente y
                                      coordina las consultas y
                                      operaciones remotas.
  -----------------------------------------------------------------------

El alcance mínimo de la aplicación móvil se centrará en el rol
**Repartidor**. Las funciones administrativas podrán exponerse mediante
el backend y, si el tiempo lo permite, mediante un panel web separado.
No es necesario construir un panel administrativo completo para
demostrar el funcionamiento móvil Offline First.

### 5.3 Alcance de la primera versión

La primera versión deberá permitir:

-   Iniciar sesión contra el backend.
-   Consultar el perfil y los datos del repartidor autenticado.
-   Consultar las tiendas asignadas.
-   Consultar los productos disponibles y sus detalles.
-   Consultar pedidos asignados al repartidor.
-   Consultar el detalle de cada pedido: tienda, productos, cantidades y
    estado.
-   Consultar la ruta o listado ordenado de visitas asignadas.
-   Registrar una entrega o el resultado de una visita cuando exista
    comunicación con el backend.
-   Consultar localmente la información descargada con anterioridad.
-   Visualizar el estado de conexión y del servidor.
-   Actualizar manualmente la información y mostrar la fecha y hora de
    la última sincronización exitosa.
-   Cerrar sesión y proteger la información local de otros usuarios del
    dispositivo.

### 5.4 Fuera del alcance inicial

Para mantener el proyecto realizable, no se consideran obligatorios en
la primera versión:

-   Pasarela de pagos real.
-   Facturación electrónica.
-   Seguimiento GPS en tiempo real.
-   Optimización automática de rutas mediante algoritmos complejos.
-   Integración con servicios externos de mapas.
-   Gestión contable y tributaria.
-   Aplicación para iOS o escritorio.
-   Operación multiempresa con aislamiento avanzado.
-   Sincronización colaborativa en tiempo real.
-   Escritura offline de todas las operaciones.

Estas funciones podrán evaluarse como mejoras una vez cumplidos los
requisitos obligatorios del reto.

## 6. Propuesta de funcionamiento del negocio

El flujo operativo esperado será:

1.  El administrador registra productos y tiendas en el sistema.
2.  El administrador registra pedidos y los asigna a un repartidor.
3.  El repartidor inicia sesión en la aplicación móvil cuando existe
    conexión.
4.  La aplicación consulta al backend y descarga los datos necesarios
    para su trabajo.
5.  La información recibida se guarda en el almacenamiento local del
    dispositivo.
6.  El repartidor consulta su ruta, tiendas, pedidos y detalles.
7.  Si pierde Internet, puede continuar consultando la información que
    ya fue descargada.
8.  Si intenta confirmar una entrega sin conexión, la aplicación informa
    que no puede confirmar la operación en el servidor. En la versión
    mínima no debe marcarla como completada.
9.  Cuando vuelve la conexión, el repartidor actualiza la información y
    puede realizar las operaciones pendientes de confirmación.
10. El backend valida la operación y devuelve el resultado definitivo.
11. La aplicación actualiza su base local con la respuesta confirmada.

**Decisión importante:** la primera versión implementará como
obligatorio el nivel de interfaz offline y lectura offline. La escritura
offline con cola persistente será una mejora opcional. Si se decide
implementarla, las operaciones locales deberán mostrarse como pendientes
y nunca como confirmadas hasta recibir aceptación del backend.

## 7. Requisitos funcionales del proyecto

Los siguientes requisitos traducen los requisitos del reto al dominio de
distribución.

  -----------------------------------------------------------------------
  ID                      Requisito               Descripción y criterio
                                                  de aceptación
  ----------------------- ----------------------- -----------------------
  RF01                    APK instalable          Generar una APK que
                                                  pueda instalarse y
                                                  ejecutarse en Android
                                                  sin IDE, servidor de
                                                  desarrollo ni Expo Go.

  RF02                    Navegación              Implementar al menos
                                                  cinco pantallas
                                                  funcionales y
                                                  conectadas.

  RF03                    Autenticación           Iniciar sesión mediante
                                                  el backend, gestionar
                                                  la sesión y permitir
                                                  cerrar sesión.

  RF04                    API real                Consultar datos reales
                                                  de usuarios, tiendas,
                                                  productos y pedidos, e
                                                  implementar al menos
                                                  una operación que
                                                  modifique información
                                                  del servidor.

  RF05                    Persistencia local      Guardar de manera
                                                  duradera los datos
                                                  descargados. Deben
                                                  permanecer después de
                                                  cerrar y abrir la
                                                  aplicación.

  RF06                    Inicio offline          Después de una
                                                  inicialización exitosa,
                                                  cerrar completamente y
                                                  volver a abrir la
                                                  aplicación sin
                                                  Internet, respetando la
                                                  política de sesión.

  RF07                    Lectura offline         Consultar listados y
                                                  detalles de tiendas,
                                                  productos y pedidos
                                                  previamente almacenados
                                                  sin depender de una
                                                  respuesta del servidor.

  RF08                    Estado de conectividad  Informar si el
                                                  dispositivo no tiene
                                                  Internet o si el
                                                  backend no está
                                                  disponible.

  RF09                    Actualización           Permitir actualizar la
                                                  información local
                                                  cuando se recupere la
                                                  comunicación.

  RF10                    Última actualización    Mostrar la fecha y hora
                                                  de la última
                                                  sincronización exitosa
                                                  de los datos.

  RF11                    Degradación controlada  No mostrar una entrega,
                                                  actualización u otra
                                                  operación remota como
                                                  exitosa sin
                                                  confirmación del
                                                  backend.

  RF12                    Cierre de sesión seguro Invalidar las
                                                  credenciales locales,
                                                  limpiar o aislar los
                                                  datos privados de la
                                                  sesión y evitar que
                                                  otro usuario acceda a
                                                  la información
                                                  anterior.
  -----------------------------------------------------------------------

### 7.1 Pantallas mínimas propuestas

Se propone implementar al menos estas ocho pantallas:

  ------------------------------------------------------------------------
                           N.º Pantalla              Funcionalidad
  ---------------------------- --------------------- ---------------------
                             1 Inicio de sesión      Autenticación contra
                                                     el backend y
                                                     recuperación
                                                     controlada de sesión.

                             2 Inicio / resumen      Resumen de ruta,
                                                     pedidos asignados,
                                                     entregas y estado de
                                                     sincronización.

                             3 Mi ruta               Listado de tiendas y
                                                     visitas asignadas al
                                                     repartidor.

                             4 Tiendas               Listado de tiendas
                                                     descargadas y
                                                     búsqueda local.

                             5 Detalle de tienda     Datos de contacto,
                                                     dirección y pedidos
                                                     relacionados.

                             6 Pedidos               Listado de pedidos
                                                     asignados, con
                                                     filtros por estado.

                             7 Detalle de pedido     Productos,
                                                     cantidades, tienda,
                                                     estado y acción de
                                                     registrar resultado
                                                     de entrega.

                             8 Productos             Catálogo local y
                                                     detalle de productos.

                             9 Sincronización /      Estado de
                               configuración         conectividad, última
                                                     actualización,
                                                     actualización manual
                                                     y cierre de sesión.
  ------------------------------------------------------------------------

Las pantallas pueden compartir componentes y navegación. Lo importante
es que sean funcionales y que las pantallas de consulta sigan
disponibles sin Internet después de la primera sincronización.

## 8. Requisitos no funcionales

  -----------------------------------------------------------------------
  ID                      Atributo                Criterio de
                                                  cumplimiento
  ----------------------- ----------------------- -----------------------
  RNF01                   Disponibilidad local    Los listados y detalles
                                                  previamente almacenados
                                                  estarán disponibles sin
                                                  conexión.

  RNF02                   Resiliencia             Gestionar timeouts,
                                                  errores HTTP,
                                                  respuestas inválidas y
                                                  fallos del backend sin
                                                  bloquear ni cerrar la
                                                  aplicación.

  RNF03                   Interoperabilidad       La aplicación y el
                                                  backend utilizarán
                                                  contratos API definidos
                                                  y formatos de
                                                  intercambio
                                                  consistentes.

  RNF04                   Mantenibilidad          Separar presentación,
                                                  lógica, repositorios,
                                                  persistencia y
                                                  comunicación remota.

  RNF05                   Usabilidad              Proporcionar navegación
                                                  clara, estados de
                                                  carga, mensajes de
                                                  error y
                                                  retroalimentación de
                                                  las operaciones.

  RNF06                   Rendimiento             Evitar solicitudes
                                                  innecesarias, cargas
                                                  indefinidas y bloqueos
                                                  de interfaz.

  RNF07                   Seguridad               Proteger tokens, usar
                                                  HTTPS en despliegues
                                                  públicos y no incluir
                                                  secretos en el
                                                  repositorio ni en la
                                                  APK.

  RNF08                   Integridad              No reemplazar
                                                  información local
                                                  válida con respuestas
                                                  incompletas o fallidas.
                                                  Diferenciar datos
                                                  locales, sincronizados
                                                  y pendientes.

  RNF09                   Portabilidad            Documentar tecnología,
                                                  dependencias y
                                                  procedimiento de
                                                  compilación Android.

  RNF10                   Observabilidad          Registrar errores de
                                                  red, consultas locales,
                                                  sincronizaciones y
                                                  operaciones relevantes
                                                  sin exponer
                                                  credenciales.

  RNF11                   Independencia           La APK debe iniciar y
                                                  funcionar sin servidor
                                                  de desarrollo ni
                                                  herramientas de
                                                  desarrollo.
  -----------------------------------------------------------------------

## 9. Arquitectura propuesta

Se propone una arquitectura cliente-servidor con persistencia local y un
patrón de repositorio. La aplicación móvil no consultará directamente la
API desde cada pantalla: las pantallas utilizarán la lógica de
aplicación y los repositorios, que coordinarán la fuente local y la
remota.

### 9.1 Diagrama de arquitectura

``` mermaid
flowchart TD
    U[Repartidor] --> APP[Aplicación móvil Android]
    subgraph MOBILE[Dispositivo móvil]
      APP --> UI[Presentación y navegación]
      UI --> UC[Casos de uso y lógica]
      UC --> REPO[Repositorios]
      REPO --> DB[(Base local persistente)]
      REPO --> SYNC[Gestor de conectividad y sincronización]
      SYNC --> SEC[Almacenamiento seguro de sesión]
    end
    SYNC <--> API[API REST HTTPS]
    subgraph SERVER[Backend]
      API --> AUTH[Autenticación y autorización]
      API --> SERVICES[Servicios de negocio]
      SERVICES --> DBR[(Base de datos central)]
    end
    ADMIN[Administrador] --> API
```

### 9.2 Responsabilidades por capa

-   **Presentación:** pantallas, navegación, componentes, formularios y
    mensajes de estado.
-   **Lógica de aplicación:** casos de uso, validaciones, reglas y
    estados de las operaciones.
-   **Repositorios:** punto de acceso a los datos; coordinan lectura
    local y actualización remota.
-   **Fuente local:** almacena los datos obtenidos desde la API y los
    metadatos de sincronización.
-   **Fuente remota:** API del backend y base de datos central.
-   **Gestor de sincronización:** comprueba disponibilidad, solicita
    actualizaciones, controla errores y registra la última
    sincronización exitosa.
-   **Almacenamiento seguro:** conserva los tokens de sesión mediante
    mecanismos seguros del sistema operativo.

### 9.3 Estrategia de lectura

Para las consultas de negocio se recomienda una estrategia **local
primero**:

1.  La pantalla solicita la información al repositorio.
2.  El repositorio obtiene inmediatamente los datos almacenados
    localmente.
3.  La interfaz presenta esos datos, indicando si son los últimos
    disponibles y cuándo se actualizaron.
4.  Si existe conexión, el repositorio solicita información actualizada
    al backend.
5.  Si la respuesta es válida, actualiza la base local.
6.  La interfaz refleja los datos nuevos.
7.  Si la solicitud falla, conserva los datos locales y muestra que no
    fue posible actualizar.

La interfaz no debe quedar bloqueada esperando una respuesta remota para
mostrar información que ya existe localmente.

## 10. Tecnología propuesta

La selección tecnológica es una propuesta inicial y podrá ajustarse
según las capacidades del equipo. Se recomienda priorizar herramientas
que permitan generar una APK real y mantener una separación clara entre
cliente y backend.

  -----------------------------------------------------------------------
  Componente              Tecnología propuesta    Uso
  ----------------------- ----------------------- -----------------------
  Aplicación móvil        React Native con Expo y Construcción de la
                          TypeScript              aplicación Android.

  Navegación              Expo Router o React     Navegación entre
                          Navigation              pantallas.

  Estado y lógica         Hooks y servicios por   Gestión del estado de
                          dominio; una librería   la interfaz y casos de
                          de estado si resulta    uso.
                          necesaria               

  Persistencia local      SQLite                  Almacenamiento duradero
                                                  de tiendas, productos,
                                                  pedidos y metadatos.

  Almacenamiento seguro   Expo SecureStore o      Tokens y credenciales
                          equivalente compatible  de sesión.

  Comunicación            Fetch o Axios sobre     Consumo de la API REST.
                          HTTPS                   

  Backend                 NestJS con TypeScript   API, autenticación y
                                                  reglas de negocio.

  ORM                     Prisma                  Acceso tipado a la base
                                                  de datos.

  Base de datos central   PostgreSQL              Persistencia central
                                                  del negocio.

  Pruebas API             Postman o Thunder       Verificación de
                          Client                  contratos y
                                                  operaciones.

  Control de versiones    Git y GitHub            Código, documentación y
                                                  releases.

  Empaquetado             EAS Build o compilación Generación de APK
                          Android compatible      instalable.
  -----------------------------------------------------------------------

La tecnología definitiva deberá verificarse en una prueba inicial de
compilación. No se aceptará como entrega una aplicación que solo
funcione en Expo Go o conectada a un servidor de desarrollo. La APK debe
contener los recursos necesarios para iniciar su interfaz localmente.

## 11. Modelo de datos conceptual

El modelo se mantendrá deliberadamente acotado. Las entidades siguientes
describen el dominio mínimo; los campos definitivos y las relaciones se
concretarán al diseñar el esquema de base de datos.

  -----------------------------------------------------------------------
  Entidad                 Propósito               Datos principales
                                                  sugeridos
  ----------------------- ----------------------- -----------------------
  Usuario                 Personal autorizado del Identificador, nombre,
                          sistema                 correo o usuario,
                                                  estado y rol.

  Rol                     Permisos de acceso      Identificador, nombre y
                                                  permisos.

  Tienda                  Establecimiento cliente Identificador, nombre
                                                  comercial, dirección,
                                                  contacto y estado.

  Producto                Catálogo distribuido    Identificador, código,
                                                  nombre, descripción,
                                                  unidad, precio y
                                                  estado.

  Pedido                  Solicitud de productos  Identificador, tienda,
                          de una tienda           repartidor asignado,
                                                  fecha, estado y total.

  DetallePedido           Productos y cantidades  Identificador, pedido,
                          de un pedido            producto, cantidad y
                                                  precio registrado.

  Ruta / Asignación       Organización de visitas Identificador,
                          del repartidor          repartidor, fecha y
                                                  estado.

  Visita                  Resultado de la visita  Identificador, ruta,
                          a una tienda            tienda, pedido
                                                  relacionado, estado y
                                                  observación.

  Entrega                 Confirmación de entrega Identificador, pedido,
                                                  fecha, resultado y
                                                  usuario responsable.
  -----------------------------------------------------------------------

### 11.1 Datos locales adicionales

La base local deberá almacenar también información técnica para soportar
el modo offline:

-   Fecha y hora de descarga o actualización de cada conjunto de datos.
-   Fecha y hora de la última sincronización exitosa.
-   Identificador del usuario al que pertenecen los datos locales.
-   Versión o marca de actualización, si se utiliza para sincronización
    incremental.
-   Estado de las operaciones locales, si se implementa escritura
    offline.
-   Identificador único de operación para prevenir duplicados, si se
    incorpora una cola de sincronización.

Los datos de un usuario no deben quedar disponibles para otro usuario
después del cierre de sesión. Se deberá definir una política de limpieza
o aislamiento de la base local.

## 12. API y operaciones del sistema

El backend expondrá una API REST documentada. Los nombres siguientes son
rutas conceptuales, no contratos definitivos. Se deberán ajustar al
diseño real del backend.

  ------------------------------------------------------------------------
  Método                  Ruta propuesta           Uso
  ----------------------- ------------------------ -----------------------
  POST                    `/api/auth/login`        Autenticar al
                                                   repartidor.

  POST                    `/api/auth/logout`       Cerrar o invalidar
                                                   sesión, según el
                                                   mecanismo de
                                                   autenticación.

  GET                     `/api/auth/me`           Consultar el usuario
                                                   autenticado.

  GET                     `/api/stores`            Obtener tiendas
                                                   visibles para el
                                                   usuario.

  GET                     `/api/stores/:id`        Consultar el detalle de
                                                   una tienda.

  GET                     `/api/products`          Obtener catálogo de
                                                   productos.

  GET                     `/api/products/:id`      Consultar el detalle de
                                                   un producto.

  GET                     `/api/orders/assigned`   Consultar pedidos
                                                   asignados al
                                                   repartidor.

  GET                     `/api/orders/:id`        Consultar el detalle de
                                                   un pedido.

  GET                     `/api/routes/current`    Consultar ruta o
                                                   asignación vigente.

  POST                    `/api/deliveries`        Registrar el resultado
                                                   de una entrega.

  GET                     `/api/sync/changes`      Opcional: obtener
                                                   cambios desde una marca
                                                   de actualización.
  ------------------------------------------------------------------------

### 12.1 Reglas para las operaciones remotas

-   Las rutas protegidas requerirán autenticación.
-   El backend validará que el repartidor solo consulte información
    autorizada.
-   El backend será la autoridad final sobre el estado de pedidos y
    entregas.
-   Una respuesta de error, timeout o pérdida de conexión no equivale a
    una operación exitosa.
-   Las operaciones que modifican datos deberán validar estados
    permitidos y evitar duplicados.
-   Se recomienda que la API devuelva códigos HTTP y mensajes de error
    consistentes.
-   La documentación del contrato podrá generarse con OpenAPI/Swagger.
-   La aplicación no almacenará contraseñas en texto plano.

## 13. Estrategia Offline First

Esta sección es el núcleo técnico del proyecto y deberá recibir
prioridad durante el desarrollo.

### 13.1 Primera inicialización

En el primer uso con conexión:

1.  El usuario inicia sesión.
2.  El backend autentica y devuelve la sesión.
3.  La aplicación consulta el perfil y los datos asignados.
4.  Descarga tiendas, productos, pedidos, detalles y ruta.
5.  Guarda la información recibida en SQLite.
6.  Registra la fecha y hora de sincronización exitosa.
7.  La aplicación queda preparada para consultas posteriores sin
    conexión.

### 13.2 Uso sin Internet

Cuando el dispositivo no tenga conexión:

-   La aplicación debe iniciar y cargar sus recursos locales.
-   Debe conservar el acceso offline de acuerdo con la política de
    sesión definida.
-   Debe mostrar los datos descargados previamente.
-   Debe permitir navegar entre listados y detalles almacenados.
-   Debe informar que la información puede no estar actualizada.
-   Debe mostrar la última fecha de sincronización exitosa.
-   Debe deshabilitar o controlar las acciones que necesiten
    confirmación del servidor.
-   No debe borrar datos locales válidos por un error de red.

### 13.3 Diferenciar conectividad y disponibilidad del backend

Se deberán manejar al menos estos estados:

  -----------------------------------------------------------------------
  Estado                  Significado             Comportamiento
  ----------------------- ----------------------- -----------------------
  Online                  Hay conexión y el       Permitir consultas,
                          backend responde        actualizaciones y
                                                  operaciones
                                                  autorizadas.

  Offline                 El dispositivo no tiene Consultar base local y
                          acceso a Internet       bloquear confirmaciones
                                                  remotas.

  Backend no disponible   Hay Internet, pero el   Mantener consultas
                          servidor no responde o  locales e informar que
                          presenta errores        el servicio remoto no
                                                  está disponible.

  Sincronizando           Se está realizando una  Mostrar progreso sin
                          actualización           bloquear la consulta
                                                  local.

  Error de sincronización La actualización no     Conservar los datos
                          pudo completarse        anteriores y mostrar el
                                                  error.
  -----------------------------------------------------------------------

No se debe asumir que tener Internet significa que el backend está
funcionando.

### 13.4 Recuperación de conexión

Cuando vuelva la conexión:

1.  Detectar el restablecimiento de conectividad.
2.  Verificar que el backend responda.
3.  Solicitar información actualizada.
4.  Validar la respuesta.
5.  Actualizar SQLite mediante transacciones cuando corresponda.
6.  Conservar la versión anterior si la actualización falla.
7.  Actualizar la fecha y hora de última sincronización solo después de
    completar correctamente el proceso.
8.  Informar al usuario el resultado.

La sincronización podrá iniciarse automáticamente o mediante una acción
manual visible.

### 13.5 Escritura offline opcional

Si el equipo implementa registro de entregas sin conexión, deberá
utilizar una cola persistente:

-   Guardar la operación localmente con un identificador único.
-   Marcarla como `PENDIENTE`, no como confirmada.
-   Mostrar claramente que aún no fue recibida por el servidor.
-   Al recuperar la conexión, enviar la operación.
-   El backend deberá evitar procesar dos veces la misma operación.
-   Si el servidor confirma, cambiar el estado local a `SINCRONIZADA`.
-   Si falla, conservar la operación pendiente y registrar el motivo.
-   Si existe un conflicto de negocio, mostrarlo para revisión y no
    sobrescribir silenciosamente información.

Esta funcionalidad es opcional en el reto. No debe retrasar el
cumplimiento de la lectura offline obligatoria.

## 14. Seguridad y gestión de sesión

Se deberán aplicar las siguientes medidas:

-   Autenticación real contra el backend.
-   Almacenamiento seguro de tokens, no en texto plano ni dentro del
    código fuente.
-   Comunicación HTTPS cuando el backend esté desplegado públicamente.
-   Validación de permisos en el backend, no solo en la interfaz.
-   Separación de datos locales por usuario.
-   Limpieza o aislamiento de información privada al cerrar sesión.
-   No incluir claves privadas, contraseñas ni tokens reales en GitHub.
-   Proporcionar un `.env.example` sin secretos.
-   Evitar registrar tokens o información sensible en logs.
-   Definir qué puede consultar un usuario durante una sesión offline y
    cómo se revoca o expira su acceso.

La aplicación deberá equilibrar la autonomía offline con la seguridad:
el acceso local no debe convertirse en una vía para consultar
información de otro usuario.

## 15. Manejo de errores y degradación controlada

La aplicación deberá contemplar, como mínimo:

  -----------------------------------------------------------------------
  Escenario                           Respuesta esperada
  ----------------------------------- -----------------------------------
  No hay Internet                     Mostrar datos locales y estado
                                      offline.

  Backend caído                       Conservar datos locales y mostrar
                                      indisponibilidad del servidor.

  Timeout                             Cancelar o finalizar la espera y
                                      permitir seguir usando la
                                      información local.

  Error de autenticación              Informar que la sesión no es válida
                                      y aplicar la política de acceso
                                      definida.

  Respuesta incompleta o inválida     No reemplazar los datos locales
                                      válidos.

  Error al guardar en SQLite          Informar el problema y evitar
                                      indicar que la información quedó
                                      guardada.

  Entrega sin confirmación del        No marcarla como entregada; indicar
  backend                             que no fue confirmada.

  Error durante sincronización        Mantener los datos anteriores y
                                      permitir reintentar.

  Cierre de sesión                    Invalidar credenciales y proteger
                                      datos asociados a la cuenta.
  -----------------------------------------------------------------------

## 16. Plan de pruebas y evidencias

Se deben ejecutar las diez pruebas de supervivencia del reto. La tabla
las adapta al sistema de distribución.

  -------------------------------------------------------------------------
  ID                Prueba            Procedimiento       Resultado
                                                          esperado /
                                                          evidencia
  ----------------- ----------------- ------------------- -----------------
  P01               Instalación APK   Instalar la APK en  La aplicación se
                                      un Android sin      instala y abre
                                      abrir el proyecto   correctamente.
                                      desde un IDE.       Captura o video.

  P02               Autenticación y   Iniciar sesión y    Se visualizan
                    datos reales      consultar tiendas,  datos procedentes
                                      productos y pedidos de la API.
                                      desde el backend.   Evidencia de API
                                                          y aplicación.

  P03               Pérdida de        Activar modo avión  La aplicación
                    conectividad      y verificar que     reconoce la
                                      Wi-Fi y datos       pérdida de
                                      móviles estén       conectividad.
                                      desactivados.       

  P04               Reinicio offline  Cerrar              La interfaz
                                      completamente la    inicia sin
                                      aplicación y volver depender del
                                      a abrirla sin       servidor.
                                      conexión.           

  P05               Consulta offline  Abrir ruta,         Listados y
                                      tiendas, productos  detalles siguen
                                      y pedidos           disponibles desde
                                      previamente         SQLite.
                                      descargados.        

  P06               Operación remota  Intentar confirmar  No se informa
                    offline           una entrega sin     éxito; se explica
                                      conexión.           que requiere
                                                          confirmación del
                                                          servidor.

  P07               Reconexión        Recuperar Internet  Se recupera
                                      y ejecutar          comunicación y se
                                      actualización.      actualiza la base
                                                          local.

  P08               Cambio remoto     Modificar un dato   El cambio aparece
                                      de prueba en el     en la aplicación
                                      backend y           y en SQLite.
                                      actualizar desde la 
                                      app.                

  P09               Backend no        Mantener Internet   Los datos locales
                    disponible        activo y detener el siguen
                                      backend o simular   disponibles y se
                                      su                  informa el fallo
                                      indisponibilidad.   remoto.

  P10               Recuperación del  Reactivar el        La aplicación
                    backend           backend y volver a  recupera
                                      actualizar.         comunicación sin
                                                          reinstalarse.
  -------------------------------------------------------------------------

### 16.1 Evidencias que conviene guardar

-   Captura de la aplicación instalada en Android.
-   Captura de inicio de sesión exitoso.
-   Capturas de pedidos y tiendas obtenidos desde la API.
-   Evidencia de registros en SQLite.
-   Video de navegación en modo avión.
-   Evidencia de cierre completo y reapertura offline.
-   Captura del intento de confirmar una entrega sin conexión.
-   Evidencia de actualización después de modificar un dato remoto.
-   Evidencia de backend detenido mientras Internet permanece activo.
-   Evidencia de recuperación del backend.
-   Registro de fecha y hora de última sincronización.

## 17. Plan de desarrollo por etapas

El trabajo se organizará por entregas incrementales. No se debe empezar
por funciones opcionales antes de asegurar la compilación y la
persistencia offline.

### Etapa 1. Definición y diseño

-   [ ] Confirmar nombre del proyecto y alcance.
-   [ ] Definir integrantes y responsabilidades.
-   [ ] Definir roles y permisos.
-   [ ] Diseñar flujo de navegación.
-   [ ] Elaborar wireframes de las pantallas.
-   [ ] Definir modelo de datos conceptual.
-   [ ] Definir contratos iniciales de la API.
-   [ ] Elaborar diagrama de arquitectura.

**Resultado:** documentación inicial, alcance acordado y diseño
validado.

### Etapa 2. Preparación técnica

-   [ ] Crear repositorio GitHub.
-   [ ] Crear proyecto móvil.
-   [ ] Crear o configurar backend.
-   [ ] Configurar base de datos central.
-   [ ] Configurar persistencia SQLite en el móvil.
-   [ ] Configurar almacenamiento seguro de sesión.
-   [ ] Configurar variables de entorno y `.env.example`.
-   [ ] Verificar una primera compilación Android instalable.

**Resultado:** estructura técnica ejecutable y primera APK de prueba.

### Etapa 3. Backend y autenticación

-   [ ] Implementar usuarios y roles.
-   [ ] Implementar autenticación.
-   [ ] Implementar tiendas.
-   [ ] Implementar productos.
-   [ ] Implementar pedidos y detalles.
-   [ ] Implementar asignaciones o rutas.
-   [ ] Implementar registro de entregas.
-   [ ] Documentar API.
-   [ ] Probar endpoints con Postman o Thunder Client.

**Resultado:** backend funcional con datos reales y contratos
comprobados.

### Etapa 4. Aplicación móvil online

-   [ ] Implementar navegación.
-   [ ] Implementar inicio de sesión.
-   [ ] Implementar resumen.
-   [ ] Implementar tiendas y detalles.
-   [ ] Implementar productos y detalles.
-   [ ] Implementar pedidos y detalles.
-   [ ] Implementar ruta.
-   [ ] Implementar registro de resultado de entrega con confirmación
    remota.
-   [ ] Manejar estados de carga y errores.

**Resultado:** aplicación móvil funcional con integración real al
backend.

### Etapa 5. Persistencia y lectura offline

-   [ ] Crear tablas locales.
-   [ ] Guardar los datos descargados desde la API.
-   [ ] Implementar repositorios local/remoto.
-   [ ] Implementar lectura local primero.
-   [ ] Implementar consulta offline de listados.
-   [ ] Implementar consulta offline de detalles.
-   [ ] Persistir metadatos de actualización.
-   [ ] Implementar inicio offline después de la primera inicialización.
-   [ ] Verificar persistencia tras cerrar y abrir la aplicación.

**Resultado:** cumplimiento de los niveles obligatorios de interfaz y
lectura offline.

### Etapa 6. Sincronización y resiliencia

-   [ ] Detectar conectividad.
-   [ ] Diferenciar pérdida de Internet y backend caído.
-   [ ] Implementar actualización manual.
-   [ ] Evaluar actualización automática al recuperar conexión.
-   [ ] Mostrar última sincronización exitosa.
-   [ ] Controlar timeouts y respuestas inválidas.
-   [ ] Conservar datos locales ante fallos.
-   [ ] Evitar confirmar operaciones no aceptadas por el servidor.
-   [ ] Si el tiempo lo permite, implementar cola persistente de
    entregas pendientes.

**Resultado:** recuperación controlada y comportamiento resiliente.

### Etapa 7. Pruebas y compilación final

-   [ ] Ejecutar P01 a P10.
-   [ ] Corregir fallos encontrados.
-   [ ] Verificar seguridad de sesión y cierre de sesión.
-   [ ] Verificar que no existan secretos en el repositorio.
-   [ ] Generar APK final.
-   [ ] Instalar APK en un dispositivo real.
-   [ ] Registrar evidencias.
-   [ ] Preparar versión etiquetada para GitHub Releases.

**Resultado:** APK final probada y evidencias de cumplimiento.

### Etapa 8. Documentación y defensa

-   [ ] Completar README.
-   [ ] Publicar diagramas.
-   [ ] Documentar instalación y compilación.
-   [ ] Documentar API y variables de entorno.
-   [ ] Documentar estrategia offline.
-   [ ] Documentar pruebas.
-   [ ] Preparar video de 5 a 8 minutos con participación de todos los
    integrantes.
-   [ ] Crear PDF único para el aula virtual.
-   [ ] Verificar todos los enlaces en navegación privada.

**Resultado:** entrega académica completa.

## 18. Organización sugerida del repositorio

``` text
ruta-stock/
├── mobile/
│   ├── app/
│   ├── src/
│   │   ├── components/
│   │   ├── features/
│   │   │   ├── auth/
│   │   │   ├── stores/
│   │   │   ├── products/
│   │   │   ├── orders/
│   │   │   ├── routes/
│   │   │   └── deliveries/
│   │   ├── database/
│   │   ├── repositories/
│   │   ├── services/
│   │   ├── sync/
│   │   ├── hooks/
│   │   └── types/
│   └── README.md
├── backend/
│   ├── src/
│   ├── prisma/
│   └── README.md
├── docs/
│   ├── CONTEXT.md
│   ├── arquitectura.md
│   ├── modelo-datos.md
│   ├── api.md
│   ├── estrategia-offline.md
│   └── pruebas.md
├── evidence/
│   ├── screenshots/
│   └── test-results/
├── .env.example
├── .gitignore
└── README.md
```

La estructura es referencial. Puede cambiar según la tecnología y la
organización del equipo, pero el repositorio deberá incluir el código
fuente completo, documentación, configuración de ejemplo, evidencias y
APK.

## 19. Entregables obligatorios

### 19.1 Repositorio público de GitHub

Deberá contener:

-   Código fuente completo de la aplicación móvil.
-   Código fuente del backend o enlace público al repositorio del
    servicio reutilizado.
-   Archivos de configuración y dependencias.
-   `.env.example` sin credenciales reales.
-   APK funcional, preferentemente publicada en GitHub Releases.
-   Diagramas de arquitectura.
-   Evidencias de las pruebas.
-   README con instrucciones de instalación, ejecución y compilación.

### 19.2 Video de demostración

Duración: **5 a 8 minutos**. Todos los integrantes deberán participar.

El video deberá mostrar:

1.  Propósito de la aplicación.
2.  Tecnologías seleccionadas.
3.  Arquitectura.
4.  APK instalada en Android.
5.  Inicio de sesión y consumo de API real.
6.  Persistencia local.
7.  Activación del modo avión.
8.  Cierre completo y reapertura offline.
9.  Consulta de pedidos y tiendas almacenados.
10. Operación que requiere confirmación remota.
11. Recuperación de conexión y sincronización.
12. Backend detenido con Internet activo.
13. Recuperación del backend.
14. Conclusiones y dificultades.

### 19.3 PDF para el aula virtual

Se entregará un único PDF que contenga:

-   Identificación de la asignatura.
-   Nombre del proyecto.
-   Integrantes.
-   Tecnología seleccionada.
-   Breve descripción.
-   URL pública del repositorio.
-   URL de descarga de la APK.
-   URL del video.
-   Enlaces a ejecutables adicionales, si existen.

Nombre sugerido: `GrupoXX_BeyondTheBrowser.pdf`.

Todos los enlaces deberán comprobarse en una ventana privada o desde un
dispositivo sin sesión iniciada.

## 20. Criterios de evaluación y prioridades

La ponderación establecida por el reto es:

  Criterio                                             Ponderación Prioridad de trabajo
  -------------------------------------------------- ------------- ----------------------
  Desarrollo móvil, compilación e instalación APK              20% Muy alta
  Funcionamiento y navegación offline                          25% Crítica
  Persistencia local y actualización                           20% Crítica
  Arquitectura, autenticación e integración remota             15% Muy alta
  Resiliencia, gestión de fallos y recuperación                10% Alta
  Experiencia de usuario y organización                         5% Media
  Documentación, repositorio y defensa                          5% Alta

La lectura offline y la persistencia representan una parte importante de
la evaluación. Por ello, deben implementarse y probarse desde etapas
tempranas, no dejarse para el final.

## 21. Riesgos del proyecto y medidas preventivas

  -----------------------------------------------------------------------
  Riesgo                  Consecuencia            Medida preventiva
  ----------------------- ----------------------- -----------------------
  Dejar el modo offline   La aplicación puede     Implementar SQLite y
  para el final           funcionar solo online.  repositorios desde el
                                                  inicio.

  Depender de Expo Go     La entrega no será una  Generar APK de prueba
                          APK autónoma.           en las primeras etapas.

  Usar datos mock como si No se demuestra         Usar API real y
  fueran reales           integración con         conservar evidencias de
                          backend.                las respuestas.

  Guardar solo en memoria Se pierden datos al     Utilizar almacenamiento
                          cerrar la app.          persistente.

  Mezclar UI y llamadas   Dificulta pruebas y     Separar pantallas,
  HTTP                    mantenimiento.          casos de uso,
                                                  repositorios y fuentes
                                                  de datos.

  Marcar entregas sin     Se producen             Estados explícitos y
  confirmación            inconsistencias de      confirmación del
                          negocio.                backend.

  No diferenciar Internet Se detectan mal los     Verificar conectividad
  y backend               fallos distribuidos.    y disponibilidad del
                                                  servicio por separado.

  No proteger datos por   Exposición de           Aislamiento de datos y
  usuario                 información privada.    limpieza segura al
                                                  cerrar sesión.

  Agregar demasiadas      No se terminan los      Priorizar RF01--RF12 y
  funciones               requisitos esenciales.  P01--P10.
  -----------------------------------------------------------------------

## 22. Definición de terminado

El proyecto se considerará listo para entrega cuando se cumpla todo lo
siguiente:

-   [ ] Existe una APK instalable que inicia sin IDE ni servidor de
    desarrollo.
-   [ ] La aplicación cuenta con al menos cinco pantallas funcionales.
-   [ ] La autenticación está integrada con el backend.
-   [ ] Se consultan datos reales mediante una API.
-   [ ] Existe al menos una operación que modifica información del
    servidor.
-   [ ] Los datos remotos se guardan de forma persistente en el
    dispositivo.
-   [ ] La aplicación puede cerrarse completamente y reabrirse sin
    Internet.
-   [ ] Se pueden consultar listados y detalles offline.
-   [ ] Se informa el estado de conectividad y disponibilidad del
    backend.
-   [ ] Se puede actualizar la información al recuperar comunicación.
-   [ ] Se muestra la última actualización exitosa.
-   [ ] No se informa éxito de operaciones no confirmadas.
-   [ ] El cierre de sesión protege los datos de otros usuarios.
-   [ ] Se ejecutaron y documentaron las pruebas P01--P10.
-   [ ] El repositorio público contiene código, documentación y APK.
-   [ ] El video cumple duración y contenido requeridos.
-   [ ] El PDF de entrega contiene enlaces públicos verificados.

## 23. Decisiones pendientes del equipo

Antes de comenzar la implementación se deberán confirmar:

1.  Nombre definitivo de la aplicación.
2.  Integrantes y distribución de responsabilidades.
3.  Tecnología final del cliente móvil.
4.  Tecnología y ubicación del backend.
5.  Si se reutilizará algún backend previo o se desarrollará uno nuevo.
6.  Si la primera versión manejará una sola empresa distribuidora.
7.  Si la escritura offline se implementará como funcionalidad
    adicional.
8.  Dispositivo Android disponible para pruebas.
9.  Estrategia de despliegue y acceso público al backend durante la
    demostración.

Estas decisiones no deben ampliar el alcance sin justificación. La
prioridad es entregar una aplicación móvil real, instalable, con
integración backend y lectura offline demostrable.

------------------------------------------------------------------------

## 24. Referencia principal

Este documento se elabora tomando como base el archivo
**Reto_Beyond_The_Browser.md**, especialmente sus apartados de
tecnologías permitidas, requisitos funcionales y no funcionales,
arquitectura de referencia, restricciones, pruebas de supervivencia,
repositorio, video, entrega y evaluación.

La propuesta de distribución de productos a tiendas, sus actores,
pantallas, entidades, rutas API y decisiones de implementación
constituyen la contextualización del equipo para aplicar esos requisitos
al modelo de negocio seleccionado.

**Principio central del proyecto:** el repartidor debe poder seguir
consultando la información que ya recibió, aunque pierda Internet o el
backend deje de responder. La aplicación debe reconocer sus límites,
conservar los datos locales y recuperar la comunicación sin presentar
operaciones no confirmadas como exitosas.
