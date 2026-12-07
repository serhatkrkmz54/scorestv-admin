#!/usr/bin/env bash
# =====================================================================
# DAĞITIM (api-1) — yönetim paneli: git'ten çek, derle, yeniden başlat.
#
# Kullanım: depo klasöründe (/opt/teleskor/panel)  ./guncelle.sh
# (Eskiden elle: git pull && docker compose -f compose.prod.yaml up -d --build)
#
# ÇÖP TOPLAMAYI ÖNCEDEN BEKLE (7 Aralık 2026, sunucuda ölçüldü): Compose
# konteyneri yenilerken eskisini durdurup SİLER, yenisini ancak sonra başlatır;
# containerd'li Docker'da (api-1) silme, o anda bekleyen bütün çöpün (eski
# imajlar, derleme önbelleği) diskten silinmesini bekliyor. 7 Aralık'ta web
# 20 dk'dan uzun kapalı kaldı (milyonlarca dosya, saniyede ~3.900). Bu yüzden
# derlemeden sonra, eski konteyner HÂLÂ ÇALIŞIRKEN yeni imajdan boş bir
# konteyner açılıp silinir; o silme çöp toplamayı bekler. Gerekçenin tamamı ve
# takılırsa ne yapılacağı teleskor-backend: guncelle.sh, docs/SUNUCU-KURULUM.md
# ("Dağıtım takılırsa"). Üç depoda aynı kalıp (değişirse üçü birlikte).
# =====================================================================
set -euo pipefail
cd "$(dirname "$0")"

DOSYA=compose.prod.yaml
PROJE=teleskor-panel
IMAJ=teleskor-panel:latest

takili_var_mi() {
  local satirlar
  satirlar=$(docker ps -a --format '{{.Names}}|{{.State}}|{{.Label "com.docker.compose.project"}}|{{.Label "teleskor.cop-bekle"}}' \
    | awk -F'|' -v p="$PROJE" '($3 == p && ($2 == "dead" || $2 == "removing" || $1 ~ /^[0-9a-f]+_/)) || $4 == "1" { print "  " $1 " (" $2 ")" }')
  if [ -n "$satirlar" ]; then
    echo "DUR: yarım kalmış bir dağıtımın konteyneri var, hiçbir şeye dokunulmadı:"
    echo "$satirlar"
    echo "Ne yapılacağı: teleskor-backend docs/SUNUCU-KURULUM.md -> 'Dağıtım takılırsa'."
    exit 1
  fi
}

cop_bekle() {
  local ad="cop-bekle-$$" bas sinir="${COP_BEKLE_SN:-3600}"
  docker create --name "$ad" --label teleskor.cop-bekle=1 "$IMAJ" >/dev/null
  bas=$(date +%s)
  echo "--- çöp toplama bekleniyor (eski konteyner çalışmaya devam ediyor) ---"
  if ! timeout "$sinir" docker rm "$ad" >/dev/null; then
    echo "DUR: çöp toplama ${sinir} sn'de bitmedi; çalışan konteynere dokunulmadı."
    echo "Ne yapılacağı: teleskor-backend docs/SUNUCU-KURULUM.md -> 'Dağıtım takılırsa'."
    exit 1
  fi
  echo "Çöp toplama bitti: $(( $(date +%s) - bas )) sn."
}

git pull --ff-only
takili_var_mi
docker compose -f "$DOSYA" build
cop_bekle
bas=$(date +%s)
docker compose -f "$DOSYA" up -d
echo "Yenileme: $(( $(date +%s) - bas )) sn."
docker image prune -f >/dev/null

echo "--- son 20 satır log ---"
docker compose -f "$DOSYA" logs --tail 20 panel
