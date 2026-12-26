#!/usr/bin/env bash
# Instala (ou remove, com --remove) a extensão VideoDown no Firefox do Arch.
#   sudo ~/.local/share/video-down/firefox/install.sh
# O Firefox do Arch aceita extensões sem assinatura nas pastas do sistema.
# O host fica em /usr/lib/mozilla porque o Firefox não o procura em
# ~/.config/mozilla, e criar ~/.mozilla pode trocar o perfil em uso.
set -euo pipefail

here="$(cd "$(dirname "$(readlink -f "$0")")" && pwd)"
ext_dir="/usr/share/mozilla/extensions/{ec8030f7-c20a-464f-9b0e-13a3a9e97384}"
xpi="$ext_dir/video-down@lucas.xpi"
host="/usr/lib/mozilla/native-messaging-hosts/video_down.json"

if [ "$(id -u)" -ne 0 ]; then
    echo "Rode com sudo: sudo $0 $*" >&2
    exit 1
fi

if [ "${1:-}" = "--remove" ]; then
    rm -fv "$xpi" "$host"
    exit
fi

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
(cd "$here/extension" && zip -qr "$tmp/ext.xpi" .)
cat > "$tmp/host.json" <<EOF
{
  "name": "video_down",
  "description": "Envia vídeos do Firefox para o video-down.sh",
  "path": "$here/host.py",
  "type": "stdio",
  "allowed_extensions": ["video-down@lucas"]
}
EOF
install -Dm644 "$tmp/ext.xpi" "$xpi"
install -Dm644 "$tmp/host.json" "$host"
echo "Instalado. Feche e abra o Firefox e aceite a extensão VideoDown."
