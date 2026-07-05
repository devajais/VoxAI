#!/usr/bin/env python3
"""
Create placeholder PNG icons for Chrome extension
"""

from PIL import Image, ImageDraw, ImageFont
import os

def create_icon(size, output_path):
    # Create a new image with transparent background
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    
    # Draw a circle background
    margin = size // 8
    draw.ellipse([margin, margin, size-margin, size-margin], 
                fill=(76, 175, 80, 255), outline=(67, 160, 71, 255), width=2)
    
    # Add robot emoji or text
    try:
        # Try to use a system font
        font_size = size // 2
        font = ImageFont.truetype("/System/Library/Fonts/Apple Color Emoji.ttc", font_size)
        text = "🤖"
    except:
        # Fallback to default font with text
        font_size = size // 4
        try:
            font = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", font_size)
        except:
            font = ImageFont.load_default()
        text = "AI"
    
    # Get text bounding box
    bbox = draw.textbbox((0, 0), text, font=font)
    text_width = bbox[2] - bbox[0]
    text_height = bbox[3] - bbox[1]
    
    # Center the text
    x = (size - text_width) // 2
    y = (size - text_height) // 2
    
    # Draw the text
    draw.text((x, y), text, fill=(255, 255, 255, 255), font=font)
    
    # Save the image
    img.save(output_path, 'PNG')
    print(f"Created {output_path} ({size}x{size})")

def main():
    # Create icons directory
    icons_dir = "extension/icons"
    os.makedirs(icons_dir, exist_ok=True)
    
    # Create icons in different sizes
    sizes = [16, 32, 48, 128]
    
    for size in sizes:
        output_path = f"{icons_dir}/icon{size}.png"
        create_icon(size, output_path)
    
    print("✅ All icons created successfully!")

if __name__ == "__main__":
    main()
