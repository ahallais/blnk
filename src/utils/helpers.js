/**
 * Format a date to a readable string
 * @param {string|Date} date - The date to format
 * @returns {string} - The formatted date string
 */
export const formatDate = (date) => {
  if (!date) return '';
  
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  return dateObj.toLocaleString();
};

/**
 * Check if a token is expired
 * @param {string} tokenExpiry - The token expiry date string
 * @returns {boolean} - Whether the token is expired
 */
export const isTokenExpired = (tokenExpiry) => {
  if (!tokenExpiry) return true;
  
  const expiryDate = new Date(tokenExpiry);
  const now = new Date();
  
  return expiryDate <= now;
};

/**
 * Format an error message for display
 * @param {Error|string} error - The error to format
 * @returns {string} - The formatted error message
 */
export const formatError = (error) => {
  if (!error) return '';
  
  if (typeof error === 'string') {
    return error;
  }
  
  return error.message || 'An unknown error occurred';
};

/**
 * Get the battery status text and color based on the battery level
 * @param {string} batteryStatus - The battery status from the API
 * @returns {Object} - The battery status text and color
 */
export const getBatteryInfo = (batteryStatus) => {
  switch (batteryStatus) {
    case 'ok':
      return { text: 'Good', color: 'success.main' };
    case 'low':
      return { text: 'Low', color: 'warning.main' };
    case 'critical':
      return { text: 'Critical', color: 'error.main' };
    default:
      return { text: 'Unknown', color: 'text.secondary' };
  }
};

/**
 * Get the device status text and color
 * @param {string} status - The device status from the API
 * @returns {Object} - The device status text and color
 */
export const getDeviceStatusInfo = (status) => {
  switch (status) {
    case 'online':
      return { text: 'Online', color: 'success.main' };
    case 'offline':
      return { text: 'Offline', color: 'error.main' };
    case 'done':
      return { text: 'Ready', color: 'success.main' };
    default:
      return { text: status || 'Unknown', color: 'text.secondary' };
  }
};

/**
 * Mask a password for display
 * @param {string} password - The password to mask
 * @returns {string} - The masked password
 */
export const maskPassword = (password) => {
  if (!password) return '';
  
  return '•'.repeat(Math.min(password.length, 10));
};

/**
 * Truncate a string to a maximum length
 * @param {string} str - The string to truncate
 * @param {number} maxLength - The maximum length
 * @returns {string} - The truncated string
 */
export const truncateString = (str, maxLength = 30) => {
  if (!str) return '';
  if (str.length <= maxLength) return str;
  
  return `${str.substring(0, maxLength - 3)}...`;
};