#!/usr/bin/env bash
# Push env vars to Vercel and deploy to production.
# Run `vercel login` first, then: bash scripts/deploy.sh
set -euo pipefail
cd "$(dirname "$0")/.."

# Token beats interactive login: it works headless, in CI, and here.
# Put VERCEL_TOKEN in .env.local, or export it before running.
if [ -z "${VERCEL_TOKEN:-}" ] && [ -f .env.local ]; then
  VERCEL_TOKEN=$(grep '^VERCEL_TOKEN=' .env.local | head -1 | cut -d= -f2- || true)
fi

if [ -n "${VERCEL_TOKEN:-}" ]; then
  export VERCEL_TOKEN
  VC=(vercel --token "$VERCEL_TOKEN")
  echo "── authenticating with token ──"
else
  VC=(vercel)
  if ! vercel whoami >/dev/null 2>&1; then
    echo "Not authenticated."
    echo "  Either:  vercel login"
    echo "  Or:      add VERCEL_TOKEN=... to .env.local"
    echo "           (create one at https://vercel.com/account/tokens)"
    exit 1
  fi
fi

"${VC[@]}" whoami

# Link the project (non-interactive; creates it if it does not exist).
if [ ! -f .vercel/project.json ]; then
  echo "── linking project ──"
  "${VC[@]}" link --yes --project keel >/dev/null
fi

echo "── pushing environment variables ──"
push () {
  local key="$1"
  local val
  val=$(grep "^${key}=" .env.local | head -1 | cut -d= -f2- || true)
  if [ -z "$val" ]; then
    echo "  skip $key (not set locally)"
    return
  fi
  # Replace any existing value rather than stacking duplicates.
  "${VC[@]}" env rm "$key" production --yes >/dev/null 2>&1 || true
  printf '%s' "$val" | "${VC[@]}" env add "$key" production >/dev/null 2>&1
  echo "  ✓ $key"
}

for k in LLM_PROVIDER LLM_MODEL LLM_ENDPOINT LLM_API_KEY LLM_API_VERSION \
         NEXT_PUBLIC_SUPABASE_URL NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY \
         SMTP_ENABLED RESEND_API_KEY SMTP_TEST_INBOX SMTP_FROM; do
  push "$k"
done

echo ""
echo "── deploying ──"
"${VC[@]}" deploy --prod --yes
