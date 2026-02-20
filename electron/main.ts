import { app, BrowserWindow, ipcMain, screen, dialog, Menu } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';
import { getAvailablePrinters, printReceipt, testPrint, printKitchenOrder } from './printService';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let mainWindow: BrowserWindow | null = null;
let customerDisplayWindow: BrowserWindow | null = null;

const createWindow = () => {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 768,
    webPreferences: {
      preload: path.join(__dirname, 'preload.mjs'),
      nodeIntegration: false,
      contextIsolation: true,
    },
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#1e40af',
      symbolColor: '#ffffff',
      height: 40,
    },
    autoHideMenuBar: true,
  });

  // In development, load from Vite dev server
  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
    mainWindow.webContents.openDevTools();
  } else {
    // In production, load from built files
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  // Handle loading errors
  mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription) => {
    console.error('Failed to load:', errorCode, errorDescription);
  });

  mainWindow.webContents.on('render-process-gone', (event, details) => {
    console.error('Render process gone:', details);
  });

  mainWindow.webContents.on('unresponsive', () => {
    console.error('Window became unresponsive');
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
};

// App lifecycle
app.whenReady().then(() => {
  // Set application menu with Edit role to enable Ctrl+C/V/X/A in inputs
  const menu = Menu.buildFromTemplate([
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
  ]);
  Menu.setApplicationMenu(menu);

  createWindow();

  // Listen for display changes
  screen.on('display-added', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('display:changed');
    }
  });

  screen.on('display-removed', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('display:changed');
    }
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// IPC handlers for app-specific functionality
ipcMain.handle('app:getVersion', () => {
  return app.getVersion();
});

ipcMain.handle('app:minimize', () => {
  mainWindow?.minimize();
});

ipcMain.handle('app:maximize', () => {
  if (mainWindow?.isMaximized()) {
    mainWindow.unmaximize();
  } else {
    mainWindow?.maximize();
  }
});

ipcMain.handle('app:close', () => {
  mainWindow?.close();
});

ipcMain.handle('app:isMaximized', () => {
  return mainWindow?.isMaximized() ?? false;
});

// Print IPC handlers
ipcMain.handle('print:getAvailablePrinters', async () => {
  if (!mainWindow) return [];
  return getAvailablePrinters(mainWindow);
});

ipcMain.handle('print:printReceipt', async (_event, options) => {
  if (!mainWindow) return { success: false, error: 'No main window' };
  return printReceipt(mainWindow, options);
});

ipcMain.handle('print:testPrint', async (_event, printerName: string, printerType: 'thermal' | 'desktop', showDialog: boolean = false, useRawPrinting: boolean = false) => {
  if (!mainWindow) return { success: false, error: 'No main window' };
  return testPrint(mainWindow, printerName, printerType, showDialog, useRawPrinting);
});

ipcMain.handle('print:printKitchenOrder', async (_event, options) => {
  return printKitchenOrder(options);
});

// Customer Display IPC handlers
ipcMain.handle('display:getAvailableDisplays', () => {
  const displays = screen.getAllDisplays();
  return displays.map((display, index) => ({
    id: display.id,
    label: display.id === screen.getPrimaryDisplay().id
      ? `Display ${index + 1} (Primary)`
      : `Display ${index + 1}`,
    bounds: display.bounds,
    isPrimary: display.id === screen.getPrimaryDisplay().id,
  }));
});

ipcMain.handle('display:openCustomerDisplay', async (_event, displayId: number) => {
  // Close existing window if open
  if (customerDisplayWindow && !customerDisplayWindow.isDestroyed()) {
    customerDisplayWindow.close();
    customerDisplayWindow = null;
  }

  // Find the target display
  const displays = screen.getAllDisplays();
  const targetDisplay = displays.find(d => d.id === displayId) || displays[0];

  customerDisplayWindow = new BrowserWindow({
    x: targetDisplay.bounds.x,
    y: targetDisplay.bounds.y,
    width: targetDisplay.bounds.width,
    height: targetDisplay.bounds.height,
    fullscreen: true,
    frame: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.mjs'),
      nodeIntegration: false,
      contextIsolation: true,
    },
    autoHideMenuBar: true,
  });

  // Load customer display route
  if (process.env.VITE_DEV_SERVER_URL) {
    customerDisplayWindow.loadURL(`${process.env.VITE_DEV_SERVER_URL}#/customer-display`);
  } else {
    customerDisplayWindow.loadFile(path.join(__dirname, '../dist/index.html'), {
      hash: '/customer-display',
    });
  }

  customerDisplayWindow.on('closed', () => {
    customerDisplayWindow = null;
    // Notify main window that display was closed
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('display:closed');
    }
  });

  return { success: true };
});

ipcMain.handle('display:closeCustomerDisplay', () => {
  if (customerDisplayWindow && !customerDisplayWindow.isDestroyed()) {
    customerDisplayWindow.close();
    customerDisplayWindow = null;
  }
  return { success: true };
});

ipcMain.handle('display:isOpen', () => {
  return customerDisplayWindow !== null && !customerDisplayWindow.isDestroyed();
});

ipcMain.handle('display:sendToCustomerDisplay', (_event, channel: string, data: unknown) => {
  if (customerDisplayWindow && !customerDisplayWindow.isDestroyed()) {
    customerDisplayWindow.webContents.send(channel, data);
    return { success: true };
  }
  return { success: false, error: 'Customer display not open' };
});

// File dialog IPC handlers
ipcMain.handle('dialog:selectImages', async () => {
  if (!mainWindow) return [];
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg'] },
    ],
  });
  if (result.canceled) return [];
  // Convert file paths to file:// URLs for use in renderer
  return result.filePaths.map((fp) => `file:///${fp.replace(/\\/g, '/')}`);
});
