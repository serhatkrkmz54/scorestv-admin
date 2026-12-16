import { ApiError } from "@/lib/api-client";

/**
 * TELE SKOR Premium sayfasının ortak parçaları — ana sayfa
 * (`TeleskorPremiumClient`) ile Ölçüm ve Sorular sekmeleri aynı biçimde
 * yazsın (tarih, dolar, sayı kutusu, rehber metni kutusu).
 */

export function hataMetni(e: unknown): string {
  return e instanceof ApiError ? e.message : "Beklenmeyen bir hata oluştu.";
}

/**
 * Okuma ucundan gelen hata. 404, panel yeni api-1 sürümünden önce
 * dağıtıldığında ucun hiç olmadığı demek ("No static resource …" yerine
 * ne olduğunu söyleyen cümle).
 */
export function okumaHatasi(e: unknown, ozellik: string, surum = "V99"): string {
  if (e instanceof ApiError && e.status === 404) {
    return `${ozellik} için api-1'in yeni sürümü (${surum}) gerekiyor; sunucu bu ucu henüz tanımıyor.`;
  }
  return hataMetni(e);
}

export function tarih(iso: string | null | undefined, saatli = true): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("tr-TR", {
    timeZone: "Europe/Istanbul",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    ...(saatli ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

/** Türkiye'nin bugünü, YYYY-AA-GG. */
export function bugunTR(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" });
}

/** YYYY-AA-GG gününü GG.AA.YYYY yazar (saat dilimi kaydırmadan). */
export function gunYaz(gun: string, yilli = true): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(gun);
  if (!m) return gun;
  return yilli ? `${m[3]}.${m[2]}.${m[1]}` : `${m[3]}.${m[2]}`;
}

export function dolar(n: number | null | undefined, basamak = 2): string {
  if (n == null || !Number.isFinite(Number(n))) return "—";
  return "$" + Number(n).toLocaleString("tr-TR", { minimumFractionDigits: basamak, maximumFractionDigits: basamak });
}

export function sayi(n: number | null | undefined): string {
  return typeof n === "number" && Number.isFinite(n) ? n.toLocaleString("tr-TR") : "—";
}

/** Yüzde, bir ondalıkla ("%42,5"); payda yoksa "—". */
export function yuzde(pay: number, payda: number): string {
  if (!payda) return "—";
  return "%" + ((pay * 100) / payda).toLocaleString("tr-TR", { maximumFractionDigits: 1 });
}

/**
 * `premium_rehber_ligler` ayarının değeri ("81, 82") → [81, 82]. api-1'in
 * `PremiumAyari.ligler` kuralı: bozuk parça atlanır, tekrar bir kez.
 */
export function ligListesi(metin: string | null | undefined): number[] {
  const l: number[] = [];
  for (const p of (metin ?? "").split(",")) {
    const t = p.trim();
    if (/^\d{1,9}$/.test(t)) {
      const id = Number(t);
      if (!l.includes(id)) l.push(id);
    }
  }
  return l;
}

/**
 * Kutu ızgarasının sınıfı: geniş ekranda tek kutuluk sıra kalmasın. 4'e
 * bölünen sayı dörtlü (varsayılan), 15'e kadar 3'e bölünen üçlü (daha çoğu
 * üçlüde altı sıra olurdu: 18 → 5 + 5 + 5 + 3), 5'e bölünen ya da 5'le
 * bölümünden 3-4 artan beşli (13 → 5 + 5 + 3), dörtlüde tek kutu artacaksa
 * yine beşli (17 → 5 + 5 + 5 + 2), gerisi dörtlü (11 → 4 + 4 + 3).
 */
export function kutuSinifi(n: number): string {
  if (n % 4 === 0) return "";
  if (n % 3 === 0 && n <= 15) return " uc-sutun";
  if (n % 5 === 0 || n % 5 >= 3) return " bes-sutun";
  if (n > 5 && n % 4 === 1) return " bes-sutun";
  return "";
}

export function Kutu({ baslik, deger, ipucu }: { baslik: string; deger: string | number; ipucu?: string }) {
  return (
    <div className="stat-card">
      <div style={{ minWidth: 0 }}>
        <div className="stat-label">{baslik}</div>
        <div className="stat-value">{deger}</div>
        {ipucu && <div className="stat-hint">{ipucu}</div>}
      </div>
    </div>
  );
}

/**
 * Rehberin ve yorumların metni — kullanıcının gördüğü düz metin olduğu gibi
 * (paragraflar, "- " maddeler, **kalın** işaretleri dâhil).
 */
export function MetinKutusu({ metin, enCokYukseklik = 360 }: { metin: string; enCokYukseklik?: number }) {
  return (
    <div
      style={{
        whiteSpace: "pre-wrap",
        overflowWrap: "anywhere",
        fontSize: 13,
        lineHeight: 1.5,
        background: "var(--surface-2, #f6f7f9)",
        border: "1px solid var(--border)",
        borderRadius: 8,
        padding: 12,
        maxHeight: enCokYukseklik,
        overflowY: "auto",
      }}
    >
      {metin}
    </div>
  );
}
