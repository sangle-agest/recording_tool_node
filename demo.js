const puppeteer = require('puppeteer-core');
const path = require('path');
const fs = require('fs');

async function demoRecording() {
  console.log('Demo: Simulating user interactions for recording...');
  
  // Find Chrome executable
  const possiblePaths = [
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium-browser',
    '/usr/bin/chromium',
    '/snap/bin/chromium'
  ];
  
  let executablePath = null;
  for (const path of possiblePaths) {
    if (fs.existsSync(path)) {
      executablePath = path;
      break;
    }
  }
  
  if (!executablePath) {
    throw new Error('Chrome/Chromium not found');
  }

  const browser = await puppeteer.launch({
    executablePath,
    headless: false,
    devtools: false,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  try {
    const page = await browser.newPage();
    const testPagePath = path.join(__dirname, 'test-page.html');
    await page.goto(`file://${testPagePath}`);
    
    console.log('Page loaded, simulating user interactions...');
    
    // Simulate typing in username
    await page.click('#username');
    await page.type('#username', 'john.doe');
    await page.waitForTimeout(500);
    
    // Simulate typing in email
    await page.click('#email');
    await page.type('#email', 'john@example.com');
    await page.waitForTimeout(500);
    
    // Simulate typing in password
    await page.click('#password');
    await page.type('#password', 'secretpassword');
    await page.waitForTimeout(500);
    
    // Simulate selecting from dropdown
    await page.click('#country');
    await page.select('#country', 'us');
    await page.waitForTimeout(500);
    
    // Simulate checking checkbox
    await page.click('#newsletter');
    await page.waitForTimeout(500);
    
    // Simulate clicking radio button
    await page.click('input[name="gender"][value="male"]');
    await page.waitForTimeout(500);
    
    // Simulate clicking submit button
    await page.click('#submit-btn');
    await page.waitForTimeout(1000);
    
    // Handle alert
    page.on('dialog', async dialog => {
      console.log('Alert appeared:', dialog.message());
      await dialog.accept();
    });
    
    console.log('Demo interactions completed!');
    
  } finally {
    await browser.close();
  }
}

// Create a simple element info for testing
const sampleElementInfo = {
  tagName: 'INPUT',
  attributes: {
    id: 'username',
    name: 'username',
    type: 'text',
    placeholder: 'Enter your username'
  },
  textContent: '',
  outerHTML: '<input type="text" id="username" name="username" placeholder="Enter your username">'
};

// Test XPath generation
const XPathGenerator = require('./src/xpath-generator');
const LocatorDictionary = require('./src/locator-dictionary');

console.log('\n=== Testing with Sample Element ===');
const xpathGen = new XPathGenerator();
const xpaths = xpathGen.generateXPaths(sampleElementInfo);

console.log('Generated XPaths for username input:');
xpaths.forEach((xpath, index) => {
  console.log(`${index + 1}. ${xpath.xpath} (Score: ${xpath.score})`);
});

const locatorDict = new LocatorDictionary();
const dictionary = locatorDict.generateDictionary(sampleElementInfo, xpaths);

console.log('\nDynamic Templates:');
dictionary.templates.forEach((template, index) => {
  console.log(`${index + 1}. ${template.template} - ${template.description}`);
  console.log(`   Example: ${template.example}`);
});

if (process.argv.includes('--demo')) {
  demoRecording().catch(console.error);
} else {
  console.log('\nTo run interactive demo: node demo.js --demo');
}