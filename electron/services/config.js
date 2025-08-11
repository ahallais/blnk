const fs = require('fs');
const path = require('path');
const { app } = require('electron');

class ConfigService {
  constructor() {
    // Use a single config file in the auth cache directory
    const { getAuthCachePath } = require('./cacheUtils');
    this.configPath = path.join(getAuthCachePath(), 'config-auth.json');
    console.log(`Using config file at: ${this.configPath}`);
  }

  // Initialize the config file if it doesn't exist
  init() {
    if (!this.configExists()) {
      const defaultConfig = {
        credentials: {
          email: '',
          password: ''
        },
        client: {
          unique_id: '',
          client_name: 'Blink Auth App'
        },
        auth: {
          account_id: null,
          client_id: null,
          token: '',
          token_expiry: '',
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

      this.saveConfig(defaultConfig);
    }
  }

  // Check if the config file exists
  configExists() {
    return fs.existsSync(this.configPath);
  }

  // Get the config from the file
  getConfig() {
    try {
      if (!this.configExists()) {
        return null;
      }

      // Read the config file
      const configData = fs.readFileSync(this.configPath, 'utf8');
      return JSON.parse(configData);
    } catch (error) {
      console.error('Error reading config file:', error);
      return null;
    }
  }

  // Save the config to the file
  saveConfig(config) {
    try {
      // Ensure the directory exists
      const configDir = path.dirname(this.configPath);
      if (!fs.existsSync(configDir)) {
        fs.mkdirSync(configDir, { recursive: true });
      }

      // Save the complete config to config-auth.json
      fs.writeFileSync(this.configPath, JSON.stringify(config, null, 2), 'utf8');
      console.log('Configuration saved successfully to:', this.configPath);
      
      return true;
    } catch (error) {
      console.error('Error saving config file:', error);
      return false;
    }
  }
}

const configService = new ConfigService();

module.exports = { configService };