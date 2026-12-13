# Raíces: arquitectura y estado del proyecto

Versión 1.9.0 para Windows y Android, 13 de diciembre de 2026.

## Visión general

Aplicación local de genealogía, en español e inglés, con una única base de interfaz React y TypeScript. Vite genera `dist/`; Electron utiliza esa compilación en Windows y Capacitor la integra en Android. No hay servidor, cuentas, API de negocio ni sincronización entre dispositivos. Cada instalación conserva una colección de árboles en IndexedDB, con un único árbol abierto. Los ZIP permiten trasladarlos y conservar copias independientes.

## Estilos del árbol

`FamilyTree.viewMode` conserva el estilo en la colección y en las copias ZIP. `viewModes` en `src/model.ts` define las opciones que comparten el selector y la validación. Al abrir un árbol sin estilo se usa Moderno. El valor `parchment` se admite desde 1.9.0 y `constellation` desde 1.8.0. Para enviar una copia a una de esas versiones se puede elegir otro estilo antes de exportar.

`src/treeThemes.css` y los SVG locales de `src/art/` definen el acabado de Clásico, Pergamino y Constelación. Las fichas mantienen un tamaño de 208 × 104 en ambos ejes. `src/graphAppearance.tsx` asigna colores por familia y redondea las ramas clásicas sin desplazar sus bifurcaciones. El encuadre reserva espacio para los controles según el alto real de la barra. El color de una familia se conserva en su vista ampliada.

## Orientación del árbol

`FamilyTree.orientation` guarda la vista activa. La vista vertical conserva `Person.layoutPosition` y la compatibilidad con `layoutOffset`. La vista horizontal usa `Person.horizontalLayoutPosition`. Los árboles de versiones anteriores se abren en vertical. Los campos nuevos son opcionales y forman parte de la colección local y del manifiesto ZIP.

`layoutAxes.ts` proyecta coordenadas sobre los ejes comunes de colocación y enrutamiento. En horizontal, el cálculo intercambia las dimensiones de las fichas y se presentan las rutas proyectadas a pantalla. Las fichas conservan sus dimensiones y el texto se lee en su posición habitual. Al arrastrar se fija el eje generacional. Las altas y las copias de selecciones calculan ambas distribuciones, y restablecer elimina las posiciones manuales de la vista activa.

## Idiomas (1.6.0)

`src/i18n.ts` mantiene un almacén reactivo suscrito mediante `useSyncExternalStore`. La preferencia se guarda en localStorage (`raices-language`), separada de IndexedDB y de las copias familiares; inicialmente se deduce del idioma del dispositivo, con español como alternativa. `src/locales/en.json` contiene las traducciones inglesas usando mensajes originales en español como claves. Las interpolaciones numéricas sustituyen únicamente parámetros, sin traducir los datos del usuario. El idioma del documento, su título, la ordenación de personas y los meses siguen la selección.

El selector está en la barra superior de Windows y Android. Los componentes personalizados de React Flow se suscriben también al idioma para actualizar etiquetas aunque estén memorizados. Cambiarlo no vuelve a generar posiciones, no crea entradas en el historial y no modifica el esquema de árboles ni de ZIP. Los registros guardados, incluida la familia ficticia, conservan su contenido original.

## Mapa de módulos

| Área               | Archivos principales                                           | Responsabilidad                                                                                   |
| ------------------ | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Arranque           | `src/main.tsx`                                                 | Monta React en modo estricto y carga los estilos.                                                 |
| Aplicación         | `src/App.tsx`                                                  | Estado del árbol, navegación, búsqueda, importación, exportación, historial y guardado.           |
| Fichas             | `src/PersonEditor.tsx`, `src/components.tsx`                   | Datos, parentescos, recuerdos, fechas parciales y diálogos accesibles.                            |
| Modelo             | `src/model.ts`, `src/familyActions.ts`                         | Entidades, creación de familiares e invariantes de integridad.                                    |
| Distribución       | `src/layout.ts`, `src/placement.ts`                            | Dagre, agrupación de parejas, generaciones y preferencias antiguas.                               |
| Colocación estable | `src/arrangement.ts`                                           | Captura posiciones, busca huecos para nuevas personas y mueve grupos sin desplazar a terceros.    |
| Conexiones         | `src/routing.ts`, `src/dragPreview.ts`                         | Carriles por familia, uniones, rutas exteriores y conexiones durante el arrastre.                 |
| Lienzo             | `src/TreeCanvas.tsx`, `src/graphAppearance.tsx`                | React Flow, selección múltiple, arrastre, estilos, minimapa y vistas por familia.                 |
| Persistencia       | `src/storage.ts`                                               | IndexedDB mediante `idb`; base `raices-local` versión 2, árboles por ID, índice y puntero activo. |
| Colección y copias | `src/CollectionDialog.tsx`, `src/selection.ts`                 | Abrir árboles, guardar selecciones independientes, exportarlas o añadirlas a otro árbol.          |
| Intercambio        | `src/import.ts`, `src/backup.ts`, `src/photos.ts`              | Excel/CSV, ZIP y reducción de fotografías.                                                        |
| Presentación       | `src/styles.css`, `src/demo.ts`, `public/`                     | Diseño adaptable, familia ficticia, iconos y plantilla CSV.                                       |
| Windows            | `electron/main.cjs`, configuración `build` de `package.json`   | Ventana aislada, carga de archivos locales y empaquetado portable.                                |
| Android            | `capacitor.config.ts`, `android/`, `scripts/build-android.mjs` | WebView y plugins nativos para exportar/compartir ZIP.                                            |

## Modelo y reglas de negocio

- `FamilyTree`: metadatos, listas de personas y parejas, estilo opcional y `schemaVersion: 1`.
- `Person`: identificador estable, nombre y apellidos, apodo, género, fechas parciales, lugares, profesión, estudios, recuerdos, fotografía y campos adicionales. `parents` contiene hasta dos IDs.
- `Partnership`: dos personas, estado de matrimonio/pareja/separación, fecha y notas. Los hijos no dependen de una pareja: sus progenitores están en la propia ficha.
- `FamilyDate`: día, mes y año opcionales; admite fechas incompletas.
- `layoutPosition`: coordenadas absolutas opcionales. `layoutOffset` conserva compatibilidad con las preferencias horizontales antiguas.
- Una familia visual agrupa a quienes comparten exactamente el mismo conjunto de progenitores. Sus etiquetas F1/F2 se calculan al dibujar; no son entidades persistidas.

`validateTree` se ejecuta al cargar, importar y confirmar cambios. Rechaza IDs repetidos, referencias ausentes, más de dos progenitores, ciclos de ascendencia, parejas duplicadas o consigo mismas, uniones con ascendientes directos y fechas imposibles. La comprobación de ciclos utiliza el algoritmo de Kahn.

## Flujo de cambios

1. La interfaz produce un árbol nuevo mediante actualizaciones inmutables.
2. `App.commit` valida el resultado y conserva el estado anterior en un historial de hasta 20 cambios de sesión.
3. React actualiza las vistas y un efecto programa el guardado tras 200 ms.
4. Una cola de promesas serializa las escrituras a IndexedDB y una revisión evita mostrar estados de guardado obsoletos.
5. Los errores de almacenamiento se muestran en la interfaz; el usuario puede reintentar o exportar su árbol.

Deshacer recupera instantáneas completas y no sobrevive al cierre. Cada edición de texto cuenta como un cambio; un arrastre de grupo es un único cambio. El árbol, sus posiciones y su estilo se guardan juntos. Los filtros, la selección múltiple, la cámara y el minimapa son estado temporal.

## Colección local y migración de almacenamiento

La versión 2 de IndexedDB conserva los árboles en `trees`, bajo claves `tree:<id>`, y el ID activo en `current`. `tree-index` contiene resúmenes sin fotografías para listar la colección. El árbol, su resumen y el puntero activo se escriben en una transacción. Guardar una selección o modificar un árbol inactivo utiliza `saveTree(tree, false)` y no cambia el puntero.

La migración de la versión 1 valida el árbol antiguo de `trees/current` y lo convierte al nuevo formato dentro de la transacción de actualización. Si falla, IndexedDB revierte esa migración. Al abrir la colección o cambiar de árbol se espera a guardar el árbol actual. El cambio explícito de árbol limpia el historial de sesión.

`deleteStoredTree` elimina en una transacción el árbol y su resumen, y actualiza el puntero activo si es necesario. El último árbol se sustituye por uno vacío. La interfaz exige confirmación y ofrece exportar un ZIP. La cola de guardado y un conjunto de IDs eliminados impiden que una escritura diferida o Deshacer vuelvan a guardar el árbol borrado; una restauración ZIP explícita permite recuperarlo.

## Interacción Android

`src/haptics.ts` detecta Android, instala un único controlador para los botones y proporciona la función que utiliza el lienzo al seleccionar una ficha. Agrupa activaciones separadas por menos de 70 ms y absorbe fallos del dispositivo. `InterfaceHapticsPlugin.java`, registrado antes de crear el puente en `MainActivity`, utiliza el motor nativo mediante `VibratorManager` en Android 12+ o `Vibrator` en versiones anteriores. El manifiesto declara `VIBRATE`.

La corrección 1.5.1 reemplaza `View.performHapticFeedback(CLOCK_TICK)`, que no produjo vibración en el Galaxy S23 del usuario, por un pulso de 20 ms y amplitud 80/255 cuando hay control de amplitud; sin él utiliza 12 ms a la amplitud predeterminada. Android 13+ recibe `VibrationAttributes.USAGE_TOUCH` para aplicar las preferencias táctiles del sistema; las versiones anteriores usan atributos de sonificación y comprueban `HAPTIC_FEEDBACK_ENABLED`. Se contemplan las APIs de Android 7.0 en adelante. No hay un botón de prueba ni controles nuevos. Referencia de compatibilidad y preferencias: [APIs hápticas de Android](https://developer.android.com/develop/ui/views/haptics/haptics-apis).

La raíz HTML identifica plataforma y orientación física mediante Screen Orientation. Las reglas de Android vertical compactan la cabecera y ordenan la barra de estadísticas/búsqueda debajo del lienzo. Sus resultados se abren hacia arriba. La orientación física evita cambiar la distribución cuando el teclado reduce la altura de la vista.

`treeFromSelection` crea un ID de árbol nuevo, copia las personas seleccionadas y conserva únicamente sus relaciones internas. Captura las posiciones antes de filtrar y clona los datos para mantener independientes las copias. `addSelectionToTree` rechaza IDs repetidos y coloca el grupo a la derecha de las fichas de destino, conservando sus coordenadas. Estas operaciones no modifican el árbol de origen.

## Distribución y mejoras de la versión 1.3.0

Los árboles antiguos se organizan mediante Dagre. Las parejas se agrupan cuando es compatible con la ascendencia. `placement.ts` aplica las preferencias horizontales antiguas y el enrutador asigna carriles entre generaciones y rutas exteriores para enlaces largos.

Al añadir una persona, `arrangement.ts` captura las coordenadas que ya se estaban dibujando y encuentra un hueco libre en la fila correspondiente, próximo al familiar de referencia. Si hay que añadir una generación superior o inferior, la nueva fila se crea sin desplazar las existentes. Las siguientes adiciones reutilizan esas posiciones exactas.

El movimiento individual y de grupo conserva la coordenada vertical. Un grupo comparte un único desplazamiento horizontal; la búsqueda de huecos se realiza para todo el conjunto y frente al árbol completo, incluso cuando se está viendo una sola familia. No se empujan las fichas ajenas. Las rutas se ajustan a los espacios entre filas sin modificar sus posiciones.

Las vistas compactas utilizan una proyección temporal: guardan el origen compacto y el origen del árbol completo, y trasladan el mismo desplazamiento a ambos. Así se puede operar en móvil sin almacenar las coordenadas de esa vista alternativa en el árbol principal.

## Funcionalidades disponibles

- Crear, renombrar y sustituir árboles; editar o eliminar personas y deshacer cambios.
- Añadir hijos, progenitores, hermanos, cónyuges y parejas; vincular fichas existentes y editar las uniones.
- Buscar por nombre, apodo, ID o lugar de nacimiento, sin distinguir tildes.
- Explorar el diagrama completo, una rama o una familia; consultar listas de personas y tarjetas de recuerdos.
- La rama personal incluye ascendientes, descendientes, hermanos (también medio hermanos con un progenitor conocido en común) y parejas. `model.branchOf` calcula el filtro sin modificar el árbol ni extender la descendencia a sobrinos.
- Zoom, desplazamiento, minimapa, selección con Ctrl/Cmd, recuadro con Mayús, modo táctil y movimiento de grupos.
- Estilos Moderno, Clásico, Pergamino, Constelación y Minimalista con restablecimiento explícito de la distribución automática.
- Importar `.xlsx`, `.xls` y CSV, con cabeceras en español/inglés, campos adicionales y fichas pendientes para referencias sin registro.
- Revisar una importación antes de sustituir o combinar. La combinación rechaza IDs repetidos y no resuelve conflictos automáticamente.
- Exportar/restaurar ZIP con fotografías, relaciones, estilo y posiciones; compartir mediante el sistema en Android.

## Límites y puntos para siguientes desarrollos

- Un solo árbol abierto por instalación, con colección local. No hay colaboración, servidor ni sincronización automática. Las copias ZIP se exportan por árbol, no como una colección completa.
- No hay importación/exportación GEDCOM, impresión del diagrama ni exportación gráfica a PDF/imagen.
- La ficha incluye una fotografía y un campo de recuerdos; no hay galería de adjuntos ni registro separado de fuentes documentales.
- La aplicación guarda el árbol completo, incluidas fotografías codificadas, y retiene instantáneas en memoria. Antes de ampliar los límites conviene medir memoria y tiempos con árboles grandes y muchas imágenes.
- El límite de 10.000 personas es una validación de entrada; no demuestra un rendimiento interactivo adecuado con 10.000 fichas.
- `App.tsx` concentra gran parte de la coordinación y `TreeCanvas.tsx` la interacción gráfica. Conviene extraer operaciones del árbol e historial a funciones/hooks antes de añadir muchos flujos.
- Si se cambia el modelo, hay que mantener la compatibilidad del ZIP, el almacenamiento local y las preferencias antiguas. Existe una migración de IndexedDB 1 a 2; el formato del árbol y del ZIP sigue en versión 1.
- Las versiones se declaran en `package.json`, `package-lock.json` y `android/app/build.gradle`; deben actualizarse juntas.
- Android utiliza firma de desarrollo. Falta validar en dispositivo físico el selector nativo para guardar/compartir; Chrome táctil no cubre esa integración.
- El repositorio está inicializado sin commits y los fuentes aparecen sin seguimiento. No se ha creado ningún commit durante esta revisión.

## Verificación

La suite de Vitest incluye modelo, fechas, importación, copias ZIP, generaciones, rutas, compatibilidad antigua, colocación estable, inserciones repetidas, grupos, colisiones y conexiones durante el arrastre. Los scripts Playwright comprueban recorridos de escritorio, móvil y Electron usando almacenes de prueba independientes.

Los comandos y requisitos están en `README.md`. `VALIDACION.md` recoge los resultados de cada versión y sus límites. `.private/`, `.runtime/`, `test-results/`, `dist/` y `release/` están excluidos de Git. Los datos del Excel privado no forman parte de la familia de ejemplo ni de los paquetes de distribución.
