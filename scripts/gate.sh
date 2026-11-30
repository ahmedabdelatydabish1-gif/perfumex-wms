#!/usr/bin/env bash
# The gate (tasks20 T231): every build and test of the repo, one after the other, stopping at the first failure.
# Run from the repo root in Git Bash: bash scripts/gate.sh
# It does not run the golden path in a browser: that is the rehearsal (T237), done by a person before tagging demo-ok-N.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
step() { printf '\n== %s\n' "$1"; }

step "Backend: restore, build (Release), test"
cd "$root/Backend"
dotnet restore PerfumexWms.sln >/dev/null
dotnet build PerfumexWms.sln -c Release --no-restore 2>&1 | grep -E " error |Build succeeded" | sort -u
dotnet test PerfumexWms.sln -c Release --no-build 2>&1 | grep -E "Passed!|Failed!"
if dotnet test PerfumexWms.sln -c Release --no-build 2>&1 | grep -q "Failed!"; then echo "GATE FAILED: backend tests"; exit 1; fi

step "Backend: no pending model change without a migration"
if dotnet ef migrations has-pending-model-changes --configuration Release --project src/PerfumexWms.Infrastructure --startup-project src/PerfumexWms.Api >/dev/null 2>&1; then
  echo "no pending model changes"
else
  echo "GATE FAILED: the model has changes with no migration"; exit 1
fi

step "Frontend: production build, tests, reference-usage check, label check"
cd "$root/Frontend"
npx ng build --configuration production 2>&1 | grep -E "ERROR|Application bundle" ; npx ng build --configuration production >/dev/null 2>&1 || { echo "GATE FAILED: frontend build"; exit 1; }
npm run test:ci 2>&1 | sed 's/\x1b\[[0-9;]*[A-Za-z]//g' | grep -E "^TOTAL" | tee /tmp/fe-total
grep -q "FAILED" /tmp/fe-total && { echo "GATE FAILED: frontend tests"; exit 1; }
node scripts/lint-reference-usage.mjs | tail -1
node "$root/scripts/check-labels.mjs"

step "ai-service: tests"
cd "$root/ai-service"
.venv/Scripts/python -m pytest -q 2>&1 | tail -1
.venv/Scripts/python -m pytest -q >/dev/null 2>&1 || { echo "GATE FAILED: ai-service tests"; exit 1; }

step "Repository hygiene (T233)"
cd "$root"
if git ls-files | grep -iE '\.(pdf|docx?|xlsx?|pptx?|zip|msg|eml|mp4|avi|mov|pt|onnx)$' | grep -v '^docs/img/'; then
  echo "GATE FAILED: a document, media, archive or weight file is tracked"; exit 1
fi
if git grep -n -iE 'api\.openai\.com|api\.anthropic\.com|generativelanguage\.googleapis' -- ':!*.md' ':!scripts/gate.sh' >/dev/null; then
  echo "GATE FAILED: code calls an outside AI API"; exit 1
fi
echo "no company documents or outside AI calls"

printf '\nGATE PASSED (builds and tests). The golden-path rehearsal in the browser is still a person'"'"'s step before tagging.\n'
