# AI Product Assistant - Implementation Flow & Architecture

## 🎯 Project Overview

The AI Product Assistant is a Chrome extension that enables intelligent website interaction through voice commands. It operates in two modes:

1. **Training Mode**: Learn about website elements through voice descriptions
2. **Production Mode**: Help users navigate websites using natural language queries

## 🏗️ Architecture Overview

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│  Chrome         │    │  WebSocket       │    │  AI Services    │
│  Extension      │◄──►│  Server          │◄──►│  (Deepgram +    │
│                 │    │                  │    │   OpenAI)       │
└─────────────────┘    └──────────────────┘    └─────────────────┘
```

## 📁 Component Architecture

### Chrome Extension Components

#### 1. **Manifest (manifest.json)**
- Defines extension permissions and structure
- Manifest V3 compliance with service worker
- Permissions: `activeTab`, `storage`, `scripting`

#### 2. **Content Script (content-script.js)**
- **Purpose**: Injected into every webpage
- **Responsibilities**:
  - Element detection and crawling
  - Voice recording management
  - Real-time element highlighting
  - WebSocket communication with server
  - UI overlay management (training/production indicators)

**Key Classes & Methods**:
```javascript
class AIProductAssistant {
  crawlPageElements()     // Detect interactive elements
  startTrainingMode()     // Enable training interactions
  startVoiceTraining()    // Record voice descriptions
  processQuery()          // Handle production queries
  highlightElement()      // Visual element highlighting
}
```

#### 3. **Popup Interface (popup.html/css/js)**
- **Purpose**: Extension control panel
- **Features**:
  - Mode switching (Training/Production)
  - Real-time statistics
  - Connection status monitoring
  - Voice control buttons

#### 4. **Background Service Worker (background.js)**
- **Purpose**: Extension lifecycle management
- **Responsibilities**:
  - Cross-tab communication
  - Settings management
  - Keyboard shortcut handling
  - Notification system

### Server Components

#### 1. **WebSocket Server (websocket-server.js)**
- **Purpose**: Real-time communication hub
- **Architecture**:
```javascript
class AIAssistantServer {
  handleConnection()      // Manage client connections
  handleTrainingData()    // Process voice training
  handleVoiceQuery()      // Process production queries
  processQuery()          // AI-powered query resolution
}
```

#### 2. **Database Layer (database.js)**
- **Purpose**: In-memory component storage
- **Data Structure**:
```javascript
Component = {
  id: "comp_xyz",
  url: "example.com/page",
  selector: "#search-btn",
  xpath: "//button[@id='search-btn']",
  tag: "button",
  text: "Search",
  purpose: "Search for products",
  keywords: ["search", "find", "lookup"],
  user_action: "click",
  training_transcript: "This is the search button...",
  trained: true,
  trained_at: "2025-10-03T10:30:00Z"
}
```

#### 3. **LLM Processor (llm-processor.js)**
- **Purpose**: AI intelligence layer
- **Capabilities**:
  - Training transcript analysis
  - Component matching algorithms
  - Natural language explanation generation
  - Fallback processing for offline scenarios

## 🔄 Data Flow Architecture

### Training Mode Flow

```
1. User clicks "Training Mode" in popup
   ↓
2. Content script activates training UI
   ↓
3. User hovers over element → Visual highlight
   ↓
4. User clicks element → Voice recording starts
   ↓
5. Audio sent to server via WebSocket
   ↓
6. Deepgram transcribes speech to text
   ↓
7. OpenAI processes transcript → Structured data
   ↓
8. Component stored in database with training data
   ↓
9. Confirmation sent back to extension
```

### Production Mode Flow

```
1. User activates production mode (Alt+A or popup)
   ↓
2. Voice recording captures user query
   ↓
3. Audio sent to server for processing
   ↓
4. Deepgram converts speech to text
   ↓
5. OpenAI matches query to trained components
   ↓
6. Best matching component identified
   ↓
7. Element highlighted on page with explanation
   ↓
8. Text-to-speech provides audio feedback
```

## 🧠 AI Processing Pipeline

### 1. **Speech Processing (Deepgram)**
```javascript
// Configuration
{
  model: 'nova-2',
  language: 'en',
  smart_format: true,
  punctuate: true
}
```

### 2. **Training Data Extraction (OpenAI)**
**Input**: Raw voice transcript + element metadata
**Output**: Structured training data
```javascript
{
  purpose: "What this element does",
  keywords: ["relevant", "search", "terms"],
  user_action: "click|type|select",
  context: "When users would interact",
  synonyms: ["alternative", "names"]
}
```

### 3. **Query Matching Algorithm**
**Process**:
1. Semantic similarity analysis
2. Keyword matching
3. Context understanding
4. Confidence scoring
5. Best match selection

## 🔧 Element Detection Strategy

### Crawling Algorithm
```javascript
const selectors = [
  'button', 'input', 'select', 'textarea', 'a[href]',
  '[onclick]', '[role="button"]', '[tabindex]',
  '.btn', '.button', '.link', '.nav-item',
  'form', 'label', 'h1', 'h2', 'h3',
  '[data-testid]', '[id]', '[class*="search"]'
];
```

### Selector Generation Strategy
1. **ID-based**: `#unique-id` (highest priority)
2. **Class-based**: `.class1.class2` (if unique)
3. **Attribute-based**: `[data-testid="value"]`
4. **Structural**: `tag:nth-child(n)` (fallback)

### XPath Generation
- Robust element identification
- Handles dynamic content changes
- Fallback for complex selectors

## 🚀 Performance Optimizations

### Client-Side
- **Debounced hover events** (200ms delay)
- **Efficient DOM querying** (cached selectors)
- **Lazy loading** of non-critical components
- **Memory management** for audio buffers

### Server-Side
- **Connection pooling** for WebSocket clients
- **In-memory caching** of trained components
- **Batch processing** for multiple queries
- **Graceful degradation** when AI services unavailable

## 🔒 Security Considerations

### Data Privacy
- **Local processing**: No sensitive data leaves user's machine
- **Encrypted communication**: WSS for production deployments
- **API key protection**: Environment variables only
- **No persistent storage**: Components stored in memory only

### Extension Security
- **Manifest V3**: Latest security standards
- **Minimal permissions**: Only required permissions granted
- **Content Security Policy**: Prevents XSS attacks
- **Sandboxed execution**: Isolated from page scripts

## 🧪 Testing Strategy

### Unit Testing Areas
1. **Element detection accuracy**
2. **Selector generation reliability**
3. **Audio processing pipeline**
4. **WebSocket communication**
5. **Fallback mechanisms**

### Integration Testing
1. **End-to-end training flow**
2. **Production query resolution**
3. **Cross-browser compatibility**
4. **API failure scenarios**

## 📈 Scalability Considerations

### Current Limitations
- **In-memory storage**: Limited by server RAM
- **Single server**: No horizontal scaling
- **No persistence**: Data lost on restart

### Future Enhancements
- **Database integration**: PostgreSQL/MongoDB
- **Microservices architecture**: Separate AI processing
- **Caching layer**: Redis for performance
- **Load balancing**: Multiple server instances

## 🔄 Extension Lifecycle

### Installation
1. Extension loaded in Chrome
2. Background service worker initialized
3. Default settings configured
4. Welcome notification displayed

### Runtime
1. Content script injection on page load
2. WebSocket connection establishment
3. Mode switching via popup interface
4. Real-time processing and feedback

### Updates
1. Automatic extension updates via Chrome Web Store
2. Backward compatibility for stored data
3. Migration scripts for breaking changes

## 🎛️ Configuration Management

### Environment Variables
```bash
DEEPGRAM_API_KEY=xxx          # Speech-to-text service
AZURE_OPENAI_ENDPOINT=xxx     # AI processing endpoint
AZURE_OPENAI_API_KEY=xxx      # AI service authentication
AZURE_OPENAI_DEPLOYMENT=xxx   # Model deployment name
PORT=8080                     # Server port
```

### Extension Settings
- **Auto-activation**: Automatic production mode
- **Voice sensitivity**: Microphone threshold
- **Highlight color**: Visual feedback customization
- **Server URL**: WebSocket endpoint configuration

This architecture provides a robust, scalable foundation for AI-powered website interaction while maintaining security and performance standards.
