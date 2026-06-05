#!/bin/bash
# Deployment-Script fuer all-inkl
# Ausfuehren: bash scripts/deploy.sh
#
# Voraussetzungen:
#   - SSH-Zugang zu all-inkl (SSH in KAS aktivieren)
#   - rsync installiert
#   - .env.production ausgefuellt
#
# Anpassen:
SSH_HOST="ssh.all-inkl.com"       # all-inkl SSH-Host (in KAS nachschauen)
SSH_USER="DEI-BENUTZERNAME"       # all-inkl FTP/SSH-Benutzername
REMOTE_DIR="/www/htdocs/$SSH_USER/fahrgemeinschaft"  # Zielverzeichnis
DATA_DIR="/www/htdocs/$SSH_USER/app-data"            # DB-Verzeichnis

set -e
echo "=== Fahrgemeinschaft Deployment ==="

# 1. Build
echo "[1/4] Build Next.js..."
npm run build

# 2. Statische Dateien in standalone kopieren
echo "[2/4] Standalone-Paket zusammenstellen..."
cp -r .next/static .next/standalone/.next/
cp -r public .next/standalone/

# 3. Upload per rsync (nur geaenderte Dateien)
echo "[3/4] Upload nach $SSH_USER@$SSH_HOST:$REMOTE_DIR ..."
rsync -avz --delete \
  --exclude '.git' \
  --exclude 'node_modules' \
  --exclude 'src/db/app.db' \
  .next/standalone/ \
  scripts/start.js \
  .env.production \
  "$SSH_USER@$SSH_HOST:$REMOTE_DIR/"

# 4. Server-Datenverzeichnis anlegen (nur beim ersten Mal noetig)
echo "[4/4] Server-Setup..."
ssh "$SSH_USER@$SSH_HOST" "mkdir -p $DATA_DIR && chmod 700 $DATA_DIR"

echo ""
echo "=== Deployment abgeschlossen! ==="
echo "Naechste Schritte:"
echo "  1. In all-inkl KAS: Node.js fuer die Domain aktivieren"
echo "  2. Startup-Datei: $REMOTE_DIR/start.js"
echo "  3. Node.js Version: 20.x oder hoeher"
echo "  4. .env.production auf dem Server pruefen"
echo "  5. App in KAS neu starten"
