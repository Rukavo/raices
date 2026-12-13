# Raíces for Windows

English · [Español](README.es.md)

Create and explore your family history with an offline desktop application. No account or server is required. Available in **English and Spanish**, with a language selector in the top bar that remembers your choice.

## Download and run

Download [Raices-1.9.0-Windows.exe](https://github.com/Rukavo/raices/releases/download/v1.9.0/Raices-1.9.0-Windows.exe). The [release page](https://github.com/Rukavo/raices/releases/tag/v1.9.0) includes the source code, checksums and third-party notices.

Requires **Windows 10 or 11, 64-bit**. The executable is portable and has no commercial code signature. Double-click it to run; installation is not required. On first launch, a fictional family helps you explore the interface. Select **New tree** to begin your own.

![The example family shown in Parchment style](docs/parchment.png)

## What you can do

- Edit personal profiles, partial dates, places, photos, education and memories.
- Link parents, children, siblings and multiple partners; record marriage, partnership or separation.
- Explore branches, including siblings, or focus on a single family connection.
- Choose **Modern**, **Classic**, **Parchment**, **Constellation** or **Minimal** under **Display mode**. Parchment frames initials or a portrait in a wax seal. You can zoom, pan and use the minimap in any style.
- Switch between vertical and horizontal trees. Each view remembers its own positions. In horizontal view, generations run left to right and partners are connected vertically.
- Add relatives near their related person while preserving existing positions.
- Select a group with **Ctrl+click**, **Shift+drag**, or **Select**. Drag the group along its generation rows or columns.
- Save selected people as a separate tree, export them to ZIP or add them to another tree.
- Keep independent trees in **My trees**; delete a tree using its trash button and confirmation.
- Import Excel, CSV and Raíces ZIP backups. Valid edits are saved automatically on your device.

Names, titles, stories and other family data retain their original language when you switch the interface. The example family's content is in Spanish.

## Protect and transfer your trees

Use **Export ZIP backup** for each tree you want to keep. To restore it, choose **Import → Restore tree**. ZIPs include photos, relationships, memories, extra fields, styles and positions; do not unzip them first.

Trees are stored locally in IndexedDB, independently of the executable's folder. There is no cloud synchronization. Deleting application data may erase your collection. Replacing the executable with a new version under the same Windows user preserves the application profile. A restored backup with the same tree ID updates its existing collection entry. Undo is available for recent edits during the current session; deleting an entire tree cannot be undone.

## Import a spreadsheet

Download the CSV template from **Import**, or use `public/plantilla.csv`. One row represents one person. The `ID` and `Name` column headers are required; Spanish aliases such as `Nombre` are also accepted. Column names remain the same in both interface languages.

Related people are linked using `ID Parent 1`, `ID Parent 2` and `ID Partner`. Use `|` to separate multiple partners. `Partner Status` accepts `married`, `partner` or `divorced`. Dates can be incomplete, including just a year. Extra columns are preserved. Duplicated IDs and invalid relationships are rejected.

Limits: 10,000 people per tree, 25 MB for spreadsheets, 100 MB for ZIPs and 250 MB expanded ZIP content.

## Build from source

Requires Node.js **22.12+** (Node 24 used for this release), npm and Windows to package the desktop executable.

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

Output: `release/windows/Raices-1.9.0-Windows.exe`.

For UI checks, run `npm run preview -- --port 4173 --strictPort` in another terminal. Chrome is required:

```powershell
npm run test:i18n
npm run test:arrangement
npm run test:orientation
npm run test:styles
npm run test:collection
npm run test:interface
npm run test:desktop
```

The desktop check uses a temporary profile and the packaged `release/windows/win-unpacked/Raices.exe`. The optional full smoke test uses a private spreadsheet fixture that is not distributed.

## Project layout

| Path | Purpose |
| --- | --- |
| `src/App.tsx` | Application state, navigation, import/export, autosave and undo. |
| `src/TreeCanvas.tsx` | Interactive tree, visual styles and group selection. |
| `src/model.ts`, `src/arrangement.ts`, `src/routing.ts` | Data validation, stable placement and family connection routing. |
| `src/PersonEditor.tsx`, `src/CollectionDialog.tsx` | Personal profiles and local tree collection. |
| `src/storage.ts`, `src/backup.ts`, `src/import.ts` | IndexedDB, ZIP backups and spreadsheet import. |
| `src/i18n.ts`, `src/locales/en.json` | Persistent language preference and English catalog. |
| `electron/main.cjs` | Sandboxed Windows host with context isolation. |
| `public/` | Application icons and CSV template. |
| `scripts/` | UI regression checks. |

Built with React, TypeScript, Vite, React Flow, Dagre, IndexedDB, SheetJS, JSZip and Electron. Shared modules use Capacitor libraries for platform detection and mobile import/export compatibility; the native Android project and APK are not part of this Windows source package.

See [ARQUITECTURA.md](ARQUITECTURA.md) for architecture and [VALIDACION.md](VALIDACION.md) for verification history in Spanish. Third-party runtime notices accompany the executable in the delivery. No family data, private spreadsheets, credentials or signing keys are included in the source package.
