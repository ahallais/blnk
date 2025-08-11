/**
 * Date helper utilities for the application
 */

/**
 * Get a timestamp rounded to midnight X days ago
 * @param {number} daysBack - Number of days to go back
 * @returns {string} - ISO string timestamp for midnight X days ago
 */
export function getRoundedTimestamp(daysBack = 4) {
  const date = new Date();
  date.setDate(date.getDate() - daysBack);
  date.setHours(0, 0, 0, 0); // Set to midnight
  return date.toISOString();
}

/**
 * Check if a timestamp is older than a specified number of minutes
 * @param {number} timestamp - The timestamp to check
 * @param {number} minutes - The number of minutes
 * @returns {boolean} - True if the timestamp is older than the specified minutes
 */
export function isOlderThanMinutes(timestamp, minutes = 3) {
  const now = Date.now();
  const minutesInMs = minutes * 60 * 1000;
  return now - timestamp > minutesInMs;
}

/**
 * Format a date for display
 * @param {string} dateString - The date string to format
 * @returns {string} - The formatted date string
 */
export function formatDate(dateString) {
  if (!dateString) return 'Unknown';
  
  const date = new Date(dateString);
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  }).format(date);
}