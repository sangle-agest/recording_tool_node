class SeleniumRecorderUI {
    constructor() {
        this.socket = null;
        this.isRecording = false;
        this.startTime = null;
        this.timerInterval = null;
        this.logLineCount = 1;
        
        this.initializeElements();
        this.attachEventListeners();
        this.connectWebSocket();
        this.updateTimer();
    }

    initializeElements() {
        // Form elements
        this.urlInput = document.getElementById('url');
        this.outputFileInput = document.getElementById('outputFile');
        this.inputDelayInput = document.getElementById('inputDelay');
        this.chromePortInput = document.getElementById('chromePort');
        this.headlessModeCheckbox = document.getElementById('headlessMode');

        // Button elements
        this.startBtn = document.getElementById('startBtn');
        this.stopBtn = document.getElementById('stopBtn');
        this.downloadBtn = document.getElementById('downloadBtn');
        this.clearLogBtn = document.getElementById('clearLogBtn');
        this.exportLogBtn = document.getElementById('exportLogBtn');
        this.browseBtn = document.getElementById('browseBtn');

        // Status elements
        this.statusDot = document.getElementById('statusDot');
        this.statusText = document.getElementById('statusText');

        // Statistics elements
        this.totalStepsEl = document.getElementById('totalSteps');
        this.eventsCollectedEl = document.getElementById('eventsCollected');
        this.averageScoreEl = document.getElementById('averageScore');
        this.recordingTimeEl = document.getElementById('recordingTime');

        // Log elements
        this.logContent = document.getElementById('logContent');
        this.logLineCountEl = document.getElementById('logLineCount');
        this.autoScrollCheckbox = document.getElementById('autoScroll');

        // File browser elements
        this.refreshFilesBtn = document.getElementById('refreshFilesBtn');
        this.filesInfo = document.getElementById('filesInfo');
        this.filesList = document.getElementById('filesList');
    }

    attachEventListeners() {
        this.startBtn.addEventListener('click', () => this.startRecording());
        this.stopBtn.addEventListener('click', () => this.stopRecording());
        this.downloadBtn.addEventListener('click', () => this.downloadResults());
        this.clearLogBtn.addEventListener('click', () => this.clearLog());
        this.exportLogBtn.addEventListener('click', () => this.exportLog());
        this.browseBtn.addEventListener('click', () => this.browseFile());
        this.refreshFilesBtn.addEventListener('click', () => this.loadRecordingFiles());

        // Form validation
        this.urlInput.addEventListener('input', () => this.validateForm());
        this.outputFileInput.addEventListener('input', () => this.validateForm());
        
        // Load files on initialization
        this.loadRecordingFiles();
    }

    connectWebSocket() {
        try {
            this.socket = new WebSocket('ws://localhost:3001');
            
            this.socket.onopen = () => {
                this.updateStatus('connected', 'Connected');
                this.addLogEntry('info', 'Connected to recording server');
            };

            this.socket.onmessage = (event) => {
                const data = JSON.parse(event.data);
                this.handleWebSocketMessage(data);
            };

            this.socket.onclose = () => {
                this.updateStatus('error', 'Disconnected');
                this.addLogEntry('error', 'Connection to server lost');
                setTimeout(() => this.connectWebSocket(), 5000);
            };

            this.socket.onerror = (error) => {
                this.updateStatus('error', 'Connection Error');
                this.addLogEntry('error', `WebSocket error: ${error.message || 'Unknown error'}`);
            };
        } catch (error) {
            this.updateStatus('error', 'Connection Failed');
            this.addLogEntry('error', `Failed to connect to server: ${error.message}`);
        }
    }

    handleWebSocketMessage(data) {
        switch (data.type) {
            case 'log':
                this.addLogEntry(data.level || 'info', data.message);
                break;
            case 'status':
                this.updateRecordingStatus(data.status);
                break;
            case 'stats':
                this.updateStatistics(data.stats);
                break;
            case 'recording_complete':
                this.handleRecordingComplete(data);
                break;
            case 'error':
                this.addLogEntry('error', data.message);
                break;
        }
    }

    startRecording() {
        if (!this.validateForm()) {
            this.addLogEntry('error', 'Please fill in all required fields correctly');
            return;
        }

        const config = {
            url: this.urlInput.value.trim(),
            output: this.outputFileInput.value.trim(),
            inputDelay: parseInt(this.inputDelayInput.value),
            port: parseInt(this.chromePortInput.value),
            headless: this.headlessModeCheckbox.checked
        };

        this.addLogEntry('info', `Starting recording for: ${config.url}`);
        this.addLogEntry('info', `Configuration: ${JSON.stringify(config, null, 2)}`);

        if (this.socket && this.socket.readyState === WebSocket.OPEN) {
            this.socket.send(JSON.stringify({
                type: 'start_recording',
                config: config
            }));
        } else {
            this.addLogEntry('error', 'Not connected to server');
        }
    }

    stopRecording() {
        this.addLogEntry('warning', 'Stopping recording...');
        
        if (this.socket && this.socket.readyState === WebSocket.OPEN) {
            this.socket.send(JSON.stringify({
                type: 'stop_recording'
            }));
        }
    }

    updateRecordingStatus(status) {
        switch (status) {
            case 'starting':
                this.isRecording = true;
                this.startTime = Date.now();
                this.startBtn.disabled = true;
                this.stopBtn.disabled = false;
                this.updateStatus('recording', 'Recording');
                this.addLogEntry('success', 'Recording started successfully');
                break;
            case 'stopped':
                this.isRecording = false;
                this.startTime = null;
                this.startBtn.disabled = false;
                this.stopBtn.disabled = true;
                this.downloadBtn.disabled = false;
                this.updateStatus('connected', 'Ready');
                this.addLogEntry('success', 'Recording stopped');
                break;
            case 'error':
                this.isRecording = false;
                this.startBtn.disabled = false;
                this.stopBtn.disabled = true;
                this.updateStatus('error', 'Error');
                break;
        }
    }

    updateStatistics(stats) {
        this.totalStepsEl.textContent = stats.totalSteps || 0;
        this.eventsCollectedEl.textContent = stats.eventsCollected || 0;
        this.averageScoreEl.textContent = stats.averageScore ? stats.averageScore.toFixed(1) : '-';
    }

    handleRecordingComplete(data) {
        this.addLogEntry('success', `Recording saved to: ${data.filename}`);
        this.addLogEntry('info', `Total steps recorded: ${data.stats.totalSteps}`);
        this.addLogEntry('info', `Average XPath score: ${data.stats.averageScore.toFixed(1)}`);
        this.downloadBtn.disabled = false;
        
        // Refresh the files list to show the new recording
        setTimeout(() => this.loadRecordingFiles(), 1000);
    }

    downloadResults() {
        const filename = this.outputFileInput.value.trim();
        this.addLogEntry('info', `Downloading results: ${filename}`);
        
        // Create download link
        const link = document.createElement('a');
        link.href = `/download/${filename}`;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }

    browseFile() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.html,.htm';
        input.onchange = (e) => {
            const file = e.target.files[0];
            if (file) {
                this.urlInput.value = `file://${file.path || file.name}`;
                this.addLogEntry('info', `Selected file: ${file.name}`);
            }
        };
        input.click();
    }

    validateForm() {
        const url = this.urlInput.value.trim();
        const outputFile = this.outputFileInput.value.trim();
        
        const isValid = url.length > 0 && outputFile.length > 0;
        this.startBtn.disabled = !isValid || this.isRecording;
        
        return isValid;
    }

    updateStatus(type, text) {
        this.statusDot.className = `status-dot ${type}`;
        this.statusText.textContent = text;
    }

    addLogEntry(level, message) {
        const timestamp = new Date().toLocaleTimeString();
        const logEntry = document.createElement('div');
        logEntry.className = `log-entry ${level}`;
        
        logEntry.innerHTML = `
            <span class="log-timestamp">${timestamp}</span>
            <span class="log-message">${this.escapeHtml(message)}</span>
        `;
        
        this.logContent.appendChild(logEntry);
        this.logLineCount++;
        this.logLineCountEl.textContent = this.logLineCount;
        
        if (this.autoScrollCheckbox.checked) {
            this.logContent.scrollTop = this.logContent.scrollHeight;
        }
    }

    clearLog() {
        this.logContent.innerHTML = '';
        this.logLineCount = 0;
        this.logLineCountEl.textContent = '0';
        this.addLogEntry('info', 'Log cleared');
    }

    exportLog() {
        const logEntries = Array.from(this.logContent.children);
        const logText = logEntries.map(entry => {
            const timestamp = entry.querySelector('.log-timestamp').textContent;
            const message = entry.querySelector('.log-message').textContent;
            const level = entry.className.split(' ')[1];
            return `[${timestamp}] ${level.toUpperCase()}: ${message}`;
        }).join('\n');
        
        const blob = new Blob([logText], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `recording-log-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.txt`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        
        this.addLogEntry('success', 'Log exported successfully');
    }

    updateTimer() {
        setInterval(() => {
            if (this.isRecording && this.startTime) {
                const elapsed = Date.now() - this.startTime;
                const minutes = Math.floor(elapsed / 60000);
                const seconds = Math.floor((elapsed % 60000) / 1000);
                this.recordingTimeEl.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
            } else if (!this.isRecording) {
                this.recordingTimeEl.textContent = '00:00';
            }
        }, 1000);
    }

    async loadRecordingFiles() {
        try {
            this.filesInfo.textContent = 'Loading...';
            const response = await fetch('/api/recordings');
            const recordings = await response.json();
            
            this.renderFilesList(recordings);
            this.filesInfo.textContent = `${recordings.length} recording${recordings.length !== 1 ? 's' : ''} found`;
        } catch (error) {
            this.filesInfo.textContent = 'Error loading files';
            this.addLogEntry('error', `Failed to load recording files: ${error.message}`);
        }
    }

    renderFilesList(recordings) {
        if (recordings.length === 0) {
            this.filesList.innerHTML = `
                <div class="files-empty">
                    <i class="fas fa-file-video"></i>
                    <p>No recordings found</p>
                </div>
            `;
            return;
        }

        this.filesList.innerHTML = recordings.map(file => `
            <div class="file-item">
                <div class="file-info">
                    <div class="file-name">${this.escapeHtml(file.filename)}</div>
                    <div class="file-meta">
                        <span class="file-location ${file.location}">${file.location}</span>
                        ${this.formatFileSize(file.size)} • ${this.formatDate(file.modified)}
                    </div>
                </div>
                <div class="file-actions">
                    <button class="file-action-btn view" onclick="window.recorderUI.viewFile('${file.filename}')">
                        <i class="fas fa-eye"></i> View
                    </button>
                    <button class="file-action-btn download" onclick="window.recorderUI.downloadFile('${file.filename}')">
                        <i class="fas fa-download"></i> Download
                    </button>
                </div>
            </div>
        `).join('');
    }

    formatFileSize(bytes) {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
    }

    formatDate(dateString) {
        const date = new Date(dateString);
        return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
    }

    downloadFile(filename) {
        this.addLogEntry('info', `Downloading file: ${filename}`);
        const link = document.createElement('a');
        link.href = `/download/${filename}`;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }

    viewFile(filename) {
        this.addLogEntry('info', `Opening file viewer for: ${filename}`);
        // Open file in new window for viewing
        window.open(`/download/${filename}`, '_blank');
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

// Initialize the application when the DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.recorderUI = new SeleniumRecorderUI();
});

// Handle page visibility for WebSocket reconnection
document.addEventListener('visibilitychange', () => {
    if (!document.hidden && window.recorderUI && (!window.recorderUI.socket || window.recorderUI.socket.readyState !== WebSocket.OPEN)) {
        window.recorderUI.connectWebSocket();
    }
});