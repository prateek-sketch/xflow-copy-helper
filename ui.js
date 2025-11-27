"use strict";
// This file runs in the plugin's UI thread
let apiKey = "";
let brandGuidelinesText = "";
let personas = [];
let sliderValue = 70;
let personaKeys = ["", ""]; // [Left, Right]
let minWordCount = 4;
async function loadGuidelines() {
    try {
        if (typeof PRELOADED_GUIDELINES !== 'undefined') {
            const data = PRELOADED_GUIDELINES;
            brandGuidelinesText = data.system_prompt || data.raw_guidelines || "";
            // Parse personas
            if (data.personas) {
                personas = Object.entries(data.personas).map(([key, value]) => ({
                    id: key,
                    name: value.name || key,
                    description: value.description || ""
                }));
            }
            // Determine slider configuration
            if (data.brand && data.brand.voice_mix) {
                const mix = data.brand.voice_mix;
                const keys = Object.keys(mix);
                if (keys.length >= 2) {
                    // Sort by default weight to try and align. 
                    // But usually we want specific ones.
                    // Let's just take the first two.
                    // According to yaml: efficiency_seeker: 0.7, creator: 0.3
                    // We want efficiency_seeker on Right (100%) if value is 70 (70% towards efficiency).
                    // So Key2 (Right) should be 'efficiency_seeker'.
                    // Simple heuristic: Find which one has higher default value and put it on Right.
                    const keyA = keys[0];
                    const keyB = keys[1];
                    if (mix[keyA] > mix[keyB]) {
                        // keyA is dominant. Put it on Right.
                        personaKeys = [keyB, keyA];
                        sliderValue = mix[keyA] * 100;
                    }
                    else {
                        // keyB is dominant or equal.
                        personaKeys = [keyA, keyB];
                        sliderValue = mix[keyB] * 100;
                    }
                    initPersonaSlider();
                }
            }
            else if (personas.length >= 2) {
                // Fallback if no voice_mix
                personaKeys = [personas[1].id, personas[0].id];
                sliderValue = 50;
                initPersonaSlider();
            }
        }
        else {
            brandGuidelinesText = `You are a copywriting assistant that helps ensure all text matches the brand's voice and tone guidelines.`;
        }
    }
    catch (error) {
        console.error("Failed to load guidelines:", error);
        brandGuidelinesText = `You are a copywriting assistant that helps ensure all text matches the brand's voice and tone guidelines.`;
    }
}
function initPersonaSlider() {
    const container = document.getElementById("persona-slider-container");
    const slider = document.getElementById("persona-slider");
    const labelLeft = document.getElementById("persona-left-label");
    const labelRight = document.getElementById("persona-right-label");
    const valueText = document.getElementById("slider-value-text");
    const pLeft = personas.find(p => p.id === personaKeys[0]);
    const pRight = personas.find(p => p.id === personaKeys[1]);
    if (container && slider && labelLeft && labelRight && valueText && pLeft && pRight) {
        container.style.display = "block";
        labelLeft.textContent = pLeft.name;
        labelRight.textContent = pRight.name;
        slider.value = sliderValue.toString();
        const updateText = () => {
            sliderValue = parseInt(slider.value, 10);
            const rightPercent = sliderValue;
            const leftPercent = 100 - sliderValue;
            if (rightPercent >= 50) {
                valueText.textContent = `${rightPercent}% ${pRight.name}`;
            }
            else {
                valueText.textContent = `${leftPercent}% ${pLeft.name}`;
            }
        };
        slider.addEventListener("input", updateText);
        updateText(); // Init text
    }
}
function showView(viewId) {
    document.querySelectorAll(".view").forEach(el => el.classList.remove("active"));
    document.getElementById(viewId)?.classList.add("active");
}
function openSettings() {
    const modal = document.getElementById("settings-modal");
    if (modal) {
        modal.classList.add("open");
        // Refresh inputs
        const wordCountInput = document.getElementById("min-word-count");
        if (wordCountInput)
            wordCountInput.value = minWordCount.toString();
    }
}
function closeSettings() {
    const modal = document.getElementById("settings-modal");
    if (modal)
        modal.classList.remove("open");
}
function saveSettings() {
    // Get min word count
    const wordCountInput = document.getElementById("min-word-count");
    if (wordCountInput) {
        const val = parseInt(wordCountInput.value, 10);
        if (!isNaN(val) && val > 0) {
            minWordCount = val;
        }
    }
    // Save to storage
    parent.postMessage({
        pluginMessage: {
            type: "save-settings",
            settings: {
                apiKey: apiKey,
                minWordCount: minWordCount
            }
        }
    }, "*");
    closeSettings();
    showStatus("Settings saved", "success");
}
function clearApiKey() {
    if (confirm("Are you sure you want to clear your API key? You will need to re-enter it to use the plugin.")) {
        apiKey = "";
        minWordCount = 4; // Reset default or keep it? Let's keep it. But saving empty key.
        // Save to storage
        parent.postMessage({
            pluginMessage: {
                type: "save-settings",
                settings: {
                    apiKey: "",
                    minWordCount: minWordCount
                }
            }
        }, "*");
        closeSettings();
        showView("auth-view");
        showStatus("API key cleared", "info");
    }
}
document.addEventListener('DOMContentLoaded', () => {
    loadGuidelines();
    // Request saved settings from main thread
    parent.postMessage({ pluginMessage: { type: "load-settings" } }, "*");
    // Save API key (Auth View)
    document.getElementById("save-key")?.addEventListener("click", () => {
        const keyInput = document.getElementById("api-key");
        const newKey = keyInput.value.trim();
        if (newKey) {
            apiKey = newKey;
            // Save to clientStorage
            parent.postMessage({
                pluginMessage: {
                    type: "save-settings",
                    settings: {
                        apiKey: newKey,
                        minWordCount: minWordCount
                    }
                }
            }, "*");
            showView("main-view");
            showStatus("API key saved", "success");
        }
        else {
            showStatus("Please enter a valid API key", "error");
        }
    });
    // Settings Buttons
    document.getElementById("open-settings-btn")?.addEventListener("click", openSettings);
    document.getElementById("close-settings-btn")?.addEventListener("click", closeSettings);
    document.getElementById("save-settings-btn")?.addEventListener("click", saveSettings);
    document.getElementById("clear-key-btn")?.addEventListener("click", clearApiKey);
    // Close modal on click outside
    document.getElementById("settings-modal")?.addEventListener("click", (e) => {
        if (e.target === document.getElementById("settings-modal")) {
            closeSettings();
        }
    });
    // Analyze button
    document.getElementById("analyze-btn")?.addEventListener("click", async () => {
        const resultsContainer = document.getElementById("results-container");
        if (resultsContainer) {
            resultsContainer.innerHTML = `<div class="loading"><div class="spinner"></div>Analyzing selected text...</div>`;
        }
        // Request selected text from main thread
        parent.postMessage({ pluginMessage: { type: "get-selected-text" } }, "*");
    });
});
// Show status message
function showStatus(message, type) {
    const statusEl = document.getElementById("status-message");
    if (statusEl) {
        statusEl.textContent = message;
        statusEl.className = `status ${type}`;
        statusEl.classList.remove("hidden");
        setTimeout(() => {
            statusEl.classList.add("hidden");
        }, 3000);
    }
}
async function getSuggestions(text) {
    if (!apiKey) {
        throw new Error("No API key found. Please configure your API key.");
    }
    return getAnthropicSuggestions(text);
}
async function getAnthropicSuggestions(text) {
    let userPrompt = `Please suggest 2-3 alternative versions of the following text that better align with our brand voice and tone:\n\n"${text}"`;
    if (personaKeys[0] && personaKeys[1]) {
        const pLeft = personas.find(p => p.id === personaKeys[0]);
        const pRight = personas.find(p => p.id === personaKeys[1]);
        if (pLeft && pRight) {
            const rightPercent = sliderValue;
            const leftPercent = 100 - sliderValue;
            userPrompt += `\n\nTarget Voice Mix: ${leftPercent}% ${pLeft.name}, ${rightPercent}% ${pRight.name}.`;
            if (rightPercent > leftPercent) {
                userPrompt += `\nPrimary Focus: ${pRight.name}. ${pRight.description}`;
                userPrompt += `\nSecondary Flavor: ${pLeft.name}. ${pLeft.description}`;
            }
            else {
                userPrompt += `\nPrimary Focus: ${pLeft.name}. ${pLeft.description}`;
                userPrompt += `\nSecondary Flavor: ${pRight.name}. ${pRight.description}`;
            }
        }
    }
    userPrompt += `\n\nFor each suggestion, provide the revised text and a brief explanation of why it better matches our brand guidelines. \n\nIMPORTANT: You must return ONLY a valid JSON array of objects. Do not include any conversational text, preamble, or markdown formatting like \njson. Structure: [{"text": "...", "reasoning": "..."}]`;
    const requestBody = {
        model: "claude-3-haiku-20240307",
        max_tokens: 1000,
        system: brandGuidelinesText,
        messages: [
            {
                role: "user",
                content: userPrompt,
            },
        ],
    };
    const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "x-api-key": apiKey,
            "anthropic-version": "2023-06-01",
            "anthropic-dangerous-direct-browser-access": "true"
        },
        body: JSON.stringify(requestBody),
    });
    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error?.message || "Failed to get suggestions from Anthropic");
    }
    const data = await response.json();
    const content = data.content[0]?.text || "";
    return parseResponseContent(content);
}
function parseResponseContent(content) {
    // Helper to sanitize JSON string (remove markdown, etc.)
    const cleanContent = (str) => {
        // Remove markdown code blocks if present
        return str.replace(/```json\s*([\s\S]*?)\s*```/g, '$1')
            .replace(/```\s*([\s\S]*?)\s*```/g, '$1')
            .trim();
    };
    const sanitized = cleanContent(content);
    // 1. Try direct parsing of sanitized content
    try {
        const parsed = JSON.parse(sanitized);
        if (Array.isArray(parsed))
            return parsed;
        if (parsed.suggestions && Array.isArray(parsed.suggestions))
            return parsed.suggestions;
        // Look for any array property
        const arrayVal = Object.values(parsed).find(val => Array.isArray(val));
        if (arrayVal)
            return arrayVal;
    }
    catch (e) {
        // Direct parsing failed
    }
    // 2. Try to find JSON array pattern
    try {
        const jsonMatch = sanitized.match(/[\[\s*\{[\s\S]*\}\s*\]/);
        if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]);
            if (Array.isArray(parsed))
                return parsed;
        }
    }
    catch (e) {
        // Regex parsing failed
    }
    // 3. Final Fallback: Regex for individual objects
    const suggestions = [];
    const objectRegex = /\{\s*"text"\s*:\s*"([^"]*)"(?:,\s*"reasoning"\s*:\s*"([^"]*)")?\s*\}/g;
    let match;
    while ((match = objectRegex.exec(sanitized)) !== null) {
        suggestions.push({
            text: match[1],
            reasoning: match[2]
        });
    }
    if (suggestions.length > 0)
        return suggestions;
    // 4. Absolute last resort: Treat plain text as a single suggestion
    return [{ text: sanitized }];
}
// Handle messages from main thread
window.onmessage = async (event) => {
    const msg = event.data.pluginMessage;
    if (msg.type === "settings-loaded") {
        if (msg.settings) {
            if (msg.settings.apiKey) {
                apiKey = msg.settings.apiKey;
                showView("main-view");
            }
            else {
                showView("auth-view");
            }
            if (msg.settings.minWordCount !== undefined) {
                minWordCount = msg.settings.minWordCount;
            }
        }
        else {
            showView("auth-view");
        }
    }
    if (msg.type === "selection-changed") {
        const analyzeBtn = document.getElementById("analyze-btn");
        const selectionHint = document.getElementById("selection-hint");
        if (analyzeBtn && selectionHint) {
            analyzeBtn.disabled = !msg.hasText;
            selectionHint.style.display = msg.hasText ? "none" : "block";
            // If selection is empty, clear previous results
            if (!msg.hasText) {
                const resultsContainer = document.getElementById("results-container");
                if (resultsContainer)
                    resultsContainer.innerHTML = "";
            }
        }
    }
    // Apply suggestion logic (same as before)
    const applySuggestion = (nodeId, suggestionText) => {
        parent.postMessage({
            pluginMessage: {
                type: "apply-suggestion",
                nodeId: nodeId,
                newText: suggestionText,
            },
        }, "*");
    };
    const renderSuggestions = (nodeId, suggestions, suggestionsDiv) => {
        suggestionsDiv.innerHTML = "";
        if (suggestions.length === 0) {
            suggestionsDiv.innerHTML += '<div class="status info">No suggestions available</div>';
        }
        else {
            suggestions.forEach((suggestion) => {
                const suggestionDiv = document.createElement("div");
                suggestionDiv.className = "suggestion";
                const suggestionText = document.createElement("div");
                suggestionText.className = "suggestion-text";
                suggestionText.textContent = suggestion.text;
                suggestionDiv.appendChild(suggestionText);
                if (suggestion.reasoning) {
                    const reasoningDiv = document.createElement("div");
                    reasoningDiv.className = "reasoning";
                    reasoningDiv.textContent = suggestion.reasoning;
                    suggestionDiv.appendChild(reasoningDiv);
                }
                const actionsDiv = document.createElement("div");
                actionsDiv.className = "suggestion-actions";
                const applyBtn = document.createElement("button");
                applyBtn.textContent = "Apply";
                applyBtn.onclick = () => applySuggestion(nodeId, suggestion.text);
                actionsDiv.appendChild(applyBtn);
                suggestionDiv.appendChild(actionsDiv);
                suggestionsDiv.appendChild(suggestionDiv);
            });
        }
    };
    if (msg.type === "selected-text") {
        const textNodes = msg.textNodes;
        const resultsContainer = document.getElementById("results-container");
        if (!resultsContainer)
            return;
        resultsContainer.innerHTML = "";
        // Filter by word count
        const validNodes = textNodes.filter(node => {
            const wordCount = node.text.trim().split(/\s+/).length;
            return wordCount >= minWordCount;
        });
        if (validNodes.length === 0 && textNodes.length > 0) {
            resultsContainer.innerHTML = `<div class="status info">Selected text is too short. Analysis requires at least ${minWordCount} words.</div>`;
            return;
        }
        for (const node of validNodes) {
            const nodeDiv = document.createElement("div");
            nodeDiv.className = "text-node";
            nodeDiv.innerHTML = `
        <div class="text-node-content">${escapeHtml(node.text)}</div>
        <div class="suggestions" id="suggestions-${node.id}">
          <div class="loading"><div class="spinner"></div>Generating suggestions...</div>
        </div>
      `;
            resultsContainer.appendChild(nodeDiv);
            try {
                const suggestions = await getSuggestions(node.text);
                const suggestionsDiv = document.getElementById(`suggestions-${node.id}`);
                if (suggestionsDiv) {
                    renderSuggestions(node.id, suggestions, suggestionsDiv);
                }
            }
            catch (error) {
                const suggestionsDiv = document.getElementById(`suggestions-${node.id}`);
                if (suggestionsDiv) {
                    suggestionsDiv.innerHTML = `<div class="status error">Error: ${escapeHtml(error instanceof Error ? error.message : "Unknown error")}</div>`;
                }
            }
        }
    }
    if (msg.type === "suggestion-applied") {
        showStatus("Suggestion applied successfully!", "success");
    }
    if (msg.type === "apply-error") {
        showStatus(`Error: ${msg.error}`, "error");
    }
};
function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
}
