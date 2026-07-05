// Knowledge Base Manager - Website-specific storage
const fs = require('fs').promises;
const path = require('path');

class KnowledgeBase {
  constructor() {
    this.baseDir = path.join(__dirname, 'knowledge-base');
    this.init();
  }

  async init() {
    try {
      await fs.mkdir(this.baseDir, { recursive: true });
      console.log('📚 Knowledge base directory initialized');
    } catch (error) {
      console.error('Error initializing knowledge base:', error);
    }
  }

  // Get website-specific folder path
  getWebsitePath(url) {
    try {
      const urlObj = new URL(url);
      let websiteName = urlObj.hostname || 'localhost';
      
      // For local files, use a more descriptive name
      if (url.startsWith('file://')) {
        const pathParts = urlObj.pathname.split('/');
        const fileName = pathParts[pathParts.length - 1] || 'index.html';
        websiteName = `local_${fileName.replace('.html', '')}`;
      }
      
      // Clean up the website name
      websiteName = websiteName.replace(/[^a-zA-Z0-9.-]/g, '_');
      return path.join(this.baseDir, websiteName);
    } catch {
      return path.join(this.baseDir, 'unknown_website');
    }
  }

  // Save structured training data for a website
  async saveTrainingData(url, elementData) {
    try {
      const websitePath = this.getWebsitePath(url);
      await fs.mkdir(websitePath, { recursive: true });

      // Use elementId as filename for easy override
      const elementId = elementData.elementId || elementData.id || 'element';
      const filename = `${elementId}.json`;
      const filePath = path.join(websitePath, filename);

      const structuredData = {
        url: url,
        timestamp: new Date().toISOString(),
        elementId: elementId,
        transcription: elementData.transcription,
        htmlInline: elementData.htmlInline,
        training: {
          description: elementData.transcription,
          trained_at: new Date().toISOString()
        }
      };

      await fs.writeFile(filePath, JSON.stringify(structuredData, null, 2));
      console.log(`💾 Saved/Updated training data to: ${filePath}`);
      
      return structuredData;
    } catch (error) {
      console.error('Error saving training data:', error);
      throw error;
    }
  }

  // Load all training data for a website
  async loadWebsiteData(url) {
    try {
      const websitePath = this.getWebsitePath(url);
      
      try {
        const files = await fs.readdir(websitePath);
        const knowledgeData = {};

        for (const file of files) {
          if (file.endsWith('.json')) {
            const filePath = path.join(websitePath, file);
            const data = JSON.parse(await fs.readFile(filePath, 'utf8'));
            
            // Use elementId as key for easy access
            const elementId = data.elementId;
            if (elementId) {
              knowledgeData[elementId] = data;
            }
          }
        }

        // Create semantic mapping for better LLM understanding
        const semanticMapping = {};
        for (const [elementId, data] of Object.entries(knowledgeData)) {
          semanticMapping[elementId] = {
            transcription: data.transcription,
            htmlInline: data.htmlInline,
            elementId: elementId
          };
        }
        
        console.log(`📖 Loaded knowledge for ${url}:`, Object.keys(knowledgeData));
        console.log(`🧠 Semantic mapping:`, Object.fromEntries(
          Object.entries(semanticMapping).map(([id, data]) => [id, data.transcription])
        ));
        
        return semanticMapping;
      } catch (error) {
        if (error.code === 'ENOENT') {
          console.log(`📭 No knowledge base found for ${url}`);
          return {};
        }
        throw error;
      }
    } catch (error) {
      console.error('Error loading website knowledge:', error);
      return {};
    }
  }

  // Generate prompt for production mode using website knowledge
  async generateProductionPrompt(url, query) {
    const knowledge = await this.loadWebsiteData(url);
    
    let prompt = `You are an AI assistant helping users navigate a website. Based on the training data below, find the most relevant element for the user's query.

Website: ${url}
User Query: "${query}"

Available trained elements:
`;

    // Add knowledge base data to prompt with semantic understanding
    if (Object.keys(knowledge).length === 0) {
      prompt += `\nNo trained elements available for this website.`;
    } else {
      prompt += `\nTrained Elements with User Descriptions:\n`;
      for (const [elementId, elementData] of Object.entries(knowledge)) {
        prompt += `\n- Element ID: "${elementId}"\n`;
        prompt += `  User Description: "${elementData.transcription}"\n`;
        prompt += `  HTML Preview: ${elementData.htmlInline.substring(0, 100)}...\n`;
        prompt += `  Element Type: ${this.extractElementType(elementData.htmlInline)}\n`;
      }
    }

    prompt += `\nAnalyze the user query semantically against the trained descriptions. Consider:
1. Intent: What is the user trying to accomplish?
2. Keywords: Match query words with description words
3. Context: Understand the purpose of each element
4. Synonyms: Consider alternative ways to describe the same thing

Examples of semantic matching:
- "log in" matches "login by clicking the email and password"
- "feature product" matches "Here, you can see the feature product"
- "photo" or "image" matches elements containing product images or visual content
- "shop" matches "Where you can click to get shop now"

Respond with JSON in this exact format:
{
  "found": true/false,
  "component_id": "exact_component_id_from_above",
  "confidence": 0.0-1.0,
  "explanation": "brief explanation of why this element matches semantically",
  "query": "${query}"
}

If no element matches the query semantically, set found to false and explain why.`;

    return prompt;
  }

  // Helper method to extract element type from HTML
  extractElementType(html) {
    if (html.includes('<button')) return 'button';
    if (html.includes('<input')) return 'input';
    if (html.includes('<a ')) return 'link';
    if (html.includes('<div')) return 'div';
    if (html.includes('<form')) return 'form';
    if (html.includes('<footer')) return 'footer';
    if (html.includes('<h1') || html.includes('<h2') || html.includes('<h3')) return 'heading';
    return 'element';
  }

  // Get summary of website knowledge
  async getWebsiteSummary(url) {
    const knowledge = await this.loadWebsiteData(url);
    const summary = {
      url: url,
      totalElements: 0,
      elementTypes: {},
      lastUpdated: null
    };

    for (const [tag, elements] of Object.entries(knowledge)) {
      summary.totalElements += elements.length;
      summary.elementTypes[tag] = elements.length;
      
      // Find most recent update
      elements.forEach(element => {
        const timestamp = new Date(element.training.trained_at);
        if (!summary.lastUpdated || timestamp > summary.lastUpdated) {
          summary.lastUpdated = timestamp;
        }
      });
    }

    return summary;
  }
}

module.exports = KnowledgeBase;
