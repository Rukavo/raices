# Raíces para Windows

[English](README.md) · Español

Aplicación de escritorio para crear y explorar árboles genealógicos. Funciona localmente, sin cuentas ni servidor. Disponible en **español e inglés**, con selector en la barra superior y preferencia guardada en el dispositivo.

## Descargar y utilizar

Descarga [Raices-1.9.0-Windows.exe](https://github.com/Rukavo/raices/releases/download/v1.9.0/Raices-1.9.0-Windows.exe). La [página de la versión](https://github.com/Rukavo/raices/releases/tag/v1.9.0) incluye el código fuente, las huellas SHA-256 y los avisos de licencia.

Requiere **Windows 10 u 11 de 64 bits**. Es portable: basta con abrir el ejecutable y no requiere instalación. No tiene firma comercial. La primera apertura muestra una familia ficticia; pulsa **Nuevo árbol** para comenzar el tuyo.

![La familia de ejemplo con el estilo Pergamino](docs/parchment.png)

## Funcionalidades

- Fichas personales con fechas parciales, lugares, fotografías, formación y recuerdos.
- Progenitores, hijos, hermanos y varias parejas; matrimonio, pareja o separación con fecha y notas.
- Exploración de ramas que incluye hermanos y vista por conexión familiar.
- En **Modo de visualización** elige **Moderno**, **Clásico**, **Pergamino**, **Constelación** o **Minimalista**. Pergamino enmarca las iniciales o la fotografía en un sello de lacre. Todos los estilos admiten zoom y minimapa.
- Las vistas **Vertical** y **Horizontal** guardan sus posiciones por separado. En horizontal las generaciones avanzan de izquierda a derecha y las parejas se unen en vertical.
- Nuevos familiares cerca de la persona relacionada, conservando las posiciones anteriores.
- Selección con **Ctrl+clic**, **Mayús+arrastrar** o **Seleccionar**. Los grupos se desplazan por sus filas o columnas sin cambiar de generación.
- Guardar una selección como otro árbol, exportarla a ZIP o añadirla a un árbol de la colección.
- Colección en **Mis árboles**. Para borrar un árbol, pulsa su papelera y confirma; puedes exportarlo antes.
- Importación Excel/CSV y ZIP, guardado automático local y Deshacer durante la sesión.

El selector **Español / English** actualiza controles, formularios, ayuda y errores. Se conserva al cerrar. En el primer inicio se utiliza inglés si el dispositivo está en inglés y español en los demás casos. Los datos personales y el contenido de la familia ficticia conservan su idioma original.

## Copias y almacenamiento

Pulsa **Exportar copia ZIP** para cada árbol que quieras conservar. En el otro dispositivo utiliza **Importar → Restaurar árbol**. Las copias incluyen relaciones, fotografías, recuerdos, campos adicionales, estilo y posiciones; no hace falta descomprimirlas.

La colección se guarda en IndexedDB dentro del perfil local de la aplicación y es independiente de la carpeta del ejecutable. No hay sincronización automática. Borrar los datos de la aplicación puede eliminar tus árboles. Sustituir el ejecutable por una versión nueva con el mismo usuario de Windows conserva el perfil. Restaurar un ZIP con el mismo ID actualiza su entrada. Eliminar un árbol completo no se puede deshacer.

## Importación

Descarga la plantilla desde **Importar** o usa `public/plantilla.csv`. Una fila por persona, con las cabeceras `ID` y `Name` obligatorias; también se aceptan alias como `Nombre`. Las cabeceras no cambian al seleccionar otro idioma.

`ID Parent 1`, `ID Parent 2` e `ID Partner` vinculan personas por su identificador. Para varias parejas separa sus IDs con `|`. `Partner Status` acepta `married`, `partner` o `divorced`. Las fechas pueden incluir solo el año. Las columnas adicionales se conservan. Se rechazan identificadores duplicados y parentescos inválidos.

Límites: 10.000 personas por árbol; 25 MB para hojas de cálculo, 100 MB para ZIP y 250 MB de contenido descomprimido.

## Desarrollo

Requiere Node.js **22.12 o posterior**, npm y Windows para empaquetar el ejecutable. Se ha utilizado Node 24.

```powershell
npm ci
npm run dev
```

```powershell
npm test
npm run build
npm run desktop
npm run package:windows
```

Resultado: `release/windows/Raices-1.9.0-Windows.exe`.

Para las pruebas de interfaz inicia `npm run preview -- --port 4173 --strictPort` en otra terminal. Se necesita Chrome.

```powershell
npm run test:i18n
npm run test:arrangement
npm run test:orientation
npm run test:styles
npm run test:collection
npm run test:interface
npm run test:desktop
```

La prueba de escritorio utiliza un perfil temporal y el ejecutable de `release/windows/win-unpacked/`. La prueba completa opcional utiliza una hoja privada que no se distribuye.

El proyecto utiliza React, TypeScript, Vite, React Flow, Dagre, IndexedDB, SheetJS, JSZip y Electron. Conserva bibliotecas compartidas de Capacitor para detectar la plataforma y los flujos de importación/exportación móvil; el proyecto nativo Android y su APK no se incluyen en este entregable de Windows.

Consulta el mapa de archivos en el [README inglés](README.md), [ARQUITECTURA.md](ARQUITECTURA.md) y el historial de comprobaciones en [VALIDACION.md](VALIDACION.md). El entregable incluye los avisos del runtime de terceros junto al ejecutable. El proyecto no incluye árboles reales, hojas privadas, credenciales ni claves de firma.
