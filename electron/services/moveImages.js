const fs = require('fs');
const path = require('path');

// Get paths
const imagePath = path.join(process.cwd(), 'cache', 'image');
const thumbnailsPath = path.join(imagePath, 'thumbnails');

// Ensure thumbnails directory exists
if (!fs.existsSync(thumbnailsPath)) {
  fs.mkdirSync(thumbnailsPath, { recursive: true });
}

// Get all jpg files from image directory
const files = fs.readdirSync(imagePath).filter(file => file.endsWith('.jpg'));

// Move each file to thumbnails directory
files.forEach(file => {
  const sourcePath = path.join(imagePath, file);
  const destPath = path.join(thumbnailsPath, file);
  
  try {
    // Only move if source exists and destination doesn't
    if (fs.existsSync(sourcePath) && !fs.existsSync(destPath)) {
      fs.renameSync(sourcePath, destPath);
      console.log(`Moved ${file} to thumbnails directory`);
    }
  } catch (err) {
    console.error(`Error moving ${file}:`, err);
  }
});

console.log('Image move operation completed');