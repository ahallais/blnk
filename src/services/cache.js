/**
 * Cache service for API responses
 * This service uses file-based storage to cache API responses
 */

import { isOlderThanMinutes } from '../utils/dateHelpers';
import {
  cacheApiResponse,
  getCachedApiResponse,
  clearStore
} from './fileStorage';

// No TTL for homescreen cache - it will never expire unless manually refreshed
// Set TTL for different types of cache
const CACHE_TTL_MINUTES = {
  media: 60, // 1 hour TTL for media cache
  homescreen: null, // No TTL for homescreen cache
  default: 120 // 2 hours default TTL
};
const FORCE_REFRESH_FLAG = 'force-refresh';
const API_CACHE_STORE = 'apiCache';

/**
 * Get a cached API response
 * @param {string} key - The cache key
 * @param {boolean} forceRefresh - Whether to force a refresh
 * @returns {Promise<Object|null>} - The cached response or null if not found or expired
 */
export const getCachedResponse = async (key, forceRefresh = false) => {
  // If force refresh is requested, skip cache lookup
  if (forceRefresh) {
    console.log(`Force refresh requested for ${key}, skipping cache`);
    return null;
  }
  
  try {
    // Extract endpoint and params from the key
    // This is a simplified approach - in a real implementation, 
    // we would need a more robust way to parse the key
    const parts = key.split('_');
    const endpoint = parts[0];
    
    // Create a params object from the remaining parts
    const params = {};
    if (parts.length > 1) {
      params.id = parts[1];
    }
    
    const cachedData = await getCachedApiResponse(endpoint, params);
    
    if (cachedData) {
      console.log(`Cache hit for ${key}`);
      return cachedData;
    } else {
      console.log(`Cache miss for ${key}`);
      return null;
    }
  } catch (error) {
    console.error('Error getting cached response:', error);
    return null; // Return null to allow fallback to API
  }
};

/**
 * Cache an API response
 * @param {string} key - The cache key
 * @param {Object} data - The data to cache
 * @returns {Promise<void>}
 */
export const cacheResponse = async (key, data) => {
  // Don't try to cache null or undefined data
  if (data === null || data === undefined) {
    console.log(`Skipping cache for ${key} - no data to cache`);
    return;
  }
  
  try {
    // Extract endpoint and params from the key
    // This is a simplified approach - in a real implementation, 
    // we would need a more robust way to parse the key
    const parts = key.split('_');
    const endpoint = parts[0];
    
    // Create a params object from the remaining parts
    const params = {};
    if (parts.length > 1) {
      params.id = parts[1];
    }
    
    await cacheApiResponse(endpoint, params, data);
    console.log(`Cached response for ${key}`);
  } catch (error) {
    console.error('Error caching response:', error);
    // Don't throw, just log the error and continue
    // This ensures API calls still work even if caching fails
  }
};

/**
 * Clear expired cache entries
 * Note: In our file-based implementation, we don't have a direct way to clear
 * expired entries based on timestamp. This would require additional implementation
 * in the storage manager to track and manage expiration.
 * @returns {Promise<void>}
 */
export const clearExpiredCache = async () => {
  try {
    console.log('Clearing expired cache entries');
    
    // Get all cached responses
    const cachedResponses = await getCachedApiResponse();
    if (!cachedResponses) return;
    
    // Check each cached response
    for (const [endpoint, responses] of Object.entries(cachedResponses)) {
      for (const [key, data] of Object.entries(responses)) {
        // Get TTL for this type of cache
        const ttl = CACHE_TTL_MINUTES[endpoint] || CACHE_TTL_MINUTES.default;
        
        // Skip if no TTL (permanent cache)
        if (ttl === null) continue;
        
        // Check if cache is expired
        if (data.timestamp && isOlderThanMinutes(new Date(data.timestamp), ttl)) {
          console.log(`Clearing expired cache for ${endpoint}/${key}`);
          await clearCacheEntry(`${endpoint}_${key}`);
        }
      }
    }
    
    console.log('Finished clearing expired cache entries');
  } catch (error) {
    console.error('Error clearing expired cache:', error);
    // Don't throw, just log the error
  }
};

/**
 * Clear a specific cache entry
 * @param {string} key - The cache key to clear
 * @returns {Promise<void>}
 */
export const clearCacheEntry = async (key) => {
  if (!key) {
    console.warn('Attempted to clear cache entry with invalid key');
    return;
  }
  
  try {
    console.log(`Clearing cache entry for ${key}`);
    
    // Extract endpoint and params from the key
    const parts = key.split('_');
    const endpoint = parts[0];
    
    // Create a params object from the remaining parts
    const params = {};
    if (parts.length > 1) {
      params.id = parts[1];
    }
    
    // Remove the specific cache entry
    await clearStore(`${API_CACHE_STORE}/${endpoint}/${params.id || 'default'}`);
    console.log(`Cache entry for ${key} cleared successfully`);
  } catch (error) {
    console.error('Error clearing cache entry:', error);
    // Don't throw, just log the error
  }
};

/**
 * Clear all cache entries for a specific account
 * @param {number} accountId - The account ID
 * @returns {Promise<void>}
 */
export const clearAccountCache = async (accountId) => {
  if (!accountId) {
    console.warn('Attempted to clear account cache with invalid account ID');
    return;
  }
  
  try {
    console.log(`Clearing all cache entries for account ${accountId}`);
    
    // In our implementation, we would need to find and remove all files related to this account
    // This is a simplified approach that doesn't actually remove the files
    // A more complete implementation would require additional functionality
    console.log(`Cleared cache entries for account ${accountId} (not fully implemented)`);
  } catch (error) {
    console.error('Error clearing account cache:', error);
    // Don't throw, just log the error
  }
};

/**
 * Clear all cache entries
 * @returns {Promise<void>}
 */
export const clearAllCache = async () => {
  try {
    console.log('Clearing all cache entries');
    await clearStore(API_CACHE_STORE);
    console.log('All cache entries cleared');
  } catch (error) {
    console.error('Error clearing all cache:', error);
    // Don't throw, just log the error
  }
};