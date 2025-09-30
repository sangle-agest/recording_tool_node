class RecordingFormatter {
  constructor() {
    this.version = '1.0.0';
  }

  /**
   * Format the recording data into a structured JSON output
   * @param {Array} recording - Array of recorded steps
   * @param {Object} metadata - Recording metadata
   * @returns {Object} Formatted recording object
   */
  formatRecording(recording, metadata = {}) {
    return {
      recording: {
        metadata: this.formatMetadata(metadata),
        summary: this.generateSummary(recording),
        steps: recording.map((step, index) => this.formatStep(step, index)),
        locatorDictionary: this.generateLocatorDictionary(recording),
        seleniumTemplate: this.generateSeleniumTemplate(recording)
      }
    };
  }

  /**
   * Format metadata information
   */
  formatMetadata(metadata) {
    return {
      version: this.version,
      timestamp: metadata.timestamp || new Date().toISOString(),
      totalSteps: metadata.totalSteps || 0,
      startUrl: metadata.url || 'unknown',
      recordingDuration: metadata.duration,
      browser: 'Chrome',
      tool: 'Selenium Recorder'
    };
  }

  /**
   * Generate summary statistics
   */
  generateSummary(recording) {
    const actionCounts = recording.reduce((acc, step) => {
      acc[step.action] = (acc[step.action] || 0) + 1;
      return acc;
    }, {});

    const elementTypes = recording.reduce((acc, step) => {
      if (step.element?.tagName) {
        acc[step.element.tagName.toLowerCase()] = (acc[step.element.tagName.toLowerCase()] || 0) + 1;
      }
      return acc;
    }, {});

    const xpathScores = recording
      .filter(step => step.bestXPath?.score)
      .map(step => step.bestXPath.score);

    const avgXPathScore = xpathScores.length > 0 
      ? xpathScores.reduce((sum, score) => sum + score, 0) / xpathScores.length 
      : 0;

    return {
      totalSteps: recording.length,
      actionBreakdown: actionCounts,
      elementTypeBreakdown: elementTypes,
      averageXPathScore: Math.round(avgXPathScore * 100) / 100,
      qualityMetrics: {
        highQualityXPaths: xpathScores.filter(score => score >= 70).length,
        mediumQualityXPaths: xpathScores.filter(score => score >= 40 && score < 70).length,
        lowQualityXPaths: xpathScores.filter(score => score < 40).length
      }
    };
  }

  /**
   * Format individual step
   */
  formatStep(step, index) {
    return {
      stepNumber: index + 1,
      timestamp: step.timestamp,
      action: {
        type: step.action,
        description: this.getActionDescription(step.action),
        seleniumMethod: this.getSeleniumMethod(step.action)
      },
      target: {
        element: {
          tagName: step.element?.tagName,
          attributes: step.element?.attributes || {},
          textContent: step.element?.textContent,
          outerHTML: this.truncateHTML(step.element?.outerHTML)
        },
        locators: {
          primary: step.bestXPath ? {
            xpath: step.bestXPath.xpath,
            strategy: step.bestXPath.strategy,
            score: step.bestXPath.score,
            description: step.bestXPath.description
          } : null,
          alternatives: step.xpaths ? step.xpaths.slice(1, 4).map(xpath => ({
            xpath: xpath.xpath,
            strategy: xpath.strategy,
            score: xpath.score,
            description: xpath.description
          })) : [],
          allXPaths: step.xpaths || []
        },
        dynamicTemplates: step.locatorDictionary?.templates || [],
        category: {
          type: step.locatorDictionary?.category || 'unknown',
          confidence: step.locatorDictionary?.confidence || 0
        }
      },
      eventData: step.eventData || {},
      selenium: {
        javaCommand: step.seleniumCommand,
        webDriverCode: this.generateWebDriverCode(step),
        pageObjectMethod: this.generatePageObjectMethod(step)
      },
      validation: {
        recommended: this.getRecommendedValidation(step),
        alternatives: this.getAlternativeValidations(step)
      }
    };
  }

  /**
   * Generate comprehensive locator dictionary
   */
  generateLocatorDictionary(recording) {
    const dictionary = {
      categories: {},
      templates: {},
      patterns: {}
    };

    recording.forEach(step => {
      if (step.locatorDictionary) {
        const category = step.locatorDictionary.category;
        
        // Aggregate categories
        if (!dictionary.categories[category]) {
          dictionary.categories[category] = {
            count: 0,
            averageConfidence: 0,
            examples: []
          };
        }
        
        dictionary.categories[category].count++;
        dictionary.categories[category].averageConfidence += step.locatorDictionary.confidence;
        
        if (dictionary.categories[category].examples.length < 3) {
          dictionary.categories[category].examples.push({
            xpath: step.bestXPath?.xpath,
            element: step.element?.tagName,
            attributes: step.element?.attributes
          });
        }

        // Aggregate templates
        step.locatorDictionary.templates?.forEach(template => {
          const key = `${category}_${template.placeholder}`;
          if (!dictionary.templates[key]) {
            dictionary.templates[key] = {
              category: category,
              template: template.template,
              placeholder: template.placeholder,
              description: template.description,
              examples: []
            };
          }
          
          if (dictionary.templates[key].examples.length < 5) {
            dictionary.templates[key].examples.push(template.example);
          }
        });
      }
    });

    // Calculate average confidences
    Object.keys(dictionary.categories).forEach(category => {
      dictionary.categories[category].averageConfidence = 
        Math.round((dictionary.categories[category].averageConfidence / dictionary.categories[category].count) * 100) / 100;
    });

    return dictionary;
  }

  /**
   * Generate Selenium test template
   */
  generateSeleniumTemplate(recording) {
    const className = 'RecordedTest';
    const methodName = 'testRecordedFlow';
    
    let imports = [
      'import org.openqa.selenium.WebDriver;',
      'import org.openqa.selenium.WebElement;',
      'import org.openqa.selenium.By;',
      'import org.openqa.selenium.support.ui.Select;',
      'import org.openqa.selenium.Keys;',
      'import org.junit.jupiter.api.Test;'
    ];

    let methods = recording
      .filter(step => step.seleniumCommand)
      .map((step, index) => {
        return {
          stepNumber: index + 1,
          comment: `// Step ${index + 1}: ${step.action} on ${step.element?.tagName}`,
          code: step.seleniumCommand,
          xpath: step.bestXPath?.xpath,
          validation: this.getRecommendedValidation(step)
        };
      });

    return {
      language: 'java',
      framework: 'junit5',
      imports: imports,
      className: className,
      methods: [{
        name: methodName,
        steps: methods
      }],
      fullTemplate: this.generateFullJavaClass(className, methodName, methods, imports),
      pageObjectModel: this.generatePageObjectModel(recording)
    };
  }

  /**
   * Generate full Java class template
   */
  generateFullJavaClass(className, methodName, steps, imports) {
    const template = `${imports.join('\n')}

public class ${className} {
    private WebDriver driver;
    
    @Test
    public void ${methodName}() {
        // TODO: Initialize WebDriver
        // driver = new ChromeDriver();
        
        try {
${steps.map(step => `            ${step.comment}\n            ${step.code}`).join('\n\n')}
        } finally {
            // TODO: Close WebDriver
            // driver.quit();
        }
    }
}`;
    
    return template;
  }

  /**
   * Generate Page Object Model classes
   */
  generatePageObjectModel(recording) {
    const pageObjects = {};
    
    // Group steps by URL/page
    const pageGroups = this.groupStepsByPage(recording);
    
    Object.entries(pageGroups).forEach(([pageName, steps]) => {
      pageObjects[pageName] = {
        className: this.toPascalCase(pageName) + 'Page',
        elements: this.extractPageElements(steps),
        methods: this.extractPageMethods(steps)
      };
    });

    return pageObjects;
  }

  /**
   * Get action description
   */
  getActionDescription(action) {
    const descriptions = {
      'click': 'Click on element',
      'sendKeys': 'Type text into element',
      'submit': 'Submit form',
      'selectByVisibleText': 'Select option from dropdown',
      'keyPress': 'Press key'
    };
    return descriptions[action] || action;
  }

  /**
   * Get Selenium method name
   */
  getSeleniumMethod(action) {
    const methods = {
      'click': 'click()',
      'sendKeys': 'sendKeys(text)',
      'submit': 'submit()',
      'selectByVisibleText': 'selectByVisibleText(text)',
      'keyPress': 'sendKeys(Keys.KEY)'
    };
    return methods[action] || action;
  }

  /**
   * Generate WebDriver code
   */
  generateWebDriverCode(step) {
    if (!step.bestXPath) return null;
    
    const xpath = step.bestXPath.xpath;
    let code = `WebElement element = driver.findElement(By.xpath("${xpath}"));`;
    
    switch (step.action) {
      case 'click':
        code += '\nelement.click();';
        break;
      case 'sendKeys':
        const value = step.eventData?.value || 'text';
        code += `\nelement.sendKeys("${value}");`;
        break;
      case 'submit':
        code += '\nelement.submit();';
        break;
    }
    
    return code;
  }

  /**
   * Generate Page Object method
   */
  generatePageObjectMethod(step) {
    if (!step.bestXPath) return null;
    
    const elementName = this.generateElementName(step.element);
    const methodName = `${step.action}${this.toPascalCase(elementName)}`;
    
    let method = `public void ${methodName}(`;
    
    if (step.action === 'sendKeys') {
      method += 'String text';
    }
    
    method += ') {\n';
    method += `    ${this.generateWebDriverCode(step).replace('WebElement element = driver.findElement(By.xpath("' + step.bestXPath.xpath + '"));', 'this.' + elementName)}\n`;
    method += '}';
    
    return {
      methodName: methodName,
      code: method,
      elementName: elementName
    };
  }

  /**
   * Get recommended validation
   */
  getRecommendedValidation(step) {
    const validations = [];
    
    if (step.element?.textContent) {
      validations.push({
        type: 'text',
        code: `Assert.assertEquals("${step.element.textContent}", element.getText());`
      });
    }
    
    if (step.element?.attributes?.value) {
      validations.push({
        type: 'value',
        code: `Assert.assertEquals("${step.element.attributes.value}", element.getAttribute("value"));`
      });
    }
    
    validations.push({
      type: 'visibility',
      code: 'Assert.assertTrue(element.isDisplayed());'
    });
    
    return validations[0] || null;
  }

  /**
   * Get alternative validations
   */
  getAlternativeValidations(step) {
    return [
      {
        type: 'enabled',
        code: 'Assert.assertTrue(element.isEnabled());'
      },
      {
        type: 'selected',
        code: 'Assert.assertTrue(element.isSelected());'
      }
    ];
  }

  /**
   * Utility methods
   */
  truncateHTML(html, maxLength = 200) {
    if (!html) return null;
    return html.length > maxLength ? html.substring(0, maxLength) + '...' : html;
  }

  toPascalCase(str) {
    return str.replace(/(?:^\w|[A-Z]|\b\w)/g, (word, index) => {
      return index === 0 ? word.toLowerCase() : word.toUpperCase();
    }).replace(/\s+/g, '');
  }

  generateElementName(element) {
    if (element?.attributes?.id) {
      return this.toCamelCase(element.attributes.id);
    }
    if (element?.attributes?.name) {
      return this.toCamelCase(element.attributes.name);
    }
    if (element?.textContent) {
      return this.toCamelCase(element.textContent.replace(/\s+/g, '_').substring(0, 20));
    }
    return 'element';
  }

  toCamelCase(str) {
    return str.replace(/(?:^\w|[A-Z]|\b\w)/g, (word, index) => {
      return index === 0 ? word.toLowerCase() : word.toUpperCase();
    }).replace(/\s+/g, '');
  }

  groupStepsByPage(recording) {
    // Simple grouping by URL - could be enhanced
    return { 'mainPage': recording };
  }

  extractPageElements(steps) {
    const elements = {};
    steps.forEach(step => {
      if (step.bestXPath) {
        const elementName = this.generateElementName(step.element);
        elements[elementName] = {
          locator: step.bestXPath.xpath,
          strategy: 'xpath',
          description: step.bestXPath.description
        };
      }
    });
    return elements;
  }

  extractPageMethods(steps) {
    return steps.map(step => this.generatePageObjectMethod(step)).filter(method => method);
  }
}

module.exports = RecordingFormatter;