const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const isDev = require('electron-is-dev');
const express = require('express');
const cors = require('cors');
const { configService } = require('./services/config');
const { apiService } = require('./services/api');
const { getCacheBasePath, getJsonCachePath, getImageCachePath } = require('./services/cacheUtils');
const storageManager = require('./services/storageManager');
const { runTests: runStorageTests } = require('./services/storageTest');

// Configure image server
const imageServer = express();
const imageServerPort = 3001;

// Keep a global reference of the window object to prevent it from being garbage collected
let mainWindow;

function createWindow() {
  // Create the browser window
  mainWindow = new BrowserWindow({
    width: 1024,
    height: 768,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
      webSecurity: false,
      allowRunningInsecureContent: true
    },
    // Set the application icon
    icon: path.join(__dirname, '../assets/icon.png')
  });

  // Load the index.html from the React app or the local dev server
  mainWindow.loadURL(
    isDev
      ? 'http://localhost:3000'
      : `file://${path.join(__dirname, '../build/index.html')}`
  );

  //mainWindow.setMenu(null);

  // Open DevTools in development mode
  if (isDev) {
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.setMenu(null);
    //mainWindow.webContents.openDevTools();
  }

  // Emitted when the window is closed
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Create window when Electron has finished initialization
app.whenReady().then(() => {
  createWindow();

  // Initialize config file
  configService.init();
  
  // Initialize cache directories
  console.log('Initializing cache directories...');
  const basePath = getCacheBasePath();
  const jsonPath = getJsonCachePath();
  const imagePath = getImageCachePath();
  console.log("aaaaa : "+imagePath);
  console.log("aaaaa : "+imagePath);
  console.log("aaaaa : "+imagePath);
  console.log("aaaaa : "+imagePath);
  
  // Start the image server
  // Add CORS for development
  imageServer.use(cors());

  // Serve thumbnail images
  imageServer.get('/images/thumbnails/:id', (req, res) => {
    const imageId = req.params.id;
    // Validate imageId (only allow alphanumeric and prevent path traversal)
    if (!/^[a-zA-Z0-9_-]+$/.test(imageId)) {
      return res.status(400).send('Invalid image ID');
    }
    
    // First try with the device_ID.jpg format
    let imagePath = path.join(getImageCachePath(), 'thumbnails', `device_${imageId}.jpg`);
    
    // If not found, try with just the ID.jpg format
    if (!fs.existsSync(imagePath)) {
      imagePath = path.join(getImageCachePath(), 'thumbnails', `${imageId}.jpg`);
    }
    
    // Check if file exists
    if (!fs.existsSync(imagePath)) {
      return res.status(404).send('Image not found');
    }
    
    // Set cache headers (cache for 1 day)
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('Content-Type', 'image/jpeg');
    
    // Stream the file instead of loading it into memory
    fs.createReadStream(imagePath).pipe(res);
  });

  // Start the image server
  imageServer.listen(imageServerPort, () => {
    console.log(`Image server running at http://localhost:${imageServerPort}`);
  });
  
  // Run storage tests in development mode
  if (isDev) {
    console.log('Running storage system tests...');
    setTimeout(() => {
      runStorageTests().catch(err => {
        console.error('Storage tests failed:', err);
      });
    }, 2000); // Delay to allow the app to initialize
  }

  app.on('activate', function () {
    // On macOS it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open.
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

// Quit when all windows are closed, except on macOS
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// IPC handlers for communication with the renderer process

// Get config
ipcMain.handle('get-config', async () => {
  return configService.getConfig();
});

// Save config
ipcMain.handle('save-config', async (event, config) => {
  return configService.saveConfig(config);
});

// Check if config exists
ipcMain.handle('config-exists', async () => {
  return configService.configExists();
});

// API handlers
ipcMain.handle('login-user', async (event, { email, password, uniqueId, clientName, reauth }) => {
  return apiService.loginUser(email, password, uniqueId, clientName, reauth);
});

ipcMain.handle('verify-pin', async (event, { accountId, clientId, pin, authToken }) => {
  return apiService.verifyPin(accountId, clientId, pin, authToken);
});

ipcMain.handle('get-homescreen', async (event, { accountId, authToken, forceRefresh }) => {
  return apiService.getHomescreen(accountId, authToken, forceRefresh);
});

ipcMain.handle('get-media-changed', async (event, { accountId, authToken, since, page, forceRefresh }) => {
  return apiService.getMediaChanged(accountId, authToken, since, page, forceRefresh);
});

ipcMain.handle('get-media-changed-no-cache', async (event, { accountId, authToken }) => {
  return apiService.getMediaChangedNoCache(accountId, authToken);
});

ipcMain.handle('request-liveview', async (event, { accountId, networkId, cameraId, authToken }) => {
  return apiService.requestLiveview(accountId, networkId, cameraId, authToken);
});

ipcMain.handle('get-thumbnail', async (event, { thumbnailPath, authToken, metadata }) => {
  // Pass metadata to getThumbnail for filename generation
  return await apiService.getThumbnail(thumbnailPath, authToken, metadata);
});

// Add handler for cleaning up old thumbnails
ipcMain.handle('cleanup-thumbnails', async (event, { maxAgeMs }) => {
  await apiService.cleanupThumbnails(maxAgeMs);
  return { success: true };
});

// Add handler for clearing all thumbnails
ipcMain.handle('clear-all-thumbnails', async () => {
  return await apiService.clearAllThumbnails();
});

// Add handler for downloading videos
ipcMain.handle('download-video', async (event, { videoPath, authToken, metadata }) => {
  try {
    const filePath = await apiService.downloadVideo(videoPath, authToken, metadata);
    
    // Show the file in the file explorer
    if (process.platform === 'win32') {
      // On Windows, select the file in Explorer
      require('child_process').exec(`explorer.exe /select,"${filePath}"`);
    } else if (process.platform === 'darwin') {
      // On macOS, reveal the file in Finder
      require('child_process').exec(`open -R "${filePath}"`);
    } else {
      // On Linux, open the containing folder
      require('child_process').exec(`xdg-open "${path.dirname(filePath)}"`);
    }
    
    return { success: true, filePath };
  } catch (error) {
    console.error('Error downloading video:', error);
    return { success: false, message: error.message || 'Failed to download video' };
  }
});

// Save configuration to a user-selected location
ipcMain.handle('save-config-to-file', async (event, configData) => {
  try {
    // Show save dialog
    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
      title: 'Save Configuration',
      defaultPath: path.join(app.getPath('documents'), 'blink-config.json'),
      filters: [
        { name: 'JSON Files', extensions: ['json'] }
      ],
      properties: ['createDirectory']
    });

    if (canceled || !filePath) {
      return { success: false, message: 'Save operation was canceled' };
    }

    // Write the file
    fs.writeFileSync(filePath, JSON.stringify(configData, null, 2), 'utf8');
    
    return { success: true, filePath };
  } catch (error) {
    console.error('Error saving configuration file:', error);
    return { success: false, message: error.message || 'Failed to save configuration file' };
  }
});

// Save configuration to a specific file path without showing a dialog
ipcMain.handle('save-config-to-specific-file', async (event, { path: filePath, data }) => {
  try {
    // Ensure the directory exists
    const dirPath = path.dirname(filePath);
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }

    // Write the file
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
    
    return { success: true, filePath };
  } catch (error) {
    console.error('Error saving configuration to specific file:', error);
    return { success: false, message: error.message || 'Failed to save configuration file' };
  }
});

// Storage API handlers
ipcMain.handle('storage-save-item', async (event, { store, key, data, options }) => {
  return await storageManager.saveItem(store, key, data, options);
});

ipcMain.handle('storage-get-item', async (event, { store, key, options }) => {
  return await storageManager.getItem(store, key, options);
});

ipcMain.handle('storage-remove-item', async (event, { store, key }) => {
  return await storageManager.removeItem(store, key);
});

ipcMain.handle('storage-clear-store', async (event, { store }) => {
  return await storageManager.clearStore(store);
});

ipcMain.handle('storage-list-items', async (event, { store }) => {
  return await storageManager.listItems(store);
});

ipcMain.handle('storage-has-item', async (event, { store, key }) => {
  return await storageManager.hasItem(store, key);
});

// Thumbnail specific handlers
ipcMain.handle('storage-save-thumbnail', async (event, { mediaId, imageData }) => {
  // Convert base64 string to Buffer if needed
  const buffer = Buffer.isBuffer(imageData)
    ? imageData
    : Buffer.from(imageData, 'base64');
  
  return await storageManager.saveThumbnail(mediaId, buffer);
});

ipcMain.handle('storage-get-thumbnail', async (event, { mediaId }) => {
  const buffer = await storageManager.getThumbnail(mediaId);
  
  // Return as base64 string for easier handling in renderer
  return buffer ? buffer.toString('base64') : null;
});

// API cache specific handlers
ipcMain.handle('storage-cache-api-response', async (event, { endpoint, params, data }) => {
  return await storageManager.cacheApiResponse(endpoint, params, data);
});

ipcMain.handle('storage-get-cached-api-response', async (event, { endpoint, params, options }) => {
  return await storageManager.getCachedApiResponse(endpoint, params, options);
});