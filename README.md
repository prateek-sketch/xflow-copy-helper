# XFlow Copy Helper - Figma Plugin

A Figma plugin that helps your team write copy that perfectly aligns with Xflow's brand voice and tone. It uses the **Claude 3 Haiku** model (via Anthropic API) to analyze selected text layers and provide instant, actionable suggestions based on your specific persona guidelines.

## Features

- **Brand-Aligned Suggestions:** Automatically rewrites copy to match "The Efficiency Seeker" persona (Direct, Professional, Assertive, Practical).
- **Context Aware:** Analyzes your selected text layer in Figma.
- **One-Click Updates:** Apply suggestions directly to your designs.
- **Secure:** Your API key is stored locally on your device.

## Prerequisites

- A Figma account.
- An **Anthropic API Key** (Get one from [console.anthropic.com](https://console.anthropic.com/)).

## Installation (Development Mode)

1.  **Clone the repository:**
    ```bash
    git clone https://github.com/prateek-sketch/xflow-copy-helper.git
    cd xflow-copy-helper/plugins/copy-helper
    ```

2.  **Install dependencies:**
    ```bash
    npm install
    ```

3.  **Build the plugin:**
    ```bash
    npm run build
    ```
    *Note: This runs a custom bundle script that inlines your brand guidelines (`data/xflow-brand.yaml`) directly into the plugin.*

4.  **Import to Figma:**
    - Open the Figma Desktop App.
    - Go to **Menu > Plugins > Development > Import plugin from manifest...**
    - Navigate to `xflow-copy-helper/plugins/copy-helper/` and select `manifest.json`.

## Usage

1.  **Run the Plugin:**
    - In Figma, go to **Plugins > Development > Copy Helper**.

2.  **Configure API Key:**
    - On the first run, you will be prompted to enter your **Anthropic API Key**.
    - Paste your key (starts with `sk-ant-...`) and click **Save**.

3.  **Analyze Text:**
    - Select any **Text Layer** in your Figma canvas.
    - The "Analyze Selected Text" button will light up. Click it.
    - The plugin will generate 2-3 rewritten versions of your copy that better fit the XFlow brand voice.

4.  **Apply Changes:**
    - Click **Apply** next to any suggestion to instantly replace the text in your design.

## Updating Brand Guidelines

The source of truth for the brand voice is located at:
`plugins/copy-helper/data/xflow-brand.yaml`

To update the guidelines:
1.  Edit `xflow-brand.yaml` with your new rules, personas, or tone definitions.
2.  Run `npm run build` to re-bundle the plugin.
3.  Restart the plugin in Figma to see the changes.

## Tech Stack

- **Frontend:** HTML/CSS/TypeScript
- **Backend Logic:** Figma Plugin API
- **AI Model:** Claude 3 Haiku (via Anthropic API)
- **Build Tool:** Custom Node.js bundler + TypeScript Compiler
