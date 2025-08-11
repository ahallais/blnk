const fs = require('fs');
const path = require('path');

/**
 * Get the base cache directory path
 * This will be relative to where the app is run or where the exe is launched
 * @returns {string} - The cache directory path
 */
const getCacheBasePath = () => {
  // Create cache directory at the app's root level
  const cachePath = path.join(process.cwd(), 'cache');
  
  // Create the base cache directory if it doesn't exist
  if (!fs.existsSync(cachePath)) {
    fs.mkdirSync(cachePath, { recursive: true });
    console.log(`Created cache directory at: ${cachePath}`);
  } else {
    console.log(`Using existing cache directory at: ${cachePath}`);
  }
  
  return cachePath;
};

/**
 * Get the JSON cache directory path
 * @returns {string} - The JSON cache directory path
 */
const getJsonCachePath = () => {
  const jsonCachePath = path.join(getCacheBasePath(), 'json');
  
  // Create the JSON cache directory if it doesn't exist
  if (!fs.existsSync(jsonCachePath)) {
    fs.mkdirSync(jsonCachePath, { recursive: true });
    console.log(`Created JSON cache directory at: ${jsonCachePath}`);
  } else {
    console.log(`Using existing JSON cache directory at: ${jsonCachePath}`);
  }
  
  return jsonCachePath;
};

/**
 * Get the image cache directory path
 * @returns {string} - The image cache directory path
 */
const getImageCachePath = () => {
  const imageCachePath = path.join(getCacheBasePath(), 'image');
  
  // Create the image cache directory if it doesn't exist
  if (!fs.existsSync(imageCachePath)) {
    fs.mkdirSync(imageCachePath, { recursive: true });
    console.log(`Created image cache directory at: ${imageCachePath}`);
  } else {
    console.log(`Using existing image cache directory at: ${imageCachePath}`);
  }
  
  return imageCachePath;
};

/**
 * Get the auth cache directory path
 * @returns {string} - The auth cache directory path
 */
const getAuthCachePath = () => {
  const authCachePath = path.join(getCacheBasePath(), 'auth');
  
  // Create the auth cache directory if it doesn't exist
  if (!fs.existsSync(authCachePath)) {
    fs.mkdirSync(authCachePath, { recursive: true });
    console.log(`Created auth cache directory at: ${authCachePath}`);
  } else {
    console.log(`Using existing auth cache directory at: ${authCachePath}`);
  }
  
  return authCachePath;
};

/**
 * Get the video cache directory path
 * @returns {string} - The video cache directory path
 */
const getVideoCachePath = () => {
  const videoCachePath = path.join(getCacheBasePath(), 'video');
  
  // Create the video cache directory if it doesn't exist
  if (!fs.existsSync(videoCachePath)) {
    fs.mkdirSync(videoCachePath, { recursive: true });
    console.log(`Created video cache directory at: ${videoCachePath}`);
  } else {
    console.log(`Using existing video cache directory at: ${videoCachePath}`);
  }
  
  return videoCachePath;
};

module.exports = {
  getCacheBasePath,
  getJsonCachePath,
  getImageCachePath,
  getAuthCachePath,
  getVideoCachePath
};