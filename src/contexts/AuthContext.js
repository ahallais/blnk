import React, { createContext, useContext, useState, useCallback } from 'react';
import { loginUser, verifyPin, getHomescreen } from '../services/api';
import { getStoredConfig, saveConfig, generateUniqueId } from '../services/storage';
import { clearAccountCache, clearAllCache } from '../services/cache';

// Create the context
const AuthContext = createContext();

// Custom hook to use the auth context
export const useAuth = () => useContext(AuthContext);

// Auth provider component
export const AuthProvider = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [error, setError] = useState(null);
  const [user, setUser] = useState(null);
  const [devices, setDevices] = useState({
    cameras: [],
    sync_modules: [],
    owls: [],
    doorbells: []
  });
  
  // Current authentication data
  const [authData, setAuthData] = useState({
    accountId: null,
    clientId: null,
    token: null,
    uniqueId: null,
    clientVerified: false,
    expirationDate: null
  });

  // Initialize authentication from stored config
  const initAuth = useCallback(async () => {
    try {
      setIsLoading(true);
      const config = await getStoredConfig();
      
      console.log('Initializing authentication from stored config');
      
      // If no config or no credentials, return without attempting login
      if (!config || !config.credentials || !config.credentials.email || !config.credentials.password) {
        console.log('No stored credentials found, skipping auto-login');
        setIsLoading(false);
        return;
      }
      
      // If auto login is disabled, return without attempting login
      if (config.settings && config.settings.auto_login === false) {
        console.log('Auto-login is disabled, skipping');
        setIsLoading(false);
        return;
      }
      
      // If we have a token and it's not expired, set authenticated state
      if (config.auth && config.auth.token) {
        const tokenExpiry = new Date(config.auth.token_expiry);
        const now = new Date();
        
        if (tokenExpiry > now) {
          // Token is still valid according to expiry date
          console.log('Token is still valid, expiry:', tokenExpiry);
          console.log('Using stored token for authentication');
          
          // Set auth data from stored config
          setAuthData({
            accountId: config.auth.account_id,
            clientId: config.auth.client_id,
            token: config.auth.token,
            uniqueId: config.client.unique_id,
            clientVerified: config.auth.client_verified,
            expirationDate: config.auth.token_expiry,
            ...(config.auth.auth_data || {}) // Include any additional auth data
          });
          
          // Set user data from stored config
          setUser({
            email: config.credentials.email,
            accountId: config.auth.account_id,
            ...(config.auth.user || {}) // Include any additional user data
          });
          
          setIsAuthenticated(true);
          
          try {
            // Fetch devices
            await fetchDevices(config.auth.account_id, config.auth.token);
            setIsLoading(false);
            return;
          } catch (deviceError) {
            // If fetching devices fails, the token might be invalid despite valid expiry
            console.error('Error fetching devices with stored token:', deviceError);
            console.log('Token might be invalid despite valid expiry, attempting reauth...');
            
            // Force reauth with stored credentials
            await login(config.credentials.email, config.credentials.password, true);
            return;
          }
        } else {
          console.log('Token is expired, need to login again');
        }
      } else {
        console.log('No token found, need to login');
      }
      
      // If token is expired or doesn't exist, clear cache and attempt login with stored credentials
      await clearAllCache(); // Clear cache to avoid stale data
      console.log('Cache cleared due to expired token');
      await login(config.credentials.email, config.credentials.password);
      
    } catch (error) {
      console.error('Error initializing authentication:', error);
      setError('Failed to initialize authentication');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Login function
  const login = async (email, password, forceReauth = false) => {
    try {
      setIsLoading(true);
      setError(null);
      
      console.log(`Attempting login for ${email}`);
      
      // Get stored config
      let config = await getStoredConfig();
      
      // If no config, create a new one
      if (!config) {
        console.log('No config found, creating new config');
        const uniqueId = await generateUniqueId();
        
        config = {
          credentials: { email, password },
          client: {
            unique_id: uniqueId,
            client_name: 'Blink Auth App'
          },
          auth: {
            account_id: null,
            client_id: null,
            token: null,
            token_expiry: null,
            client_verified: false
          },
          region: {
            tier: '',
            base_url: 'https://rest-prod.immedia-semi.com'
          },
          settings: {
            theme: 'dark',
            auto_login: true
          }
        };
      } else {
        // Update credentials
        config.credentials = { email, password };
        
        // If no unique_id, generate one
        if (!config.client || !config.client.unique_id) {
          console.log('No unique_id found, generating new one');
          config.client = {
            ...config.client,
            unique_id: await generateUniqueId(),
            client_name: 'Blink Auth App'
          };
        } else {
          console.log('Using existing unique_id:', config.client.unique_id);
        }
      }
      
      // Determine if we should use reauth
      const reauth = forceReauth || (config.auth && config.auth.client_verified);
      console.log(`Using reauth: ${reauth ? 'true' : 'false'}`);
      
      // Call login API
      const response = await loginUser(
        email,
        password,
        config.client.unique_id,
        config.client.client_name,
        reauth
      );
      
      // Update config with response data
      if (response.account && response.auth) {
        // Set token expiry to 24 hours from now
        const tokenExpiry = new Date();
        tokenExpiry.setHours(tokenExpiry.getHours() + 24);
        
        // Update auth data in config
        config.auth = {
          account_id: response.account.account_id,
          client_id: response.account.client_id,
          token: response.auth.token,
          token_expiry: tokenExpiry.toISOString(),
          client_verified: !response.account.client_verification_required,
          user: {
            email: email,
            account_id: response.account.account_id,
            id: response.account.account_id,
            ...response.account.user
          },
          auth_data: {
            accountId: response.account.account_id,
            clientId: response.account.client_id,
            token: response.auth.token,
            uniqueId: config.client.unique_id,
            clientVerified: !response.account.client_verification_required,
            expirationDate: tokenExpiry.toISOString()
          }
        };
        
        // Update region data
        if (response.account.tier) {
          config.region = {
            tier: response.account.tier,
            base_url: `https://rest-${response.account.tier}.immedia-semi.com`
          };
        }
        
        // Save updated config
        await saveConfig(config);
        
        // Update auth state
        setAuthData({
          accountId: response.account.account_id,
          clientId: response.account.client_id,
          token: response.auth.token,
          uniqueId: config.client.unique_id,
          clientVerified: !response.account.client_verification_required,
          expirationDate: tokenExpiry.toISOString()
        });
        
        setUser({
          email,
          accountId: response.account.account_id
        });
        
        // Check if client verification is required
        if (response.account.client_verification_required) {
          setNeedsVerification(true);
        } else {
          setIsAuthenticated(true);
          // Fetch devices
          await fetchDevices(response.account.account_id, response.auth.token);
        }
      } else {
        throw new Error('Invalid response from login API');
      }
    } catch (error) {
      console.error('Login error:', error);
      setError(error.message || 'Failed to login');
    } finally {
      setIsLoading(false);
    }
  };

  // Verify PIN function
  const verifyOTP = async (pin) => {
    try {
      setIsLoading(true);
      setError(null);
      
      // Verify PIN
      const response = await verifyPin(
        authData.accountId,
        authData.clientId,
        pin,
        authData.token
      );
      
      if (response.valid) {
        // Update config
        const config = await getStoredConfig();
        config.auth.client_verified = true;
        
        // Make sure auth_data is updated
        if (config.auth.auth_data) {
          config.auth.auth_data.clientVerified = true;
        } else {
          config.auth.auth_data = {
            accountId: config.auth.account_id,
            clientId: config.auth.client_id,
            token: config.auth.token,
            uniqueId: config.client.unique_id,
            clientVerified: true,
            expirationDate: config.auth.token_expiry
          };
        }
        
        await saveConfig(config);
        
        // Update auth state
        setAuthData({
          ...authData,
          clientVerified: true
        });
        
        setNeedsVerification(false);
        setIsAuthenticated(true);
        
        // Fetch devices
        await fetchDevices(authData.accountId, authData.token);
      } else {
        throw new Error('Invalid PIN');
      }
    } catch (error) {
      console.error('PIN verification error:', error);
      setError(error.message || 'Failed to verify PIN');
    } finally {
      setIsLoading(false);
    }
  };

  // Fetch devices function
  const fetchDevices = async (accountId, token, forceRefresh = false) => {
    try {
      console.log(`Fetching devices for account ${accountId} (forceRefresh: ${forceRefresh})`);
      
      if (!token) {
        console.error('No token provided for fetchDevices');
        throw new Error('Authentication token is required');
      }
      
      // Only fetch if we don't already have devices, unless forceRefresh is true
      if (forceRefresh || devices.cameras.length === 0) {
        const response = await getHomescreen(accountId, token, forceRefresh);
        
        // Create a new devices object with all device types
        const newDevices = {
          cameras: response.cameras || [],
          sync_modules: response.sync_modules || [],
          owls: response.owls || [],
          doorbells: response.doorbells || []
        };
        
        console.log(`Successfully retrieved:
          - ${newDevices.cameras.length} cameras
          - ${newDevices.sync_modules.length} sync modules
          - ${newDevices.owls.length} owls
          - ${newDevices.doorbells.length} doorbells`);
        
        setDevices(newDevices);
      } else {
        console.log('Using existing devices data, skipping homescreen fetch');
      }
    } catch (error) {
      console.error('Error fetching devices:', error);
      
      // If unauthorized, clear cache for this account
      if (error.message === 'Unauthorized Access') {
        console.log('Clearing cache due to authentication error');
        await clearAccountCache(accountId);
      }
      
      // Re-throw to allow caller to handle
      throw error;
    }
  };

  // Logout function
  const logout = async () => {
    try {
      setIsLoading(true);
      console.log('Logging out user');
      
      // Get config
      const config = await getStoredConfig();
      
      // Clear cache before logout
      if (config && config.auth && config.auth.account_id) {
        await clearAccountCache(config.auth.account_id);
        console.log('Cleared cache for account during logout');
      } else {
        await clearAllCache();
        console.log('Cleared all cache during logout');
      }
      
      // Clear auth data but keep credentials and client info
      config.auth = {
        account_id: null,
        client_id: null,
        token: null,
        token_expiry: null,
        client_verified: false,
        user: null,
        auth_data: null
      };
      
      // Save updated config
      await saveConfig(config);
      console.log('Cleared auth data in config');
      
      // Reset auth state
      setAuthData({
        accountId: null,
        clientId: null,
        token: null,
        uniqueId: null,
        clientVerified: false,
        expirationDate: null
      });
      
      setUser(null);
      setDevices({
        cameras: [],
        sync_modules: [],
        owls: [],
        doorbells: []
      });
      setIsAuthenticated(false);
      setNeedsVerification(false);
      console.log('Reset auth state completed');
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Token renewal function
  const renewToken = async () => {
    try {
      setIsLoading(true);
      setError(null);
      
      // Get stored config
      const config = await getStoredConfig();
      
      if (!config || !config.credentials || !config.client) {
        throw new Error('No stored credentials found');
      }
      
      console.log('Renewing token...');
      
      // Call login API with reauth=true
      const response = await loginUser(
        config.credentials.email,
        config.credentials.password,
        config.client.unique_id,
        config.client.client_name,
        true // Force reauth
      );
      
      if (response.account && response.auth) {
        // Set token expiry to 24 hours from now
        const tokenExpiry = new Date();
        tokenExpiry.setHours(tokenExpiry.getHours() + 24);
        
        // Update auth data in config
        config.auth = {
          ...config.auth,
          token: response.auth.token,
          token_expiry: tokenExpiry.toISOString()
        };
        
        // Update auth_data if it exists
        if (config.auth.auth_data) {
          config.auth.auth_data = {
            ...config.auth.auth_data,
            token: response.auth.token,
            expirationDate: tokenExpiry.toISOString()
          };
        }
        
        // Update user data if available in the response
        if (response.account && response.account.user) {
          config.auth.user = {
            ...config.auth.user,
            ...response.account.user
          };
        }
        
        // Save updated config
        await saveConfig(config);
        
        // Update auth state
        setAuthData({
          ...authData,
          token: response.auth.token,
          expirationDate: tokenExpiry.toISOString()
        });
        
        console.log('Token renewed successfully');
        return true;
      } else {
        throw new Error('Invalid response from login API');
      }
    } catch (error) {
      console.error('Token renewal error:', error);
      setError(error.message || 'Failed to renew token');
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  // Context value
  const value = {
    isAuthenticated,
    isLoading,
    needsVerification,
    error,
    user,
    devices,
    authData,
    initAuth,
    login,
    verifyOTP,
    logout,
    fetchDevices,
    renewToken
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};