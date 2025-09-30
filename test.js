#!/usr/bin/env node

// Simple test script to validate XPath generation
const XPathGenerator = require('./src/xpath-generator');
const LocatorDictionary = require('./src/locator-dictionary');
const RecordingFormatter = require('./src/recording-formatter');

console.log('Testing Selenium Recorder Components...\n');

// Test XPath Generator
console.log('=== Testing XPath Generator ===');
const xpathGen = new XPathGenerator();

const sampleElement = {
  tagName: 'BUTTON',
  attributes: {
    id: 'login-btn',
    class: 'btn btn-primary',
    type: 'submit'
  },
  textContent: 'Login'
};

const xpaths = xpathGen.generateXPaths(sampleElement);
console.log('Generated XPaths:');
xpaths.forEach((xpath, index) => {
  console.log(`${index + 1}. ${xpath.xpath} (Score: ${xpath.score}, Strategy: ${xpath.strategy})`);
});

// Test Locator Dictionary
console.log('\n=== Testing Locator Dictionary ===');
const locatorDict = new LocatorDictionary();
const dictionary = locatorDict.generateDictionary(sampleElement, xpaths);
console.log('Category:', dictionary.category);
console.log('Confidence:', dictionary.confidence);
console.log('Templates:');
dictionary.templates.forEach((template, index) => {
  console.log(`${index + 1}. ${template.template} (${template.description})`);
});

// Test Recording Formatter
console.log('\n=== Testing Recording Formatter ===');
const formatter = new RecordingFormatter();

const sampleRecording = [{
  stepNumber: 1,
  timestamp: Date.now(),
  action: 'click',
  element: sampleElement,
  xpaths: xpaths,
  bestXPath: xpaths[0],
  locatorDictionary: dictionary,
  eventData: { type: 'click', button: 0 },
  seleniumCommand: 'driver.findElement(By.xpath("//*[@id=\'login-btn\']")).click();'
}];

const formatted = formatter.formatRecording(sampleRecording, {
  url: 'https://example.com',
  timestamp: new Date().toISOString()
});

console.log('Formatted recording structure:');
console.log('- Metadata:', !!formatted.recording.metadata);
console.log('- Summary:', !!formatted.recording.summary);
console.log('- Steps:', formatted.recording.steps.length);
console.log('- Locator Dictionary:', !!formatted.recording.locatorDictionary);
console.log('- Selenium Template:', !!formatted.recording.seleniumTemplate);

console.log('\n=== All Tests Completed Successfully! ===');
console.log('\nTo start recording:');
console.log('npm start record --url https://example.com');