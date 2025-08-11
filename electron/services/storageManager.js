const fileStorage = require('./fileStorage');
const path = require('path');
const crypto = require('crypto');

/**
 * Storage Manager
 * Provides a higher-level API for storage operations
 */
class StorageManager {
  constructor() {
    // Define store paths
    this.stores = {
      thumbnails: 'image/thumbnails',
      apiCache: 'json/api',
      config: 'json/config',
      state: 'json/state',
      auth: 'auth',
      videos: 'videos'
    };
    
    // Create the store directories
    this.initializeStores();
  }

  /**
   * Initialize all store directories
   */
  initializeStores() {
    Object.values(this.stores).forEach(storePath => {
      fileStorage.ensureStoreExists(storePath);
    });
    console.log('All storage stores initialized');
  }

  /**
   * Get the store path for a given store
   * @param {string} store - The store name
   * @returns {string} - The store path
   */
  getStorePath(store) {
    const storePath = this.stores[store];
    if (!storePath) {
      console.warn(`Unknown store: ${store}, using default path`);
      return `json/${store}`;
    }
    return storePath;
  }

  /**
   * Save an item to a store
   * @param {string} store - The store name
   * @param {string} key - The item key
   * @param {any} data - The data to save
   * @param {Object} options - Additional options
   * @param {boolean} options.isBinary - Whether the data is binary
   * @returns {Promise<boolean>} - Whether the save was successful
   */
  async saveItem(store, key, data, options = {}) {
    const storePath = this.getStorePath(store);
    const fileName = this.sanitizeFileName(key);
    
    // Handle binary data separately
    if (options.isBinary || Buffer.isBuffer(data)) {
      return await fileStorage.saveBinaryData(storePath, fileName, data);
    }
    
    // Add metadata to the data if it's an object
    let dataToSave = data;
    if (typeof data === 'object' && data !== null) {
      dataToSave = {
        ...data,
        _metadata: {
          timestamp: Date.now(),
          key: key
        }
      };
    }
    
    return await fileStorage.saveData(storePath, fileName, dataToSave);
  }

  /**
   * Get an item from a store
   * @param {string} store - The store name
   * @param {string} key - The item key
   * @param {Object} options - Additional options
   * @param {boolean} options.isBinary - Whether the data is binary
   * @returns {Promise<any>} - The item data, or null if not found
   */
  async getItem(store, key, options = {}) {
    const storePath = this.getStorePath(store);
    const fileName = this.sanitizeFileName(key);
    
    // Handle binary data separately
    if (options.isBinary) {
      return await fileStorage.getBinaryData(storePath, fileName);
    }
    
    return await fileStorage.getData(storePath, fileName);
  }

  /**
   * Check if an item exists in a store
   * @param {string} store - The store name
   * @param {string} key - The item key
   * @returns {Promise<boolean>} - Whether the item exists
   */
  async hasItem(store, key) {
    const storePath = this.getStorePath(store);
    const fileName = this.sanitizeFileName(key);
    return await fileStorage.fileExists(storePath, fileName);
  }

  /**
   * Remove an item from a store
   * @param {string} store - The store name
   * @param {string} key - The item key
   * @returns {Promise<boolean>} - Whether the removal was successful
   */
  async removeItem(store, key) {
    const storePath = this.getStorePath(store);
    const fileName = this.sanitizeFileName(key);
    return await fileStorage.deleteData(storePath, fileName);
  }

  /**
   * Clear all items in a store
   * @param {string} store - The store name
   * @returns {Promise<boolean>} - Whether the clear was successful
   */
  async clearStore(store) {
    const storePath = this.getStorePath(store);
    return await fileStorage.clearStore(storePath);
  }

  /**
   * List all items in a store
   * @param {string} store - The store name
   * @returns {Promise<string[]>} - Array of item keys
   */
  async listItems(store) {
    const storePath = this.getStorePath(store);
    return await fileStorage.listData(storePath);
  }

  /**
   * Sanitize a file name to ensure it's valid
   * @param {string} fileName - The file name to sanitize
   * @returns {string} - The sanitized file name
   */
  sanitizeFileName(fileName) {
    // If the filename is too long, hash it
    if (fileName && fileName.length > 100) {
      const hash = crypto.createHash('md5').update(fileName).digest('hex');
      const ext = path.extname(fileName) || '.json';
      const baseName = path.basename(fileName, ext).substring(0, 20);
      return `${baseName}_${hash}${ext}`;
    }
    
    // Replace invalid characters with underscores
    let sanitized = String(fileName).replace(/[/\\?%*:|"<>]/g, '_');
    
    // Ensure the file has a .json extension if it doesn't already have an extension
    if (!path.extname(sanitized)) {
      sanitized += '.json';
    }
    
    return sanitized;
  }

  /**
   * Save a thumbnail image
   * @param {string} mediaId - The media ID
   * @param {Buffer} imageData - The image data
   * @returns {Promise<boolean>} - Whether the save was successful
   */
  async saveThumbnail(mediaId, imageData) {
    // Use the mediaId as the key, but ensure it has an image extension
    const key = `${mediaId}.jpg`;
    return await this.saveItem('thumbnails', key, imageData, { isBinary: true });
  }

  /**
   * Get a thumbnail image
   * @param {string} mediaId - The media ID
   * @returns {Promise<Buffer>} - The thumbnail image data, or null if not found
   */
  async getThumbnail(mediaId) {
    // Use the mediaId as the key, but ensure it has an image extension
    const key = `${mediaId}.jpg`;
    return await this.getItem('thumbnails', key, { isBinary: true });
  }

  /**
   * Save API response to cache
   * @param {string} endpoint - The API endpoint
   * @param {Object} params - The request parameters
   * @param {Object} data - The response data
   * @returns {Promise<boolean>} - Whether the save was successful
   */
  async cacheApiResponse(endpoint, params, data) {
    // Create a cache key from the endpoint and params
    const key = this.createApiCacheKey(endpoint, params);
    
    // Add cache metadata
    const cacheData = {
      data,
      endpoint,
      params,
      timestamp: Date.now()
    };
    
    return await this.saveItem('apiCache', key, cacheData);
  }

  /**
   * Get cached API response
   * @param {string} endpoint - The API endpoint
   * @param {Object} params - The request parameters
   * @param {Object} options - Additional options
   * @param {number} options.maxAge - Maximum age in milliseconds
   * @returns {Promise<Object>} - The cached response data, or null if not found or expired
   */
  async getCachedApiResponse(endpoint, params, options = {}) {
    // If force refresh is requested, skip cache lookup
    if (options.forceRefresh) {
      console.log(`Force refresh requested for ${endpoint}, skipping cache`);
      return null;
    }

    // Create a cache key from the endpoint and params
    const key = this.createApiCacheKey(endpoint, params);
    
    // Get the cached data
    const cacheData = await this.getItem('apiCache', key);
    
    // Check if the cache exists
    if (!cacheData) {
      return null;
    }
    
    // Check if the cache has expired
    if (options.maxAge && Date.now() - cacheData.timestamp > options.maxAge) {
      console.log(`Cache expired for ${endpoint}`);
      await this.removeItem('apiCache', key); // Clean up expired cache
      return null;
    }
    
    return cacheData.data;
  }

  /**
   * Create a cache key for an API request
   * @param {string} endpoint - The API endpoint
   * @param {Object} params - The request parameters
   * @returns {string} - The cache key
   */
  createApiCacheKey(endpoint, params) {
    // Normalize the endpoint
    const normalizedEndpoint = endpoint.replace(/^\/|\/$/g, '').replace(/\//g, '_');
    
    // If there are no params, just use the endpoint
    if (!params || Object.keys(params).length === 0) {
      return `${normalizedEndpoint}.json`;
    }
    
    // Sort the params to ensure consistent keys
    const sortedParams = {};
    Object.keys(params).sort().forEach(key => {
      sortedParams[key] = params[key];
    });
    
    // Create a hash of the params
    const paramsHash = crypto.createHash('md5').update(JSON.stringify(sortedParams)).digest('hex');
    
    return `${normalizedEndpoint}_${paramsHash}.json`;
  }
}

// Export a singleton instance
const storageManager = new StorageManager();
module.exports = storageManager;