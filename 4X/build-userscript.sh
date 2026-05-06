#!/bin/bash

# Build script for 4X Tampermonkey User Script

OUTPUT_DIR="dist"
OUTPUT_FILE="$OUTPUT_DIR/4X.user.js"
TEMP_DIR="$OUTPUT_DIR/temp_userscript"

# Create output and temporary directories
mkdir -p "$OUTPUT_DIR"
mkdir -p "$TEMP_DIR"

echo "Building 4X Tampermonkey User Script..."

# --- 1. Extract Metadata from manifest.json ---
MANIFEST_CONTENT=$(cat manifest.json)
NAME=$(echo "$MANIFEST_CONTENT" | grep -oP '"name":\s*"\K[^"]+')
VERSION=$(echo "$MANIFEST_CONTENT" | grep -oP '"version":\s*"\K[^"]+')
DESCRIPTION=$(echo "$MANIFEST_CONTENT" | grep -oP '"description":\s*"\K[^"]+')
MATCHES=$(echo "$MANIFEST_CONTENT" | jq -r '.content_scripts[0].matches[]')

# --- 2. Construct User Script Header ---
{
  echo "// ==UserScript=="
  echo "// @name         $NAME"
  echo "// @version      $VERSION"
  echo "// @description  $DESCRIPTION"
  for match_pattern in $MATCHES; do
    echo "// @match        $match_pattern"
  done
  echo "// @grant        GM_getValue"
  echo "// @grant        GM_setValue"
  echo "// @grant        GM_addStyle"
  echo "// @run-at       document-idle"
  echo "// ==/UserScript=="
  echo ""
} > "$OUTPUT_FILE"

# --- 3. Adapt Chrome APIs for Tampermonkey (create temporary files) ---

# settings.js adaptation
echo "Adapting settings.js..."
sed 's/chrome.storage.local.get/GM_getValue/g; s/chrome.storage.local.set/GM_setValue/g' js/modules/settings.js > "$TEMP_DIR/settings.js"

# posts.js adaptation
echo "Adapting posts.js..."
# Replace chrome.runtime.sendMessage for yourPosts with GM_getValue/GM_setValue
sed -E '
s/chrome.runtime.sendMessage\(\{action: "getYourPosts"\}, response => \{/GM_getValue("yourPosts", "[]").then(storedPosts => { const response = { yourPosts: JSON.parse(storedPosts) };/g;
s/chrome.runtime.sendMessage\(\{action: "saveYourPosts", yourPosts: this.yourPosts\}\);/GM_setValue("yourPosts", JSON.stringify(this.yourPosts));/g
' js/modules/posts.js > "$TEMP_DIR/posts.js"

# content.js adaptation
echo "Adapting content.js..."
# Remove chrome.runtime.onMessage.addListener and related handleMessage function
# Remove FourX.UI.openSettingsPanel() call
# Remove FourX.handleMessage function entirely as it's for browser extension messaging
sed -E '
/chrome.runtime.onMessage.addListener\(FourX.handleMessage\);/d;
/FourX.handleMessage = function\(message, sender, sendResponse\) \{/,/^        \};$/d;
s/FourX.UI.openSettingsPanel\(\);/console.warn("4X: openSettingsPanel is not available in Tampermonkey script.");/g
' js/content.js > "$TEMP_DIR/content.js"


# --- 4. Embed CSS ---
echo "Embedding CSS..."
echo "(function() {" >> "$OUTPUT_FILE"
echo "  'use strict';" >> "$OUTPUT_FILE"
echo "  GM_addStyle(\`" >> "$OUTPUT_FILE"
cat css/main.css >> "$OUTPUT_FILE"
echo "\`);" >> "$OUTPUT_FILE"
echo "})();" >> "$OUTPUT_FILE"
echo "" >> "$OUTPUT_FILE"

# --- 5. Concatenate JavaScript Modules ---
echo "Concatenating JavaScript modules..."

# Embed external libraries first
cat lib/jquery.min.js >> "$OUTPUT_FILE"
cat lib/jquery.selection.js >> "$OUTPUT_FILE"
cat lib/jquery.mousewheel.min.js >> "$OUTPUT_FILE"
cat lib/colz.class.min.js >> "$OUTPUT_FILE"

# Core modules (order matters for dependencies)
cat "$TEMP_DIR/settings.js" >> "$OUTPUT_FILE"
cat js/modules/utils.js >> "$OUTPUT_FILE"
cat js/modules/dom.js >> "$OUTPUT_FILE"
cat js/modules/debug.js >> "$OUTPUT_FILE"
cat js/modules/cache.js >> "$OUTPUT_FILE"
cat js/modules/api.js >> "$OUTPUT_FILE"
cat js/modules/sites.js >> "$OUTPUT_FILE"
cat js/modules/ui.js >> "$OUTPUT_FILE"
cat js/modules/observer.js >> "$OUTPUT_FILE"
cat js/modules/highlight.js >> "$OUTPUT_FILE"
cat js/modules/postProcessor.js >> "$OUTPUT_FILE"
cat "$TEMP_DIR/posts.js" >> "$OUTPUT_FILE"
cat js/modules/gallery.js >> "$OUTPUT_FILE"
cat "$TEMP_DIR/content.js" >> "$OUTPUT_FILE"

# Clean up temporary files
rm -rf "$TEMP_DIR"

echo "Build complete: $OUTPUT_FILE"
echo "Please review the generated script for any further manual adjustments."
echo "Remember to install 'jq' if you don't have it (e.g., sudo apt-get install jq or brew install jq)."
