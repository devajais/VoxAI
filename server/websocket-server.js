// AI Product Assistant - WebSocket Server
// Handles real-time communication, speech processing, and AI responses

const WebSocket = require('ws');
const express = require('express');
const http = require('http');
const { createClient, LiveTranscriptionEvents } = require('@deepgram/sdk');
// OpenAI integration is handled in LLMProcessor
const Database = require('./database');
const LLMProcessor = require('./llm-processor');
const KnowledgeBase = require('./knowledge-base');
require('dotenv').config();

class AIAssistantServer {
  constructor() {
    this.port = process.env.PORT || 8080;
    this.clients = new Map();
    this.connections = new Map(); // Store connection info per client
    this.database = new Database();
    this.llmProcessor = new LLMProcessor();
    this.knowledgeBase = new KnowledgeBase();
    this.deepgram = null;
    this.liveConnections = new Map(); // Store live connections per client
    
    this.init();
  }

  async init() {
    try {
      // Initialize Deepgram
      if (process.env.DEEPGRAM_API_KEY) {
        this.deepgram = createClient(process.env.DEEPGRAM_API_KEY);
        console.log('✅ Deepgram initialized');
      } else {
        console.warn('⚠️  Deepgram API key not found - voice features disabled');
      }

      // Initialize LLM processor
      await this.llmProcessor.init();

      // Setup server
      this.setupServer();
      
      console.log(`🚀 WebSocket server running on ws://localhost:${this.port}`);
      console.log('📊 Server ready for training and production modes');
      
    } catch (error) {
      console.error('❌ Server initialization failed:', error);
      process.exit(1);
    }
  }

  setupServer() {
    // Create Express app for health checks
    const app = express();
    app.use(express.json());
    
    // Health check endpoint
    app.get('/health', (req, res) => {
      res.json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        clients: this.clients.size,
        components: this.database.getComponentCount()
      });
    });

    // Create HTTP server
    const server = http.createServer(app);
    
    // Create WebSocket server
    this.wss = new WebSocket.Server({ server });
    
    // Handle WebSocket connections
    this.wss.on('connection', (ws, req) => {
      this.handleConnection(ws, req);
    });

    // Start server
    server.listen(this.port, () => {
      console.log(`🌐 HTTP server listening on http://localhost:${this.port}`);
    });
  }

  handleConnection(ws, req) {
    const clientId = this.generateClientId();
    const clientInfo = {
      id: clientId,
      ws: ws,
      url: null,
      mode: null,
      connectedAt: new Date().toISOString()
    };
    
    this.clients.set(clientId, clientInfo);
    
    // Initialize connection info for conversation context
    this.connections.set(clientId, {
      conversationContext: []
    });
    
    console.log(`🔗 Client connected: ${clientId} (${this.clients.size} total)`);

    // Send welcome message
    this.sendMessage(ws, {
      type: 'connected',
      clientId: clientId,
      serverTime: new Date().toISOString()
    });

    // Handle messages
    ws.on('message', async (data) => {
      try {
        const message = JSON.parse(data.toString());
        await this.handleMessage(clientId, message);
      } catch (error) {
        console.error('Error parsing message:', error);
        this.sendError(ws, 'Invalid message format');
      }
    });

    // Handle disconnection
    ws.on('close', () => {
      // Clean up live connection if exists
      const connectionInfo = this.liveConnections.get(clientId);
      if (connectionInfo) {
        connectionInfo.connection.finish();
        this.liveConnections.delete(clientId);
        console.log(`🔌 Cleaned up live connection for ${clientId}`);
      }
      
      this.clients.delete(clientId);
      this.connections.delete(clientId);
      console.log(`❌ Client disconnected: ${clientId} (${this.clients.size} remaining)`);
    });

    // Handle errors
    ws.on('error', (error) => {
      console.error(`WebSocket error for client ${clientId}:`, error);
    });
  }

  async handleMessage(clientId, message) {
    const client = this.clients.get(clientId);
    if (!client) return;

    console.log(`📨 Message from ${clientId}:`, message.type);

    try {
      switch (message.type) {
        case 'crawl_complete':
          await this.handleCrawlComplete(client, message);
          break;

        case 'training_data':
          await this.handleTrainingData(client, message);
          break;

        case 'realtime_audio':
          await this.handleRealtimeAudio(client, message);
          break;

        case 'production_audio':
          await this.handleProductionAudio(client, message);
          break;

        case 'structured_training_data':
          await this.handleStructuredTrainingData(client, message);
          break;

        case 'voice_query':
          await this.handleVoiceQuery(client, message);
          break;

        case 'text_query':
          await this.handleTextQuery(client, message);
          break;

        case 'production_query':
          await this.handleProductionQuery(client, message);
          break;

        case 'set_mode':
          this.handleSetMode(client, message);
          break;

        default:
          console.warn(`Unknown message type: ${message.type}`);
          this.sendError(client.ws, `Unknown message type: ${message.type}`);
      }
    } catch (error) {
      console.error(`Error handling ${message.type}:`, error);
      this.sendError(client.ws, `Error processing ${message.type}: ${error.message}`);
    }
  }

  async handleCrawlComplete(client, message) {
    const { url, components } = message;
    client.url = url;
    
    // Store components in database
    for (const component of components) {
      this.database.addComponent(component);
    }
    
    console.log(`🔍 Crawled ${components.length} components for ${url}`);
    
    this.sendMessage(client.ws, {
      type: 'crawl_processed',
      componentsCount: components.length,
      url: url
    });
  }

  async handleTrainingData(client, message) {
    try {
      const { component, audio } = message;
      
      if (!component || !audio) {
        this.sendError(client.ws, 'Missing component or audio data');
        return;
      }

      console.log(`📨 Processing training data for component: ${component.id}`);

      // Convert base64 audio to buffer
      const audioBuffer = Buffer.from(audio, 'base64');

      // Use streaming transcription for real-time feedback
      const connection = this.deepgram.listen.live({
        model: 'nova-2',
        language: 'en',
        smart_format: true,
        punctuate: true,
        interim_results: true
      });

      let finalTranscript = '';
      
      connection.on('open', () => {
        console.log('🔗 Deepgram streaming connection opened');
        // Send the audio data
        connection.send(audioBuffer);
        connection.finish();
      });

      connection.on('Results', (data) => {
        const transcript = data.channel?.alternatives?.[0]?.transcript;
        if (transcript && transcript.trim()) {
          if (data.is_final) {
            finalTranscript += transcript + ' ';
            console.log(`🎤 Final transcript: "${transcript}"`);
          } else {
            // Send interim results for real-time display
            this.sendMessage(client.ws, {
              type: 'transcription_interim',
              text: transcript,
              is_final: false
            });
          }
        }
      });

      connection.on('close', async () => {
        console.log('🔒 Deepgram streaming connection closed');
        
        if (!finalTranscript.trim()) {
          this.sendError(client.ws, 'No speech detected in audio');
          return;
        }

        // Send final transcription with component details
        const transcriptionData = {
          transcription: finalTranscript.trim(),
          component: {
            id: component.id,
            selector: component.selector,
            tag: component.tag,
            className: component.className,
            text: component.text,
            type: component.type,
            position: component.position,
            url: component.url
          },
          timestamp: new Date().toISOString()
        };

        this.sendMessage(client.ws, {
          type: 'transcription',
          data: transcriptionData
        });

        // Process with LLM using the new structured format
        const result = await this.llmProcessor.processTrainingTranscript(
          finalTranscript.trim(),
          component,
          client.ws
        );

        // Save to knowledge base if successful
        if (result && result.found) {
          const trainingData = {
            ...component,
            transcription: finalTranscript.trim(),
            description: finalTranscript.trim()
          };
          
          await this.knowledgeBase.saveTrainingData(component.url, trainingData);
          console.log(`💾 Saved training data to knowledge base for ${component.url}`);
        }
      });

      connection.on('error', (error) => {
        console.error('Deepgram streaming error:', error);
        this.sendError(client.ws, `Transcription failed: ${error.message}`);
      });

    } catch (error) {
      console.error('Error processing training data:', error);
      this.sendError(client.ws, `Training failed: ${error.message}`);
    }
  }

  async handleVoiceQuery(client, message) {
    const { audio, url, timestamp } = message;
    
    if (!this.deepgram) {
      this.sendError(client.ws, 'Speech-to-text service not available');
      return;
    }

    try {
      // Convert base64 audio to buffer
      const audioBuffer = Buffer.from(audio, 'base64');
      
      // Use streaming transcription for production mode too
      const connection = this.deepgram.listen.live({
        model: 'nova-2',
        language: 'en',
        smart_format: true,
        punctuate: true,
        interim_results: true
      });

      let finalQuery = '';
      
      connection.on('open', () => {
        console.log('🔗 Deepgram production streaming opened');
        connection.send(audioBuffer);
        connection.finish();
      });

      connection.on('Results', (data) => {
        const transcript = data.channel?.alternatives?.[0]?.transcript;
        if (transcript && transcript.trim()) {
          if (data.is_final) {
            finalQuery += transcript + ' ';
            console.log(`🎤 Final query: "${transcript}"`);
          } else {
            // Send interim results for real-time display
            this.sendMessage(client.ws, {
              type: 'query_transcription_interim',
              text: transcript,
              is_final: false
            });
          }
        }
      });

      connection.on('close', async () => {
        console.log('🔒 Deepgram production streaming closed');
        
        if (!finalQuery.trim()) {
          this.sendError(client.ws, 'No speech detected in query');
          return;
        }

        console.log(`🎤 Voice query: "${finalQuery.trim()}"`);

        // Send final transcription with structured format
        const queryData = {
          transcription: finalQuery.trim(),
          query: finalQuery.trim(),
          url: url,
          timestamp: new Date().toISOString(),
          components: this.database.getComponentsByUrl(url).map(comp => ({
            id: comp.id,
            selector: comp.selector,
            tag: comp.tag,
            className: comp.className,
            text: comp.text,
            type: comp.type,
            position: comp.position
          }))
        };

        this.sendMessage(client.ws, {
          type: 'query_transcription',
          data: queryData
        });

        // Process the query using knowledge base
        await this.processQueryWithKnowledge(client, finalQuery.trim(), url);
      });

      connection.on('error', (error) => {
        console.error('Deepgram production streaming error:', error);
        this.sendError(client.ws, `Voice query failed: ${error.message}`);
      });

    } catch (error) {
      console.error('Error processing voice query:', error);
      this.sendError(client.ws, `Voice query failed: ${error.message}`);
    }
  }

  async handleRealtimeAudio(client, message) {
    try {
      const { audio } = message;
      
      if (!this.deepgram) {
        console.error('Deepgram not initialized');
        return;
      }

      console.log('🎤 Processing realtime audio chunk');

      // Convert base64 audio to buffer
      const audioBuffer = Buffer.from(audio, 'base64');
      console.log(`📊 Audio buffer size: ${audioBuffer.length} bytes`);

      // Get or create live connection for this client
      let connectionInfo = this.liveConnections.get(client.id);
      
      if (!connectionInfo) {
        console.log('🔗 Creating new Deepgram live connection');
        
        // Create live transcription connection
        const liveConnection = this.deepgram.listen.live({
          model: 'nova-2',
          language: 'en-US',
          smart_format: true,
          punctuate: true,
          interim_results: true,
          endpointing: 300,
          utterance_end_ms: 1000,
          vad_events: true
        });

        connectionInfo = {
          connection: liveConnection,
          isReady: false,
          pendingAudio: []
        };

        // Set up event listeners
        liveConnection.on(LiveTranscriptionEvents.Open, () => {
          console.log('🎙️ Deepgram live connection opened');
          connectionInfo.isReady = true;
          
          // Send any pending audio chunks
          if (connectionInfo.pendingAudio.length > 0) {
            console.log(`📤 Sending ${connectionInfo.pendingAudio.length} pending audio chunks`);
            connectionInfo.pendingAudio.forEach(buffer => {
              liveConnection.send(buffer);
            });
            connectionInfo.pendingAudio = [];
          }
        });

        liveConnection.on(LiveTranscriptionEvents.Transcript, (data) => {
          const transcript = data.channel?.alternatives?.[0]?.transcript;
          const isFinal = data.is_final;
          
          if (transcript && transcript.trim()) {
            console.log(`📝 Live transcript (${isFinal ? 'final' : 'interim'}): "${transcript}"`);
            
            this.sendMessage(client.ws, {
              type: 'realtime_transcription',
              text: transcript,
              is_final: isFinal
            });
          }
        });

        liveConnection.on(LiveTranscriptionEvents.UtteranceEnd, (data) => {
          const transcript = data.channel?.alternatives?.[0]?.transcript;
          if (transcript && transcript.trim()) {
            console.log(`🎯 Utterance end: "${transcript}"`);
            this.sendMessage(client.ws, {
              type: 'utterance_end',
              text: transcript
            });
          }
        });

        liveConnection.on(LiveTranscriptionEvents.Error, (error) => {
          console.error('Deepgram live transcription error:', error);
          this.sendMessage(client.ws, {
            type: 'transcription_error',
            error: error.message
          });
        });

        liveConnection.on(LiveTranscriptionEvents.Close, () => {
          console.log('🔌 Deepgram live connection closed');
          this.liveConnections.delete(client.id);
        });

        this.liveConnections.set(client.id, connectionInfo);
      }

      // Send audio buffer to live connection or queue it
      if (connectionInfo.isReady && connectionInfo.connection.getReadyState() === 1) {
        connectionInfo.connection.send(audioBuffer);
      } else {
        console.log('⏳ Queueing audio chunk - connection not ready');
        connectionInfo.pendingAudio.push(audioBuffer);
        
        // Limit pending audio to prevent memory issues
        if (connectionInfo.pendingAudio.length > 10) {
          connectionInfo.pendingAudio.shift(); // Remove oldest
        }
      }

    } catch (error) {
      console.error('Error processing realtime audio:', error);
      
      // Send error back to client for debugging
      this.sendMessage(client.ws, {
        type: 'transcription_error',
        error: error.message
      });
    }
  }

  async handleProductionAudio(client, message) {
    try {
      const { audio, url } = message;
      
      if (!this.deepgram) {
        console.error('Deepgram not initialized');
        return;
      }

      console.log('🎙️ Processing production audio chunk');

      // Convert base64 audio to buffer
      const audioBuffer = Buffer.from(audio, 'base64');
      console.log(`📊 Production audio buffer size: ${audioBuffer.length} bytes`);

      // Get or create live connection for this client (production mode)
      let connectionInfo = this.liveConnections.get(`${client.id}_production`);
      
      if (!connectionInfo) {
        console.log('🔗 Creating new Deepgram production connection');
        
        // Create live transcription connection for production
        const liveConnection = this.deepgram.listen.live({
          model: 'nova-2',
          language: 'en-US',
          smart_format: true,
          punctuate: true,
          interim_results: true,
          endpointing: 1000,
          utterance_end_ms: 1500,
          vad_events: true
        });

        connectionInfo = {
          connection: liveConnection,
          isReady: false,
          pendingAudio: [],
          conversationContext: [],
          currentUrl: url,
          currentTranscript: '',
          pauseTimeout: null
        };

        // Set up event listeners for production mode
        liveConnection.on(LiveTranscriptionEvents.Open, () => {
          console.log('🎙️ Deepgram production connection opened');
          connectionInfo.isReady = true;
          
          // Send any pending audio chunks
          if (connectionInfo.pendingAudio.length > 0) {
            console.log(`📤 Sending ${connectionInfo.pendingAudio.length} pending production audio chunks`);
            connectionInfo.pendingAudio.forEach(buffer => {
              liveConnection.send(buffer);
            });
            connectionInfo.pendingAudio = [];
          }
        });

        liveConnection.on(LiveTranscriptionEvents.Transcript, (data) => {
          const transcript = data.channel?.alternatives?.[0]?.transcript;
          const isFinal = data.is_final;
          
          if (transcript && transcript.trim()) {
            console.log(`📝 Production transcript (${isFinal ? 'final' : 'interim'}): "${transcript}"`);
            
            // Send live transcript to client
            this.sendMessage(client.ws, {
              type: 'production_transcription',
              text: transcript,
              is_final: isFinal
            });

            // For production mode, accumulate transcript and use pause detection
            if (isFinal) {
              connectionInfo.currentTranscript = (connectionInfo.currentTranscript || '') + ' ' + transcript;
              
              // Clear existing timeout
              if (connectionInfo.pauseTimeout) {
                clearTimeout(connectionInfo.pauseTimeout);
              }
              
              // Set pause detection timeout (2.5 seconds)
              connectionInfo.pauseTimeout = setTimeout(() => {
                const fullQuery = connectionInfo.currentTranscript.trim();
                if (fullQuery) {
                  console.log(`🎤 Processing complete query after pause: "${fullQuery}"`);
                  this.processProductionQuery(client, fullQuery, url, connectionInfo);
                  connectionInfo.currentTranscript = ''; // Reset
                }
              }, 2500);
            }
          }
        });

        liveConnection.on(LiveTranscriptionEvents.UtteranceEnd, async (data) => {
          const transcript = data.channel?.alternatives?.[0]?.transcript;
          if (transcript && transcript.trim()) {
            console.log(`🎯 Production utterance end: "${transcript}"`);
            // Don't process here - let pause detection handle it
          }
        });

        liveConnection.on(LiveTranscriptionEvents.Error, (error) => {
          console.error('Deepgram production transcription error:', error);
          this.sendMessage(client.ws, {
            type: 'production_error',
            error: error.message
          });
        });

        liveConnection.on(LiveTranscriptionEvents.Close, () => {
          console.log('🔌 Deepgram production connection closed');
          
          // Clear any pending timeout
          if (connectionInfo.pauseTimeout) {
            clearTimeout(connectionInfo.pauseTimeout);
          }
          
          this.liveConnections.delete(`${client.id}_production`);
        });

        this.liveConnections.set(`${client.id}_production`, connectionInfo);
      }

      // Update current URL if changed
      if (connectionInfo.currentUrl !== url) {
        connectionInfo.currentUrl = url;
      }

      // Send audio buffer to live connection or queue it
      if (connectionInfo.isReady && connectionInfo.connection.getReadyState() === 1) {
        connectionInfo.connection.send(audioBuffer);
      } else {
        console.log('⏳ Queueing production audio chunk - connection not ready');
        connectionInfo.pendingAudio.push(audioBuffer);
        
        // Limit pending audio to prevent memory issues
        if (connectionInfo.pendingAudio.length > 10) {
          connectionInfo.pendingAudio.shift(); // Remove oldest
        }
      }

    } catch (error) {
      console.error('Error processing production audio:', error);
      
      // Send error back to client for debugging
      this.sendMessage(client.ws, {
        type: 'production_error',
        error: error.message
      });
    }
  }

  async processProductionQuery(client, query, url, connectionInfo) {
    try {
      console.log(`🤖 Processing production query: "${query}"`);
      
      // Load knowledge base for this website
      const knowledgeData = await this.knowledgeBase.loadWebsiteData(url);
      
      console.log(`📋 Knowledge data keys: ${Object.keys(knowledgeData)}`);
      console.log(`🔍 Query: "${query}" - Looking for semantic matches...`);
      
      if (!knowledgeData || Object.keys(knowledgeData).length === 0) {
        console.log('⚠️ No training data found for this website');
        this.sendMessage(client.ws, {
          type: 'production_response',
          query: query,
          answer: "I don't have any training data for this website yet. Please train me first by describing elements in training mode.",
          highlighted_elements: [],
          conversation_context: connectionInfo.conversationContext
        });
        return;
      }

      // Add query to conversation context
      connectionInfo.conversationContext.push({
        type: 'user_query',
        text: query,
        timestamp: new Date().toISOString()
      });

      // Keep only last 10 conversation items for context
      if (connectionInfo.conversationContext.length > 10) {
        connectionInfo.conversationContext = connectionInfo.conversationContext.slice(-10);
      }

      // Process with LLM
      const response = await this.llmProcessor.processProductionQuery(
        query, 
        knowledgeData, 
        connectionInfo.conversationContext
      );

      console.log(`🔍 LLM Response:`, JSON.stringify(response, null, 2));

      // Add response to conversation context
      connectionInfo.conversationContext.push({
        type: 'assistant_response',
        text: response.answer,
        highlighted_elements: response.highlighted_elements,
        timestamp: new Date().toISOString()
      });

      console.log(`✅ Production response generated: "${response.answer}"`);
      console.log(`🎯 Highlighted elements: ${response.highlighted_elements.length}`);

      // Send structured response to client
      this.sendMessage(client.ws, {
        type: 'production_response',
        query: query,
        answer: response.answer,
        highlighted_elements: response.highlighted_elements || [],
        conversation_context: connectionInfo.conversationContext.slice(-5), // Send last 5 for UI
        show_frame: true, // Signal to show response frame
        auto_execute: response.highlighted_elements && response.highlighted_elements.length > 0 // Auto-execute if elements found
      });

    } catch (error) {
      console.error('Error processing production query:', error);
      this.sendMessage(client.ws, {
        type: 'production_error',
        error: `Failed to process query: ${error.message}`
      });
    }
  }

  async handleStructuredTrainingData(client, message) {
    try {
      const { data, url } = message;
      
      console.log(`📊 Processing structured training data for ${url}`);
      console.log('Raw data structure:', JSON.stringify(data, null, 2));
      
      // Create complete JSON structure before saving
      const completeStructure = {
        url: url,
        timestamp: new Date().toISOString(),
        website: this.getWebsiteName(url),
        elements: {}
      };
      
      // Build complete structure with all element details
      for (const [elementId, [transcription, htmlInline]] of Object.entries(data)) {
        completeStructure.elements[elementId] = {
          transcription: transcription,
          htmlInline: htmlInline,
          elementId: elementId,
          trained_at: new Date().toISOString()
        };
      }
      
      console.log('📋 Complete JSON structure before saving:');
      console.log(JSON.stringify(completeStructure, null, 2));
      
      // Save to website-specific knowledge base
      for (const [elementId, [transcription, htmlInline]] of Object.entries(data)) {
        const trainingItem = {
          elementId: elementId,
          transcription: transcription,
          htmlInline: htmlInline,
          url: url,
          timestamp: new Date().toISOString()
        };
        
        await this.knowledgeBase.saveTrainingData(url, trainingItem);
      }
      
      // Send success response with complete structure
      this.sendMessage(client.ws, {
        type: 'structured_training_processed',
        elementsCount: Object.keys(data).length,
        data: data,
        completeStructure: completeStructure
      });
      
      console.log(`✅ Saved ${Object.keys(data).length} training items to knowledge base`);
      
    } catch (error) {
      console.error('Error processing structured training data:', error);
      this.sendError(client.ws, `Structured training failed: ${error.message}`);
    }
  }

  getWebsiteName(url) {
    try {
      const urlObj = new URL(url);
      return urlObj.hostname || 'localhost';
    } catch {
      return 'unknown-website';
    }
  }

  async handleTextQuery(client, message) {
    const { query, url } = message;
    console.log(`💬 Text query: "${query}"`);
    
    await this.processQueryWithKnowledge(client, query, url || client.url);
  }

  async handleProductionQuery(client, message) {
    const { query, url } = message;
    console.log(`🤖 Processing production query: "${query}"`);
    
    // Load knowledge base for this website
    const knowledgeData = await this.knowledgeBase.loadWebsiteData(url);
    
    console.log(`📋 Knowledge data keys: ${Object.keys(knowledgeData)}`);
    console.log(`🔍 Query: "${query}" - Looking for semantic matches...`);
    
    if (!knowledgeData || Object.keys(knowledgeData).length === 0) {
      console.log('⚠️ No training data found for this website');
      this.sendMessage(client.ws, {
        type: 'element_not_found',
        query: query,
        message: "I don't have any training data for this website yet. Please train me first by describing elements in training mode."
      });
      return;
    }

    // Get connection info for conversation context
    const connectionInfo = this.connections.get(client.id);
    if (!connectionInfo) {
      console.error('❌ Connection info not found for client:', client.id);
      return;
    }

    // Add user query to conversation context
    connectionInfo.conversationContext.push({
      type: 'user_query',
      text: query,
      timestamp: new Date().toISOString()
    });

    // Keep only last 10 conversation items
    if (connectionInfo.conversationContext.length > 10) {
      connectionInfo.conversationContext = connectionInfo.conversationContext.slice(-10);
    }

    try {
      // Process with LLM using Azure OpenAI directly
      const semanticMapping = {};
      Object.entries(knowledgeData).forEach(([elementId, data]) => {
        semanticMapping[elementId] = data.transcription;
      });

      const prompt = `You are a friendly and helpful website assistant AI. Your job is to help users navigate and understand this website by finding the elements they're looking for.

User Query: "${query}"

Available Website Elements (element_id -> user description):
${JSON.stringify(semanticMapping, null, 2)}

Instructions:
1. Act as a conversational website helper - be friendly, helpful, and natural
2. Find the most relevant element(s) that match the user's query based on semantic meaning
3. Provide clear, conversational explanations
4. Give actionable guidance on what the user should do next

Examples of good responses:
- For "footer": "I found the footer at the bottom of the page! It contains copyright information and links."
- For "login": "I can help you log in! I found the login form where you can enter your email and password."
- For "search": "Here's the search functionality! You can use this to find what you're looking for on the site."

Return JSON with this exact structure:
{
  "answer": "Friendly, conversational response explaining what was found and how it helps the user",
  "highlighted_elements": [
    {
      "element_id": "exact_element_id_from_mapping",
      "reason": "Clear explanation of why this element matches the query",
      "action": "Specific instruction on what the user should do (e.g., 'Click here to log in', 'Scroll down to view the footer', 'Type your search query here')"
    }
  ]
}

If no elements match, provide a helpful response suggesting alternatives or asking for clarification.`;

      const response = await this.llmProcessor.client.chat.completions.create({
        model: 'gpt-4',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.1
      });

      const rawResponse = response.choices[0].message.content;
      console.log(`🔍 Raw LLM Response:`, rawResponse);
      
      // Clean the response by removing markdown code blocks
      const cleanedResponse = rawResponse.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      console.log(`🧹 Cleaned Response:`, cleanedResponse);
      
      const llmResponse = JSON.parse(cleanedResponse);
      console.log(`🔍 Parsed LLM Response:`, JSON.stringify(llmResponse, null, 2));

      // Add response to conversation context
      connectionInfo.conversationContext.push({
        type: 'assistant_response',
        text: llmResponse.answer,
        highlighted_elements: llmResponse.highlighted_elements,
        timestamp: new Date().toISOString()
      });

      console.log(`✅ Production response generated: "${llmResponse.answer}"`);
      console.log(`🎯 Highlighted elements: ${llmResponse.highlighted_elements.length}`);

      // Send production response with highlighted elements
      this.sendMessage(client.ws, {
        type: 'production_response',
        query: query,
        answer: llmResponse.answer,
        highlighted_elements: llmResponse.highlighted_elements || [],
        conversation_context: connectionInfo.conversationContext.slice(-5), // Send last 5 for UI
        show_frame: true, // Signal to show response frame
        auto_execute: llmResponse.highlighted_elements && llmResponse.highlighted_elements.length > 0 // Auto-execute if elements found
      });

      if (llmResponse.highlighted_elements && llmResponse.highlighted_elements.length > 0) {
        console.log(`✅ Found ${llmResponse.highlighted_elements.length} matching elements`);
      } else {
        console.log('💬 Provided conversational response without specific elements');
      }
    } catch (error) {
      console.error('❌ Error processing production query:', error);
      this.sendMessage(client.ws, {
        type: 'element_not_found',
        query: query,
        message: "Sorry, I encountered an error while processing your query."
      });
    }
  }

  async processQueryWithKnowledge(client, query, url) {
    try {
      // Generate prompt using knowledge base
      const prompt = await this.knowledgeBase.generateProductionPrompt(url, query);
      
      // Get current page components
      const components = this.database.getComponentsByUrl(url);
      
      if (components.length === 0) {
        this.sendMessage(client.ws, {
          type: 'element_not_found',
          query: query,
          reason: 'No components found for this page. Please crawl the page first.'
        });
        return;
      }

      // Use LLM to find matching element with knowledge base context
      const response = await this.llmProcessor.openai.chat.completions.create({
        model: 'gpt-4',
        messages: [
          {
            role: 'system',
            content: 'You are an AI assistant that helps users find elements on web pages based on their training data. Always respond with valid JSON.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.2,
        max_tokens: 300
      });

      let result = response.choices[0]?.message?.content;
      if (!result) {
        throw new Error('No response from LLM');
      }

      // Clean up the response
      result = result.replace(/```json\s*/g, '').replace(/```\s*/g, '').replace(/`/g, '').trim();
      
      const jsonMatch = result.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        result = jsonMatch[0];
      }

      let matchResult;
      try {
        matchResult = JSON.parse(result);
      } catch (parseError) {
        console.error('JSON parse error in production query:', parseError);
        matchResult = {
          found: false,
          reason: 'Failed to parse AI response',
          query: query
        };
      }

      if (matchResult.found && matchResult.component_id) {
        const component = components.find(c => c.id === matchResult.component_id);
        if (component) {
          this.sendMessage(client.ws, {
            type: 'element_found',
            component: component,
            explanation: matchResult.explanation || 'Element found based on training data',
            confidence: matchResult.confidence || 0.8,
            query: query
          });
          console.log(`🎯 Found element for query: "${query}" -> ${component.selector}`);
        } else {
          this.sendMessage(client.ws, {
            type: 'element_not_found',
            query: query,
            reason: 'Component ID not found in current page data'
          });
        }
      } else {
        this.sendMessage(client.ws, {
          type: 'element_not_found',
          query: query,
          reason: matchResult.reason || 'No matching element found in training data'
        });
        console.log(`❌ No element found for query: "${query}"`);
      }

    } catch (error) {
      console.error('Error processing query with knowledge:', error);
      this.sendError(client.ws, `Query processing failed: ${error.message}`);
    }
  }

  handleSetMode(client, message) {
    const { mode } = message;
    client.mode = mode;
    
    console.log(`🔄 Client ${client.id} switched to ${mode} mode`);
    
    this.sendMessage(client.ws, {
      type: 'mode_changed',
      mode: mode
    });
  }

  sendMessage(ws, message) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }

  sendError(ws, errorMessage) {
    this.sendMessage(ws, {
      type: 'error',
      message: errorMessage,
      timestamp: new Date().toISOString()
    });
  }

  generateClientId() {
    return 'client_' + Math.random().toString(36).substr(2, 9);
  }

  // Graceful shutdown
  shutdown() {
    console.log('🛑 Shutting down server...');
    
    // Close all client connections
    this.clients.forEach((client) => {
      client.ws.close();
    });
    
    // Close WebSocket server
    this.wss.close(() => {
      console.log('✅ Server shutdown complete');
      process.exit(0);
    });
  }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  if (global.server) {
    global.server.shutdown();
  } else {
    process.exit(0);
  }
});

process.on('SIGTERM', () => {
  if (global.server) {
    global.server.shutdown();
  } else {
    process.exit(0);
  }
});

// Start server
const server = new AIAssistantServer();
global.server = server;
