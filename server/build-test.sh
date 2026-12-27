#!/bin/bash
# Makes the test copy: same code, its own storage and offline cache, a visible label, and the test server.
# Usage: server/build-test.sh OUTPUT_FOLDER
set -eu
R=$(cd "$(dirname "$0")/.." && pwd); O=$1; mkdir -p "$O"
cp -r "$R"/{index.html,manifest.webmanifest,vendor} "$R"/*.js "$R"/*.css "$R"/*.svg "$R"/*.png "$O"/
cat > "$O/config.js" <<'JS'
// Test server. Made-up cases only. This key is meant to be public; the server decides what each person may do.
window.SERVER = { url: 'https://sqcxrcohxfzdtfalfwdd.supabase.co', key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNxY3hyY29oeGZ6ZHRmYWxmd2RkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgzODI1MDgsImV4cCI6MjExMzk1ODUwOH0.ruiB9XOsDUP4J04uX3C4MpDcGfP0FSviuKfE9YxFpvw' };
JS
sed -i "s/indexedDB.open('surgical-logbook'/indexedDB.open('surgical-logbook-test'/" "$O/store.js"
sed -i "s/logbook-/testlog-/g" "$O/sw.js"
sed -i "s/'logbook-theme'/'testlog-theme'/g" "$O/app.js" "$O/index.html"
sed -i "s/<title>Surgical logbook/<title>TEST logbook/; s/<header><div><span>Surgical logbook/<header><div><span>TEST COPY, made-up cases only/; s/<meta name=\"viewport\"/<meta name=\"robots\" content=\"noindex\">\n&/" "$O/index.html"
sed -i 's/"name": *"[^"]*"/"name": "TEST logbook"/; s/"short_name": *"[^"]*"/"short_name": "TEST log"/' "$O/manifest.webmanifest"
sed -i 's/<h1>Surgical logbook/<h1>TEST logbook/' "$O/app.js"
sed -i "s/T('Surgical logbook')/T('TEST logbook')/; s/say('Surgical logbook', 24/say('TEST logbook, not a real record', 24/" "$O/report.js"
grep -q "surgical-logbook-test" "$O/store.js" && grep -q "testlog-" "$O/sw.js" && ! grep -q "'logbook-" "$O/sw.js"
