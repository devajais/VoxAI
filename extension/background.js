// AI Product Assistant - Background Service Worker
// Handles extension lifecycle and coordination between components

class BackgroundService {
  constructor() {
    this.init();
  }

  init() {
    this.setupEventListeners();
    console.log('🚀 AI Product Assistant background service started');
  }

  setupEventListeners() {
    // Handle extension installation
    chrome.runtime.onInstalled.addListener((details) => {
      if (details.reason === 'install') {
        this.handleInstall();
      } else if (details.reason === 'update') {
        this.handleUpdate(details.previousVersion);
      }
    });

    // Handle extension startup
    chrome.runtime.onStartup.addListener(() => {
      console.log('🔄 AI Product Assistant extension started');
    });

    // Handle messages from content scripts and popup
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      this.handleMessage(request, sender, sendResponse);
      return true; // Keep message channel open for async responses
    });

    // Handle tab updates
    chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
      if (changeInfo.status === 'complete' && tab.url) {
        this.handleTabUpdate(tabId, tab);
      }
    });

    // Handle tab activation
    chrome.tabs.onActivated.addListener((activeInfo) => {
      this.handleTabActivation(activeInfo.tabId);
    });

    // Handle keyboard shortcuts (only if commands API is available)
    if (chrome.commands && chrome.commands.onCommand) {
      chrome.commands.onCommand.addListener((command) => {
        this.handleCommand(command);
      });
    }
  }

  handleInstall() {
    console.log('🎉 AI Product Assistant installed');
    
    // Set default settings
    chrome.storage.local.set({
      settings: {
        autoActivate: false,
        voiceEnabled: true,
        highlightColor: '#4CAF50',
        serverUrl: 'ws://localhost:8080'
      },
      stats: {
        sitesTrained: 0,
        queriesProcessed: 0,
        elementsFound: 0
      }
    });

    // Show welcome notification
    this.showNotification(
      'AI Product Assistant installed! Click the extension icon to get started.',
      'basic'
    );
  }

  handleUpdate(previousVersion) {
    console.log(`🔄 AI Product Assistant updated from ${previousVersion}`);
    
    // Handle version-specific updates here
    if (this.compareVersions(previousVersion, '1.0.0') < 0) {
      // Migration logic for versions before 1.0.0
      this.migrateToV1();
    }
  }

  async handleMessage(request, sender, sendResponse) {
    try {
      switch (request.action) {
        case 'getSettings':
          const settings = await this.getSettings();
          sendResponse({ success: true, data: settings });
          break;

        case 'updateSettings':
          await this.updateSettings(request.settings);
          sendResponse({ success: true });
          break;

        case 'getStats':
          const stats = await this.getStats();
          sendResponse({ success: true, data: stats });
          break;

        case 'updateStats':
          await this.updateStats(request.stats);
          sendResponse({ success: true });
          break;

        case 'checkServerConnection':
          const isConnected = await this.checkServerConnection();
          sendResponse({ success: true, connected: isConnected });
          break;

        case 'showNotification':
          this.showNotification(request.message, request.type || 'basic');
          sendResponse({ success: true });
          break;

        case 'logEvent':
          this.logEvent(request.event, request.data);
          sendResponse({ success: true });
          break;

        default:
          console.warn('Unknown message action:', request.action);
          sendResponse({ success: false, error: 'Unknown action' });
      }
    } catch (error) {
      console.error('Error handling message:', error);
      sendResponse({ success: false, error: error.message });
    }
  }

  async handleTabUpdate(tabId, tab) {
    // Check if this is a supported URL
    if (!this.isSupportedUrl(tab.url)) {
      return;
    }

    // Inject content script if needed (fallback)
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tabId },
        files: ['content-script.js']
      });
    } catch (error) {
      // Content script might already be injected
      console.log('Content script injection skipped:', error.message);
    }
  }

  async handleTabActivation(tabId) {
    // Update badge or perform other tab-specific actions
    try {
      const tab = await chrome.tabs.get(tabId);
      if (this.isSupportedUrl(tab.url)) {
        chrome.action.setBadgeText({ text: '✓', tabId: tabId });
        chrome.action.setBadgeBackgroundColor({ color: '#4CAF50', tabId: tabId });
      } else {
        chrome.action.setBadgeText({ text: '', tabId: tabId });
      }
    } catch (error) {
      console.error('Error handling tab activation:', error);
    }
  }

  async handleCommand(command) {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      switch (command) {
        case 'toggle-production-mode':
          chrome.tabs.sendMessage(tab.id, { action: 'toggleProductionMode' });
          break;
          
        case 'start-voice-query':
          chrome.tabs.sendMessage(tab.id, { action: 'startVoiceQuery' });
          break;
          
        case 'start-training':
          chrome.tabs.sendMessage(tab.id, { action: 'startTraining' });
          break;
      }
    } catch (error) {
      console.error('Error handling command:', error);
    }
  }

  async getSettings() {
    const result = await chrome.storage.local.get('settings');
    return result.settings || {
      autoActivate: false,
      voiceEnabled: true,
      highlightColor: '#4CAF50',
      serverUrl: 'ws://localhost:8080'
    };
  }

  async updateSettings(newSettings) {
    const currentSettings = await this.getSettings();
    const updatedSettings = { ...currentSettings, ...newSettings };
    await chrome.storage.local.set({ settings: updatedSettings });
  }

  async getStats() {
    const result = await chrome.storage.local.get('stats');
    return result.stats || {
      sitesTrained: 0,
      queriesProcessed: 0,
      elementsFound: 0
    };
  }

  async updateStats(newStats) {
    const currentStats = await this.getStats();
    const updatedStats = { ...currentStats, ...newStats };
    await chrome.storage.local.set({ stats: updatedStats });
  }

  async checkServerConnection() {
    const settings = await this.getSettings();
    
    return new Promise((resolve) => {
      try {
        const ws = new WebSocket(settings.serverUrl);
        
        ws.onopen = () => {
          resolve(true);
          ws.close();
        };
        
        ws.onerror = () => {
          resolve(false);
        };
        
        ws.onclose = () => {
          // Connection attempt finished
        };
        
        // Timeout after 3 seconds
        setTimeout(() => {
          if (ws.readyState === WebSocket.CONNECTING) {
            ws.close();
            resolve(false);
          }
        }, 3000);
        
      } catch (error) {
        resolve(false);
      }
    });
  }

  showNotification(message, type = 'basic') {
    // Only show notifications if the API is available
    if (chrome.notifications && chrome.notifications.create) {
      const options = {
        type: 'basic',
        iconUrl: 'icons/icon48.png',
        title: 'AI Product Assistant',
        message: message
      };

      chrome.notifications.create('', options, (notificationId) => {
        if (chrome.runtime.lastError) {
          console.error('Notification error:', chrome.runtime.lastError);
        }
      });
    } else {
      console.log('Notification:', message);
    }
  }

  logEvent(event, data = {}) {
    const logEntry = {
      timestamp: new Date().toISOString(),
      event: event,
      data: data
    };
    
    console.log('📊 Event logged:', logEntry);
    
    // Store in local storage for debugging
    chrome.storage.local.get('eventLog').then((result) => {
      const eventLog = result.eventLog || [];
      eventLog.push(logEntry);
      
      // Keep only last 100 events
      if (eventLog.length > 100) {
        eventLog.splice(0, eventLog.length - 100);
      }
      
      chrome.storage.local.set({ eventLog: eventLog });
    });
  }

  isSupportedUrl(url) {
    if (!url) return false;
    
    // Support all HTTP/HTTPS URLs, exclude extension pages and chrome:// URLs
    return url.startsWith('http://') || url.startsWith('https://');
  }

  compareVersions(version1, version2) {
    const v1parts = version1.split('.').map(Number);
    const v2parts = version2.split('.').map(Number);
    
    for (let i = 0; i < Math.max(v1parts.length, v2parts.length); i++) {
      const v1part = v1parts[i] || 0;
      const v2part = v2parts[i] || 0;
      
      if (v1part < v2part) return -1;
      if (v1part > v2part) return 1;
    }
    
    return 0;
  }

  migrateToV1() {
    console.log('🔄 Migrating to version 1.0.0');
    // Add any migration logic here
  }
}

// Initialize the background service
const backgroundService = new BackgroundService();
