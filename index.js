const { program } = require('commander');
const chalk = require('chalk');
const SeleniumRecorder = require('./src/recorder');

program
  .name('selenium-recorder')
  .description('Record browser interactions and generate smart XPath locators for Selenium Java')
  .version('1.0.0');

program
  .command('record [url]')
  .description('Start recording browser interactions')
  .option('-o, --output <file>', 'Output JSON file', 'recording.json')
  .option('-p, --port <port>', 'Chrome debugging port', '9222')
  .option('-u, --url <url>', 'Initial URL to navigate to')
  .option('-h, --headless', 'Run in headless mode', false)
  .option('--input-delay <ms>', 'Input consolidation delay in milliseconds', '1000')
  .action(async (url, options) => {
    try {
      console.log(chalk.green('Starting Selenium Recorder...'));
      
      // Use positional URL argument if provided, otherwise use --url option
      if (url) {
        options.url = url;
      }
      
      if (options.url) {
        console.log(chalk.blue(`Will navigate to: ${options.url}`));
      }
      
      // Convert input delay to number
      if (options.inputDelay) {
        options.inputDelay = parseInt(options.inputDelay, 10);
      }
      
      const recorder = new SeleniumRecorder(options);
      await recorder.start();
    } catch (error) {
      console.error(chalk.red('Error:', error.message));
      process.exit(1);
    }
  });

program.parse();