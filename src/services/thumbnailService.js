import { getThumbnail, cleanupThumbnails as apiCleanupThumbnails } from './api';
import { getThumbnail as getStoredThumbnail, saveThumbnail as saveStoredThumbnail, clearStore } from './fileStorage';

// Clear thumbnails older than 7 days
const THUMBNAIL_MAX_AGE = 7 * 24 * 60 * 60 * 1000;
const THUMBNAILS_STORE = 'thumbnails';
const IMAGE_SERVER_URL = 'http://localhost:3001';

/**
 * Helper function to check if an image exists in the cache
 * @param {string} mediaId - The media ID
 * @returns {Promise<boolean>} - Whether the image exists
 */
const checkImageExists = async (mediaId) => {
  try {
    // Make a HEAD request to check if the image exists
    const response = await fetch(`${IMAGE_SERVER_URL}/images/thumbnails/${mediaId}`, {
      method: 'HEAD'
    });
    return response.ok;
  } catch (error) {
    console.warn(`Error checking if image exists: ${error.message}`);
    return false;
  }
};

/**
 * Function to fetch and cache an image if it doesn't exist
 * @param {string} thumbnailPath - The path to the thumbnail
 * @param {string} mediaId - The media ID
 * @param {string} authToken - The authentication token
 * @param {Object} metadata - Additional metadata for the thumbnail
 * @returns {Promise<void>}
 */
const fetchAndCacheImage = async (thumbnailPath, mediaId, authToken, metadata) => {
  try {
    console.log(`Fetching and caching image for media ID: ${mediaId}`);
    // Use the existing API to fetch and cache the image
    // This will save the image to disk but we'll ignore the returned base64 data
    await getThumbnail(thumbnailPath, authToken, {
      id: mediaId,
      ...metadata
    });
  } catch (error) {
    console.error(`Error fetching and caching image: ${error.message}`);
    throw error;
  }
};

/**
 * Get a thumbnail with caching
 * @param {string} thumbnailPath - The path to the thumbnail
 * @param {string} mediaId - The media ID
 * @param {string} authToken - The authentication token
 * @param {Object} metadata - Additional metadata for the thumbnail
 * @returns {Promise<string>} - The thumbnail URL or data URL
 */
export const getCachedThumbnail = async (thumbnailPath, mediaId, authToken, metadata = {}, forceRefresh = false) => {
  try {
    // If we have a mediaId, we can generate a direct URL to the image
    if (mediaId) {
      // Generate URL to the image server
      const imageUrl = `${IMAGE_SERVER_URL}/images/thumbnails/${mediaId}`;
      console.log("BBBB"+thumbnailPath);
      console.log("BBBB"+thumbnailPath);
      
      // If the image doesn't exist in cache yet or force refresh is requested, fetch it first
      if (forceRefresh || !(await checkImageExists(mediaId))) {
        console.log(`Image not in cache or force refresh requested for media ID: ${mediaId}`);
        // Fetch the image to ensure it's in the cache
        await fetchAndCacheImage(thumbnailPath, mediaId, authToken, metadata);
      } else {
        console.log(`Using direct URL for cached thumbnail with media ID: ${mediaId}`);
      }
      
      return imageUrl;
    }
    
    // Fallback to the old method if no mediaId is provided
    console.log(`No mediaId provided, falling back to base64 data for thumbnail`);
    
    // If forceRefresh is true, skip cache lookup
    if (!forceRefresh) {
      // Try to get from cache first
      let cachedThumbnail = null;
      try {
        cachedThumbnail = await getStoredThumbnail(mediaId || 'unknown');
      } catch (cacheError) {
        console.warn(`Cache retrieval error:`, cacheError);
        // Continue execution even if cache retrieval fails
      }
      
      if (cachedThumbnail) {
        console.log(`Using cached thumbnail data`);
        return cachedThumbnail;
      }
    }
    
    console.log(`Fetching thumbnail data`);
    
    // If not in cache or force refresh, fetch from API with metadata
    const thumbnailData = await getThumbnail(thumbnailPath, authToken, metadata);
    
    // Save to cache if we have a mediaId, but don't block on cache errors
    if (mediaId) {
      try {
        await saveStoredThumbnail(mediaId, thumbnailData);
      } catch (saveError) {
        console.warn(`Failed to save thumbnail to cache:`, saveError);
        // Continue execution even if cache save fails
      }
    }
    
    return thumbnailData;
  } catch (error) {
    console.error('Error getting cached thumbnail:', error);
    // If we can't get the thumbnail at all, rethrow to let component handle it
    throw error;
  }
};

/**
 * Clear all thumbnails from both caches
 * @returns {Promise<void>}
 */
export const clearAllThumbnailCache = async () => {
  try {
    // Clear file-based storage cache
    await clearStore(THUMBNAILS_STORE);
    
    // Clear file system cache
    await apiCleanupThumbnails(0); // 0 age will clear all
    
    console.log('All thumbnail caches cleared');
  } catch (error) {
    console.error('Error clearing all thumbnail caches:', error);
    throw error;
  }
};

/**
 * Clear old thumbnails from the cache
 */
export const cleanupThumbnailCache = async () => {
  try {
    // For file-based storage, we'll rely on the file system cleanup
    // since we don't have a direct way to clear old items based on age
    // in our current implementation
    
    // Clean up file system cache
    await apiCleanupThumbnails(THUMBNAIL_MAX_AGE);
    
    console.log('Thumbnail cache cleanup completed');
  } catch (error) {
    console.error('Error cleaning up thumbnail cache:', error);
  }
};