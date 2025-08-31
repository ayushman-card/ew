// Global variables
let selectedFile = null;
let enhancedBlob = null;

// DOM elements
const uploadArea = document.getElementById('uploadArea');
const fileInput = document.getElementById('fileInput');
const fileInfo = document.getElementById('fileInfo');
const fileName = document.getElementById('fileName');
const fileSize = document.getElementById('fileSize');
const removeFile = document.getElementById('removeFile');
const controlsSection = document.getElementById('controlsSection');
const previewSection = document.getElementById('previewSection');
const actionsSection = document.getElementById('actionsSection');
const progressSection = document.getElementById('progressSection');
const sharpnessSlider = document.getElementById('sharpnessSlider');
const sharpnessValue = document.getElementById('sharpnessValue');
const scaleSelect = document.getElementById('scaleSelect');
const presetButtons = document.querySelectorAll('.preset-btn');
const originalImage = document.getElementById('originalImage');
const enhancedImage = document.getElementById('enhancedImage');
const enhancedPlaceholder = document.getElementById('enhancedPlaceholder');
const originalSize = document.getElementById('originalSize');
const enhancedSize = document.getElementById('enhancedSize');
const enhanceBtn = document.getElementById('enhanceBtn');
const downloadBtn = document.getElementById('downloadBtn');
const progressFill = document.getElementById('progressFill');
const progressText = document.getElementById('progressText');
const toast = document.getElementById('toast');

// Initialize event listeners
document.addEventListener('DOMContentLoaded', function() {
    initializeEventListeners();
});

function initializeEventListeners() {
    // File upload events
    uploadArea.addEventListener('click', () => fileInput.click());
    uploadArea.addEventListener('dragover', handleDragOver);
    uploadArea.addEventListener('dragleave', handleDragLeave);
    uploadArea.addEventListener('drop', handleDrop);
    fileInput.addEventListener('change', handleFileSelect);
    removeFile.addEventListener('click', clearFile);

    // Control events
    sharpnessSlider.addEventListener('input', updateSharpnessValue);
    presetButtons.forEach(btn => {
        btn.addEventListener('click', () => applyPreset(btn.dataset.preset));
    });

    // Action events
    enhanceBtn.addEventListener('click', enhanceGIF);
    downloadBtn.addEventListener('click', downloadEnhancedGIF);
}

// File handling functions
function handleDragOver(e) {
    e.preventDefault();
    uploadArea.classList.add('dragover');
}

function handleDragLeave(e) {
    e.preventDefault();
    uploadArea.classList.remove('dragover');
}

function handleDrop(e) {
    e.preventDefault();
    uploadArea.classList.remove('dragover');
    
    const files = e.dataTransfer.files;
    if (files.length > 0) {
        handleFile(files[0]);
    }
}

function handleFileSelect(e) {
    const file = e.target.files[0];
    if (file) {
        handleFile(file);
    }
}

function handleFile(file) {
    // Validate file type
    if (!file.type.includes('gif')) {
        showToast('Please select a GIF file', 'error');
        return;
    }

    // Validate file size (50MB limit)
    const maxSize = 50 * 1024 * 1024;
    if (file.size > maxSize) {
        showToast('File size must be less than 50MB', 'error');
        return;
    }

    selectedFile = file;
    displayFileInfo(file);
    showPreview(file);
    showControls();
}

function displayFileInfo(file) {
    fileName.textContent = file.name;
    fileSize.textContent = formatFileSize(file.size);
    
    uploadArea.style.display = 'none';
    fileInfo.style.display = 'flex';
}

function showPreview(file) {
    const reader = new FileReader();
    reader.onload = function(e) {
        originalImage.src = e.target.result;
        originalSize.textContent = formatFileSize(file.size);
    };
    reader.readAsDataURL(file);
    
    previewSection.style.display = 'block';
    
    // Reset enhanced preview
    enhancedImage.style.display = 'none';
    enhancedPlaceholder.style.display = 'block';
    enhancedSize.textContent = '';
    downloadBtn.style.display = 'none';
}

function showControls() {
    controlsSection.style.display = 'block';
    actionsSection.style.display = 'block';
}

function clearFile() {
    selectedFile = null;
    enhancedBlob = null;
    
    // Reset UI
    uploadArea.style.display = 'block';
    fileInfo.style.display = 'none';
    controlsSection.style.display = 'none';
    previewSection.style.display = 'none';
    actionsSection.style.display = 'none';
    progressSection.style.display = 'none';
    
    // Clear file input
    fileInput.value = '';
}

// Control functions
function updateSharpnessValue() {
    sharpnessValue.textContent = parseFloat(sharpnessSlider.value).toFixed(1);
}

function applyPreset(preset) {
    // Remove active class from all buttons
    presetButtons.forEach(btn => btn.classList.remove('active'));
    
    // Add active class to clicked button
    event.target.classList.add('active');
    
    // Apply preset values
    switch(preset) {
        case 'fast':
            sharpnessSlider.value = '1.2';
            scaleSelect.value = '1';
            break;
        case 'balanced':
            sharpnessSlider.value = '1.5';
            scaleSelect.value = '1';
            break;
        case 'quality':
            sharpnessSlider.value = '2.0';
            scaleSelect.value = '2';
            break;
    }
    
    updateSharpnessValue();
}

// Enhancement functions
async function enhanceGIF() {
    if (!selectedFile) {
        showToast('Please select a GIF file first', 'error');
        return;
    }

    // Disable enhance button and show loading
    enhanceBtn.disabled = true;
    enhanceBtn.querySelector('.btn-text').textContent = 'Processing...';
    enhanceBtn.querySelector('.spinner').style.display = 'block';
    
    // Show progress section
    progressSection.style.display = 'block';
    updateProgress(0, 'Preparing your GIF...');

    try {
        // Prepare form data
        const formData = new FormData();
        formData.append('file', selectedFile);
        formData.append('sharpness', sharpnessSlider.value);
        formData.append('scale_factor', scaleSelect.value);

        updateProgress(25, 'Uploading GIF...');

        // Make API request
        const response = await fetch('/api/gif/enhance', {
            method: 'POST',
            body: formData
        });

        updateProgress(75, 'Enhancing quality...');

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'Enhancement failed');
        }

        // Get enhanced GIF blob
        enhancedBlob = await response.blob();
        
        updateProgress(100, 'Enhancement complete!');

        // Display enhanced GIF
        const enhancedUrl = URL.createObjectURL(enhancedBlob);
        enhancedImage.src = enhancedUrl;
        enhancedImage.style.display = 'block';
        enhancedPlaceholder.style.display = 'none';
        enhancedSize.textContent = formatFileSize(enhancedBlob.size);
        
        // Show download button
        downloadBtn.style.display = 'block';
        
        showToast('GIF enhanced successfully!', 'success');

    } catch (error) {
        console.error('Enhancement error:', error);
        showToast(error.message || 'Enhancement failed. Please try again.', 'error');
    } finally {
        // Reset enhance button
        enhanceBtn.disabled = false;
        enhanceBtn.querySelector('.btn-text').textContent = 'Enhance GIF';
        enhanceBtn.querySelector('.spinner').style.display = 'none';
        
        // Hide progress section after a delay
        setTimeout(() => {
            progressSection.style.display = 'none';
        }, 2000);
    }
}

function downloadEnhancedGIF() {
    if (!enhancedBlob) {
        showToast('No enhanced GIF available for download', 'error');
        return;
    }

    // Create download link
    const url = URL.createObjectURL(enhancedBlob);
    const a = document.createElement('a');
    a.href = url;
    
    // Generate filename
    const originalName = selectedFile.name;
    const nameWithoutExt = originalName.substring(0, originalName.lastIndexOf('.'));
    a.download = `${nameWithoutExt}_enhanced.gif`;
    
    // Trigger download
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    
    // Clean up URL
    URL.revokeObjectURL(url);
    
    showToast('Download started!', 'success');
}

// Utility functions
function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function updateProgress(percentage, text) {
    progressFill.style.width = percentage + '%';
    progressText.textContent = text;
}

function showToast(message, type = 'info') {
    toast.textContent = message;
    toast.className = `toast ${type}`;
    toast.classList.add('show');
    
    // Hide toast after 3 seconds
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

// Error handling for images
originalImage.addEventListener('error', function() {
    showToast('Failed to load original image', 'error');
});

enhancedImage.addEventListener('error', function() {
    showToast('Failed to load enhanced image', 'error');
});

