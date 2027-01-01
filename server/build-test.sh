#!/bin/bash
# Makes the test copy: same code, its own storage and offline cache, a visible label, and the test server.
# Usage: server/build-test.sh OUTPUT_FOLDER
set -eu
R=$(cd "$(dirname "$0")/.." && pwd); O=$1; mkdir -p "$O"
cp -r "$R"/{index.html,manifest.webmanifest,vendor,tissue} "$R"/*.js "$R"/*.css "$R"/*.svg "$R"/*.png "$O"/
cat > "$O/config.js" <<'JS'
// Test server. Made-up cases only. This key is meant to be public; the server decides what each person may do.
window.SERVER = { url: 'https://sqcxrcohxfzdtfalfwdd.supabase.co', key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNxY3hyY29oeGZ6ZHRmYWxmd2RkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgzODI1MDgsImV4cCI6MjExMzk1ODUwOH0.ruiB9XOsDUP4J04uX3C4MpDcGfP0FSviuKfE9YxFpvw' };
JS
sed -i "s/^  name: 'surgical-logbook',/  name: 'surgical-logbook-test',/" "$O/store.js"
# The live app and this copy share one web address, so the switchable test accounts need their own names here too.
sed -i "s/'logbook-accounts'/'testlog-accounts'/; s/surgical-logbook-test-/surgical-logbook-test-test-/g" "$O/accounts.js"
sed -i "s/logbook-/testlog-/g" "$O/sw.js"
sed -i "s/'logbook-theme'/'testlog-theme'/g" "$O/app.js" "$O/index.html"
sed -i "s/<title>STITCH/<title>STITCH TEST/; s/<header><div>/<header><div><span>TEST COPY, made-up cases only<\/span>/; s/<meta name=\"viewport\"/<meta name=\"robots\" content=\"noindex\">\n&/" "$O/index.html"
sed -i 's/"name": *"[^"]*"/"name": "STITCH TEST"/; s/"short_name": *"[^"]*"/"short_name": "STITCH TEST"/' "$O/manifest.webmanifest"
sed -i "s/^const TESTING = ''/const TESTING = 'Test copy. Use made-up cases only.'/" "$O/onboard.js"
sed -i "s/T('Medical logbook')/T('TEST medical logbook')/; s/say('Medical logbook', 24/say('TEST medical logbook, not a real record', 24/" "$O/report.js"
grep -q "name: 'surgical-logbook-test'," "$O/store.js" && grep -q "testlog-" "$O/sw.js" && ! grep -q "'logbook-" "$O/sw.js" && grep -q "Test copy" "$O/onboard.js" && grep -q "TEST medical logbook" "$O/report.js" && grep -q "STITCH TEST" "$O/index.html" && grep -q "<span>TEST COPY" "$O/index.html" \
  && grep -q "testlog-accounts" "$O/accounts.js" && grep -q "surgical-logbook-test-test-" "$O/accounts.js"
