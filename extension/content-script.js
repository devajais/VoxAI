// AI Product Assistant - Content Script
// Handles page element detection, training mode, and production mode interactions

class AIProductAssistant {
  constructor() {
    this.isTrainingMode = false;
    this.isProductionMode = false;
    this.isRecording = false;
    this.websocket = null;
    this.components = [];
    this.hoveredElement = null;
    this.highlightedElement = null;
    this.mediaRecorder = null;
    this.audioChunks = [];
    
    this.init();
  }

  init() {
    this.connectWebSocket();
    this.setupEventListeners();
    this.createOverlayElements();
    
    // Make this instance globally accessible for button callbacks
    window.aiAssistant = this;
  }

  connectWebSocket() {
    try {
      this.websocket = new WebSocket('ws://localhost:8080');
      
      this.websocket.onopen = () => {
        console.log('🔗 Connected to AI Assistant server');
      };

      this.websocket.onmessage = (event) => {
        const data = JSON.parse(event.data);
        this.handleServerMessage(data);
      };

      this.websocket.onclose = () => {
        console.log('❌ Disconnected from server. Retrying in 3s...');
        setTimeout(() => this.connectWebSocket(), 3000);
      };

      this.websocket.onerror = (error) => {
        console.error('WebSocket error:', error);
      };
    } catch (error) {
      console.error('Failed to connect to WebSocket:', error);
    }
  }

  setupEventListeners() {
    // Listen for messages from popup/background
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      switch (request.action) {
        case 'startTraining':
          this.startTrainingMode();
          break;
        case 'stopTraining':
          this.stopTrainingMode();
          break;
        case 'startProduction':
          this.startProductionMode();
          break;
        case 'stopProduction':
          this.stopProductionMode();
          break;
        case 'crawlPage':
          const result = this.crawlPageElements();
          sendResponse({ success: true, count: result.length });
          break;
        case 'getStatus':
          sendResponse({
            isTraining: this.isTrainingMode,
            isProduction: this.isProductionMode,
            componentsCount: this.components.length
          });
          break;
        case 'highlightKnowledgeItem':
          this.highlightKnowledgeItem(request.componentId);
          sendResponse({ success: true });
          break;
      }
      return true; // Keep message channel open for async responses
    });

    // Global keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.altKey && e.key === 'a') {
        e.preventDefault();
        this.toggleProductionMode();
      }
    });
  }

  createOverlayElements() {
    // Create highlight overlay
    this.highlightOverlay = document.createElement('div');
    this.highlightOverlay.id = 'ai-assistant-highlight';
    this.highlightOverlay.style.cssText = `
      position: absolute;
      pointer-events: none;
      z-index: 10000;
      border: 3px solid #4CAF50;
      background: rgba(76, 175, 80, 0.1);
      border-radius: 4px;
      display: none;
      transition: all 0.2s ease;
    `;
    document.body.appendChild(this.highlightOverlay);

    // Create persistent training control panel
    this.trainingPanel = document.createElement('div');
    this.trainingPanel.id = 'ai-training-panel';
    this.trainingPanel.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: #fff;
      border: 2px solid #FF5722;
      border-radius: 12px;
      padding: 15px;
      font-family: Arial, sans-serif;
      font-size: 14px;
      z-index: 10001;
      display: none;
      box-shadow: 0 8px 24px rgba(0,0,0,0.2);
      min-width: 280px;
    `;
    this.trainingPanel.innerHTML = `
      <div id="ai-training-container" style="background: #fff; border: 2px solid #2196F3; border-radius: 8px; padding: 16px; box-shadow: 0 4px 12px rgba(0,0,0,0.15); font-family: Arial, sans-serif; width: 350px; cursor: move;">
        <div id="ai-training-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; cursor: move;">
          <h3 style="margin: 0; color: #1976D2; font-size: 16px;">🎤 AI Training Mode</h3>
          <div style="display: flex; gap: 4px;">
            <button id="ai-minimize-training" style="background: #ff9800; color: white; border: none; border-radius: 4px; padding: 4px 8px; cursor: pointer; font-size: 12px;">−</button>
            <button id="ai-close-training" style="background: #f44336; color: white; border: none; border-radius: 4px; padding: 4px 8px; cursor: pointer; font-size: 12px;">✕</button>
          </div>
        </div>
        <div id="ai-training-content">
          <div id="ai-training-status" style="margin-bottom: 12px; padding: 8px; background: #f5f5f5; border-radius: 4px; font-size: 12px;">
            Hover over elements for 2 seconds to select them
          </div>
          <div style="display: flex; gap: 8px; margin-bottom: 12px;">
            <button id="ai-start-recording" style="background: #4CAF50; color: white; border: none; border-radius: 4px; padding: 8px 12px; cursor: pointer; font-size: 12px; flex: 1;">🎤 Start Recording</button>
            <button id="ai-stop-recording" style="background: #f44336; color: white; border: none; border-radius: 4px; padding: 8px 12px; cursor: pointer; font-size: 12px; flex: 1; display: none;">🛑 Stop</button>
          </div>
          <div id="ai-transcription-live" style="display: none; padding: 8px; background: #e3f2fd; border-radius: 4px; font-size: 11px; max-height: 300px; overflow-y: auto; border: 1px solid #ddd;"></div>
          <div id="ai-transcription" style="display: none; margin-top: 8px; padding: 8px; background: #e8f5e8; border-radius: 4px; font-size: 11px;"></div>
        </div>
        </button>
      </div>
    `;
    document.body.appendChild(this.trainingPanel);

    // Create training indicator (simplified)
    this.trainingIndicator = document.createElement('div');
    this.trainingIndicator.id = 'ai-training-indicator';
    this.trainingIndicator.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: #FF5722;
      color: white;
      padding: 10px 15px;
      border-radius: 20px;
      font-family: Arial, sans-serif;
      font-size: 14px;
      z-index: 10001;
      display: none;
      box-shadow: 0 4px 12px rgba(0,0,0,0.3);
    `;
    this.trainingIndicator.innerHTML = '🎤 Training Mode - Hover & Describe Elements';
    document.body.appendChild(this.trainingIndicator);

    // Create production panel
    this.productionPanel = document.createElement('div');
    this.productionPanel.id = 'ai-production-panel';
    this.productionPanel.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: #fff;
      border: 2px solid #2196F3;
      border-radius: 12px;
      padding: 15px;
      font-family: Arial, sans-serif;
      font-size: 14px;
      z-index: 10001;
      display: none;
      box-shadow: 0 8px 24px rgba(0,0,0,0.2);
      min-width: 280px;
    `;
    this.productionPanel.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
        <span style="font-weight: bold; color: #2196F3;">🤖 Production Mode</span>
        <button id="ai-close-production" style="background: none; border: none; font-size: 18px; cursor: pointer; color: #666;">×</button>
      </div>
      <div id="ai-production-status" style="margin-bottom: 10px; color: #666; font-size: 13px;">
        Ask questions about this page
      </div>
      <div id="ai-query-transcription" style="display: none; background: #f5f5f5; padding: 8px; border-radius: 6px; margin-bottom: 10px; font-family: monospace; font-size: 12px; max-height: 80px; overflow-y: auto; border: 1px solid #ddd;">
        Listening...
      </div>
      <div id="ai-query-processing" style="display: none; background: #e3f2fd; padding: 8px; border-radius: 6px; margin-bottom: 10px; font-size: 12px; color: #1976d2; border: 1px solid #bbdefb;">
        Processing...
      </div>
      <div style="display: flex; gap: 8px;">
        <button id="ai-start-query" style="flex: 1; padding: 8px 12px; background: #2196F3; color: white; border: none; border-radius: 6px; cursor: pointer; font-size: 12px;">
          🎤 Ask Question
        </button>
        <button id="ai-stop-query" style="flex: 1; padding: 8px 12px; background: #f44336; color: white; border: none; border-radius: 6px; cursor: pointer; font-size: 12px; display: none;">
          ⏹️ Stop
        </button>
      </div>
    `;
    document.body.appendChild(this.productionPanel);

    // Create production indicator (simplified)
    this.productionIndicator = document.createElement('div');
    this.productionIndicator.id = 'ai-production-indicator';
    this.productionIndicator.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: #2196F3;
      color: white;
      padding: 10px 15px;
      border-radius: 20px;
      font-family: Arial, sans-serif;
      font-size: 14px;
      z-index: 10001;
      display: none;
      box-shadow: 0 4px 12px rgba(0,0,0,0.3);
    `;
    this.productionIndicator.innerHTML = '🤖 Production Mode - Ask me anything!';
    document.body.appendChild(this.productionIndicator);
  }

  crawlPageElements() {
    this.components = [];
    
    // Define selectors for interactive elements
    const selectors = [
      'button', 'input', 'select', 'textarea', 'a[href]',
      '[onclick]', '[role="button"]', '[tabindex]',
      '.btn', '.button', '.link', '.nav-item',
      'form', 'label', 'h1', 'h2', 'h3',
      '[data-testid]', '[id]', '[class*="search"]',
      '[class*="login"]', '[class*="submit"]', '[class*="menu"]'
    ];

    selectors.forEach(selector => {
      const elements = document.querySelectorAll(selector);
      elements.forEach((element, index) => {
        if (this.isElementVisible(element)) {
          const component = this.extractElementData(element, selector, index);
          this.components.push(component);
        }
      });
    });

    console.log(`🔍 Crawled ${this.components.length} components`);
    
    // Send to server
    if (this.websocket && this.websocket.readyState === WebSocket.OPEN) {
      this.websocket.send(JSON.stringify({
        type: 'crawl_complete',
        url: window.location.href,
        components: this.components
      }));
    }

    return this.components;
  }

  extractElementData(element, selector, index) {
    const rect = element.getBoundingClientRect();
    const xpath = this.getXPath(element);
    
    return {
      id: `comp_${Date.now()}_${index}`,
      url: window.location.href,
      selector: this.generateUniqueSelector(element),
      xpath: xpath,
      tag: element.tagName.toLowerCase(),
      text: element.textContent?.trim().substring(0, 100) || '',
      placeholder: element.placeholder || '',
      type: element.type || '',
      className: element.className || '',
      id_attr: element.id || '',
      position: {
        x: rect.left,
        y: rect.top,
        width: rect.width,
        height: rect.height
      },
      trained: false,
      created_at: new Date().toISOString()
    };
  }

  generateUniqueSelector(element) {
    // Try ID first
    if (element.id) {
      return `#${element.id}`;
    }
    
    // Try unique class combination
    if (element.className) {
      const classes = element.className.split(' ').filter(c => c.trim());
      if (classes.length > 0) {
        const selector = `.${classes.join('.')}`;
        if (document.querySelectorAll(selector).length === 1) {
          return selector;
        }
      }
    }
    
    // Fall back to nth-child
    const parent = element.parentElement;
    if (parent) {
      const siblings = Array.from(parent.children);
      const index = siblings.indexOf(element) + 1;
      return `${element.tagName.toLowerCase()}:nth-child(${index})`;
    }
    
    return element.tagName.toLowerCase();
  }

  getXPath(element) {
    if (element.id) {
      return `//*[@id="${element.id}"]`;
    }
    
    const parts = [];
    while (element && element.nodeType === Node.ELEMENT_NODE) {
      let nbOfPreviousSiblings = 0;
      let hasNextSiblings = false;
      let sibling = element.previousSibling;
      
      while (sibling) {
        if (sibling.nodeType === Node.ELEMENT_NODE && sibling.nodeName === element.nodeName) {
          nbOfPreviousSiblings++;
        }
        sibling = sibling.previousSibling;
      }
      
      sibling = element.nextSibling;
      while (sibling) {
        if (sibling.nodeType === Node.ELEMENT_NODE && sibling.nodeName === element.nodeName) {
          hasNextSiblings = true;
          break;
        }
        sibling = sibling.nextSibling;
      }
      
      const prefix = element.nodeName.toLowerCase();
      const nth = nbOfPreviousSiblings || hasNextSiblings ? `[${nbOfPreviousSiblings + 1}]` : '';
      parts.push(prefix + nth);
      element = element.parentElement;
    }
    
    return parts.length ? '/' + parts.reverse().join('/') : '';
  }

  isElementVisible(element) {
    const rect = element.getBoundingClientRect();
    const style = window.getComputedStyle(element);
    
    return rect.width > 0 && 
           rect.height > 0 && 
           style.visibility !== 'hidden' && 
           style.display !== 'none' &&
           style.opacity !== '0';
  }

  startTrainingMode() {
    this.isTrainingMode = true;
    this.isProductionMode = false;
    this.trainingPanel.style.display = 'block';
    this.trainingIndicator.style.display = 'block';
    this.productionPanel.style.display = 'none';
    
    // Initialize training data structure
    this.trainingData = {};
    this.currentHoveredElement = null;
    this.hoverTimer = null;
    this.selectedElementId = null;
    this.isRecording = false;
    this.liveTranscription = '';
    
    // Add event listeners for hover interactions
    document.addEventListener('mouseover', this.handleTrainingHover.bind(this));
    document.addEventListener('mouseout', this.handleTrainingMouseOut.bind(this));
    
    // Setup training panel event listeners
    this.setupTrainingPanelListeners();
    
    console.log('🎤 Training mode activated');
  }

  setupTrainingPanelListeners() {
    const closeBtn = document.getElementById('ai-close-training');
    const minimizeBtn = document.getElementById('ai-minimize-training');
    const startBtn = document.getElementById('ai-start-recording');
    const stopBtn = document.getElementById('ai-stop-recording');
    
    if (closeBtn) {
      closeBtn.onclick = () => this.stopTrainingMode();
    }
    
    if (minimizeBtn) {
      minimizeBtn.onclick = () => this.toggleTrainingPanel();
    }
    
    if (startBtn) {
      startBtn.onclick = () => this.startManualRecording();
    }
    
    if (stopBtn) {
      stopBtn.onclick = () => this.stopManualRecording();
    }
    
    // Make panel draggable
    this.makePanelDraggable();
  }

  toggleTrainingPanel() {
    const content = document.getElementById('ai-training-content');
    const minimizeBtn = document.getElementById('ai-minimize-training');
    
    if (content && minimizeBtn) {
      if (content.style.display === 'none') {
        content.style.display = 'block';
        minimizeBtn.textContent = '−';
      } else {
        content.style.display = 'none';
        minimizeBtn.textContent = '+';
      }
    }
  }

  makePanelDraggable() {
    const header = document.getElementById('ai-training-header');
    const panel = this.trainingPanel;
    
    if (!header || !panel) return;
    
    let isDragging = false;
    let currentX;
    let currentY;
    let initialX;
    let initialY;
    let xOffset = 0;
    let yOffset = 0;
    
    header.addEventListener('mousedown', (e) => {
      if (e.target.tagName === 'BUTTON') return; // Don't drag when clicking buttons
      
      initialX = e.clientX - xOffset;
      initialY = e.clientY - yOffset;
      
      if (e.target === header || header.contains(e.target)) {
        isDragging = true;
        header.style.cursor = 'grabbing';
      }
    });
    
    document.addEventListener('mousemove', (e) => {
      if (isDragging) {
        e.preventDefault();
        currentX = e.clientX - initialX;
        currentY = e.clientY - initialY;
        
        xOffset = currentX;
        yOffset = currentY;
        
        panel.style.transform = `translate(${currentX}px, ${currentY}px)`;
      }
    });
    
    document.addEventListener('mouseup', () => {
      initialX = currentX;
      initialY = currentY;
      isDragging = false;
      header.style.cursor = 'move';
    });
  }

  stopTrainingMode() {
    this.isTrainingMode = false;
    this.trainingPanel.style.display = 'none';
    this.trainingIndicator.style.display = 'none';
    this.highlightOverlay.style.display = 'none';
    
    document.removeEventListener('mouseover', this.handleTrainingHover.bind(this));
    document.removeEventListener('mouseout', this.handleTrainingMouseOut.bind(this));
    
    if (this.isRecording) {
      this.stopManualRecording();
    }
    
    console.log('🛑 Training mode deactivated');
  }

  handleTrainingHover(event) {
    if (!this.isTrainingMode) return;
    
    const element = event.target;
    if (element === this.trainingPanel || this.trainingPanel.contains(element) || 
        element === this.highlightOverlay) return;
    
    // Clear previous hover timer
    if (this.hoverTimer) {
      clearTimeout(this.hoverTimer);
      this.hoverTimer = null;
    }
    
    this.currentHoveredElement = element;
    this.highlightElement(element);
    
    // Update status in training panel
    const statusEl = document.getElementById('ai-training-status');
    if (statusEl) {
      const elementDesc = this.getElementDescription(element);
      statusEl.textContent = `Hovering: ${elementDesc}`;
    }
    
    // Set 2-second timer for element selection
    this.hoverTimer = setTimeout(() => {
      if (this.currentHoveredElement === element && this.isRecording) {
        this.selectElementForTranscription(element);
      }
    }, 2000);
  }

  handleTrainingMouseOut(event) {
    if (!this.isTrainingMode) return;
    
    // Clear hover timer when mouse leaves element
    if (this.hoverTimer) {
      clearTimeout(this.hoverTimer);
      this.hoverTimer = null;
    }
    
    this.highlightOverlay.style.display = 'none';
    this.currentHoveredElement = null;
    
    // Reset status
    const statusEl = document.getElementById('ai-training-status');
    if (statusEl && !this.isRecording) {
      statusEl.textContent = 'Hover over elements for 2 seconds to select them';
    }
  }

  selectElementForTranscription(element) {
    const elementId = this.generateElementId(element);
    this.selectedElementId = elementId;
    
    // Highlight selected element with different color
    this.highlightOverlay.style.border = '3px solid #4CAF50';
    this.highlightOverlay.style.background = 'rgba(76, 175, 80, 0.2)';
    
    // Update status
    const statusEl = document.getElementById('ai-training-status');
    if (statusEl) {
      statusEl.textContent = `✅ Selected: ${this.getElementDescription(element)} - Speaking...`;
    }
    
    // Add current live transcription to this element if available
    if (this.liveTranscription) {
      const htmlInline = element.outerHTML.substring(0, 200);
      this.addTranscriptionToElement(elementId, this.liveTranscription, htmlInline);
    }
    
    console.log(`🎯 Selected element for transcription: ${elementId}`);
  }

  generateElementId(element) {
    // Generate unique ID for element
    if (element.id) return element.id;
    
    const tag = element.tagName.toLowerCase();
    const className = element.className ? element.className.split(' ')[0] : '';
    const text = element.textContent?.trim().substring(0, 20).replace(/\s+/g, '_') || '';
    const index = Array.from(document.querySelectorAll(tag)).indexOf(element);
    
    return `${tag}_${className}_${text}_${index}`.replace(/[^a-zA-Z0-9_]/g, '');
  }

  getElementDescription(element) {
    const tag = element.tagName.toLowerCase();
    const text = element.textContent?.trim().substring(0, 30) || '';
    const id = element.id ? `#${element.id}` : '';
    const className = element.className ? `.${element.className.split(' ')[0]}` : '';
    
    return `${tag}${id}${className} ${text ? `"${text}"` : ''}`;
  }

  highlightElement(element) {
    const rect = element.getBoundingClientRect();
    const scrollX = window.pageXOffset;
    const scrollY = window.pageYOffset;
    
    this.highlightOverlay.style.display = 'block';
    this.highlightOverlay.style.left = (rect.left + scrollX - 3) + 'px';
    this.highlightOverlay.style.top = (rect.top + scrollY - 3) + 'px';
    this.highlightOverlay.style.width = (rect.width + 6) + 'px';
    this.highlightOverlay.style.height = (rect.height + 6) + 'px';
  }

  async startManualRecording() {
    if (this.isRecording) {
      alert('Recording already in progress!');
      return;
    }
    
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.mediaRecorder = new MediaRecorder(stream, {
        mimeType: 'audio/webm;codecs=opus'
      });
      
      this.audioChunks = [];
      this.isRecording = true;
      this.liveTranscription = '';
      this.trainingData = {};
      
      // Setup WebSocket for real-time transcription
      this.setupRealtimeTranscription();
      
      this.mediaRecorder.ondataavailable = (event) => {
        console.log('📊 Audio chunk received, size:', event.data.size);
        this.audioChunks.push(event.data);
        
        // Only send chunks that have meaningful audio data
        if (event.data.size > 1000 && this.websocket && this.websocket.readyState === WebSocket.OPEN) {
          const reader = new FileReader();
          reader.onload = () => {
            const audioData = reader.result.split(',')[1];
            console.log('📤 Sending audio chunk to server, base64 length:', audioData.length);
            this.websocket.send(JSON.stringify({
              type: 'realtime_audio',
              audio: audioData,
              timestamp: new Date().toISOString()
            }));
          };
          reader.readAsDataURL(event.data);
        }
      };
      
      this.mediaRecorder.onstop = () => {
        this.finishRecording();
      };
      
      // Start recording with smaller time slices for real-time processing
      this.mediaRecorder.start(500); // 500ms chunks for better real-time response
      
      // Update UI
      const startBtn = document.getElementById('ai-start-recording');
      const stopBtn = document.getElementById('ai-stop-recording');
      const transcriptionLive = document.getElementById('ai-transcription-live');
      const statusEl = document.getElementById('ai-training-status');
      
      if (startBtn) startBtn.style.display = 'none';
      if (stopBtn) stopBtn.style.display = 'block';
      if (transcriptionLive) {
        transcriptionLive.style.display = 'block';
        transcriptionLive.innerHTML = '<div style="color: #f44336; font-weight: bold;">🔴 RECORDING... Hover over elements for 2+ seconds to select them</div>';
      }
      if (statusEl) {
        statusEl.textContent = '🎤 Recording started - Hover over elements to describe them';
      }
      
      // Start a timer to show recording duration
      this.recordingStartTime = Date.now();
      this.recordingTimer = setInterval(() => {
        const duration = Math.floor((Date.now() - this.recordingStartTime) / 1000);
        this.updateLiveTranscriptionDisplay(duration);
      }, 1000);
      
      // Test transcription display after 3 seconds
      setTimeout(() => {
        if (this.isRecording) {
          this.liveTranscription = "Test transcription - this should appear in the UI";
          console.log('🧪 Test transcription set:', this.liveTranscription);
          const duration = Math.floor((Date.now() - this.recordingStartTime) / 1000);
          this.updateLiveTranscriptionDisplay(duration);
        }
      }, 3000);
      
      console.log('🎤 Started manual recording with real-time transcription');
      
    } catch (error) {
      console.error('Error starting voice recording:', error);
      alert('Microphone access required for training mode');
    }
  }

  stopManualRecording() {
    if (this.mediaRecorder && this.isRecording) {
      this.mediaRecorder.stop();
      this.isRecording = false;
      
      // Clear recording timer
      if (this.recordingTimer) {
        clearInterval(this.recordingTimer);
        this.recordingTimer = null;
      }
      
      // Immediately show what was captured
      this.showInstantResults();
      
      console.log('🛑 Stopped manual recording');
    }
  }

  showInstantResults() {
    const transcriptionLive = document.getElementById('ai-transcription-live');
    const statusEl = document.getElementById('ai-training-status');
    
    if (transcriptionLive) {
      let html = '<div style="color: #ff9800; font-weight: bold;">⏹️ Recording Stopped - Processing...</div>';
      
      if (Object.keys(this.trainingData).length > 0) {
        html += '<div style="margin-top: 12px; padding: 12px; background: #fff3e0; border-radius: 6px; max-height: 300px; overflow-y: auto;">';
        html += '<div style="font-weight: bold; margin-bottom: 8px;">🎯 Captured Element Transcriptions:</div>';
        
        for (const [elementId, data] of Object.entries(this.trainingData)) {
          html += `<div style="margin: 8px 0; padding: 8px; background: #fff; border: 1px solid #ddd; border-radius: 4px;">
            <div style="font-weight: bold; color: #1976D2;">${elementId}</div>
            <div style="margin-top: 4px; font-style: italic; color: #333;">"${data[0]}"</div>
            <div style="margin-top: 4px; font-size: 10px; color: #666;">HTML: ${data[1].substring(0, 50)}...</div>
          </div>`;
        }
        html += '</div>';
        
        // Add action buttons
        html += `<div style="margin-top: 12px; text-align: center;">
          <button onclick="window.aiAssistant.finishRecording()" style="background: #4CAF50; color: white; border: none; padding: 8px 16px; border-radius: 4px; margin: 0 4px; cursor: pointer;">
            🧠 Process with AI
          </button>
          <button onclick="window.aiAssistant.resetTrainingUI()" style="background: #f44336; color: white; border: none; padding: 8px 16px; border-radius: 4px; margin: 0 4px; cursor: pointer;">
            🗑️ Discard
          </button>
        </div>`;
      } else {
        html += '<div style="color: #f44336; margin-top: 8px;">❌ No elements were selected during recording</div>';
        html += `<div style="margin-top: 12px; text-align: center;">
          <button onclick="window.aiAssistant.resetTrainingUI()" style="background: #2196F3; color: white; border: none; padding: 8px 16px; border-radius: 4px; cursor: pointer;">
            🔄 Try Again
          </button>
        </div>`;
      }
      
      transcriptionLive.innerHTML = html;
    }
    
    if (statusEl) {
      statusEl.textContent = Object.keys(this.trainingData).length > 0 
        ? `✅ Captured ${Object.keys(this.trainingData).length} elements - Ready to process`
        : '❌ No elements captured - Try recording again';
    }
  }

  finishRecording() {
    // Show final training data structure
    this.displayFinalTrainingData();
    
    // Send to server for processing if there's data
    if (Object.keys(this.trainingData).length > 0) {
      this.sendStructuredTrainingData();
    } else {
      this.showProcessingStatus('⚠️ No elements were selected during recording');
      setTimeout(() => this.resetTrainingUI(), 2000);
    }
  }

  setupRealtimeTranscription() {
    // This will be handled by the server's streaming transcription
    console.log('📡 Real-time transcription setup');
  }

  updateLiveTranscriptionDisplay(duration) {
    const transcriptionLive = document.getElementById('ai-transcription-live');
    if (transcriptionLive) {
      let html = `<div style="color: #f44336; font-weight: bold;">🔴 RECORDING... ${duration}s</div>`;
      
      if (this.liveTranscription) {
        html += `<div style="color: #2196F3; margin-top: 8px; padding: 8px; background: #e3f2fd; border-radius: 4px;">
          <strong>🎤 Live Transcription:</strong><br>
          "${this.liveTranscription}"
        </div>`;
      }
      
      if (this.selectedElementId) {
        html += `<div style="color: #4CAF50; margin-top: 8px; padding: 8px; background: #e8f5e8; border-radius: 4px;">
          <strong>🎯 Selected Element:</strong><br>
          ${this.selectedElementId}
        </div>`;
      }
      
      if (Object.keys(this.trainingData).length > 0) {
        html += '<div style="margin-top: 8px; padding: 8px; background: #fff3e0; border-radius: 4px; font-size: 11px; max-height: 200px; overflow-y: auto;">';
        html += '<div><strong>📝 Captured Transcriptions:</strong></div>';
        for (const [elementId, data] of Object.entries(this.trainingData)) {
          html += `<div style="margin: 4px 0; padding: 4px; background: #fff; border-radius: 2px;">
            <strong>${elementId}:</strong><br>
            <em>"${data[0]}"</em>
          </div>`;
        }
        html += '</div>';
      }
      
      transcriptionLive.innerHTML = html;
    }
  }

  addTranscriptionToElement(elementId, transcription, htmlInline) {
    if (!this.trainingData[elementId]) {
      this.trainingData[elementId] = [transcription, htmlInline];
    } else {
      // Override existing transcription
      this.trainingData[elementId] = [transcription, htmlInline];
    }
    
    console.log(`📝 Added transcription for ${elementId}:`, this.trainingData[elementId]);
  }

  displayFinalTrainingData() {
    const transcriptionLive = document.getElementById('ai-transcription-live');
    const statusEl = document.getElementById('ai-training-status');
    
    if (transcriptionLive) {
      let html = '<div style="color: #4CAF50; font-weight: bold;">✅ Recording Complete</div>';
      
      if (Object.keys(this.trainingData).length > 0) {
        html += '<div style="margin-top: 12px; padding: 12px; background: #e8f5e8; border-radius: 6px; font-size: 12px;">';
        html += '<div style="font-weight: bold; margin-bottom: 8px;">Training Data Structure:</div>';
        html += '<pre style="background: #fff; padding: 8px; border-radius: 4px; overflow-x: auto; font-size: 10px;">';
        html += JSON.stringify(this.trainingData, null, 2);
        html += '</pre>';
        html += '</div>';
      } else {
        html += '<div style="color: #ff9800; margin-top: 8px;">No elements were selected during recording</div>';
      }
      
      transcriptionLive.innerHTML = html;
    }
    
    if (statusEl) {
      statusEl.textContent = Object.keys(this.trainingData).length > 0 
        ? `📊 Captured ${Object.keys(this.trainingData).length} elements - Sending to AI...`
        : '⚠️ No training data captured';
    }
  }

  sendStructuredTrainingData() {
    if (!this.websocket || this.websocket.readyState !== WebSocket.OPEN) {
      console.error('WebSocket not connected');
      return;
    }
    
    this.websocket.send(JSON.stringify({
      type: 'structured_training_data',
      data: this.trainingData,
      url: window.location.href,
      timestamp: new Date().toISOString()
    }));
    
    this.showProcessingStatus('🧠 Processing structured training data with AI...');
    console.log('📤 Sent structured training data:', this.trainingData);
  }

  showCompleteJSONFrame(completeStructure) {
    // Create or update JSON display frame
    let jsonFrame = document.getElementById('ai-json-frame');
    
    if (!jsonFrame) {
      jsonFrame = document.createElement('div');
      jsonFrame.id = 'ai-json-frame';
      jsonFrame.style.cssText = `
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        width: 600px;
        max-height: 500px;
        background: #fff;
        border: 2px solid #4CAF50;
        border-radius: 8px;
        box-shadow: 0 8px 24px rgba(0,0,0,0.3);
        z-index: 10003;
        font-family: Arial, sans-serif;
        display: none;
      `;
      document.body.appendChild(jsonFrame);
    }
    
    jsonFrame.innerHTML = `
      <div style="padding: 16px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; border-bottom: 1px solid #ddd; padding-bottom: 8px;">
          <h3 style="margin: 0; color: #4CAF50; font-size: 16px;">📋 Complete Training Data Structure</h3>
          <button onclick="document.getElementById('ai-json-frame').style.display='none'" style="background: #f44336; color: white; border: none; border-radius: 4px; padding: 4px 8px; cursor: pointer; font-size: 12px;">✕</button>
        </div>
        <div style="background: #f5f5f5; padding: 12px; border-radius: 4px; max-height: 400px; overflow-y: auto;">
          <pre style="margin: 0; font-size: 11px; line-height: 1.4; white-space: pre-wrap; word-wrap: break-word;">${JSON.stringify(completeStructure, null, 2)}</pre>
        </div>
        <div style="margin-top: 12px; text-align: center;">
          <button onclick="navigator.clipboard.writeText('${JSON.stringify(completeStructure).replace(/'/g, "\\'")}'); alert('JSON copied to clipboard!')" style="background: #2196F3; color: white; border: none; border-radius: 4px; padding: 8px 16px; cursor: pointer; margin: 0 4px;">
            📋 Copy JSON
          </button>
          <button onclick="document.getElementById('ai-json-frame').style.display='none'" style="background: #ff9800; color: white; border: none; border-radius: 4px; padding: 8px 16px; cursor: pointer; margin: 0 4px;">
            👍 OK
          </button>
        </div>
      </div>
    `;
    
    jsonFrame.style.display = 'block';
    
    // Make frame draggable
    this.makeFrameDraggable(jsonFrame);
  }

  makeFrameDraggable(frame) {
    const header = frame.querySelector('h3').parentElement;
    let isDragging = false;
    let currentX, currentY, initialX, initialY, xOffset = 0, yOffset = 0;
    
    header.addEventListener('mousedown', (e) => {
      if (e.target.tagName === 'BUTTON') return;
      
      initialX = e.clientX - xOffset;
      initialY = e.clientY - yOffset;
      isDragging = true;
      header.style.cursor = 'grabbing';
    });
    
    document.addEventListener('mousemove', (e) => {
      if (isDragging) {
        e.preventDefault();
        currentX = e.clientX - initialX;
        currentY = e.clientY - initialY;
        xOffset = currentX;
        yOffset = currentY;
        frame.style.transform = `translate(calc(-50% + ${currentX}px), calc(-50% + ${currentY}px))`;
      }
    });
    
    document.addEventListener('mouseup', () => {
      isDragging = false;
      header.style.cursor = 'move';
    });
  }

  sendTrainingData(element, audioBlob) {
    if (!this.websocket || this.websocket.readyState !== WebSocket.OPEN) {
      console.error('WebSocket not connected');
      return;
    }
    
    const component = this.components.find(c => 
      document.querySelector(c.selector) === element
    );
    
    if (!component) {
      console.error('Component not found in crawled data');
      return;
    }
    
    // Convert audio blob to base64
    const reader = new FileReader();
    reader.onload = () => {
      const audioData = reader.result.split(',')[1]; // Remove data:audio/wav;base64,
      
      this.websocket.send(JSON.stringify({
        type: 'training_data',
        component: component,
        audio: audioData,
        timestamp: new Date().toISOString()
      }));
      
      console.log('📤 Sent training data for component:', component.id);
    };
    
    reader.readAsDataURL(audioBlob);
  }

  highlightKnowledgeItem(componentId) {
    // Find component by ID in stored training data
    chrome.storage.local.get('trainingData', (result) => {
      const trainingData = result.trainingData || [];
      const item = trainingData.find(data => data.componentId === componentId);
      
      if (item && item.selector) {
        try {
          const element = document.querySelector(item.selector);
          if (element) {
            this.highlightElement(element);
            
            // Add special styling for knowledge base highlight
            this.highlightOverlay.style.border = '3px solid #FF9800';
            this.highlightOverlay.style.background = 'rgba(255, 152, 0, 0.2)';
            this.highlightOverlay.style.boxShadow = '0 0 20px rgba(255, 152, 0, 0.5)';
            
            // Scroll into view
            element.scrollIntoView({ behavior: 'smooth', block: 'center' });
            
            // Show description as tooltip
            this.showDescriptionTooltip(item.description, element);
            
            // Remove highlight after 5 seconds
            setTimeout(() => {
              this.highlightOverlay.style.display = 'none';
              this.hideDescriptionTooltip();
            }, 5000);
            
            console.log('🎯 Highlighted knowledge item:', item.selector);
          }
        } catch (error) {
          console.error('Error highlighting knowledge item:', error);
        }
      }
    });
  }

  showDescriptionTooltip(description, element) {
    // Remove existing tooltip
    this.hideDescriptionTooltip();
    
    const tooltip = document.createElement('div');
    tooltip.id = 'ai-description-tooltip';
    tooltip.style.cssText = `
      position: absolute;
      background: #333;
      color: white;
      padding: 10px 15px;
      border-radius: 8px;
      font-size: 14px;
      max-width: 300px;
      z-index: 10002;
      box-shadow: 0 4px 12px rgba(0,0,0,0.3);
      pointer-events: none;
    `;
    tooltip.textContent = description;
    
    const rect = element.getBoundingClientRect();
    const scrollX = window.pageXOffset;
    const scrollY = window.pageYOffset;
    
    tooltip.style.left = (rect.left + scrollX) + 'px';
    tooltip.style.top = (rect.bottom + scrollY + 10) + 'px';
    
    document.body.appendChild(tooltip);
  }

  hideDescriptionTooltip() {
    const tooltip = document.getElementById('ai-description-tooltip');
    if (tooltip) {
      tooltip.remove();
    }
  }

  showProcessingStatus(message) {
    const processingStatus = document.getElementById('ai-processing-status');
    if (processingStatus) {
      processingStatus.style.display = 'block';
      processingStatus.textContent = message;
    }
  }

  resetTrainingUI() {
    const transcriptionLive = document.getElementById('ai-transcription-live');
    const processingStatus = document.getElementById('ai-processing-status');
    const statusEl = document.getElementById('ai-training-status');
    
    if (transcriptionLive) {
      transcriptionLive.style.display = 'none';
      transcriptionLive.textContent = 'Listening...';
    }
    
    if (processingStatus) {
      processingStatus.style.display = 'none';
    }
    
    if (statusEl) {
      statusEl.textContent = 'Hover over elements and click to describe them';
    }
  }

  startProductionMode() {
    this.isProductionMode = true;
    this.isTrainingMode = false;
    this.productionPanel.style.display = 'block';
    this.productionIndicator.style.display = 'none';
    this.trainingPanel.style.display = 'none';
    
    // Setup production panel event listeners
    this.setupProductionPanelListeners();
    
    console.log('🤖 Production mode activated');
  }

  setupProductionPanelListeners() {
    const closeBtn = document.getElementById('ai-close-production');
    const startBtn = document.getElementById('ai-start-query');
    const stopBtn = document.getElementById('ai-stop-query');
    
    if (closeBtn) {
      closeBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.stopProductionMode();
      });
    }
    
    if (startBtn) {
      startBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        console.log('🎤 Start voice query button clicked');
        this.startVoiceQuery();
      });
    }
    
    if (stopBtn) {
      stopBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        console.log('⏹️ Stop voice query button clicked');
        this.stopVoiceQuery();
      });
    }
  }

  stopProductionMode() {
    this.isProductionMode = false;
    this.productionPanel.style.display = 'none';
    this.productionIndicator.style.display = 'none';
    this.highlightOverlay.style.display = 'none';
    
    if (this.isRecording) {
      this.stopVoiceQuery();
    }
    
    console.log('🛑 Production mode deactivated');
  }

  toggleProductionMode() {
    if (this.isProductionMode) {
      this.stopProductionMode();
    } else {
      this.startProductionMode();
    }
  }

  handleServerMessage(data) {
    switch (data.type) {
      case 'training_processed':
        console.log('✅ Training processed:', data.component_id);
        
        // Save training data to local storage
        if (data.transcription && data.component) {
          const trainingItem = {
            componentId: data.component.id,
            selector: data.component.selector,
            elementType: data.component.tag || 'element',
            description: data.transcription,
            timestamp: new Date().toISOString()
          };
          
          // Store in chrome storage
          chrome.storage.local.get(['trainingData'], (result) => {
            const existingData = result.trainingData || [];
            existingData.push(trainingItem);
            chrome.storage.local.set({ trainingData: existingData });
          });
        }
        
        // Handle successful training processing
        const transcriptionEl = document.getElementById('ai-transcription');
        const trainingStatusEl1 = document.getElementById('ai-training-status');
        
        if (transcriptionEl) {
          transcriptionEl.style.display = 'block';
          transcriptionEl.innerHTML = `
            <div style="color: #4CAF50; font-weight: bold;">✅ Training Complete!</div>
            <div style="margin-top: 8px; padding: 8px; background: #e8f5e8; border-radius: 4px;">
              <div><strong>Transcription:</strong> ${data.transcription}</div>
              <div style="margin-top: 4px;"><strong>Element:</strong> ${data.element?.tag || 'Unknown'}</div>
              <div style="margin-top: 4px;"><strong>Saved to:</strong> Knowledge Base</div>
            </div>
          `;
        }
        
        if (trainingStatusEl1) {
          trainingStatusEl1.textContent = '✅ Training data saved successfully!';
        }
        
        console.log('✅ Training processed successfully:', data);
        
        // Show success message briefly then reset
        setTimeout(() => {
          if (transcriptionEl) {
            transcriptionEl.innerHTML = '<div style="color: #4CAF50;">✅ Ready for next training session</div>';
          }
          
          // Reset UI after success with longer delay for user to see success message
          setTimeout(() => {
            this.resetTrainingUI();
          }, 3000);
        }, 2000);
        break;
        
      case 'structured_training_processed':
        // Handle successful structured training processing
        this.showCompleteJSONFrame(data.completeStructure);
        
        const transcriptionLiveEl = document.getElementById('ai-transcription-live');
        const trainingStatusEl = document.getElementById('ai-training-status');
        
        if (transcriptionLiveEl) {
          transcriptionLiveEl.innerHTML = `
            <div style="color: #4CAF50; font-weight: bold;">✅ Structured Training Complete!</div>
            <div style="margin-top: 8px; padding: 8px; background: #e8f5e8; border-radius: 4px;">
              <div><strong>Elements Trained:</strong> ${data.elementsCount}</div>
              <div style="margin-top: 4px;"><strong>Status:</strong> Saved to Knowledge Base</div>
              <div style="margin-top: 4px;"><strong>Website:</strong> ${data.completeStructure?.website || 'Unknown'}</div>
            </div>
          `;
        }
        
        if (trainingStatusEl) {
          trainingStatusEl.textContent = `✅ Successfully trained ${data.elementsCount} elements!`;
        }
        
        console.log('✅ Structured training processed successfully:', data);
        
        // Reset training data and UI after success
        setTimeout(() => {
          this.trainingData = {};
          this.resetTrainingUI();
        }, 6000); // Longer delay to view JSON
        break;
        
      case 'realtime_transcription':
        // Handle real-time transcription from server
        this.liveTranscription = data.text;
        
        // If an element is selected, add transcription to it
        if (this.selectedElementId && data.text) {
          const element = this.currentHoveredElement;
          const htmlInline = element ? element.outerHTML.substring(0, 200) : '';
          this.addTranscriptionToElement(this.selectedElementId, data.text, htmlInline);
        }
        
        console.log('📡 Real-time transcription:', data.text);
        
        // Force update the display
        if (this.isRecording) {
          const duration = Math.floor((Date.now() - this.recordingStartTime) / 1000);
          this.updateLiveTranscriptionDisplay(duration);
        }
        break;
        
      case 'transcription_error':
        console.error('Transcription error:', data.error);
        
        // Show error in UI
        const transcriptionLiveError = document.getElementById('ai-transcription-live');
        if (transcriptionLiveError && this.isRecording) {
          const duration = Math.floor((Date.now() - this.recordingStartTime) / 1000);
          let html = `<div style="color: #f44336; font-weight: bold;">🔴 RECORDING... ${duration}s</div>`;
          html += `<div style="color: #f44336; margin-top: 8px; padding: 8px; background: #ffebee; border-radius: 4px;">
            <strong>⚠️ Transcription Error:</strong><br>
            ${data.error}
          </div>`;
          transcriptionLiveError.innerHTML = html;
        }
        break;
        
      case 'production_transcription':
        // Show live transcription results for production mode
        const queryTranscriptionLive = document.getElementById('ai-query-transcription');
        if (queryTranscriptionLive && data.text) {
          queryTranscriptionLive.style.display = 'block';
          if (data.is_final) {
            queryTranscriptionLive.innerHTML = `<div style="color: #4CAF50; font-weight: bold;">✅ Final: ${data.text}</div>`;
          } else {
            queryTranscriptionLive.innerHTML = `<div style="color: #2196F3; font-weight: bold;">🎤 Live: ${data.text}</div>`;
          }
        }
        console.log('🎤 Production transcription:', data.text, data.is_final ? '(final)' : '(interim)');
        break;

      case 'query_transcription_interim':
        // Show interim transcription results for production mode
        const queryTranscriptionInterim = document.getElementById('ai-query-transcription');
        if (queryTranscriptionInterim && data.text) {
          queryTranscriptionInterim.style.display = 'block';
          queryTranscriptionInterim.innerHTML = `<div style="color: #2196F3; font-weight: bold;">🎤 Live: ${data.text}</div>`;
        }
        console.log('🎤 Production interim transcription:', data.text);
        break;
        
      case 'query_transcription':
        // Show final transcription for production mode with structured data
        const queryTranscriptionFinal = document.getElementById('ai-query-transcription');
        const queryData = data.data || { transcription: data.text };
        const queryText = queryData.transcription || data.text;
        
        if (queryTranscriptionFinal && queryText) {
          queryTranscriptionFinal.style.display = 'block';
          
          let displayHtml = `<div style="color: #4CAF50; font-weight: bold;">✅ Query: "${queryText}"</div>`;
          
          // Add component count and details if available
          if (queryData.components && queryData.components.length > 0) {
            displayHtml += `<div style="margin-top: 8px; padding: 8px; background: #e3f2fd; border-radius: 4px; font-size: 11px;">
              <div><strong>Available Elements:</strong> ${queryData.components.length}</div>
              <div><strong>Page:</strong> ${queryData.url || window.location.href}</div>
              <div style="margin-top: 4px; max-height: 60px; overflow-y: auto;">
                ${queryData.components.slice(0, 5).map(comp => 
                  `<div>• ${comp.tag || 'element'} ${comp.id ? '#' + comp.id : ''} ${comp.className ? '.' + comp.className.split(' ')[0] : ''}</div>`
                ).join('')}
                ${queryData.components.length > 5 ? `<div>... and ${queryData.components.length - 5} more</div>` : ''}
              </div>
            </div>`;
          }
          
          queryTranscriptionFinal.innerHTML = displayHtml;
        }
        
        console.log('🎤 Production query data:', queryData);
        
        // Send the query to server for LLM processing
        if (queryText && this.websocket && this.websocket.readyState === WebSocket.OPEN) {
          console.log('📤 Sending production query to server:', queryText);
          this.websocket.send(JSON.stringify({
            type: 'production_query',
            query: queryText,
            url: window.location.href,
            timestamp: new Date().toISOString()
          }));
          
          // Show processing status
          const queryProcessing = document.getElementById('ai-query-processing');
          if (queryProcessing) {
            queryProcessing.style.display = 'block';
            queryProcessing.innerHTML = `<div style="color: #2196F3; font-weight: bold;">🧠 AI is analyzing your query...</div>`;
          }
        } else {
          console.error('❌ WebSocket not connected, cannot send production query');
        }
        break;
        
      case 'transcription':
        // Handle structured transcription data
        const transcriptionData = data.data || { transcription: data.text };
        const transcriptionText = transcriptionData.transcription || data.text;
        
        // Show transcription in popup and training panel
        chrome.runtime.sendMessage({
          action: 'showTranscription',
          text: transcriptionText,
          data: transcriptionData
        });
        
        // Update live transcription in training panel
        const transcriptionLive = document.getElementById('ai-transcription-live');
        const statusEl = document.getElementById('ai-training-status');
        
        if (transcriptionLive) {
          let displayHtml = `<div style="color: #4CAF50; font-weight: bold;">✅ Transcription Complete:</div><div style="margin-top: 4px; color: #333; font-style: italic;">"${transcriptionText}"</div>`;
          
          // Add component details if available
          if (transcriptionData.component) {
            displayHtml += `<div style="margin-top: 8px; padding: 8px; background: #f5f5f5; border-radius: 4px; font-size: 11px;">
              <div><strong>Element:</strong> ${transcriptionData.component.tag || 'element'}</div>
              <div><strong>ID:</strong> ${transcriptionData.component.id || 'N/A'}</div>
              <div><strong>Selector:</strong> ${transcriptionData.component.selector}</div>
              <div><strong>Text:</strong> ${transcriptionData.component.text?.substring(0, 50) || 'N/A'}</div>
            </div>`;
          }
          
          transcriptionLive.innerHTML = displayHtml;
        }
        
        if (statusEl) {
          statusEl.textContent = '🧠 AI is analyzing your description...';
        }
        
        this.showProcessingStatus('🧠 AI analyzing description and saving to knowledge base...');
        
        console.log('🎤 Structured Transcription:', transcriptionData);
        break;
        
      case 'element_found':
        // Update production panel with results
        const queryTranscription = document.getElementById('ai-query-transcription');
        const queryProcessing = document.getElementById('ai-query-processing');
        const productionStatus = document.getElementById('ai-production-status');
        
        if (queryTranscription) {
          queryTranscription.innerHTML = `<div style="color: #4CAF50; font-weight: bold;">✅ Query: "${data.query || 'Voice query'}"</div>`;
        }
        
        if (queryProcessing) {
          queryProcessing.style.display = 'block';
          queryProcessing.innerHTML = `<div style="color: #2196F3; font-weight: bold;">🎯 Found Element!</div><div style="margin-top: 4px; font-size: 11px;">${data.explanation}</div>`;
        }
        
        if (productionStatus) {
          productionStatus.textContent = '🎯 Element found and highlighted!';
        }
        
        this.highlightFoundElement(data.component);
        this.speakResponse(data.explanation);
        
        // Reset UI after showing results
        setTimeout(() => {
          if (queryTranscription) queryTranscription.style.display = 'none';
          if (queryProcessing) queryProcessing.style.display = 'none';
          if (productionStatus) productionStatus.textContent = 'Ask questions about this page';
        }, 5000);
        break;
        
      case 'production_response':
        // Handle new production response with highlighted elements
        const queryTranscriptionProd = document.getElementById('ai-query-transcription');
        const queryProcessingProd = document.getElementById('ai-query-processing');
        const productionStatusProd = document.getElementById('ai-production-status');
        
        if (queryTranscriptionProd) {
          queryTranscriptionProd.innerHTML = `<div style="color: #4CAF50; font-weight: bold;">✅ Query: "${data.query || 'Voice query'}"</div>`;
        }
        
        if (queryProcessingProd) {
          queryProcessingProd.style.display = 'block';
          
          // Just show the answer text, nothing else
          queryProcessingProd.innerHTML = `
            <div style="margin-top: 8px; padding: 8px; background: #f0f8ff; border-radius: 4px; font-size: 14px; color: #333; line-height: 1.4;">
              ${data.answer}
            </div>
          `;
          
          // Highlight elements if found
          if (data.highlighted_elements && data.highlighted_elements.length > 0) {
            this.highlightMultipleElements(data.highlighted_elements);
          }
          
          // Speak the response
          this.speakResponse(data.answer);
        }
        
        if (productionStatusProd) {
          productionStatusProd.textContent = data.highlighted_elements && data.highlighted_elements.length > 0 
            ? '🎯 Elements found and highlighted!' 
            : '💬 AI responded to your query';
        }
        
        console.log('🤖 Production response:', data);
        
        // Reset UI after showing results
        setTimeout(() => {
          if (queryTranscriptionProd) queryTranscriptionProd.style.display = 'none';
          if (queryProcessingProd) queryProcessingProd.style.display = 'none';
          if (productionStatusProd) productionStatusProd.textContent = 'Ask questions about this page';
          this.clearHighlights();
        }, 8000);
        break;

      case 'element_not_found':
        const queryTranscriptionNotFound = document.getElementById('ai-query-transcription');
        const queryProcessingNotFound = document.getElementById('ai-query-processing');
        const productionStatusNotFound = document.getElementById('ai-production-status');
        
        if (queryTranscriptionNotFound) {
          queryTranscriptionNotFound.innerHTML = `<div style="color: #4CAF50; font-weight: bold;">✅ Query: "${data.query || 'Voice query'}"</div>`;
        }
        
        if (queryProcessingNotFound) {
          queryProcessingNotFound.style.display = 'block';
          queryProcessingNotFound.innerHTML = `<div style="color: #f44336; font-weight: bold;">❌ No Match Found</div><div style="margin-top: 4px; font-size: 11px;">${data.message || "Couldn't find that element on this page"}</div>`;
        }
        
        if (productionStatusNotFound) {
          productionStatusNotFound.textContent = '❌ No matching element found';
        }
        
        console.log('❌ Element not found for query:', data.query);
        this.speakResponse(data.message || "Sorry, I couldn't find that element on this page.");
        
        // Reset UI after showing results
        setTimeout(() => {
          if (queryTranscriptionNotFound) queryTranscriptionNotFound.style.display = 'none';
          if (queryProcessingNotFound) queryProcessingNotFound.style.display = 'none';
          if (productionStatusNotFound) productionStatusNotFound.textContent = 'Ask questions about this page';
        }, 5000);
        break;
        
      case 'error':
        console.error('Server error:', data.message);
        break;
    }
  }

  highlightFoundElement(component) {
    try {
      const element = document.querySelector(component.selector);
      if (element) {
        this.highlightElement(element);
        
        // Add spotlight effect
        this.highlightOverlay.style.border = '3px solid #2196F3';
        this.highlightOverlay.style.background = 'rgba(33, 150, 243, 0.2)';
        this.highlightOverlay.style.boxShadow = '0 0 20px rgba(33, 150, 243, 0.5)';
        
        // Scroll into view
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        
        // Remove highlight after 5 seconds
        setTimeout(() => {
          this.highlightOverlay.style.display = 'none';
        }, 5000);
        
        console.log('🎯 Highlighted element:', component.selector);
      }
    } catch (error) {
      console.error('Error highlighting element:', error);
    }
  }

  highlightMultipleElements(highlightedElements) {
    // Clear any existing highlights first
    this.clearHighlights();
    
    // Create multiple highlight overlays for each element
    this.activeHighlights = [];
    
    highlightedElements.forEach((elementData, index) => {
      try {
        // Try multiple strategies to find the element
        let element = null;
        const elementId = elementData.element_id;
        
        console.log('🔍 Looking for element:', elementId);
        
        // Strategy 1: Direct getElementById
        element = document.getElementById(elementId);
        if (element) {
          console.log('✅ Found by getElementById:', elementId);
        }
        
        // Strategy 2: Try without prefix if it has one
        if (!element && elementId.includes('_')) {
          const parts = elementId.split('_');
          const lastPart = parts[parts.length - 1];
          if (lastPart && !isNaN(lastPart)) {
            // Try the part before the number
            const idWithoutNumber = parts.slice(0, -1).join('_');
            element = document.getElementById(idWithoutNumber);
            if (element) {
              console.log('✅ Found by removing number suffix:', idWithoutNumber);
            }
          }
        }
        
        // Strategy 3: Try querySelector with various selectors
        if (!element) {
          const selectors = [
            `#${elementId}`,
            `[id="${elementId}"]`,
            `[id*="${elementId}"]`,
            `footer`, // For footer elements
            `[class*="footer"]`,
            `*[id*="footer"]`
          ];
          
          for (const selector of selectors) {
            try {
              element = document.querySelector(selector);
              if (element) {
                console.log('✅ Found by selector:', selector);
                break;
              }
            } catch (e) {
              console.warn('Invalid selector:', selector);
            }
          }
        }
        
        // Strategy 4: Search by tag and content for footer
        if (!element && elementId.toLowerCase().includes('footer')) {
          const footers = document.querySelectorAll('footer, [class*="footer"], [id*="footer"]');
          if (footers.length > 0) {
            element = footers[0];
            console.log('✅ Found footer element by tag/class search');
          }
        }
        
        if (element) {
          // Create highlight overlay for this element
          const highlight = document.createElement('div');
          highlight.className = 'ai-assistant-multi-highlight';
          highlight.style.cssText = `
            position: absolute;
            pointer-events: none;
            z-index: 10002;
            border: 3px solid #2196F3;
            background: rgba(33, 150, 243, 0.2);
            border-radius: 4px;
            box-shadow: 0 0 20px rgba(33, 150, 243, 0.5);
            transition: all 0.3s ease;
          `;
          
          // Position the highlight
          const rect = element.getBoundingClientRect();
          const scrollX = window.pageXOffset;
          const scrollY = window.pageYOffset;
          
          highlight.style.left = (rect.left + scrollX - 3) + 'px';
          highlight.style.top = (rect.top + scrollY - 3) + 'px';
          highlight.style.width = (rect.width + 6) + 'px';
          highlight.style.height = (rect.height + 6) + 'px';
          
          // Add tooltip with reason and action
          const tooltip = document.createElement('div');
          tooltip.style.cssText = `
            position: absolute;
            top: -40px;
            left: 0;
            background: #2196F3;
            color: white;
            padding: 4px 8px;
            border-radius: 4px;
            font-size: 12px;
            white-space: nowrap;
            max-width: 200px;
            overflow: hidden;
            text-overflow: ellipsis;
            z-index: 10003;
          `;
          tooltip.textContent = elementData.reason || 'Found element';
          highlight.appendChild(tooltip);
          
          document.body.appendChild(highlight);
          this.activeHighlights.push(highlight);
          
          // Scroll to first element with better positioning
          if (index === 0) {
            element.scrollIntoView({ 
              behavior: 'smooth', 
              block: 'center',
              inline: 'center'
            });
            
            // Add a slight delay then ensure element is visible
            setTimeout(() => {
              const rect = element.getBoundingClientRect();
              if (rect.top < 0 || rect.bottom > window.innerHeight) {
                element.scrollIntoView({ 
                  behavior: 'smooth', 
                  block: 'center',
                  inline: 'center'
                });
              }
            }, 500);
          }
          
          console.log(`🎯 Highlighted element ${index + 1}:`, elementData.element_id);
        } else {
          console.warn('❌ Could not find element:', elementData.element_id);
        }
      } catch (error) {
        console.error('Error highlighting element:', elementData.element_id, error);
      }
    });
  }

  clearHighlights() {
    // Remove all active highlights
    if (this.activeHighlights) {
      this.activeHighlights.forEach(highlight => {
        if (highlight.parentNode) {
          highlight.parentNode.removeChild(highlight);
        }
      });
      this.activeHighlights = [];
    }
    
    // Hide the main highlight overlay
    if (this.highlightOverlay) {
      this.highlightOverlay.style.display = 'none';
    }
  }

  speakResponse(text) {
    if (!text || !text.trim()) {
      console.warn('🔊 No text to speak');
      return;
    }

    const cleanText = text.trim();
    console.log('🔊 Attempting to speak:', cleanText);

    // Simple browser TTS
    if ('speechSynthesis' in window) {
      speechSynthesis.cancel();
      
      setTimeout(() => {
        const utterance = new SpeechSynthesisUtterance(cleanText);
        utterance.rate = 0.8;
        utterance.pitch = 1;
        utterance.volume = 1;
        utterance.lang = 'en-US';
        
        utterance.onstart = () => console.log('🔊 Speech started');
        utterance.onend = () => console.log('🔊 Speech ended');
        utterance.onerror = (e) => console.error('🔊 Speech error:', e.error);
        
        speechSynthesis.speak(utterance);
        console.log('🔊 TTS command sent');
      }, 200);
    } else {
      console.warn('🔊 Speech synthesis not supported');
    }
  }

  // Public method for popup to trigger voice query using streaming audio
  async startVoiceQuery() {
    if (!this.isProductionMode) {
      console.log('Not in production mode');
      return;
    }
    
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.mediaRecorder = new MediaRecorder(stream, {
        mimeType: 'audio/webm;codecs=opus'
      });
      
      this.audioChunks = [];
      this.isRecording = true;
      
      this.mediaRecorder.ondataavailable = (event) => {
        console.log('📊 Production audio chunk received, size:', event.data.size);
        this.audioChunks.push(event.data);
        
        // Send chunks for real-time transcription using production_audio
        if (event.data.size > 1000 && this.websocket && this.websocket.readyState === WebSocket.OPEN) {
          const reader = new FileReader();
          reader.onload = () => {
            const audioData = reader.result.split(',')[1];
            console.log('📤 Sending production audio chunk to server, base64 length:', audioData.length);
            this.websocket.send(JSON.stringify({
              type: 'production_audio',
              audio: audioData,
              url: window.location.href,
              timestamp: new Date().toISOString()
            }));
          };
          reader.readAsDataURL(event.data);
        }
      };
      
      this.mediaRecorder.onstop = () => {
        this.finishProductionQuery();
        stream.getTracks().forEach(track => track.stop());
      };
      
      // Start recording with smaller time slices for real-time processing
      this.mediaRecorder.start(500); // 500ms chunks for better real-time response
      
      // Update production panel UI
      const startBtn = document.getElementById('ai-start-query');
      const stopBtn = document.getElementById('ai-stop-query');
      const transcriptionEl = document.getElementById('ai-query-transcription');
      const statusEl = document.getElementById('ai-production-status');
      
      if (startBtn) startBtn.style.display = 'none';
      if (stopBtn) stopBtn.style.display = 'block';
      if (transcriptionEl) {
        transcriptionEl.style.display = 'block';
        transcriptionEl.innerHTML = '<div style="color: #f44336; font-weight: bold;">🔴 RECORDING... Speak your question!</div>';
      }
      if (statusEl) {
        statusEl.textContent = '🎤 Listening for your question...';
      }
      
      this.productionIndicator.innerHTML = '🎤 Listening... Click to stop';
      this.productionIndicator.style.background = '#f44336';
      this.productionIndicator.style.display = 'block';
      
      // Start a timer to show recording duration
      this.recordingStartTime = Date.now();
      this.recordingTimer = setInterval(() => {
        const duration = Math.floor((Date.now() - this.recordingStartTime) / 1000);
        if (transcriptionEl) {
          transcriptionEl.innerHTML = `<div style="color: #f44336; font-weight: bold;">🔴 RECORDING... ${duration}s</div>`;
        }
      }, 1000);
      
      // Auto-stop after 10 seconds
      setTimeout(() => {
        if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
          this.stopVoiceQuery();
        }
      }, 10000);
      
    } catch (error) {
      console.error('Error starting voice query:', error);
      alert('Microphone access required for voice queries');
    }
  }

  stopVoiceQuery() {
    if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
      this.mediaRecorder.stop();
      this.isRecording = false;
      
      // Clear recording timer
      if (this.recordingTimer) {
        clearInterval(this.recordingTimer);
        this.recordingTimer = null;
      }
      
      // Update production panel UI
      const startBtn = document.getElementById('ai-start-query');
      const stopBtn = document.getElementById('ai-stop-query');
      const transcriptionEl = document.getElementById('ai-query-transcription');
      const statusEl = document.getElementById('ai-production-status');
      
      if (startBtn) startBtn.style.display = 'block';
      if (stopBtn) stopBtn.style.display = 'none';
      if (transcriptionEl) {
        transcriptionEl.style.display = 'block';
        transcriptionEl.innerHTML = '<div style="color: #ff9800; font-weight: bold;">⏳ Processing your question... Please wait</div>';
      }
      if (statusEl) {
        statusEl.textContent = '🔄 Processing your voice query...';
      }
      
      this.productionIndicator.innerHTML = '🤖 Production Mode - Ask me anything!';
      this.productionIndicator.style.background = '#2196F3';
    }
  }

  finishProductionQuery() {
    // This method is called when recording stops
    // The server will handle the streaming audio and send back production_response
    console.log('🎤 Production query recording finished, waiting for AI response...');
  }

  showResponseFrame(answer, highlightedElements) {
    // Create or update response frame
    let responseFrame = document.getElementById('ai-response-frame');
    
    if (!responseFrame) {
      responseFrame = document.createElement('div');
      responseFrame.id = 'ai-response-frame';
      responseFrame.style.cssText = `
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        background: #fff;
        border: 3px solid #2196F3;
        border-radius: 12px;
        padding: 20px;
        font-family: Arial, sans-serif;
        font-size: 16px;
        z-index: 10004;
        box-shadow: 0 8px 32px rgba(0,0,0,0.3);
        max-width: 400px;
        min-width: 300px;
        display: none;
      `;
      document.body.appendChild(responseFrame);
    }
    
    let html = `
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px;">
        <span style="font-weight: bold; color: #2196F3; font-size: 18px;">🤖 AI Assistant</span>
        <button onclick="this.parentElement.parentElement.style.display='none'" style="background: none; border: none; font-size: 20px; cursor: pointer; color: #666;">×</button>
      </div>
      <div style="margin-bottom: 15px; line-height: 1.4; color: #333;">
        ${answer}
      </div>
    `;
    
    if (highlightedElements && highlightedElements.length > 0) {
      html += `
        <div style="background: #f5f5f5; padding: 12px; border-radius: 8px; margin-bottom: 15px;">
          <div style="font-weight: bold; margin-bottom: 8px; color: #2196F3;">Found ${highlightedElements.length} element(s):</div>
      `;
      
      highlightedElements.forEach((element, index) => {
        html += `
          <div style="margin: 6px 0; padding: 8px; background: #fff; border-radius: 4px; border-left: 3px solid #2196F3;">
            <div style="font-weight: bold; font-size: 14px;">${element.element_id}</div>
            <div style="font-size: 12px; color: #666; margin-top: 2px;">${element.reason}</div>
            <div style="font-size: 12px; color: #2196F3; margin-top: 2px; font-style: italic;">${element.action}</div>
          </div>
        `;
      });
      
      html += '</div>';
    }
    
    html += `
      <div style="text-align: center;">
        <button onclick="this.parentElement.parentElement.style.display='none'" style="background: #2196F3; color: white; border: none; padding: 8px 16px; border-radius: 6px; cursor: pointer; font-size: 14px;">
          Got it!
        </button>
      </div>
    `;
    
    responseFrame.innerHTML = html;
    responseFrame.style.display = 'block';
    
    // Auto-hide after 10 seconds
    setTimeout(() => {
      if (responseFrame) {
        responseFrame.style.display = 'none';
      }
    }, 10000);
    
    console.log('📋 Response frame displayed');
  }

  sendVoiceQuery(audioBlob) {
    if (!this.websocket || this.websocket.readyState !== WebSocket.OPEN) {
      console.error('WebSocket not connected');
      return;
    }
    
    const reader = new FileReader();
    reader.onload = () => {
      const audioData = reader.result.split(',')[1];
      
      this.websocket.send(JSON.stringify({
        type: 'voice_query',
        audio: audioData,
        url: window.location.href,
        timestamp: new Date().toISOString()
      }));
      
      console.log('📤 Sent voice query');
    };
    
    reader.readAsDataURL(audioBlob);
  }
}

// Initialize the assistant when the page loads
const aiAssistant = new AIProductAssistant();

// Make it globally accessible for popup communication
window.aiAssistant = aiAssistant;
