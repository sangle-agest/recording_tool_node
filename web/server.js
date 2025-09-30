const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const path = require('path');
const fs = require('fs').promises;
const chalk = require('chalk');

const SeleniumRecorder = require('../src/recorder');

// Function to strip ANSI color codes
function stripAnsiCodes(text) {
    return text.replace(/\x1b\[[0-9;]*m/g, '');
}

class WebRecorderServer {
    constructor(port = 3001) {
        this.port = port;
        this.app = express();
        this.server = http.createServer(this.app);
        this.wss = new WebSocket.Server({ server: this.server });
        this.clients = new Set();
        this.currentRecorder = null;
        this.isRecording = false;
        
        this.setupExpress();
        this.setupWebSocket();
    }

    setupExpress() {
        // Serve static files from web directory
        this.app.use(express.static(path.join(__dirname)));
        this.app.use(express.json());

        // Main route
        this.app.get('/', (req, res) => {
            res.sendFile(path.join(__dirname, 'index.html'));
        });

        // Download route for recording files
        this.app.get('/download/:filename', async (req, res) => {
            try {
                const filename = req.params.filename;
                // First try recordings folder, then fallback to root
                let filePath = path.join(__dirname, '..', 'recordings', filename);
                
                try {
                    await fs.access(filePath);
                } catch {
                    // Fallback to root directory for backward compatibility
                    filePath = path.join(__dirname, '..', filename);
                    await fs.access(filePath);
                }
                
                res.download(filePath, filename, (err) => {
                    if (err) {
                        console.error('Download error:', err);
                        res.status(404).send('File not found');
                    }
                });
            } catch (error) {
                res.status(404).send('File not found');
            }
        });

        // API endpoint to get available recordings
        this.app.get('/api/recordings', async (req, res) => {
            try {
                const recordings = [];
                
                // Check recordings folder first
                const recordingsDir = path.join(__dirname, '..', 'recordings');
                try {
                    const files = await fs.readdir(recordingsDir);
                    for (const file of files) {
                        if (file.endsWith('.json')) {
                            const filePath = path.join(recordingsDir, file);
                            const stats = await fs.stat(filePath);
                            recordings.push({
                                filename: file,
                                size: stats.size,
                                modified: stats.mtime,
                                location: 'recordings'
                            });
                        }
                    }
                } catch (err) {
                    // Recordings folder doesn't exist or is empty
                }
                
                // Also check root directory for legacy files
                const rootFiles = await fs.readdir(path.join(__dirname, '..'));
                for (const file of rootFiles) {
                    if (file.endsWith('.json') && file !== 'package.json' && file !== 'package-lock.json') {
                        const filePath = path.join(__dirname, '..', file);
                        const stats = await fs.stat(filePath);
                        recordings.push({
                            filename: file,
                            size: stats.size,
                            modified: stats.mtime,
                            location: 'root'
                        });
                    }
                }
                
                // Sort by modification date (newest first)
                recordings.sort((a, b) => new Date(b.modified) - new Date(a.modified));
                
                res.json(recordings);
            } catch (error) {
                res.status(500).json({ error: 'Failed to list recordings' });
            }
        });
    }

    setupWebSocket() {
        this.wss.on('connection', (ws) => {
            this.clients.add(ws);
            console.log(chalk.green('Client connected. Total clients:', this.clients.size));
            
            // Send welcome message
            this.sendToClient(ws, {
                type: 'log',
                level: 'success',
                message: 'Connected to Selenium Recorder server'
            });

            ws.on('message', async (message) => {
                try {
                    const data = JSON.parse(message);
                    await this.handleWebSocketMessage(ws, data);
                } catch (error) {
                    console.error('Error handling WebSocket message:', error);
                    this.sendToClient(ws, {
                        type: 'error',
                        message: `Error processing message: ${error.message}`
                    });
                }
            });

            ws.on('close', () => {
                this.clients.delete(ws);
                console.log(chalk.yellow('Client disconnected. Total clients:', this.clients.size));
            });

            ws.on('error', (error) => {
                console.error('WebSocket error:', error);
                this.clients.delete(ws);
            });
        });
    }

    async handleWebSocketMessage(ws, data) {
        switch (data.type) {
            case 'start_recording':
                await this.startRecording(ws, data.config);
                break;
            case 'stop_recording':
                await this.stopRecording(ws);
                break;
            case 'get_status':
                this.sendToClient(ws, {
                    type: 'status',
                    status: this.isRecording ? 'recording' : 'ready'
                });
                break;
        }
    }

    async startRecording(ws, config) {
        if (this.isRecording) {
            this.sendToClient(ws, {
                type: 'error',
                message: 'Recording is already in progress'
            });
            return;
        }

        try {
            this.isRecording = true;
            
            // Broadcast status update to all clients
            this.broadcast({
                type: 'status',
                status: 'starting'
            });

            this.broadcast({
                type: 'log',
                level: 'info',
                message: `Starting recording with configuration:`
            });

            this.broadcast({
                type: 'log',
                level: 'info',
                message: JSON.stringify(config, null, 2)
            });

            // Create custom recorder with event logging
            const recorderOptions = {
                url: config.url,
                output: config.output,
                port: config.port || 9222,
                headless: config.headless || false,
                inputDelay: config.inputDelay || 1000,
                webMode: true // Enable web mode to prevent process.exit()
            };

            this.currentRecorder = new SeleniumRecorder(recorderOptions);
            
            // Override the recorder's event methods to send logs to clients
            this.setupRecorderLogging();

            // Start recording
            await this.currentRecorder.start();
            
            this.broadcast({
                type: 'status',
                status: 'started'
            });

        } catch (error) {
            console.error('Error starting recording:', error);
            this.isRecording = false;
            this.currentRecorder = null;
            
            this.broadcast({
                type: 'status',
                status: 'error'
            });
            
            this.broadcast({
                type: 'error',
                message: `Failed to start recording: ${error.message}`
            });
        }
    }

    async stopRecording(ws) {
        if (!this.isRecording || !this.currentRecorder) {
            this.sendToClient(ws, {
                type: 'error',
                message: 'No recording in progress'
            });
            return;
        }

        try {
            this.broadcast({
                type: 'log',
                level: 'warning',
                message: 'Stopping recording...'
            });

            // Stop the recording
            await this.currentRecorder.stop();
            
            // Get final statistics
            const stats = this.calculateFinalStats();
            
            this.broadcast({
                type: 'recording_complete',
                filename: this.currentRecorder.options.output,
                stats: stats
            });

            this.broadcast({
                type: 'status',
                status: 'stopped'
            });

            this.isRecording = false;
            this.currentRecorder = null;

        } catch (error) {
            console.error('Error stopping recording:', error);
            this.broadcast({
                type: 'error',
                message: `Error stopping recording: ${error.message}`
            });
        }
    }

    setupRecorderLogging() {
        if (!this.currentRecorder) return;

        // Store original console methods
        const originalConsoleLog = console.log;
        const originalConsoleError = console.error;

        // Override console methods to capture recorder logs
        console.log = (...args) => {
            const message = stripAnsiCodes(args.join(' '));
            originalConsoleLog(...args);
            
            // Send to web clients
            if (message.includes('✅') || message.includes('Successfully')) {
                this.broadcast({
                    type: 'log',
                    level: 'success',
                    message: message.replace(/✅\s*/, '')
                });
            } else if (message.includes('📝') || message.includes('Collected')) {
                this.broadcast({
                    type: 'log',
                    level: 'info',
                    message: message.replace(/📝\s*/, '')
                });
            } else if (message.includes('Recorded:')) {
                this.broadcast({
                    type: 'log',
                    level: 'success',
                    message: message
                });
                
                // Update statistics
                this.updateStatistics();
            } else if (message.includes('=== Recording Summary ===')) {
                this.broadcast({
                    type: 'log',
                    level: 'info',
                    message: message
                });
            } else if (message.includes('Total steps recorded:')) {
                this.broadcast({
                    type: 'log',
                    level: 'success',
                    message: message
                });
            } else if (message.includes('Actions recorded:')) {
                this.broadcast({
                    type: 'log',
                    level: 'info',
                    message: message
                });
            } else if (message.includes('Stopping recording...')) {
                this.broadcast({
                    type: 'log',
                    level: 'warning',
                    message: message
                });
            } else if (message.includes('Recording saved to:')) {
                this.broadcast({
                    type: 'log',
                    level: 'success',
                    message: message
                });
            } else {
                this.broadcast({
                    type: 'log',
                    level: 'info',
                    message: message
                });
            }
        };

        console.error = (...args) => {
            const message = stripAnsiCodes(args.join(' '));
            originalConsoleError(...args);
            
            this.broadcast({
                type: 'log',
                level: 'error',
                message: message
            });
        };

        // Restore console methods when recording stops
        const originalStop = this.currentRecorder.stop.bind(this.currentRecorder);
        this.currentRecorder.stop = async () => {
            const result = await originalStop();
            console.log = originalConsoleLog;
            console.error = originalConsoleError;
            return result;
        };
    }

    updateStatistics() {
        if (!this.currentRecorder || !this.currentRecorder.recording) return;

        const recording = this.currentRecorder.recording;
        const stats = {
            totalSteps: recording.length,
            eventsCollected: this.currentRecorder.eventCount || 0,
            averageScore: this.calculateAverageXPathScore()
        };

        this.broadcast({
            type: 'stats',
            stats: stats
        });
    }

    calculateAverageXPathScore() {
        if (!this.currentRecorder || !this.currentRecorder.recording || this.currentRecorder.recording.length === 0) {
            return 0;
        }

        const scores = this.currentRecorder.recording
            .filter(step => step.locator && step.locator.score)
            .map(step => step.locator.score);

        if (scores.length === 0) return 0;
        
        return scores.reduce((sum, score) => sum + score, 0) / scores.length;
    }

    calculateFinalStats() {
        if (!this.currentRecorder || !this.currentRecorder.recording) {
            return {
                totalSteps: 0,
                averageScore: 0,
                eventsCollected: 0
            };
        }

        return {
            totalSteps: this.currentRecorder.recording.length,
            averageScore: this.calculateAverageXPathScore(),
            eventsCollected: this.currentRecorder.eventCount || 0
        };
    }

    sendToClient(ws, data) {
        if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify(data));
        }
    }

    broadcast(data) {
        this.clients.forEach(client => {
            this.sendToClient(client, data);
        });
    }

    start() {
        this.server.listen(this.port, () => {
            console.log(chalk.green(`🚀 Selenium Recorder Web Server running on http://localhost:${this.port}`));
            console.log(chalk.blue(`📊 WebSocket server running on ws://localhost:${this.port}`));
            console.log(chalk.yellow(`📁 Serving files from: ${__dirname}`));
            console.log(chalk.cyan(`🎯 Open your browser and navigate to: http://localhost:${this.port}`));
        });
    }

    stop() {
        if (this.currentRecorder && this.isRecording) {
            this.currentRecorder.stop();
        }
        
        this.clients.forEach(client => {
            client.close();
        });
        
        this.server.close();
        console.log(chalk.yellow('Server stopped'));
    }
}

module.exports = WebRecorderServer;

// If this file is run directly, start the server
if (require.main === module) {
    const server = new WebRecorderServer();
    server.start();

    // Graceful shutdown
    process.on('SIGINT', () => {
        console.log(chalk.yellow('\n🛑 Shutting down server...'));
        server.stop();
        process.exit(0);
    });

    process.on('SIGTERM', () => {
        console.log(chalk.yellow('\n🛑 Shutting down server...'));
        server.stop();
        process.exit(0);
    });
}