// API endpoints
export const API_BASE_URL = 'https://rest-prod.immedia-semi.com';
export const LOGIN_ENDPOINT = '/api/v5/account/login';
export const VERIFY_PIN_ENDPOINT = '/api/v4/account/{accountId}/client/{clientId}/pin/verify';
export const HOMESCREEN_ENDPOINT = '/api/v3/accounts/{accountId}/homescreen';
export const MEDIA_CHANGED_ENDPOINT = '/api/v1/accounts/{accountId}/media/changed';
export const THUMBNAIL_ENDPOINT = '{thumbnailPath}';

// Local storage keys
export const CONFIG_KEY = 'blinkConfig';

// Error messages
export const ERROR_MESSAGES = {
  LOGIN_FAILED: 'Login failed. Please check your credentials and try again.',
  VERIFICATION_FAILED: 'PIN verification failed. Please check the PIN and try again.',
  NETWORK_ERROR: 'Network error. Please check your internet connection and try again.',
  UNKNOWN_ERROR: 'An unknown error occurred. Please try again later.',
  CONFIG_ERROR: 'Error loading configuration. Please restart the application.',
};

// Success messages
export const SUCCESS_MESSAGES = {
  LOGIN_SUCCESS: 'Login successful!',
  VERIFICATION_SUCCESS: 'PIN verification successful!',
  LOGOUT_SUCCESS: 'Logout successful!',
};

// Application settings
export const APP_SETTINGS = {
  APP_NAME: 'Blink Auth App',
  CLIENT_NAME: 'Electron App',
  DEFAULT_THEME: 'dark',
  AUTO_LOGIN: true,
};