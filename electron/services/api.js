const https = require('https');
const { URL } = require('url');
const fs = require('fs');
const path = require('path');
const { app } = require('electron');

// Base URL for the API
let baseUrl = 'https://rest-prod.immedia-semi.com';
// Import cache utilities
const { getVideoCachePath } = require('./cacheUtils');

const { getCacheBasePath, getJsonCachePath, getImageCachePath, getAuthCachePath } = require('./cacheUtils');

// No TTL for homescreen cache - it will never expire unless manually refreshed
const HOMESCREEN_CACHE_TTL = null;

// Get the JSON cache directory path
const CACHE_DIR = getJsonCachePath();

/**
 * Helper function to make HTTP requests
 * @param {string} url - The URL to request
 * @param {Object} options - The request options
 * @param {string|Object} body - The request body
 * @returns {Promise<Object>} - The response data
 */
const makeRequest = (url, options = {}, body = null) => {
  return new Promise((resolve, reject) => {
    const parsedUrl = new URL(url);
    
    const requestOptions = {
      hostname: parsedUrl.hostname,
      path: parsedUrl.pathname + parsedUrl.search,
      method: options.method || 'GET',
      headers: options.headers || {},
    };

    console.log(`Making request to ${url} with method ${requestOptions.method}`);
    if (options.headers && options.headers['TOKEN-AUTH']) {
      console.log('Request includes authentication token');
    }
    
    const req = https.request(requestOptions, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        // Check if response is successful based on status code
        if (res.statusCode >= 200 && res.statusCode < 300) {
          // First try to parse as JSON
          try {
            const parsedData = JSON.parse(data);
            
            // Log the full JSON response if this is a homescreen request
            if (url.includes('/accounts/') && url.includes('/homescreen')) {
              console.log('Full homescreen API response:');
              console.log(JSON.stringify(parsedData, null, 2));
            }
            
            console.log(`Request to ${url} successful with status ${res.statusCode}`);
            resolve(parsedData);
          } catch (parseError) {
            // If JSON parsing fails, check if it's HTML
            if (data.trim().startsWith('<!DOCTYPE html>') || data.trim().startsWith('<html')) {
              console.log(`Request to ${url} returned HTML content`);
              console.log(`HTML response (first 200 chars): ${data.substring(0, 200)}...`);
              
              // Return the raw HTML content
              resolve({
                _isHtmlResponse: true,
                content: data,
                statusCode: res.statusCode,
                url: url,
                timestamp: new Date().toISOString()
              });
            } else {
              // If it's neither valid JSON nor HTML, log the error but still return the raw content
              console.warn(`Response is neither valid JSON nor HTML: ${parseError.message}`);
              console.log(`Raw response (first 200 chars): ${data.substring(0, 200)}...`);
              
              // Save the problematic response to a file for debugging
              try {
                const debugDir = path.join(app.getPath('userData'), 'debug-responses');
                if (!fs.existsSync(debugDir)) {
                  fs.mkdirSync(debugDir, { recursive: true });
                }
                const timestamp = new Date().toISOString().replace(/:/g, '-');
                const debugFile = path.join(debugDir, `response-${timestamp}.txt`);
                fs.writeFileSync(debugFile, data);
                console.log(`Saved problematic response to ${debugFile}`);
              } catch (fileError) {
                console.error('Failed to save debug response:', fileError);
              }
              
              resolve({
                _isRawResponse: true,
                content: data,
                statusCode: res.statusCode,
                url: url,
                timestamp: new Date().toISOString()
              });
            }
          }
        } else {
          // Handle error status codes
          try {
            // Try to parse error response as JSON
            const errorData = JSON.parse(data);
            console.error(`Request failed with status code ${res.statusCode}: ${JSON.stringify(errorData)}`);
            
            if (res.statusCode === 401) {
              reject(new Error('Unauthorized Access'));
            } else {
              reject(new Error(errorData.message || `Request failed with status code ${res.statusCode}`));
            }
          } catch (parseError) {
            // If error response isn't JSON, return raw error
            console.error(`Request failed with status code ${res.statusCode}, non-JSON response`);
            reject(new Error(`Request failed with status code ${res.statusCode}`));
          }
        }
      });
    });
    
    req.on('error', (error) => {
      console.error(`Request error: ${error.message}`);
      reject(error);
    });
    
    if (body) {
      const stringBody = typeof body === 'string' ? body : JSON.stringify(body);
      if (options.method === 'POST') {
        console.log(`Request body: ${stringBody}`);
      }
      req.write(stringBody);
    }
    
    req.end();
  });
};

/**
 * Update the base URL based on the account tier
 * @param {string} tier - The account tier
 * @returns {string} - The updated base URL
 */
const updateBaseUrl = (tier) => {
  baseUrl = `https://rest-${tier}.immedia-semi.com`;
  return baseUrl;
};

/**
 * Login to the Blink API
 * @param {string} email - The user's email
 * @param {string} password - The user's password
 * @param {string} uniqueId - The unique ID for the client
 * @param {string} clientName - The name of the client
 * @param {boolean} reauth - Whether to reauth an existing client
 * @returns {Promise<Object>} - The login response
 */
const loginUser = async (email, password, uniqueId, clientName, reauth = false) => {
  try {
    console.log(`Attempting login with uniqueId: ${uniqueId}, reauth: ${reauth ? 'true' : 'false'}`);
    
    const requestBody = {
      email,
      password,
      unique_id: uniqueId,
      client_name: clientName,
      device_identifier: uniqueId
    };
    
    if (reauth) {
      console.log('Setting reauth parameter to true');
      requestBody.reauth = 'true';
    }
    
    const data = await makeRequest(
      `${baseUrl}/api/v5/account/login`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      },
      requestBody
    );
    
    // Update base URL based on region/tier
    if (data.account && data.account.tier) {
      const newBaseUrl = updateBaseUrl(data.account.tier);
      console.log(`Updated base URL to ${newBaseUrl} based on account tier ${data.account.tier}`);
    }
    
    console.log('Login successful, token received');
    return data;
  } catch (error) {
    console.error('Login error:', error);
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
const verifyPin = async (accountId, clientId, pin, authToken) => {
  try {
    return await makeRequest(
      `${baseUrl}/api/v4/account/${accountId}/client/${clientId}/pin/verify`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'TOKEN-AUTH': authToken,
        },
      },
      { pin }
    );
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
/**
 * Get the homescreen cache file path for an account
 * @param {number} accountId - The account ID
 * @returns {string} - The cache file path
 */
const getHomescreenCachePath = (accountId) => {
  return path.join(CACHE_DIR, `homescreen-${accountId}.json`);
};

/**
 * Save homescreen data to cache
 * @param {number} accountId - The account ID
 * @param {Object} data - The homescreen data
 */
const saveHomescreenToCache = (accountId, data) => {
  try {
    const cachePath = getHomescreenCachePath(accountId);
    const cacheData = {
      data,
      timestamp: Date.now()
    };
    fs.writeFileSync(cachePath, JSON.stringify(cacheData), 'utf8');
    console.log(`Homescreen data cached for account ${accountId}`);
  } catch (error) {
    console.error('Error saving homescreen to cache:', error);
  }
};

/**
 * Get cached homescreen data
 * @param {number} accountId - The account ID
 * @param {boolean} forceRefresh - Whether to force a refresh
 * @returns {Object|null} - The cached data or null if not found or expired
 */
const getCachedHomescreen = (accountId, forceRefresh = false) => {
  try {
    if (forceRefresh) {
      console.log(`Force refresh requested for account ${accountId}, skipping cache`);
      return null;
    }

    const cachePath = getHomescreenCachePath(accountId);
    
    if (!fs.existsSync(cachePath)) {
      console.log(`No cache found for account ${accountId}`);
      return null;
    }
    
    const cacheContent = fs.readFileSync(cachePath, 'utf8');
    const cacheData = JSON.parse(cacheContent);
    
    // No expiration check - cache is valid until manually refreshed
    console.log(`Using cached homescreen data for account ${accountId} (from file cache)`);
    return cacheData.data;
  } catch (error) {
    console.error('Error reading homescreen cache:', error);
    return null;
  }
};

/**
 * Get the homescreen data
 * @param {number} accountId - The account ID
 * @param {string} authToken - The authentication token
 * @param {boolean} forceRefresh - Whether to force a refresh
 * @returns {Promise<Object>} - The homescreen data
 */
const getHomescreen = async (accountId, authToken, forceRefresh = false) => {
  try {
    console.log(`Fetching homescreen data for account ${accountId}`);
    
    if (!authToken) {
      console.error('No auth token provided for homescreen request');
      throw new Error('Authentication token is required');
    }
    
    // Check cache first unless force refresh is requested
    if (!forceRefresh) {
      const cachedData = getCachedHomescreen(accountId, forceRefresh);
      if (cachedData) {
        // Return cached data without making a new API request
        return cachedData;
      }
    }
    
    try {
      const response = await makeRequest(
        `${baseUrl}/api/v3/accounts/${accountId}/homescreen`,
        {
          method: 'GET',
          headers: {
            'TOKEN-AUTH': authToken,
          },
        }
      );
      
      // Check if the response is HTML or raw content
      if (response._isHtmlResponse || response._isRawResponse) {
        console.log('Received non-JSON response from homescreen API');
        
        // Try to use cached data first
        const cachedData = getCachedHomescreen(accountId, false);
        if (cachedData) {
          console.log('Using cached data due to non-JSON response');
          return cachedData;
        }
        
        // If no cached data, still cache the raw response
        // This ensures we maintain the existing cache system
        saveHomescreenToCache(accountId, response);
        return response;
      }
      
      // Cache the successful JSON response
      saveHomescreenToCache(accountId, response);
      return response;
    } catch (error) {
      console.error('Homescreen API error:', error);
      
      // If the error is due to JSON parsing, try to use cached data
      if (error.message && error.message.includes('Failed to parse response')) {
        console.log('Invalid JSON response from API, checking for cached data');
        const cachedData = getCachedHomescreen(accountId, false);
        
        if (cachedData) {
          console.log('Using cached data due to API response parsing error');
          return cachedData;
        } else {
          console.error('No valid cached data available');
        }
      }
      
      // Add more context to the error
      if (error.message === 'Unauthorized Access') {
        console.error('Token was rejected by the server. Token might be invalid or expired.');
      }
      
      throw error;
    }
  } catch (error) {
    console.error('Homescreen error:', error);
    throw error;
  }
};

/**
 * Get the media cache file path for an account
 * @param {number} accountId - The account ID
 * @returns {string} - The cache file path
 */
const getMediaCachePath = (accountId) => {
  return path.join(getJsonCachePath(), `media-${accountId}.json`);
};

/**
 * Save media data to cache
 * @param {number} accountId - The account ID
 * @param {Object} data - The media data
 */
const saveMediaToCache = (accountId, data) => {
  try {
    const cachePath = getMediaCachePath(accountId);
    const cacheData = {
      data,
      timestamp: Date.now()
    };
    fs.writeFileSync(cachePath, JSON.stringify(cacheData), 'utf8');
    console.log(`Media data cached for account ${accountId}`);
  } catch (error) {
    console.error('Error saving media to cache:', error);
  }
};

/**
 * Get cached media data
 * @param {number} accountId - The account ID
 * @returns {Object|null} - The cached data or null if not found
 */
const getCachedMedia = (accountId) => {
  try {
    const cachePath = getMediaCachePath(accountId);
    
    if (!fs.existsSync(cachePath)) {
      console.log(`No media cache found for account ${accountId}`);
      return null;
    }
    
    const cacheContent = fs.readFileSync(cachePath, 'utf8');
    const cacheData = JSON.parse(cacheContent);
    
    console.log(`Using cached media data for account ${accountId}`);
    return cacheData.data;
  } catch (error) {
    console.error('Error reading media cache:', error);
    return null;
  }
};

/**
 * Get media that has changed since a specific timestamp
 * @param {number} accountId - The account ID
 * @param {string} authToken - The authentication token
 * @param {string} since - The timestamp to return events since
 * @param {number} page - The page number for pagination
 * @param {boolean} forceRefresh - Whether to force a refresh
 * @returns {Promise<Object>} - The media data
 */
const getMediaChanged = async (accountId, authToken, since, page = 1, forceRefresh = false) => {
  try {
    console.log(`Fetching media changed since ${since} for account ${accountId}, page ${page}, forceRefresh: ${forceRefresh}`);
    
    if (!authToken) {
      console.error('No auth token provided for media changed request');
      throw new Error('Authentication token is required');
    }

    // Not a force refresh, check cache first
    if (!forceRefresh) {
      const cachedData = getCachedMedia(accountId);
      if (cachedData) {
        console.log(`Using cached media data for account ${accountId}`);
        return cachedData;
      }
    }

    try {
      // Make the API request
      const response = await makeRequest(
        `${baseUrl}/api/v1/accounts/${accountId}/media/changed?since=${encodeURIComponent(since)}&page=${page}`,
        {
          method: 'GET',
          headers: {
            'TOKEN-AUTH': authToken,
          },
        }
      );

      // Check if the response is HTML or raw content
      if (response._isHtmlResponse || response._isRawResponse) {
        console.log('Received non-JSON response from media changed API');
        const errorResponse = {
          media: [],
          _isErrorResponse: true,
          _errorDetails: {
            message: 'Unable to parse server response',
            timestamp: new Date().toISOString()
          }
        };
        // Cache error response
        saveMediaToCache(accountId, errorResponse);
        return errorResponse;
      }

      // Cache successful response
      console.log('Caching successful media response');
      saveMediaToCache(accountId, response);
      return response;

    } catch (networkError) {
      // Log detailed error information for debugging
      console.error('Media network error:', networkError);
      console.log('Attempting to load from cache...');
      
      // On failure, attempt to load from cache
      const cachedData = getCachedMedia(accountId);
      
      if (cachedData) {
        // Return cached data with a flag indicating it's from cache
        const errorResponse = {
          ...cachedData,
          _fromCache: true,
          _errorDetails: {
            message: networkError.message,
            timestamp: new Date().toISOString()
          }
        };
        return errorResponse;
      }
      
      // If both network and cache retrieval fail, return a graceful degradation response
      const errorResponse = {
        media: [],
        _isErrorResponse: true,
        _errorDetails: {
          message: networkError.message,
          timestamp: new Date().toISOString(),
          stack: networkError.stack
        }
      };
      // Cache error response
      saveMediaToCache(accountId, errorResponse);
      return errorResponse;
    }
  } catch (error) {
    console.error('Media changed error:', error);
    
    if (error.message === 'Unauthorized Access') {
      console.error('Token was rejected by the server. Token might be invalid or expired.');
    }
    
    const errorResponse = {
      media: [],
      _isErrorResponse: true,
      _errorDetails: {
        message: error.message || 'An error occurred while fetching media data',
        timestamp: new Date().toISOString(),
        stack: error.stack
      }
    };
    
    // Cache error response
    saveMediaToCache(accountId, errorResponse);
    return errorResponse;
  }
};

/**
 * Get a thumbnail image
 * @param {string} thumbnailPath - The path to the thumbnail
 * @param {string} authToken - The authentication token
 * @returns {Promise<Buffer>} - The thumbnail image data
 */
/**
 * Sanitize a string to be used as a filename
 * @param {string} input - The input string
 * @returns {string} - The sanitized string
 */
const sanitizeFilename = (input) => {
  // Replace any character that is not a letter, digit, underscore, or period with an underscore
  // This preserves file extensions like .jpg
  return input.replace(/[^a-zA-Z0-9_\.]/g, '_');
};

/**
 * Get the thumbnails directory path
 * @returns {string} - The thumbnails directory path
 */
const getThumbnailsDir = () => {
  return getImageCachePath();
};

/**
 * Get a thumbnail image
 * @param {string} thumbnailPath - The path to the thumbnail
 * @param {string} authToken - The authentication token
 * @param {Object} metadata - Additional metadata for the thumbnail
 * @returns {Promise<string>} - The thumbnail image data as base64
 */
const getThumbnail = async (thumbnailPath, authToken, metadata = {}) => {
  try {
    // Get the media ID from metadata
    const mediaId = metadata.id || 'unknown';
    
    // Save with both formats for backward compatibility
    // 1. With the mediaId directly (for new direct URL access)
    // 2. With device_ID format (for backward compatibility)
    const mediaIdFilename = sanitizeFilename(`${mediaId}.jpg`);
    const deviceIdFilename = sanitizeFilename(`device_${mediaId}.jpg`);
    
    // Create thumbnails directory inside image cache
    const thumbnailsDir = path.join(getImageCachePath(), 'thumbnails');
    if (!fs.existsSync(thumbnailsDir)) {
      fs.mkdirSync(thumbnailsDir, { recursive: true });
      console.log(`Created thumbnails directory at: ${thumbnailsDir}`);
    }
    
    const mediaIdFilePath = path.join(thumbnailsDir, mediaIdFilename);
    const deviceIdFilePath = path.join(thumbnailsDir, deviceIdFilename);
    
    // Use the device_ID path for checking existence for backward compatibility
    const filePath = deviceIdFilePath;
    
    // Check if the file already exists
    if (fs.existsSync(filePath)) {
      console.log(`Using cached thumbnail file: ${deviceIdFilename}`);
      const data = fs.readFileSync(filePath);
      return data.toString('base64');
    }
    
    // Ensure the path has .jpg extension
    let imagePath = thumbnailPath;
    if (imagePath.endsWith('_jpg')) {
      // Replace _jpg suffix with .jpg extension
      imagePath = imagePath.replace(/_jpg$/, '.jpg');
    } else if (!imagePath.endsWith('.jpg')) {
      // Add .jpg extension if missing
      imagePath = `${imagePath}.jpg`;
    }
    
    const parsedUrl = new URL(`${baseUrl}${imagePath}`);
    
    return new Promise((resolve, reject) => {
      const requestId = `thumb-${mediaId}-${Date.now()}`;
      console.log(`[Thumbnail ${requestId}] Starting request for ${parsedUrl.href}`);
      
      const requestOptions = {
        hostname: parsedUrl.hostname,
        path: parsedUrl.pathname + parsedUrl.search,
        method: 'GET',
        headers: {
          'TOKEN-AUTH': authToken,
        },
      };
      
      let isResolved = false;
      let isRejected = false;
      
      const req = https.request(requestOptions, (res) => {
        if (res.statusCode !== 200) {
          console.error(`[Thumbnail ${requestId}] Request failed with status ${res.statusCode}`);
          if (!isRejected) {
            isRejected = true;
            reject(new Error(`Request failed with status code ${res.statusCode}`));
          }
          return;
        }
        
        const chunks = [];
        res.on('data', (chunk) => {
          chunks.push(chunk);
        });
        
        res.on('end', () => {
          if (isResolved || isRejected) {
            console.log(`[Thumbnail ${requestId}] Response ended but promise already settled`);
            return;
          }
          
          try {
            const buffer = Buffer.concat(chunks);
            
            // Save the thumbnail to disk with both filenames
            try {
              // Save with mediaId filename
              fs.writeFileSync(mediaIdFilePath, buffer);
              console.log(`[Thumbnail ${requestId}] Saved to: ${mediaIdFilePath}`);
              
              // Also save with device_ID filename for backward compatibility
              fs.writeFileSync(deviceIdFilePath, buffer);
              console.log(`[Thumbnail ${requestId}] Saved to: ${deviceIdFilePath}`);
            } catch (err) {
              console.error(`[Thumbnail ${requestId}] Error saving to disk: ${err.message}`);
            }
            
            isResolved = true;
            resolve(buffer.toString('base64'));
          } catch (error) {
            console.error(`[Thumbnail ${requestId}] Error processing response: ${error.message}`);
            if (!isRejected) {
              isRejected = true;
              reject(error);
            }
          }
        });
      });
      
      req.on('error', (error) => {
        console.error(`[Thumbnail ${requestId}] Network error: ${error.message}`);
        if (!isRejected) {
          isRejected = true;
          reject(error);
        }
      });
      
      // Set a timeout to prevent hanging requests
      req.setTimeout(30000, () => {
        console.error(`[Thumbnail ${requestId}] Request timed out`);
        if (!isRejected && !isResolved) {
          isRejected = true;
          reject(new Error('Thumbnail request timed out'));
        }
        req.destroy();
      });
      
      req.end();
    });
  } catch (error) {
    console.error('Thumbnail error:', error);
    throw error;
  }
};

/**
 * Clean up old thumbnail files
 * @param {number} maxAgeMs - The maximum age in milliseconds
 * @returns {Promise<void>}
 */
const cleanupThumbnails = async (maxAgeMs = 100 * 24 * 60 * 60 * 1000) => {
  try {
    const thumbnailsDir = getThumbnailsDir();
    const files = fs.readdirSync(thumbnailsDir);
    const now = Date.now();
    let deletedCount = 0;
    
    for (const file of files) {
      const filePath = path.join(thumbnailsDir, file);
      const stats = fs.statSync(filePath);
      const fileAge = now - stats.mtimeMs;
      
      if (fileAge > maxAgeMs) {
        fs.unlinkSync(filePath);
        deletedCount++;
      }
    }
    
    console.log(`Cleaned up ${deletedCount} old thumbnail files`);
  } catch (error) {
    console.error('Error cleaning up thumbnails:', error);
  }
};

/**
 * Clear all thumbnail files
 * @returns {Promise<void>}
 */
const clearAllThumbnails = async () => {
  try {
    const thumbnailsDir = getThumbnailsDir();
    const files = fs.readdirSync(thumbnailsDir);
    let deletedCount = 0;
    
    for (const file of files) {
      const filePath = path.join(thumbnailsDir, file);
      fs.unlinkSync(filePath);
      deletedCount++;
    }
    
    console.log(`Cleared ${deletedCount} thumbnail files`);
    return deletedCount;
  } catch (error) {
    console.error('Error clearing all thumbnails:', error);
    throw error;
  }
};

/**
 * Download a video file
 * @param {string} videoPath - The path to the video
 * @param {string} authToken - The authentication token
 * @param {Object} metadata - Additional metadata for the video
 * @returns {Promise<string>} - The path to the downloaded video file
 */
const downloadVideo = async (videoPath, authToken, metadata = {}) => {
  try {
    // Create a filename based on camera name and date
    const cameraName = metadata.device_name || 'unknown';
    const createdAt = metadata.created_at ? new Date(metadata.created_at) : new Date();
    const dateStr = createdAt.toISOString().replace(/:/g, '_');
    const mediaId = metadata.id || 'unknown';
    
    // Get the video cache directory and create clips subdirectory
    const videoBaseDir = getVideoCachePath();
    const clipsDir = path.join(videoBaseDir, 'clips');
    
    // Create the clips directory if it doesn't exist
    if (!fs.existsSync(clipsDir)) {
      fs.mkdirSync(clipsDir, { recursive: true });
      console.log(`Created video clips directory at: ${clipsDir}`);
    } else {
      console.log(`Using existing video clips directory at: ${clipsDir}`);
    }
    
    // Create a filename for the video
    const filename = sanitizeFilename(`${cameraName}_${dateStr}_${mediaId}.mp4`);
    const filePath = path.join(clipsDir, filename);
    
    // Check if the file already exists
    if (fs.existsSync(filePath)) {
      console.log(`Video file already exists: ${filename}`);
      return filePath;
    }
    
    // Ensure the path has the correct format
    let videoUrl = videoPath;
    if (!videoUrl.startsWith('/api/')) {
      videoUrl = `/api/v2/accounts/${metadata.account_id || 'unknown'}/media/clip/${path.basename(videoUrl)}`;
    }
    
    const parsedUrl = new URL(`${baseUrl}${videoUrl}`);
    
    return new Promise((resolve, reject) => {
      const requestOptions = {
        hostname: parsedUrl.hostname,
        path: parsedUrl.pathname + parsedUrl.search,
        method: 'GET',
        headers: {
          'TOKEN-AUTH': authToken,
        },
      };
      
      console.log(`Downloading video from: ${parsedUrl.href}`);
      
      const req = https.request(requestOptions, (res) => {
        if (res.statusCode !== 200) {
          console.error(`Video download request failed with status code ${res.statusCode}`);
          reject(new Error(`Request failed with status code ${res.statusCode}`));
          return;
        }
        
        // Create a write stream to save the video
        const fileStream = fs.createWriteStream(filePath);
        
        res.pipe(fileStream);
        
        fileStream.on('finish', () => {
          fileStream.close();
          console.log(`Video downloaded and saved to: ${filePath}`);
          resolve(filePath);
        });
        
        fileStream.on('error', (err) => {
          // Clean up the file if there was an error
          fs.unlinkSync(filePath);
          console.error(`Error saving video file: ${err.message}`);
          reject(err);
        });
      });
      
      req.on('error', (error) => {
        console.error(`Video download request error: ${error.message}`);
        reject(error);
      });
      
      req.end();
    });
  } catch (error) {
    console.error('Video download error:', error);
    throw error;
  }
};


/**
 * Migrate existing videos from old cache/videos to new cache/video/clips directory
 * @returns {Promise<void>}
 */
const migrateVideoCache = async () => {
  try {
    const oldVideosDir = path.join(getCacheBasePath(), 'videos');
    if (!fs.existsSync(oldVideosDir)) {
      console.log('No old video cache directory found, skipping migration');
      return;
    }

    // Get the new clips directory path
    const videoBaseDir = getVideoCachePath();
    const newClipsDir = path.join(videoBaseDir, 'clips');
    
    // Create the new directory if it doesn't exist
    if (!fs.existsSync(newClipsDir)) {
      fs.mkdirSync(newClipsDir, { recursive: true });
    }

    // Read all files from old directory
    const files = fs.readdirSync(oldVideosDir);
    let migratedCount = 0;

    for (const file of files) {
      const oldPath = path.join(oldVideosDir, file);
      const newPath = path.join(newClipsDir, file);

      // Move the file to new location
      fs.renameSync(oldPath, newPath);
      migratedCount++;
      console.log(`Migrated video: ${file}`);
    }

    // Remove old directory if empty
    if (fs.readdirSync(oldVideosDir).length === 0) {
      fs.rmdirSync(oldVideosDir);
      console.log('Removed old videos directory');
    }

    console.log(`Successfully migrated ${migratedCount} videos to new location`);
  } catch (error) {
    console.error('Error migrating video cache:', error);
  }
};

// Run migration when module is loaded
migrateVideoCache();

// Export the API service
/**
 * Get media changed with hardcoded date and page, saving to cache
 * @param {number} accountId - The account ID
 * @param {string} authToken - The authentication token
 * @returns {Promise<Object>} - The media data
 */
const getMediaChangedNoCache = async (accountId, authToken) => {
  try {
    console.log(`Fetching media changed with hardcoded date for account ${accountId}`);
    
    if (!authToken) {
      console.error('No auth token provided for media changed request');
      throw new Error('Authentication token is required');
    }

    // Use hardcoded date of January 1, 2020 and page 1
    const since = '2020-01-01T00:00:00.000Z';
    const page = 1;

    const response = await makeRequest(
      `${baseUrl}/api/v1/accounts/${accountId}/media/changed?since=${encodeURIComponent(since)}&page=${page}`,
      {
        method: 'GET',
        headers: {
          'TOKEN-AUTH': authToken,
        },
      }
    );

    if (response._isHtmlResponse || response._isRawResponse) {
      const errorResponse = {
        media: [],
        _error: 'Received non-JSON response from server',
        _errorType: 'fatal',
        _errorDetails: {
          message: 'Received non-JSON response from server',
          timestamp: new Date().toISOString()
        }
      };
      // Cache error response
      saveMediaToCache(accountId, errorResponse);
      return errorResponse;
    }

    // Save successful response to cache
    console.log('Caching successful media response');
    saveMediaToCache(accountId, response);
    return response;

  } catch (error) {
    console.error('Media changed error:', error);
    
    if (error.message === 'Unauthorized Access') {
      console.error('Token was rejected by the server. Token might be invalid or expired.');
    }
    
    const errorResponse = {
      media: [],
      _error: error.message,
      _errorType: 'fatal',
      _errorDetails: {
        message: error.message,
        stack: error.stack,
        timestamp: new Date().toISOString()
      }
    };
    // Cache error response
    saveMediaToCache(accountId, errorResponse);
    return errorResponse;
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
const requestLiveview = async (accountId, networkId, cameraId, authToken) => {
  try {
    console.log(`Requesting liveview for camera ${cameraId}`);
    
    if (!authToken) {
      console.error('No auth token provided for liveview request');
      throw new Error('Authentication token is required');
    }

    const response = await makeRequest(
      `${baseUrl}/api/v5/accounts/${accountId}/networks/${networkId}/cameras/${cameraId}/liveview`,
      {
        method: 'POST',
        headers: {
          'TOKEN-AUTH': authToken,
          'Content-Type': 'application/json',
        },
      },
      {
        intent: 'liveview',
        motion_event_start_time: ''
      }
    );

    console.log('Liveview request successful');
    return response;
  } catch (error) {
    console.error('Liveview request error:', error);
    throw error;
  }
};

const apiService = {
  loginUser,
  verifyPin,
  getHomescreen,
  getMediaChanged,
  getMediaChangedNoCache,
  getThumbnail,
  updateBaseUrl,
  cleanupThumbnails,
  clearAllThumbnails,
  downloadVideo,
  requestLiveview,
  // Export cache functions for use in other modules
  saveMediaToCache,
  getCachedMedia,
  migrateVideoCache
};

module.exports = { apiService };