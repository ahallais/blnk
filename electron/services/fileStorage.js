const fs = require('fs');
const path = require('path');
const { getCacheBasePath } = require('./cacheUtils');

/**
 * File Storage Service
 * Handles low-level file operations for the storage system
 */
class FileStorageService {
  constructor() {
    this.basePath = getCacheBasePath();
  }

  /**
   * Get the full path for a store
   * @param {string} storePath - The store path relative to the cache directory
   * @returns {string} - The full path
   */
  getFullStorePath(storePath) {
    return path.join(this.basePath, storePath);
  }

  /**
   * Ensure a store directory exists
   * @param {string} storePath - The store path relative to the cache directory
   * @returns {string} - The full path to the store
   */
  ensureStoreExists(storePath) {
    const fullPath = this.getFullStorePath(storePath);
    if (!fs.existsSync(fullPath)) {
      fs.mkdirSync(fullPath, { recursive: true });
      console.log(`Created directory at: ${fullPath}`);
    }
    return fullPath;
  }

  /**
   * Save data to a file
   * @param {string} storePath - The store path relative to the cache directory
   * @param {string} fileName - The file name
   * @param {any} data - The data to save
   * @returns {Promise<boolean>} - Whether the save was successful
   */
  async saveData(storePath, fileName, data) {
    try {
      const fullStorePath = this.ensureStoreExists(storePath);
      const filePath = path.join(fullStorePath, fileName);
      
      // Convert data to string if it's not already
      const dataString = typeof data === 'string' 
        ? data 
        : JSON.stringify(data, null, 2);
      
      fs.writeFileSync(filePath, dataString, 'utf8');
      console.log(`Saved data to ${filePath}`);
      return true;
    } catch (error) {
      console.error(`Error saving data to ${storePath}/${fileName}:`, error);
      return false;
    }
  }

  /**
   * Get data from a file
   * @param {string} storePath - The store path relative to the cache directory
   * @param {string} fileName - The file name
   * @returns {Promise<any>} - The data from the file, or null if not found
   */
  async getData(storePath, fileName) {
    try {
      const fullStorePath = this.getFullStorePath(storePath);
      const filePath = path.join(fullStorePath, fileName);
      
      if (!fs.existsSync(filePath)) {
        console.log(`File not found: ${filePath}`);
        return null;
      }
      
      const data = fs.readFileSync(filePath, 'utf8');
      
      // Try to parse as JSON, return raw string if parsing fails
      try {
        return JSON.parse(data);
      } catch (parseError) {
        console.warn(`Failed to parse JSON from ${filePath}:`, parseError);
        return data;
      }
    } catch (error) {
      console.error(`Error reading data from ${storePath}/${fileName}:`, error);
      return null;
    }
  }

  /**
   * Delete a file
   * @param {string} storePath - The store path relative to the cache directory
   * @param {string} fileName - The file name
   * @returns {Promise<boolean>} - Whether the delete was successful
   */
  async deleteData(storePath, fileName) {
    try {
      const fullStorePath = this.getFullStorePath(storePath);
      const filePath = path.join(fullStorePath, fileName);
      
      if (!fs.existsSync(filePath)) {
        console.log(`File not found for deletion: ${filePath}`);
        return true; // Consider it a success if the file doesn't exist
      }
      
      fs.unlinkSync(filePath);
      console.log(`Deleted file: ${filePath}`);
      return true;
    } catch (error) {
      console.error(`Error deleting file ${storePath}/${fileName}:`, error);
      return false;
    }
  }

  /**
   * List all files in a directory
   * @param {string} storePath - The store path relative to the cache directory
   * @returns {Promise<string[]>} - Array of file names
   */
  async listData(storePath) {
    try {
      const fullStorePath = this.getFullStorePath(storePath);
      
      if (!fs.existsSync(fullStorePath)) {
        console.log(`Directory not found: ${fullStorePath}`);
        return [];
      }
      
      const files = fs.readdirSync(fullStorePath);
      return files;
    } catch (error) {
      console.error(`Error listing files in ${storePath}:`, error);
      return [];
    }
  }

  /**
   * Clear all files in a directory
   * @param {string} storePath - The store path relative to the cache directory
   * @returns {Promise<boolean>} - Whether the clear was successful
   */
  async clearStore(storePath) {
    try {
      const fullStorePath = this.getFullStorePath(storePath);
      
      if (!fs.existsSync(fullStorePath)) {
        console.log(`Directory not found for clearing: ${fullStorePath}`);
        return true; // Consider it a success if the directory doesn't exist
      }
      
      const files = fs.readdirSync(fullStorePath);
      
      for (const file of files) {
        const filePath = path.join(fullStorePath, file);
        // Check if it's a file before deleting
        if (fs.statSync(filePath).isFile()) {
          fs.unlinkSync(filePath);
        }
      }
      
      console.log(`Cleared all files in ${fullStorePath}`);
      return true;
    } catch (error) {
      console.error(`Error clearing store ${storePath}:`, error);
      return false;
    }
  }

  /**
   * Save binary data to a file
   * @param {string} storePath - The store path relative to the cache directory
   * @param {string} fileName - The file name
   * @param {Buffer} data - The binary data to save
   * @returns {Promise<boolean>} - Whether the save was successful
   */
  async saveBinaryData(storePath, fileName, data) {
    try {
      const fullStorePath = this.ensureStoreExists(storePath);
      const filePath = path.join(fullStorePath, fileName);
      
      fs.writeFileSync(filePath, data);
      console.log(`Saved binary data to ${filePath}`);
      return true;
    } catch (error) {
      console.error(`Error saving binary data to ${storePath}/${fileName}:`, error);
      return false;
    }
  }

  /**
   * Get binary data from a file
   * @param {string} storePath - The store path relative to the cache directory
   * @param {string} fileName - The file name
   * @returns {Promise<Buffer>} - The binary data from the file, or null if not found
   */
  async getBinaryData(storePath, fileName) {
    try {
      const fullStorePath = this.getFullStorePath(storePath);
      const filePath = path.join(fullStorePath, fileName);
      
      if (!fs.existsSync(filePath)) {
        console.log(`File not found: ${filePath}`);
        return null;
      }
      
      return fs.readFileSync(filePath);
    } catch (error) {
      console.error(`Error reading binary data from ${storePath}/${fileName}:`, error);
      return null;
    }
  }

  /**
   * Check if a file exists
   * @param {string} storePath - The store path relative to the cache directory
   * @param {string} fileName - The file name
   * @returns {Promise<boolean>} - Whether the file exists
   */
  async fileExists(storePath, fileName) {
    try {
      const fullStorePath = this.getFullStorePath(storePath);
      const filePath = path.join(fullStorePath, fileName);
      return fs.existsSync(filePath);
    } catch (error) {
      console.error(`Error checking if file exists ${storePath}/${fileName}:`, error);
      return false;
    }
  }
}

module.exports = new FileStorageService();