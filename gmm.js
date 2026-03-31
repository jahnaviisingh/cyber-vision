// GMM Background Subtraction - Optimized version
// Based on Stauffer & Grimson 1999

class GMMBackgroundSubtractor {
    constructor(width, height, K = 5, alpha = 0.03, matchThreshold = 2.5, bgRatio = 0.7) {
        this.width = width;
        this.height = height;
        this.K = K;
        this.alpha = alpha;
        this.matchThreshold = matchThreshold;
        this.bgRatio = bgRatio;
        
        this.models = null;
        this.frameCount = 0;
        this.initVariance = 900;
        this.minVariance = 16;
        this.maxVariance = 900;
    }
    
    initialize(frameData) {
        const h = this.height, w = this.width;
        this.models = Array(h);
        
        for (let y = 0; y < h; y++) {
            this.models[y] = Array(w);
            for (let x = 0; x < w; x++) {
                const idx = (y * w + x) * 4;
                const mean = [frameData[idx], frameData[idx+1], frameData[idx+2]];
                this.models[y][x] = [{
                    mean: mean,
                    variance: this.initVariance,
                    weight: 1.0
                }];
            }
        }
    }
    
    update(frameData, fgMaskOut, fgColorOut, bgOut) {
        if (!this.models) {
            this.initialize(frameData);
            // First frame: copy to all outputs
            for (let i = 0; i < fgMaskOut.length; i += 4) {
                fgMaskOut[i] = 0; fgMaskOut[i+1] = 0; fgMaskOut[i+2] = 0; fgMaskOut[i+3] = 255;
                fgColorOut[i] = frameData[i]; fgColorOut[i+1] = frameData[i+1]; fgColorOut[i+2] = frameData[i+2]; fgColorOut[i+3] = 255;
                bgOut[i] = frameData[i]; bgOut[i+1] = frameData[i+1]; bgOut[i+2] = frameData[i+2]; bgOut[i+3] = 255;
            }
            return 0;
        }
        
        this.frameCount++;
        const h = this.height, w = this.width;
        let fgPixels = 0;
        const threshSq = this.matchThreshold * this.matchThreshold;
        
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                const idx = (y * w + x) * 4;
                const pixel = [frameData[idx], frameData[idx+1], frameData[idx+2]];
                let components = this.models[y][x];
                
                // Sort by weight (descending)
                components.sort((a, b) => b.weight - a.weight);
                
                // Find matching component
                let matchIdx = -1;
                for (let k = 0; k < components.length && k < this.K; k++) {
                    const c = components[k];
                    const dx = pixel[0] - c.mean[0];
                    const dy = pixel[1] - c.mean[1];
                    const dz = pixel[2] - c.mean[2];
                    const distSq = dx*dx + dy*dy + dz*dz;
                    
                    if (distSq < threshSq * c.variance) {
                        matchIdx = k;
                        break;
                    }
                }
                
                if (matchIdx >= 0) {
                    // Update matched component
                    const c = components[matchIdx];
                    
                    // Update weights
                    for (let k = 0; k < components.length; k++) {
                        components[k].weight *= (1 - this.alpha);
                    }
                    c.weight += this.alpha;
                    
                    // Update mean
                    const rho = this.alpha;
                    c.mean[0] = c.mean[0] * (1 - rho) + pixel[0] * rho;
                    c.mean[1] = c.mean[1] * (1 - rho) + pixel[1] * rho;
                    c.mean[2] = c.mean[2] * (1 - rho) + pixel[2] * rho;
                    
                    // Update variance
                    const dx = pixel[0] - c.mean[0];
                    const dy = pixel[1] - c.mean[1];
                    const dz = pixel[2] - c.mean[2];
                    const d2 = dx*dx + dy*dy + dz*dz;
                    c.variance = c.variance * (1 - rho) + d2 * rho;
                    c.variance = Math.min(this.maxVariance, Math.max(this.minVariance, c.variance));
                    
                } else {
                    // No match: replace weakest
                    if (components.length < this.K) {
                        components.push({
                            mean: [pixel[0], pixel[1], pixel[2]],
                            variance: this.initVariance,
                            weight: 0.05
                        });
                    } else {
                        // Find component with lowest weight
                        let minIdx = 0;
                        for (let k = 1; k < components.length; k++) {
                            if (components[k].weight < components[minIdx].weight) minIdx = k;
                        }
                        components[minIdx] = {
                            mean: [pixel[0], pixel[1], pixel[2]],
                            variance: this.initVariance,
                            weight: 0.05
                        };
                    }
                }
                
                // Normalize weights to sum to 1
                let totalWeight = 0;
                for (let k = 0; k < components.length && k < this.K; k++) {
                    totalWeight += components[k].weight;
                }
                if (totalWeight > 0) {
                    for (let k = 0; k < components.length && k < this.K; k++) {
                        components[k].weight /= totalWeight;
                    }
                }
                
                this.models[y][x] = components;
                components.sort((a, b) => b.weight - a.weight);
                
                // Determine background components (cumulative weight > bgRatio)
                let cumWeight = 0;
                let bgComponents = [];
                for (let k = 0; k < components.length && k < this.K; k++) {
                    cumWeight += components[k].weight;
                    bgComponents.push(k);
                    if (cumWeight >= this.bgRatio) break;
                }
                
                // Check if pixel is foreground
                let isForeground = true;
                for (let k of bgComponents) {
                    const c = components[k];
                    const dx = pixel[0] - c.mean[0];
                    const dy = pixel[1] - c.mean[1];
                    const dz = pixel[2] - c.mean[2];
                    const distSq = dx*dx + dy*dy + dz*dz;
                    if (distSq < threshSq * c.variance) {
                        isForeground = false;
                        break;
                    }
                }
                
                const bestBg = components[0];
                
                // Output FG Mask (white = foreground)
                if (isForeground) {
                    fgMaskOut[idx] = 255; fgMaskOut[idx+1] = 255; fgMaskOut[idx+2] = 255;
                    fgPixels++;
                } else {
                    fgMaskOut[idx] = 0; fgMaskOut[idx+1] = 0; fgMaskOut[idx+2] = 0;
                }
                fgMaskOut[idx+3] = 255;
                
                // Foreground (color on black)
                if (isForeground) {
                    fgColorOut[idx] = pixel[0]; fgColorOut[idx+1] = pixel[1]; fgColorOut[idx+2] = pixel[2];
                } else {
                    fgColorOut[idx] = 0; fgColorOut[idx+1] = 0; fgColorOut[idx+2] = 0;
                }
                fgColorOut[idx+3] = 255;
                
                // Background reconstruction
                bgOut[idx] = bestBg.mean[0];
                bgOut[idx+1] = bestBg.mean[1];
                bgOut[idx+2] = bestBg.mean[2];
                bgOut[idx+3] = 255;
            }
        }
        
        return (fgPixels / (h * w)) * 100;
    }
    
    setParams(K, alpha, matchThreshold, bgRatio) {
        this.K = K;
        this.alpha = alpha;
        this.matchThreshold = matchThreshold;
        this.bgRatio = bgRatio;
    }
}

// DOM Elements
const video = document.getElementById('videoInput');
const fgMaskCanvas = document.getElementById('fgMaskCanvas');
const foregroundCanvas = document.getElementById('foregroundCanvas');
const backgroundCanvas = document.getElementById('backgroundCanvas');

const alphaSlider = document.getElementById('alpha');
const kSlider = document.getElementById('k');
const thresholdSlider = document.getElementById('threshold');
const bgRatioSlider = document.getElementById('bgRatio');

const alphaVal = document.getElementById('alphaVal');
const kVal = document.getElementById('kVal');
const tVal = document.getElementById('tVal');
const bVal = document.getElementById('bVal');

const fpsSpan = document.getElementById('fps');
const frameCountSpan = document.getElementById('frameCount');
const resolutionSpan = document.getElementById('resolution');
const fgPercentSpan = document.getElementById('fgPercent');

let stream = null;
let animationId = null;
let gmm = null;
let frameCount = 0;
let lastFpsUpdate = 0;
let fpsCounter = 0;

// Update UI on slider changes
alphaSlider.oninput = () => {
    const v = parseFloat(alphaSlider.value);
    alphaVal.textContent = v.toFixed(3);
    if (gmm) gmm.alpha = v;
};
kSlider.oninput = () => {
    const v = parseInt(kSlider.value);
    kVal.textContent = v;
    if (gmm) gmm.K = v;
};
thresholdSlider.oninput = () => {
    const v = parseFloat(thresholdSlider.value);
    tVal.textContent = v.toFixed(2);
    if (gmm) gmm.matchThreshold = v;
};
bgRatioSlider.oninput = () => {
    const v = parseFloat(bgRatioSlider.value);
    bVal.textContent = v.toFixed(2);
    if (gmm) gmm.bgRatio = v;
};

async function startCamera() {
    try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true });
        video.srcObject = stream;
        await new Promise(r => { video.onloadedmetadata = () => { video.play(); r(); }; });
        
        const w = video.videoWidth, h = video.videoHeight;
        fgMaskCanvas.width = w; fgMaskCanvas.height = h;
        foregroundCanvas.width = w; foregroundCanvas.height = h;
        backgroundCanvas.width = w; backgroundCanvas.height = h;
        
        resolutionSpan.textContent = `${w}x${h}`;
        
        gmm = new GMMBackgroundSubtractor(
            w, h,
            parseInt(kSlider.value),
            parseFloat(alphaSlider.value),
            parseFloat(thresholdSlider.value),
            parseFloat(bgRatioSlider.value)
        );
        
        frameCount = 0;
        lastFpsUpdate = performance.now();
        fpsCounter = 0;
        processFrame();
        
    } catch (err) {
        alert('Camera access denied or not available');
    }
}

function processFrame() {
    if (!video.videoWidth || !gmm) {
        animationId = requestAnimationFrame(processFrame);
        return;
    }
    
    const w = fgMaskCanvas.width, h = fgMaskCanvas.height;
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, w, h);
    const frameData = ctx.getImageData(0, 0, w, h).data;
    
    const fgMaskData = new Uint8ClampedArray(w * h * 4);
    const fgColorData = new Uint8ClampedArray(w * h * 4);
    const bgData = new Uint8ClampedArray(w * h * 4);
    
    const fgPercent = gmm.update(frameData, fgMaskData, fgColorData, bgData);
    
    fgMaskCanvas.getContext('2d').putImageData(new ImageData(fgMaskData, w, h), 0, 0);
    foregroundCanvas.getContext('2d').putImageData(new ImageData(fgColorData, w, h), 0, 0);
    backgroundCanvas.getContext('2d').putImageData(new ImageData(bgData, w, h), 0, 0);
    
    frameCount++;
    frameCountSpan.textContent = frameCount;
    fgPercentSpan.textContent = fgPercent.toFixed(1);
    
    fpsCounter++;
    const now = performance.now();
    if (now - lastFpsUpdate >= 1000) {
        fpsSpan.textContent = fpsCounter;
        fpsCounter = 0;
        lastFpsUpdate = now;
    }
    
    animationId = requestAnimationFrame(processFrame);
}

function stopCamera() {
    if (animationId) cancelAnimationFrame(animationId);
    if (stream) stream.getTracks().forEach(t => t.stop());
    video.srcObject = null;
    gmm = null;
    fpsSpan.textContent = '—';
    frameCountSpan.textContent = '0';
    fgPercentSpan.textContent = '0';
    
    [fgMaskCanvas, foregroundCanvas, backgroundCanvas].forEach(canvas => {
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    });
}

document.getElementById('startBtn').onclick = startCamera;
document.getElementById('stopBtn').onclick = stopCamera;