import { v4 as uuidv4 } from 'uuid';

/**
 * Get the stored configuration from the Electron main process
 * @returns {Promise<Object>} - The stored configuration
 */
export const getStoredConfig = async () => {
  try {
    // Check if we're running in Electron
    if (window.electron) {
      const config = await window.electron.configApi.getConfig();
      return config;
    }
    
    // Fallback to localStorage for development without Electron
    const configStr = localStorage.getItem('blinkConfig');
    return configStr ? JSON.parse(configStr) : null;
  } catch (error) {
    console.error('Error getting stored config:', error);
    return null;
  }
};

/**
 * Save the configuration to the Electron main process
 * @param {Object} config - The configuration to save
 * @returns {Promise<boolean>} - Whether the save was successful
 */
export const saveConfig = async (config) => {
  try {
    // Check if we're running in Electron
    if (window.electron) {
      return await window.electron.configApi.saveConfig(config);
    }
    
    // Fallback to localStorage for development without Electron
    localStorage.setItem('blinkConfig', JSON.stringify(config));
    return true;
  } catch (error) {
    console.error('Error saving config:', error);
    return false;
  }
};

/**
 * Check if the configuration file exists
 * @returns {Promise<boolean>} - Whether the configuration file exists
 */
export const configExists = async () => {
  try {
    // Check if we're running in Electron
    if (window.electron) {
      return await window.electron.configApi.configExists();
    }
    
    // Fallback to localStorage for development without Electron
    return localStorage.getItem('blinkConfig') !== null;
  } catch (error) {
    console.error('Error checking if config exists:', error);
    return false;
  }
};

/**
 * Generate a unique ID for the client in the format NAME_[UUID-HEX-FORMAT]
 * This function ensures we use a consistent ID across app restarts
 * @returns {Promise<string>} - The generated or retrieved unique ID
 */
export const generateUniqueId = async () => {
  try {
    // Check if we already have a stored unique ID
    const config = await getStoredConfig();
    
    if (config && config.client && config.client.unique_id) {
      console.log('Using existing unique ID:', config.client.unique_id);
      // Return existing unique ID if available
      return config.client.unique_id;
    }
    
    // Generate a new unique ID if none exists
    const uuid = uuidv4();
    const uniqueId = `ELECTRON_${uuid}`;
    console.log('Generated new unique ID:', uniqueId);
    
    // If we have a config, update it with the new unique ID
    if (config) {
      config.client = {
        ...config.client,
        unique_id: uniqueId,
        client_name: 'Blink Auth App'
      };
      await saveConfig(config);
      console.log('Saved unique ID to config');
    }
    
    return uniqueId;
  } catch (error) {
    console.error('Error generating unique ID:', error);
    // Fallback to the original implementation
    const uuid = uuidv4();
    return `ELECTRON_${uuid}`;
  }
};