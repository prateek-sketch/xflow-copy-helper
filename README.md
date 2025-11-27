# Xflow Copy Helper - Figma Plugin

A Figma plugin that helps your team write copy that perfectly aligns with Xflow's brand voice and tone. It uses the **Claude 3 Haiku** model (via Anthropic API) to analyze selected text layers and provide instant, actionable suggestions based on your specific persona guidelines.

## Features

- **Adjustable Voice Mix:** Use a slider to fine-tune the tone between different brand personas (e.g., "Efficiency Seeker" vs "Creator").
- **Smart Filtering:** Automatically filters out short text elements (configurable minimum word count) to focus on meaningful copy.
- **Quick Apply:** Instantly apply the best suggestion to multiple selected text layers with a single click. Includes **Undo** functionality.
- **Fine-Tune Suggestions:** Customize specific suggestions with **Shorten Text** and **Lengthen Text** actions.
- **Brand-Aligned Suggestions:** Rewrites copy to match specific brand traits, provided with a tone label and collapsible reasoning.
- **Context Aware:** Analyzes your selected text layer in Figma (ignoring hidden or locked layers).
- **Secure:** Your API key and settings are stored locally on your device.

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

3.  **Select Persona Mix:**
    - Use the **Range Slider** at the top to adjust the voice mix.
    - Slide towards **Persona A** or **Persona B** (e.g., 70% Efficiency Seeker) to tailor the output tone.

4.  **Analyze Text:**
    - Select any **Text Layer** in your Figma canvas.
    - **Option A (Manual):** Click **Analyze Selected Text** to generate options.
        - Review suggestions with tone labels.
        - Click the header to expand/collapse reasoning.
        - Use **Shorten** or **Lengthen** buttons to refine the copy.
        - Click **Apply** to update the text.
    - **Option B (Fast):** Click **Quick Apply** to automatically apply the top suggestion to all selected layers.
        - Use the **Undo** button if you want to revert a specific change.

5.  **Settings:**
    - Click the **Gear Icon** in the header to access settings.
    - **Minimum Word Count:** Set a threshold (default: 4) to ignore short labels or buttons.
    - **Clear API Key:** Remove your stored credentials.

## Updating Brand Guidelines

The source of truth for the brand voice is located at:
`plugins/copy-helper/data/xflow-brand.yaml`

To update the guidelines:
1.  Edit `xflow-brand.yaml`. You can define:
    - **Personas:** Detailed character traits and tone.
    - **Voice Mix:** Default weights for the slider.
    - **Messaging:** Key value propositions and example copy.
2.  Run `npm run build` to re-bundle the plugin.
3.  Restart the plugin in Figma to see the changes.

## Tech Stack

- **Frontend:** HTML/CSS/TypeScript
- **Backend Logic:** Figma Plugin API
- **AI Model:** Claude 3 Haiku (via Anthropic API)
- **Build Tool:** Custom Node.js bundler + TypeScript Compiler
