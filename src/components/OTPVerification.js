import React, { useState } from 'react';
import {
  Box,
  Button,
  TextField,
  Typography,
  Paper,
  Container,
  Alert,
  CircularProgress,
} from '@mui/material';
import VerifiedUserIcon from '@mui/icons-material/VerifiedUser';
import { useAuth } from '../contexts/AuthContext';

const OTPVerification = () => {
  const { verifyOTP, error, isLoading, authData } = useAuth();
  const [pin, setPin] = useState('');
  const [formError, setFormError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    // Validate form
    if (!pin) {
      setFormError('PIN is required');
      return;
    }

    // Verify PIN
    await verifyOTP(pin);
  };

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
            <VerifiedUserIcon fontSize="large" />
          </Box>

          <Typography component="h1" variant="h5" gutterBottom>
            Verify Your Device
          </Typography>

          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
            A verification PIN has been sent to your email address.
          </Typography>

          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            Please enter the PIN below to verify your device.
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
              id="pin"
              label="Verification PIN"
              name="pin"
              autoComplete="one-time-code"
              autoFocus
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              inputProps={{ maxLength: 6 }}
            />

            <Button
              type="submit"
              fullWidth
              variant="contained"
              sx={{ mt: 3, mb: 2, py: 1.5 }}
              disabled={isLoading}
            >
              {isLoading ? (
                <CircularProgress size={24} color="inherit" />
              ) : (
                'Verify PIN'
              )}
            </Button>

            <Typography variant="body2" color="text.secondary" align="center">
              Client ID: {authData?.clientId || 'Unknown'}
            </Typography>
          </Box>
        </Paper>
      </Box>
    </Container>
  );
};

export default OTPVerification;