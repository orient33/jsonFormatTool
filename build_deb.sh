#!/bin/bash
set -e

echo "=== Building JSON Format Tool ==="

# Copy frontend to dist
npm run copy-frontend

# Build with Tauri
cargo tauri build --bundles deb

echo ""
echo "=== Build complete ==="
echo "DEB package location:"
find src-tauri/target/release/bundle/deb -name "*.deb" 2>/dev/null
