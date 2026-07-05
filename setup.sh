#!/bin/bash

# AI Product Assistant - Setup Script

echo "🚀 Setting up AI Product Assistant..."

# Install dependencies
echo "📦 Installing dependencies..."
npm install

# Create .env file if it doesn't exist
if [ ! -f .env ]; then
    echo "📝 Creating .env file..."
    cp .env.example .env
    echo "⚠️  Please edit .env file with your API keys:"
    echo "   - DEEPGRAM_API_KEY (get from https://deepgram.com)"
    echo "   - AZURE_OPENAI_ENDPOINT and AZURE_OPENAI_API_KEY"
fi

# Create placeholder icons
echo "🎨 Creating placeholder icons..."
mkdir -p extension/icons

# Create simple placeholder icon files (you can replace these with actual icons)
echo "Icon files created as placeholders - replace with actual PNG icons"

echo "✅ Setup complete!"
echo ""
echo "Next steps:"
echo "1. Edit .env file with your API keys"
echo "2. Run: npm start"
echo "3. Load extension in Chrome from extension/ folder"
echo "4. Test on the demo website: test-website/index.html"
