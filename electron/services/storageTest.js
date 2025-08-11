/**
 * Test file for the file-based storage system
 * This file contains tests for the storage manager and file storage services
 */

const storageManager = require('./storageManager');
const fileStorage = require('./fileStorage');
const path = require('path');
const fs = require('fs');

/**
 * Run tests for the storage system
 */
const runTests = async () => {
  console.log('Starting storage system tests...');
  
  try {
    // Test 1: Basic file operations
    console.log('\nTest 1: Basic file operations');
    const testData = { message: 'Hello, world!', timestamp: Date.now() };
    const testStore = 'json/test';
    const testKey = 'test-file';
    
    // Save data
    console.log('Saving test data...');
    const saveResult = await fileStorage.saveData(testStore, 'test-file.json', testData);
    console.log('Save result:', saveResult);
    
    // Get data
    console.log('Reading test data...');
    const readData = await fileStorage.getData(testStore, 'test-file.json');
    console.log('Read data:', readData);
    
    // Verify data
    const dataMatches = JSON.stringify(readData) === JSON.stringify(testData);
    console.log('Data verification:', dataMatches ? 'PASSED' : 'FAILED');
    
    // Test 2: Storage manager operations
    console.log('\nTest 2: Storage manager operations');
    const managerTestData = { 
      message: 'Testing storage manager', 
      items: [1, 2, 3, 4, 5],
      nested: { key: 'value' }
    };
    
    // Save item
    console.log('Saving item via storage manager...');
    const saveItemResult = await storageManager.saveItem('config', 'test-config', managerTestData);
    console.log('Save item result:', saveItemResult);
    
    // Get item
    console.log('Getting item via storage manager...');
    const getItemResult = await storageManager.getItem('config', 'test-config');
    console.log('Get item result:', getItemResult);
    
    // Verify item
    const itemDataMatches = getItemResult && getItemResult._metadata && 
                           getItemResult.message === managerTestData.message;
    console.log('Item verification:', itemDataMatches ? 'PASSED' : 'FAILED');
    
    // Test 3: Binary data
    console.log('\nTest 3: Binary data operations');
    
    // Create a simple buffer
    const buffer = Buffer.from('This is binary data for testing');
    
    // Save binary data
    console.log('Saving binary data...');
    const saveBinaryResult = await storageManager.saveItem('thumbnails', 'test-binary', buffer, { isBinary: true });
    console.log('Save binary result:', saveBinaryResult);
    
    // Get binary data
    console.log('Getting binary data...');
    const getBinaryResult = await storageManager.getItem('thumbnails', 'test-binary', { isBinary: true });
    
    // Verify binary data
    const binaryMatches = getBinaryResult && Buffer.isBuffer(getBinaryResult) && 
                         getBinaryResult.toString() === buffer.toString();
    console.log('Binary verification:', binaryMatches ? 'PASSED' : 'FAILED');
    
    // Test 4: List and remove operations
    console.log('\nTest 4: List and remove operations');
    
    // List items
    console.log('Listing items in config store...');
    const listResult = await storageManager.listItems('config');
    console.log('List result:', listResult);
    
    // Remove item
    console.log('Removing test item...');
    const removeResult = await storageManager.removeItem('config', 'test-config');
    console.log('Remove result:', removeResult);
    
    // Verify removal
    const getAfterRemove = await storageManager.getItem('config', 'test-config');
    console.log('Item after removal:', getAfterRemove);
    console.log('Removal verification:', getAfterRemove === null ? 'PASSED' : 'FAILED');
    
    // Test 5: API cache operations
    console.log('\nTest 5: API cache operations');
    
    // Cache API response
    const apiData = { 
      results: [
        { id: 1, name: 'Item 1' },
        { id: 2, name: 'Item 2' }
      ],
      count: 2,
      page: 1
    };
    
    console.log('Caching API response...');
    const cacheResult = await storageManager.cacheApiResponse('test/endpoint', { page: 1 }, apiData);
    console.log('Cache result:', cacheResult);
    
    // Get cached API response
    console.log('Getting cached API response...');
    const getCachedResult = await storageManager.getCachedApiResponse('test/endpoint', { page: 1 });
    console.log('Get cached result:', getCachedResult ? 'Found' : 'Not found');
    
    // Verify cached data
    const cachedDataMatches = getCachedResult && getCachedResult.count === apiData.count;
    console.log('Cached data verification:', cachedDataMatches ? 'PASSED' : 'FAILED');
    
    console.log('\nAll tests completed!');
    
    // Summary
    console.log('\nTest Summary:');
    console.log('Basic file operations:', dataMatches ? 'PASSED' : 'FAILED');
    console.log('Storage manager operations:', itemDataMatches ? 'PASSED' : 'FAILED');
    console.log('Binary data operations:', binaryMatches ? 'PASSED' : 'FAILED');
    console.log('List and remove operations:', getAfterRemove === null ? 'PASSED' : 'FAILED');
    console.log('API cache operations:', cachedDataMatches ? 'PASSED' : 'FAILED');
    
  } catch (error) {
    console.error('Error during tests:', error);
  }
};

// Export the test runner
module.exports = {
  runTests
};

// If this file is run directly, run the tests
if (require.main === module) {
  runTests();
}