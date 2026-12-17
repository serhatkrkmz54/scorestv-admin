import { NextResponse, type NextRequest } from "next/server";
import { checkSameOrigin } from "@/lib/origin-check";
import { teleskorJson } from "@/lib/teleskor";
import { teleskorAdmin, teleskorResponse } from "@/lib/teleskor-guard";

/**
 * TELE SKOR PREMIUM yönetimi — api-1 `/api/v1/admin/premium/*` düz geçiş (V97, V99, V100, V101, katman 4, V102,
 * V104-V107, V109, V113, V115, V118, V119, V120, V121, V123, V124).
 *
 * Kural api-1'de (gerekçe, süre, denetim kaydı); burası yalnız yöneticiyi
 * doğrular ve İZİNLİ yöntem + yol çiftlerini geçirir. Listede olmayan her
 * istek 404 — yol parçası api-1'e körlemesine eklenmez.
 */
const KIMLIK = String.raw`\d{1,12}`;
const IZINLI: { yontem: string; kalip: RegExp }[] = [
  { yontem: "GET", kalip: /^ozet$/ },
  { yontem: "GET", kalip: /^uyeler$/ },
  { yontem: "PUT", kalip: new RegExp(`^uyeler/${KIMLIK}$`) },
  { yontem: "DELETE", kalip: new RegExp(`^uyeler/${KIMLIK}$`) },
  { yontem: "GET", kalip: /^rehberler$/ },
  { yontem: "GET", kalip: new RegExp(`^rehberler/${KIMLIK}$`) },
  { yontem: "POST", kalip: new RegExp(`^rehberler/${KIMLIK}/uret$`) },
  { yontem: "PUT", kalip: new RegExp(`^rehberler/${KIMLIK}/gizli$`) },
  { yontem: "POST", kalip: new RegExp(`^rehberler/${KIMLIK}/sonuc$`) },
  { yontem: "GET", kalip: /^maclar$/ },
  // V99: ölçüm, "Bu maça sor" soruları, devre / maç sonu yorumunu elle üretme.
  { yontem: "GET", kalip: /^olcum$/ },
  { yontem: "GET", kalip: /^sorular$/ },
  { yontem: "DELETE", kalip: new RegExp(`^sorular/${KIMLIK}$`) },
  { yontem: "POST", kalip: new RegExp(`^rehberler/${KIMLIK}/yorum$`) },
  // V100: takım istihbarat dosyaları (liste, tek dosya, elle hazırlatma, bulgu gizleme).
  { yontem: "GET", kalip: /^dosyalar$/ },
  { yontem: "GET", kalip: new RegExp(`^dosyalar/${KIMLIK}$`) },
  { yontem: "POST", kalip: /^dosyalar\/uret$/ },
  { yontem: "PUT", kalip: new RegExp(`^dosyalar/${KIMLIK}/bulgular/\\d{1,3}/gizli$`) },
  // V101: ekip teyidi ve kendi verimizle yeniden doğrulama.
  { yontem: "PUT", kalip: new RegExp(`^dosyalar/${KIMLIK}/bulgular/\\d{1,3}/onay$`) },
  { yontem: "POST", kalip: new RegExp(`^dosyalar/${KIMLIK}/dogrula$`) },
  // Katman 4: olasılıkların isabeti (Brier), salt okuma.
  { yontem: "GET", kalip: /^kalibrasyon$/ },
  // V102: "Kuponumu yorumla" defteri (liste, gerekçeli silme).
  { yontem: "GET", kalip: /^kupon-yorumlari$/ },
  { yontem: "DELETE", kalip: new RegExp(`^kupon-yorumlari/${KIMLIK}$`) },
  // V124: kupon fotoğrafı okumaları (salt okuma, sayfalı; görsel yok).
  { yontem: "GET", kalip: /^kupon-gorselleri$/ },
  // V104: tahmin koçu yorumları; V106: oyuncu karşılaştırması yorumları (liste, gerekçeli silme).
  { yontem: "GET", kalip: /^koc-yorumlari$/ },
  { yontem: "DELETE", kalip: new RegExp(`^koc-yorumlari/${KIMLIK}$`) },
  { yontem: "GET", kalip: /^karsilastirma-yorumlari$/ },
  { yontem: "DELETE", kalip: new RegExp(`^karsilastirma-yorumlari/${KIMLIK}$`) },
  // V105: favori takım bildirimleri defteri (salt okuma).
  { yontem: "GET", kalip: /^bildirimler$/ },
  // V107: haftalık tahmin yarışması (sıralama, elle ödeme).
  { yontem: "GET", kalip: /^yarisma$/ },
  { yontem: "POST", kalip: /^yarisma\/ode$/ },
  // V109: Premium anketleri (oluştur, düzenle, durum, sil, yorum sil) ve erken erişim kataloğu (salt okuma).
  { yontem: "GET", kalip: /^anketler$/ },
  { yontem: "POST", kalip: /^anketler$/ },
  { yontem: "GET", kalip: new RegExp(`^anketler/${KIMLIK}$`) },
  { yontem: "PUT", kalip: new RegExp(`^anketler/${KIMLIK}$`) },
  { yontem: "DELETE", kalip: new RegExp(`^anketler/${KIMLIK}$`) },
  { yontem: "POST", kalip: new RegExp(`^anketler/${KIMLIK}/durum$`) },
  { yontem: "DELETE", kalip: new RegExp(`^anketler/${KIMLIK}/yorumlar/${KIMLIK}$`) },
  { yontem: "GET", kalip: /^erken-erisim$/ },
  // V113: mağaza abonelikleri, bildirim defteri, mağazaya yeniden sor, Apple test bildirimi.
  { yontem: "GET", kalip: /^satin-almalar$/ },
  { yontem: "GET", kalip: /^satin-almalar\/bildirimler$/ },
  { yontem: "POST", kalip: new RegExp(`^satin-almalar/${KIMLIK}/yenile$`) },
  { yontem: "POST", kalip: /^satin-almalar\/apple-test$/ },
  // V123: "ücretsiz deneme bitiyor" bildirimini şimdi gönder (gerekçe gövdede; abonelik başına bir kez).
  { yontem: "POST", kalip: new RegExp(`^satin-almalar/${KIMLIK}/deneme-hatirlatmasi$`) },
  // V115: "Ne kaçırdım?" canlı özetleri (liste, gerekçeli silme) ve maç sonu analizleri (liste, ayrıntı,
  // elle / yeniden üretim, gizle / yayına al).
  { yontem: "GET", kalip: /^canli-ozetler$/ },
  { yontem: "DELETE", kalip: new RegExp(`^canli-ozetler/${KIMLIK}$`) },
  { yontem: "GET", kalip: /^mac-analizleri$/ },
  { yontem: "GET", kalip: new RegExp(`^mac-analizleri/${KIMLIK}$`) },
  { yontem: "POST", kalip: new RegExp(`^mac-analizleri/${KIMLIK}/uret$`) },
  { yontem: "PUT", kalip: new RegExp(`^mac-analizleri/${KIMLIK}/gizli$`) },
  // V118: transfer etki raporları (liste, ayrıntı, oyuncu kimliğiyle elle üretim, yeniden üretim, gizle / yayına al).
  { yontem: "GET", kalip: /^transfer-raporlari$/ },
  { yontem: "GET", kalip: new RegExp(`^transfer-raporlari/${KIMLIK}$`) },
  { yontem: "POST", kalip: /^transfer-raporlari\/uret$/ },
  { yontem: "POST", kalip: new RegExp(`^transfer-raporlari/${KIMLIK}/yeniden$`) },
  { yontem: "PUT", kalip: new RegExp(`^transfer-raporlari/${KIMLIK}/gizli$`) },
  // V119: maç günü brifingleri ve Pazartesi bültenleri (liste, ayrıntı, takım + maç / hafta ile elle üretim, yeniden
  // üretim, gizle / yayına al).
  { yontem: "GET", kalip: /^brifingler$/ },
  { yontem: "GET", kalip: new RegExp(`^brifingler/${KIMLIK}$`) },
  { yontem: "POST", kalip: /^brifingler\/uret$/ },
  { yontem: "POST", kalip: new RegExp(`^brifingler/${KIMLIK}/yeniden$`) },
  { yontem: "PUT", kalip: new RegExp(`^brifingler/${KIMLIK}/gizli$`) },
  // V120: oyuncu scout raporları (liste, ayrıntı, oyuncu kimliğiyle elle üretim, yeniden üretim, gizle / yayına al).
  { yontem: "GET", kalip: /^oyuncu-raporlari$/ },
  { yontem: "GET", kalip: new RegExp(`^oyuncu-raporlari/${KIMLIK}$`) },
  { yontem: "POST", kalip: /^oyuncu-raporlari\/uret$/ },
  { yontem: "POST", kalip: new RegExp(`^oyuncu-raporlari/${KIMLIK}/yeniden$`) },
  { yontem: "PUT", kalip: new RegExp(`^oyuncu-raporlari/${KIMLIK}/gizli$`) },
  // V121: lejyoner bülteni (haftalar, ayrıntı, hafta ile elle üretim, yeniden üretim, gizle / yayına al), elle liste
  // (EKLE / CIKAR yaz, sil — gerekçe gövdede) ve motorun bugünkü listesinin önizlemesi.
  { yontem: "GET", kalip: /^lejyoner$/ },
  { yontem: "GET", kalip: new RegExp(`^lejyoner/${KIMLIK}$`) },
  { yontem: "POST", kalip: /^lejyoner\/uret$/ },
  { yontem: "POST", kalip: new RegExp(`^lejyoner/${KIMLIK}/yeniden$`) },
  { yontem: "PUT", kalip: new RegExp(`^lejyoner/${KIMLIK}/gizli$`) },
  { yontem: "GET", kalip: /^lejyoner\/liste$/ },
  { yontem: "PUT", kalip: /^lejyoner\/liste$/ },
  { yontem: "DELETE", kalip: new RegExp(`^lejyoner/liste/${KIMLIK}$`) },
  { yontem: "GET", kalip: /^lejyoner\/onizleme$/ },
];

/** Yol başına geçirilen sorgu parametreleri (başkası atılır). */
const SORGU: Record<string, string[]> = {
  rehberler: ["filtre", "sayfa", "boyut"],
  maclar: ["gun", "q", "lig"],
  olcum: ["gun"],
  sorular: ["sayfa", "boyut", "macId"],
  dosyalar: ["gun", "q", "durum", "limit"],
  kalibrasyon: ["gun"],
  "kupon-yorumlari": ["sayfa", "boyut"],
  "kupon-gorselleri": ["sayfa", "boyut"],
  "koc-yorumlari": ["sayfa", "boyut"],
  "karsilastirma-yorumlari": ["sayfa", "boyut"],
  bildirimler: ["tur", "sayfa", "boyut"],
  yarisma: ["hafta"],
  "satin-almalar": ["durum", "platform", "q", "sayfa", "boyut"],
  "satin-almalar/bildirimler": ["adet"],
  "canli-ozetler": ["sayfa", "boyut", "macId"],
  "mac-analizleri": ["filtre", "sayfa", "boyut"],
  "transfer-raporlari": ["durum", "q", "oncesi", "boyut"],
  brifingler: ["tur", "durum", "q", "oncesi", "boyut"],
  "oyuncu-raporlari": ["durum", "q", "oncesi", "boyut"],
};

type Baglam = { params: Promise<{ yol: string[] }> };

async function gecir(req: NextRequest, ctx: Baglam, yontem: string) {
  if (yontem !== "GET") {
    const bad = checkSameOrigin(req);
    if (bad) return bad;
  }
  const izin = await teleskorAdmin();
  if ("error" in izin) return izin.error;

  const { yol } = await ctx.params;
  const yolMetni = yol.join("/");
  if (!IZINLI.some((i) => i.yontem === yontem && i.kalip.test(yolMetni))) {
    return NextResponse.json({ message: "Bulunamadı." }, { status: 404 });
  }

  const q = new URLSearchParams();
  for (const anahtar of SORGU[yolMetni] ?? []) {
    const deger = req.nextUrl.searchParams.get(anahtar);
    if (deger) q.set(anahtar, deger.slice(0, 100));
  }
  const sorgu = q.toString() ? `?${q}` : "";

  const init: RequestInit = { method: yontem };
  if (yontem !== "GET") {
    try {
      init.body = JSON.stringify(await req.json());
    } catch {
      return NextResponse.json({ message: "Geçersiz istek." }, { status: 400 });
    }
  }
  const r = await teleskorJson(`/api/v1/admin/premium/${yolMetni}${sorgu}`, init);
  return teleskorResponse(r, "Premium işlemi yapılamadı.", r.status === 202 ? 202 : 200);
}

export function GET(req: NextRequest, ctx: Baglam) {
  return gecir(req, ctx, "GET");
}

export function PUT(req: NextRequest, ctx: Baglam) {
  return gecir(req, ctx, "PUT");
}

export function POST(req: NextRequest, ctx: Baglam) {
  return gecir(req, ctx, "POST");
}

export function DELETE(req: NextRequest, ctx: Baglam) {
  return gecir(req, ctx, "DELETE");
}
