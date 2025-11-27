const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');

const uiTemplatePath = path.join(__dirname, 'ui.template.html');
const uiJsPath = path.join(__dirname, 'ui.js');
// Switched to YAML as source of truth
const guidelinesPath = path.join(__dirname, 'data', 'xflow-brand.yaml');
const outputPath = path.join(__dirname, 'ui.html');

try {
  console.log('Bundling UI...');

  // Read files
  let html = fs.readFileSync(uiTemplatePath, 'utf8');
  let js = fs.readFileSync(uiJsPath, 'utf8');
  
  let guidelinesObj = {};
  try {
    const fileContents = fs.readFileSync(guidelinesPath, 'utf8');
    const parsedYaml = yaml.load(fileContents);
    
    // Transform into the structure expected by the UI
    // The UI expects { system_prompt: string, raw_guidelines: string, personas: object }
    // We will construct the raw_guidelines from the structured YAML
    const rawGuidelines = JSON.stringify(parsedYaml, null, 2);
    
    const brandName = parsedYaml.brand?.name || "the brand";
    const brandDesc = parsedYaml.brand?.description || "";
    
    const systemPrompt = `You are a copywriting assistant for ${brandName}. ${brandDesc}\nYour goal is to ensure all text aligns with the brand's voice and tone guidelines.\n\nBrand Guidelines:\n${rawGuidelines}`;
    
    guidelinesObj = {
      system_prompt: systemPrompt,
      raw_guidelines: rawGuidelines,
      personas: parsedYaml.personas || {},
      brand: parsedYaml.brand || {}
    };
    
  } catch (e) {
    console.warn('Warning: xflow-brand.yaml not found or invalid, using empty object.', e);
  }

  const guidelinesJson = JSON.stringify(guidelinesObj);

  // Prepare script content using concatenation.
  const scriptContent = 'const PRELOADED_GUIDELINES = ' + guidelinesJson + '; ' + js;

  // Replace script tag
  const scriptTagRegex = /<script\s+src=["']ui\.js["']>\s*<\/script>/;
  
  if (scriptTagRegex.test(html)) {
    html = html.replace(scriptTagRegex, '<script>' + scriptContent + '</script>');
  } else {
    console.log('Could not find <script src="ui.js"></script> in template. Appending script to body.');
    html = html.replace('</body>', '<script>' + scriptContent + '</script></body>');
  }

  // Write output
  fs.writeFileSync(outputPath, html);
  console.log(`Bundled UI written to ${outputPath}`);

} catch (error) {
  console.error('Build failed:', error);
  process.exit(1);
}