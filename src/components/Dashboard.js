import React, { useEffect, useState } from 'react';
import {
  Box,
  Button,
  Typography,
  Paper,
  Container,
  Grid,
  Divider,
  Chip,
  Card,
  CardContent,
  CardHeader,
  Avatar,
  IconButton,
  List,
  ListItem,
  ListItemText,
  ListItemAvatar,
  ListItemSecondaryAction,
  Snackbar,
  Alert,
  Tabs,
  Tab,
  CircularProgress,
} from '@mui/material';
import LogoutIcon from '@mui/icons-material/Logout';
import RefreshIcon from '@mui/icons-material/Refresh';
import SaveIcon from '@mui/icons-material/Save';
import VideocamIcon from '@mui/icons-material/Videocam';
import PhotoLibraryIcon from '@mui/icons-material/PhotoLibrary';
import HomeIcon from '@mui/icons-material/Home';
import InfoIcon from '@mui/icons-material/Info';
import BatteryFullIcon from '@mui/icons-material/BatteryFull';
import BatteryAlertIcon from '@mui/icons-material/BatteryAlert';
import WifiIcon from '@mui/icons-material/Wifi';
import { useAuth } from '../contexts/AuthContext';
import { formatDate, getBatteryInfo, getDeviceStatusInfo } from '../utils/helpers';
import DeviceList from './DeviceList';
import MediaList from './MediaList';

// TabPanel component for tab content
function TabPanel(props) {
  const { children, value, index, ...other } = props;

  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`simple-tabpanel-${index}`}
      aria-labelledby={`simple-tab-${index}`}
      {...other}
    >
      {value === index && (
        <Box sx={{ pt: 3 }}>
          {children}
        </Box>
      )}
    </div>
  );
}

const Dashboard = () => {
  const { user, authData, devices, logout, fetchDevices, renewToken } = useAuth();
  const [saveNotification, setSaveNotification] = useState({ open: false, message: '', severity: 'success' });
  const [tabValue, setTabValue] = useState(0); // Default to HOME tab (index 0)
  const [isRenewing, setIsRenewing] = useState(false);

  // Fetch devices on component mount
  useEffect(() => {
    if (authData.accountId && authData.token) {
      fetchDevices(authData.accountId, authData.token);
    }
  }, [authData.accountId, authData.token, fetchDevices]);

  const handleLogout = () => {
    logout();
  };

  const handleSaveConfig = async () => {
    try {
      // Generate a new UUID for the client
      const { v4: uuidv4 } = await import('uuid');
      const clientUuid = uuidv4();

      // Create the configuration object with required data
      const configData = {
        account_id: user?.accountId || authData?.accountId,
        user_id: user?.userId,
        client_id: authData?.clientId,
        client_verification_required: !authData?.clientVerified,
        token: authData?.token,
        token_expiry: new Date().toISOString(), // Current time as placeholder
        unique_id: authData?.uniqueId,
        device_identifier: clientUuid
      };

      // Check if we're running in Electron
      if (window.electron) {
        const result = await window.electron.configApi.saveConfigToFile(configData);
        
        if (result.success) {
          setSaveNotification({
            open: true,
            message: `Configuration saved to ${result.filePath}`,
            severity: 'success'
          });
        } else {
          setSaveNotification({
            open: true,
            message: result.message || 'Failed to save configuration',
            severity: 'error'
          });
        }
      } else {
        // Fallback for non-Electron environment (e.g., development)
        const blob = new Blob([JSON.stringify(configData, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'blink-config.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        setSaveNotification({
          open: true,
          message: 'Configuration downloaded',
          severity: 'success'
        });
      }
    } catch (error) {
      console.error('Error saving configuration:', error);
      setSaveNotification({
        open: true,
        message: error.message || 'Failed to save configuration',
        severity: 'error'
      });
    }
  };

  const handleCloseNotification = () => {
    setSaveNotification({ ...saveNotification, open: false });
  };

  const handleTabChange = (event, newValue) => {
    setTabValue(newValue);
  };

  const handleRenewToken = async () => {
    if (!isRenewing) {
      setIsRenewing(true);
      const success = await renewToken();
      if (success) {
        setSaveNotification({
          open: true,
          message: 'Token renewed successfully',
          severity: 'success'
        });
      } else {
        setSaveNotification({
          open: true,
          message: 'Failed to renew token',
          severity: 'error'
        });
      }
      setIsRenewing(false);
    }
  };

  return (
    <Container maxWidth="md" sx={{ py: 4 }}>
      <Box sx={{ mb: 4 }}>
        <Paper
          elevation={3}
          sx={{
            p: 3,
            borderRadius: 2,
          }}
        >
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              mb: 2,
            }}
          >
            <Typography variant="h5" component="h1">
              Dashboard
            </Typography>
            <Box>
              <Button
                variant="outlined"
                color="primary"
                startIcon={<SaveIcon />}
                onClick={handleSaveConfig}
                sx={{ mr: 1 }}
              >
                Save Configuration
              </Button>
              <Button
                variant="outlined"
                color="error"
                startIcon={<LogoutIcon />}
                onClick={handleLogout}
              >
                Logout
              </Button>
            </Box>
          </Box>

          <Divider sx={{ mb: 3 }} />

          {/* Tabs for Home, Devices, Media and About */}
          <Box sx={{ width: '100%' }}>
            <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
              <Tabs
                value={tabValue}
                onChange={handleTabChange}
                aria-label="dashboard tabs"
                variant="fullWidth"
              >
                <Tab
                  icon={<HomeIcon />}
                  label="HOME"
                  id="tab-0"
                  aria-controls="tabpanel-0"
                />
                <Tab
                  icon={<VideocamIcon />}
                  label="DEVICES"
                  id="tab-1"
                  aria-controls="tabpanel-1"
                />
                <Tab
                  icon={<PhotoLibraryIcon />}
                  label="MEDIA"
                  id="tab-2"
                  aria-controls="tabpanel-2"
                />
                <Tab
                  icon={<InfoIcon />}
                  label="ABOUT"
                  id="tab-3"
                  aria-controls="tabpanel-3"
                />
              </Tabs>
            </Box>
            
            {/* HOME Tab */}
            <TabPanel value={tabValue} index={0}>
              <Grid container spacing={3}>
                <Grid item xs={12} md={6}>
                  <Card variant="outlined">
                    <CardHeader title="Account Information" />
                    <CardContent>
                      <List dense>
                        <ListItem>
                          <ListItemText
                            primary="Email"
                            secondary={user?.email || 'Not available'}
                          />
                        </ListItem>
                        <ListItem>
                          <ListItemText
                            primary="Account ID"
                            secondary={user?.accountId || 'Not available'}
                          />
                        </ListItem>
                        <ListItem>
                          <ListItemText
                            primary="Client ID"
                            secondary={authData?.clientId || 'Not available'}
                          />
                        </ListItem>
                        <ListItem>
                          <ListItemText
                            primary="Client Verification"
                            secondary={
                              <Chip
                                label={authData?.clientVerified ? 'Verified' : 'Not Verified'}
                                color={authData?.clientVerified ? 'success' : 'error'}
                                size="small"
                              />
                            }
                          />
                        </ListItem>
                      </List>
                    </CardContent>
                  </Card>
                </Grid>

                <Grid item xs={12} md={6}>
                  <Card variant="outlined">
                    <CardHeader title="Session Information" />
                    <CardContent>
                      <List dense>
                        <ListItem>
                          <ListItemText
                            primary="Authentication Status"
                            secondary={
                              <Chip
                                label="Authenticated"
                                color="success"
                                size="small"
                              />
                            }
                          />
                        </ListItem>
                        <ListItem>
                          <ListItemText
                            primary="Device ID"
                            secondary={authData?.uniqueId || 'Not available'}
                          />
                        </ListItem>
                        <ListItem>
                          <ListItemText
                            primary="Auth Token"
                            secondary={authData?.token || 'Not available'}
                          />
                          <ListItemSecondaryAction>
                            <Button
                              variant="outlined"
                              color="primary"
                              size="small"
                              onClick={handleRenewToken}
                              disabled={isRenewing}
                              startIcon={isRenewing ? <CircularProgress size={16} /> : <RefreshIcon />}
                            >
                              Renew
                            </Button>
                          </ListItemSecondaryAction>
                        </ListItem>
                        <ListItem>
                          <ListItemText
                            primary="Token Expiration"
                            secondary={
                              authData?.expirationDate
                                ? formatDate(authData.expirationDate)
                                : 'Not available'
                            }
                          />
                        </ListItem>
                      </List>
                    </CardContent>
                  </Card>
                </Grid>
              </Grid>
            </TabPanel>
            
            {/* DEVICES Tab */}
            <TabPanel value={tabValue} index={1}>
              <DeviceList devices={devices} />
            </TabPanel>
            
            {/* MEDIA Tab */}
            <TabPanel value={tabValue} index={2}>
              <MediaList />
            </TabPanel>
            
            {/* ABOUT Tab */}
            <TabPanel value={tabValue} index={3}>
              <Box sx={{ maxWidth: '700px', mx: 'auto', textAlign: 'center' }}>
                <Typography variant="h5" component="h2" gutterBottom>
                  About This App
                </Typography>
                <Typography variant="body1" paragraph>
                  Contact iutu4059@gmail.com
                </Typography>
                <Typography variant="body1" paragraph>
                  Thank you for using my Blink Camera app! I've put a lot of time and effort into creating and maintaining this app to help you get the most out of your Blink cameras.
                </Typography>
                <Typography variant="body1" paragraph>
                  If you find the app helpful and would like to support my work, any donation—no matter how small—would be greatly appreciated. Your contributions help me keep the app free, updated, and improved for everyone.
                </Typography>
                <Typography variant="body1" paragraph>
                  Thank you for your generosity and support!
                </Typography>
                
                <Box sx={{ mt: 4, mb: 2 }}>
                  <Typography variant="h6" gutterBottom>
                    Donation Options
                  </Typography>
                  
                  <Paper elevation={2} sx={{ p: 2, mb: 2, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                    <Typography variant="subtitle1" gutterBottom>
                      PayPal
                    </Typography>
                    <Typography variant="body1" paragraph>
                    https://www.paypal.com/donate/?hosted_button_id=2KJH27VGGX6GG
                   </Typography>
                    <Button
                      variant="contained"
                      color="primary"
                      component="a"
                      href="https://www.paypal.com/donate/?hosted_button_id=2KJH27VGGX6GG"
                      target="_blank"
                      rel="noopener noreferrer"
                      sx={{ mt: 1 }}
                    >
                      Donate via PayPal
                    </Button>
                  </Paper>
                  
                  <Paper elevation={2} sx={{ p: 2, mb: 2 }}>
                    <Typography variant="subtitle1" gutterBottom>
                      Bitcoin
                    </Typography>
                    <Typography variant="body2" sx={{ wordBreak: 'break-all' }}>
                      1Mig113kgyvLAu4LeUbHYJNQXnqWoY58FD
                    </Typography>
                  </Paper>
                  
                  <Paper elevation={2} sx={{ p: 2 }}>
                    <Typography variant="subtitle1" gutterBottom>
                      Ethereum
                    </Typography>
                    <Typography variant="body2" sx={{ wordBreak: 'break-all' }}>
                      0x2A2ffC48C818D476BED04F8acF53725703979550
                    </Typography>
                  </Paper>
                </Box>
              </Box>
            </TabPanel>
          </Box>
        </Paper>
      </Box>

      {/* Notification Snackbar */}
      <Snackbar
        open={saveNotification.open}
        autoHideDuration={6000}
        onClose={handleCloseNotification}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          onClose={handleCloseNotification}
          severity={saveNotification.severity}
          variant="filled"
          sx={{ width: '100%' }}
        >
          {saveNotification.message}
        </Alert>
      </Snackbar>
    </Container>
  );
};

export default Dashboard;