# Versión 1.9.0 — Pergamino

13 de diciembre de 2026. El selector incorpora Pergamino en español y Parchment en inglés. Las fichas mantienen sus dimensiones y sus puntos de conexión.

- Las 60 pruebas unitarias han pasado en el proyecto completo. Las pruebas de ZIP incluyen el nuevo estilo y las dos distribuciones.
- `npm run test:styles` comprueba los cinco estilos, las coordenadas de las dos orientaciones, la selección en grupo, el filtro familiar, la persistencia tras recargar y la restauración de un ZIP de Pergamino en una vista móvil en inglés con una imagen de prueba y apellidos largos.
- Las pruebas de orientación, colocación en grupo y traducción han pasado. Se han revisado capturas de la familia ficticia en ambas orientaciones y con una familia ampliada.
- La interfaz Android se ha comprobado en simulación. El APK tiene código de versión 11, firma v2 válida y el mismo certificado que la versión 1.8.0.
- En el código de Windows para GitHub han pasado 58 pruebas. Las dos que requieren el libro privado de referencia se omiten en esta copia. Los 12 archivos de la interfaz compilada coinciden byte a byte con los del paquete de Electron y el APK.
- Se ha probado la aplicación de Windows empaquetada con un perfil temporal. Se han verificado Pergamino, el cambio de idioma, los hermanos en la rama, la selección y el desplazamiento en grupo, la colección, el guardado local, la exportación ZIP y el aislamiento de Electron.
- La prueba de interfaz ha pasado con y sin el libro de referencia. Se ha comprobado la recuperación de una fotografía y sus notas al importar una copia ZIP en una vista móvil independiente.

# Versión 1.8.0 — estilos del árbol

13 de diciembre de 2026. Se renueva Clásico y se incorpora Constelación. El selector mantiene Moderno como opción inicial y permite volver a Minimalista.

- Las 59 pruebas unitarias han pasado. Incluyen los cuatro estilos en ZIP, las dos distribuciones y la continuidad de las ramas en las bifurcaciones. La prueba de inserciones repetidas calcula las posiciones una vez tras cada alta y mantiene la comparación de todas las personas.
- `npm run test:styles` comprueba ambas orientaciones, la conservación de coordenadas y selección al cambiar de estilo, el encuadre tras recargar, el filtro familiar y la restauración de una copia de escritorio en una interfaz móvil en inglés con una imagen de prueba y apellidos largos.
- Han pasado las pruebas de orientación, altas, arrastre individual y en grupo, exploración de ramas, traducción e interfaz Android en vertical. Las pruebas móviles utilizan un navegador con el entorno Android simulado.
- La firma APK v2 es válida. El paquete `app.raices.family` tiene código de versión 10 y conserva el certificado de 1.7.0. Los 11 archivos de la interfaz compilada coinciden byte a byte con los del APK y el paquete de Electron.
- El ejecutable de Windows en `win-unpacked` se ha probado con un perfil independiente. Se han verificado el cambio de estilos e idiomas, la selección en grupo, la colección, el guardado local, la exportación ZIP y el aislamiento de Electron. La prueba web ha comprobado además la recuperación de una fotografía y sus notas en la vista móvil.

# Versión 1.7.0 — orientación del árbol

30 de noviembre de 2026. La vista horizontal coloca las generaciones de izquierda a derecha y enlaza verticalmente a las parejas de una misma generación. Cada árbol conserva las posiciones de ambas vistas y la orientación activa.

- 53 pruebas unitarias correctas. Comprueban las conexiones, el movimiento dentro de la generación, la colocación de nuevos familiares, la copia de selecciones y la restauración de ambas distribuciones desde ZIP.
- `npm run test:orientation` verifica el selector y el arrastre con ratón, la restauración de posiciones al alternar y recargar, el restablecimiento por separado y la interfaz vertical de Android simulada en inglés.
- Las pruebas de colocación estable, selección múltiple, colección, eliminación y diseño vertical de Android se ejecutan con datos de prueba aislados.
- Binarios 1.7.0 generados. El contenido de la interfaz empaquetada coincide con la compilación probada. La prueba de escritorio empaquetado confirma el guardado local, la colección y la exportación ZIP. El APK tiene código de versión 9 y conserva el certificado de la versión 1.6.0. Las pruebas de la interfaz móvil se realizaron en simulación.

# Versión 1.6.0 — español e inglés

4 de noviembre de 2026. Interfaz compartida de Windows y Android con selección persistente de español e inglés. No se cambia el esquema de árboles ni el formato de copias ZIP. El entregable de Windows se prepara para el repositorio Rukavo/raices con documentación en ambos idiomas y el ejecutable separado del código fuente.

Comprobaciones de esta versión:

- 50 pruebas unitarias correctas en siete archivos, incluidas preferencias de idioma, interpolación de datos, fechas y validaciones.
- TypeScript y compilación Vite de producción correctos.
- Prueba de idioma en escritorio y Android vertical simulado: selección automática, cambio en ambos sentidos, persistencia después de recargar, formularios, ayuda, colección y errores de importación. Se comparan IndexedDB y las coordenadas antes y después de cambiar el idioma: iguales. Los recuerdos conservan su contenido original.
- Regresión correcta de altas con posiciones estables, grupos y Deshacer, ZIP, colección, eliminación, ramas con hermanos, estilos y arrastre con ratón y tacto.
- Prueba completa de interfaz con hoja privada de referencia: importación de 77 registros, copia ZIP entre contextos independientes, fotografía, recuerdos y guardado. Los archivos privados no se distribuyen.
- Portable Windows 1.6.0 generado (114.459.577 bytes); APK Android 1.6.0 generado (4.709.517 bytes), applicationId `app.raices.family`, versionCode 8.
- Firma v2 del APK verificada, con el mismo certificado de las versiones anteriores. Confirmado `android.permission.VIBRATE`. La prueba de idioma en Android se realiza con puente nativo simulado; la percepción física de la vibración sigue pendiente de comprobación en el teléfono.
- Aplicación Windows empaquetada: selector inglés/español y persistencia después de recargar; ramas con hermanos; selección y arrastre de grupos; guardar selecciones y cambiar de árbol; edición persistente; descarga/restauración ZIP; eliminación confirmada; aislamiento de contexto y sandbox activados. Se utiliza un perfil temporal independiente.
- Copia limpia del entregable Windows: `npm ci --ignore-scripts`, 48 pruebas correctas y dos omitidas por ausencia deliberada de la hoja privada, más compilación de producción correcta. Los archivos de interfaz generados coinciden con la compilación distribuida. No se requiere el proyecto nativo Android para compilar Windows.
- Consulta de dependencias: `npm audit --omit=dev` no informa vulnerabilidades de producción. La instalación informa once avisos moderados en herramientas de desarrollo; no se han aplicado actualizaciones automáticas que alteren la cadena de compilación de esta entrega.

Los ejecutables Windows no tienen firma comercial y el APK conserva la firma de desarrollo para permitir actualizar la instalación existente. Estos detalles técnicos de firma no cambian la numeración de la versión liberada 1.6.0.

## Historial: corrección Android 1.5.1

3 de noviembre de 2026. El usuario informa de ausencia de vibración en un Samsung Galaxy S23 con la versión 1.5.0, pese a funcionar en otras aplicaciones.

Se sustituye la solicitud háptica del WebView, cuyo resultado se ignoraba, por una pulsación directa del motor. Se añade `android.permission.VIBRATE`, se utiliza `VibratorManager` a partir de Android 12 y se mantienen alternativas para las versiones anteriores. Se solicita una pulsación de 20 ms y amplitud reducida en dispositivos con control de amplitud, o de 12 ms sin él, con los atributos táctiles correspondientes. No se añaden controles de prueba ni ajustes a la interfaz.

Esta corrección afecta al código nativo y al manifiesto Android. La interfaz web distribuida es la ya verificada en 1.5.0. La reproducción y comprobación de la sensación física en el Galaxy S23 siguen dependiendo de instalar la actualización en el dispositivo del usuario; una compilación o comprobación del APK no demuestra por sí sola que el motor vibre.

Verificaciones: Gradle `assembleDebug` correcto; APK 1.5.1, código 7, firma v2 válida y certificado idéntico al de 1.5.0 para instalar como actualización. Confirmados el permiso `VIBRATE` y las clases nativas del controlador en el APK. Comparados todos los archivos `assets/public/` de ambas versiones: contenido idéntico, sin controles de prueba ni cambios de interfaz. No se repiten las pruebas web, ya que esta corrección no modifica su código.

## Validación anterior: versión 1.5.0

Comprobaciones realizadas el 3 de noviembre de 2026.

- TypeScript y Vite de producción: correctos, sin advertencias de importación dinámica de Capacitor.
- 47 pruebas Vitest en seis archivos: correctas. Incluyen agrupación de activaciones hápticas próximas y tolerancia a fallos del puente nativo.
- Eliminación en la interfaz: comprobados confirmación, cancelación, exportación ZIP previa y eliminación de un árbol inactivo sin modificar los otros árboles ni el puntero activo.
- Eliminación del árbol abierto y del último: comprobado el cambio al árbol restante o a uno vacío. Tras esperar al guardado automático y recargar, las fichas y los resúmenes eliminados siguen ausentes. El historial no permite resucitar el árbol borrado.
- Restauración explícita: un ZIP exportado antes de eliminar permite recuperar ese árbol, con su identificador y datos.
- Android vertical, en Chrome táctil con plataforma Android simulada: estadísticas de personas, generaciones y uniones y búsqueda al pie de la pantalla; cabecera inferior a 60 px, con título largo abreviado e iconos accesibles de importar y añadir. El lienzo supera 550 px de alto en una pantalla de 393 × 852.
- Resultados de búsqueda: comprobada su apertura hacia arriba. Comprobados el cambio a la distribución habitual en horizontal y la permanencia de la distribución vertical cuando se reduce la altura por el teclado.
- Puente háptico simulado: un toque en un botón o ficha solicita una pulsación; los clics sintéticos no la solicitan. Un rechazo del puente no interrumpe la acción. Esto comprueba las solicitudes de JavaScript, no la sensación de vibración del hardware.
- Android: compilación Gradle correcta, versión 1.5.0, código 6, firma APK v2 verificada. Confirmada la presencia de `InterfaceHapticsPlugin` en el DEX del APK firmado.
- Regresión de interfaz: correctos los scripts de edición/importación/copias, ramas/familias, colocación de grupos y colección, además de la nueva prueba de interfaz.
- Windows: portable 1.5.0 generado y probado con un perfil temporal. Comprobadas la eliminación confirmada de una copia y la conservación del árbol abierto después de recargar, además de los recorridos de edición, colección, colocación, ZIP y seguridad de Electron.

Las pruebas específicas están en `scripts/test-interface.mjs` (`npm run test:interface`, con la vista previa en el puerto 4173). Utilizan colecciones de prueba independientes y no eliminan datos reales. La base IndexedDB continúa en versión 2 y los ZIP en versión 1.

La vibración y la integración nativa de guardado/compartir siguen pendientes de comprobar en un dispositivo Android físico. Se utiliza la pulsación ligera del sistema, respetando sus ajustes de realimentación háptica. El APK conserva firma de desarrollo y Windows no tiene firma comercial.

## Validación anterior: versión 1.4.0

Comprobaciones realizadas el 30 de octubre de 2026.

- TypeScript y compilación Vite de producción: correctos.
- 45 pruebas Vitest en cinco archivos: correctas. Añadidos casos de exploración con hermanos, medio hermanos por cualquiera de los progenitores, selecciones independientes, copia de datos y vínculos, ZIP y adición a otro árbol sin alterar el destino existente.
- **Explorar su rama**: comprobado en la interfaz que Mateo muestra también a Clara, conservando ascendientes, descendientes y parejas, sin incluir tías o primos. Las pruebas de lógica cubren medio hermanos y ausencia de progenitores registrados; los sobrinos no se incorporan por el vínculo de hermanos.
- Migración de IndexedDB 1 a 2: comprobada con un almacén de la versión anterior. Se conservan exactamente todas las fichas, relaciones, fechas, fotografía, recuerdos, campos adicionales y metadatos; el árbol aparece en Mis árboles y sigue abierto.
- Guardar selección: comprobada la creación de un árbol con ID propio, solo las personas elegidas y sus relaciones internas, y la permanencia del árbol original sin cambios. El resultado se abre desde la colección y persiste después de recargar.
- Exportar selección: ZIP comprobado con su propio nombre e ID, personas seleccionadas, fotografía, recuerdos y vínculos internos. No se incluyen personas no seleccionadas ni relaciones colgantes.
- Añadir a otro árbol: comprobados el destino correcto y la conservación del origen. Las fichas previas del destino mantienen sus coordenadas. Los IDs repetidos rechazan la operación completa y no se sobrescriben datos.
- Independencia: editar una ficha de la copia no cambia la original. Cambiar de árbol limpia el historial de Deshacer para evitar aplicar cambios de otro árbol.
- Móvil de Chrome: comprobados selección mediante toques, guardado independiente, acceso a Mis árboles desde el menú, cambio de árbol y ausencia de desbordamiento horizontal. Revisadas capturas con las animaciones finalizadas.
- Regresión: correctos `scripts/smoke.mjs`, `scripts/test-improvements.mjs`, `scripts/test-arrangement.mjs`, `scripts/test-stable-arrangement.mjs` y `scripts/test-collection.mjs`. Sin errores de JavaScript en estos recorridos. La prueba de restauración espera a que termine el guardado asíncrono del árbol anterior.
- Android: compilación Gradle correcta, paquete `Raices-1.4.0-Android.apk`, versión 1.4.0, código 5, `app.raices.family`, firma APK v2 verificada.
- Windows: generado `Raices-1.4.0-Windows.exe`. Comprobados en la aplicación empaquetada la rama con hermanos, la selección y movimiento de grupos, el guardado de una selección como árbol independiente, la apertura y cambio de árboles de la colección, la persistencia y la exportación/restauración ZIP. Se mantienen sandbox y aislamiento de contexto, con Node.js deshabilitado en la interfaz. Se utiliza un perfil temporal separado de los datos reales.

La colección es local y cada ZIP contiene un árbol. La migración utiliza la versión 2 de IndexedDB; los ejecutables anteriores no pueden abrir la base actualizada. El formato ZIP y el esquema del árbol siguen en versión 1.

No se ha probado en un dispositivo Android físico; permanece pendiente la comprobación del selector nativo para guardar o compartir. El APK utiliza firma de desarrollo y el ejecutable Windows no tiene firma comercial.

Para repetir la prueba de colección: `npm run preview -- --port 4173` y, en otra terminal, `npm run test:collection`. Usa contextos de navegador y perfiles de prueba independientes. Capturas, perfiles y ZIP de pruebas están en `test-results/`, excluido de Git.

## Validación anterior: versión 1.3.0

Comprobaciones realizadas el 30 de octubre de 2026.

- TypeScript y compilación Vite de producción: correctos.
- 37 pruebas Vitest en cuatro archivos: correctas. Incluyen las 23 anteriores y casos nuevos de posiciones estables, grupos, colisiones, compatibilidad ZIP y conexiones.
- Altas de personas: comprobados hijos, progenitores, hermanos, cónyuges y parejas sin alterar las coordenadas de ninguna ficha existente. Incluye preferencias antiguas, nuevas generaciones por encima de la fila superior y adiciones repetidas después de mover familiares.
- Grupos: comprobado que todas las personas seleccionadas comparten exactamente el mismo desplazamiento horizontal, mantienen sus filas y no desplazan a las fichas ajenas. Incluye grupos que abarcan varias generaciones y destinos ocupados.
- Rutas: comprobadas después de añadir familiares y mover grupos, incluida la incorporación de múltiples parejas y familias adicionales en filas fijas. Las conexiones no atraviesan las fichas en esos casos.
- Interfaz de escritorio: comprobados Ctrl + clic, selección por recuadro con Mayús, arrastre de fichas y del marco de selección, y recuperación de un movimiento completo con un único Deshacer.
- Interfaz táctil de Chrome: comprobados el modo Seleccionar, selección con toques, arrastre conjunto con un dedo y conservación del movimiento al abandonar una vista compacta de familia.
- Persistencia y ZIP: comprobadas las coordenadas exactas tras recargar y restaurar una copia en un almacén móvil independiente. Se mantienen el estilo, las relaciones y los datos. Siguen siendo válidas las copias antiguas con `layoutOffset` o sin preferencias de posición.
- Regresión de interfaz: correctos `scripts/smoke.mjs`, `scripts/test-improvements.mjs`, `scripts/test-arrangement.mjs` y `scripts/test-stable-arrangement.mjs`. Incluyen fotografías, edición, importación del Excel de referencia, hermanos, vistas familiares, estilos y restablecimiento.
- Windows: generado el portable `Raices-1.3.0-Windows.exe`. Comprobados en la aplicación empaquetada el guardado, exportación y restauración de ZIP, selección múltiple y movimiento rígido de grupos. Se mantienen `sandbox: true`, `contextIsolation: true` y `nodeIntegration: false`. Las pruebas utilizan perfiles temporales propios.
- Android: generado `Raices-1.3.0-Android.apk`, `app.raices.family`, versión 1.3.0, código 4. Compilación Gradle correcta y firma APK v2 verificada.

No se ha probado esta versión en un dispositivo Android físico. El selector nativo para guardar o compartir sigue pendiente de esa comprobación. El APK utiliza firma de desarrollo y el portable Windows no tiene firma comercial.

Para repetir las pruebas nuevas, ejecuta `npm run preview -- --port 4173` y, en otra terminal, `npm run test:arrangement`. Las capturas y ZIP de prueba se guardan en `test-results/` y están excluidos de Git. Los paquetes previos 1.0.0, 1.1.0 y 1.2.0 se conservan en `release/`.

## Validación anterior: versión 1.2.0

Comprobaciones realizadas el 28 de octubre de 2026.

- Compilación TypeScript y Vite de producción: correcta.
- Veintitrés pruebas del modelo, fechas, importación, distribución, preferencias de posición, hermanos y copias ZIP: correctas.
- Arrastre: comprobados con ratón y eventos táctiles de un dedo la orientación horizontal, el ajuste a la fila generacional, la apertura de fichas con clic normal y el restablecimiento automático. La colocación se conserva al recargar y al restaurar un ZIP en un almacén móvil independiente.
- Estilos: comprobados los modos moderno, clásico y minimalista, la existencia de pergaminos y hojas en el clásico y la persistencia de la selección. Revisadas capturas de escritorio y móvil.
- Recorridos familiares: comprobados tramos ortogonales independientes, ninguna línea atravesando fichas y progenitores por encima de los hijos. Incluye múltiples parejas, familias con un solo progenitor, vínculos entre generaciones distintas y el Excel de referencia completo.
- Hermanos: comprobada la copia de uno o dos progenitores sin modificar la referencia, agrupación con los hermanos existentes y rechazo cuando no hay progenitores identificados.
- Familias y hermanos: comprobadas en escritorio y móvil la apertura y el cierre de la vista compacta, la conservación de sus etiquetas y la creación de un hermano desde el formulario. La vista alternativa también se comprueba con el Excel de referencia.
- Excel de referencia: se conservan 69 fichas y se crean ocho fichas pendientes para las personas mencionadas sin registro. Las 77 tarjetas no se solapan dentro de cada generación y los progenitores aparecen por encima de sus hijos. Los datos originales permanecen fuera de los ejecutables.
- CSV: comprobados comas, punto y coma, tabuladores, cabeceras en español, notas con saltos de línea y codificaciones UTF-8 y Windows-1252.
- Interfaz en Chrome de escritorio y móvil: comprobadas búsqueda, creación de personas, edición, fotografías, persistencia tras recargar, importación Excel y restauración ZIP. Sin errores de JavaScript en esos recorridos.
- Traslado entre almacenes independientes: un contexto móvil recupera las personas, una fotografía y los recuerdos incluidos en un ZIP generado en escritorio.
- Aplicación Windows empaquetada: comprobados inicio, edición, persistencia, exportación a un ZIP real y restauración de ese archivo. Comprobados aislamiento de contexto, sandbox y Node.js deshabilitado en la interfaz.
- APK Android: compilación correcta y firma APK v2 verificada. Identificador `app.raices.family`, SDK mínimo 24 y SDK objetivo 36.

El APK utiliza firma de desarrollo y no se ha probado en un dispositivo Android físico. El emulador disponible no pudo arrancar sin el controlador de virtualización del equipo; no se han instalado controladores. Las pruebas móviles anteriores se realizaron en un contexto táctil de Chrome. La interacción con el selector nativo para compartir archivos queda pendiente de comprobar en Android.

Los paquetes se entregan para probar la aplicación. El ejecutable Windows no cuenta con firma comercial y el APK no está preparado para publicar directamente en Google Play.

Para repetir las pruebas, consulta README.md. Las capturas y copias de prueba están en `test-results/` y no se incluyen en Git.
