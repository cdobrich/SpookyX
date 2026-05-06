/**
 * 4X Settings Module
 * Handles loading, saving, and managing settings
 */

(function() {
  'use strict';
  
  // Initialize namespace
  window.FourX = window.FourX || {};
  
  // Default settings
  const defaultSettings = {
    // General settings
    autoExpand: false,
    showBacklinks: true,
    hoverPreview: true,
    hoverDelay: 300,
    
    // Appearance
    darkMode: false,
    compactMode: false,
    
    // Post Highlighting
    highlightKeywords: false,
    keywords: [],
    
    // Advanced settings
    debugMode: false,
    cacheEnable: true,
    cacheDuration: 24, // hours
    requestTimeout: 15, // seconds
    maxRetries: 3,
    batchSize: 5,
    batchDelay: 500,
    
    // UserScript specific settings (will be handled by GM_ functions)
    yourPosts: [] // Moved here for GM_storage
  };
  
  // Settings module
  FourX.Settings = {
    // Current settings
    current: { ...defaultSettings },
    
    /**
     * Load settings from storage (GM_getValue for Tampermonkey)
     */
    load: function() {
      return new Promise((resolve, reject) => {
        try {
          // Use GM_getValue for Tampermonkey compatibility
          const storedSettings = GM_getValue('settings', null);
          if (storedSettings) {
            this.current = { ...defaultSettings, ...storedSettings };
            this.logDebug('Settings loaded');
          } else {
            this.current = { ...defaultSettings };
            this.logDebug('No saved settings found, using defaults');
          }
          resolve(this.current);
        } catch (error) {
          console.error('Error loading settings:', error);
          this.current = { ...defaultSettings };
          reject(error);
        }
      });
    },
    
    /**
     * Save settings to storage (GM_setValue for Tampermonkey)
     */
    save: function() {
      return new Promise((resolve, reject) => {
        try {
          // Use GM_setValue for Tampermonkey compatibility
          GM_setValue('settings', this.current);
          this.logDebug('Settings saved');
          resolve(true);
        } catch (error) {
          console.error('Error saving settings:', error);
          reject(error);
        }
      });
    },
    
    // Update settings
    update: function(newSettings) {
      this.current = { ...this.current, ...newSettings };
      return this.save();
    },
    
    // Get all settings
    getAll: function() {
      return { ...this.current };
    },
    
    // Get a specific setting
    get: function(key) {
      // Support dot notation for nested settings (e.g., 'appearance.darkMode')
      const keys = key.split('.');
      let value = this.current;
      for (const k of keys) {
        if (value && typeof value === 'object' && k in value) {
          value = value[k];
        } else {
          return undefined; // Or a default value if preferred
        }
      }
      return value;
    },

    // Set a specific setting
    set: function(key, value) {
      const keys = key.split('.');
      let target = this.current;
      for (let i = 0; i < keys.length - 1; i++) {
        const k = keys[i];
        if (!(k in target) || typeof target[k] !== 'object') {
          target[k] = {};
        }
        target = target[k];
      }
      target[keys[keys.length - 1]] = value;
      return this.save();
    },
    
    // Reset settings to defaults
    resetToDefaults: function() {
      this.current = { ...defaultSettings };
      return this.save();
    },
    
    // Log debug messages if debug mode is enabled
    logDebug: function(message, data) {
      if (this.current.debugMode) {
        if (data) {
          console.log(`4X Debug: ${message}`, data);
        } else {
          console.log(`4X Debug: ${message}`);
        }
      }
    }
  };
})();
