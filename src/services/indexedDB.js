/**
 * IndexedDB service for caching thumbnails
 */

const DB_NAME = 'blinkMediaCache';
const THUMBNAIL_STORE = 'thumbnails';
// Using a higher version number to avoid conflicts with existing databases
const DB_VERSION = 3;

/**
 * Get the current database version if it exists
 * @returns {Promise<number>} - The current version or null if database doesn't exist
 */
const getCurrentVersion = () => {
  return new Promise((resolve) => {
    // Try to open without version to get current version
    const request = indexedDB.open(DB_NAME);
    
    request.onsuccess = (event) => {
      const db = event.target.result;
      const version = db.version;
      db.close();
      resolve(version);
    };
    
    request.onerror = () => {
      // If error, database might not exist yet
      resolve(null);
    };
  });
};

/**
 * Initialize the IndexedDB database with version handling
 * @returns {Promise<IDBDatabase>} - The database instance
 */
const initDB = async () => {
  try {
    // Get current version if database exists
    const currentVersion = await getCurrentVersion();
    // Use the higher of current version or our default version
    const versionToUse = currentVersion ? Math.max(currentVersion, DB_VERSION) : DB_VERSION;
    
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, versionToUse);
      
      request.onerror = (event) => {
        const error = event.target.error;
        console.error('IndexedDB error:', error);
        
        // Handle version error specifically
        if (error.name === 'VersionError') {
          console.warn('IndexedDB version conflict detected. Attempting recovery...');
          // Try again with a higher version in case of version conflict
          setTimeout(() => {
            const recoveryRequest = indexedDB.open(DB_NAME, versionToUse + 1);
            
            recoveryRequest.onsuccess = (event) => {
              resolve(event.target.result);
            };
            
            recoveryRequest.onerror = (event) => {
              reject(event.target.error);
            };
            
            recoveryRequest.onupgradeneeded = (event) => {
              const db = event.target.result;
              setupObjectStores(db);
            };
          }, 100);
        } else {
          reject(error);
        }
      };
      
      request.onsuccess = (event) => {
        resolve(event.target.result);
      };
      
      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        setupObjectStores(db);
      };
    });
  } catch (error) {
    console.error('Error initializing IndexedDB:', error);
    throw error;
  }
};

/**
 * Set up object stores and indexes
 * @param {IDBDatabase} db - The database instance
 */
const setupObjectStores = (db) => {
  // Create object store for thumbnails if it doesn't exist
  if (!db.objectStoreNames.contains(THUMBNAIL_STORE)) {
    const store = db.createObjectStore(THUMBNAIL_STORE, { keyPath: 'id' });
    store.createIndex('mediaId', 'mediaId', { unique: true });
    store.createIndex('timestamp', 'timestamp', { unique: false });
  }
};

/**
 * Save a thumbnail to the cache
 * @param {Object} thumbnail - The thumbnail object
 * @param {string} thumbnail.mediaId - The media ID
 * @param {string} thumbnail.data - The thumbnail data as base64
 * @returns {Promise<void>}
 */
export const saveThumbnail = async (thumbnail) => {
  try {
    const db = await initDB();
    
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([THUMBNAIL_STORE], 'readwrite');
      const store = transaction.objectStore(THUMBNAIL_STORE);
      
      const thumbnailObj = {
        id: thumbnail.mediaId,
        mediaId: thumbnail.mediaId,
        data: thumbnail.data,
        timestamp: new Date().getTime()
      };
      
      const request = store.put(thumbnailObj);
      
      request.onsuccess = () => {
        resolve();
      };
      
      request.onerror = (event) => {
        console.error('Error saving thumbnail:', event.target.error);
        reject(event.target.error);
      };
    });
  } catch (error) {
    console.error('Error saving thumbnail:', error);
    throw error;
  }
};

/**
 * Get a thumbnail from the cache
 * @param {string} mediaId - The media ID
 * @returns {Promise<Object|null>} - The thumbnail object or null if not found
 */
export const getThumbnailFromCache = async (mediaId) => {
  try {
    const db = await initDB();
    
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([THUMBNAIL_STORE], 'readonly');
      const store = transaction.objectStore(THUMBNAIL_STORE);
      const request = store.get(mediaId);
      
      request.onsuccess = (event) => {
        resolve(event.target.result || null);
      };
      
      request.onerror = (event) => {
        console.error('Error getting thumbnail:', event.target.error);
        reject(event.target.error);
      };
    });
  } catch (error) {
    console.error('Error getting thumbnail:', error);
    return null;
  }
};

/**
 * Clear all thumbnails from the cache
 * @returns {Promise<void>}
 */
export const clearAllThumbnails = async () => {
  try {
    const db = await initDB();
    
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([THUMBNAIL_STORE], 'readwrite');
      const store = transaction.objectStore(THUMBNAIL_STORE);
      
      const request = store.clear();
      
      request.onsuccess = () => {
        console.log('All thumbnails cleared from IndexedDB');
        resolve();
      };
      
      request.onerror = (event) => {
        console.error('Error clearing all thumbnails:', event.target.error);
        reject(event.target.error);
      };
    });
  } catch (error) {
    console.error('Error clearing all thumbnails:', error);
  }
};

/**
 * Clear old thumbnails from the cache
 * @param {number} maxAge - The maximum age in milliseconds
 * @returns {Promise<void>}
 */
export const clearOldThumbnails = async (maxAge) => {
  try {
    const db = await initDB();
    const cutoffTime = new Date().getTime() - maxAge;
    
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([THUMBNAIL_STORE], 'readwrite');
      const store = transaction.objectStore(THUMBNAIL_STORE);
      const index = store.index('timestamp');
      const range = IDBKeyRange.upperBound(cutoffTime);
      
      const request = index.openCursor(range);
      
      request.onsuccess = (event) => {
        const cursor = event.target.result;
        if (cursor) {
          cursor.delete();
          cursor.continue();
        } else {
          resolve();
        }
      };
      
      request.onerror = (event) => {
        console.error('Error clearing old thumbnails:', event.target.error);
        reject(event.target.error);
      };
    });
  } catch (error) {
    console.error('Error clearing old thumbnails:', error);
  }
};