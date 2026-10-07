#!/usr/bin/env bash
# MedGemma Gateway Smoke Test Wrapper
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TARGET_URL="${1:-http://localhost:8080}"

python3 "${SCRIPT_DIR}/smoke_test.py" --url "${TARGET_URL}"
