class XPathGenerator {
  constructor() {
    this.strategies = [
      this.generateByIdStrategy,
      this.generateByNameStrategy,
      this.generateByClassStrategy,
      this.generateByTagAndTextStrategy,
      this.generateByAttributesStrategy,
      this.generateByPositionStrategy,
      this.generateByRelativePathStrategy
    ];
  }

  /**
   * Generate multiple XPath strategies for an element and score them
   * @param {Object} elementInfo - Element information from CDP
   * @returns {Array} Array of XPath objects with scores
   */
  generateXPaths(elementInfo) {
    const xpaths = [];
    
    for (const strategy of this.strategies) {
      try {
        const xpath = strategy.call(this, elementInfo);
        if (xpath) {
          const score = this.scoreXPath(xpath, elementInfo);
          xpaths.push({
            xpath,
            strategy: strategy.name.replace('generate', '').replace('Strategy', ''),
            score,
            description: this.getStrategyDescription(strategy.name)
          });
        }
      } catch (error) {
        console.warn(`Strategy ${strategy.name} failed:`, error.message);
      }
    }

    // Sort by score (higher is better)
    return xpaths.sort((a, b) => b.score - a.score);
  }

  /**
   * Generate XPath using ID attribute (highest priority)
   */
  generateByIdStrategy(elementInfo) {
    if (elementInfo.attributes && elementInfo.attributes.id) {
      return `//*[@id='${elementInfo.attributes.id}']`;
    }
    return null;
  }

  /**
   * Generate XPath using name attribute
   */
  generateByNameStrategy(elementInfo) {
    if (elementInfo.attributes && elementInfo.attributes.name) {
      return `//${elementInfo.tagName.toLowerCase()}[@name='${elementInfo.attributes.name}']`;
    }
    return null;
  }

  /**
   * Generate XPath using class attributes
   */
  generateByClassStrategy(elementInfo) {
    if (elementInfo.attributes && elementInfo.attributes.class) {
      const classes = elementInfo.attributes.class.trim().split(/\s+/);
      const stableClasses = classes.filter(cls => 
        !cls.match(/^(active|selected|hover|focus|disabled)$/) &&
        !cls.match(/\d+$/) // Avoid classes ending with numbers
      );
      
      if (stableClasses.length > 0) {
        const classConditions = stableClasses.map(cls => `contains(@class, '${cls}')`).join(' and ');
        return `//${elementInfo.tagName.toLowerCase()}[${classConditions}]`;
      }
    }
    return null;
  }

  /**
   * Generate XPath using tag and text content
   */
  generateByTagAndTextStrategy(elementInfo) {
    if (elementInfo.textContent) {
      const text = elementInfo.textContent.trim();
      if (text.length > 0 && text.length < 50) {
        return `//${elementInfo.tagName.toLowerCase()}[normalize-space(text())='${text}']`;
      }
    }
    return null;
  }

  /**
   * Generate XPath using stable attributes
   */
  generateByAttributesStrategy(elementInfo) {
    if (!elementInfo.attributes) return null;

    const stableAttributes = ['data-testid', 'data-test', 'data-cy', 'aria-label', 'title', 'placeholder', 'value'];
    
    for (const attr of stableAttributes) {
      if (elementInfo.attributes[attr]) {
        return `//${elementInfo.tagName.toLowerCase()}[@${attr}='${elementInfo.attributes[attr]}']`;
      }
    }

    // Try type attribute for input elements
    if (elementInfo.tagName.toLowerCase() === 'input' && elementInfo.attributes.type) {
      return `//input[@type='${elementInfo.attributes.type}']`;
    }

    return null;
  }

  /**
   * Generate XPath using position within parent
   */
  generateByPositionStrategy(elementInfo) {
    if (elementInfo.parentPath && elementInfo.childIndex !== undefined) {
      return `${elementInfo.parentPath}/${elementInfo.tagName.toLowerCase()}[${elementInfo.childIndex + 1}]`;
    }
    return null;
  }

  /**
   * Generate XPath using relative path with parent context
   */
  generateByRelativePathStrategy(elementInfo) {
    if (elementInfo.parentInfo && elementInfo.parentInfo.attributes) {
      const parent = elementInfo.parentInfo;
      let parentXPath = '';

      if (parent.attributes.id) {
        parentXPath = `//*[@id='${parent.attributes.id}']`;
      } else if (parent.attributes.class) {
        const classes = parent.attributes.class.trim().split(/\s+/);
        const stableClass = classes.find(cls => 
          !cls.match(/^(active|selected|hover|focus|disabled)$/) &&
          !cls.match(/\d+$/)
        );
        if (stableClass) {
          parentXPath = `//${parent.tagName.toLowerCase()}[contains(@class, '${stableClass}')]`;
        }
      }

      if (parentXPath) {
        return `${parentXPath}//${elementInfo.tagName.toLowerCase()}`;
      }
    }
    return null;
  }

  /**
   * Score an XPath based on reliability, specificity, and maintainability
   * @param {string} xpath - The XPath expression
   * @param {Object} elementInfo - Element information
   * @returns {number} Score between 0-100
   */
  scoreXPath(xpath, elementInfo) {
    let score = 0;

    // ID-based XPaths get highest score
    if (xpath.includes("@id='")) {
      score += 40;
    }

    // Stable attributes get high scores
    if (xpath.includes('@data-testid') || xpath.includes('@data-test') || xpath.includes('@data-cy')) {
      score += 35;
    }

    // Name attribute gets good score
    if (xpath.includes("@name='")) {
      score += 30;
    }

    // Aria-label and title are good for accessibility
    if (xpath.includes('@aria-label') || xpath.includes('@title')) {
      score += 25;
    }

    // Text-based selectors are moderately reliable
    if (xpath.includes('text()=')) {
      score += 20;
    }

    // Class-based selectors are less reliable
    if (xpath.includes('@class') || xpath.includes('contains(@class')) {
      score += 15;
    }

    // Position-based selectors are fragile
    if (xpath.match(/\[\d+\]/)) {
      score += 5;
    }

    // Penalty for overly complex XPaths
    const complexity = (xpath.match(/\//g) || []).length;
    if (complexity > 5) {
      score -= 10;
    }

    // Penalty for XPaths that might break easily
    if (xpath.includes('following-sibling') || xpath.includes('preceding-sibling')) {
      score -= 5;
    }

    // Bonus for short, clean XPaths
    if (xpath.length < 50) {
      score += 5;
    }

    return Math.max(0, Math.min(100, score));
  }

  /**
   * Get description for XPath strategy
   */
  getStrategyDescription(strategyName) {
    const descriptions = {
      'generateByIdStrategy': 'Uses unique ID attribute - most reliable',
      'generateByNameStrategy': 'Uses name attribute - good for form elements',
      'generateByClassStrategy': 'Uses CSS classes - moderate reliability',
      'generateByTagAndTextStrategy': 'Uses visible text - good for buttons/links',
      'generateByAttributesStrategy': 'Uses stable attributes like data-testid',
      'generateByPositionStrategy': 'Uses element position - fragile',
      'generateByRelativePathStrategy': 'Uses parent element context'
    };
    return descriptions[strategyName] || 'Unknown strategy';
  }

  /**
   * Get the best XPath from the generated list
   * @param {Array} xpaths - Array of XPath objects
   * @returns {Object} Best XPath object
   */
  getBestXPath(xpaths) {
    return xpaths.length > 0 ? xpaths[0] : null;
  }
}

module.exports = XPathGenerator;