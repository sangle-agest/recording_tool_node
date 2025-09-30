#!/usr/bin/env node

const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');

async function testRecorder() {
  console.log('🧪 Testing Selenium Recorder with automated interactions...');
  
  // Find Chrome executable
  const possiblePaths = [
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium-browser',
    '/usr/bin/chromium',
    '/snap/bin/chromium'
  ];
  
  let executablePath = null;
  for (const chromePath of possiblePaths) {
    if (fs.existsSync(chromePath)) {
      executablePath = chromePath;
      break;
    }
  }
  
  if (!executablePath) {
    throw new Error('Chrome/Chromium not found');
  }

  // Start the recorder in the background
  const { spawn } = require('child_process');
  const testPagePath = path.join(__dirname, 'test-page.html');
  const recorder = spawn('npm', ['start', 'record', `file://${testPagePath}`, '--output', 'test-recording.json'], {
    cwd: __dirname,
    stdio: 'pipe'
  });

  // Wait a bit for the recorder to start
  await new Promise(resolve => setTimeout(resolve, 3000));

  // Launch a separate browser to interact with the page
  const browser = await puppeteer.launch({
    executablePath,
    headless: false,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  try {
    const page = await browser.newPage();
    await page.goto(`file://${testPagePath}`);
    
    console.log('🎯 Performing test interactions...');
    
    // Simulate user interactions
    await page.click('#username');
    await page.type('#username', 'testuser', { delay: 100 });
    
    await page.click('#email');
    await page.type('#email', 'test@example.com', { delay: 100 });
    
    await page.click('#password');
    await page.type('#password', 'testpass', { delay: 100 });
    
    await page.select('#country', 'us');
    
    await page.click('#newsletter');
    
    await page.click('input[name="gender"][value="male"]');
    
    await page.click('#submit-btn');
    
    // Wait for form submission alert
    await page.waitForTimeout(2000);
    
    console.log('✅ Test interactions completed');
    
  } finally {
    await browser.close();
    
    // Stop the recorder
    recorder.kill('SIGINT');
    
    // Wait for recorder to finish
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Check if recording was created
    if (fs.existsSync('test-recording.json')) {
      const recording = JSON.parse(fs.readFileSync('test-recording.json', 'utf8'));
      console.log(`📊 Recording created with ${recording.recording.steps.length} steps`);
      
      if (recording.recording.steps.length > 0) {
        console.log('🎉 SUCCESS: Events were captured successfully!');
        console.log('\nSample captured step:');
        console.log(JSON.stringify(recording.recording.steps[0], null, 2));
      } else {
        console.log('⚠️ WARNING: No steps were recorded');
      }
    } else {
      console.log('❌ ERROR: No recording file was created');
    }
  }
}

if (require.main === module) {
  testRecorder().catch(console.error);
}