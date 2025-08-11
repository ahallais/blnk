// API service for communicating with the Blink API
// This service uses the Electron API bridge to make requests to the Blink API
// from the main process, which bypasses CORS restrictions

import { getCachedResponse, cacheResponse, clearExpiredCache } from './cache';

/**
 * Login to the Blink API
 * @param {string} email - The user's email
 * @param {string} password - The user's password
 * @param {string} uniqueId - The unique ID for the client
 * @param {string} clientName - The name of the client
 * @param {boolean} reauth - Whether to reauth an existing client
 * @returns {Promise<Object>} - The login response
 */
export const loginUser = async (email, password, uniqueId, clientName, reauth = false) => {
  try {
    console.log(`Attempting login with uniqueId: ${uniqueId}, reauth: ${reauth ? 'true' : 'false'}`);
    
    // Use the Electron API bridge to make the request
    const data = await window.electron.blinkApi.loginUser(
      email,
      password,
      uniqueId,
      clientName,
      reauth
    );
    
    console.log('Login successful, token received');
    return data;
  } catch (error) {
    console.error('Login error:', error);
    // Add more context to the error message
    if (error.message === 'Unauthorized Access') {
      console.error('Authentication failed. Check credentials or try again later.');
    }
    throw error;
  }
};

/**
 * Verify a PIN for client verification
 * @param {number} accountId - The account ID
 * @param {number} clientId - The client ID
 * @param {string} pin - The PIN to verify
 * @param {string} authToken - The authentication token
 * @returns {Promise<Object>} - The verification response
 */
export const verifyPin = async (accountId, clientId, pin, authToken) => {
  try {
    // Use the Electron API bridge to make the request
    const data = await window.electron.blinkApi.verifyPin(
      accountId,
      clientId,
      pin,
      authToken
    );
    return data;
  } catch (error) {
    console.error('PIN verification error:', error);
    throw error;
  }
};

/**
 * Get the homescreen data
 * @param {number} accountId - The account ID
 * @param {string} authToken - The authentication token
 * @returns {Promise<Object>} - The homescreen data
 */
export const getHomescreen = async (accountId, authToken, forceRefresh = false) => {
  try {
    console.log(`Fetching homescreen data for account ${accountId}`);
    
    if (!authToken) {
      console.error('No auth token provided for homescreen request');
      throw new Error('Authentication token is required');
    }
    
    // Generate cache key
    const cacheKey = `homescreen-${accountId}`;
    
    // Check cache first
    const cachedData = await getCachedResponse(cacheKey, forceRefresh);
    if (cachedData) {
      console.log(`Using cached homescreen data for account ${accountId} (from IndexedDB)`);
      return cachedData;
    }
    
    // If not in cache, make the API request
    const data = await window.electron.blinkApi.getHomescreen(
      accountId,
      authToken,
      forceRefresh
    );
    
    // Check if we got a non-JSON response (HTML or raw)
    if (data._isHtmlResponse || data._isRawResponse || data._isNonJsonResponse) {
      console.log('Received non-JSON response from homescreen API');
      
      // If no cached data, create a default response
      const defaultResponse = {
        cameras: [],
        sync_modules: [],
        _isDefaultResponse: true,
        message: 'Unable to parse server response'
      };
      
      // Still cache this default response
      await cacheResponse(cacheKey, defaultResponse);
      return defaultResponse;
    }
    
    // Cache the response
    await cacheResponse(cacheKey, data);
    
    // Clean up expired cache entries
    clearExpiredCache();
    
    console.log(`Successfully retrieved homescreen data with ${data.cameras ? data.cameras.length : 0} cameras`);
    return data;
  } catch (error) {
    console.error('Homescreen error:', error);
    // Add more context to the error message
    if (error.message === 'Unauthorized Access') {
      console.error('Token was rejected by the server. Token might be invalid or expired.');
    }
    throw error;
  }
};

/**
 * Get media that has changed since a specific timestamp
 * @param {number} accountId - The account ID
 * @param {string} authToken - The authentication token
 * @param {string} since - The timestamp to return events since
 * @param {number} page - The page number for pagination
 * @returns {Promise<Object>} - The media data
 */
/**
 * Get media that has changed since a specific timestamp
 * @param {number} accountId - The account ID
 * @param {string} authToken - The authentication token
 * @param {string} since - The timestamp to return events since
 * @param {number} page - The page number for pagination
 * @param {boolean} forceRefresh - Whether to force a refresh
 * @returns {Promise<Object>} - The media data
 */
export const getMediaChanged = async (accountId, authToken, since, page = 1, forceRefresh = false) => {
  try {
    console.log(`Fetching media changed since ${since} for account ${accountId}, page ${page}`);
    
    if (!authToken) {
      console.error('No auth token provided for media changed request');
      throw new Error('Authentication token is required');
    }
    
    // Generate cache key using simplified format
    const cacheKey = `media-${accountId}`;
    
    // If force refresh, clear existing cache first
    if (forceRefresh) {
      console.log('Force refresh requested, clearing existing cache');
      await clearCacheEntry(cacheKey);
    } else {
      // Check cache if not forcing refresh
      const cachedData = await getCachedResponse(cacheKey);
      if (cachedData) {
        console.log('Using cached media data');
        return cachedData;
      }
    }
    
    // If not in cache or force refresh, make the API request
    const data = await window.electron.blinkApi.getMediaChanged(
      accountId,
      authToken,
      since,
      page
    );
    
    // Check if the response contains an error
    if (data._error) {
      console.error(`Media API error: ${data._error}`);
      
      // If the data came from cache, it's still usable despite the error
      if (data._fromCache) {
        console.log('Using cached data despite network error');
        
        // Add alert info to the response
        return {
          ...data,
          _alert: {
            severity: 'warning',
            message: `Using cached data. Network error: ${data._error}`
          }
        };
      }
      
      // Try to get data from cache as fallback
      const cachedData = await getCachedResponse(cacheKey, false);
      if (cachedData) {
        console.log('Using cached data as fallback after API error');
        return {
          ...cachedData,
          _alert: {
            severity: 'error',
            message: `Failed to fetch latest data: ${data._error}`
          }
        };
      }
      
      // If no cached data available, return the error response with alert info
      return {
        media: [],
        _isErrorResponse: true,
        _alert: {
          severity: 'error',
          message: data._error || 'Failed to retrieve media data'
        }
      };
    }
    
    // Check if we got a non-JSON response (HTML or raw)
    if (data._isHtmlResponse || data._isRawResponse || data._isNonJsonResponse) {
      console.log('Received non-JSON response from media changed API');
      
      // If we have cached data, use it instead
      const cachedData = await getCachedResponse(cacheKey, false);
      if (cachedData) {
        console.log('Using cached data due to non-JSON response');
        return {
          ...cachedData,
          _alert: {
            severity: 'warning',
            message: 'Using cached data. Server returned an invalid response.'
          }
        };
      }
      
      // If no cached data, return an empty media array with alert
      const defaultResponse = {
        media: [],
        _isDefaultResponse: true,
        _alert: {
          severity: 'error',
          message: 'Unable to parse server response'
        }
      };
      
      // Still cache this default response
      await cacheResponse(cacheKey, defaultResponse);
      return defaultResponse;
    }
    
    // Fix thumbnail paths to use proper .jpg extension
    if (data.media && Array.isArray(data.media)) {
      data.media = data.media.map(item => {
        if (item.thumbnail && item.thumbnail.endsWith('_jpg')) {
          return {
            ...item,
            thumbnail: item.thumbnail.replace(/_jpg$/, '.jpg')
          };
        }
        return item;
      });
    }
    
    // Cache the successful response
    await cacheResponse(cacheKey, data);
    
    // Clean up expired cache entries
    clearExpiredCache();
    
    console.log(`Successfully retrieved media data with ${data.media ? data.media.length : 0} items`);
    return data;
  } catch (error) {
    console.error('Media changed error:', error);
    
    // Add more context to the error message
    let errorMessage = error.message;
    if (error.message === 'Unauthorized Access') {
      console.error('Token was rejected by the server. Token might be invalid or expired.');
      errorMessage = 'Authentication failed. Your session may have expired.';
    }
    
    // Try to get data from cache as fallback
    const cacheKey = `media-${accountId}-${since}-${page}`;
    const cachedData = await getCachedResponse(cacheKey, false);
    
    if (cachedData) {
      console.log('Using cached data after exception');
      return {
        ...cachedData,
        _alert: {
          severity: 'error',
          message: errorMessage
        }
      };
    }
    
    // If no cached data, return an error response
    return {
      media: [],
      _isErrorResponse: true,
      _alert: {
        severity: 'error',
        message: errorMessage
      }
    };
  }
};

/**
 * Get media changed with hardcoded date, bypassing cache
 * @param {number} accountId - The account ID
 * @param {string} authToken - The authentication token
 * @returns {Promise<Object>} - The media data
 */
export const getMediaChangedNoCache = async (accountId, authToken) => {
  try {
    console.log(`Fetching media changed with hardcoded date for account ${accountId}`);
    
    if (!authToken) {
      console.error('No auth token provided for media changed request');
      throw new Error('Authentication token is required');
    }

    // Generate cache key using simplified format
    const cacheKey = `media-${accountId}`;

    // Make the API request through the Electron bridge
    const data = await window.electron.blinkApi.getMediaChangedNoCache(
      accountId,
      authToken
    );

    // Check if the response contains an error
    if (data._error) {
      console.error(`Media API error: ${data._error}`);
      const errorResponse = {
        media: [],
        _isErrorResponse: true,
        _alert: {
          severity: 'error',
          message: data._error || 'Failed to retrieve media data'
        }
      };
      // Cache error response
      await cacheResponse(cacheKey, errorResponse);
      return errorResponse;
    }

    // Check if we got a non-JSON response
    if (data._isHtmlResponse || data._isRawResponse || data._isNonJsonResponse) {
      console.log('Received non-JSON response from media changed API');
      const errorResponse = {
        media: [],
        _isDefaultResponse: true,
        _alert: {
          severity: 'error',
          message: 'Unable to parse server response'
        }
      };
      // Cache error response
      await cacheResponse(cacheKey, errorResponse);
      return errorResponse;
    }

    // Fix thumbnail paths to use proper .jpg extension
    if (data.media && Array.isArray(data.media)) {
      data.media = data.media.map(item => {
        if (item.thumbnail && item.thumbnail.endsWith('_jpg')) {
          return {
            ...item,
            thumbnail: item.thumbnail.replace(/_jpg$/, '.jpg')
          };
        }
        return item;
      });
    }

    // Cache successful response
    console.log('Caching successful media response');
    await cacheResponse(cacheKey, data);

    console.log(`Successfully retrieved media data with ${data.media ? data.media.length : 0} items`);
    return data;
  } catch (error) {
    console.error('Media changed error:', error);
    
    // Add more context to the error message
    let errorMessage = error.message;
    if (error.message === 'Unauthorized Access') {
      console.error('Token was rejected by the server. Token might be invalid or expired.');
      errorMessage = 'Authentication failed. Your session may have expired.';
    }
    
    const errorResponse = {
      media: [],
      _isErrorResponse: true,
      _alert: {
        severity: 'error',
        message: errorMessage
      }
    };
    
    // Cache error response
    const cacheKey = `media-${accountId}`;
    await cacheResponse(cacheKey, errorResponse);
    
    return errorResponse;
  }
};

/**
 * Get a thumbnail image
 * @param {string} thumbnailPath - The path to the thumbnail
 * @param {string} authToken - The authentication token
 * @returns {Promise<string>} - The thumbnail image data as base64
 */
export const getThumbnail = async (thumbnailPath, authToken, metadata = {}) => {
  try {
    console.log(`Getting thumbnail for ${metadata.device_name || 'unknown device'}`);
    
    // Use the Electron API bridge to make the request
    const base64Data = await window.electron.blinkApi.getThumbnail(
      thumbnailPath,
      authToken,
      metadata
    );
    return `data:image/jpeg;base64,${base64Data}`;
  } catch (error) {
    console.error('Thumbnail error:', error);
    throw error;
  }
};

/**
 * Clean up old thumbnails
 * @param {number} maxAgeMs - Maximum age in milliseconds (default: 7 days)
 * @returns {Promise<Object>} - Result of the cleanup operation
 */
export const cleanupThumbnails = async (maxAgeMs = 7 * 24 * 60 * 60 * 1000) => {
  try {
    return await window.electron.blinkApi.cleanupThumbnails(maxAgeMs);
  } catch (error) {
    console.error('Error cleaning up thumbnails:', error);
    throw error;
  }
};

/**
 * Download a video file
 * @param {string} videoPath - The path to the video
 * @param {string} authToken - The authentication token
 * @param {Object} metadata - Additional metadata for the video
 * @returns {Promise<Object>} - Result of the download operation
 */
export const downloadVideo = async (videoPath, authToken, metadata = {}) => {
  try {
    console.log(`Downloading video for ${metadata.device_name || 'unknown device'}`);
    
    // Use the Electron API bridge to make the request
    const result = await window.electron.blinkApi.downloadVideo(
      videoPath,
      authToken,
      metadata
    );
    
    if (result.success) {
      console.log(`Video downloaded successfully to: ${result.filePath}`);
    } else {
      console.error(`Video download failed: ${result.message}`);
    }
    
    return result;
  } catch (error) {
    console.error('Video download error:', error);
    throw error;
  }
};

/**
 * Request a live video stream for a camera
 * @param {number} accountId - The account ID
 * @param {number} networkId - The network ID
 * @param {number} cameraId - The camera ID
 * @param {string} authToken - The authentication token
 * @returns {Promise<Object>} - The liveview response containing RTSP URL
 */
export const requestLiveview = async (accountId, networkId, cameraId, authToken) => {
  try {
    console.log(`Requesting liveview for camera ${cameraId}`);
    
    if (!authToken) {
      console.error('No auth token provided for liveview request');
      throw new Error('Authentication token is required');
    }

    // Use the Electron API bridge to make the request
    const data = await window.electron.blinkApi.requestLiveview(
      accountId,
      networkId,
      cameraId,
      authToken
    );

    console.log('Liveview request successful');
    return data;
  } catch (error) {
    console.error('Liveview request error:', error);
    throw error;
  }
};

/**
 * Check if a response is a non-JSON response
 * @param {Object} response - The response to check
 * @returns {boolean} - Whether the response is a non-JSON response
 */
export const isNonJsonResponse = (response) => {
  return !!(
    response &&
    (response._isHtmlResponse ||
     response._isRawResponse ||
     response._isNonJsonResponse ||
     response._isDefaultResponse)
  );
};

/**
 * Get diagnostic information about a response
 * @param {Object} response - The response to get diagnostic information for
 * @returns {Object} - Diagnostic information about the response
 */
export const getResponseDiagnostics = (response) => {
  if (!response) {
    return { type: 'null', message: 'Response is null or undefined' };
  }
  
  if (response._isHtmlResponse) {
    return {
      type: 'html',
      message: 'Response is HTML content',
      statusCode: response.statusCode,
      timestamp: response.timestamp,
      url: response.url,
      contentPreview: response.content ? response.content.substring(0, 100) + '...' : 'No content'
    };
  }
  
  if (response._isRawResponse) {
    return {
      type: 'raw',
      message: 'Response is raw content (not JSON or HTML)',
      statusCode: response.statusCode,
      timestamp: response.timestamp,
      url: response.url,
      contentPreview: response.content ? response.content.substring(0, 100) + '...' : 'No content'
    };
  }
  
  if (response._isNonJsonResponse || response._isDefaultResponse) {
    return {
      type: 'default',
      message: response.message || 'Default response due to parsing error',
      isDefault: true
    };
  }
  
  return { type: 'json', message: 'Valid JSON response' };
};