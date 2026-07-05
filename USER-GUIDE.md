# AI Product Assistant - User Guide

## 🚀 Quick Start Guide

The AI Product Assistant is a Chrome extension that learns websites through voice training and helps users navigate them using natural language queries.

## 📋 Prerequisites

Before you begin, ensure you have:
- ✅ Chrome browser (latest version)
- ✅ Microphone access enabled
- ✅ Node.js 18+ installed
- ✅ API keys for Deepgram and Azure OpenAI

## 🛠️ Installation & Setup

### Step 1: Install Dependencies
```bash
cd "AI prod demo ext"
npm install
```

### Step 2: Configure API Keys
1. Copy the environment template:
   ```bash
   cp .env.example .env
   ```

2. Edit `.env` file with your API keys:
   ```env
   DEEPGRAM_API_KEY=your_deepgram_key_here
   AZURE_OPENAI_ENDPOINT=https://your-resource.openai.azure.com/
   AZURE_OPENAI_API_KEY=your_azure_key_here
   AZURE_OPENAI_DEPLOYMENT=your_deployment_name
   PORT=8080
   ```

### Step 3: Start the Server
```bash
npm start
```
You should see:
```
✅ Deepgram initialized
✅ Azure OpenAI initialized
🚀 WebSocket server running on ws://localhost:8080
```

### Step 4: Load Chrome Extension
1. Open Chrome and navigate to `chrome://extensions/`
2. Enable **Developer mode** (toggle in top right)
3. Click **"Load unpacked"**
4. Select the `extension/` folder from this project
5. You should see "AI Product Assistant" extension loaded with a 🤖 icon

## 🎯 How to Use

### Training Mode: Teaching the AI

#### 1. Navigate to Any Website
- Open any website (e.g., the included `test-website/index.html`)
- Or try popular sites like Amazon, GitHub, Wikipedia

#### 2. Start Training
1. Click the 🤖 extension icon in Chrome toolbar
2. Click **"Training Mode"** button
3. Click **"1. Crawl Page"** - wait for it to scan elements
4. Click **"2. Start Voice Training"**

#### 3. Train Elements
1. **Hover** over any element you want to train
2. **Click** the element to start recording
3. **Speak clearly** to describe the element:
   - "This is the search button, users click here to find products"
   - "This is the login form, users enter their credentials here"
   - "This link takes you to the shopping cart"
4. The extension will process your description automatically

#### 4. Finish Training
- Click **"Finish Training"** when done
- You'll see the trained count increase in the popup

### Production Mode: Getting AI Help

#### 1. Activate Production Mode
1. Click the extension icon
2. Click **"Production Mode"**
3. Click **"Ask Question"** or press **Alt+A**

#### 2. Ask Natural Language Questions
Speak your query clearly:
- **"Show me the search button"**
- **"Where do I login?"**
- **"Find the submit button"**
- **"How do I add items to cart?"**
- **"Where is the navigation menu?"**

#### 3. Get Visual Guidance
- The AI will **highlight** the matching element
- You'll hear a **voice explanation**
- The element will have a **spotlight effect**

## 🎤 Voice Commands & Tips

### Training Mode Commands
| What to Say | Example |
|-------------|---------|
| Describe purpose | "This button submits the contact form" |
| Explain user action | "Users click here to search for products" |
| Mention context | "This field is for entering your email address" |
| Include keywords | "This is the shopping cart, basket, or checkout button" |

### Production Mode Queries
| Query Type | Examples |
|------------|----------|
| Find elements | "Show me the search box", "Find the login button" |
| Get help | "How do I checkout?", "Where do I create an account?" |
| Navigation | "Take me to the menu", "Show me the footer" |
| Actions | "How do I submit this form?", "Where do I upload files?" |

## 🔧 Troubleshooting

### Extension Not Working
**Problem**: Extension icon is grayed out or not responding
**Solutions**:
- Refresh the webpage
- Check if server is running (`npm start`)
- Reload extension in `chrome://extensions/`
- Check browser console (F12) for errors

### Server Connection Issues
**Problem**: "Server: Disconnected" in popup
**Solutions**:
- Ensure server is running on port 8080
- Check `.env` file exists and has correct values
- Verify no firewall blocking localhost:8080
- Try restarting the server

### Voice Not Recording
**Problem**: No speech detected or microphone not working
**Solutions**:
- Allow microphone permission when prompted
- Check Chrome settings: `chrome://settings/content/microphone`
- Test microphone in other applications
- Try speaking louder and clearer
- Check for background noise

### AI Not Responding
**Problem**: Queries not finding elements or giving errors
**Solutions**:
- Verify API keys are correct in `.env`
- Check Deepgram account has credits remaining
- Ensure Azure OpenAI deployment is active
- Try training more elements first
- Use simpler, clearer language

### Elements Not Found
**Problem**: "No matching element found" responses
**Solutions**:
- Train more elements on the current page
- Use keywords that match your training descriptions
- Try different phrasings of your query
- Re-train elements if page structure changed

## 📊 Understanding the Interface

### Extension Popup
- **🟢 Connected**: Server is running and accessible
- **🔴 Offline**: Server is not reachable
- **Components Found**: Number of elements detected on page
- **Trained**: Number of elements with voice descriptions

### Visual Indicators
- **🎓 Training Mode**: Orange indicator in top-right of page
- **🤖 Production Mode**: Blue indicator in top-right of page
- **🎤 Recording**: Pulsing red indicator when listening
- **✨ Element Highlight**: Green border around found elements

## 🎯 Best Practices

### Effective Training
1. **Be Specific**: Describe exactly what the element does
2. **Use Keywords**: Include terms users might search for
3. **Mention Context**: Explain when/why users would use it
4. **Keep it Natural**: Use conversational language
5. **Train Key Elements**: Focus on important interactive elements

### Better Queries
1. **Speak Clearly**: Avoid background noise
2. **Use Simple Language**: Natural, conversational phrases
3. **Be Specific**: "login button" vs "button"
4. **Try Variations**: If not found, rephrase your question
5. **Match Training**: Use similar terms to your training descriptions

## 🔒 Privacy & Security

### Data Handling
- **Local Processing**: Most data stays on your machine
- **Voice Data**: Sent to Deepgram for transcription only
- **AI Processing**: Queries sent to Azure OpenAI for matching
- **No Storage**: No permanent data collection or storage
- **API Keys**: Stored locally in `.env` file only

### Permissions
- **Microphone**: Required for voice input
- **Active Tab**: To interact with current webpage
- **Storage**: For extension settings only
- **All URLs**: To work on any website

## 🚀 Advanced Usage

### Keyboard Shortcuts
- **Alt + A**: Quick voice activation in production mode
- **Escape**: Cancel current recording
- **F12**: Open browser console for debugging

### Multiple Websites
- Train different websites separately
- Each site maintains its own component database
- Switch between sites seamlessly
- Training data is URL-specific

### Batch Training
1. Open multiple tabs with similar sites
2. Train common elements (search, login, etc.)
3. Use consistent descriptions across sites
4. Build a comprehensive knowledge base

## 📈 Tips for Success

### Getting Started
1. **Start Simple**: Begin with the test website
2. **Train Basics**: Search, login, navigation elements first
3. **Test Immediately**: Try production mode after each training session
4. **Iterate**: Refine descriptions based on query results

### Scaling Up
1. **Train Real Sites**: Move to actual websites you use
2. **Build Vocabulary**: Use varied but consistent terminology
3. **Share Patterns**: Train similar elements across different sites
4. **Document**: Keep notes on effective training phrases

## 🆘 Getting Help

### Debug Information
Check these locations for detailed error information:
- **Browser Console**: F12 → Console tab
- **Server Logs**: Terminal where `npm start` is running
- **Extension Console**: `chrome://extensions/` → Extension details → Inspect views

### Common Error Messages
| Error | Meaning | Solution |
|-------|---------|----------|
| "WebSocket connection failed" | Server not running | Start server with `npm start` |
| "No speech detected" | Microphone issue | Check permissions and speak louder |
| "API rate limit exceeded" | Too many requests | Wait or upgrade API plan |
| "Element not found" | No matching training | Train more elements or rephrase query |

### Support Resources
- Check server console for detailed error messages
- Verify all API keys are correctly configured
- Test with the included demo website first
- Ensure microphone permissions are granted

---

## 🎉 You're Ready!

Start with the demo website (`test-website/index.html`), train a few elements, then try asking questions. The AI will learn your website and help users navigate it naturally!

**Happy training! 🚀**
