# 🎯 Selenium Recorder Web Interface

A modern, real-time web interface for the Selenium Recording tool with live logging and WebSocket communication.

## ✨ Features

### 🖥️ Modern Web UI
- **Clean, responsive design** with gradient background and glassmorphism effects
- **Real-time status indicators** showing connection and recording state
- **Intuitive form controls** for all recording configuration options
- **Statistics dashboard** with live metrics during recording

### 📊 Live Activity Log
- **Real-time event streaming** via WebSockets
- **Color-coded log levels** (Info, Success, Warning, Error)
- **Timestamp tracking** for all events
- **Auto-scroll functionality** with manual override
- **Log export** to text file with timestamp
- **Clear log** functionality for fresh sessions

### 🎮 Recording Controls
- **One-click start/stop** recording with visual feedback
- **URL input** with file browser support for local HTML files
- **Advanced options**: Input delay, Chrome port, headless mode
- **Custom output filename** for recording results
- **Download recorded results** directly from the interface

### 📈 Live Statistics
- **Total Steps** recorded in real-time
- **Events Collected** counter
- **Average XPath Score** calculation
- **Recording Timer** showing elapsed time

## 🚀 Quick Start

### 1. Start the Web Server
```bash
# Start the web interface
npm run web

# Or use the development alias
npm run dev
```

### 2. Open Your Browser
Navigate to: **http://localhost:3001**

### 3. Configure Recording
- **URL**: Enter the target URL or use the file browser for local HTML
- **Output File**: Specify the JSON output filename
- **Input Delay**: Set consolidation delay for input events (500ms recommended)
- **Chrome Port**: Chrome debugging port (default: 9222)
- **Headless Mode**: Enable for background recording

### 4. Start Recording
1. Click **"Start Recording"** button
2. Watch the **real-time logs** in the activity panel
3. Interact with the browser that opens
4. Monitor **live statistics** as events are captured
5. Click **"Stop Recording"** when finished
6. **Download** the generated JSON file

## 🔧 Technical Architecture

### Frontend
- **Pure JavaScript** (ES6+) with modern APIs
- **WebSocket client** for real-time communication
- **Responsive CSS Grid** layout
- **CSS animations** and transitions for smooth UX

### Backend
- **Express.js** web server
- **WebSocket server** for real-time events
- **Chrome CDP integration** via existing recorder
- **File download** API for results

### Communication Flow
```
Browser UI ←→ WebSocket ←→ Express Server ←→ Chrome CDP Recorder
```

## 📁 File Structure

```
web/
├── index.html          # Main web interface
├── styles.css          # Modern styling with glassmorphism
├── app.js             # Frontend JavaScript + WebSocket client
└── server.js          # Express + WebSocket server
```

## 🎨 UI Components

### Header Section
- **Tool branding** with animated status indicator
- **Connection status** with real-time updates
- **Recording state** visual feedback

### Control Panel
- **Configuration form** with validation
- **Action buttons** with state management
- **Statistics grid** with live updates

### Activity Log Panel
- **Real-time event streaming**
- **Log level filtering** and highlighting
- **Export/clear controls**
- **Auto-scroll** with manual override

## 🔗 API Endpoints

### WebSocket Events
- `start_recording` - Initiate recording with config
- `stop_recording` - Stop active recording
- `get_status` - Request current status

### HTTP Routes
- `GET /` - Main web interface
- `GET /download/:filename` - Download recording files
- `GET /api/recordings` - List available recordings

## 🎯 Usage Examples

### Basic Recording
1. Enter URL: `https://example.com`
2. Set output: `my-recording.json`
3. Click "Start Recording"
4. Interact with the page
5. Click "Stop Recording"
6. Download results

### Local File Testing
1. Click the folder icon to browse for local HTML files
2. Select your test page
3. Configure input delay (500ms recommended)
4. Start recording and test your local application

### Headless Recording
1. Enable "Headless Mode" checkbox
2. Configure all other options
3. Start recording (no browser window will appear)
4. Monitor progress via logs and statistics
5. Download results when complete

## 🔧 Configuration Options

| Option | Default | Description |
|--------|---------|-------------|
| **URL** | - | Target webpage or local file path |
| **Output File** | `web-recording.json` | JSON output filename |
| **Input Delay** | `500ms` | Consolidation delay for keystrokes |
| **Chrome Port** | `9222` | Chrome debugging port |
| **Headless Mode** | `false` | Run browser in background |

## 📊 Real-time Features

- ✅ **Live event counting** as interactions are captured
- ✅ **Real-time XPath score** averaging
- ✅ **Recording timer** with MM:SS format
- ✅ **Connection status** monitoring
- ✅ **Error handling** with user feedback
- ✅ **Activity logging** with timestamps

## 🌐 Browser Compatibility

- ✅ **Chrome** 90+ (Recommended)
- ✅ **Firefox** 88+
- ✅ **Safari** 14+
- ✅ **Edge** 90+

## 🚀 Production Deployment

For production use, consider:
- Adding authentication
- Implementing HTTPS
- Adding rate limiting
- Setting up reverse proxy
- Monitoring and logging

---

**Ready to record! 🎬** Start the web server and open your browser to begin creating automated Selenium tests with the intuitive web interface.