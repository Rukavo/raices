const { app, BrowserWindow, session } = require("electron");
const path = require("node:path");

if (process.env.RAICES_TEST_PROFILE)
  app.setPath("userData", process.env.RAICES_TEST_PROFILE);

function createWindow() {
  const window = new BrowserWindow({
    show: !process.env.RAICES_TEST_PROFILE,
    width: 1500,
    height: 980,
    minWidth: 800,
    minHeight: 600,
    title: "Raíces",
    backgroundColor: "#f7f8f5",
    icon: path.join(__dirname, "../dist/icon.png"),
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event) => event.preventDefault());
  window.loadFile(path.join(__dirname, "../dist/index.html"));
}
app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler(
    (_contents, _permission, callback) => callback(false),
  );
  session.defaultSession.on("will-download", (_event, item) => {
    item.setSaveDialogOptions({
      title: "Raíces · Save / Guardar",
    });
  });
  createWindow();
  app.on("activate", () => {
    if (!BrowserWindow.getAllWindows().length) createWindow();
  });
});
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
