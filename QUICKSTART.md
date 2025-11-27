# Quick Start Guide

## 1. Extract Brand Guidelines

First, extract your brand guidelines from the PDF:

```bash
# Option 1: Using Node.js (recommended)
cd plugins/copy-helper
npm install pdf-parse
npm run extract-pdf

# Option 2: Using Python
cd ../..  # Go to project root
python3 -m venv venv
source venv/bin/activate
pip install pdfplumber
python3 extract_pdf.py
```

## 2. Build the Plugin

```bash
cd plugins/copy-helper
npm install
npm run build
```

## 3. Load in Figma

1. Open Figma Desktop
2. Go to `Plugins` → `Development` → `Import plugin from manifest...`
3. Select `plugins/copy-helper/manifest.json`
4. The plugin will appear in your plugins menu

## 4. First Use

1. Open the plugin from the menu
2. **Option A (AI Mode)**: Enter your API key (OpenAI or Anthropic) and click "Save API Key"
   - **Option B (Rule-Based Mode)**: Leave API key empty to use rule-based mode (no API key needed)
3. Select a text node in Figma
4. Click "Analyze Selected Text"
5. Review and apply suggestions! (Each suggestion shows which mode generated it)

## Troubleshooting

- **Build errors?** Make sure you ran `npm install` first
- **Can't load plugin?** Check that `code.js` and `ui.js` exist (run `npm run build`)
- **API errors (AI mode)?** Verify your API key and that you have network access enabled in Figma
- **No suggestions (rule-based mode)?** Make sure `data/voice_guidelines.json` exists and your guidelines use clear language like "avoid X" or "prefer Y"
- **Want to switch modes?** Clear the API key field and save to use rule-based mode, or enter an API key to use AI mode

