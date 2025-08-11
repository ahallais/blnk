/**
 * File Storage Service for the renderer process
 * Provides an interface to the main process storage system
 */

/**
 * Save an item to a store
 * @param {string} store - The store name
 * @param {string} key - The item key
 * @param {any} data - The data to save
 * @param {Object} options - Additional options
 * @returns {Promise<boolean>} - Whether the save was successful
 */
export const saveItem = async (store, key, data, options = {}) => {
  try {
    // Check if we're running in Electron
    if (window.electron && window.electron.storageApi) {
      return await window.electron.storageApi.saveItem(store, key, data, options);
    }
    
    // Fallback to localStorage for development without Electron
    const storeKey = `${store}:${key}`;
    localStorage.setItem(storeKey, JSON.stringify({
      data,
      timestamp: Date.now()
    }));
    return true;
  } catch (error) {
    console.error(`Error saving item to ${store}/${key}:`, error);
    return false;
  }
};

/**
 * Get an item from a store
 * @param {string} store - The store name
 * @param {string} key - The item key
 * @param {Object} options - Additional options
 * @returns {Promise<any>} - The item data, or null if not found
 */
export const getItem = async (store, key, options = {}) => {
  try {
    // Check if we're running in Electron
    if (window.electron && window.electron.storageApi) {
      return await window.electron.storageApi.getItem(store, key, options);
    }
    
    // Fallback to localStorage for development without Electron
    const storeKey = `${store}:${key}`;
    const item = localStorage.getItem(storeKey);
    if (!item) return null;
    
    try {
      const parsed = JSON.parse(item);
      return parsed.data;
    } catch (parseError) {
      console.warn(`Failed to parse item from ${store}/${key}:`, parseError);
      return null;
    }
  } catch (error) {
    console.error(`Error getting item from ${store}/${key}:`, error);
    return null;
  }
};

/**
 * Check if an item exists in a store
 * @param {string} store - The store name
 * @param {string} key - The item key
 * @returns {Promise<boolean>} - Whether the item exists
 */
export const hasItem = async (store, key) => {
  try {
    // Check if we're running in Electron
    if (window.electron && window.electron.storageApi) {
      return await window.electron.storageApi.hasItem(store, key);
    }
    
    // Fallback to localStorage for development without Electron
    const storeKey = `${store}:${key}`;
    return localStorage.getItem(storeKey) !== null;
  } catch (error) {
    console.error(`Error checking if item exists in ${store}/${key}:`, error);
    return false;
  }
};

/**
 * Remove an item from a store
 * @param {string} store - The store name
 * @param {string} key - The item key
 * @returns {Promise<boolean>} - Whether the removal was successful
 */
export const removeItem = async (store, key) => {
  try {
    // Check if we're running in Electron
    if (window.electron && window.electron.storageApi) {
      return await window.electron.storageApi.removeItem(store, key);
    }
    
    // Fallback to localStorage for development without Electron
    const storeKey = `${store}:${key}`;
    localStorage.removeItem(storeKey);
    return true;
  } catch (error) {
    console.error(`Error removing item from ${store}/${key}:`, error);
    return false;
  }
};

/**
 * Clear all items in a store
 * @param {string} store - The store name
 * @returns {Promise<boolean>} - Whether the clear was successful
 */
export const clearStore = async (store) => {
  try {
    // Check if we're running in Electron
    if (window.electron && window.electron.storageApi) {
      return await window.electron.storageApi.clearStore(store);
    }
    
    // Fallback to localStorage for development without Electron
    // Remove all items that start with the store prefix
    const keys = Object.keys(localStorage);
    const storePrefix = `${store}:`;
    
    keys.forEach(key => {
      if (key.startsWith(storePrefix)) {
        localStorage.removeItem(key);
      }
    });
    
    return true;
  } catch (error) {
    console.error(`Error clearing store ${store}:`, error);
    return false;
  }
};

/**
 * List all items in a store
 * @param {string} store - The store name
 * @returns {Promise<string[]>} - Array of item keys
 */
export const listItems = async (store) => {
  try {
    // Check if we're running in Electron
    if (window.electron && window.electron.storageApi) {
      return await window.electron.storageApi.listItems(store);
    }
    
    // Fallback to localStorage for development without Electron
    const keys = Object.keys(localStorage);
    const storePrefix = `${store}:`;
    
    // Filter keys that belong to this store and remove the prefix
    return keys
      .filter(key => key.startsWith(storePrefix))
      .map(key => key.substring(storePrefix.length));
  } catch (error) {
    console.error(`Error listing items in store ${store}:`, error);
    return [];
  }
};

/**
 * Save a thumbnail image
 * @param {string} mediaId - The media ID
 * @param {string|Buffer} imageData - The image data (base64 string or Buffer)
 * @returns {Promise<boolean>} - Whether the save was successful
 */
export const saveThumbnail = async (mediaId, imageData) => {
  try {
    // Check if we're running in Electron
    if (window.electron && window.electron.storageApi) {
      return await window.electron.storageApi.saveThumbnail(mediaId, imageData);
    }
    
    // Fallback to localStorage for development without Electron
    // For thumbnails, we'll store them as base64 strings
    const key = `thumbnails:${mediaId}`;
    const base64Data = typeof imageData === 'string' ? imageData : imageData.toString('base64');
    
    localStorage.setItem(key, JSON.stringify({
      data: base64Data,
      timestamp: Date.now()
    }));
    
    return true;
  } catch (error) {
    console.error(`Error saving thumbnail for ${mediaId}:`, error);
    return false;
  }
};

/**
 * Get a thumbnail image
 * @param {string} mediaId - The media ID
 * @returns {Promise<string>} - The thumbnail image data as base64, or null if not found
 */
export const getThumbnail = async (mediaId) => {
  try {
    // Check if we're running in Electron
    if (window.electron && window.electron.storageApi) {
      return await window.electron.storageApi.getThumbnail(mediaId);
    }
    
    // Fallback to localStorage for development without Electron
    const key = `thumbnails:${mediaId}`;
    const item = localStorage.getItem(key);
    if (!item) return null;
    
    try {
      const parsed = JSON.parse(item);
      return parsed.data;
    } catch (parseError) {
      console.warn(`Failed to parse thumbnail for ${mediaId}:`, parseError);
      return null;
    }
  } catch (error) {
    console.error(`Error getting thumbnail for ${mediaId}:`, error);
    return null;
  }
};

/**
 * Cache an API response
 * @param {string} endpoint - The API endpoint
 * @param {Object} params - The request parameters
 * @param {Object} data - The response data
 * @returns {Promise<boolean>} - Whether the cache was successful
 */
export const cacheApiResponse = async (endpoint, params, data) => {
  try {
    // Check if we're running in Electron
    if (window.electron && window.electron.storageApi) {
      return await window.electron.storageApi.cacheApiResponse(endpoint, params, data);
    }
    
    // Fallback to localStorage for development without Electron
    // Create a cache key from the endpoint and params
    const key = createApiCacheKey(endpoint, params);
    const storeKey = `apiCache:${key}`;
    
    localStorage.setItem(storeKey, JSON.stringify({
      data,
      endpoint,
      params,
      timestamp: Date.now()
    }));
    
    return true;
  } catch (error) {
    console.error(`Error caching API response for ${endpoint}:`, error);
    return false;
  }
};

/**
 * Get a cached API response
 * @param {string} endpoint - The API endpoint
 * @param {Object} params - The request parameters
 * @param {Object} options - Additional options
 * @param {number} options.maxAge - Maximum age in milliseconds
 * @returns {Promise<Object>} - The cached response data, or null if not found or expired
 */
export const getCachedApiResponse = async (endpoint, params, options = {}) => {
  try {
    // Check if we're running in Electron
    if (window.electron && window.electron.storageApi) {
      return await window.electron.storageApi.getCachedApiResponse(endpoint, params, options);
    }
    
    // Fallback to localStorage for development without Electron
    // Create a cache key from the endpoint and params
    const key = createApiCacheKey(endpoint, params);
    const storeKey = `apiCache:${key}`;
    
    const item = localStorage.getItem(storeKey);
    if (!item) return null;
    
    try {
      const parsed = JSON.parse(item);
      
      // Check if the cache has expired
      if (options.maxAge && Date.now() - parsed.timestamp > options.maxAge) {
        console.log(`Cache expired for ${endpoint}`);
        return null;
      }
      
      return parsed.data;
    } catch (parseError) {
      console.warn(`Failed to parse API cache for ${endpoint}:`, parseError);
      return null;
    }
  } catch (error) {
    console.error(`Error getting cached API response for ${endpoint}:`, error);
    return null;
  }
};

/**
 * Create a cache key for an API request
 * Helper function for localStorage fallback
 * @param {string} endpoint - The API endpoint
 * @param {Object} params - The request parameters
 * @returns {string} - The cache key
 */
const createApiCacheKey = (endpoint, params) => {
  // Normalize the endpoint
  const normalizedEndpoint = endpoint.replace(/^\/|\/$/g, '').replace(/\//g, '_');
  
  // If there are no params, just use the endpoint
  if (!params || Object.keys(params).length === 0) {
    return normalizedEndpoint;
  }
  
  // Sort the params to ensure consistent keys
  const sortedParams = {};
  Object.keys(params).sort().forEach(key => {
    sortedParams[key] = params[key];
  });
  
  // Create a simple hash of the params
  const paramsStr = JSON.stringify(sortedParams);
  let hash = 0;
  for (let i = 0; i < paramsStr.length; i++) {
    const char = paramsStr.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  
  return `${normalizedEndpoint}_${Math.abs(hash)}`;
};