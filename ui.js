"use strict";
// This file runs in the plugin's UI thread
let apiKey = "";
let brandGuidelinesText = "";
async function loadGuidelines() {
    try {
        if (typeof PRELOADED_GUIDELINES !== 'undefined') {
            const data = PRELOADED_GUIDELINES;
            brandGuidelinesText = data.system_prompt || data.raw_guidelines || "";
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
function showView(viewId) {
    document.querySelectorAll(".view").forEach(el => el.classList.remove("active"));
    document.getElementById(viewId)?.classList.add("active");
}
document.addEventListener('DOMContentLoaded', () => {
    loadGuidelines();
    // Request saved settings from main thread
    parent.postMessage({ pluginMessage: { type: "load-settings" } }, "*");
    // Save API key
    document.getElementById("save-key")?.addEventListener("click", () => {
        const keyInput = document.getElementById("api-key");
        const newKey = keyInput.value.trim();
        if (newKey) {
            apiKey = newKey;
            // Save to clientStorage
            parent.postMessage({
                pluginMessage: {
                    type: "save-settings",
                    settings: { apiKey: newKey }
                }
            }, "*");
            showView("main-view");
            showStatus("API key saved", "success");
        }
        else {
            showStatus("Please enter a valid API key", "error");
        }
    });
    // Change API key link
    document.getElementById("change-key-btn")?.addEventListener("click", () => {
        showView("auth-view");
        const keyInput = document.getElementById("api-key");
        keyInput.value = apiKey; // Pre-fill with existing key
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
    const requestBody = {
        model: "claude-3-haiku-20240307",
        max_tokens: 1000,
        system: brandGuidelinesText,
        messages: [
            {
                role: "user",
                content: `Please suggest 2-3 alternative versions of the following text that better align with our brand voice and tone:\n\n"${text}"\n\nFor each suggestion, provide the revised text and a brief explanation of why it better matches our brand guidelines. \n\nIMPORTANT: You must return ONLY a valid JSON array of objects. Do not include any conversational text, preamble, or markdown formatting like 
json. Structure: [{"text": "...", "reasoning": "..."}]`,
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
        if (msg.settings && msg.settings.apiKey) {
            apiKey = msg.settings.apiKey;
            showView("main-view");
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
        for (const node of textNodes) {
            const nodeDiv = document.createElement("div");
            nodeDiv.className = "text-node";
            nodeDiv.innerHTML = `
        <div class="text-node-name">${escapeHtml(node.name)}</div>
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
