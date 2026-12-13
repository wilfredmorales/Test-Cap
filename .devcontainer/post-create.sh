#!/usr/bin/env bash
set -e
if [ -f package.json ]; then
  npm install
fi
echo "Codespace listo. Arranca con: npm run dev"
echo "Supabase CLI: npx supabase <comando>"
