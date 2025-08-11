const { contextBridge, ipcRenderer } = require('electron');

// Queue system for thumbnail requests
class ThumbnailQueue {
  constructor(maxConcurrent = 5, delayMs = 5000) {
    this.queue = [];
    this.running = 0;
    this.maxConcurrent = maxConcurrent;
    this.delayMs = delayMs;
    this.lastRequestTime = 0;
  }

  async add(thumbnailPath, authToken, metadata) {
    return new Promise((resolve, reject) => {
      this.queue.push({ thumbnailPath, authToken, metadata, resolve, reject });
      this.processQueue();
    });
  }

  async processQueue() {
    console.log(`[ThumbnailQueue] Queue status - Running: ${this.running}, Queue length: ${this.queue.length}`);
    
    if (this.running >= this.maxConcurrent || this.queue.length === 0) {
      console.log('[ThumbnailQueue] Skipping process - concurrent limit reached or empty queue');
      return;
    }

    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequestTime;
    const delayNeeded = Math.max(0, this.delayMs - timeSinceLastRequest);

    if (delayNeeded > 0) {
      console.log(`[ThumbnailQueue] Waiting ${delayNeeded}ms before next request`);
      await new Promise(resolve => setTimeout(resolve, delayNeeded));
    }

    const request = this.queue.shift();
    if (!request) {
      console.warn('[ThumbnailQueue] Request became undefined after queue shift');
      return;
    }

    this.running++;
    this.lastRequestTime = Date.now();
    console.log(`[ThumbnailQueue] Processing thumbnail request for path: ${request.thumbnailPath}`);

    try {
      const result = await ipcRenderer.invoke('get-thumbnail', {
        thumbnailPath: request.thumbnailPath,
        authToken: request.authToken,
        metadata: request.metadata
      });
      if (!request.resolve) {
        console.error('[ThumbnailQueue] Request resolve callback is undefined');
        return;
      }
      request.resolve(result);
    } catch (error) {
      console.error('[ThumbnailQueue] Error processing thumbnail:', error);
      if (!request.reject) {
        console.error('[ThumbnailQueue] Request reject callback is undefined');
        return;
      }
      request.reject(error);
    } finally {
      this.running--;
      // Add a small delay before processing next item to prevent race conditions
      setTimeout(() => this.processQueue(), 100);
    }
  }
}

const thumbnailQueue = new ThumbnailQueue();

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld(
  'electron', {
    configApi: {
      getConfig: () => ipcRenderer.invoke('get-config'),
      saveConfig: (config) => ipcRenderer.invoke('save-config', config),
      configExists: () => ipcRenderer.invoke('config-exists'),
      saveConfigToFile: (configData) => ipcRenderer.invoke('save-config-to-file', configData),
      saveConfigToSpecificFile: (path, data) => ipcRenderer.invoke('save-config-to-specific-file', { path, data })
    },
    blinkApi: {
      loginUser: (email, password, uniqueId, clientName, reauth) =>
        ipcRenderer.invoke('login-user', { email, password, uniqueId, clientName, reauth }),
      verifyPin: (accountId, clientId, pin, authToken) =>
        ipcRenderer.invoke('verify-pin', { accountId, clientId, pin, authToken }),
      getHomescreen: (accountId, authToken, forceRefresh) =>
        ipcRenderer.invoke('get-homescreen', { accountId, authToken, forceRefresh }),
      getMediaChanged: (accountId, authToken, since, page, forceRefresh) =>
        ipcRenderer.invoke('get-media-changed', { accountId, authToken, since, page, forceRefresh }),
      getMediaChangedNoCache: (accountId, authToken) =>
        ipcRenderer.invoke('get-media-changed-no-cache', { accountId, authToken }),
      getThumbnail: (thumbnailPath, authToken, metadata) =>
        thumbnailQueue.add(thumbnailPath, authToken, metadata),
      cleanupThumbnails: (maxAgeMs) =>
        ipcRenderer.invoke('cleanup-thumbnails', { maxAgeMs }),
      clearAllThumbnails: () =>
        ipcRenderer.invoke('clear-all-thumbnails'),
      downloadVideo: (videoPath, authToken, metadata) =>
        ipcRenderer.invoke('download-video', { videoPath, authToken, metadata }),
      requestLiveview: (accountId, networkId, cameraId, authToken) =>
        ipcRenderer.invoke('request-liveview', { accountId, networkId, cameraId, authToken })
    },
    storageApi: {
      // Core storage operations
      saveItem: (store, key, data, options) =>
        ipcRenderer.invoke('storage-save-item', { store, key, data, options }),
      getItem: (store, key, options) =>
        ipcRenderer.invoke('storage-get-item', { store, key, options }),
      removeItem: (store, key) =>
        ipcRenderer.invoke('storage-remove-item', { store, key }),
      clearStore: (store) =>
        ipcRenderer.invoke('storage-clear-store', { store }),
      listItems: (store) =>
        ipcRenderer.invoke('storage-list-items', { store }),
      hasItem: (store, key) =>
        ipcRenderer.invoke('storage-has-item', { store, key }),
      
      // Thumbnail specific operations
      saveThumbnail: (mediaId, imageData) =>
        ipcRenderer.invoke('storage-save-thumbnail', { mediaId, imageData }),
      getThumbnail: (mediaId) =>
        ipcRenderer.invoke('storage-get-thumbnail', { mediaId }),
      
      // API cache specific operations
      cacheApiResponse: (endpoint, params, data) =>
        ipcRenderer.invoke('storage-cache-api-response', { endpoint, params, data }),
      getCachedApiResponse: (endpoint, params, options) =>
        ipcRenderer.invoke('storage-get-cached-api-response', { endpoint, params, options })
    }
  }
);