#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

NODE_MAJOR_REQUIRED=26
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js ${NODE_MAJOR_REQUIRED} is required. Select a compatible Codex Cloud image or install Node.js ${NODE_MAJOR_REQUIRED}." >&2
  exit 1
fi
NODE_MAJOR="$(node -p 'Number(process.versions.node.split(".")[0])')"
if [[ "$NODE_MAJOR" -ne "$NODE_MAJOR_REQUIRED" ]]; then
  echo "Expected Node.js ${NODE_MAJOR_REQUIRED}; found $(node --version)." >&2
  exit 1
fi

if ! command -v pnpm >/dev/null 2>&1; then
  echo "pnpm 11.25.0 is required. Enable the package manager with Corepack or the cloud image's package manager setup." >&2
  exit 1
fi
PNPM_VERSION="$(pnpm --version)"
if [[ "$PNPM_VERSION" != "11.25.0" ]]; then
  echo "Expected pnpm 11.25.0; found ${PNPM_VERSION}." >&2
  exit 1
fi

echo "Installing the locked Node workspace dependencies..."
pnpm install --frozen-lockfile

if [[ "${1:-}" == "--research" ]]; then
  if ! command -v python3.12 >/dev/null 2>&1; then
    echo "Python 3.12 is required for the RAG engine and reference app. Select a cloud image with Python 3.12." >&2
    exit 1
  fi
  python3.12 -m venv research/rag-security/.venv-reference
  research/rag-security/.venv-reference/bin/python -m pip install \
    -r apps/rag-engine/requirements.txt \
    -r research/rag-security/reference_app/requirements.txt
  echo "Installed the pinned RAG engine and reference-app dependencies. No models or datasets were downloaded."
fi

cat <<'EOF'
Cloud setup finished.

Optional application services need the environment values in .env.example and a disposable PostgreSQL service.
Do not use production credentials or real customer targets in a research workspace.

Checks:
  pnpm --filter @unbounds/dashboard lint
  pnpm --filter @unbounds/dashboard build
  pnpm test

RAG unit tests (after --research setup):
  research/rag-security/.venv-reference/bin/python -m unittest discover -s apps/rag-engine/tests -v
EOF
