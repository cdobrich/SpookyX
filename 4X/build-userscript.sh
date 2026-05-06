#!/bin/bash

# This script builds a Tampermonkey-compatible .user.js file by integrating
# the modular 4X code into the existing SpookyX.user.js structure.

# --- Configuration ---
PROJECT_ROOT="/home/clifton/code/misc/javascript/SpookyX"
FOURX_DIR="$PROJECT_ROOT/4X"
ORIGINAL_USERSCRIPT="$PROJECT_ROOT/SpookyX.user.js"
OUTPUT_DIR="$PROJECT_ROOT/dist"
OUTPUT_FILE="$OUTPUT_DIR/SpookyX-4X-enhanced.user.js"
CSS_FILE="$FOURX_DIR/css/main.css"

# --- Check for dependencies ---
if ! command -v jq &> /dev/null; then
    echo "Error: 'jq' is not installed. Please install it (e.g., sudo apt-get install jq or brew install jq)."
    exit 1
fi

# --- Create output directory ---
mkdir -p "$OUTPUT_DIR"

# --- Extract parts from the original SpookyX.user.js ---
ORIGINAL_CONTENT=$(cat "$ORIGINAL_USERSCRIPT")

# 1. Extract metadata block
METADATA_BLOCK=$(awk '/\/\/ ==UserScript==/,/\/\/ ==\/UserScript==/{print}' "$ORIGINAL_USERSCRIPT")

# 2. Extract the entire startMainScript function block
# Find the start and end lines of the function.
START_MAIN_FUNC_LINE=$(grep -n "function startMainScript()" "$ORIGINAL_USERSCRIPT" | head -n 1 | cut -d: -f1)
# Find the line where startMainScript() is called, the closing brace is just before it.
CALL_MAIN_SCRIPT_LINE=$(grep -n "startMainScript();" "$ORIGINAL_USERSCRIPT" | head -n 1 | cut -d: -f1)
END_MAIN_FUNC_LINE=$((CALL_MAIN_SCRIPT_LINE - 1)) # The line with the closing brace '}'

MAIN_SCRIPT_FUNCTION_BLOCK=$(sed -n "${START_MAIN_FUNC_LINE},${END_MAIN_FUNC_LINE}p" "$ORIGINAL_USERSCRIPT")

# 3. Extract content before startMainScript function (including jQuery fix)
# This gets everything from the start of the file up to the line before `function startMainScript() {`
# Then it removes the metadata block from that extracted content.
PRE_MAIN_SCRIPT_CONTENT=$(sed -n "1,$((${START_MAIN_FUNC_LINE}-1))p" "$ORIGINAL_USERSCRIPT" | sed '/\/\/ ==UserScript==/,/\/\/ ==\/UserScript==/d')

# 4. Extract content after startMainScript function call
POST_MAIN_SCRIPT_CALL=$(sed -n "${CALL_MAIN_SCRIPT_LINE},\$p" "$ORIGINAL_USERSCRIPT")

# --- Prepare 4X JavaScript modules ---
# The order here is important for dependencies
FOURX_JS_MODULES=(
    "js/modules/utils.js"
    "js/modules/settings.js"
    "js/modules/api.js"
    "js/modules/posts.js"
    "js/modules/ui.js"
    "js/modules/observer.js"
    "js/modules/dom.js"
    "js/modules/gallery.js"
    "js/content.js"
)

FOURX_CONCAT_JS=""
for JS_PATH in "${FOURX_JS_MODULES[@]}"; do
    FILE_PATH="$FOURX_DIR/$JS_PATH"
    if [ -f "$FILE_PATH" ]; then
        FOURX_CONCAT_JS+="$(cat "$FILE_PATH")"$'\n'
    else
        echo "Warning: 4X JavaScript file not found: $FILE_PATH"
    fi
done

# Wrap 4X code in an IIFE and add initialization calls
FOURX_CODE_BLOCK="
// --- 4X Module Integration Start ---
(function() {
    // Ensure window.FourX exists before modules are defined
    window.FourX = window.FourX || {};

    // Concatenated 4X modules
$FOURX_CONCAT_JS

    // Initialize 4X modules
    // FourX.Settings.init() is async, but in Tampermonkey context,
    // it will load settings from localStorage in the background.
    FourX.Settings.init();
    FourX.Utils.init();
    FourX.DOM.init();
    // FourX.Sites.init(); // Not explicitly listed in 4X/manifest.json content_scripts.js
    // FourX.Cache.init(); // Not explicitly listed in 4X/manifest.json content_scripts.js
    FourX.UI.init();
    FourX.Posts.init();
    FourX.Gallery.init();

    // The FourX.applySettings function is now defined within content.js
    // and called by FourX.init().
    // We don't need to call it explicitly here again.

})();
// --- 4X Module Integration End ---
"

# --- Prepare 4X CSS Injection ---
CSS_INJECTION_BLOCK=""
if [ -f "$CSS_FILE" ]; then
    CSS_CONTENT=$(cat "$CSS_FILE")
    CSS_INJECTION_BLOCK="
// Inject 4X CSS
if (typeof GM_addStyle !== 'undefined') {
    GM_addStyle(\`
$CSS_CONTENT
    \`);
} else {
    // Fallback for environments without GM_addStyle
    const style = document.createElement('style');
    style.textContent = \`
$CSS_CONTENT
    \`;
    (document.head || document.documentElement).appendChild(style);
}
"
else
    echo "Warning: 4X CSS file not found: $CSS_FILE"
fi

# --- Modify the MAIN_SCRIPT_FUNCTION_BLOCK ---
MODIFIED_MAIN_SCRIPT_FUNCTION_BLOCK=$(echo "$MAIN_SCRIPT_FUNCTION_BLOCK" | \
    # Insert 4X code and CSS injection right after the opening brace of startMainScript()
    sed "s/function startMainScript() {/function startMainScript() {\n$FOURX_CODE_BLOCK\n$CSS_INJECTION_BLOCK\n/" | \
    # Replace 'g' hotkey to use FourX.Gallery
    sed "s/shortcut.add(\s*'g',\s*function\s*()\s*{\s*if\s*(settings.UserSettings.gallery.value)\s*{\s*galleryToggle();\s*}\s*},\s*{ disable_in_input: true }\s*);/shortcut.add('g', function () { if (settings.UserSettings.gallery.value) { FourX.Gallery.toggleGallery(); } }, { disable_in_input: true });/" | \
    # Replace 'left' hotkey to use FourX.Gallery
    sed "s/shortcut.add(\s*'left',\s*function\s*()\s*{\s*if\s*(settings.UserSettings.gallery.value)\s*{\s*galleryChange(\s*'left'\s*);\s*}\s*},\s*{ disable_in_input: true }\s*);/shortcut.add('left', function () { if (settings.UserSettings.gallery.value) { FourX.Gallery.prevImage(); } }, { disable_in_input: true });/" | \
    # Replace 'right' hotkey to use FourX.Gallery
    sed "s/shortcut.add(\s*'right',\s*function\s*()\s*{\s*if\s*(settings.UserSettings.gallery.value)\s*{\s*galleryChange(\s*'right'\s*);\s*}\s*},\s*{ disable_in_input: true }\s*);/shortcut.add('right', function () { if (settings.UserSettings.gallery.value) { FourX.Gallery.nextImage(); } }, { disable_in_input: true });/" | \
    # Remove the original galleryToggle, galleryChange, and galleryUpdate functions as they are replaced by FourX.Gallery
    sed '/function galleryToggle() {/,/^      }/d' | \
    sed '/function galleryChange(direction) {/,/^      }/d' | \
    sed '/function galleryUpdate() {/,/^      }/d' \
)

# --- Assemble the final .user.js content ---
FINAL_USERSCRIPT_CONTENT="$METADATA_BLOCK
$PRE_MAIN_SCRIPT_CONTENT
$MODIFIED_MAIN_SCRIPT_FUNCTION_BLOCK
$POST_MAIN_SCRIPT_CALL
"

# --- Write to output file ---
echo "$FINAL_USERSCRIPT_CONTENT" > "$OUTPUT_FILE"

echo "Successfully generated Tampermonkey script: $OUTPUT_FILE"
echo "Please review the generated script for any remaining manual adjustments, especially regarding 'chrome' API calls if any were missed."