import React, { useState, useEffect } from 'react';
import {
  Box,
  Button,
  TextField,
  Typography,
  Paper,
  Container,
  Alert,
  FormControlLabel,
  Checkbox,
  InputAdornment,
  IconButton,
  CircularProgress,
} from '@mui/material';
import { Visibility, VisibilityOff } from '@mui/icons-material';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import { useAuth } from '../contexts/AuthContext';
import { getStoredConfig, saveConfig } from '../services/storage';

const Login = () => {
  const { login, error, isAuthenticated } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState('');
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  // Check if auth information already exists in cache/auth/auth.json
  useEffect(() => {
    const checkExistingAuth = async () => {
      try {
        setIsCheckingAuth(true);
        
        // Get stored config which includes auth data from auth.json
        const config = await getStoredConfig();
        
        // Check if we have valid auth data
        if (config && config.auth && config.auth.token && config.auth.token_expiry) {
          const tokenExpiry = new Date(config.auth.token_expiry);
          const now = new Date();
          
          // If token is still valid, attempt auto-login
          if (tokenExpiry > now && config.auth.client_verified) {
            console.log('Valid auth token found in cache, attempting auto-login');
            
            // Store login information in login.json
            if (config.credentials && config.credentials.email) {
              // Get existing login info if available
              let loginInfo = {};
              try {
                if (window.electron && window.electron.configApi) {
                  const result = await window.electron.configApi.getConfig();
                  if (result && result.loginInfo) {
                    loginInfo = result.loginInfo;
                  }
                }
              } catch (error) {
                console.log('No existing login info found, creating new');
              }
              
              const timestamp = new Date().toISOString();
              
              // Update login info
              loginInfo = {
                ...loginInfo,
                email: config.credentials.email,
                last_login: timestamp,
                auto_login: true,
                login_source: 'cache',
                login_attempts: [
                  {
                    timestamp,
                    success: true,
                    source: 'cache'
                  },
                  ...(loginInfo.login_attempts || [])
                ].slice(0, 10), // Keep only the last 10 login attempts
                device_info: {
                  app_version: process.env.REACT_APP_VERSION || '1.0.0',
                  platform: 'electron',
                  os: navigator.platform
                }
              };
              
              // Use window.electron to save login info to cache/auth/login.json
              if (window.electron && window.electron.configApi) {
                await window.electron.configApi.saveConfigToSpecificFile('cache/auth/login.json', loginInfo);
                console.log('Login information saved to cache/auth/login.json');
              }
              
              // Set email from stored credentials
              setEmail(config.credentials.email);
              
              // Attempt login with stored credentials
              if (config.credentials.password) {
                await login(config.credentials.email, config.credentials.password);
              }
            }
          }
        }
        
        // Load saved email if available
        if (config && config.credentials && config.credentials.email) {
          setEmail(config.credentials.email);
        }
      } catch (error) {
        console.error('Error checking auth cache:', error);
      } finally {
        setIsCheckingAuth(false);
      }
    };

    checkExistingAuth();
  }, [login]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    // Validate form
    if (!email) {
      setFormError('Email is required');
      return;
    }

    if (!password) {
      setFormError('Password is required');
      return;
    }

    // Save remember me preference
    const config = await getStoredConfig() || {};
    config.settings = {
      ...(config.settings || {}),
      auto_login: rememberMe,
    };
    await saveConfig(config);

    // Get existing login info if available
    let loginInfo = {};
    try {
      if (window.electron && window.electron.configApi) {
        const result = await window.electron.configApi.getConfig();
        if (result && result.loginInfo) {
          loginInfo = result.loginInfo;
        }
      }
    } catch (error) {
      console.log('No existing login info found, creating new');
    }
    
    const timestamp = new Date().toISOString();
    
    // Update login info
    loginInfo = {
      ...loginInfo,
      email: email,
      last_login: timestamp,
      auto_login: rememberMe,
      login_source: 'manual',
      login_attempts: [
        {
          timestamp,
          success: true,
          source: 'manual'
        },
        ...(loginInfo.login_attempts || [])
      ].slice(0, 10), // Keep only the last 10 login attempts
      device_info: {
        app_version: process.env.REACT_APP_VERSION || '1.0.0',
        platform: 'electron',
        os: navigator.platform
      }
    };
    
    // Use window.electron to save login info to cache/auth/login.json
    if (window.electron && window.electron.configApi) {
      await window.electron.configApi.saveConfigToSpecificFile('cache/auth/login.json', loginInfo);
      console.log('Login information saved to cache/auth/login.json');
    }

    // Attempt login
    await login(email, password);
  };

  const toggleShowPassword = () => {
    setShowPassword(!showPassword);
  };

  // If already authenticated, don't show the login form
  if (isAuthenticated) {
    return null;
  }

  // Show loading indicator while checking auth
  if (isCheckingAuth) {
    return (
      <Container component="main" maxWidth="xs">
        <Box
          sx={{
            marginTop: 8,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
          }}
        >
          <CircularProgress />
          <Typography variant="body1" sx={{ mt: 2 }}>
            Checking authentication...
          </Typography>
        </Box>
      </Container>
    );
  }

  return (
    <Container component="main" maxWidth="xs">
      <Box
        sx={{
          marginTop: 8,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
        }}
      >
        <Paper
          elevation={3}
          sx={{
            padding: 4,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            borderRadius: 2,
          }}
        >
          <Box
            sx={{
              backgroundColor: 'primary.main',
              borderRadius: '50%',
              padding: 1,
              marginBottom: 2,
            }}
          >
            <LockOutlinedIcon fontSize="large" />
          </Box>

          <Typography component="h1" variant="h5" gutterBottom>
            Bl-nk Desktop
          </Typography>

          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            Sign in to your Bl-nk account
          </Typography>

          {(error || formError) && (
            <Alert severity="error" sx={{ width: '100%', mb: 2 }}>
              {formError || error}
            </Alert>
          )}

          <Box component="form" onSubmit={handleSubmit} sx={{ mt: 1, width: '100%' }}>
            <TextField
              margin="normal"
              required
              fullWidth
              id="email"
              label="Email Address"
              name="email"
              autoComplete="email"
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />

            <TextField
              margin="normal"
              required
              fullWidth
              name="password"
              label="Password"
              type={showPassword ? 'text' : 'password'}
              id="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      aria-label="toggle password visibility"
                      onClick={toggleShowPassword}
                      edge="end"
                    >
                      {showPassword ? <VisibilityOff /> : <Visibility />}
                    </IconButton>
                  </InputAdornment>
                ),
              }}
            />

            <FormControlLabel
              control={
                <Checkbox
                  value="remember"
                  color="primary"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />
              }
              label="Remember me"
            />

            <Button
              type="submit"
              fullWidth
              variant="contained"
              sx={{ mt: 3, mb: 2, py: 1.5 }}
            >
              Sign In
            </Button>
          </Box>
        </Paper>
      </Box>
    </Container>
  );
};

export default Login;