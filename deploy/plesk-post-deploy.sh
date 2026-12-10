#!/usr/bin/env bash
set -euo pipefail

# Script post-deploy para Plesk Git Deployment
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

mkdir -p storage/logs storage/backups storage/uploads
chmod -R 755 storage

if [ -f .env ]; then
  echo "[SIGMA-FP] Ejecutando migraciones pendientes..."
  php database/migrate.php
else
  echo "[SIGMA-FP] Aviso: No existe .env todavía; crea .env desde .env.example antes de migrar."
fi

echo "[SIGMA-FP] Post-deploy completado."
