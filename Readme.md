# AI Product Assistant - Chrome Extension

## 🎯 Overview

The AI Product Assistant is a sophisticated Chrome extension that transforms how users interact with websites through voice-powered AI assistance. It provides two main modes:

1. **Training Mode**: Learn about website elements by hovering and describing them via voice
2. **Production Mode**: Ask questions via voice and get intelligent responses with automatic element highlighting

### ✨ Key Features

- 🎤 **Real-time Voice Recognition** using Deepgram streaming API
- 🤖 **Intelligent Element Matching** powered by Azure OpenAI GPT-4
- 🎯 **Automatic Element Highlighting** with visual tooltips and scrolling
- 🔊 **Text-to-Speech Responses** for natural conversation
- 📚 **Website-Specific Knowledge Base** with persistent storage
- 🌐 **Universal Compatibility** works on any website
- 💬 **Conversational AI Interface** that sounds natural and helpful

## 📋 Prerequisites

- Node.js 18+ installed
- Chrome browser
- Deepgram API key (free tier: https://deepgram.com)
- Azure OpenAI API key and endpoint

## 🚀 Quick Start

### Step 1: Clone/Download Project

```bash
# Create project directory
mkdir ai-product-assistant
cd ai-product-assistant
```

### Step 2: Install Dependencies

```bash
# Initialize project
npm init -y

# Install required packages
npm install ws @deepgram/sdk @azure/openai dotenv express
```

### Step 3: Set Up Environment Variables

Create a `.env` file in the root directory:

```env
# Deepgram (for Speech-to-Text)
DEEPGRAM_API_KEY=your_deepgram_api_key_here

# Azure OpenAI
AZURE_OPENAI_ENDPOINT=https://your-resource.openai.azure.com/
AZURE_OPENAI_API_KEY=your_azure_openai_key_here
AZURE_OPENAI_DEPLOYMENT=your_deployment_name

# Server
PORT=8080
```

### Step 4: Start the Server

```bash
# Start WebSocket server
node server/websocket-server.js
```

You should see:
```
🚀 WebSocket server running on ws://localhost:8080
📊 Server ready for training and production modes
```

### Step 5: Load Chrome Extension

1. Open Chrome and go to `chrome://extensions/`
2. Enable **Developer mode** (toggle in top right)
3. Click **Load unpacked**
4. Select the `extension/` folder from this project
5. You should see "AI Product Assistant" extension loaded

### Step 6: Test on Sample Website

#### Option A: Use Provided Test Website
```bash
# In a new terminal
cd test-website
npx http-server -p 3000
```
Open `http://localhost:3000` in Chrome

#### Option B: Test on Any Website
Navigate to any website (e.g., Wikipedia, GitHub, your own site)

### Step 7: Training Mode

1. **Open Extension**: Click the AI Product Assistant icon in Chrome toolbar
2. **Start Training**: Click **"Training Mode"** button
3. **Crawl Page**: Click **"1. Crawl Page"** and wait for element scanning
4. **Begin Voice Training**: Click **"2. Start Voice Training"**
5. **Train Elements**: Hover over elements and describe them clearly:
   ```
   "This is the search button, users click here to find products"
   "This is the login form where users enter their credentials"
   "This is the footer with copyright and contact information"
   ```
6. **Monitor Progress**: Watch the training counter increase
7. **Complete Training**: Click **"Finish Training"** when satisfied

### Step 8: Production Mode

1. **Switch Mode**: Click **"Production Mode"** in extension popup
2. **Activate Assistant**: Click **"Start Voice Query"** button
3. **Ask Questions**: Speak naturally about what you need:
   ```
   "Where is the footer?"
   "How to change the language?"
   "Show me the search functionality"
   "Where can I update my location?"
   ```
4. **Experience AI Response**:
   - 🎯 Elements automatically highlighted with blue borders
   - 📜 Page scrolls to show the element
   - 🔊 AI speaks the response naturally
   - 📋 Clean answer displayed in the panel

## 📁 Project Structure

```
ai-product-assistant/
├── extension/              # Chrome Extension
│   ├── manifest.json      # Extension configuration
│   ├── content-script.js  # Injected into web pages
│   ├── background.js      # Service worker
│   ├── popup.html         # Extension UI
│   ├── popup.js           # UI logic
│   └── styles.css         # Styling
├── server/                # Backend Server
│   ├── websocket-server.js  # Main WebSocket server with Deepgram integration
│   ├── database.js        # In-memory database for components
│   ├── llm-processor.js   # Azure OpenAI integration with conversational prompts
│   └── knowledge-base/    # Website-specific training data storage
│       └── [domain]/      # Organized by website domain
│           └── [element].json  # Individual element training files
├── test-website/          # Sample website for testing
│   └── index.html         # Demo page with various elements
├── .env                   # Environment variables (create this)
├── package.json           # Dependencies and scripts
└── README.md             # This comprehensive guide
```

## 🚀 Enhanced Features & Technical Implementation

### 🎤 Real-Time Voice Processing
- **Streaming Audio**: Uses Deepgram's real-time streaming API for instant transcription
- **Live Feedback**: Shows interim transcription results as you speak
- **Automatic Processing**: Processes complete queries after speech pauses
- **Error Handling**: Robust fallback mechanisms for audio processing

### 🤖 Intelligent AI Responses
- **Conversational Interface**: AI responds naturally like a helpful website assistant
- **Semantic Matching**: Advanced element matching based on meaning, not just keywords
- **Context Awareness**: Maintains conversation context for better responses
- **Multi-Element Support**: Can find and highlight multiple relevant elements

### 🎯 Advanced Element Highlighting
- **Multiple Search Strategies**: 4 different methods to find elements by ID
- **Visual Highlighting**: Blue borders with tooltips showing match reasons
- **Auto-Scrolling**: Automatically scrolls to center found elements in view
- **Smart Positioning**: Handles dynamic layouts and responsive designs

### 📚 Website-Specific Knowledge Base
- **Domain Organization**: Training data organized by website domain
- **Persistent Storage**: Knowledge persists across browser sessions
- **Structured Data**: Rich element information including selectors, descriptions, and context
- **JSON Format**: Easy to inspect and modify training data

### 🔊 Enhanced Text-to-Speech
- **Natural Voice**: Clear, natural-sounding speech synthesis
- **Response Timing**: Speaks main answer first, then action instructions
- **Error Handling**: Graceful fallbacks if TTS is unavailable
- **Volume Control**: Optimized audio levels for clarity

### 💬 Conversational AI Examples

**Training Descriptions:**
```
"This is the search button, users click here to find products"
"This is the footer with copyright and contact information"
"This form field is for entering your email address"
```

**Production Queries & Responses:**
```
User: "Where is the footer?"
AI: "I found the footer for you! It's located at the bottom of the page and typically contains copyright information and other useful links."

User: "How to change the language?"
AI: "I found where you can change the language on this website! There's a specific section for it."

User: "How to update location?"
AI: "You can update your location by using the location update feature on the site! I found the element that lets you do this."
```

## 🔧 Configuration

### Deepgram Settings (in websocket-server.js)

```javascript
const deepgramLive = deepgram.listen.live({
  model: 'nova-2',           // Best accuracy
  language: 'en',
  smart_format: true,        // Auto punctuation
  interim_results: true      // Real-time transcription
});
```

### Azure OpenAI Settings

```javascript
const completion = await openai.getChatCompletions(
  deploymentName,
  messages,
  { 
    temperature: 0.7,
    max_tokens: 500
  }
);
```

## 🧪 Testing Workflow

### Test Training Mode

1. Open `test-website/index.html` in Chrome
2. Enable Training Mode
3. Crawl the page (should find ~10 elements)
4. Hover and describe each element:
   ```
   "This is the username field, users type their email here"
   "This is the submit button, click to login"
   "This is the forgot password link, takes you to reset page"
   ```
5. Check server console for processed data

### Test Production Mode

1. Switch to Production Mode
2. Activate assistant
3. Try queries:
   ```
   "Show me the login button"
   "Where is the search box?"
   "How do I submit this form?"
   ```
4. Element should highlight with spotlight effect
5. You should hear voice explanation

## 🐛 Troubleshooting

### Extension Not Loading
- **Check manifest.json**: Ensure valid JSON syntax
- **Console Errors**: Open Chrome DevTools (F12) and check for errors
- **Reload Extension**: Go to chrome://extensions/ and reload the extension
- **Permissions**: Verify microphone permissions are granted

### WebSocket Connection Issues
- **Server Status**: Ensure `npm start` shows "WebSocket server running"
- **Port Conflicts**: Check if port 8080 is available
- **Environment Variables**: Verify `.env` file exists with correct API keys
- **Network Tab**: Check browser DevTools → Network → WS for connection status

### Voice Recognition Problems
- **Microphone Access**: Allow microphone permission when prompted
- **Audio Quality**: Speak clearly and avoid background noise
- **Browser Support**: Use latest Chrome for best compatibility
- **Deepgram Credits**: Check your Deepgram account for remaining credits

### Element Highlighting Not Working
- **Element Changes**: Website might have updated since training
- **Multiple Strategies**: System tries 4 different methods to find elements
- **Console Logs**: Check browser console for element search debug info
- **Re-training**: Try training the element again if it's not found

### Text-to-Speech Issues
- **Browser Support**: Ensure Web Speech API is available
- **Audio Settings**: Check system volume and browser audio permissions
- **Console Errors**: Look for TTS error messages in browser console
- **Fallback**: System uses simple browser TTS for maximum compatibility

### AI Response Problems
- **API Keys**: Verify Azure OpenAI credentials in `.env`
- **Model Access**: Ensure your Azure deployment has GPT-4 access
- **Rate Limits**: Check if you've exceeded API rate limits
- **Conversation Context**: System maintains context for better responses

### Knowledge Base Issues
- **File Permissions**: Ensure server can write to `knowledge-base/` directory
- **JSON Format**: Training data is stored as individual JSON files per element
- **Domain Organization**: Data is organized by website domain for isolation

## 📊 Knowledge Base Structure

### In-Memory Database (server/database.js)
Components are stored in memory during runtime:

```javascript
{
  id: "comp_xyz",
  url: "example.com/page",
  selector: "#search-btn",
  xpath: "//button[@id='search-btn']",
  tag: "button",
  text: "Search",
  
  // From voice training
  purpose: "Search for products in catalog",
  keywords: ["search", "find", "lookup"],
  user_action: "click",
  training_transcript: "This is the search button...",
  
  trained: true,
  trained_at: "2025-10-03T10:30:00Z"
}
```

### Persistent Storage (knowledge-base/)
Training data is saved as individual JSON files organized by domain:

```
knowledge-base/
├── www.amazon.in/
│   ├── icp-touch-link-language.json
│   ├── nav-global-location-popover-link.json
│   └── twotabsearchtextbox.json
├── localhost:3000/
│   ├── footer_footer__2024_DemoShop_Bui_0.json
│   ├── shopNowBtn.json
│   └── productsGrid.json
└── [other-domains]/
```

### Element JSON Structure
```json
{
  "url": "https://www.amazon.in/",
  "timestamp": "2025-10-03T17:29:32.866Z",
  "elementId": "nav-global-location-popover-link",
  "transcription": "This is to update location.",
  "htmlInline": "<a id=\"nav-global-location-popover-link\" role=\"button\"...",
  "training": {
    "description": "This is to update location.",
    "trained_at": "2025-10-03T17:29:32.866Z"
  }
}
```

## 🎤 Voice Commands & Real Examples

### Training Mode Examples
```
"This is the search button, users click it to find items"
"This form field is for entering your email address"  
"This link takes you to the help documentation"
"This is the footer with copyright and contact information"
"This is to update location"
"Where I can change language"
```

### Production Mode Examples
**Successful Queries from Real Usage:**

```
User: "Where is the footer?"
AI Response: "I found the footer for you! It's located at the bottom of the page and typically contains copyright information and other useful links."
Element Found: footer_footer__2024_DemoShop_Bui_0

User: "How to change the language?"  
AI Response: "I found where you can change the language on this website! There's a specific section for it."
Element Found: icp-touch-link-language

User: "How to update location?"
AI Response: "You can update your location by using the location update feature on the site! I found the element that lets you do this."
Element Found: nav-global-location-popover-link
```

### Query Patterns That Work Well
- **Direct questions**: "Where is [element]?"
- **Action-oriented**: "How to [action]?"
- **Feature requests**: "Show me [functionality]"
- **Navigation help**: "Where can I [task]?"

## 🔐 Security Notes

- API keys are stored locally in .env (never commit this!)
- Extension only runs locally (not published to Chrome Store)
- WebSocket server only accepts localhost connections
- No data is sent to external servers except Deepgram and Azure

## 📈 Next Steps

1. **Test on Real Websites**: Try Wikipedia, GitHub, your company site
2. **Improve Accuracy**: Train more components, add synonyms
3. **Add Features**: 
   - Multi-step workflows
   - Screen recording
   - Export/import training data
4. **Optimize**: Cache LLM responses, reduce latency

## 🆘 Getting Help

Check server console and browser console (F12) for detailed errors.

Common issues:
- Port 8080 already in use → Change PORT in .env
- API rate limits → Wait or upgrade plan
- Microphone blocked → Check site permissions

## 📝 Development Tips

### Debugging Training
```javascript
// In content-script.js, add:
console.log('Crawled components:', components);
console.log('Current transcript:', transcript);
```

### Testing Without Voice
Temporarily modify to use text input:
```javascript
// In popup.js
const testQuery = "show me search button";
handleProductionQuery(testQuery);
```

### Viewing Database
```javascript
// In websocket-server.js
setInterval(() => {
  console.log('Database:', database.getAllComponents());
}, 5000);
```

## ⚡ Performance Tips

- Train 10-20 key components first (not everything)
- Use specific, unique keywords in descriptions
- Keep descriptions concise (1-2 sentences)
- Test on fast internet connection for Deepgram

## 🎯 Success Metrics & Validation

### ✅ Setup Validation Checklist

**Server Setup:**
- [ ] `npm start` shows "WebSocket server running on ws://localhost:8080"
- [ ] "Deepgram initialized" and "Azure OpenAI initialized" messages appear
- [ ] No error messages in server console

**Extension Installation:**
- [ ] Extension appears in Chrome toolbar
- [ ] Clicking extension shows popup with Training/Production modes
- [ ] No errors in browser console (F12)

**Training Mode Validation:**
- [ ] Page crawl finds 5+ elements on test website
- [ ] Voice recording shows live transcription
- [ ] Training counter increases as elements are described
- [ ] Server console shows "Training processed" messages
- [ ] Knowledge base files created in `knowledge-base/[domain]/`

**Production Mode Validation:**
- [ ] Voice queries show live transcription
- [ ] AI generates conversational responses
- [ ] Elements are highlighted with blue borders
- [ ] Page automatically scrolls to found elements
- [ ] Text-to-speech speaks the AI response
- [ ] Clean response displayed in production panel

### 🚀 Real-World Testing

**Test on Popular Websites:**
- Amazon.in (language/location features)
- GitHub (search, navigation)
- Wikipedia (search, references)
- Your company website

**Expected Performance:**
- **Voice Recognition**: < 2 seconds for transcription
- **AI Response**: < 3 seconds for element matching
- **Element Highlighting**: Instant visual feedback
- **TTS Playback**: Clear, natural speech output

### 📊 Usage Analytics

Monitor server console for:
```
🎤 Voice query: "Where is footer?"
🤖 Processing production query: "Where is footer?"
🔍 LLM Response: {...}
✅ Production response generated
🎯 Highlighted elements: 1
```

---

## 🚀 **Ready to Start?**

1. **Follow the Quick Start guide** above
2. **Test with the provided examples**
3. **Train on real websites** you use daily
4. **Ask natural questions** and watch the magic happen!

For questions or issues, check the comprehensive Troubleshooting section above.

**Happy voice-powered browsing!** 🎤✨