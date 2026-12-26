#!/usr/bin/env python3
"""Host nativo da extensão VideoDown do Firefox: recebe uma URL e chama o
video-down.sh. Usa as configurações da extensão do GNOME, se existir."""
import json
import os
import re
import struct
import subprocess
import sys

HOME = os.path.expanduser("~")
HASHES = f"{HOME}/.vdown/logs/hashes.db"
SCHEMA = "org.gnome.shell.extensions.video-down"
SCHEMA_DIR = f"{HOME}/.local/share/gnome-shell/extensions/video-down@lucas/schemas"
# Mesmas chaves de ENV_KEYS no extension.js do GNOME
ENV_KEYS = {
    "download-dir": "VDOWN_DOWNLOAD_DIR",
    "browser-cookies": "VDOWN_BROWSER_COOKIES",
    "compress": "VDOWN_COMPRESS",
    "compress-profile": "VDOWN_COMPRESS_PROFILE",
    "compress-resources": "VDOWN_COMPRESS_RESOURCES",
    "max-parallel": "VDOWN_MAX_PARALLEL",
    "max-per-source": "VDOWN_MAX_PER_SOURCE",
    "source-limits": "VDOWN_SOURCE_LIMITS",
    "concurrent-fragments": "VDOWN_CONCURRENT_FRAGMENTS",
    "stall-timeout": "VDOWN_STALL_TIMEOUT",
    "stall-retries": "VDOWN_STALL_RETRIES",
}


def settings():
    """(caminho do script, variáveis alteradas pelo usuário)"""
    script, env = "~/bin/video-down.sh", {}
    try:
        from gi.repository import Gio
        source = Gio.SettingsSchemaSource.new_from_directory(
            SCHEMA_DIR, Gio.SettingsSchemaSource.get_default(), False)
        conf = Gio.Settings.new_full(source.lookup(SCHEMA, False), None, None)
        script = conf.get_string("script-path")
        for key, name in ENV_KEYS.items():
            value = conf.get_user_value(key)
            if value is None or value.unpack() == "":
                continue
            value = value.unpack()
            env[name] = str(int(value)) if isinstance(value, bool) else os.path.expanduser(str(value))
    except Exception as e:  # sem GNOME/PyGObject: padrões do script
        print(f"configurações do GNOME indisponíveis: {e}", file=sys.stderr)
    return os.path.expanduser(script), env


def is_known(script, url):
    """Já baixado, na fila ou baixando agora. O script não confere isso para
    YouTube, X etc. (needs_whatsapp_conversion), e no modo automático cada
    visita baixaria o mesmo vídeo outra vez."""
    # O hash sai das funções do próprio script, para nunca divergir dele.
    code = ('eval "$(sed -n -e "/^normalize_url() {/,/^}/p" '
            '-e "/^get_url_hash() {/,/^}/p" "$1")"; get_url_hash "$2"')
    digest = subprocess.run(["bash", "-c", code, "bash", script, url],
                            capture_output=True, text=True).stdout.strip()
    try:
        with open(HASHES, errors="replace") as f:
            if digest and any(line.startswith(digest + "|") for line in f):
                return True
    except OSError:
        pass
    try:
        with open(f"{HOME}/.vdown/queue.txt", errors="replace") as f:
            if url in f.read().splitlines():
                return True
    except OSError:
        pass
    for pid in filter(str.isdigit, os.listdir("/proc")):
        try:
            with open(f"/proc/{pid}/cmdline", "rb") as f:
                argv = f.read().decode("utf-8", "replace").rstrip("\0").split("\0")
        except OSError:
            continue
        if argv[-1] == url and any(os.path.basename(a) == "yt-dlp" for a in argv[:2]):
            return True
    return False


def handle(message):
    url = message.get("url", "")
    if not re.fullmatch(r"https?://[^\s\x00-\x1f]+", url):
        return {"status": "error", "error": "Endereço inválido"}
    script, env = settings()
    if not os.access(script, os.X_OK):
        return {"status": "error", "error": f"Script não encontrado: {script}"}

    cmd = message.get("cmd")
    if cmd == "check":
        return {"status": "known" if is_known(script, url) else "new"}
    if cmd != "download":
        return {"status": "error", "error": "Comando desconhecido"}
    if message.get("auto") and is_known(script, url):
        return {"status": "known"}

    # Scope próprio: fechar o Firefox não pode matar o download, nem a memória
    # do encoder contar para o navegador. stdout é o canal com o Firefox.
    result = subprocess.run(
        ["systemd-run", "--user", "--scope", "--quiet", "--collect",
         "--slice=app.slice", "--description=VideoDown", "--",
         script, *(["--force"] if message.get("force") else []), url],
        env={**os.environ, **env}, start_new_session=True, stdin=subprocess.DEVNULL,
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    if result.returncode:
        return {"status": "error", "error": f"video-down.sh falhou (código {result.returncode})"}
    return {"status": "queued"}


def main():
    header = sys.stdin.buffer.read(4)
    if len(header) < 4:
        return
    message = json.loads(sys.stdin.buffer.read(struct.unpack("=I", header)[0]))
    try:
        reply = handle(message)
    except Exception as e:
        reply = {"status": "error", "error": str(e)}
    data = json.dumps(reply).encode()
    sys.stdout.buffer.write(struct.pack("=I", len(data)) + data)
    sys.stdout.buffer.flush()


main()
