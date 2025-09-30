const puppeteer = require('puppeteer-core');
const chalk = require('chalk');
const XPathGenerator = require('./xpath-generator');
const LocatorDictionary = require('./locator-dictionary');
const RecordingFormatter = require('./recording-formatter');

class SeleniumRecorder {
  constructor(options = {}) {
    this.options = {
      headless: options.headless || false,
      port: options.port || 9222,
      output: options.output || 'recording.json',
      url: options.url,
      webMode: options.webMode || false // Flag to indicate if running from web server
    };
    
    this.browser = null;
    this.page = null;
    this.client = null;
    this.recording = [];
    this.isRecording = false;
    this.xpathGenerator = new XPathGenerator();
    this.locatorDictionary = new LocatorDictionary();
    this.formatter = new RecordingFormatter();
    
    // Input consolidation tracking
    this.pendingInputs = new Map(); // Track pending input events per element
    this.inputConsolidationDelay = options.inputDelay || 1000; // Default 1 second
    
    // Statistics tracking
    this.eventCount = 0;
    this.startTime = null;
    
    // Ensure output path includes recordings folder if not absolute
    if (!this.options.output.startsWith('/') && !this.options.output.includes('recordings/')) {
      this.options.output = `recordings/${this.options.output}`;
    }
  }

  /**
   * Start the recording session
   */
  async start() {
    try {
      this.startTime = Date.now();
      this.eventCount = 0;
      
      console.log(chalk.blue('Launching Chrome browser...'));
      await this.launchBrowser();
      
      console.log(chalk.blue('Setting up event listeners...'));
      await this.setupEventListeners();
      
      if (this.options.url) {
        console.log(chalk.blue(`Navigating to: ${this.options.url}`));
        try {
          await this.page.goto(this.options.url, { waitUntil: 'networkidle0', timeout: 30000 });
          console.log(chalk.green(`✅ Successfully loaded: ${this.options.url}`));
          
          // Re-inject event listeners after navigation
          await this.injectEventListeners();
          console.log(chalk.green('✅ Event listeners injected'));
          
        } catch (navError) {
          console.warn(chalk.yellow(`⚠️ Navigation warning: ${navError.message}`));
          console.log(chalk.blue('Continuing with recording...'));
        }
      }
      
      this.isRecording = true;
      console.log(chalk.green('Recording started! Interact with the browser.'));
      console.log(chalk.yellow('Press Ctrl+C to stop recording and save the output.'));
      
      // Handle graceful shutdown
      process.on('SIGINT', this.stop.bind(this));
      process.on('SIGTERM', this.stop.bind(this));
      
      // Keep the process alive
      await this.waitForInterruption();
      
    } catch (error) {
      console.error(chalk.red('Failed to start recorder:', error.message));
      await this.cleanup();
      throw error;
    }
  }

  /**
   * Launch the browser instance
   */
  async launchBrowser() {
    // Try to find Chrome executable
    const possiblePaths = [
      '/usr/bin/google-chrome',
      '/usr/bin/google-chrome-stable',
      '/usr/bin/chromium-browser',
      '/usr/bin/chromium',
      '/snap/bin/chromium'
    ];
    
    let executablePath = null;
    const fs = require('fs');
    
    for (const path of possiblePaths) {
      if (fs.existsSync(path)) {
        executablePath = path;
        break;
      }
    }
    
    if (!executablePath) {
      throw new Error('Chrome/Chromium not found. Please install Chrome or Chromium browser.');
    }

    this.browser = await puppeteer.launch({
      executablePath,
      headless: this.options.headless,
      devtools: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        `--remote-debugging-port=${this.options.port}`,
        '--disable-web-security',
        '--allow-running-insecure-content',
        '--disable-features=VizDisplayCompositor'
      ]
    });

    this.page = await this.browser.newPage();
    this.client = await this.page.target().createCDPSession();
    
    // Enable necessary domains
    await this.client.send('Runtime.enable');
    await this.client.send('DOM.enable');
    await this.client.send('Page.enable');
  }

  /**
   * Setup event listeners for user interactions
   */
  async setupEventListeners() {
    // Inject client-side script to capture events
    await this.page.evaluateOnNewDocument(() => {
      // Store the original addEventListener
      const originalAddEventListener = EventTarget.prototype.addEventListener;
      
      // Capture all user interactions
      window.recordedEvents = [];
      
      console.log('🎯 Selenium Recorder: Event listeners initialized!');
      
      // Helper function to get element data safely
      function getElementData(element) {
        try {
          if (!element || !element.tagName) return null;
          
          const attributes = {};
          if (element.attributes) {
            for (let i = 0; i < element.attributes.length; i++) {
              const attr = element.attributes[i];
              attributes[attr.name] = attr.value;
            }
          }
          
          return {
            tagName: element.tagName,
            id: element.id || '',
            className: element.className || '',
            textContent: element.textContent ? element.textContent.trim() : '',
            attributes: attributes,
            xpath: getElementXPath(element)
          };
        } catch (error) {
          console.warn('Error getting element data:', error);
          return null;
        }
      }
      
      // Generate a simple XPath for the element
      function getElementXPath(element) {
        try {
          if (!element || element === document) return '';
          
          if (element.id) {
            return `//*[@id='${element.id}']`;
          }
          
          let path = '';
          let current = element;
          
          while (current && current.nodeType === Node.ELEMENT_NODE) {
            let selector = current.nodeName.toLowerCase();
            
            if (current.id) {
              selector += `[@id='${current.id}']`;
              path = '//' + selector + path;
              break;
            } else {
              let sibling = current;
              let nth = 1;
              while (sibling.previousElementSibling) {
                sibling = sibling.previousElementSibling;
                if (sibling.nodeName.toLowerCase() === selector.split('[')[0]) nth++;
              }
              if (nth > 1) selector += `[${nth}]`;
              path = '/' + selector + path;
            }
            
            current = current.parentNode;
          }
          
          return path;
        } catch (error) {
          return '';
        }
      }
      
      // Track mouse clicks
      document.addEventListener('click', (event) => {
        try {
          const elementData = getElementData(event.target);
          console.log('🔍 Element data captured:', elementData); // Debug log
          if (elementData) {
            window.recordedEvents.push({
              type: 'click',
              timestamp: Date.now(),
              elementData: elementData,
              coordinates: { x: event.clientX, y: event.clientY },
              button: event.button
            });
            console.log('✅ Captured click event on:', elementData.tagName);
          } else {
            console.warn('❌ Failed to capture element data for click event');
          }
        } catch (error) {
          console.warn('Error recording click event:', error);
        }
      }, true);

      // Track input changes
      document.addEventListener('input', (event) => {
        try {
          const elementData = getElementData(event.target);
          if (elementData) {
            window.recordedEvents.push({
              type: 'input',
              timestamp: Date.now(),
              elementData: elementData,
              value: event.target.value || '',
              inputType: event.inputType || ''
            });
            console.log('✅ Captured input event on:', elementData.tagName);
          }
        } catch (error) {
          console.warn('Error recording input event:', error);
        }
      }, true);

      // Track form submissions
      document.addEventListener('submit', (event) => {
        try {
          const elementData = getElementData(event.target);
          if (elementData) {
            window.recordedEvents.push({
              type: 'submit',
              timestamp: Date.now(),
              elementData: elementData
            });
          }
        } catch (error) {
          console.warn('Error recording submit event:', error);
        }
      }, true);

      // Track keyboard events
      document.addEventListener('keydown', (event) => {
        try {
          if (event.key === 'Enter' || event.key === 'Tab') {
            const elementData = getElementData(event.target);
            if (elementData) {
              window.recordedEvents.push({
                type: 'keydown',
                timestamp: Date.now(),
                elementData: elementData,
                key: event.key,
                keyCode: event.keyCode
              });
            }
          }
        } catch (error) {
          console.warn('Error recording keydown event:', error);
        }
      }, true);

      // Track select changes
      document.addEventListener('change', (event) => {
        try {
          if (event.target.tagName === 'SELECT') {
            const elementData = getElementData(event.target);
            if (elementData) {
              window.recordedEvents.push({
                type: 'select',
                timestamp: Date.now(),
                elementData: elementData,
                value: event.target.value || '',
                selectedText: event.target.options[event.target.selectedIndex]?.text || ''
              });
            }
          }
        } catch (error) {
          console.warn('Error recording select event:', error);
        }
      }, true);
    });

    // Poll for events periodically
    setInterval(async () => {
      if (this.isRecording) {
        await this.collectEvents();
      }
    }, 1000);

    // Listen for navigation events
    this.page.on('framenavigated', async (frame) => {
      if (frame === this.page.mainFrame()) {
        const navigationEvent = {
          type: 'navigation',
          timestamp: Date.now(),
          elementData: {
            tagName: 'PAGE',
            id: '',
            className: '',
            textContent: frame.url(),
            attributes: { url: frame.url(), title: frame.name() },
            xpath: ''
          }
        };
        
        await this.createRecordingEntry(navigationEvent, navigationEvent.elementData);
      }
    });
  }

  /**
   * Inject event listeners into the current page
   */
  async injectEventListeners() {
    return this.page.evaluate(() => {
      // Don't inject if already injected
      if (window.seleniumRecorderInjected) {
        return;
      }
      
      window.seleniumRecorderInjected = true;
      window.recordedEvents = [];
      
      console.log('🎯 Selenium Recorder: Event listeners injected into page!');
      
      // Helper function to get element data safely
      function getElementData(element) {
        try {
          if (!element || !element.tagName) return null;
          
          const attributes = {};
          if (element.attributes) {
            for (let i = 0; i < element.attributes.length; i++) {
              const attr = element.attributes[i];
              attributes[attr.name] = attr.value;
            }
          }
          
          return {
            tagName: element.tagName,
            id: element.id || '',
            className: element.className || '',
            textContent: element.textContent ? element.textContent.trim() : '',
            attributes: attributes,
            xpath: getElementXPath(element)
          };
        } catch (error) {
          console.warn('Error getting element data:', error);
          return null;
        }
      }
      
      // Generate a simple XPath for the element
      function getElementXPath(element) {
        try {
          if (!element || element === document) return '';
          
          if (element.id) {
            return `//*[@id='${element.id}']`;
          }
          
          let path = '';
          let current = element;
          
          while (current && current.nodeType === Node.ELEMENT_NODE) {
            let selector = current.nodeName.toLowerCase();
            
            if (current.id) {
              selector += `[@id='${current.id}']`;
              path = '//' + selector + path;
              break;
            } else {
              let sibling = current;
              let nth = 1;
              while (sibling.previousElementSibling) {
                sibling = sibling.previousElementSibling;
                if (sibling.nodeName.toLowerCase() === selector.split('[')[0]) nth++;
              }
              if (nth > 1) selector += `[${nth}]`;
              path = '/' + selector + path;
            }
            
            current = current.parentNode;
          }
          
          return path;
        } catch (error) {
          return '';
        }
      }
      
      // Track mouse clicks
      document.addEventListener('click', (event) => {
        try {
          const elementData = getElementData(event.target);
          if (elementData) {
            window.recordedEvents.push({
              type: 'click',
              timestamp: Date.now(),
              elementData: elementData,
              coordinates: { x: event.clientX, y: event.clientY },
              button: event.button
            });
            console.log('✅ Captured click event on:', elementData.tagName, elementData.id || elementData.className);
          }
        } catch (error) {
          console.warn('Error recording click event:', error);
        }
      }, true);

      // Track input changes
      document.addEventListener('input', (event) => {
        try {
          const elementData = getElementData(event.target);
          if (elementData) {
            window.recordedEvents.push({
              type: 'input',
              timestamp: Date.now(),
              elementData: elementData,
              value: event.target.value || '',
              inputType: event.inputType || ''
            });
            console.log('✅ Captured input event on:', elementData.tagName, elementData.id || elementData.className);
          }
        } catch (error) {
          console.warn('Error recording input event:', error);
        }
      }, true);

      // Track form submissions
      document.addEventListener('submit', (event) => {
        try {
          const elementData = getElementData(event.target);
          if (elementData) {
            window.recordedEvents.push({
              type: 'submit',
              timestamp: Date.now(),
              elementData: elementData
            });
            console.log('✅ Captured submit event on:', elementData.tagName);
          }
        } catch (error) {
          console.warn('Error recording submit event:', error);
        }
      }, true);

      // Track keyboard events
      document.addEventListener('keydown', (event) => {
        try {
          if (event.key === 'Enter' || event.key === 'Tab') {
            const elementData = getElementData(event.target);
            if (elementData) {
              window.recordedEvents.push({
                type: 'keydown',
                timestamp: Date.now(),
                elementData: elementData,
                key: event.key,
                keyCode: event.keyCode
              });
              console.log('✅ Captured keydown event:', event.key);
            }
          }
        } catch (error) {
          console.warn('Error recording keydown event:', error);
        }
      }, true);

      // Track select changes
      document.addEventListener('change', (event) => {
        try {
          if (event.target.tagName === 'SELECT') {
            const elementData = getElementData(event.target);
            if (elementData) {
              window.recordedEvents.push({
                type: 'select',
                timestamp: Date.now(),
                elementData: elementData,
                value: event.target.value || '',
                selectedText: event.target.options[event.target.selectedIndex]?.text || ''
              });
              console.log('✅ Captured select event on:', elementData.tagName);
            }
          }
        } catch (error) {
          console.warn('Error recording select event:', error);
        }
      }, true);
    });
  }

  /**
   * Collect events from the browser
   */
  async collectEvents() {
    try {
      const events = await this.page.evaluate(() => {
        const events = window.recordedEvents || [];
        const eventCount = events.length;
        window.recordedEvents = []; // Clear collected events
        return { events, eventCount };
      });

      if (events.eventCount > 0) {
        this.eventCount += events.eventCount;
        console.log(chalk.cyan(`📝 Collected ${events.eventCount} events`));
      }

      for (const event of events.events || []) {
        await this.processEvent(event);
      }
    } catch (error) {
      console.warn('Error collecting events:', error.message);
    }
  }

  /**
   * Process a captured event
   */
  async processEvent(event) {
    try {
      console.log('🔄 Processing event:', event.type, event); // Debug log

      // Handle input consolidation for text input events
      if (event.type === 'input') {
        this.handleInputConsolidation(event);
        return; // Don't process immediately, wait for consolidation
      }

      // Use the element data captured in the browser context
      let elementInfo = event.elementData;
      
      if (!elementInfo) {
        console.warn('No element data available for event:', event.type, '- Creating basic record');
        // Create a basic element info object to prevent null errors
        elementInfo = {
          tagName: 'UNKNOWN',
          id: '',
          className: '',
          textContent: '',
          attributes: {},
          xpath: ''
        };
      }

      console.log('📊 Element info for processing:', elementInfo); // Debug log
      
      // Create recording entry immediately for non-input events
      await this.createRecordingEntry(event, elementInfo);

      // Enhance element info if needed
      if (!elementInfo.parentInfo || !elementInfo.formInfo) {
        try {
          // Try to get additional info using CDP, but don't fail if it doesn't work
          const enhancedInfo = await this.page.evaluate((elementData) => {
            try {
              // Try to find the element again using the captured data
              let element = null;
              
              if (elementData.id) {
                element = document.getElementById(elementData.id);
              } else if (elementData.xpath) {
                const result = document.evaluate(elementData.xpath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null);
                element = result.singleNodeValue;
              }
              
              if (!element) return null;
              
              // Get additional info safely
              const parent = element.parentElement;
              const parentInfo = parent ? {
                tagName: parent.tagName,
                attributes: (() => {
                  const attrs = {};
                  if (parent.attributes) {
                    for (let i = 0; i < parent.attributes.length; i++) {
                      const attr = parent.attributes[i];
                      attrs[attr.name] = attr.value;
                    }
                  }
                  return attrs;
                })()
              } : null;
              
              // Find form parent
              let formInfo = null;
              let current = element;
              while (current && current !== document.body) {
                if (current.tagName && current.tagName.toLowerCase() === 'form') {
                  formInfo = {
                    id: current.id || '',
                    name: current.name || '',
                    action: current.action || '',
                    method: current.method || ''
                  };
                  break;
                }
                current = current.parentElement;
              }
              
              return { parentInfo, formInfo };
            } catch (error) {
              return null;
            }
          }, elementInfo);
          
          if (enhancedInfo) {
            elementInfo.parentInfo = enhancedInfo.parentInfo;
            elementInfo.formInfo = enhancedInfo.formInfo;
            elementInfo.isInForm = !!enhancedInfo.formInfo;
          }
        } catch (enhanceError) {
          // Continue without enhancement
        }
      }
      
      await this.createRecordingEntry(event, elementInfo);
      
    } catch (error) {
      console.warn('Error processing event:', error.message);
    }
  }

  /**
   * Handle input consolidation to group consecutive keystrokes
   */
  handleInputConsolidation(event) {
    const elementKey = this.getElementKey(event.elementData);
    
    // Clear any existing timeout for this element
    if (this.pendingInputs.has(elementKey)) {
      clearTimeout(this.pendingInputs.get(elementKey).timeout);
    }
    
    // Set up consolidation for this element
    const consolidationData = {
      event: event,
      timeout: setTimeout(async () => {
        await this.processConsolidatedInput(elementKey);
      }, this.inputConsolidationDelay)
    };
    
    this.pendingInputs.set(elementKey, consolidationData);
  }

  /**
   * Process consolidated input after delay
   */
  async processConsolidatedInput(elementKey) {
    const consolidationData = this.pendingInputs.get(elementKey);
    if (!consolidationData) return;
    
    const event = consolidationData.event;
    this.pendingInputs.delete(elementKey);
    
    // Process the final consolidated input event
    const elementInfo = event.elementData;
    if (elementInfo) {
      await this.createRecordingEntry(event, elementInfo);
    }
  }

  /**
   * Create a recording entry for an event
   */
  async createRecordingEntry(event, elementInfo) {
    console.log('🎯 Creating recording entry for:', event.type, elementInfo.tagName); // Debug log
    
    // Generate XPaths for the element
    const xpaths = this.xpathGenerator.generateXPaths(elementInfo);
    console.log('🔗 Generated XPaths:', xpaths); // Debug log
    
    // Generate locator dictionary
    const dictionary = this.locatorDictionary.generateDictionary(elementInfo, xpaths);
    
    // Map event type to action
    const action = this.mapEventTypeToAction(event.type);
    console.log('⚡ Mapped action:', action, 'from event type:', event.type); // Debug log
    
    // Create recording entry
    const recordingEntry = {
      stepNumber: this.recording.length + 1,
      timestamp: event.timestamp,
      action: action,
      element: {
        tagName: elementInfo.tagName,
        attributes: elementInfo.attributes,
        textContent: elementInfo.textContent,
        outerHTML: elementInfo.outerHTML || `<${elementInfo.tagName.toLowerCase()}>`
      },
      xpaths: xpaths,
      bestXPath: this.xpathGenerator.getBestXPath(xpaths),
      locatorDictionary: dictionary,
      eventData: this.extractEventData(event),
      seleniumCommand: this.generateSeleniumCommand(event, xpaths[0])
    };

    this.recording.push(recordingEntry);
    
    console.log(chalk.green(`Recorded: ${recordingEntry.action} on ${elementInfo.tagName} ${elementInfo.id ? `#${elementInfo.id}` : ''}`));
  }

  /**
   * Generate unique key for element to track input consolidation
   */
  getElementKey(elementData) {
    return elementData.id || elementData.xpath || `${elementData.tagName}_${elementData.className}`;
  }

  /**
   * Get detailed element information using CDP
   */
  async getElementInfo(targetElement) {
    try {
      return await this.page.evaluate((element) => {
        if (!element || !element.tagName) return null;

        try {
          // Get all attributes safely
          const attributes = {};
          if (element.attributes) {
            for (let i = 0; i < element.attributes.length; i++) {
              const attr = element.attributes[i];
              attributes[attr.name] = attr.value;
            }
          }

          // Get parent information safely
          const parent = element.parentElement;
          const parentInfo = parent ? {
            tagName: parent.tagName,
            attributes: (() => {
              const parentAttrs = {};
              if (parent.attributes) {
                for (let i = 0; i < parent.attributes.length; i++) {
                  const attr = parent.attributes[i];
                  parentAttrs[attr.name] = attr.value;
                }
              }
              return parentAttrs;
            })()
          } : null;

          // Get form information safely - use traversal instead of closest
          let formInfo = null;
          let current = element;
          while (current && current !== document.body) {
            if (current.tagName && current.tagName.toLowerCase() === 'form') {
              formInfo = {
                id: current.id || '',
                name: current.name || '',
                action: current.action || '',
                method: current.method || ''
              };
              break;
            }
            current = current.parentElement;
          }

          // Get associated label safely
          let associatedLabel = null;
          try {
            if (element.id) {
              const labelForElement = document.querySelector(`label[for="${element.id}"]`);
              if (labelForElement) {
                associatedLabel = labelForElement.textContent ? labelForElement.textContent.trim() : null;
              }
            }
            
            // Check if element is inside a label
            if (!associatedLabel) {
              let labelParent = element.parentElement;
              while (labelParent && labelParent !== document.body) {
                if (labelParent.tagName && labelParent.tagName.toLowerCase() === 'label') {
                  associatedLabel = labelParent.textContent ? labelParent.textContent.trim() : null;
                  break;
                }
                labelParent = labelParent.parentElement;
              }
            }
          } catch (labelError) {
            // Ignore label lookup errors
          }

          // Calculate element path safely
          const elementPath = [];
          current = element;
          let pathDepth = 0;
          while (current && current !== document.body && pathDepth < 10) {
            try {
              let selector = current.tagName ? current.tagName.toLowerCase() : 'unknown';
              if (current.id) {
                selector += `#${current.id}`;
              } else if (current.className && typeof current.className === 'string') {
                const cleanClassName = current.className.trim().split(/\s+/).join('.');
                if (cleanClassName) {
                  selector += `.${cleanClassName}`;
                }
              }
              elementPath.unshift(selector);
              current = current.parentElement;
              pathDepth++;
            } catch (pathError) {
              break;
            }
          }

          // Get child index safely
          let childIndex = -1;
          try {
            if (element.parentNode && element.parentNode.children) {
              const siblings = Array.from(element.parentNode.children);
              childIndex = siblings.indexOf(element);
            }
          } catch (indexError) {
            // Ignore index calculation errors
          }

          // Get bounding rect safely
          let boundingRect = null;
          try {
            boundingRect = element.getBoundingClientRect();
          } catch (rectError) {
            // Ignore bounding rect errors
          }

          return {
            tagName: element.tagName,
            attributes: attributes,
            textContent: element.textContent ? element.textContent.trim() : '',
            outerHTML: element.outerHTML || '',
            parentInfo: parentInfo,
            formInfo: formInfo,
            associatedLabel: associatedLabel,
            elementPath: elementPath.join(' > '),
            childIndex: childIndex,
            isInForm: !!formInfo,
            boundingRect: boundingRect
          };
        } catch (innerError) {
          console.warn('Inner error in element info extraction:', innerError.message);
          return null;
        }
      }, targetElement);
    } catch (error) {
      console.warn('Error getting element info:', error.message);
      return null;
    }
  }

  /**
   * Map event type to Selenium action
   */
  mapEventTypeToAction(eventType) {
    const actionMap = {
      'click': 'click',
      'input': 'sendKeys',
      'submit': 'submit',
      'keydown': 'keyPress',
      'select': 'selectByVisibleText',
      'navigation': 'navigate'
    };
    
    const action = actionMap[eventType] || eventType || 'unknown';
    console.log('🎯 Action mapping:', eventType, '->', action); // Debug log
    return action;
  }

  /**
   * Extract relevant data from event
   */
  extractEventData(event) {
    const data = {
      type: event.type,
      timestamp: event.timestamp
    };

    switch (event.type) {
      case 'click':
        data.coordinates = event.coordinates;
        data.button = event.button;
        break;
      case 'input':
        data.value = event.value;
        data.inputType = event.inputType;
        break;
      case 'keydown':
        data.key = event.key;
        data.keyCode = event.keyCode;
        break;
      case 'select':
        data.value = event.value;
        data.selectedText = event.selectedText;
        break;
    }

    return data;
  }

  /**
   * Generate Selenium Java command
   */
  generateSeleniumCommand(event, bestXPath) {
    if (!bestXPath) return null;

    const xpath = bestXPath.xpath;
    let command = '';

    switch (event.type) {
      case 'click':
        command = `driver.findElement(By.xpath("${xpath}")).click();`;
        break;
      case 'input':
        const inputValue = event.value || '';
        command = `driver.findElement(By.xpath("${xpath}")).sendKeys("${inputValue}");`;
        break;
      case 'submit':
        command = `driver.findElement(By.xpath("${xpath}")).submit();`;
        break;
      case 'select':
        const selectedText = event.selectedText || '';
        command = `new Select(driver.findElement(By.xpath("${xpath}"))).selectByVisibleText("${selectedText}");`;
        break;
      case 'keydown':
        if (event.key === 'Enter') {
          command = `driver.findElement(By.xpath("${xpath}")).sendKeys(Keys.ENTER);`;
        } else if (event.key === 'Tab') {
          command = `driver.findElement(By.xpath("${xpath}")).sendKeys(Keys.TAB);`;
        }
        break;
    }

    return command;
  }

  /**
   * Wait for interruption signal
   */
  async waitForInterruption() {
    return new Promise((resolve) => {
      // The process will be interrupted by SIGINT/SIGTERM
      // This keeps the process alive until interrupted
      const keepAlive = setInterval(() => {
        if (!this.isRecording) {
          clearInterval(keepAlive);
          resolve();
        }
      }, 1000);
    });
  }

  /**
   * Stop recording and save output
   */
  async stop() {
    if (!this.isRecording) return;
    
    this.isRecording = false;
    console.log(chalk.yellow('\nStopping recording...'));
    
    try {
      // Process any pending input consolidations before saving
      await this.processPendingInputs();
      
      // Save the recording
      await this.saveRecording();
      console.log(chalk.green(`Recording saved to: ${this.options.output}`));
      
      // Print summary
      this.printSummary();
      
    } catch (error) {
      console.error(chalk.red('Error saving recording:', error.message));
    } finally {
      await this.cleanup();
      
      // Only exit if not running in web mode
      if (!this.options.webMode) {
        process.exit(0);
      }
    }
  }

  /**
   * Process any pending input consolidations
   */
  async processPendingInputs() {
    const pendingPromises = [];
    
    for (const [elementKey, consolidationData] of this.pendingInputs.entries()) {
      clearTimeout(consolidationData.timeout);
      pendingPromises.push(this.processConsolidatedInput(elementKey));
    }
    
    if (pendingPromises.length > 0) {
      console.log(chalk.cyan(`Processing ${pendingPromises.length} pending input consolidations...`));
      await Promise.all(pendingPromises);
    }
    
    this.pendingInputs.clear();
  }

  /**
   * Save recording to JSON file
   */
  async saveRecording() {
    const fs = require('fs').promises;
    const output = this.formatter.formatRecording(this.recording, {
      timestamp: new Date().toISOString(),
      totalSteps: this.recording.length,
      url: this.page ? await this.page.url() : 'unknown'
    });
    
    await fs.writeFile(this.options.output, JSON.stringify(output, null, 2));
  }

  /**
   * Print recording summary
   */
  printSummary() {
    console.log(chalk.blue('\n=== Recording Summary ==='));
    console.log(chalk.white(`Total steps recorded: ${this.recording.length}`));
    
    const actionCounts = this.recording.reduce((acc, step) => {
      acc[step.action] = (acc[step.action] || 0) + 1;
      return acc;
    }, {});
    
    console.log(chalk.white('Actions recorded:'));
    Object.entries(actionCounts).forEach(([action, count]) => {
      console.log(chalk.gray(`  ${action}: ${count}`));
    });
    
    console.log(chalk.blue('========================\n'));
  }

  /**
   * Cleanup resources
   */
  async cleanup() {
    try {
      if (this.client) {
        await this.client.detach();
      }
      if (this.browser) {
        await this.browser.close();
      }
    } catch (error) {
      console.warn('Error during cleanup:', error.message);
    }
  }
}

module.exports = SeleniumRecorder;