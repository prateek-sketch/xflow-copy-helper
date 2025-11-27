# Figma Copy Helper Plugin

A Figma plugin that helps your organization write and update copy based on your brand voice and tone guidelines. The plugin uses AI (OpenAI GPT-4 or Anthropic Claude) to suggest copy improvements that align with your brand guidelines.

## Features

- **Dual Mode Operation**: 
  - **AI-Powered Mode**: Get intelligent copy suggestions from OpenAI or Anthropic Claude (requires API key)
  - **Rule-Based Mode**: Works without API key by parsing brand guidelines for banned words, preferred terms, and tone patterns
- **Brand Guidelines Integration**: Automatically uses your brand voice and tone guidelines
- **Batch Processing**: Analyze multiple text nodes at once
- **One-Click Apply**: Apply suggestions directly to your Figma text layers
- **Regenerate Options**: Get new suggestions if the first ones don't fit
- **Mode Indicator**: Clear visual indication of which mode is active

## Setup

### 1. Extract Brand Guidelines from PDF

First, extract the guidelines from your PDF:

**Option A: Using Node.js (Recommended)**
```bash
cd plugins/copy-helper
npm install pdf-parse
node extract-pdf.js
```
*or* run the bundled npm script:
```bash
npm run extract-pdf
```

**Option B: Using Python**
```bash
cd ../..  # Go to project root
python3 -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install pdfplumber
python3 extract_pdf.py
```

This will create `data/voice_guidelines.json` with your brand guidelines structured for the AI.

### 2. Install Dependencies

```bash
cd plugins/copy-helper
npm install
```

### 3. Build the Plugin

```bash
npm run build
```

This compiles TypeScript files to JavaScript.

### 4. Load Plugin in Figma

1. Open Figma Desktop app
2. Go to `Plugins` → `Development` → `Import plugin from manifest...`
3. Select the `manifest.json` file in this directory
4. The plugin will appear in your plugins menu

## Usage

1. **Configure API Key (Optional)**:
   - Open the plugin from the Figma menu
   - **With API Key**: Select your AI provider (OpenAI or Anthropic), enter your API key, and click "Save API Key" to enable AI-powered mode
   - **Without API Key**: Leave the API key field empty to use rule-based mode (no API key required)
   - The mode indicator at the top shows which mode is active

2. **Get Copy Suggestions**:
   - Select one or more text nodes in Figma
   - Click "Analyze Selected Text" in the plugin panel
   - Review the suggestions provided (each suggestion shows which mode generated it)
   - Click "Apply" to replace the text with a suggestion
   - Click "Regenerate" (AI mode) or "Re-analyze" (rule-based mode) to get new suggestions

## Modes

### AI-Powered Mode (Requires API Key)
Uses advanced AI to generate intelligent copy suggestions based on your brand guidelines.

**OpenAI**
- Get your API key from: https://platform.openai.com/api-keys
- Uses GPT-4 model

**Anthropic**
- Get your API key from: https://console.anthropic.com/
- Uses Claude 3.5 Sonnet model

**Note**: API keys are stored locally in your browser's localStorage and never sent to any server except the AI provider's API.

### Rule-Based Mode (No API Key Required)
Works by parsing your brand guidelines to extract:
- **Banned/Avoided Words**: Detects and suggests replacements for words/phrases to avoid
- **Preferred Terminology**: Automatically replaces avoided terms with preferred alternatives
- **Tone Patterns**: Identifies tone indicators and suggests adjustments
- **Conciseness**: Removes unnecessary words to make text more concise

The rule-based engine analyzes your guidelines document for patterns like:
- "Avoid X" or "Don't use X"
- "Use X instead of Y" or "Prefer X over Y"
- Tone descriptors (formal, casual, friendly, professional)

**Note**: Rule-based mode works best when your guidelines document clearly states what to avoid and what to prefer. The more explicit your guidelines, the better the suggestions.

## Updating Guidelines

When your brand guidelines change:

1. Update the PDF file
2. Re-run the extraction script (`extract-pdf.js` or `extract_pdf.py`)
3. The plugin will automatically use the updated guidelines

## Development

### Project Structure

```
plugins/copy-helper/
├── manifest.json          # Plugin manifest
├── package.json           # Dependencies
├── tsconfig.json          # TypeScript config
├── ui.html                # Plugin UI
├── src/
│   ├── code.ts           # Main plugin thread (runs in Figma)
│   └── ui.ts             # UI thread (runs in plugin panel)
├── data/
│   └── voice_guidelines.json  # Brand guidelines (generated)
└── extract-pdf.js        # PDF extraction script
```

### Building

```bash
npm run build
```

This compiles:
- `src/code.ts` → `code.js`
- `src/ui.ts` → `ui.js`

### Watching for Changes

```bash
npm run watch
```

## Troubleshooting

**"No text selected"**
- Select at least one text node in Figma before clicking "Analyze Selected Text"

**API Errors (AI Mode)**
- Verify your API key is correct
- Check your API account has sufficient credits/quota
- Ensure you have network access enabled in Figma

**Rule-Based Mode Not Finding Issues**
- Make sure your guidelines document uses clear language like "avoid X", "don't use Y", "prefer A over B"
- The more explicit your guidelines, the better rule-based suggestions will be
- Consider adding an API key for more sophisticated suggestions

**Guidelines not loading**
- Make sure `data/voice_guidelines.json` exists
- Re-run the PDF extraction script if needed

**Switching Between Modes**
- To use AI mode: Enter and save an API key
- To use rule-based mode: Clear the API key field and save (or leave it empty)

## License

Internal use only - for your organization.

