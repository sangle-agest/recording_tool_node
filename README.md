# 🎯 Selenium Recorder - Chrome CDP Browser Automation Tool

A powerful Node.js tool that records browser interactions and generates smart XPath locators for Selenium Java automation. Features a modern web interface with real-time logging and comprehensive recording capabilities.

![Selenium Recorder Demo](https://img.shields.io/badge/Node.js-Chrome%20CDP-green) ![License](https://img.shields.io/badge/license-MIT-blue) ![Version](https://img.shields.io/badge/version-1.0.0-orange)

## ✨ Features

### 🔥 Core Recording Capabilities
- **Smart XPath Generation**: 7 different strategies with 0-100 scoring system
- **Input Consolidation**: Reduces redundant keystrokes by 60%+ for cleaner recordings
- **Dynamic Locator Templates**: Reusable patterns with `%s` placeholders for automation
- **Real-time Event Capture**: Live browser interaction recording via Chrome DevTools Protocol

### 🎨 Modern Web Interface
- **Professional UI**: Beautiful gradient design with glassmorphism effects
- **Live Statistics**: Real-time recording metrics and quality scores
- **File Management**: Built-in browser for recordings with download/view capabilities
- **Persistent Server**: No crashes when stopping recordings - seamless experience

### 🛠 Technical Excellence
- **Chrome CDP Integration**: Direct browser automation without external dependencies
- **WebSocket Real-time**: Live updates and bidirectional communication
- **Input Consolidation**: Smart grouping of consecutive keystrokes
- **Quality Metrics**: XPath scoring and validation recommendations

## 🚀 Quick Start

### Prerequisites
- Node.js 14+ 
- Chrome/Chromium browser
- Git

### Installation

```bash
# Clone the repository
git clone git@github.com:sangle-agest/recording_tool_node.git
cd recording_tool_node
## 📋 Usage Examples

### Web Interface
1. **Start Server**: `npm run web`
2. **Open Browser**: Navigate to `http://localhost:3001`
3. **Configure Recording**: Set URL, output file, and options
4. **Start Recording**: Click "Start Recording" and interact with your site
5. **Stop & Download**: Click "Stop Recording" and download the JSON file

### Generated Output
```json
{
  "recording": {
    "metadata": {
      "totalSteps": 25,
      "averageXPathScore": 44.5,
      "startUrl": "https://example.com"
    },
    "steps": [
      {
        "action": "click",
        "element": {
          "tagName": "BUTTON",
          "attributes": { "id": "submit-btn" }
        },
        "locators": {
          "primary": {
            "xpath": "//*[@id='submit-btn']",
            "score": 90,
            "strategy": "ById"
          }
        },
        "selenium": {
          "webDriverCode": "driver.findElement(By.xpath(\"//*[@id='submit-btn']\")).click();"
        }
      }
    ]
  }
}
```

## 🏗 Project Structure

```
├── src/                          # Core recording engine
│   ├── recorder.js              # Main Chrome CDP recorder
│   ├── xpath-generator.js       # Smart XPath generation with scoring
│   ├── locator-dictionary.js    # Dynamic template generation
│   └── recording-formatter.js   # JSON output formatting
├── web/                          # Web interface
│   ├── index.html              # Modern UI with file browser
│   ├── styles.css              # Professional styling
│   ├── app.js                  # Real-time WebSocket client
│   └── server.js               # Express + WebSocket server
├── recordings/                   # Output directory for recordings
├── index.js                      # CLI interface
└── package.json                  # Dependencies and scripts
```

## 🎯 Key Features Deep Dive

### Smart XPath Generation
- **ID-based**: `90 points` - Most reliable selectors
- **Name attribute**: `60 points` - Good for form elements  
- **Text content**: `45 points` - Human-readable selectors
- **CSS classes**: `30 points` - Styling-based selection
- **Relative paths**: `25 points` - Parent-child relationships
- **Attributes**: `15 points` - Data attributes and properties
- **Position**: `5 points` - Last resort positional selectors

### Input Consolidation
Converts this:
```
keyPress: "H"
keyPress: "e" 
keyPress: "l"
keyPress: "l"
keyPress: "o"
```

Into this:
```
sendKeys: "Hello"
```

### Dynamic Templates
```json
{
  "template": "//input[@name='%s']",
  "example": "username",
  "description": "Find input by name attribute"
}
```

## 📊 Recording Quality Metrics

- **High Quality XPaths** (70-100): ID, name, test attributes
- **Medium Quality XPaths** (30-69): Classes, text content, relative paths
- **Low Quality XPaths** (0-29): Position-based, generic attributes

## 🔧 Configuration Options

### Web Interface Options
- **URL**: Target website or local file
- **Output File**: Custom recording filename
- **Input Delay**: Consolidation delay (100-5000ms)
- **Chrome Port**: DevTools debugging port
- **Headless Mode**: Run browser in background

### CLI Options
```bash
Options:
  -o, --output <file>    Output JSON file (default: "recording.json")
  -p, --port <port>      Chrome debugging port (default: "9222")
  --input-delay <ms>     Input consolidation delay (default: "1000")
  -h, --headless         Run in headless mode
  --help                 Display help
```

## 🌟 Advanced Features

### File Management
- **Organized Storage**: All recordings saved to `recordings/` folder
- **File Browser**: Built-in UI for viewing and downloading recordings
- **Auto-refresh**: File list updates after each recording
- **Metadata Display**: File size, date, and location information

### Real-time Monitoring
- **Live Statistics**: Step count, event collection, XPath scores
- **Activity Logs**: Categorized messages (info, success, warning, error)
- **Recording Timer**: Live duration tracking
- **Status Indicators**: Visual feedback for recording state

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- Chrome DevTools Protocol for browser automation
- Puppeteer for Chrome integration
- Express.js and WebSocket for real-time communication
- All the open-source contributors who made this possible

## 📞 Support

If you encounter any issues or have questions:
- Open an issue on GitHub
- Check the documentation
- Review the example recordings

---

**Made with ❤️ for the automation testing community**

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## License

MIT License - see LICENSE file for details.