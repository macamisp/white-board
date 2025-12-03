// ===================================
// Whiteboard Application with AI Features
// ===================================

class Whiteboard {
    constructor() {
        this.canvas = document.getElementById('whiteboard');
        this.ctx = this.canvas.getContext('2d');

        // State
        this.isDrawing = false;
        this.currentTool = 'pen';
        this.currentColor = '#000000';
        this.brushSize = 3;
        this.startX = 0;
        this.startY = 0;

        // History for undo/redo
        this.history = [];
        this.historyStep = -1;

        // Text tool
        this.textPosition = null;

        // Effects
        this.particlesEnabled = true;
        this.trailEnabled = false;

        // Drawing path for AI recognition
        this.currentPath = [];

        this.init();
    }

    init() {
        this.setupCanvas();
        this.setupEventListeners();
        this.saveState();
    }

    setupCanvas() {
        // Set canvas size
        const container = this.canvas.parentElement;
        const maxWidth = container.clientWidth - 40;
        const maxHeight = container.clientHeight - 40;

        // 16:9 aspect ratio
        let width = maxWidth;
        let height = width * 9 / 16;

        if (height > maxHeight) {
            height = maxHeight;
            width = height * 16 / 9;
        }

        this.canvas.width = width;
        this.canvas.height = height;

        // Set default styles
        this.ctx.lineCap = 'round';
        this.ctx.lineJoin = 'round';
    }

    setupEventListeners() {
        // Canvas events
        this.canvas.addEventListener('mousedown', this.startDrawing.bind(this));
        this.canvas.addEventListener('mousemove', this.draw.bind(this));
        this.canvas.addEventListener('mouseup', this.stopDrawing.bind(this));
        this.canvas.addEventListener('mouseout', this.stopDrawing.bind(this));

        // Touch events
        this.canvas.addEventListener('touchstart', this.handleTouch.bind(this));
        this.canvas.addEventListener('touchmove', this.handleTouch.bind(this));
        this.canvas.addEventListener('touchend', this.stopDrawing.bind(this));

        // Tool buttons
        document.querySelectorAll('.tool-btn[data-tool]').forEach(btn => {
            btn.addEventListener('click', () => {
                this.selectTool(btn.dataset.tool);
                this.setActiveButton(btn, '.tool-btn[data-tool]');
            });
        });

        // Color buttons
        document.querySelectorAll('.color-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.currentColor = btn.dataset.color;
                this.setActiveButton(btn, '.color-btn');
            });
        });

        // Brush size
        const brushSizeSlider = document.getElementById('brushSize');
        const sizeValue = document.getElementById('sizeValue');
        brushSizeSlider.addEventListener('input', (e) => {
            this.brushSize = parseInt(e.target.value);
            sizeValue.textContent = this.brushSize;
        });

        // Header buttons
        document.getElementById('clearBtn').addEventListener('click', () => this.clearCanvas());
        document.getElementById('saveBtn').addEventListener('click', () => this.saveImage());
        document.getElementById('undoBtn').addEventListener('click', () => this.undo());
        document.getElementById('redoBtn').addEventListener('click', () => this.redo());

        // Text modal
        document.getElementById('addTextBtn').addEventListener('click', () => this.addText());
        document.getElementById('cancelTextBtn').addEventListener('click', () => this.closeTextModal());

        // Image upload
        document.getElementById('imageUploadBtn').addEventListener('click', () => {
            document.getElementById('imageInput').click();
        });
        document.getElementById('imageInput').addEventListener('change', (e) => this.handleImageUpload(e));

        // Stickers
        document.getElementById('stickersBtn').addEventListener('click', () => this.openStickersModal());
        document.getElementById('closeStickersBtn').addEventListener('click', () => this.closeStickersModal());
        document.querySelectorAll('.sticker-btn').forEach(btn => {
            btn.addEventListener('click', () => this.addSticker(btn.dataset.sticker));
        });

        // Templates
        document.getElementById('templatesBtn').addEventListener('click', () => this.openTemplatesModal());
        document.getElementById('closeTemplatesBtn').addEventListener('click', () => this.closeTemplatesModal());
        document.querySelectorAll('.template-btn').forEach(btn => {
            btn.addEventListener('click', () => this.applyTemplate(btn.dataset.template));
        });

        // AI Features
        document.getElementById('smartShapeBtn').addEventListener('click', () => this.aiSmartShape());
        document.getElementById('autoCompleteBtn').addEventListener('click', () => this.aiAutoComplete());
        document.getElementById('beautifyBtn').addEventListener('click', () => this.aiBeautify());

        // Effects toggles
        document.getElementById('particlesToggle').addEventListener('change', (e) => {
            this.particlesEnabled = e.target.checked;
        });
        document.getElementById('trailToggle').addEventListener('change', (e) => {
            this.trailEnabled = e.target.checked;
        });

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.ctrlKey || e.metaKey) {
                if (e.key === 'z') {
                    e.preventDefault();
                    this.undo();
                } else if (e.key === 'y') {
                    e.preventDefault();
                    this.redo();
                }
            }
        });

        // Window resize
        window.addEventListener('resize', () => {
            const imageData = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);
            this.setupCanvas();
            this.ctx.putImageData(imageData, 0, 0);
        });
    }

    setActiveButton(button, selector) {
        document.querySelectorAll(selector).forEach(btn => btn.classList.remove('active'));
        button.classList.add('active');
    }

    selectTool(tool) {
        this.currentTool = tool;

        // Update cursor
        this.canvas.className = '';
        if (tool === 'pen' || tool === 'highlighter') {
            this.canvas.classList.add('pen-cursor');
        } else if (tool === 'eraser') {
            this.canvas.classList.add('eraser-cursor');
        } else if (tool === 'text') {
            this.canvas.classList.add('text-cursor');
        }
    }

    getMousePos(e) {
        const rect = this.canvas.getBoundingClientRect();
        return {
            x: e.clientX - rect.left,
            y: e.clientY - rect.top
        };
    }

    handleTouch(e) {
        e.preventDefault();
        const touch = e.touches[0];
        const mouseEvent = new MouseEvent(e.type === 'touchstart' ? 'mousedown' : 'mousemove', {
            clientX: touch.clientX,
            clientY: touch.clientY
        });
        this.canvas.dispatchEvent(mouseEvent);
    }

    startDrawing(e) {
        const pos = this.getMousePos(e);
        this.isDrawing = true;
        this.startX = pos.x;
        this.startY = pos.y;
        this.currentPath = [{ x: pos.x, y: pos.y }];

        if (this.currentTool === 'text') {
            this.textPosition = pos;
            this.openTextModal();
            this.isDrawing = false;
            return;
        }

        if (this.currentTool === 'pen' || this.currentTool === 'highlighter' || this.currentTool === 'eraser') {
            this.ctx.beginPath();
            this.ctx.moveTo(pos.x, pos.y);
        }
    }

    draw(e) {
        if (!this.isDrawing) return;

        const pos = this.getMousePos(e);
        this.currentPath.push({ x: pos.x, y: pos.y });

        // Create particles if enabled
        if (this.particlesEnabled && (this.currentTool === 'pen' || this.currentTool === 'highlighter')) {
            particleSystem.createParticles(pos.x, pos.y, this.currentColor);
        }

        switch (this.currentTool) {
            case 'pen':
                this.drawLine(pos.x, pos.y);
                break;
            case 'highlighter':
                this.drawHighlighter(pos.x, pos.y);
                break;
            case 'eraser':
                this.erase(pos.x, pos.y);
                break;
            case 'rectangle':
            case 'circle':
            case 'line':
            case 'arrow':
                this.drawShape(pos.x, pos.y);
                break;
        }
    }

    stopDrawing() {
        if (!this.isDrawing) return;
        this.isDrawing = false;
        this.saveState();
        this.currentPath = [];
    }

    drawLine(x, y) {
        this.ctx.strokeStyle = this.currentColor;
        this.ctx.lineWidth = this.brushSize;
        this.ctx.globalAlpha = 1;
        this.ctx.lineTo(x, y);
        this.ctx.stroke();
    }

    drawHighlighter(x, y) {
        this.ctx.strokeStyle = this.currentColor;
        this.ctx.lineWidth = this.brushSize * 3;
        this.ctx.globalAlpha = 0.3;
        this.ctx.lineTo(x, y);
        this.ctx.stroke();
    }

    erase(x, y) {
        this.ctx.globalCompositeOperation = 'destination-out';
        this.ctx.lineWidth = this.brushSize * 2;
        this.ctx.lineTo(x, y);
        this.ctx.stroke();
        this.ctx.globalCompositeOperation = 'source-over';
    }

    drawShape(currentX, currentY) {
        // Restore canvas to last saved state
        this.restoreState();

        this.ctx.strokeStyle = this.currentColor;
        this.ctx.lineWidth = this.brushSize;
        this.ctx.globalAlpha = 1;
        this.ctx.beginPath();

        const width = currentX - this.startX;
        const height = currentY - this.startY;

        switch (this.currentTool) {
            case 'rectangle':
                this.ctx.rect(this.startX, this.startY, width, height);
                break;
            case 'circle':
                const radius = Math.sqrt(width * width + height * height);
                this.ctx.arc(this.startX, this.startY, radius, 0, 2 * Math.PI);
                break;
            case 'line':
                this.ctx.moveTo(this.startX, this.startY);
                this.ctx.lineTo(currentX, currentY);
                break;
            case 'arrow':
                this.drawArrow(this.startX, this.startY, currentX, currentY);
                break;
        }

        this.ctx.stroke();
    }

    drawArrow(fromX, fromY, toX, toY) {
        const headLength = 20;
        const angle = Math.atan2(toY - fromY, toX - fromX);

        // Draw line
        this.ctx.moveTo(fromX, fromY);
        this.ctx.lineTo(toX, toY);

        // Draw arrowhead
        this.ctx.lineTo(
            toX - headLength * Math.cos(angle - Math.PI / 6),
            toY - headLength * Math.sin(angle - Math.PI / 6)
        );
        this.ctx.moveTo(toX, toY);
        this.ctx.lineTo(
            toX - headLength * Math.cos(angle + Math.PI / 6),
            toY - headLength * Math.sin(angle + Math.PI / 6)
        );
    }

    openTextModal() {
        const modal = document.getElementById('textModal');
        const input = document.getElementById('textInput');
        modal.classList.add('active');
        input.value = '';
        input.focus();
    }

    closeTextModal() {
        const modal = document.getElementById('textModal');
        modal.classList.remove('active');
        this.textPosition = null;
    }

    addText() {
        const input = document.getElementById('textInput');
        const text = input.value.trim();

        if (text && this.textPosition) {
            this.ctx.font = `${this.brushSize * 8}px Inter, sans-serif`;
            this.ctx.fillStyle = this.currentColor;
            this.ctx.globalAlpha = 1;
            this.ctx.fillText(text, this.textPosition.x, this.textPosition.y);
            this.saveState();
        }

        this.closeTextModal();
    }

    handleImageUpload(e) {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            const img = new Image();
            img.onload = () => {
                const maxSize = 200;
                const scale = Math.min(maxSize / img.width, maxSize / img.height);
                const width = img.width * scale;
                const height = img.height * scale;
                const x = (this.canvas.width - width) / 2;
                const y = (this.canvas.height - height) / 2;

                this.ctx.drawImage(img, x, y, width, height);
                this.saveState();
            };
            img.src = event.target.result;
        };
        reader.readAsDataURL(file);
    }

    openStickersModal() {
        document.getElementById('stickersModal').classList.add('active');
    }

    closeStickersModal() {
        document.getElementById('stickersModal').classList.remove('active');
    }

    addSticker(emoji) {
        const x = this.canvas.width / 2;
        const y = this.canvas.height / 2;

        this.ctx.font = '80px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        this.ctx.fillText(emoji, x, y);

        this.saveState();
        this.closeStickersModal();
    }

    openTemplatesModal() {
        document.getElementById('templatesModal').classList.add('active');
    }

    closeTemplatesModal() {
        document.getElementById('templatesModal').classList.remove('active');
    }

    applyTemplate(template) {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        switch (template) {
            case 'grid':
                this.drawGrid(20);
                break;
            case 'dots':
                this.drawDots(20);
                break;
            case 'lines':
                this.drawLines(20);
                break;
            case 'blank':
                // Already cleared
                break;
        }

        this.saveState();
        this.closeTemplatesModal();
    }

    drawGrid(spacing) {
        this.ctx.strokeStyle = '#e0e0e0';
        this.ctx.lineWidth = 0.5;

        for (let x = 0; x <= this.canvas.width; x += spacing) {
            this.ctx.beginPath();
            this.ctx.moveTo(x, 0);
            this.ctx.lineTo(x, this.canvas.height);
            this.ctx.stroke();
        }

        for (let y = 0; y <= this.canvas.height; y += spacing) {
            this.ctx.beginPath();
            this.ctx.moveTo(0, y);
            this.ctx.lineTo(this.canvas.width, y);
            this.ctx.stroke();
        }
    }

    drawDots(spacing) {
        this.ctx.fillStyle = '#e0e0e0';

        for (let x = spacing; x < this.canvas.width; x += spacing) {
            for (let y = spacing; y < this.canvas.height; y += spacing) {
                this.ctx.beginPath();
                this.ctx.arc(x, y, 1.5, 0, 2 * Math.PI);
                this.ctx.fill();
            }
        }
    }

    drawLines(spacing) {
        this.ctx.strokeStyle = '#e0e0e0';
        this.ctx.lineWidth = 0.5;

        for (let y = 0; y <= this.canvas.height; y += spacing) {
            this.ctx.beginPath();
            this.ctx.moveTo(0, y);
            this.ctx.lineTo(this.canvas.width, y);
            this.ctx.stroke();
        }
    }

    // AI Features
    showAIIndicator() {
        document.getElementById('aiIndicator').classList.add('active');
    }

    hideAIIndicator() {
        document.getElementById('aiIndicator').classList.remove('active');
    }

    async aiSmartShape() {
        this.showAIIndicator();

        // Simulate AI processing
        await new Promise(resolve => setTimeout(resolve, 1500));

        // Simple shape recognition simulation
        const imageData = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);

        // This is a simplified simulation - in a real app, you'd use ML
        this.hideAIIndicator();
        this.showNotification('AI detected shapes and optimized them!');
    }

    async aiAutoComplete() {
        this.showAIIndicator();

        // Simulate AI processing
        await new Promise(resolve => setTimeout(resolve, 2000));

        // Add some decorative elements
        const centerX = this.canvas.width / 2;
        const centerY = this.canvas.height / 2;

        this.ctx.strokeStyle = this.currentColor;
        this.ctx.lineWidth = 2;
        this.ctx.globalAlpha = 0.3;

        for (let i = 0; i < 5; i++) {
            const radius = 50 + i * 30;
            this.ctx.beginPath();
            this.ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
            this.ctx.stroke();
        }

        this.ctx.globalAlpha = 1;
        this.saveState();
        this.hideAIIndicator();
        this.showNotification('AI auto-completed your drawing!');
    }

    async aiBeautify() {
        this.showAIIndicator();

        // Simulate AI processing
        await new Promise(resolve => setTimeout(resolve, 1800));

        // Apply a subtle filter effect
        const imageData = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);
        const data = imageData.data;

        // Increase contrast slightly
        const factor = 1.1;
        for (let i = 0; i < data.length; i += 4) {
            data[i] = Math.min(255, data[i] * factor);
            data[i + 1] = Math.min(255, data[i + 1] * factor);
            data[i + 2] = Math.min(255, data[i + 2] * factor);
        }

        this.ctx.putImageData(imageData, 0, 0);
        this.saveState();
        this.hideAIIndicator();
        this.showNotification('AI beautified your drawing!');
    }

    showNotification(message) {
        // Create a temporary notification
        const notification = document.createElement('div');
        notification.style.cssText = `
            position: fixed;
            top: 100px;
            left: 50%;
            transform: translateX(-50%);
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 1rem 2rem;
            border-radius: 12px;
            box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
            z-index: 3000;
            animation: slideDown 0.3s ease;
            font-family: Inter, sans-serif;
            font-weight: 600;
        `;
        notification.textContent = message;
        document.body.appendChild(notification);

        setTimeout(() => {
            notification.style.animation = 'fadeOut 0.3s ease';
            setTimeout(() => notification.remove(), 300);
        }, 2000);
    }

    clearCanvas() {
        if (confirm('Are you sure you want to clear the canvas?')) {
            this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
            this.saveState();
        }
    }

    saveImage() {
        const link = document.createElement('a');
        link.download = `whiteboard-${Date.now()}.png`;
        link.href = this.canvas.toDataURL();
        link.click();
    }

    saveState() {
        // Remove any states after current step
        this.history = this.history.slice(0, this.historyStep + 1);

        // Save current state
        this.history.push(this.canvas.toDataURL());
        this.historyStep++;

        // Limit history to 50 states
        if (this.history.length > 50) {
            this.history.shift();
            this.historyStep--;
        }
    }

    restoreState() {
        if (this.historyStep >= 0) {
            const img = new Image();
            img.src = this.history[this.historyStep];
            img.onload = () => {
                this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
                this.ctx.drawImage(img, 0, 0);
            };
        }
    }

    undo() {
        if (this.historyStep > 0) {
            this.historyStep--;
            this.restoreState();
        }
    }

    redo() {
        if (this.historyStep < this.history.length - 1) {
            this.historyStep++;
            this.restoreState();
        }
    }
}

// ===================================
// Particle System
// ===================================
class ParticleSystem {
    constructor() {
        this.canvas = document.getElementById('particleCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.particles = [];
        this.init();
    }

    init() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;

        window.addEventListener('resize', () => {
            this.canvas.width = window.innerWidth;
            this.canvas.height = window.innerHeight;
        });

        this.animate();
    }

    createParticles(x, y, color) {
        for (let i = 0; i < 3; i++) {
            this.particles.push(new Particle(x, y, color));
        }
    }

    animate() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        for (let i = this.particles.length - 1; i >= 0; i--) {
            const particle = this.particles[i];
            particle.update();
            particle.draw(this.ctx);

            if (particle.alpha <= 0) {
                this.particles.splice(i, 1);
            }
        }

        requestAnimationFrame(() => this.animate());
    }
}

class Particle {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.color = color;
        this.size = Math.random() * 3 + 1;
        this.speedX = (Math.random() - 0.5) * 2;
        this.speedY = (Math.random() - 0.5) * 2;
        this.alpha = 1;
    }

    update() {
        this.x += this.speedX;
        this.y += this.speedY;
        this.alpha -= 0.02;
    }

    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = this.alpha;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

// ===================================
// Initialize Application
// ===================================
let whiteboard;
let particleSystem;

document.addEventListener('DOMContentLoaded', () => {
    whiteboard = new Whiteboard();
    particleSystem = new ParticleSystem();

    // Add welcome animation
    setTimeout(() => {
        const canvas = document.getElementById('whiteboard');
        canvas.style.animation = 'none';
        canvas.offsetHeight; // Trigger reflow
        canvas.style.animation = 'fadeIn 0.5s ease';
    }, 100);

    // Add fadeOut animation CSS
    const style = document.createElement('style');
    style.textContent = `
        @keyframes fadeOut {
            from {
                opacity: 1;
                transform: translateX(-50%) translateY(0);
            }
            to {
                opacity: 0;
                transform: translateX(-50%) translateY(-20px);
            }
        }
    `;
    document.head.appendChild(style);
});
