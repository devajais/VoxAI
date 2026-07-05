// AI Product Assistant - In-Memory Database
// Stores component data and training information

class Database {
  constructor() {
    this.components = new Map();
    this.urlIndex = new Map();
    this.stats = {
      totalComponents: 0,
      trainedComponents: 0,
      uniqueUrls: 0
    };
    
    console.log('📊 Database initialized');
  }

  addComponent(component) {
    // Generate unique ID if not provided
    if (!component.id) {
      component.id = this.generateComponentId();
    }

    // Store component
    this.components.set(component.id, {
      ...component,
      created_at: component.created_at || new Date().toISOString(),
      updated_at: new Date().toISOString()
    });

    // Update URL index
    if (component.url) {
      if (!this.urlIndex.has(component.url)) {
        this.urlIndex.set(component.url, new Set());
        this.stats.uniqueUrls++;
      }
      this.urlIndex.get(component.url).add(component.id);
    }

    this.stats.totalComponents++;
    console.log(`💾 Added component: ${component.id} for ${component.url}`);
    
    return component.id;
  }

  updateComponent(componentId, updates) {
    const existing = this.components.get(componentId);
    if (!existing) {
      throw new Error(`Component ${componentId} not found`);
    }

    const updated = {
      ...existing,
      ...updates,
      updated_at: new Date().toISOString()
    };

    // Update training stats
    if (!existing.trained && updates.trained) {
      this.stats.trainedComponents++;
    } else if (existing.trained && updates.trained === false) {
      this.stats.trainedComponents--;
    }

    this.components.set(componentId, updated);
    console.log(`🔄 Updated component: ${componentId}`);
    
    return updated;
  }

  getComponent(componentId) {
    return this.components.get(componentId);
  }

  getComponentsByUrl(url) {
    const componentIds = this.urlIndex.get(url);
    if (!componentIds) {
      return [];
    }

    return Array.from(componentIds)
      .map(id => this.components.get(id))
      .filter(component => component !== undefined);
  }

  getTrainedComponents(url = null) {
    if (url) {
      return this.getComponentsByUrl(url).filter(c => c.trained);
    }
    
    return Array.from(this.components.values()).filter(c => c.trained);
  }

  getAllComponents() {
    return Array.from(this.components.values());
  }

  searchComponents(query, url = null) {
    const components = url ? this.getComponentsByUrl(url) : this.getAllComponents();
    const searchTerm = query.toLowerCase();
    
    return components.filter(component => {
      const searchableText = [
        component.text,
        component.placeholder,
        component.purpose,
        component.training_transcript,
        ...(component.keywords || [])
      ].join(' ').toLowerCase();
      
      return searchableText.includes(searchTerm);
    });
  }

  findSimilarComponents(component) {
    const similar = [];
    const targetSelector = component.selector;
    const targetText = component.text?.toLowerCase() || '';
    
    for (const [id, comp] of this.components) {
      if (id === component.id) continue;
      
      let similarity = 0;
      
      // Selector similarity
      if (comp.selector === targetSelector) {
        similarity += 0.5;
      } else if (comp.tag === component.tag) {
        similarity += 0.2;
      }
      
      // Text similarity
      if (comp.text && targetText) {
        const compText = comp.text.toLowerCase();
        if (compText === targetText) {
          similarity += 0.3;
        } else if (compText.includes(targetText) || targetText.includes(compText)) {
          similarity += 0.1;
        }
      }
      
      // Purpose similarity (if trained)
      if (comp.purpose && component.purpose) {
        const purposeSimilarity = this.calculateTextSimilarity(
          comp.purpose.toLowerCase(),
          component.purpose.toLowerCase()
        );
        similarity += purposeSimilarity * 0.2;
      }
      
      if (similarity > 0.3) {
        similar.push({ component: comp, similarity });
      }
    }
    
    return similar.sort((a, b) => b.similarity - a.similarity);
  }

  calculateTextSimilarity(text1, text2) {
    const words1 = text1.split(/\s+/);
    const words2 = text2.split(/\s+/);
    const intersection = words1.filter(word => words2.includes(word));
    const union = [...new Set([...words1, ...words2])];
    
    return intersection.length / union.length;
  }

  deleteComponent(componentId) {
    const component = this.components.get(componentId);
    if (!component) {
      return false;
    }

    // Remove from URL index
    if (component.url && this.urlIndex.has(component.url)) {
      const urlComponents = this.urlIndex.get(component.url);
      urlComponents.delete(componentId);
      
      if (urlComponents.size === 0) {
        this.urlIndex.delete(component.url);
        this.stats.uniqueUrls--;
      }
    }

    // Update stats
    this.stats.totalComponents--;
    if (component.trained) {
      this.stats.trainedComponents--;
    }

    this.components.delete(componentId);
    console.log(`🗑️ Deleted component: ${componentId}`);
    
    return true;
  }

  clearUrl(url) {
    const componentIds = this.urlIndex.get(url);
    if (!componentIds) {
      return 0;
    }

    let deletedCount = 0;
    for (const componentId of componentIds) {
      if (this.deleteComponent(componentId)) {
        deletedCount++;
      }
    }

    console.log(`🧹 Cleared ${deletedCount} components for ${url}`);
    return deletedCount;
  }

  getStats() {
    return {
      ...this.stats,
      memoryUsage: this.components.size,
      urlsTracked: this.urlIndex.size
    };
  }

  getComponentCount() {
    return this.components.size;
  }

  exportData() {
    return {
      components: Array.from(this.components.entries()),
      urlIndex: Array.from(this.urlIndex.entries()).map(([url, ids]) => [url, Array.from(ids)]),
      stats: this.stats,
      exportedAt: new Date().toISOString()
    };
  }

  importData(data) {
    try {
      // Clear existing data
      this.components.clear();
      this.urlIndex.clear();
      
      // Import components
      for (const [id, component] of data.components) {
        this.components.set(id, component);
      }
      
      // Import URL index
      for (const [url, ids] of data.urlIndex) {
        this.urlIndex.set(url, new Set(ids));
      }
      
      // Import stats
      this.stats = { ...data.stats };
      
      console.log(`📥 Imported ${this.components.size} components from backup`);
      return true;
      
    } catch (error) {
      console.error('Failed to import data:', error);
      return false;
    }
  }

  generateComponentId() {
    return `comp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // Cleanup old components (optional maintenance)
  cleanup(maxAge = 7 * 24 * 60 * 60 * 1000) { // 7 days default
    const cutoff = new Date(Date.now() - maxAge);
    let cleanedCount = 0;
    
    for (const [id, component] of this.components) {
      const createdAt = new Date(component.created_at);
      if (createdAt < cutoff && !component.trained) {
        this.deleteComponent(id);
        cleanedCount++;
      }
    }
    
    if (cleanedCount > 0) {
      console.log(`🧹 Cleaned up ${cleanedCount} old untrained components`);
    }
    
    return cleanedCount;
  }
}

module.exports = Database;
