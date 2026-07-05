// AI Product Assistant - LLM Processor
// Handles OpenAI integration for intelligent processing

const OpenAI = require('openai');

class LLMProcessor {
  constructor() {
    this.client = null;
    this.deploymentName = process.env.AZURE_OPENAI_DEPLOYMENT;
    this.isInitialized = false;
  }

  async init() {
    try {
      if (!process.env.AZURE_OPENAI_ENDPOINT || !process.env.AZURE_OPENAI_API_KEY) {
        console.warn('⚠️  Azure OpenAI credentials not found - AI features limited');
        return;
      }

      this.client = new OpenAI({
        apiKey: process.env.AZURE_OPENAI_API_KEY,
        baseURL: `${process.env.AZURE_OPENAI_ENDPOINT}/openai/deployments/${this.deploymentName}`,
        defaultQuery: { 'api-version': '2024-12-01-preview' },
        defaultHeaders: {
          'api-key': process.env.AZURE_OPENAI_API_KEY,
        },
      });

      this.isInitialized = true;
      console.log('✅ Azure OpenAI initialized');
      
    } catch (error) {
      console.error('❌ Failed to initialize Azure OpenAI:', error);
      throw error;
    }
  }

  async processTrainingTranscript(transcript, component) {
    if (!this.isInitialized) {
      return this.fallbackTrainingProcessing(transcript, component);
    }

    try {
      const prompt = this.buildTrainingPrompt(transcript, component);
      
      const response = await this.client.chat.completions.create({
        model: this.deploymentName,
        messages: [
          {
            role: 'system',
            content: 'You are an AI assistant that analyzes user descriptions of web elements to extract structured training data. Always respond with valid JSON.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.3,
        max_tokens: 500,
        top_p: 0.9
      });

      const result = response.choices[0]?.message?.content;
      if (!result) {
        throw new Error('No response from LLM');
      }

      return JSON.parse(result);
      
    } catch (error) {
      console.error('LLM processing error:', error);
      return this.fallbackTrainingProcessing(transcript, component);
    }
  }

  buildTrainingPrompt(transcript, component) {
    return `
Analyze this user description of a web element and extract structured training data.

Element Details:
- Tag: ${component.tag}
- Text: ${component.text || 'N/A'}
- Selector: ${component.selector}
- Type: ${component.type || 'N/A'}
- Placeholder: ${component.placeholder || 'N/A'}

User Description: "${transcript}"

Extract and return JSON with these fields:
{
  "purpose": "What this element does (1-2 sentences)",
  "keywords": ["array", "of", "relevant", "keywords"],
  "user_action": "primary action (click, type, select, etc.)",
  "context": "when/why users would interact with this",
  "synonyms": ["alternative", "names", "for", "this", "element"]
}

Focus on user intent and natural language they might use to refer to this element.
`;
  }

  async findMatchingComponent(query, components) {
    if (!this.isInitialized) {
      return this.fallbackComponentMatching(query, components);
    }

    try {
      const prompt = this.buildMatchingPrompt(query, components);
      
      const response = await this.client.chat.completions.create({
        model: this.deploymentName,
        messages: [
          {
            role: 'system',
            content: 'You are an AI assistant that matches user queries to web elements. Always respond with valid JSON.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.2,
        max_tokens: 300,
        top_p: 0.8
      });

      let result = response.choices[0]?.message?.content;
      if (!result) {
        throw new Error('No response from LLM');
      }

      // Clean up the response - remove markdown code blocks and extra formatting
      result = result.replace(/```json\s*/g, '').replace(/```\s*/g, '').replace(/`/g, '').trim();
      
      // Remove any leading/trailing quotes or extra characters
      result = result.replace(/^["']|["']$/g, '');
      
      // Remove any text before the first { and after the last }
      const firstBrace = result.indexOf('{');
      const lastBrace = result.lastIndexOf('}');
      if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
        result = result.substring(firstBrace, lastBrace + 1);
      }
      
      // Fix common JSON formatting issues
      result = result.replace(/,\s*}/g, '}').replace(/,\s*]/g, ']'); // Remove trailing commas
      
      let matchResult;
      try {
        matchResult = JSON.parse(result);
      } catch (parseError) {
        console.error('JSON parse error:', parseError);
        console.error('Raw result:', result);
        console.error('Cleaned result:', result);
        
        // Try to manually construct JSON from common patterns
        try {
          // Look for key-value patterns and construct JSON
          const foundMatch = result.toLowerCase().includes('found') && result.toLowerCase().includes('true');
          const componentIdMatch = result.match(/component_id["\s]*:["\s]*([^",\s}]+)/i);
          
          matchResult = {
            found: foundMatch,
            component_id: componentIdMatch ? componentIdMatch[1] : null,
            reason: foundMatch ? 'Element matched' : 'No match found'
          };
        } catch (fallbackError) {
          // Final fallback
          matchResult = {
            found: false,
            reason: 'Failed to parse LLM response'
          };
        }
      }
      
      if (matchResult.found && matchResult.component_id) {
        const component = components.find(c => c.id === matchResult.component_id);
        ws.send(JSON.stringify({
          type: 'transcription',
          text: transcription
        }));

        // Send training processed message with structured data
        ws.send(JSON.stringify({
          type: 'training_processed',
          component_id: matchResult.component_id,
          component: component,
          transcription: transcription
        }));
        return {
          found: true,
          component: component,
          confidence: matchResult.confidence || 0.8,
          reasoning: matchResult.reasoning
        };
      }

      return {
        found: false,
        reason: matchResult.reason || 'No matching element found'
      };
      
    } catch (error) {
      console.error('Component matching error:', error);
      return this.fallbackComponentMatching(query, components);
    }
  }

  buildMatchingPrompt(query, components) {
    const componentList = components.map(c => ({
      id: c.id,
      tag: c.tag,
      text: c.text || '',
      purpose: c.purpose || '',
      keywords: c.keywords || [],
      selector: c.selector
    }));

    return `
Find the best matching web element for this user query: "${query}"

Available elements:
${JSON.stringify(componentList, null, 2)}

Analyze the query and match it to the most relevant element based on:
1. Purpose and functionality
2. Keywords and synonyms
3. Element text content
4. User intent

Return JSON:
{
  "found": true/false,
  "component_id": "matching component ID or null",
  "confidence": 0.0-1.0,
  "reasoning": "why this element matches",
  "reason": "why no match found (if found=false)"
}

Be strict - only match if confidence > 0.6. Consider user intent and natural language.
`;
  }

  async generateExplanation(query, component) {
    if (!this.isInitialized) {
      return this.fallbackExplanation(query, component);
    }

    try {
      const prompt = `
Generate a helpful explanation for a user who asked: "${query}"

The matching element is:
- Purpose: ${component.purpose || 'Interactive element'}
- Text: ${component.text || 'No text'}
- Action: ${component.user_action || 'interact with'}
- Context: ${component.context || 'on this page'}

Create a natural, conversational response (1-2 sentences) that:
1. Confirms what they're looking for
2. Explains how to use it
3. Sounds helpful and friendly

Example: "I found the search button for you. Click on it to search for products on this page."
`;

      const response = await this.client.chat.completions.create({
        model: this.deploymentName,
        messages: [
          {
            role: 'system',
            content: 'You are a helpful AI assistant explaining web elements to users. Be conversational and concise.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.7,
        max_tokens: 150,
        top_p: 0.9
      });

      return response.choices[0]?.message?.content || this.fallbackExplanation(query, component);
      
    } catch (error) {
      console.error('Explanation generation error:', error);
      return this.fallbackExplanation(query, component);
    }
  }

  // Fallback methods for when LLM is not available
  fallbackTrainingProcessing(transcript, component) {
    const keywords = this.extractKeywords(transcript);
    const action = this.inferAction(component.tag, transcript);
    
    return {
      purpose: transcript.length > 100 ? transcript.substring(0, 100) + '...' : transcript,
      keywords: keywords,
      user_action: action,
      context: `Used for ${component.tag} interactions`,
      synonyms: keywords.slice(0, 3)
    };
  }

  fallbackComponentMatching(query, components) {
    const queryLower = query.toLowerCase();
    let bestMatch = null;
    let bestScore = 0;

    for (const component of components) {
      let score = 0;
      
      // Check text content
      if (component.text && component.text.toLowerCase().includes(queryLower)) {
        score += 0.8;
      }
      
      // Check keywords
      if (component.keywords) {
        for (const keyword of component.keywords) {
          if (queryLower.includes(keyword.toLowerCase())) {
            score += 0.6;
          }
        }
      }
      
      // Check purpose
      if (component.purpose && component.purpose.toLowerCase().includes(queryLower)) {
        score += 0.7;
      }
      
      // Check common patterns
      if (this.matchesCommonPatterns(queryLower, component)) {
        score += 0.5;
      }
      
      if (score > bestScore && score > 0.4) {
        bestScore = score;
        bestMatch = component;
      }
    }

    if (bestMatch) {
      return {
        found: true,
        component: bestMatch,
        confidence: Math.min(bestScore, 0.9),
        reasoning: 'Matched based on text and keyword analysis'
      };
    }

    return {
      found: false,
      reason: 'No matching element found using keyword analysis'
    };
  }

  fallbackExplanation(query, component) {
    const action = component.user_action || 'interact with';
    const elementType = component.tag === 'button' ? 'button' : 
                       component.tag === 'input' ? 'field' : 'element';
    
    return `I found the ${elementType} you're looking for. You can ${action} it to ${component.purpose || 'perform the desired action'}.`;
  }

  extractKeywords(text) {
    const words = text.toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length > 2)
      .filter(word => !['the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'had', 'her', 'was', 'one', 'our', 'out', 'day', 'get', 'has', 'him', 'his', 'how', 'its', 'may', 'new', 'now', 'old', 'see', 'two', 'who', 'boy', 'did', 'she', 'use', 'way', 'will', 'this', 'that', 'with', 'have', 'from', 'they', 'know', 'want', 'been', 'good', 'much', 'some', 'time', 'very', 'when', 'come', 'here', 'just', 'like', 'long', 'make', 'many', 'over', 'such', 'take', 'than', 'them', 'well', 'were'].includes(word));
    
    return [...new Set(words)].slice(0, 8);
  }

  inferAction(tag, transcript) {
    const transcriptLower = transcript.toLowerCase();
    
    if (tag === 'button' || transcriptLower.includes('click') || transcriptLower.includes('press')) {
      return 'click';
    }
    if (tag === 'input' || transcriptLower.includes('type') || transcriptLower.includes('enter')) {
      return 'type';
    }
    if (tag === 'select' || transcriptLower.includes('select') || transcriptLower.includes('choose')) {
      return 'select';
    }
    if (tag === 'a' || transcriptLower.includes('link') || transcriptLower.includes('navigate')) {
      return 'click';
    }
    
    return 'interact';
  }

  async processProductionQuery(query, knowledgeData, conversationContext = []) {
    if (!this.isInitialized) {
      return this.fallbackProductionProcessing(query, knowledgeData);
    }

    try {
      const prompt = this.buildProductionPrompt(query, knowledgeData, conversationContext);
      
      const response = await this.client.chat.completions.create({
        model: this.deploymentName,
        messages: [
          {
            role: 'system',
            content: 'You are an AI assistant helping users navigate websites. Provide helpful answers and highlight relevant elements. Always respond with valid JSON.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.4,
        max_tokens: 800,
        top_p: 0.9
      });

      let result = response.choices[0]?.message?.content;
      if (!result) {
        throw new Error('No response from LLM');
      }

      // Clean up the response
      result = result.replace(/```json\s*/g, '').replace(/```\s*/g, '').replace(/`/g, '').trim();
      
      // Extract JSON from response
      const firstBrace = result.indexOf('{');
      const lastBrace = result.lastIndexOf('}');
      if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
        result = result.substring(firstBrace, lastBrace + 1);
      }

      let productionResult;
      try {
        productionResult = JSON.parse(result);
      } catch (parseError) {
        console.error('JSON parse error in production query:', parseError);
        productionResult = this.fallbackProductionProcessing(query, knowledgeData);
      }

      return productionResult;
      
    } catch (error) {
      console.error('Production query processing error:', error);
      return this.fallbackProductionProcessing(query, knowledgeData);
    }
  }

  buildProductionPrompt(query, knowledgeData, conversationContext) {
    const elements = Object.entries(knowledgeData).map(([elementId, data]) => ({
      id: elementId,
      description: data.transcription,
      html: data.htmlInline,
      element_type: this.extractElementType(data.htmlInline)
    }));

    const contextHistory = conversationContext.slice(-4).map(item => 
      `${item.type === 'user_query' ? 'User' : 'Assistant'}: ${item.text}`
    ).join('\n');

    return `
You are a friendly and helpful website assistant AI. Your job is to help users navigate and understand this website by finding the elements they're looking for.

User Query: "${query}"

Available Website Elements with User Descriptions:
${JSON.stringify(elements, null, 2)}

Recent Conversation:
${contextHistory || 'This is our first interaction'}

Instructions:
1. Act as a conversational website helper - be friendly, helpful, and natural
2. Find the most relevant element(s) that match the user's query based on semantic meaning
3. Provide clear, conversational explanations that sound natural and helpful
4. Give actionable guidance on what the user should do next
5. Be generous with semantic matching - if the intent is clear, make the match

Examples of good conversational responses:
- For "footer": "I found the footer at the bottom of the page! It contains copyright information and useful links."
- For "login": "I can help you log in! I found the login form where you can enter your email and password."
- For "search": "Here's the search functionality! You can use this to find what you're looking for on the site."
- For "shop": "Perfect! I found the shopping section where you can browse and purchase items."

SEMANTIC MATCHING EXAMPLES:
- "footer" matches element with description "This is the this is the footer."
- "login" matches element with description "login by clicking the email and password."
- "shop" matches element with description "Where you can click to get shop now."
- "product" matches element with description "Here, you can see the feature product."

Return JSON with this exact structure:
{
  "answer": "Friendly, conversational response explaining what was found and how it helps the user (sound natural and helpful)",
  "highlighted_elements": [
    {
      "element_id": "exact_element_id_from_knowledge_data",
      "reason": "Clear explanation of why this element matches the query",
      "action": "Specific instruction on what the user should do (e.g., 'Click here to log in', 'Scroll down to view the footer', 'Type your search query here')"
    }
  ]
}

IMPORTANT RULES:
- Be conversational and friendly in your responses
- Match based on semantic meaning, not just exact keywords
- Always provide at least one match if semantically relevant elements exist
- If no elements match, provide a helpful response suggesting alternatives
- Maximum 3 highlighted elements
- Sound like a helpful human assistant, not a robot
`;
  }

  fallbackProductionProcessing(query, knowledgeData) {
    const queryLower = query.toLowerCase();
    const elements = Object.entries(knowledgeData);
    const relevantElements = [];

    // Simple keyword matching for fallback
    for (const [elementId, data] of elements) {
      const description = data.transcription.toLowerCase();
      const html = data.htmlInline.toLowerCase();
      
      // Check for keyword matches
      if (description.includes(queryLower) || 
          html.includes(queryLower) ||
          this.hasKeywordOverlap(queryLower, description)) {
        
        relevantElements.push({
          element_id: elementId,
          reason: "Matches your search terms",
          action: this.inferActionFromHtml(data.htmlInline)
        });
      }
    }

    // Limit to 3 most relevant
    const highlighted = relevantElements.slice(0, 3);

    let answer;
    if (highlighted.length > 0) {
      answer = `Great! I found ${highlighted.length} element(s) that can help you with "${query}". ` +
               `I've highlighted them for you - just follow the instructions to get what you need!`;
    } else {
      const availableElements = elements.slice(0, 3).map(([_, data]) => data.transcription).join(', ');
      answer = `I couldn't find exactly what you're looking for with "${query}", but I can help you with: ${availableElements}. ` +
               `Try asking about one of these instead!`;
    }

    return {
      answer: answer,
      highlighted_elements: highlighted
    };
  }

  extractElementType(html) {
    if (html.includes('<button')) return 'button';
    if (html.includes('<input')) return 'input';
    if (html.includes('<a ')) return 'link';
    if (html.includes('<div')) return 'div';
    if (html.includes('<form')) return 'form';
    return 'element';
  }

  inferActionFromHtml(html) {
    if (html.includes('<button') || html.includes('onclick')) return 'click';
    if (html.includes('<input') && html.includes('type="text"')) return 'type';
    if (html.includes('<input') && html.includes('type="email"')) return 'enter email';
    if (html.includes('<input') && html.includes('type="password"')) return 'enter password';
    if (html.includes('<a ')) return 'click';
    if (html.includes('<select')) return 'select option';
    return 'interact';
  }

  hasKeywordOverlap(query, text) {
    const queryWords = query.split(' ').filter(w => w.length > 2);
    const textWords = text.split(' ').filter(w => w.length > 2);
    
    return queryWords.some(qw => 
      textWords.some(tw => tw.includes(qw) || qw.includes(tw))
    );
  }

  matchesCommonPatterns(query, component) {
    const patterns = [
      { query: ['search', 'find'], tags: ['input', 'button'], types: ['search'] },
      { query: ['login', 'sign in'], tags: ['button', 'input'], text: ['login', 'sign'] },
      { query: ['submit', 'send'], tags: ['button'], types: ['submit'] },
      { query: ['menu', 'navigation'], tags: ['nav', 'ul', 'button'] },
      { query: ['cart', 'basket'], text: ['cart', 'basket', 'bag'] }
    ];

    for (const pattern of patterns) {
      const queryMatches = pattern.query.some(q => query.includes(q));
      const tagMatches = pattern.tags ? pattern.tags.includes(component.tag) : true;
      const typeMatches = pattern.types ? pattern.types.includes(component.type) : true;
      const textMatches = pattern.text ? 
        pattern.text.some(t => component.text?.toLowerCase().includes(t)) : true;

      if (queryMatches && tagMatches && typeMatches && textMatches) {
        return true;
      }
    }

    return false;
  }
}

module.exports = LLMProcessor;
