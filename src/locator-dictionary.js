class LocatorDictionary {
  constructor() {
    this.patterns = [
      {
        name: 'button',
        detector: this.isButton,
        template: this.generateButtonTemplate
      },
      {
        name: 'input',
        detector: this.isInput,
        template: this.generateInputTemplate
      },
      {
        name: 'link',
        detector: this.isLink,
        template: this.generateLinkTemplate
      },
      {
        name: 'dropdown',
        detector: this.isDropdown,
        template: this.generateDropdownTemplate
      },
      {
        name: 'checkbox',
        detector: this.isCheckbox,
        template: this.generateCheckboxTemplate
      },
      {
        name: 'radio',
        detector: this.isRadio,
        template: this.generateRadioTemplate
      },
      {
        name: 'table_cell',
        detector: this.isTableCell,
        template: this.generateTableCellTemplate
      },
      {
        name: 'form_field',
        detector: this.isFormField,
        template: this.generateFormFieldTemplate
      }
    ];
  }

  /**
   * Analyze element and generate dynamic XPath templates
   * @param {Object} elementInfo - Element information from CDP
   * @param {Array} xpaths - Generated XPaths for the element
   * @returns {Object} Dictionary entry with templates
   */
  generateDictionary(elementInfo, xpaths) {
    const dictionary = {
      category: 'unknown',
      templates: [],
      staticXPaths: xpaths,
      confidence: 0
    };

    for (const pattern of this.patterns) {
      if (pattern.detector.call(this, elementInfo)) {
        dictionary.category = pattern.name;
        dictionary.templates = pattern.template.call(this, elementInfo, xpaths);
        dictionary.confidence = this.calculateConfidence(elementInfo, pattern.name);
        break;
      }
    }

    return dictionary;
  }

  /**
   * Check if element is a button
   */
  isButton(elementInfo) {
    const tag = elementInfo.tagName.toLowerCase();
    const type = elementInfo.attributes?.type?.toLowerCase();
    const role = elementInfo.attributes?.role?.toLowerCase();
    
    return tag === 'button' || 
           (tag === 'input' && ['button', 'submit', 'reset'].includes(type)) ||
           role === 'button' ||
           (elementInfo.attributes?.class && 
            elementInfo.attributes.class.match(/\b(btn|button|submit)\b/i));
  }

  /**
   * Generate button templates
   */
  generateButtonTemplate(elementInfo, xpaths) {
    const templates = [];
    
    // Template by text content
    if (elementInfo.textContent) {
      templates.push({
        template: `//button[normalize-space(text())='%s']`,
        placeholder: 'button_text',
        example: elementInfo.textContent.trim(),
        description: 'Find button by exact text content'
      });
      
      templates.push({
        template: `//button[contains(normalize-space(text()), '%s')]`,
        placeholder: 'partial_text',
        example: elementInfo.textContent.trim().substring(0, 10),
        description: 'Find button by partial text content'
      });
    }

    // Template by class pattern
    if (elementInfo.attributes?.class) {
      const classes = elementInfo.attributes.class.split(/\s+/);
      const buttonClass = classes.find(cls => cls.match(/btn|button/i));
      if (buttonClass) {
        templates.push({
          template: `//button[contains(@class, '%s')]`,
          placeholder: 'button_class',
          example: buttonClass,
          description: 'Find button by CSS class'
        });
      }
    }

    // Template by type
    if (elementInfo.tagName.toLowerCase() === 'input') {
      templates.push({
        template: `//input[@type='%s']`,
        placeholder: 'input_type',
        example: elementInfo.attributes?.type || 'button',
        description: 'Find input button by type'
      });
    }

    return templates;
  }

  /**
   * Check if element is an input field
   */
  isInput(elementInfo) {
    const tag = elementInfo.tagName.toLowerCase();
    const type = elementInfo.attributes?.type?.toLowerCase();
    
    return tag === 'input' && 
           !['button', 'submit', 'reset', 'checkbox', 'radio'].includes(type);
  }

  /**
   * Generate input field templates
   */
  generateInputTemplate(elementInfo, xpaths) {
    const templates = [];
    
    // Template by name
    if (elementInfo.attributes?.name) {
      templates.push({
        template: `//input[@name='%s']`,
        placeholder: 'field_name',
        example: elementInfo.attributes.name,
        description: 'Find input by name attribute'
      });
    }

    // Template by placeholder
    if (elementInfo.attributes?.placeholder) {
      templates.push({
        template: `//input[@placeholder='%s']`,
        placeholder: 'placeholder_text',
        example: elementInfo.attributes.placeholder,
        description: 'Find input by placeholder text'
      });
    }

    // Template by type
    if (elementInfo.attributes?.type) {
      templates.push({
        template: `//input[@type='%s']`,
        placeholder: 'input_type',
        example: elementInfo.attributes.type,
        description: 'Find input by type attribute'
      });
    }

    // Template by label association
    if (elementInfo.associatedLabel) {
      templates.push({
        template: `//label[normalize-space(text())='%s']/following-sibling::input`,
        placeholder: 'label_text',
        example: elementInfo.associatedLabel,
        description: 'Find input by associated label text'
      });
    }

    return templates;
  }

  /**
   * Check if element is a link
   */
  isLink(elementInfo) {
    return elementInfo.tagName.toLowerCase() === 'a';
  }

  /**
   * Generate link templates
   */
  generateLinkTemplate(elementInfo, xpaths) {
    const templates = [];
    
    // Template by text content
    if (elementInfo.textContent) {
      templates.push({
        template: `//a[normalize-space(text())='%s']`,
        placeholder: 'link_text',
        example: elementInfo.textContent.trim(),
        description: 'Find link by exact text content'
      });
    }

    // Template by href pattern
    if (elementInfo.attributes?.href) {
      const href = elementInfo.attributes.href;
      const urlParts = href.split('/').filter(part => part && !part.includes('.'));
      if (urlParts.length > 0) {
        templates.push({
          template: `//a[contains(@href, '%s')]`,
          placeholder: 'url_fragment',
          example: urlParts[urlParts.length - 1],
          description: 'Find link by URL fragment'
        });
      }
    }

    return templates;
  }

  /**
   * Check if element is a dropdown/select
   */
  isDropdown(elementInfo) {
    const tag = elementInfo.tagName.toLowerCase();
    const role = elementInfo.attributes?.role?.toLowerCase();
    
    return tag === 'select' || 
           role === 'combobox' ||
           role === 'listbox';
  }

  /**
   * Generate dropdown templates
   */
  generateDropdownTemplate(elementInfo, xpaths) {
    const templates = [];
    
    // Template by name
    if (elementInfo.attributes?.name) {
      templates.push({
        template: `//select[@name='%s']`,
        placeholder: 'select_name',
        example: elementInfo.attributes.name,
        description: 'Find select dropdown by name'
      });
    }

    // Template for option selection
    templates.push({
      template: `//select[@name='%s']/option[normalize-space(text())='%s']`,
      placeholder: 'select_name,option_text',
      example: `${elementInfo.attributes?.name || 'dropdown'},Option Text`,
      description: 'Find specific option in dropdown'
    });

    return templates;
  }

  /**
   * Check if element is a checkbox
   */
  isCheckbox(elementInfo) {
    return elementInfo.tagName.toLowerCase() === 'input' && 
           elementInfo.attributes?.type?.toLowerCase() === 'checkbox';
  }

  /**
   * Generate checkbox templates
   */
  generateCheckboxTemplate(elementInfo, xpaths) {
    const templates = [];
    
    templates.push({
      template: `//input[@type='checkbox' and @name='%s']`,
      placeholder: 'checkbox_name',
      example: elementInfo.attributes?.name || 'checkbox',
      description: 'Find checkbox by name'
    });

    if (elementInfo.associatedLabel) {
      templates.push({
        template: `//label[normalize-space(text())='%s']/input[@type='checkbox']`,
        placeholder: 'checkbox_label',
        example: elementInfo.associatedLabel,
        description: 'Find checkbox by label text'
      });
    }

    return templates;
  }

  /**
   * Check if element is a radio button
   */
  isRadio(elementInfo) {
    return elementInfo.tagName.toLowerCase() === 'input' && 
           elementInfo.attributes?.type?.toLowerCase() === 'radio';
  }

  /**
   * Generate radio button templates
   */
  generateRadioTemplate(elementInfo, xpaths) {
    const templates = [];
    
    templates.push({
      template: `//input[@type='radio' and @name='%s' and @value='%s']`,
      placeholder: 'radio_name,radio_value',
      example: `${elementInfo.attributes?.name || 'radio'},${elementInfo.attributes?.value || 'value'}`,
      description: 'Find radio button by name and value'
    });

    return templates;
  }

  /**
   * Check if element is a table cell
   */
  isTableCell(elementInfo) {
    const tag = elementInfo.tagName.toLowerCase();
    return tag === 'td' || tag === 'th';
  }

  /**
   * Generate table cell templates
   */
  generateTableCellTemplate(elementInfo, xpaths) {
    const templates = [];
    
    if (elementInfo.textContent) {
      templates.push({
        template: `//td[normalize-space(text())='%s']`,
        placeholder: 'cell_text',
        example: elementInfo.textContent.trim(),
        description: 'Find table cell by text content'
      });
    }

    templates.push({
      template: `//table//tr[%s]//td[%s]`,
      placeholder: 'row_number,column_number',
      example: '1,1',
      description: 'Find table cell by row and column position'
    });

    return templates;
  }

  /**
   * Check if element is within a form
   */
  isFormField(elementInfo) {
    return elementInfo.isInForm || 
           (elementInfo.parentInfo && 
            elementInfo.parentInfo.tagName?.toLowerCase() === 'form');
  }

  /**
   * Generate form field templates
   */
  generateFormFieldTemplate(elementInfo, xpaths) {
    const templates = [];
    
    if (elementInfo.formInfo && elementInfo.formInfo.id) {
      templates.push({
        template: `//form[@id='%s']//%s[@name='%s']`,
        placeholder: 'form_id,element_tag,field_name',
        example: `${elementInfo.formInfo.id},input,${elementInfo.attributes?.name || 'field'}`,
        description: 'Find form field within specific form'
      });
    }

    return templates;
  }

  /**
   * Calculate confidence score for pattern detection
   */
  calculateConfidence(elementInfo, category) {
    let confidence = 50; // Base confidence

    // Increase confidence based on specific attributes
    switch (category) {
      case 'button':
        if (elementInfo.textContent) confidence += 20;
        if (elementInfo.attributes?.type === 'button') confidence += 20;
        break;
      case 'input':
        if (elementInfo.attributes?.name) confidence += 20;
        if (elementInfo.attributes?.type) confidence += 15;
        break;
      case 'link':
        if (elementInfo.attributes?.href) confidence += 25;
        break;
      // Add more cases as needed
    }

    return Math.min(100, confidence);
  }

  /**
   * Get all supported categories
   */
  getSupportedCategories() {
    return this.patterns.map(pattern => pattern.name);
  }
}

module.exports = LocatorDictionary;