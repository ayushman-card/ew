from flask import Blueprint, request, jsonify, send_file
from PIL import Image, ImageEnhance, ImageFilter
import io
import os
import tempfile
from werkzeug.utils import secure_filename

gif_bp = Blueprint('gif', __name__)

ALLOWED_EXTENSIONS = {'gif'}
MAX_FILE_SIZE = 50 * 1024 * 1024  # 50MB

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

def enhance_gif_frame(frame, sharpness_factor=1.5, scale_factor=1):
    """Enhance a single frame of the GIF"""
    # Convert to RGBA if not already
    if frame.mode != 'RGBA':
        frame = frame.convert('RGBA')
    
    # Scale up if requested
    if scale_factor > 1:
        new_size = (frame.width * scale_factor, frame.height * scale_factor)
        frame = frame.resize(new_size, Image.LANCZOS)
    
    # Apply sharpening
    if sharpness_factor != 1.0:
        enhancer = ImageEnhance.Sharpness(frame)
        frame = enhancer.enhance(sharpness_factor)
    
    # Apply unsharp mask for additional sharpening
    frame = frame.filter(ImageFilter.UnsharpMask(radius=1, percent=150, threshold=3))
    
    return frame

@gif_bp.route('/enhance', methods=['POST'])
def enhance_gif():
    try:
        # Check if file is present
        if 'file' not in request.files:
            return jsonify({'error': 'No file provided'}), 400
        
        file = request.files['file']
        if file.filename == '':
            return jsonify({'error': 'No file selected'}), 400
        
        if not allowed_file(file.filename):
            return jsonify({'error': 'Only GIF files are allowed'}), 400
        
        # Get enhancement parameters
        sharpness = float(request.form.get('sharpness', 1.5))
        scale_factor = int(request.form.get('scale_factor', 1))
        
        # Validate parameters
        if not (0.1 <= sharpness <= 5.0):
            return jsonify({'error': 'Sharpness must be between 0.1 and 5.0'}), 400
        
        if scale_factor not in [1, 2, 4]:
            return jsonify({'error': 'Scale factor must be 1, 2, or 4'}), 400
        
        # Read the uploaded file
        file_content = file.read()
        if len(file_content) > MAX_FILE_SIZE:
            return jsonify({'error': 'File too large. Maximum size is 50MB'}), 400
        
        # Open the GIF
        gif_image = Image.open(io.BytesIO(file_content))
        
        # Check if it's an animated GIF
        is_animated = getattr(gif_image, 'is_animated', False)
        
        if is_animated:
            # Process animated GIF frame by frame
            frames = []
            durations = []
            
            for frame_index in range(gif_image.n_frames):
                gif_image.seek(frame_index)
                frame = gif_image.copy()
                
                # Get frame duration
                duration = gif_image.info.get('duration', 100)
                durations.append(duration)
                
                # Enhance the frame
                enhanced_frame = enhance_gif_frame(frame, sharpness, scale_factor)
                frames.append(enhanced_frame)
            
            # Create output buffer
            output_buffer = io.BytesIO()
            
            # Save enhanced animated GIF
            frames[0].save(
                output_buffer,
                format='GIF',
                save_all=True,
                append_images=frames[1:],
                duration=durations,
                loop=0,
                optimize=True
            )
        else:
            # Process static GIF
            enhanced_frame = enhance_gif_frame(gif_image, sharpness, scale_factor)
            
            # Create output buffer
            output_buffer = io.BytesIO()
            enhanced_frame.save(output_buffer, format='GIF', optimize=True)
        
        output_buffer.seek(0)
        
        # Generate filename
        original_filename = secure_filename(file.filename)
        name, ext = os.path.splitext(original_filename)
        enhanced_filename = f"{name}_enhanced{ext}"
        
        return send_file(
            output_buffer,
            mimetype='image/gif',
            as_attachment=True,
            download_name=enhanced_filename
        )
        
    except Exception as e:
        return jsonify({'error': f'Processing failed: {str(e)}'}), 500

@gif_bp.route('/info', methods=['GET'])
def get_info():
    """Get information about the GIF enhancement service"""
    return jsonify({
        'service': 'GIF Quality Enhancer',
        'supported_formats': ['gif'],
        'max_file_size': '50MB',
        'features': [
            'Sharpness enhancement (0.1x - 5.0x)',
            'Resolution upscaling (1x, 2x, 4x)',
            'Animated GIF support',
            'Quality optimization'
        ]
    })

