const fs = require('fs');
const path = require('path');

// Create a simple PNG file programmatically
function createSimplePNG(width, height, color = [76, 175, 80, 255]) {
    // PNG file structure (simplified)
    const signature = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
    
    // IHDR chunk
    const ihdrData = Buffer.alloc(13);
    ihdrData.writeUInt32BE(width, 0);
    ihdrData.writeUInt32BE(height, 4);
    ihdrData[8] = 8; // bit depth
    ihdrData[9] = 2; // color type (RGB)
    ihdrData[10] = 0; // compression
    ihdrData[11] = 0; // filter
    ihdrData[12] = 0; // interlace
    
    const ihdrCrc = crc32(Buffer.concat([Buffer.from('IHDR'), ihdrData]));
    const ihdr = Buffer.concat([
        Buffer.from([0, 0, 0, 13]), // length
        Buffer.from('IHDR'),
        ihdrData,
        Buffer.from([ihdrCrc >> 24, (ihdrCrc >> 16) & 0xFF, (ihdrCrc >> 8) & 0xFF, ihdrCrc & 0xFF])
    ]);
    
    // Create image data (simple solid color)
    const bytesPerPixel = 3; // RGB
    const rowSize = width * bytesPerPixel + 1; // +1 for filter byte
    const imageData = Buffer.alloc(height * rowSize);
    
    for (let y = 0; y < height; y++) {
        const rowStart = y * rowSize;
        imageData[rowStart] = 0; // filter type (None)
        
        for (let x = 0; x < width; x++) {
            const pixelStart = rowStart + 1 + x * bytesPerPixel;
            
            // Create a simple robot icon pattern
            const centerX = width / 2;
            const centerY = height / 2;
            const distance = Math.sqrt((x - centerX) ** 2 + (y - centerY) ** 2);
            const radius = Math.min(width, height) / 2 - 2;
            
            if (distance <= radius) {
                // Inside circle - green background
                imageData[pixelStart] = color[0];     // R
                imageData[pixelStart + 1] = color[1]; // G
                imageData[pixelStart + 2] = color[2]; // B
                
                // Add simple robot features for larger icons
                if (width >= 32) {
                    // Eyes
                    const eyeY = centerY - height / 6;
                    const eyeSize = Math.max(1, width / 16);
                    const eyeOffset = width / 6;
                    
                    if ((Math.abs(x - (centerX - eyeOffset)) <= eyeSize && Math.abs(y - eyeY) <= eyeSize) ||
                        (Math.abs(x - (centerX + eyeOffset)) <= eyeSize && Math.abs(y - eyeY) <= eyeSize)) {
                        imageData[pixelStart] = 255;     // White eyes
                        imageData[pixelStart + 1] = 255;
                        imageData[pixelStart + 2] = 255;
                    }
                    
                    // Mouth
                    const mouthY = centerY + height / 8;
                    const mouthWidth = width / 6;
                    const mouthHeight = Math.max(1, height / 24);
                    
                    if (Math.abs(x - centerX) <= mouthWidth && Math.abs(y - mouthY) <= mouthHeight) {
                        imageData[pixelStart] = 255;     // White mouth
                        imageData[pixelStart + 1] = 255;
                        imageData[pixelStart + 2] = 255;
                    }
                }
            } else {
                // Outside circle - transparent (white for simplicity)
                imageData[pixelStart] = 255;     // R
                imageData[pixelStart + 1] = 255; // G
                imageData[pixelStart + 2] = 255; // B
            }
        }
    }
    
    // Compress image data (simplified - just add zlib header/footer)
    const zlib = require('zlib');
    const compressedData = zlib.deflateSync(imageData);
    
    const idatCrc = crc32(Buffer.concat([Buffer.from('IDAT'), compressedData]));
    const idat = Buffer.concat([
        Buffer.from([(compressedData.length >> 24) & 0xFF, (compressedData.length >> 16) & 0xFF, 
                    (compressedData.length >> 8) & 0xFF, compressedData.length & 0xFF]),
        Buffer.from('IDAT'),
        compressedData,
        Buffer.from([idatCrc >> 24, (idatCrc >> 16) & 0xFF, (idatCrc >> 8) & 0xFF, idatCrc & 0xFF])
    ]);
    
    // IEND chunk
    const iendCrc = crc32(Buffer.from('IEND'));
    const iend = Buffer.concat([
        Buffer.from([0, 0, 0, 0]), // length
        Buffer.from('IEND'),
        Buffer.from([iendCrc >> 24, (iendCrc >> 16) & 0xFF, (idatCrc >> 8) & 0xFF, iendCrc & 0xFF])
    ]);
    
    return Buffer.concat([signature, ihdr, idat, iend]);
}

// Simple CRC32 implementation
function crc32(data) {
    const table = [];
    for (let i = 0; i < 256; i++) {
        let c = i;
        for (let j = 0; j < 8; j++) {
            c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        }
        table[i] = c;
    }
    
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < data.length; i++) {
        crc = table[(crc ^ data[i]) & 0xFF] ^ (crc >>> 8);
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
}

// Create icons directory
const iconsDir = path.join(__dirname, 'extension', 'icons');
if (!fs.existsSync(iconsDir)) {
    fs.mkdirSync(iconsDir, { recursive: true });
}

// Generate icons
const sizes = [16, 32, 48, 128];
sizes.forEach(size => {
    const pngData = createSimplePNG(size, size);
    const filename = path.join(iconsDir, `icon${size}.png`);
    fs.writeFileSync(filename, pngData);
    console.log(`Created ${filename} (${size}x${size})`);
});

console.log('✅ All PNG icons created successfully!');
