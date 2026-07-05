// AI Product Assistant - Popup JavaScript
// Handles UI interactions and communication with content script

class PopupController {
  constructor() {
    this.currentMode = null;
    this.isConnected = false;
    this.componentsCount = 0;
    this.trainedCount = 0;
    
    this.init();
  }

  init() {
    this.setupEventListeners();
    this.checkConnectionStatus();
    this.updateUI();
  }

  setupEventListeners() {
    // Mode selection buttons
    document.getElementById('trainingModeBtn').addEventListener('click', () => {
      this.switchMode('training');
    });

    document.getElementById('productionModeBtn').addEventListener('click', () => {
      this.switchMode('production');
    });

    // Training mode buttons
    document.getElementById('crawlBtn').addEventListener('click', () => {
      console.log('Crawl button clicked');
      this.crawlPage();
    });

    document.getElementById('startTrainingBtn').addEventListener('click', () => {
      console.log('Start training button clicked');
      this.startTraining();
    });

    document.getElementById('stopTrainingBtn').addEventListener('click', () => {
      console.log('Stop training button clicked');
      this.stopTraining();
    });

    document.getElementById('viewKnowledgeBtn').addEventListener('click', () => {
      this.showKnowledgeBase();
    });

    document.getElementById('clearTranscription').addEventListener('click', () => {
      this.clearTranscription();
    });

    document.getElementById('closeModal').addEventListener('click', () => {
      this.hideKnowledgeBase();
    });

    // Production mode buttons
    document.getElementById('voiceQueryBtn').addEventListener('click', () => {
      this.startVoiceQuery();
    });

    document.getElementById('stopVoiceBtn').addEventListener('click', () => {
      this.stopVoiceQuery();
    });

    // Example query tags
    document.querySelectorAll('.query-tag').forEach(tag => {
      tag.addEventListener('click', () => {
        this.sendTextQuery(tag.textContent.replace(/"/g, ''));
      });
    });

    // Check connection status periodically
    this.checkConnectionStatus();
    setInterval(() => this.checkConnectionStatus(), 5000);

    // Listen for messages from content script
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      switch (request.action) {
        case 'showTranscription':
          this.showTranscription(request.text);
          break;
        case 'saveTrainingData':
          this.saveTrainingData(request.data);
          break;
      }
      return true;
    });

    // Update stats on load
    this.updateStats();
  }

  async updateStats() {
    const trainingData = await this.getTrainingData();
    const trainedCount = document.getElementById('trainedCount');
    if (trainedCount) {
      trainedCount.textContent = trainingData.length;
    }
  }

  async switchMode(mode) {
    this.currentMode = mode;
    
    // Update UI
    document.querySelectorAll('.mode-btn').forEach(btn => {
      btn.classList.remove('active');
    });
    document.getElementById(`${mode}ModeBtn`).classList.add('active');

    // Show appropriate panel
    document.querySelectorAll('.panel').forEach(panel => {
      panel.style.display = 'none';
    });
    document.getElementById(`${mode}Panel`).style.display = 'block';

    // Send message to content script
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      if (mode === 'training') {
        chrome.tabs.sendMessage(tab.id, { action: 'stopProduction' });
      } else if (mode === 'production') {
        chrome.tabs.sendMessage(tab.id, { action: 'stopTraining' });
        chrome.tabs.sendMessage(tab.id, { action: 'startProduction' });
      }
    } catch (error) {
      console.error('Error switching mode:', error);
    }

    this.updateUI();
  }

  async crawlPage() {
    const crawlBtn = document.getElementById('crawlBtn');
    const componentsCount = document.getElementById('componentsCount');
    
    try {
      crawlBtn.textContent = '⏳ Crawling...';
      crawlBtn.disabled = true;
      
      // Get active tab
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      console.log('Active tab:', tab);
      
      if (!tab) {
        throw new Error('No active tab found');
      }
      
      // Check if we can access the tab
      if (tab.url.startsWith('chrome://') || tab.url.startsWith('chrome-extension://')) {
        throw new Error('Cannot access Chrome internal pages');
      }
      
      // Inject content script if needed
      try {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: ['content-script.js']
        });
        console.log('Content script injected');
      } catch (injectionError) {
        console.log('Content script already exists or injection failed:', injectionError);
      }
      
      // Wait a bit for content script to load
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // Send message to content script to crawl page
      console.log('Sending crawl message to tab:', tab.id);
      const response = await chrome.tabs.sendMessage(tab.id, {
        action: 'crawlPage'
      });
      
      console.log('Crawl response:', response);
      
      if (response && response.success) {
        componentsCount.textContent = response.count || 0;
        crawlBtn.textContent = '✅ Crawl Complete';
        
        // Enable training button
        document.getElementById('startTrainingBtn').disabled = false;
        
        this.showNotification(`Found ${response.count} components`, 'success');
      } else {
        throw new Error(response?.error || 'Crawl failed - no response from content script');
      }
      
    } catch (error) {
      console.error('Crawl error:', error);
      crawlBtn.textContent = '❌ Crawl Failed';
      this.showNotification('Crawl failed: ' + error.message, 'error');
    } finally {
      setTimeout(() => {
        crawlBtn.disabled = false;
        if (crawlBtn.textContent.includes('Failed')) {
          crawlBtn.textContent = '1. Crawl Page';
        }
      }, 2000);
    }
  }

  async startTraining() {
    const startBtn = document.getElementById('startTrainingBtn');
    const stopBtn = document.getElementById('stopTrainingBtn');
    
    startBtn.style.display = 'none';
    stopBtn.style.display = 'block';

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      chrome.tabs.sendMessage(tab.id, { action: 'startTraining' });
      
      this.showNotification('Training mode activated! Hover over elements and click to describe them.', 'success');
    } catch (error) {
      console.error('Error starting training:', error);
      this.showNotification('Failed to start training mode', 'error');
    }
  }

  async stopTraining() {
    const startBtn = document.getElementById('startTrainingBtn');
    const stopBtn = document.getElementById('stopTrainingBtn');
    
    startBtn.style.display = 'block';
    stopBtn.style.display = 'none';

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      chrome.tabs.sendMessage(tab.id, { action: 'stopTraining' });
      
      this.showNotification('Training mode stopped', 'info');
    } catch (error) {
      console.error('Error stopping training:', error);
    }
  }

  async startVoiceQuery() {
    const voiceBtn = document.getElementById('voiceQueryBtn');
    const stopBtn = document.getElementById('stopVoiceBtn');
    
    voiceBtn.style.display = 'none';
    stopBtn.style.display = 'block';
    stopBtn.classList.add('recording');

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      // Call the content script method
      chrome.tabs.sendMessage(tab.id, { action: 'startVoiceQuery' });
      
      this.showNotification('Listening... Speak your question now', 'info');
      
      // Auto-stop after 10 seconds
      setTimeout(() => {
        if (stopBtn.style.display === 'block') {
          this.stopVoiceQuery();
        }
      }, 10000);
      
    } catch (error) {
      console.error('Error starting voice query:', error);
      this.showNotification('Failed to start voice query', 'error');
      this.stopVoiceQuery();
    }
  }

  async stopVoiceQuery() {
    const voiceBtn = document.getElementById('voiceQueryBtn');
    const stopBtn = document.getElementById('stopVoiceBtn');
    
    voiceBtn.style.display = 'block';
    stopBtn.style.display = 'none';
    stopBtn.classList.remove('recording');

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      chrome.tabs.sendMessage(tab.id, { action: 'stopVoiceQuery' });
    } catch (error) {
      console.error('Error stopping voice query:', error);
    }
  }

  async sendTextQuery(query) {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      chrome.tabs.sendMessage(tab.id, { 
        action: 'textQuery', 
        query: query 
      });
      
      this.showNotification(`Searching for: "${query}"`, 'info');
    } catch (error) {
      console.error('Error sending text query:', error);
    }
  }

  async checkConnectionStatus() {
    try {
      // Try to connect to WebSocket server
      const ws = new WebSocket('ws://localhost:8080');
      
      ws.onopen = () => {
        this.isConnected = true;
        this.updateConnectionStatus();
        this.updateUI(); // Update UI when connection status changes
        ws.close();
      };
      
      ws.onerror = () => {
        this.isConnected = false;
        this.updateConnectionStatus();
        this.updateUI(); // Update UI when connection status changes
      };
      
      ws.onclose = () => {
        if (!this.isConnected) {
          this.updateConnectionStatus();
          this.updateUI(); // Update UI when connection status changes
        }
      };
      
    } catch (error) {
      this.isConnected = false;
      this.updateConnectionStatus();
      this.updateUI(); // Update UI when connection status changes
    }
  }

  updateConnectionStatus() {
    const statusIndicator = document.getElementById('connectionStatus');
    const serverStatus = document.getElementById('serverStatus');
    const dot = statusIndicator.querySelector('.dot');
    const text = statusIndicator.querySelector('.text');
    
    if (this.isConnected) {
      dot.className = 'dot online';
      text.textContent = 'Connected';
      serverStatus.textContent = 'Server: Connected';
    } else {
      dot.className = 'dot offline';
      text.textContent = 'Offline';
      serverStatus.textContent = 'Server: Disconnected';
    }
  }

  async updateStats() {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      chrome.tabs.sendMessage(tab.id, { action: 'getStatus' }, (response) => {
        if (response) {
          this.componentsCount = response.componentsCount || 0;
          // trainedCount would come from server, for now using 0
          this.trainedCount = 0;
          
          document.getElementById('componentsCount').textContent = this.componentsCount;
          document.getElementById('trainedCount').textContent = this.trainedCount;
        }
      });
    } catch (error) {
      // Silently fail - tab might not be ready
    }
  }

  updateUI() {
    // Show welcome panel if no mode selected
    if (!this.currentMode) {
      document.querySelectorAll('.panel').forEach(panel => {
        panel.style.display = 'none';
      });
      document.getElementById('welcomePanel').style.display = 'block';
    }
    
    // Update button states based on connection
    const buttons = document.querySelectorAll('.btn');
    buttons.forEach(btn => {
      if (!this.isConnected && !btn.id.includes('Mode')) {
        btn.disabled = true;
        btn.title = 'Server not connected';
      } else if (this.isConnected && !btn.id.includes('Mode')) {
        btn.disabled = false;
        btn.title = '';
      }
    });
    
    // Enable crawl button specifically in training mode
    if (this.currentMode === 'training' && this.isConnected) {
      const crawlBtn = document.getElementById('crawlBtn');
      if (crawlBtn) {
        crawlBtn.disabled = false;
      }
    }
  }

  showTranscription(text) {
    const transcriptionDisplay = document.getElementById('transcriptionDisplay');
    const transcriptionText = document.getElementById('transcriptionText');
    
    transcriptionDisplay.style.display = 'block';
    transcriptionText.textContent = text;
  }

  clearTranscription() {
    const transcriptionDisplay = document.getElementById('transcriptionDisplay');
    const transcriptionText = document.getElementById('transcriptionText');
    
    transcriptionDisplay.style.display = 'none';
    transcriptionText.textContent = 'Listening...';
  }

  async showKnowledgeBase() {
    const modal = document.getElementById('knowledgeModal');
    const knowledgeList = document.getElementById('knowledgeList');
    
    // Get training data from storage
    const trainingData = await this.getTrainingData();
    
    if (trainingData.length === 0) {
      knowledgeList.innerHTML = '<div class="knowledge-empty">No training data yet. Start training to build your knowledge base!</div>';
    } else {
      knowledgeList.innerHTML = trainingData.map(item => `
        <div class="knowledge-item" data-component-id="${item.componentId}">
          <div class="knowledge-item-header">
            <div class="knowledge-item-title">${item.elementType}</div>
            <div class="knowledge-item-time">${new Date(item.timestamp).toLocaleString()}</div>
          </div>
          <div class="knowledge-item-description">${item.description}</div>
          <div class="knowledge-item-element">${item.selector}</div>
        </div>
      `).join('');
      
      // Add click handlers for knowledge items
      knowledgeList.querySelectorAll('.knowledge-item').forEach(item => {
        item.addEventListener('click', () => {
          const componentId = item.dataset.componentId;
          this.highlightKnowledgeItem(componentId);
        });
      });
    }
    
    modal.style.display = 'flex';
  }

  hideKnowledgeBase() {
    const modal = document.getElementById('knowledgeModal');
    modal.style.display = 'none';
  }

  async getTrainingData() {
    return new Promise((resolve) => {
      chrome.storage.local.get('trainingData', (result) => {
        resolve(result.trainingData || []);
      });
    });
  }

  async saveTrainingData(data) {
    const existingData = await this.getTrainingData();
    existingData.push(data);
    
    chrome.storage.local.set({ trainingData: existingData });
    
    // Update trained count
    const trainedCount = document.getElementById('trainedCount');
    if (trainedCount) {
      trainedCount.textContent = existingData.length;
    }
  }

  async highlightKnowledgeItem(componentId) {
    // Send message to content script to highlight the element
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    if (tab) {
      chrome.tabs.sendMessage(tab.id, {
        action: 'highlightKnowledgeItem',
        componentId: componentId
      });
      
      // Close modal after highlighting
      this.hideKnowledgeBase();
    }
  }

  showNotification(message, type = 'info') {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.textContent = message;
    notification.style.cssText = `
      position: fixed;
      top: 10px;
      right: 10px;
      background: ${type === 'success' ? '#4CAF50' : type === 'error' ? '#f44336' : '#2196F3'};
      color: white;
      padding: 12px 16px;
      border-radius: 4px;
      font-size: 14px;
      z-index: 10000;
      max-width: 300px;
      box-shadow: 0 4px 12px rgba(0,0,0,0.3);
    `;
    
    document.body.appendChild(notification);
    
    // Remove after 3 seconds
    setTimeout(() => {
      if (notification.parentNode) {
        notification.parentNode.removeChild(notification);
      }
    }, 3000);
  }
}

// Initialize popup controller when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  new PopupController();
});

// Handle keyboard shortcuts
document.addEventListener('keydown', (e) => {
  if (e.altKey && e.key === 'a') {
    e.preventDefault();
    const voiceBtn = document.getElementById('voiceQueryBtn');
    if (voiceBtn && voiceBtn.style.display !== 'none') {
      voiceBtn.click();
    }
  }
});
