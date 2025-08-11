import React, { useState, useCallback } from 'react';
import {
  Box,
  Typography,
  Paper,
  Grid,
  Card,
  CardContent,
  CardHeader,
  Avatar,
  Chip,
  List,
  ListItem,
  ListItemText,
  ListItemAvatar,
  Divider,
  Button,
  IconButton,
  CircularProgress,
  Tooltip,
  Tabs,
  Tab,
  CardMedia,
} from '@mui/material';
import VideocamIcon from '@mui/icons-material/Videocam';
import BatteryFullIcon from '@mui/icons-material/BatteryFull';
import BatteryAlertIcon from '@mui/icons-material/BatteryAlert';
import WifiIcon from '@mui/icons-material/Wifi';
import RefreshIcon from '@mui/icons-material/Refresh';
import SyncIcon from '@mui/icons-material/Sync';
import DoorFrontIcon from '@mui/icons-material/DoorFront';
import VisibilityIcon from '@mui/icons-material/Visibility';
import PlayCircleIcon from '@mui/icons-material/PlayCircle';
import { getBatteryInfo, getDeviceStatusInfo, formatDate } from '../utils/helpers';
import { useAuth } from '../contexts/AuthContext';
import { getThumbnail, requestLiveview } from '../services/api';
import { getCachedThumbnail } from '../services/thumbnailService';

// TabPanel component for tab content
function TabPanel(props) {
  const { children, value, index, ...other } = props;

  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`device-tabpanel-${index}`}
      aria-labelledby={`device-tab-${index}`}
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

const DeviceList = ({ devices }) => {
  const { authData, fetchDevices } = useAuth();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [tabValue, setTabValue] = useState(0); // Default to Cameras tab
  const [thumbnails, setThumbnails] = useState({});
  const [isLoading, setIsLoading] = useState({});
  const [liveviewUrls, setLiveviewUrls] = useState({});

  const handleLiveview = useCallback(async (camera) => {
    try {
      /*
      setIsLoading(prev => ({ ...prev, [camera.id]: true }));
      const response = await requestLiveview(
        authData.accountId,
        camera.network_id,
        camera.id,
        authData.token
      );
      console.log('Liveview response:', response);
      setLiveviewUrls(prev => ({ ...prev, [camera.id]: response.server }));
      */
    } catch (error) {
      console.error('Error requesting liveview:', error);
      alert('Failed to start live view: ' + error.message);
    } finally {
      setIsLoading(prev => ({ ...prev, [camera.id]: false }));
    }
  }, [authData]);

  const handleTabChange = (event, newValue) => {
    setTabValue(newValue);
  };

  const handleRefresh = () => {
    if (authData.accountId && authData.token && !isRefreshing) {
      setIsRefreshing(true);
      
      // First refresh the devices data
      fetchDevices(authData.accountId, authData.token, true)
        .then(async () => {
          // Then refresh thumbnails
          const newThumbnails = { ...thumbnails };
          
          // Refresh camera thumbnails
          for (const camera of devices.cameras || []) {
            if (camera.thumbnail) {
              try {
                const thumbnailData = await getCachedThumbnail(
                  camera.thumbnail,
                  camera.id,
                  authData.token,
                  { device_name: camera.name, id: camera.id },
                  true // Force refresh
                );
                newThumbnails[camera.id] = thumbnailData;
              } catch (error) {
                console.error(`Error refreshing thumbnail for camera ${camera.name}:`, error);
              }
            }
          }
          
          // Refresh owl thumbnails
          for (const owl of devices.owls || []) {
            if (owl.thumbnail) {
              try {
                const thumbnailData = await getCachedThumbnail(
                  owl.thumbnail,
                  owl.id,
                  authData.token,
                  { device_name: owl.name, id: owl.id },
                  true // Force refresh
                );
                newThumbnails[owl.id] = thumbnailData;
              } catch (error) {
                console.error(`Error refreshing thumbnail for owl ${owl.name}:`, error);
              }
            }
          }
          
          // Refresh doorbell thumbnails
          for (const doorbell of devices.doorbells || []) {
            if (doorbell.thumbnail) {
              try {
                const thumbnailData = await getCachedThumbnail(
                  doorbell.thumbnail,
                  doorbell.id,
                  authData.token,
                  { device_name: doorbell.name, id: doorbell.id },
                  true // Force refresh
                );
                newThumbnails[doorbell.id] = thumbnailData;
              } catch (error) {
                console.error(`Error refreshing thumbnail for doorbell ${doorbell.name}:`, error);
              }
            }
          }
          
          setThumbnails(newThumbnails);
        })
        .finally(() => {
          // Reset refreshing state after a delay to prevent rapid successive refreshes
          setTimeout(() => {
            setIsRefreshing(false);
          }, 3000); // 3 seconds delay
        });
    }
  };

  // Load thumbnails for devices that have them
  React.useEffect(() => {
    const loadThumbnails = async () => {
      const newThumbnails = {};
      
      // Load camera thumbnails
      for (const camera of devices.cameras || []) {
        if (camera.thumbnail) {
          try {
            const thumbnailData = await getCachedThumbnail(
              camera.thumbnail,
              camera.id,
              authData.token,
              { device_name: camera.name, id: camera.id },
              false // Don't force refresh
            );
            newThumbnails[camera.id] = thumbnailData;
          } catch (error) {
            console.error(`Error loading thumbnail for camera ${camera.name}:`, error);
          }
        }
      }
      
      // Load owl thumbnails
      for (const owl of devices.owls || []) {
        if (owl.thumbnail) {
          try {
            const thumbnailData = await getCachedThumbnail(
              owl.thumbnail,
              owl.id,
              authData.token,
              { device_name: owl.name, id: owl.id },
              false // Don't force refresh
            );
            newThumbnails[owl.id] = thumbnailData;
          } catch (error) {
            console.error(`Error loading thumbnail for owl ${owl.name}:`, error);
          }
        }
      }
      
      // Load doorbell thumbnails
      for (const doorbell of devices.doorbells || []) {
        if (doorbell.thumbnail) {
          try {
            const thumbnailData = await getCachedThumbnail(
              doorbell.thumbnail,
              doorbell.id,
              authData.token,
              { device_name: doorbell.name, id: doorbell.id },
              false // Don't force refresh
            );
            newThumbnails[doorbell.id] = thumbnailData;
          } catch (error) {
            console.error(`Error loading thumbnail for doorbell ${doorbell.name}:`, error);
          }
        }
      }
      
      setThumbnails(newThumbnails);
    };
    
    loadThumbnails();
  }, [devices, authData.token]); // Removed thumbnails from dependency array

  // Check if all device types are empty
  const allDevicesEmpty =
    (!devices.cameras || devices.cameras.length === 0) &&
    (!devices.sync_modules || devices.sync_modules.length === 0) &&
    (!devices.owls || devices.owls.length === 0) &&
    (!devices.doorbells || devices.doorbells.length === 0);
    
  if (allDevicesEmpty) {
    return (
      <Paper
        elevation={3}
        sx={{
          p: 3,
          borderRadius: 2,
          textAlign: 'center',
        }}
      >
        <Typography variant="h6" color="text.secondary">
          No devices found
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          There are no Blink devices associated with this account.
        </Typography>
      </Paper>
    );
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h5" component="h2">
          Your Devices
        </Typography>
        <Tooltip title="Refresh device list">
          <IconButton
            color="primary"
            onClick={handleRefresh}
            disabled={isRefreshing}
            aria-label="refresh devices"
          >
            {isRefreshing ? <CircularProgress size={24} /> : <RefreshIcon />}
          </IconButton>
        </Tooltip>
      </Box>

      {/* Device type tabs */}
      <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
        <Tabs
          value={tabValue}
          onChange={handleTabChange}
          aria-label="device type tabs"
          variant="scrollable"
          scrollButtons="auto"
        >
          <Tab
            icon={<VideocamIcon />}
            label={`Cameras (${devices.cameras?.length || 0})`}
            id="device-tab-0"
            aria-controls="device-tabpanel-0"
          />
          <Tab
            icon={<SyncIcon />}
            label={`Sync Modules (${devices.sync_modules?.length || 0})`}
            id="device-tab-1"
            aria-controls="device-tabpanel-1"
          />
          <Tab
            icon={<VisibilityIcon />}
            label={`Owls (${devices.owls?.length || 0})`}
            id="device-tab-2"
            aria-controls="device-tabpanel-2"
          />
          <Tab
            icon={<DoorFrontIcon />}
            label={`Doorbells (${devices.doorbells?.length || 0})`}
            id="device-tab-3"
            aria-controls="device-tabpanel-3"
          />
        </Tabs>
      </Box>

      {/* Cameras Tab */}
      <TabPanel value={tabValue} index={0}>
        <Grid container spacing={3}>
          {devices.cameras && devices.cameras.map((camera) => {
            const batteryInfo = getBatteryInfo(camera.battery);
            const statusInfo = getDeviceStatusInfo(camera.status);

            return (
              <Grid item xs={12} md={6} key={camera.id}>
                <Card variant="outlined">
                  <CardHeader
                    avatar={
                      <Avatar sx={{ bgcolor: 'primary.main' }}>
                        <VideocamIcon />
                      </Avatar>
                    }
                    title={camera.name}
                    subheader={
                      <Chip
                        label={statusInfo.text}
                        size="small"
                        sx={{ color: 'white', bgcolor: statusInfo.color, mt: 1 }}
                      />
                    }
                    /*action={
                      <Box>
                        <Tooltip title="Start live view">
                          <IconButton
                            onClick={() => handleLiveview(camera)}
                            disabled={isLoading[camera.id]}
                            color="primary"
                          >
                            {isLoading[camera.id] ? (
                              <CircularProgress size={24} />
                            ) : (
                              <PlayCircleIcon />
                            )}
                          </IconButton>
                        </Tooltip>
                        {liveviewUrls[camera.id] && (
                          <Box sx={{ mt: 1, maxWidth: '100%' }}>
                            <Typography variant="caption" sx={{
                              display: 'block',
                              color: 'text.secondary',
                              wordBreak: 'break-all',
                              whiteSpace: 'normal'
                            }}>
                              RTSP URL: {liveviewUrls[camera.id]}
                            </Typography>
                          </Box>
                        )}
                      </Box>
                    }*/
                  />
                  {thumbnails[camera.id] && (
                    <CardMedia
                      component="img"
                      height="140"
                      image={thumbnails[camera.id]}
                      alt={`${camera.name} thumbnail`}
                      sx={{ objectFit: 'cover' }}
                    />
                  )}
                  <CardContent>
                    <List dense>
                      <ListItem>
                        <ListItemAvatar>
                          <Avatar sx={{ bgcolor: batteryInfo.color }}>
                            {camera.battery === 'low' ? (
                              <BatteryAlertIcon />
                            ) : (
                              <BatteryFullIcon />
                            )}
                          </Avatar>
                        </ListItemAvatar>
                        <ListItemText
                          primary="Battery"
                          secondary={batteryInfo.text}
                        />
                      </ListItem>

                      <Divider variant="inset" component="li" />

                      <ListItem>
                        <ListItemAvatar>
                          <Avatar>
                            <WifiIcon />
                          </Avatar>
                        </ListItemAvatar>
                        <ListItemText
                          primary="Wi-Fi Signal"
                          secondary={
                            camera.signals && camera.signals.wifi
                              ? `${camera.signals.wifi}/5`
                              : 'Unknown'
                          }
                        />
                      </ListItem>

                      <Divider variant="inset" component="li" />

                      <ListItem>
                        <ListItemText
                          primary="Updated At"
                          secondary={formatDate(camera.updated_at) || 'Unknown'}
                        />
                      </ListItem>

                      <Divider variant="inset" component="li" />

                      <ListItem>
                        <ListItemText
                          primary="Serial Number"
                          secondary={camera.serial || 'Unknown'}
                        />
                      </ListItem>

                      <Divider variant="inset" component="li" />

                      <ListItem>
                        <ListItemText
                          primary="Firmware Version"
                          secondary={camera.fw_version || 'Unknown'}
                        />
                      </ListItem>
                    </List>
                  </CardContent>
                </Card>
              </Grid>
            );
          })}
        </Grid>
      </TabPanel>

      {/* Sync Modules Tab */}
      <TabPanel value={tabValue} index={1}>
        <Grid container spacing={3}>
          {devices.sync_modules && devices.sync_modules.map((syncModule) => {
            const statusInfo = getDeviceStatusInfo(syncModule.status);

            return (
              <Grid item xs={12} md={6} key={syncModule.id}>
                <Card variant="outlined">
                  <CardHeader
                    avatar={
                      <Avatar sx={{ bgcolor: 'info.main' }}>
                        <SyncIcon />
                      </Avatar>
                    }
                    title={syncModule.name}
                    subheader={
                      <Chip
                        label={statusInfo.text}
                        size="small"
                        sx={{ color: 'white', bgcolor: statusInfo.color, mt: 1 }}
                      />
                    }
                  />
                  <CardContent>
                    <List dense>
                      <ListItem>
                        <ListItemText
                          primary="Serial Number"
                          secondary={syncModule.serial || 'Unknown'}
                        />
                      </ListItem>

                      <Divider variant="inset" component="li" />

                      <ListItem>
                        <ListItemText
                          primary="Updated At"
                          secondary={formatDate(syncModule.updated_at) || 'Unknown'}
                        />
                      </ListItem>

                      <Divider variant="inset" component="li" />

                      <ListItem>
                        <ListItemAvatar>
                          <Avatar>
                            <WifiIcon />
                          </Avatar>
                        </ListItemAvatar>
                        <ListItemText
                          primary="Wi-Fi Signal"
                          secondary={
                            syncModule.wifi_strength
                              ? `${syncModule.wifi_strength}/5`
                              : 'Unknown'
                          }
                        />
                      </ListItem>

                      <Divider variant="inset" component="li" />

                      <ListItem>
                        <ListItemText
                          primary="Firmware Version"
                          secondary={syncModule.fw_version || 'Unknown'}
                        />
                      </ListItem>
                    </List>
                  </CardContent>
                </Card>
              </Grid>
            );
          })}
        </Grid>
      </TabPanel>

      {/* Owls Tab */}
      <TabPanel value={tabValue} index={2}>
        <Grid container spacing={3}>
          {devices.owls && devices.owls.map((owl) => {
            const statusInfo = getDeviceStatusInfo(owl.status);

            return (
              <Grid item xs={12} md={6} key={owl.id}>
                <Card variant="outlined">
                  <CardHeader
                    avatar={
                      <Avatar sx={{ bgcolor: 'secondary.main' }}>
                        <VisibilityIcon />
                      </Avatar>
                    }
                    title={owl.name}
                    subheader={
                      <Chip
                        label={statusInfo.text}
                        size="small"
                        sx={{ color: 'white', bgcolor: statusInfo.color, mt: 1 }}
                      />
                    }/*
                    action={
                      <Tooltip title="Start live view">
                        <IconButton
                          onClick={() => handleLiveview(owl)}
                          disabled={isLoading[owl.id]}
                          color="primary"
                        >
                          {isLoading[owl.id] ? (
                            <CircularProgress size={24} />
                          ) : (
                            <PlayCircleIcon />
                          )}
                        </IconButton>
                      </Tooltip>
                    }*/
                  />
                  {thumbnails[owl.id] && (
                    <CardMedia
                      component="img"
                      height="140"
                      image={thumbnails[owl.id]}
                      alt={`${owl.name} thumbnail`}
                      sx={{ objectFit: 'cover' }}
                    />
                  )}
                  <CardContent>
                    <List dense>
                      <ListItem>
                        <ListItemText
                          primary="Serial Number"
                          secondary={owl.serial || 'Unknown'}
                        />
                      </ListItem>

                      <Divider variant="inset" component="li" />

                      <ListItem>
                        <ListItemText
                          primary="Updated At"
                          secondary={formatDate(owl.updated_at) || 'Unknown'}
                        />
                      </ListItem>

                      <Divider variant="inset" component="li" />

                      <ListItem>
                        <ListItemText
                          primary="Firmware Version"
                          secondary={owl.fw_version || 'Unknown'}
                        />
                      </ListItem>

                      <Divider variant="inset" component="li" />

                      <ListItem>
                        <ListItemText
                          primary="Enabled"
                          secondary={owl.enabled ? 'Yes' : 'No'}
                        />
                      </ListItem>
                    </List>
                  </CardContent>
                </Card>
              </Grid>
            );
          })}
        </Grid>
      </TabPanel>

      {/* Doorbells Tab */}
      <TabPanel value={tabValue} index={3}>
        <Grid container spacing={3}>
          {devices.doorbells && devices.doorbells.map((doorbell) => {
            const batteryInfo = getBatteryInfo(doorbell.battery);
            const statusInfo = getDeviceStatusInfo(doorbell.status);

            return (
              <Grid item xs={12} md={6} key={doorbell.id}>
                <Card variant="outlined">
                  <CardHeader
                    avatar={
                      <Avatar sx={{ bgcolor: 'warning.main' }}>
                        <DoorFrontIcon />
                      </Avatar>
                    }
                    title={doorbell.name}
                    subheader={
                      <Chip
                        label={statusInfo.text}
                        size="small"
                        sx={{ color: 'white', bgcolor: statusInfo.color, mt: 1 }}
                      />
                    }
                  />
                  {thumbnails[doorbell.id] && (
                    <CardMedia
                      component="img"
                      height="140"
                      image={thumbnails[doorbell.id]}
                      alt={`${doorbell.name} thumbnail`}
                      sx={{ objectFit: 'cover' }}
                    />
                  )}
                  <CardContent>
                    <List dense>
                      <ListItem>
                        <ListItemAvatar>
                          <Avatar sx={{ bgcolor: batteryInfo.color }}>
                            {doorbell.battery === 'low' ? (
                              <BatteryAlertIcon />
                            ) : (
                              <BatteryFullIcon />
                            )}
                          </Avatar>
                        </ListItemAvatar>
                        <ListItemText
                          primary="Battery"
                          secondary={batteryInfo.text}
                        />
                      </ListItem>

                      <Divider variant="inset" component="li" />

                      <ListItem>
                        <ListItemAvatar>
                          <Avatar>
                            <WifiIcon />
                          </Avatar>
                        </ListItemAvatar>
                        <ListItemText
                          primary="Wi-Fi Signal"
                          secondary={
                            doorbell.signals && doorbell.signals.wifi
                              ? `${doorbell.signals.wifi}/5`
                              : 'Unknown'
                          }
                        />
                      </ListItem>

                      <Divider variant="inset" component="li" />

                      <ListItem>
                        <ListItemText
                          primary="Serial Number"
                          secondary={doorbell.serial || 'Unknown'}
                        />
                      </ListItem>

                      <Divider variant="inset" component="li" />

                      <ListItem>
                        <ListItemText
                          primary="Updated At"
                          secondary={formatDate(doorbell.updated_at) || 'Unknown'}
                        />
                      </ListItem>

                      <Divider variant="inset" component="li" />

                      <ListItem>
                        <ListItemText
                          primary="Firmware Version"
                          secondary={doorbell.fw_version || 'Unknown'}
                        />
                      </ListItem>
                    </List>
                  </CardContent>
                </Card>
              </Grid>
            );
          })}
        </Grid>
      </TabPanel>
    </Box>
  );
};

export default DeviceList;