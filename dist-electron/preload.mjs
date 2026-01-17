"use strict";
const electron = require("electron");
electron.contextBridge.exposeInMainWorld("electronAPI", {
  getVersion: () => electron.ipcRenderer.invoke("app:getVersion"),
  minimize: () => electron.ipcRenderer.invoke("app:minimize"),
  maximize: () => electron.ipcRenderer.invoke("app:maximize"),
  close: () => electron.ipcRenderer.invoke("app:close"),
  isMaximized: () => electron.ipcRenderer.invoke("app:isMaximized"),
  // Print APIs
  print: {
    getAvailablePrinters: () => electron.ipcRenderer.invoke("print:getAvailablePrinters"),
    printReceipt: (options) => electron.ipcRenderer.invoke("print:printReceipt", options),
    testPrint: (printerName, printerType) => electron.ipcRenderer.invoke("print:testPrint", printerName, printerType)
  }
});
