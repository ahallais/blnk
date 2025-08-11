import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Paper,
  Grid,
  Card,
  CardContent,
  CardMedia,
  CardActionArea,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  CircularProgress,
  Pagination,
  Chip,
  Alert,
  Snackbar,
} from '@mui/material';
import VideocamIcon from '@mui/icons-material/Videocam';
import DownloadIcon from '@mui/icons-material/Download';
import RefreshIcon from '@mui/icons-material/Refresh';
import { getMediaChangedNoCache, getMediaChanged, downloadVideo } from '../services/api';
import { getCachedThumbnail, cleanupThumbnailCache, clearAllThumbnailCache } from '../services/thumbnailService';
import { formatDate } from '../utils/helpers';
import { getRoundedTimestamp } from '../utils/dateHelpers';
import { useAuth } from '../contexts/AuthContext';

const MediaList = () => {
  const handleForceUpdate = async () => {
    try {
      setLoading(true);
      // Clear existing media first
      setMedia([]);
      
      console.log('Force updating media');
      const response = await getMediaChangedNoCache(
        authData.accountId,
        authData.token
      );

      if (response && response.media) {
        // Sort media by created_at in descending order
        const sortedMedia = response.media.sort(
          (a, b) => new Date(b.created_at) - new Date(a.created_at)
        );
        setMedia(sortedMedia);
        
        // Show success message
        setAlert({
          severity: 'success',
          message: 'Media list has been force updated successfully'
        });
        setAlertOpen(true);
      }

      if (response && response._alert) {
        setAlert(response._alert);
        setAlertOpen(true);
      }
    } catch (error) {
      console.error('Error force updating media:', error);
      setError('Failed to force update media. Please try again.');
      setAlert({
        severity: 'error',
        message: 'Failed to force update media: ' + error.message
      });
      setAlertOpen(true);
    } finally {
      setLoading(false);
    }
  };

  const getMostRecentDate = (mediaList) => {
    if (!mediaList || mediaList.length === 0) return null;
    return mediaList.reduce((mostRecent, item) => {
      const itemDate = new Date(item.created_at);
      return itemDate > mostRecent ? itemDate : mostRecent;
    }, new Date(mediaList[0].created_at));
  };

  const handleUpdateMedia = async () => {
    try {
      setLoading(true);
      const mostRecentDate = getMostRecentDate(media);
      
      if (!mostRecentDate) {
        setError('No media items to update from');
        return;
      }

      const encodedDate = encodeURIComponent(mostRecentDate.toISOString());
      const response = await getMediaChanged(
        authData.accountId,
        authData.token,
        encodedDate,
        1
      );

      if (response && response.media) {
        // Merge new media with existing media, sorted by created_at
        const combinedMedia = [...response.media, ...media]
          .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        
        // Remove duplicates based on id
        const uniqueMedia = combinedMedia.filter((item, index, self) =>
          index === self.findIndex((t) => t.id === item.id)
        );
        
        setMedia(uniqueMedia);
      }

      if (response && response._alert) {
        setAlert(response._alert);
        setAlertOpen(true);
      }
    } catch (error) {
      console.error('Error updating media:', error);
      setError('Failed to update media. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const { authData } = useAuth();
  const [media, setMedia] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedMedia, setSelectedMedia] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [loadMorePage, setLoadMorePage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMoreMedia, setHasMoreMedia] = useState(true);
  const [alert, setAlert] = useState(null);
  const [alertOpen, setAlertOpen] = useState(false);
  const [forceRefreshKey, setForceRefreshKey] = useState(0);

  // Calculate timestamp for 4 days ago at midnight
  const getSinceTimestamp = () => {
    return getRoundedTimestamp(5000);
  };

  // Get January 1, 2017 timestamp for load more functionality
  const getOlderTimestamp = () => {
    const date = new Date(2017, 0, 1); // January 1, 2017
    return date.toISOString();
  };

  // Fetch media on component mount and when page changes
  useEffect(() => {
    const fetchMedia = async () => {
      try {
        setLoading(true);
        setError(null);

        const since = getSinceTimestamp();
        console.log('ACCCOUNT IDDDDD:',authData);

        const response = await getMediaChanged(
          authData.accountId,
          authData.token,
          since,
          page
        );

      // Log the response
      console.log('Media fetch response:', response);

        // Check if the response contains an alert
        if (response && response._alert) {
          setAlert(response._alert);
          setAlertOpen(true);
        }

        if (response && response.media) {
          setMedia(response.media);
          
          // Calculate total pages based on limit
          if (response.limit) {
            const totalItems = response.media.length;
            const totalPages = Math.ceil(totalItems / response.limit);
            setTotalPages(totalPages > 0 ? totalPages : 1);
          }
        } else {
          setMedia([]);
        }
      } catch (error) {
        console.error('Error fetching media:', error);
        setError('Media fetch failed. Renew token on Home and retry.');
      } finally {
        setLoading(false);
      }
    };

    if (authData.accountId && authData.token) {
      fetchMedia();
    }
  }, [authData.accountId, authData.token, page]);

  // Clean up old thumbnails on component mount
  useEffect(() => {
    cleanupThumbnailCache();
  }, []);

  const handleRefreshMedia = async () => {
    try {
      setLoading(true);
      await clearAllThumbnailCache();
      const since = getSinceTimestamp();
      const response = await getMediaChanged(
        authData.accountId,
        authData.token,
        since,
        page,
        true // Force refresh
      );
      // Check if the response contains an alert
      if (response && response._alert) {
        setAlert(response._alert);
        setAlertOpen(true);
      }
      
      setMedia(response?.media || []);
    } catch (error) {
      console.error('Error refreshing media:', error);
      setError('Failed to refresh media. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handlePageChange = (event, value) => {
    setPage(value);
  };

  const handleMediaClick = (mediaItem) => {
    setSelectedMedia(mediaItem);
    setDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
  };
  
  const handleCloseAlert = (event, reason) => {
    if (reason === 'clickaway') {
      return;
    }
    setAlertOpen(false);
  };

  const handleDownloadVideo = async (mediaItem) => {
    try {
      if (!mediaItem || !mediaItem.media) {
        console.error('No media URL available for download');
        return;
      }

      // Add account ID to metadata for proper URL construction
      const metadata = {
        ...mediaItem,
        account_id: authData.accountId
      };

      const result = await downloadVideo(mediaItem.media, authData.token, metadata);
      
      if (result.success) {
        console.log(`Video downloaded successfully to: ${result.filePath}`);
      } else {
        console.error(`Failed to download video: ${result.message}`);
      }
    } catch (error) {
      console.error('Error downloading video:', error);
    }
  };

  const handleReloadThumbnail = () => {
    setForceRefreshKey(prev => prev + 1);
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Paper
        elevation={3}
        sx={{
          p: 3,
          borderRadius: 2,
          textAlign: 'center',
        }}
      >
        <Typography variant="h6" color="error">
          {error}
        </Typography>
      </Paper>
    );
  }

  if (!media || media.length === 0) {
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
          No media found 
        </Typography>
            <Box sx={{ display: 'flex', gap: 1 }}>
          <Button
            variant="outlined"
            size="small"
            onClick={handleForceUpdate}
            startIcon={<RefreshIcon />}
          >
            Force Update
          </Button>
   
        </Box>

      </Paper>
    );
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h5" component="h2">
          Media
        </Typography>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button
            variant="outlined"
            size="small"
            onClick={handleForceUpdate}
            startIcon={<RefreshIcon />}
          >
            Force Update
          </Button>
   
        </Box>
      </Box>

      <Grid container spacing={2}>
        {media.map((mediaItem) => (
          <Grid item xs={6} sm={4} md={3} key={mediaItem.id}>
            <MediaCard 
              mediaItem={mediaItem} 
              authToken={authData.token} 
              onClick={() => handleMediaClick(mediaItem)} 
            />
          </Grid>
        ))}
      </Grid>

      {totalPages > 1 && (
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4 }}>
          <Pagination
            count={totalPages}
            page={page}
            onChange={handlePageChange}
            color="primary"
          />
        </Box>
      )}

      {/* Media Details Dialog */}
      <Dialog open={dialogOpen} onClose={handleCloseDialog} maxWidth="md">
        {selectedMedia && (
          <>
            <DialogTitle>{selectedMedia.device_name || 'Media Details'}                    <Button
                       size="small"
                      onClick={handleReloadThumbnail}
                      startIcon={<RefreshIcon />}
                    
                    ></Button></DialogTitle>
            <DialogContent>
              <Grid container spacing={2}>
                <Grid item xs={12} md={6}>
                  <Box sx={{ position: 'relative' }}>
                    <MediaThumbnail
                      key={forceRefreshKey}
                      thumbnailPath={selectedMedia.thumbnail}
                      mediaId={selectedMedia.id}
                      authToken={authData.token}
                      mediaItem={selectedMedia}
                      fullSize
                      forceRefresh={forceRefreshKey > 0}
                    />

                  </Box>
                </Grid>
                <Grid item xs={12} md={6}>
                  <Typography variant="subtitle1">
                    <strong>Created:</strong> {formatDate(selectedMedia.created_at)}
                  </Typography>
                  <Typography variant="subtitle1">
                    <strong>Updated:</strong> {formatDate(selectedMedia.updated_at)}
                  </Typography>
                  <Typography variant="subtitle1">
                    <strong>Device:</strong> {selectedMedia.device_name || 'Unknown'}
                  </Typography>
                  <Typography variant="subtitle1">
                    <strong>Network:</strong> {selectedMedia.network_name || 'Unknown'}
                  </Typography>
                  <Typography variant="subtitle1">
                    <strong>Type:</strong> {selectedMedia.type || 'Unknown'}
                  </Typography>
                  <Typography variant="subtitle1">
                    <strong>Source:</strong> {selectedMedia.source || 'Unknown'}
                  </Typography>
                  <Typography variant="subtitle1">
                    <strong>Status:</strong>{' '}
                    <Chip
                      label={selectedMedia.watched ? 'Watched' : 'Unwatched'}
                      color={selectedMedia.watched ? 'success' : 'primary'}
                      size="small"
                    />
                  </Typography>
                </Grid>
              </Grid>
            </DialogContent>
            <DialogActions>
              <Button
                startIcon={<DownloadIcon />}
                variant="contained"
                color="primary"
                onClick={() => handleDownloadVideo(selectedMedia)}
                disabled={!selectedMedia.media}
              >
                Download Video
              </Button>
              <Button onClick={handleCloseDialog}>Close</Button>
            </DialogActions>
          </>
        )}
      </Dialog>
      {/* Alert for errors and warnings */}
      <Snackbar
        open={alertOpen}
        autoHideDuration={6000}
        onClose={handleCloseAlert}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      >
        <Alert
          onClose={handleCloseAlert}
          severity={alert?.severity || 'error'}
          sx={{ width: '100%' }}
        >
          {alert?.message || 'An error occurred'}
        </Alert>
      </Snackbar>
    </Box>
  );
};

// Media Card Component
const MediaCard = ({ mediaItem, authToken, onClick }) => {
  return (
    <Card sx={{ height: '100%' }}>
      <CardActionArea onClick={onClick}>
        <MediaThumbnail
          thumbnailPath={mediaItem.thumbnail}
          mediaId={mediaItem.id}
          authToken={authToken}
          mediaItem={mediaItem}
        />
        <CardContent>
          <Typography variant="body2" noWrap>
            {mediaItem.device_name || 'Unknown Device'}
          </Typography>
          <Typography variant="caption" color="text.secondary" display="block">
            {formatDate(mediaItem.created_at)}
          </Typography>
        </CardContent>
      </CardActionArea>
    </Card>
  );
};

// Media Thumbnail Component with Caching
const MediaThumbnail = ({ thumbnailPath, mediaId, authToken, mediaItem, fullSize = false, forceRefresh = false }) => {
  const [thumbnailUrl, setThumbnailUrl] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const loadThumbnail = async () => {
      const requestId = `${mediaId}-${Date.now()}`;
      console.log(`[MediaThumbnail ${requestId}] Starting thumbnail load for media ${mediaId}`);
      
      try {
        setLoading(true);
        setError(null);

        // Add retry logic for thumbnail loading
        let retries = 2;
        let imageUrl = null;
        let lastError = null;

        while (retries >= 0 && !imageUrl) {
          try {
            console.log(`[MediaThumbnail ${requestId}] Attempting to load thumbnail (${retries} retries left)`);
            
            // Pass metadata to the thumbnail service
            // This now returns a URL to the image server instead of base64 data
            imageUrl = await getCachedThumbnail(thumbnailPath, mediaId, authToken, mediaItem || {}, forceRefresh);
            console.log(`[MediaThumbnail ${requestId}] Successfully got thumbnail URL: ${imageUrl}`);
            
            setThumbnailUrl(imageUrl);
            break;
          } catch (err) {
            lastError = err;
            console.warn(`[MediaThumbnail ${requestId}] Thumbnail load attempt failed:`, err);
            retries--;
            
            // Short delay before retry
            if (retries >= 0) {
              console.log(`[MediaThumbnail ${requestId}] Waiting 500ms before retry`);
              await new Promise(resolve => setTimeout(resolve, 500));
            }
          }
        }

        // If all retries failed
        if (!imageUrl) {
          console.error(`[MediaThumbnail ${requestId}] All retry attempts failed`);
          throw lastError || new Error('Failed to load thumbnail after multiple attempts');
        }
      } catch (error) {
        console.error('Error loading thumbnail:', error);
        setError('Failed to load thumbnail');
      } finally {
        setLoading(false);
      }
    };

    if (thumbnailPath && mediaId && authToken) {
      loadThumbnail();
    }
  }, [thumbnailPath, mediaId, authToken, mediaItem, forceRefresh]);

  if (loading) {
    return (
      <Box 
        sx={{ 
          display: 'flex', 
          justifyContent: 'center', 
          alignItems: 'center',
          height: fullSize ? 300 : 140
        }}
      >
        <CircularProgress size={24} />
      </Box>
    );
  }

  if (error || !thumbnailUrl) {
    return (
      <Box 
        sx={{ 
          display: 'flex', 
          justifyContent: 'center', 
          alignItems: 'center',
          bgcolor: 'grey.200',
          height: fullSize ? 300 : 140
        }}
      >
        <VideocamIcon sx={{ fontSize: 40, color: 'text.secondary' }} />
      </Box>
    );
  }

  return (
    <CardMedia
      component="img"
      image={thumbnailUrl}
      alt={`Thumbnail ${mediaId}`}
      sx={{ 
        height: fullSize ? 300 : 140,
        objectFit: 'cover'
      }}
    />
  );
};

export default MediaList;