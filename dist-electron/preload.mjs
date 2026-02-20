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
    testPrint: (printerName, printerType, showDialog = false, useRawPrinting = false) => electron.ipcRenderer.invoke("print:testPrint", printerName, printerType, showDialog, useRawPrinting),
    printKitchenOrder: (options) => electron.ipcRenderer.invoke("print:printKitchenOrder", options)
  },
  // Dialog APIs
  dialog: {
    selectImages: () => electron.ipcRenderer.invoke("dialog:selectImages")
  },
  // Customer Display APIs
  display: {
    getAvailableDisplays: () => electron.ipcRenderer.invoke("display:getAvailableDisplays"),
    openCustomerDisplay: (displayId) => electron.ipcRenderer.invoke("display:openCustomerDisplay", displayId),
    closeCustomerDisplay: () => electron.ipcRenderer.invoke("display:closeCustomerDisplay"),
    isOpen: () => electron.ipcRenderer.invoke("display:isOpen"),
    sendToCustomerDisplay: (channel, data) => electron.ipcRenderer.invoke("display:sendToCustomerDisplay", channel, data),
    onDisplayClosed: (callback) => {
      electron.ipcRenderer.on("display:closed", callback);
      return () => electron.ipcRenderer.removeListener("display:closed", callback);
    },
    // Listeners for customer display window
    onOrderUpdate: (callback) => {
      const handler = (_event, order) => callback(order);
      electron.ipcRenderer.on("customer-display:order-update", handler);
      return () => electron.ipcRenderer.removeListener("customer-display:order-update", handler);
    },
    onModeChange: (callback) => {
      const handler = (_event, mode) => callback(mode);
      electron.ipcRenderer.on("customer-display:mode-change", handler);
      return () => electron.ipcRenderer.removeListener("customer-display:mode-change", handler);
    },
    onSettingsUpdate: (callback) => {
      const handler = (_event, settings) => callback(settings);
      electron.ipcRenderer.on("customer-display:settings-update", handler);
      return () => electron.ipcRenderer.removeListener("customer-display:settings-update", handler);
    },
    onDisplayChanged: (callback) => {
      const handler = () => callback();
      electron.ipcRenderer.on("display:changed", handler);
      return () => electron.ipcRenderer.removeListener("display:changed", handler);
    }
  }
});
