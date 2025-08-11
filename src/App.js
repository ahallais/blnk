import React, { useEffect, useState } from 'react';
import { Box, CircularProgress } from '@mui/material';
import { useAuth } from './contexts/AuthContext';
import Login from './components/Login';
import OTPVerification from './components/OTPVerification';
import Dashboard from './components/Dashboard';
import LoadingOverlay from './components/LoadingOverlay';
import { clearExpiredCache } from './services/cache';

function App() {
  const { 
    isAuthenticated, 
    isLoading, 
    needsVerification, 
    initAuth 
  } = useAuth();
  const [initializing, setInitializing] = useState(true);

  // Initialize authentication on app start
  useEffect(() => {
    const initialize = async () => {
      // Initialize authentication
      await initAuth();
      
      // Clear expired cache entries
      await clearExpiredCache();
      
      setInitializing(false);
    };

    initialize();
  }, [initAuth]);

  // Show loading spinner during initialization
  if (initializing) {
    return (
      <Box
        display="flex"
        justifyContent="center"
        alignItems="center"
        minHeight="100vh"
      >
        <CircularProgress />
      </Box>
    );
  }

  // Render the appropriate component based on authentication state
  return (
    <>
      {isLoading && <LoadingOverlay />}
      
      {!isAuthenticated && !needsVerification && <Login />}
      
      {!isAuthenticated && needsVerification && <OTPVerification />}
      
      {isAuthenticated && <Dashboard />}
    </>
  );
}

export default App;