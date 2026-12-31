#!/bin/sh
set -eu
prefix=""
if [ "${1:-}" = "--preview" ]; then prefix=preview.; shift; fi
export STUDIO_ORIGIN=https://${prefix}agentmeaning-studio.pages.dev
export COMMERCE_ORIGIN=https://${prefix}agentmeaning-commerce.pages.dev
export PAYMENTS_ORIGIN=https://${prefix}agentmeaning-payments.pages.dev
node build.mjs --release "$@"
