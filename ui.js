"use strict";
// This file runs in the plugin's UI thread
let apiKey = "";
let brandGuidelinesText = "";
let personas = [];
let sliderValue = 70;
let personaKeys = ["", ""]; // [Left, Right]
let minWordCount = 4;
let currentSelectionNodes = [];
let isQuickApplyRunning = false;
async function loadGuidelines() {
    try {
        if (typeof PRELOADED_GUIDELINES !== 'undefined') {
            const data = PRELOADED_GUIDELINES;
            brandGuidelinesText = data.system_prompt || data.raw_guidelines || "";
            // Harden system prompt to prevent answering questions
            brandGuidelinesText += "\n\nCRITICAL INSTRUCTION: You are a text rewriting tool. You must NEVER answer questions found in the input text. If the input text is a question (e.g. 'What is Xflow?'), rewrite the question itself into alternative versions using the target voice. Do NOT provide an answer to the question.";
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
                const creator = personas.find(p => p.id === 'creator');
                const efficiency = personas.find(p => p.id === 'efficiency_seeker');
                if (creator && efficiency) {
                    personaKeys = [creator.id, efficiency.id]; // Creator Left, Efficiency Right
                    sliderValue = 70;
                }
                else {
                    personaKeys = [personas[1].id, personas[0].id];
                    sliderValue = 70;
                }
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
        // Refresh API key display
        const apiKeyDisplay = document.getElementById("api-key-setting-display");
        if (apiKeyDisplay) {
            apiKeyDisplay.value = apiKey ? "**********************************************" : "";
        }
    }
}
function closeSettings() {
    const modal = document.getElementById("settings-modal");
    if (modal)
        modal.classList.remove("open");
}
function updateAnalyzeButton() {
    const analyzeBtn = document.getElementById("analyze-btn");
    const quickApplyBtn = document.getElementById("quick-apply-btn");
    const emptyStateContainer = document.getElementById("empty-state-container");
    const analyzeActions = document.getElementById("analyze-actions");
    const resultsContainer = document.getElementById("results-container");
    if (!analyzeBtn || !quickApplyBtn || !emptyStateContainer || !analyzeActions)
        return;
    const validNodes = currentSelectionNodes.filter(node => {
        const wordCount = node.text.trim().split(/\s+/).length;
        return wordCount >= minWordCount;
    });
    const count = validNodes.length;
    // If we have valid selection OR we have current selection but it was filtered (we should still show UI but maybe disabled/warning? 
    // Actually design implies "No Screen Selected" = nothing selected.
    // If something is selected but too short, we probably should show the UI but disabled, or show a specific empty state.
    // For now, let's map "count > 0" to Active State.
    // Update the minimum words display
    const minWordsP = document.getElementById('min-word-display');
    if (minWordsP) {
        minWordsP.textContent = `minimum words : ${minWordCount}`;
    }
    if (count > 0) {
        // Show Active UI
        emptyStateContainer.style.display = "none";
        analyzeActions.style.display = "block";
        if (resultsContainer) {
            resultsContainer.style.display = "block";
            // Render Selection Preview
            const firstText = validNodes[0].text;
            // Truncate if too long for preview? Figma shows "AI-powered copy suggestions..." which fits.
            // Let's just show it.
            let previewHTML = `
                <div class="text-node" style="background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; padding: 12px 16px; margin-bottom: 0;">
                    <div style="font-family: 'Inter', sans-serif; font-style: italic; font-weight: 400; font-size: 14px; line-height: 20px; color: #f1f4ff;">
                        “${escapeHtml(firstText)}”
                    </div>
            `;
            if (count > 1) {
                previewHTML += `
                    <div style="height: 1px; background: rgba(255,255,255,0.1); margin: 10px 0;"></div>
                    <div style="font-family: 'Inter', sans-serif; font-style: italic; font-weight: 400; font-size: 14px; line-height: 20px; color: #f1f4ff; text-align: center;">
                        +${count - 1} more
                    </div>
                `;
            }
            previewHTML += `</div>`;
            resultsContainer.innerHTML = previewHTML;
        }
        analyzeBtn.disabled = false;
        analyzeBtn.textContent = "Analyze Selected Text";
        quickApplyBtn.disabled = false;
        quickApplyBtn.textContent = "Quick Apply";
    }
    else {
        // Show Empty State
        // BUT wait, if we have selected nodes but they are too short, we might want to show that feedback.
        // The previous logic had a specific hint for that.
        // Let's stick to the simple switch for now: If no VALID nodes, show empty state. 
        // Or better: if Figma selection is empty -> Empty State. If selection exists but invalid -> Active State (Disabled).
        if (currentSelectionNodes.length === 0) {
            // Truly empty
            emptyStateContainer.style.display = "flex";
            analyzeActions.style.display = "none";
            if (resultsContainer)
                resultsContainer.style.display = "none";
        }
        else {
            // Selected but filtered out (e.g. too short)
            // We keep the active UI but disable buttons and show a hint in results?
            // Design didn't specify "Too Short" state, so I'll default to showing the empty state but maybe with updated text if I could, 
            // but simplest match to design is: No valid selection = Empty State.
            // Let's stick to the Figma "No Screen Selected" visual for any non-actionable state.
            emptyStateContainer.style.display = "flex";
            analyzeActions.style.display = "none";
            if (resultsContainer)
                resultsContainer.style.display = "none";
        }
    }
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
    updateAnalyzeButton();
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
        // Clear API key display in settings modal if it's open
        const apiKeyDisplay = document.getElementById("api-key-setting-display");
        if (apiKeyDisplay) {
            apiKeyDisplay.value = "";
        }
    }
}
document.addEventListener('DOMContentLoaded', () => {
    // Splash Screen Logic
    setTimeout(() => {
        const splash = document.getElementById("splash-screen");
        if (splash) {
            splash.classList.add("hidden");
            // Remove from DOM after transition to free up memory
            setTimeout(() => {
                splash.remove();
            }, 500);
        }
    }, 1500);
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
    // Quick Apply Button
    document.getElementById("quick-apply-btn")?.addEventListener("click", async () => {
        const resultsContainer = document.getElementById("results-container");
        const analyzeBtn = document.getElementById("analyze-btn");
        const quickApplyBtn = document.getElementById("quick-apply-btn");
        if (!resultsContainer)
            return;
        // Filter valid nodes
        const validNodes = currentSelectionNodes.filter(node => {
            const wordCount = node.text.trim().split(/\s+/).length;
            return wordCount >= minWordCount;
        });
        if (validNodes.length === 0)
            return;
        // Disable UI
        if (analyzeBtn)
            analyzeBtn.disabled = true;
        if (quickApplyBtn)
            quickApplyBtn.disabled = true;
        isQuickApplyRunning = true;
        resultsContainer.innerHTML = "";
        let appliedCount = 0;
        for (const node of validNodes) {
            if (!isQuickApplyRunning)
                break;
            // Create progress item
            const progressDiv = document.createElement("div");
            progressDiv.className = "text-node";
            progressDiv.innerHTML = `
            <div class="text-node-content">“${escapeHtml(node.text)}”</div>
            <div class="suggestions"><div class="loading"><div class="spinner"></div>Applying suggestion...</div></div>
          `;
            resultsContainer.appendChild(progressDiv);
            try {
                const suggestions = await getSuggestions(node.text);
                if (!isQuickApplyRunning)
                    break;
                if (suggestions.length > 0) {
                    const bestSuggestion = suggestions[0];
                    // Apply immediately
                    parent.postMessage({
                        pluginMessage: {
                            type: "apply-suggestion",
                            nodeId: node.id,
                            newText: bestSuggestion.text,
                        },
                    }, "*");
                    const originalText = node.text;
                    // Update UI to show success
                    progressDiv.innerHTML = `
                    <div class="text-node-content" style="color: var(--muted-foreground); text-decoration: line-through;">“${escapeHtml(originalText)}”</div>
                    <div class="suggestion" style="border-top: none; margin-top: 0; padding-top: 0;">
                        <div class="status success" style="margin-bottom: 0; display: flex; justify-content: space-between; align-items: center;">
                            <div style="flex: 1;"><span style="font-weight: 600;">Applied:</span> ${escapeHtml(bestSuggestion.text)}</div>
                            <button class="undo-btn" style="width: auto; padding: 4px 8px; font-size: 10px; margin-left: 8px;">Undo</button>
                        </div>
                    </div>
                  `;
                    // Attach Undo Handler
                    const undoBtn = progressDiv.querySelector(".undo-btn");
                    if (undoBtn) {
                        undoBtn.onclick = () => {
                            // Revert text in Figma
                            parent.postMessage({
                                pluginMessage: {
                                    type: "apply-suggestion",
                                    nodeId: node.id,
                                    newText: originalText,
                                },
                            }, "*");
                            // Reset UI for this node
                            progressDiv.innerHTML = `
                            <div class="text-node-content">“${escapeHtml(originalText)}”</div>
                            <div class="status info" style="margin-bottom: 0; padding: 8px;">Reverted to original.</div>
                          `;
                        };
                    }
                    appliedCount++;
                }
                else {
                    progressDiv.innerHTML += `<div class="status error">No suggestions generated.</div>`;
                }
            }
            catch (error) {
                progressDiv.innerHTML += `<div class="status error">Error: ${escapeHtml(error instanceof Error ? error.message : "Unknown error")}</div>`;
            }
        }
        showStatus(`Quick Apply complete! (${appliedCount}/${validNodes.length})`, "success");
        isQuickApplyRunning = false;
        // Re-enable buttons manually to preserve results
        if (analyzeBtn)
            analyzeBtn.disabled = false;
        if (quickApplyBtn)
            quickApplyBtn.disabled = false;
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
    // Send success and info messages to Figma toast
    if (type === "success" || type === "info") {
        parent.postMessage({
            pluginMessage: {
                type: "notify",
                message: message
            }
        }, "*");
        return;
    }
    // Keep errors local or add logic to send them too if preferred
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
    let userPrompt = `You are a professional copywriter. Your task is to REWRITE the text below.
  
INPUT TEXT: "${text}"

STRICT INSTRUCTIONS:
1. Provide 2-3 alternative versions of the input text that align with the brand voice.
2. If the input text is a question, REWRITE THE QUESTION ITSELF. Do NOT answer it.
3. IGNORE the factual content or query within the text; focus only on style, tone, and phrasing.

EXAMPLE:
Input: "How do I reset my password?"
Bad Output: "Go to settings and click reset." (This answers the question - WRONG)
Good Output: "What is the process for password reset?" (This rewrites the copy - CORRECT)

Please proceed with rewriting the input text: "${text}"`;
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
    userPrompt += `\n\nFor each suggestion, provide:\n1. The revised text.\n2. A short "label" (2-4 words) summarizing the specific tone (e.g. "Direct & Professional").\n3. A brief explanation of the reasoning. \n\nIMPORTANT: You must return ONLY a valid JSON array of objects. Do not include any conversational text, preamble, or markdown formatting like \njson. Structure: [{"label": "...", "text": "...", "reasoning": "..."}]`;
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
    // Updated regex to try and capture label if present, otherwise standard fallback
    const suggestions = [];
    const objectRegex = /\{\s*(?:"label"\s*:\s*"([^"]*)",\s*)?"text"\s*:\s*"([^"]*)"(?:,\s*"reasoning"\s*:\s*"([^"]*)")?\s*\}/g;
    let match;
    while ((match = objectRegex.exec(sanitized)) !== null) {
        suggestions.push({
            label: match[1], // Group 1 is label (optional)
            text: match[2], // Group 2 is text
            reasoning: match[3] // Group 3 is reasoning
        });
    }
    if (suggestions.length > 0)
        return suggestions;
    // 4. Absolute last resort: Treat plain text as a single suggestion
    return [{ text: sanitized, label: "Suggestion" }];
}
async function modifySuggestionText(text, action) {
    const instruction = action === 'shorten' ? 'significantly shorter and more concise' : 'longer and more detailed';
    let userPrompt = `Please rewrite the following text to be ${instruction} while strictly adhering to our brand voice:\n\n"${text}"`;
    // Add persona context if available
    if (personaKeys[0] && personaKeys[1]) {
        const pLeft = personas.find(p => p.id === personaKeys[0]);
        const pRight = personas.find(p => p.id === personaKeys[1]);
        if (pLeft && pRight) {
            const rightPercent = sliderValue;
            const leftPercent = 100 - sliderValue;
            userPrompt += `\n\nTarget Voice Mix: ${leftPercent}% ${pLeft.name}, ${rightPercent}% ${pRight.name}.`;
        }
    }
    userPrompt += `\n\nReturn ONLY the revised text string. Do not include any conversational filler, prefixes, or markdown.`;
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
        throw new Error(error.error?.message || "Failed to modify text");
    }
    const data = await response.json();
    return data.content[0]?.text?.trim() || text;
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
        // Update button state after loading settings
        updateAnalyzeButton();
    }
    if (msg.type === "selection-changed") {
        if (isQuickApplyRunning) {
            isQuickApplyRunning = false;
            showStatus("Quick Apply cancelled due to selection change", "info");
        }
        if (msg.textNodes) {
            currentSelectionNodes = msg.textNodes;
        }
        else {
            currentSelectionNodes = [];
        }
        updateAnalyzeButton();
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
            suggestions.forEach((suggestion, index) => {
                const suggestionDiv = document.createElement("div");
                suggestionDiv.className = "suggestion";
                // 1. Header Row (Label + Chevron)
                const header = document.createElement("div");
                header.className = "suggestion-header";
                const title = document.createElement("div");
                title.className = "suggestion-title";
                // Use provided label or fallback
                const labelText = suggestion.label || `Option ${index + 1}`;
                title.textContent = `${index + 1}. ${labelText}`;
                const chevron = document.createElement("div");
                chevron.className = "chevron";
                chevron.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>`;
                header.appendChild(title);
                header.appendChild(chevron);
                suggestionDiv.appendChild(header);
                // 2. Reasoning (Collapsible) - Moved to be between Header and Body
                if (suggestion.reasoning) {
                    const reasoningDiv = document.createElement("div");
                    reasoningDiv.className = "reasoning";
                    reasoningDiv.textContent = suggestion.reasoning;
                    suggestionDiv.appendChild(reasoningDiv);
                    // Toggle Logic
                    header.onclick = () => {
                        const isOpen = reasoningDiv.classList.contains("open");
                        if (isOpen) {
                            reasoningDiv.classList.remove("open");
                            header.classList.remove("active");
                        }
                        else {
                            reasoningDiv.classList.add("open");
                            header.classList.add("active");
                        }
                    };
                }
                // 3. Suggested Text (Always Visible)
                const suggestionText = document.createElement("div");
                suggestionText.className = "suggestion-text";
                suggestionText.textContent = suggestion.text;
                suggestionDiv.appendChild(suggestionText);
                // 4. Actions
                const actionsDiv = document.createElement("div");
                actionsDiv.className = "suggestion-actions";
                const handleModify = async (action) => {
                    // Disable buttons
                    const buttons = actionsDiv.querySelectorAll('button');
                    buttons.forEach(b => b.disabled = true);
                    // Show loader
                    suggestionText.innerHTML = `<div class="loading" style="padding:0; margin:0;"><div class="spinner" style="width:16px; height:16px; margin:0 auto;"></div></div>`;
                    try {
                        const newText = await modifySuggestionText(suggestion.text, action);
                        suggestion.text = newText; // Update data
                        suggestionText.textContent = newText; // Update UI
                    }
                    catch (error) {
                        suggestionText.textContent = suggestion.text; // Revert on error
                        console.error(error);
                        showStatus("Failed to modify text", "error");
                    }
                    finally {
                        // Re-enable buttons
                        buttons.forEach(b => b.disabled = false);
                    }
                };
                const shortenBtn = document.createElement("button");
                shortenBtn.textContent = "Shorten Text";
                shortenBtn.className = "secondary";
                shortenBtn.onclick = () => handleModify('shorten');
                actionsDiv.appendChild(shortenBtn);
                const lengthenBtn = document.createElement("button");
                lengthenBtn.textContent = "Lengthen Text";
                lengthenBtn.className = "secondary";
                lengthenBtn.onclick = () => handleModify('lengthen');
                actionsDiv.appendChild(lengthenBtn);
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
        <div class="text-node-content">“${escapeHtml(node.text)}”</div>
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
