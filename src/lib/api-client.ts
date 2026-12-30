"use client";

// Tarayıcı tarafından çağrılan yardımcılar — hepsi kendi BFF rotalarımıza
// gider (backend'e ASLA doğrudan değil). Çerezler otomatik iletilir.

import type {
  AkisDenetimOzeti,
  AkisDenetimSayfasi,
  IcerikTuru,
  IhlalDefteri,
  IhlalKaydi,
  KaldirmaIstegi,
  KaldirmaOnizlemesi,
  KaldirmaSonucu,
  PremiumOdemeBildirimi,
  PremiumSatinAlmaSayfasi,
  PremiumSatinAlmaYenileSonucu,
  PremiumDenemeHatirlatmasiSonucu,
  PremiumOzet,
  PremiumUye,
  PremiumUyelikIstegi,
  PremiumRehberSayfasi,
  PremiumRehberDetayi,
  PremiumMacListesi,
  PremiumOlcum,
  PremiumSoruSayfasi,
  PremiumKuponYorumSayfasi,
  PremiumKuponGorselSayfasi,
  PremiumYorumDefteri,
  PremiumKocYorumu,
  PremiumKarsilastirmaYorumu,
  PremiumBildirimTuru,
  PremiumBildirimDefteri,
  PremiumCanliOzetDefteri,
  PremiumMacAnaliziListesi,
  PremiumMacAnaliziDetayi,
  PremiumMacAnaliziSatiri,
  PremiumMacAnaliziSuzgeci,
  PremiumTransferRaporuDetayi,
  PremiumTransferRaporuListesi,
  PremiumTransferRaporuSatiri,
  PremiumTransferRaporuSuzgeci,
  PremiumTransferUretYaniti,
  PremiumBrifingDetayi,
  PremiumBrifingListesi,
  PremiumBrifingSatiri,
  PremiumBrifingSuzgeci,
  PremiumBrifingTurSuzgeci,
  PremiumBrifingTuru,
  PremiumBrifingUretYaniti,
  PremiumOyuncuRaporuDetayi,
  PremiumOyuncuRaporuListesi,
  PremiumOyuncuRaporuSatiri,
  PremiumOyuncuRaporuSuzgeci,
  PremiumOyuncuRaporuUretYaniti,
  PremiumLejyonerDetayi,
  PremiumLejyonerIslem,
  PremiumLejyonerListeSatiri,
  PremiumLejyonerListesi,
  PremiumLejyonerOnizleme,
  PremiumLejyonerSatiri,
  PremiumLejyonerUretYaniti,
  OranDurumu,
  OranOyunu,
  PremiumYarismaHaftasi,
  PremiumAnket,
  PremiumAnketListesi,
  PremiumAnketMedyasi,
  PremiumAnketIstegi,
  PremiumAnketDurumu,
  PremiumErkenErisim,
  PremiumYorumTuru,
  PremiumDosyaListesi,
  PremiumDosyaDetayi,
  PremiumDosyaUretYaniti,
  PremiumKalibrasyon,
} from "./types";
import type {
  OyuncuOdul,
  OyuncuOdulDurumu,
  OyuncuOdulIstegi,
  OyuncuTransferDurumu,
  OyuncuTransferIstegi,
  OyuncuSakatlikDurumu,
  OyuncuSakatlikIstegi,
  OyuncuSakatlikSebebi,
  OyuncuSakatlikTuru,
  OyuncuDuzeltmeLig,
  OyuncuLigSezonu,
  OyuncuSezonDurumu,
  OyuncuBiyografiDurumu,
  OyuncuSezonIstegi,
  OyuncuSezonKalemi,
  OyuncuTransferTuru,
  TvDefterSatiri,
  TvDuzeltme,
  TvMac,
  TvUlke,
  TeleskorHaberDetayi,
  TeleskorHaberIstegi,
  TeleskorHaberListesi,
  TeleskorHaberVarlik,
  TeleskorVarlikTur,
  AppUser,
  SurumNotu,
  SurumNotuIstegi,
  TeleskorMarketProduct,
  TeleskorMarketProductRequest,
  TeleskorMarketOrder,
  TeleskorSmsDurumu,
  TeleskorOrderStatus,
  TeleskorUserPage,
  TeleskorUserDetail,
  TeleskorUserProfil,
  TeleskorOturumOzeti,
  TeleskorModerasyonOzeti,
  TeleskorUyeNotu,
  TeleskorCreateUserRequest,
  TeleskorRole,
  TeleskorPointAccount,
  CeviriSayfasi,
  CeviriSozlukSatiri,
  TeleskorSohbetSikayeti,
  TeleskorSohbetMacListesi,
  TeleskorSohbetMesajSayfasi,
  TeleskorAkisSikayeti,
  TeleskorDestekTalebi,
  TeleskorDestekYazismasi,
  DenetimSayfasi,
  DenetimZinciri,
  SaglikOzeti,
  YayinTanisi,
  DuyuruKaydi,
  DuyuruOnizleme,
  DuyuruIstegi,
  SozlesmeMetni,
  MotorOzeti,
  SenkronSonucu,
  TabloOrnegi,
  KimlikSonucu,
  ArsivDurumu,
  OneCikanLigYaniti,
  UygulamaAyari,
  UygulamaAyariIstegi,
  TeleskorMacOzeti,
  TeleskorNabizVideosu,
  TeleskorOzetUretim,
  OneCikanLigAramaSatiri,
  OneCikanLigIstegi,
  MacYayinBakisi,
  MacYayini,
  MacYayinMaci,
  MacYayinSayfasi,
  TotoHaftasi,
  TotoSayfasi,
  VideoKanali,
  VideoKanalSayfasi,
  VideoSatiri,
  VideoSayfasi,
  VideoSuzgeci,
  WidgetSitesi,
  WidgetSitesiSatiri,
  WidgetSitesiIstegi,
  WidgetKullanimi,
  VeriAlani,
  TakimEksigi,
  VeriOyuncusu,
  VeriKaydi,
  VeriStadyumu,
  VeriUlkesi,
  VatandaslikDurumu,
  VeriTeknikDirektor,
  VeriTdUyusmazlik,
  YeniStadyum,
  KadroDuzeltme,
  KadroIslem,
  KadroOyuncuBulgusu,
  KadroTakimBulgusu,
  KadroTakimKadrosu,
  KadroTakimOzeti,
  AltSayfaTaramasi,
  SayfaMetaListesi,
  SiteHaritasiAdresDenetimi,
  SiteHaritasiAyarlari,
  SiteHaritasiDosyasi,
  SiteHaritasiEkAdres,
  SiteHaritasiGecmis,
  SiteHaritasiHaric,
  SiteHaritasiIndexNowSonucu,
  SiteHaritasiOzeti,
  SiteHaritasiRobots,
} from "./types";

export class ApiError extends Error {
  status: number;
  errors?: Record<string, string>;
  constructor(status: number, message: string, errors?: Record<string, string>) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

/**
 * Durum koduna karşılık gelen kısa Türkçe metin.
 *
 * <p>Yalnız gövde JSON DEĞİLKEN kullanılıyor — yani istek bir rota
 * bulamadığında ya da araya bir hata sayfası girdiğinde. O gövde kullanıcıya
 * hiçbir şey söylemiyor; söyleyen şey durum kodu.
 */
function durumMetni(status: number): string {
  if (status === 404) {
    return (
      "İstek adresi bulunamadı (404). Panel ile sunucu sürümleri uyuşmuyor " +
      "olabilir — panelin yeniden derlenmesi gerekebilir."
    );
  }
  if (status === 401 || status === 403) return "Bu işlem için yetkin yok.";
  if (status >= 500) return `Sunucu hatası (${status}).`;
  return `Bir hata oluştu (${status}).`;
}

/**
 * Yanıtı çözer.
 *
 * <p><b>JSON OLMAYAN GÖVDE MESAJ YAPILMAZ.</b> Eskiden yapılıyordu ve bir
 * kez pahalıya patladı: Veri Düzeltme masasında eksik bir BFF rotası yüzünden
 * istek Next'in 404 SAYFASINA düştü, o sayfanın tamamı (birkaç KB HTML)
 * hata mesajı olarak ekrana basıldı. Panelin bütün hata gövdeleri
 * {@code NextResponse.json} ile dönüyor; yani JSON olmayan bir gövde,
 * isteğin hiçbir rota işleyicisine ULAŞMADIĞI anlamına geliyor.
 */
async function parse<T>(res: Response): Promise<T> {
  const text = await res.text();
  let body: unknown = null;
  let jsonMu = false;
  if (text) {
    try {
      body = JSON.parse(text);
      jsonMu = true;
    } catch {
      body = null;
    }
  }
  if (!res.ok) {
    const b = (jsonMu ? body : null) as {
      message?: string;
      errors?: Record<string, string>;
    } | null;
    throw new ApiError(
      res.status,
      b?.message ?? durumMetni(res.status),
      b?.errors,
    );
  }
  return body as T;
}

const jsonInit = (method: string, data?: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: data === undefined ? undefined : JSON.stringify(data),
});

// ---- Auth ----
export async function apiLogin(
  identifier: string,
  password: string,
  rememberMe: boolean,
): Promise<AppUser> {
  const res = await fetch("/api/auth/login", jsonInit("POST", { identifier, password, rememberMe }));
  const body = await parse<{ user: AppUser }>(res);
  return body.user;
}

export async function apiLogout(): Promise<void> {
  await fetch("/api/auth/logout", { method: "POST" });
}

export async function apiChangePassword(data: {
  currentPassword: string;
  password: string;
  passwordConfirm: string;
}): Promise<void> {
  const res = await fetch("/api/auth/password", jsonInit("POST", data));
  await parse<{ ok: boolean }>(res);
}

// ---- News ----
export interface NewsListParams {
  status?: string;
  lang?: string;
  category?: string;
  sport?: string;
  q?: string;
  page?: number;
  size?: number;
}

// ---- Yorum moderasyonu ----
export interface CommentListParams { sport?: string; deleted?: boolean; q?: string; page?: number; size?: number; }

// ---- İletişim mesajları (ADMIN) ----

// ---- TELESKOR — Telepuan Marketi (BFF /api/teleskor/*) ----
//
// Tarayıcı Teleskor'a doğrudan gitmiyor: istek panelin sunucusundan,
// yöneticinin httpOnly çerezdeki token'ıyla geçiyor (bkz. lib/teleskor.ts).

export async function apiTeleskorProducts(): Promise<TeleskorMarketProduct[]> {
  const res = await fetch("/api/teleskor/market/urunler", { method: "GET" });
  return parse<TeleskorMarketProduct[]>(res);
}

export async function apiTeleskorCreateProduct(
  data: TeleskorMarketProductRequest,
): Promise<TeleskorMarketProduct> {
  const res = await fetch("/api/teleskor/market/urunler", jsonInit("POST", data));
  return parse<TeleskorMarketProduct>(res);
}

/** KISMİ güncelleme: gönderilmeyen alana dokunulmaz. */
export async function apiTeleskorUpdateProduct(
  id: number,
  data: TeleskorMarketProductRequest,
): Promise<TeleskorMarketProduct> {
  const res = await fetch(
    `/api/teleskor/market/urunler/${id}`,
    jsonInit("PUT", data),
  );
  return parse<TeleskorMarketProduct>(res);
}

/** Ürünü vitrinden kaldırır — SİLMEZ (siparişler ona bağlı). */
export async function apiTeleskorDeactivateProduct(id: number): Promise<void> {
  const res = await fetch(`/api/teleskor/market/urunler/${id}`, {
    method: "DELETE",
  });
  await parse<{ ok: boolean }>(res);
}

/** SMS onayının durumu; eski api-1'de (V133'ten önce) null. */
export async function apiTeleskorSmsDurumu(): Promise<TeleskorSmsDurumu | null> {
  const res = await fetch("/api/teleskor/market/telefon");
  return res.status === 404 ? null : parse<TeleskorSmsDurumu>(res);
}

export async function apiTeleskorOrders(params?: {
  durum?: string;
  kullanici?: string;
  limit?: number;
}): Promise<TeleskorMarketOrder[]> {
  const q = new URLSearchParams();
  if (params?.durum) q.set("durum", params.durum);
  if (params?.kullanici) q.set("kullanici", params.kullanici);
  q.set("limit", String(params?.limit ?? 100));
  const res = await fetch(`/api/teleskor/market/siparisler?${q}`, {
    method: "GET",
  });
  return parse<TeleskorMarketOrder[]>(res);
}

/** İPTAL puanı ve stoğu geri verir — yalnız bir kez. */
export async function apiTeleskorUpdateOrder(
  id: number,
  durum: TeleskorOrderStatus,
  yoneticiNotu?: string,
): Promise<TeleskorMarketOrder> {
  const res = await fetch(
    `/api/teleskor/market/siparisler/${id}`,
    jsonInit("PUT", { durum, yoneticiNotu: yoneticiNotu ?? null }),
  );
  return parse<TeleskorMarketOrder>(res);
}

// ---- TELESKOR — Üye yönetimi ----

export async function apiTeleskorUsers(params?: {
  q?: string;
  status?: string;
  role?: string;
  page?: number;
  size?: number;
  /** "sonGorulme" | "sonGiris"; boş = en yeni üye önce. */
  sirala?: string;
  /** "true" | "false" */
  emailVerified?: string;
  /** GOOGLE | APPLE | YOK */
  bagliHesap?: string;
  /** Açık oturumun platformu: IOS | ANDROID | WEB | YOK */
  platform?: string;
  /** GUN | HAFTA | AY | PASIF | HIC */
  sonGorulme?: string;
}): Promise<TeleskorUserPage> {
  const q = new URLSearchParams();
  for (const k of ["q", "status", "role", "sirala", "emailVerified", "bagliHesap", "platform", "sonGorulme"] as const) {
    const v = params?.[k];
    if (v) q.set(k, v);
  }
  q.set("page", String(params?.page ?? 0));
  q.set("size", String(params?.size ?? 20));
  const res = await fetch(`/api/teleskor/users?${q}`, { method: "GET" });
  return parse<TeleskorUserPage>(res);
}

export async function apiTeleskorUser(id: number): Promise<TeleskorUserDetail> {
  const res = await fetch(`/api/teleskor/users/${id}`, { method: "GET" });
  return parse<TeleskorUserDetail>(res);
}

/**
 * Üyenin profil dökümü: favoriler, sevmediği takımlar ve profil sayıları.
 *
 * AYRI istek (detayla birlikte değil): favori adları Teleskor motorundan
 * çözülüyor ve motor yavaşsa ya da kapalıysa hesap bilgisi onu beklemesin.
 */
export async function apiTeleskorUserProfil(
  id: number,
): Promise<TeleskorUserProfil> {
  const res = await fetch(`/api/teleskor/users/${id}/profil`, { method: "GET" });
  return parse<TeleskorUserProfil>(res);
}

export async function apiTeleskorOturumlar(id: number): Promise<TeleskorOturumOzeti> {
  const res = await fetch(`/api/teleskor/users/${id}/oturumlar`, { method: "GET" });
  return parse<TeleskorOturumOzeti>(res);
}

/** Tek oturumu kapatır; gerekçe zorunlu (denetim kaydı). */
export async function apiTeleskorOturumKapat(
  id: number,
  oturumId: string,
  reason: string,
): Promise<void> {
  const res = await fetch(
    `/api/teleskor/users/${id}/oturumlar/${encodeURIComponent(oturumId)}/kapat`,
    jsonInit("POST", { reason }),
  );
  await parse<{ ok: boolean }>(res);
}

/** Üyenin hareket geçmişi (denetim kayıtları, görüntülemeler hariç). */
export async function apiTeleskorHareketler(
  id: number,
  page = 0,
  size = 20,
): Promise<DenetimSayfasi> {
  const res = await fetch(`/api/teleskor/users/${id}/hareketler?page=${page}&size=${size}`, {
    method: "GET",
  });
  return parse<DenetimSayfasi>(res);
}

export async function apiTeleskorModerasyon(id: number): Promise<TeleskorModerasyonOzeti> {
  const res = await fetch(`/api/teleskor/users/${id}/moderasyon`, { method: "GET" });
  return parse<TeleskorModerasyonOzeti>(res);
}

export async function apiTeleskorNotlar(id: number): Promise<TeleskorUyeNotu[]> {
  const res = await fetch(`/api/teleskor/users/${id}/notlar`, { method: "GET" });
  return parse<TeleskorUyeNotu[]>(res);
}

export async function apiTeleskorNotEkle(id: number, metin: string): Promise<TeleskorUyeNotu> {
  const res = await fetch(`/api/teleskor/users/${id}/notlar`, jsonInit("POST", { metin }));
  return parse<TeleskorUyeNotu>(res);
}

/** Yumuşak silme; gerekçe zorunlu (denetim kaydı). */
export async function apiTeleskorNotSil(id: number, notId: number, reason: string): Promise<void> {
  const res = await fetch(`/api/teleskor/users/${id}/notlar/${notId}/sil`, jsonInit("POST", { reason }));
  await parse<{ ok: boolean }>(res);
}

export async function apiTeleskorCreateUser(
  data: TeleskorCreateUserRequest,
): Promise<{ id: number }> {
  const res = await fetch("/api/teleskor/users", jsonInit("POST", data));
  return parse<{ id: number }>(res);
}

export async function apiTeleskorChangeRole(
  id: number,
  role: TeleskorRole,
  reason: string,
): Promise<void> {
  const res = await fetch(
    `/api/teleskor/users/${id}/role`,
    jsonInit("PUT", { role, reason }),
  );
  await parse<{ ok: boolean }>(res);
}

export async function apiTeleskorUserStatus(
  id: number,
  islem: "disable" | "enable" | "revoke-sessions",
  reason: string,
): Promise<void> {
  const res = await fetch(
    `/api/teleskor/users/${id}/status`,
    jsonInit("POST", { islem, reason }),
  );
  await parse<{ ok: boolean }>(res);
}

export async function apiTeleskorPoints(
  id: number,
): Promise<TeleskorPointAccount> {
  const res = await fetch(`/api/teleskor/users/${id}/telepuan`, {
    method: "GET",
  });
  return parse<TeleskorPointAccount>(res);
}

/** Pozitif ekler, negatif düşer. Gerekçe zorunlu (denetim kaydı). */
export async function apiTeleskorAdjustPoints(
  id: number,
  miktar: number,
  aciklama: string,
  reason: string,
): Promise<{ bakiye: number }> {
  const res = await fetch(
    `/api/teleskor/users/${id}/telepuan`,
    jsonInit("POST", { miktar, aciklama, reason }),
  );
  return parse<{ bakiye: number }>(res);
}

// ---- TELESKOR — Çeviri düzeltme masası ----

export async function apiCeviriListe(params: {
  tur: string;
  q?: string;
  sadeceEksik?: boolean;
  limit?: number;
  offset?: number;
  /** Boş ya da "tr": Türkçe masa. Başka dil (en, es, pt, fr, ru, ar): o dildeki adlar (ScoresTV). */
  lang?: string;
}): Promise<CeviriSayfasi> {
  const q = new URLSearchParams({ tur: params.tur });
  if (params.q) q.set("q", params.q);
  if (params.lang && params.lang !== "tr") q.set("lang", params.lang);
  if (params.sadeceEksik) q.set("sadeceEksik", "true");
  q.set("limit", String(params.limit ?? 200));
  q.set("offset", String(params.offset ?? 0));
  const res = await fetch(`/api/teleskor/ceviri?${q}`, { method: "GET" });
  return parse<CeviriSayfasi>(res);
}

/** Boş `ad` düzeltmeyi kaldırır. Yanıt: güncel `gorunen`. */
export async function apiCeviriYaz(
  tur: string,
  id: number,
  ad: string,
  lang?: string,
): Promise<{ gorunen: string | null; duzeltme: string | null }> {
  const govde = lang && lang !== "tr" ? { tur, id, ad, lang } : { tur, id, ad };
  const res = await fetch("/api/teleskor/ceviri", jsonInit("PUT", govde));
  return parse<{ gorunen: string | null; duzeltme: string | null }>(res);
}

export async function apiCeviriSozluk(
  ad: string,
): Promise<CeviriSozlukSatiri[]> {
  const res = await fetch(`/api/teleskor/ceviri/sozluk/${ad}`, { method: "GET" });
  return parse<CeviriSozlukSatiri[]>(res);
}

/** Boş `adTr` satırı sözlükten siler. */
export async function apiCeviriSozlukYaz(
  sozluk: string,
  adEn: string,
  adTr: string,
): Promise<void> {
  const res = await fetch(
    `/api/teleskor/ceviri/sozluk/${sozluk}`,
    jsonInit("PUT", { adEn, adTr }),
  );
  await parse<unknown>(res);
}

// ---- TELESKOR — Sohbet moderasyonu ----

export async function apiTeleskorSikayetler(
  limit = 100,
): Promise<TeleskorSohbetSikayeti[]> {
  const res = await fetch(`/api/teleskor/sohbet?limit=${limit}`, {
    method: "GET",
  });
  return parse<TeleskorSohbetSikayeti[]>(res);
}

function sorguDizesi(p: Record<string, string | number | boolean | undefined | null>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(p)) if (v !== undefined && v !== null && v !== "" && v !== false) sp.set(k, String(v));
  const s = sp.toString();
  return s ? `?${s}` : "";
}

/** Sohbeti olan maçlar, en son yazılan önce (imleç: önceki yanıtın `sonraki`si). */
export async function apiTeleskorSohbetMaclar(p: {
  once?: string; onceMac?: number; sikayetli?: boolean; limit?: number;
}): Promise<TeleskorSohbetMacListesi> {
  const res = await fetch(`/api/teleskor/sohbet/maclar${sorguDizesi(p)}`, { method: "GET" });
  return parse<TeleskorSohbetMacListesi>(res);
}

/** Maçın mesajları, en yeni önce (arama, silinenler, üye süzgeci). */
export async function apiTeleskorSohbetMacMesajlari(macId: number, p: {
  silinen?: boolean; oncesi?: number; q?: string; kullaniciId?: number; limit?: number;
}): Promise<TeleskorSohbetMesajSayfasi> {
  const res = await fetch(`/api/teleskor/sohbet/maclar/${macId}/mesajlar${sorguDizesi(p)}`, { method: "GET" });
  return parse<TeleskorSohbetMesajSayfasi>(res);
}

/** Üyenin bütün maçlardaki mesajları (silinenler dâhil). */
export async function apiTeleskorSohbetUyeMesajlari(kullaniciId: number, p: {
  oncesi?: number; limit?: number;
}): Promise<TeleskorSohbetMesajSayfasi> {
  const res = await fetch(`/api/teleskor/sohbet/kullanicilar/${kullaniciId}/mesajlar${sorguDizesi(p)}`, { method: "GET" });
  return parse<TeleskorSohbetMesajSayfasi>(res);
}

/** Şikayeti yersiz bulup kapatır — mesaja dokunmaz. */
export async function apiTeleskorSikayetKapat(
  sikayetId: number,
): Promise<void> {
  const res = await fetch(`/api/teleskor/sohbet/sikayet/${sikayetId}`, {
    method: "POST",
  });
  await parse<{ ok: boolean }>(res);
}

// ---- TELESKOR — Destek yazışması ----

/** Destek talepleri; süzgeç verilmezse KAPALI olmayanlar. */
export async function apiTeleskorDestekListe(
  durum?: string,
  limit = 100,
): Promise<TeleskorDestekTalebi[]> {
  const sorgu = new URLSearchParams({ limit: String(limit) });
  if (durum) sorgu.set("durum", durum);
  const res = await fetch(`/api/teleskor/destek?${sorgu.toString()}`, {
    method: "GET",
  });
  return parse<TeleskorDestekTalebi[]>(res);
}

/** Talebin yazışması. Açmak yöneticinin okundu damgasını atıyor. */
export async function apiTeleskorDestekYazisma(
  id: number,
): Promise<TeleskorDestekYazismasi> {
  const res = await fetch(`/api/teleskor/destek/${id}`, { method: "GET" });
  return parse<TeleskorDestekYazismasi>(res);
}

/** Cevap yaz — kullanıcı uygulamadan okuyor ve bildirim alıyor. */
export async function apiTeleskorDestekCevap(
  id: number,
  metin: string,
  medyaIdler: number[] = [],
): Promise<TeleskorDestekYazismasi> {
  const res = await fetch(`/api/teleskor/destek/${id}/cevap`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ metin, medyaIdler }),
  });
  return parse<TeleskorDestekYazismasi>(res);
}

/**
 * Cevaba eklenecek dosyayı ÖNCEDEN yükler; dönen kimlik
 * {@link apiTeleskorDestekCevap} çağrısında gönderiliyor.
 *
 * <p>`Content-Type` BİLEREK yazılmıyor: `FormData` verildiğinde tarayıcı
 * başlığı sınır (boundary) dizesiyle birlikte kendisi üretiyor. Elle
 * yazılan bir başlık o sınırı taşımaz ve sunucu gövdeyi ayrıştıramaz.
 */
export async function apiTeleskorDestekMedya(
  dosya: File,
): Promise<{ id: number }> {
  const form = new FormData();
  form.append("file", dosya);
  const res = await fetch("/api/teleskor/destek/medya", {
    method: "POST",
    body: form,
  });
  return parse<{ id: number }>(res);
}

export async function apiTeleskorDestekDurum(
  id: number,
  durum: string,
): Promise<void> {
  const res = await fetch(`/api/teleskor/destek/${id}/durum`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ durum }),
  });
  await parse<unknown>(res);
}

// ---- TELESKOR — Sosyal akış moderasyonu ----

/** Bekleyen akış şikayetleri (gönderi ve yorum metniyle birlikte). */
export async function apiTeleskorAkisSikayetler(
  limit = 100,
): Promise<TeleskorAkisSikayeti[]> {
  const res = await fetch(`/api/teleskor/akis?limit=${limit}`, {
    method: "GET",
  });
  return parse<TeleskorAkisSikayeti[]>(res);
}

/**
 * Gönderiyi hassas içerik olarak işaretler ya da yönetici işaretini
 * kaldırır — gerekçe ZORUNLU (sunucu en az 3 karakter ister, denetim
 * kaydına girer). Gönderi silinmez, şikayetler kapanmaz.
 */
export async function apiTeleskorGonderiHassas(
  gonderiId: number,
  hassas: boolean,
  gerekce: string,
): Promise<void> {
  const res = await fetch(`/api/teleskor/akis/gonderi/${gonderiId}/hassas`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ hassas, gerekce }),
  });
  await parse<{ gonderiId: number; hassas: boolean }>(res);
}

/** Akış şikayetini yersiz bulup kapatır — içeriğe dokunmaz. */
export async function apiTeleskorAkisSikayetKapat(
  sikayetId: number,
): Promise<void> {
  const res = await fetch(`/api/teleskor/akis/sikayet/${sikayetId}`, {
    method: "POST",
  });
  await parse<{ ok: boolean }>(res);
}

/** Üye bilgilerini düzenle — KISMİ; gerekçe zorunlu (denetim kaydı). */
export async function apiTeleskorUserDuzenle(
  id: number,
  data: {
    firstName?: string;
    lastName?: string;
    displayName?: string;
    username?: string;
    email?: string;
    phone?: string;
    birthDate?: string | null;
    reason: string;
  },
): Promise<void> {
  const res = await fetch(
    `/api/teleskor/users/${id}/duzenle`,
    jsonInit("PUT", data),
  );
  await parse<{ ok: boolean }>(res);
}

/** Kaba kuvvet kilidini açar (destek işi). */
export async function apiTeleskorKilitAc(
  id: number,
  reason: string,
): Promise<void> {
  const res = await fetch(
    `/api/teleskor/users/${id}/kilit`,
    jsonInit("POST", { reason }),
  );
  await parse<{ ok: boolean }>(res);
}

/**
 * Onaylı hesap rozetini verir ya da geri alır.
 *
 * Rozet bir KİMLİK iddiası, e-posta doğrulaması değil; gerekçe zorunlu ve
 * denetim kaydına yazılıyor. Kullanıcının oturumları KAPANMIYOR — rozet
 * token'da taşınmadığı için yeniden giriş gerekmiyor.
 */
export async function apiTeleskorOnayRozeti(
  id: number,
  onayli: boolean,
  reason: string,
): Promise<void> {
  const res = await fetch(
    `/api/teleskor/users/${id}/onay-rozeti`,
    jsonInit("PUT", { onayli, reason }),
  );
  await parse<{ ok: boolean }>(res);
}

/**
 * Kullanıcıyı süreli olarak susturur (gönderi/yorum/sohbet kapanır).
 *
 * <p>`gerekce` KULLANICIYA GÖSTERİLİYOR: yazma denemesinde dönen 403
 * mesajı bu metni taşıyor.
 */
export async function apiTeleskorSustur(
  id: number,
  saat: number,
  gerekce: string,
): Promise<void> {
  const res = await fetch(
    `/api/teleskor/users/${id}/sustur`,
    jsonInit("POST", { saat, reason: gerekce }),
  );
  await parse<{ ok: boolean }>(res);
}

/** Susturmayı kaldırır (gerekçe denetim kaydına yazılıyor). */
export async function apiTeleskorSusturmayiKaldir(
  id: number,
  gerekce: string,
): Promise<void> {
  const res = await fetch(
    `/api/teleskor/users/${id}/sustur`,
    jsonInit("DELETE", { reason: gerekce }),
  );
  await parse<{ ok: boolean }>(res);
}

/** Profil fotoğrafını kaldırır (moderasyon; yalnız silme). */
export async function apiTeleskorAvatarSil(
  id: number,
  reason: string,
): Promise<void> {
  const res = await fetch(
    `/api/teleskor/users/${id}/avatar`,
    jsonInit("DELETE", { reason }),
  );
  await parse<{ ok: boolean }>(res);
}

// ---- TELESKOR — Denetim kaydı ----

export async function apiDenetimListe(params?: {
  userId?: string;
  event?: string;
  ip?: string;
  from?: string;
  to?: string;
  page?: number;
  size?: number;
}): Promise<DenetimSayfasi> {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params ?? {})) {
    if (v !== undefined && v !== "" && k !== "page" && k !== "size") {
      q.set(k, String(v));
    }
  }
  q.set("page", String(params?.page ?? 0));
  q.set("size", String(params?.size ?? 50));
  const res = await fetch(`/api/teleskor/denetim?${q}`, { method: "GET" });
  return parse<DenetimSayfasi>(res);
}

export async function apiDenetimDogrula(): Promise<DenetimZinciri> {
  const res = await fetch("/api/teleskor/denetim/dogrula", { method: "GET" });
  return parse<DenetimZinciri>(res);
}

// ---- TELESKOR — Sistem sağlığı ----

export async function apiTeleskorSaglik(): Promise<SaglikOzeti> {
  const res = await fetch("/api/teleskor/saglik", { method: "GET" });
  return parse<SaglikOzeti>(res);
}

/**
 * Yayın tanısı. `macId` verilmezse yalnız ayar durumu denetlenir;
 * verilince o maçın beş kapısı tek tek sınanır.
 */
export async function apiTeleskorYayinTani(
  macId?: number,
): Promise<YayinTanisi> {
  const q = macId ? `?mac=${macId}` : "";
  const res = await fetch(`/api/teleskor/yayin${q}`, { method: "GET" });
  return parse<YayinTanisi>(res);
}

// ---- TELESKOR — Sözleşme metinleri ----

export async function apiSozlesmeler(): Promise<SozlesmeMetni[]> {
  const res = await fetch("/api/teleskor/sozlesme", { method: "GET" });
  return parse<SozlesmeMetni[]>(res);
}

export async function apiSozlesmeYayinla(data: {
  type: string;
  version: string;
  url: string;
  contentSha256?: string;
  mandatory?: boolean;
  effectiveFrom?: string;
  reason: string;
}): Promise<SozlesmeMetni> {
  const res = await fetch("/api/teleskor/sozlesme", jsonInit("POST", data));
  return parse<SozlesmeMetni>(res);
}

// ---- TELESKOR — Motor operasyonu ----

export async function apiMotorOzeti(): Promise<MotorOzeti> {
  const res = await fetch("/api/teleskor/motor", { method: "GET" });
  return parse<MotorOzeti>(res);
}

export async function apiMotorSenkronCalistir(
  kaynak: string,
): Promise<SenkronSonucu> {
  const res = await fetch(
    `/api/teleskor/motor/senkron/${encodeURIComponent(kaynak)}`,
    { method: "POST" },
  );
  return parse<SenkronSonucu>(res);
}

export async function apiMotorTablo(tablo: string): Promise<TabloOrnegi> {
  const res = await fetch(
    `/api/teleskor/motor/tablo/${encodeURIComponent(tablo)}`,
    { method: "GET" },
  );
  return parse<TabloOrnegi>(res);
}

/**
 * Kimlik arama. Sağlayıcı yönünde ARAMA TÜM TÜRLERDE yapılır — sağlayıcı
 * kimlikleri yalnız kendi türü içinde benzersiz ve aynı metin birden çok
 * varlığa denk gelebiliyor.
 */
export async function apiMotorKimlik(params: {
  saglayici?: string;
  tur?: string;
  id?: string;
}): Promise<KimlikSonucu> {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v) q.set(k, v);
  }
  const res = await fetch(`/api/teleskor/motor/kimlik?${q}`, { method: "GET" });
  return parse<KimlikSonucu>(res);
}

export async function apiMotorArsiv(): Promise<ArsivDurumu> {
  const res = await fetch("/api/teleskor/motor/arsiv", { method: "GET" });
  return parse<ArsivDurumu>(res);
}

export async function apiMotorArsivIslem(
  islem: "yukle" | "durdur",
): Promise<{ durum?: string; mesaj?: string }> {
  const res = await fetch(
    "/api/teleskor/motor/arsiv",
    jsonInit("POST", { islem }),
  );
  return parse<{ durum?: string; mesaj?: string }>(res);
}

// ---- TELESKOR — Duyurular ----

export async function apiTeleskorDuyurular(): Promise<DuyuruKaydi[]> {
  const res = await fetch("/api/teleskor/duyuru", { method: "GET" });
  return parse<DuyuruKaydi[]>(res);
}

/** "Bu duyuru kaç kişiye gider?" — gönder düğmesinden önceki tek soru. */
export async function apiTeleskorDuyuruOnizleme(
  tur: string,
  platform?: string,
): Promise<DuyuruOnizleme> {
  const p = platform ? `&platform=${encodeURIComponent(platform)}` : "";
  const res = await fetch(
    `/api/teleskor/duyuru/onizleme?tur=${encodeURIComponent(tur)}${p}`,
    { method: "GET" },
  );
  return parse<DuyuruOnizleme>(res);
}

/**
 * Duyuruyu gönderir. 202 döner: kayıt açıldı, gönderim arka planda
 * sürüyor — sonuç listeden izleniyor.
 */
export async function apiTeleskorDuyuruGonder(
  istek: DuyuruIstegi,
): Promise<{ id: number }> {
  const res = await fetch("/api/teleskor/duyuru", jsonInit("POST", istek));
  return parse<{ id: number }>(res);
}

/** Uygulama ayarları kataloğu (V67). */
export async function apiTeleskorUygulamaAyarlari(): Promise<UygulamaAyari[]> {
  const res = await fetch("/api/teleskor/ayarlar", { cache: "no-store" });
  return parse<UygulamaAyari[]>(res);
}

export async function apiTeleskorUygulamaAyariKaydet(
  anahtar: string,
  istek: UygulamaAyariIstegi,
): Promise<UygulamaAyari> {
  const res = await fetch(
    `/api/teleskor/ayarlar/${encodeURIComponent(anahtar)}`,
    jsonInit("PUT", istek),
  );
  return parse<UygulamaAyari>(res);
}

export async function apiTeleskorUygulamaAyariVarsayilan(
  anahtar: string,
  reason: string,
): Promise<UygulamaAyari> {
  const res = await fetch(
    `/api/teleskor/ayarlar/${encodeURIComponent(anahtar)}`,
    jsonInit("DELETE", { reason }),
  );
  return parse<UygulamaAyari>(res);
}

// ---- TELESKOR — Premium yönetimi (V97) ----

export async function apiPremiumOzet(): Promise<PremiumOzet> {
  const res = await fetch("/api/teleskor/premium/ozet", { cache: "no-store" });
  return parse<PremiumOzet>(res);
}

export async function apiPremiumUyeler(): Promise<PremiumUye[]> {
  const res = await fetch("/api/teleskor/premium/uyeler", { cache: "no-store" });
  return parse<PremiumUye[]>(res);
}

export async function apiPremiumUyelikVer(userId: number, istek: PremiumUyelikIstegi): Promise<PremiumUye> {
  const res = await fetch(`/api/teleskor/premium/uyeler/${userId}`, jsonInit("PUT", istek));
  return parse<PremiumUye>(res);
}

export async function apiPremiumUyelikAl(userId: number, reason: string): Promise<void> {
  const res = await fetch(`/api/teleskor/premium/uyeler/${userId}`, jsonInit("DELETE", { reason }));
  await parse<unknown>(res);
}

export async function apiPremiumRehberler(filtre: string, sayfa: number, boyut = 50): Promise<PremiumRehberSayfasi> {
  const q = new URLSearchParams({ filtre, sayfa: String(sayfa), boyut: String(boyut) });
  const res = await fetch(`/api/teleskor/premium/rehberler?${q}`, { cache: "no-store" });
  return parse<PremiumRehberSayfasi>(res);
}

export async function apiPremiumRehber(macId: number): Promise<PremiumRehberDetayi> {
  const res = await fetch(`/api/teleskor/premium/rehberler/${macId}`, { cache: "no-store" });
  return parse<PremiumRehberDetayi>(res);
}

export async function apiPremiumUret(macId: number, reason: string): Promise<{ kuyrukta: boolean; mac: string; mesaj: string }> {
  const res = await fetch(`/api/teleskor/premium/rehberler/${macId}/uret`, jsonInit("POST", { reason }));
  return parse<{ kuyrukta: boolean; mac: string; mesaj: string }>(res);
}

export async function apiPremiumGizle(macId: number, gizli: boolean, reason: string): Promise<PremiumRehberDetayi> {
  const res = await fetch(`/api/teleskor/premium/rehberler/${macId}/gizli`, jsonInit("PUT", { gizli, reason }));
  return parse<PremiumRehberDetayi>(res);
}

export async function apiPremiumSonuc(
  macId: number,
  islem: "YENIDEN" | "OYNANMADI",
  reason: string,
): Promise<PremiumRehberDetayi> {
  const res = await fetch(`/api/teleskor/premium/rehberler/${macId}/sonuc`, jsonInit("POST", { islem, reason }));
  return parse<PremiumRehberDetayi>(res);
}

export async function apiPremiumMaclar(gun: string, q?: string): Promise<PremiumMacListesi> {
  const p = new URLSearchParams({ gun });
  if (q && q.trim()) p.set("q", q.trim());
  const res = await fetch(`/api/teleskor/premium/maclar?${p}`, { cache: "no-store" });
  return parse<PremiumMacListesi>(res);
}

/** V99: Premium ölçümü (huni, lig başına maliyet / okunma, okunmayan rehberler); `gun` 1-180. */
export async function apiPremiumOlcum(gun: number): Promise<PremiumOlcum> {
  const res = await fetch(`/api/teleskor/premium/olcum?gun=${gun}`, { cache: "no-store" });
  return parse<PremiumOlcum>(res);
}

/**
 * Katman 4: olasılıkların isabeti (Brier) — yapay zekâ (kartta / sınırdan önce),
 * istatistik modeli, piyasa; eşleştirilmiş farklar, güvenilirlik tablosu,
 * istatistik modelinin taraması. `gun` 0 = bütün zamanlar, 1-3650.
 * Eski api-1'de uç yok (404).
 */
export async function apiPremiumKalibrasyon(gun: number): Promise<PremiumKalibrasyon> {
  const res = await fetch(`/api/teleskor/premium/kalibrasyon?gun=${gun}`, { cache: "no-store" });
  return parse<PremiumKalibrasyon>(res);
}

/** V99: "Bu maça sor" soruları, en yeni önce; `macId` verilirse yalnız o maç. */
export async function apiPremiumSorular(sayfa: number, boyut = 50, macId?: number | null): Promise<PremiumSoruSayfasi> {
  const p = new URLSearchParams({ sayfa: String(sayfa), boyut: String(boyut) });
  if (macId != null) p.set("macId", String(macId));
  const res = await fetch(`/api/teleskor/premium/sorular?${p}`, { cache: "no-store" });
  return parse<PremiumSoruSayfasi>(res);
}

/** V99: soruyu cevabıyla siler (204; denetime geçer). */
export async function apiPremiumSoruSil(id: number, reason: string): Promise<void> {
  const res = await fetch(`/api/teleskor/premium/sorular/${id}`, jsonInit("DELETE", { reason }));
  await parse<unknown>(res);
}

/** V102: "Kuponumu yorumla" yorumları, en yeni önce, sayfa sayfa (eski api-1'de uç yok: 404). */
export async function apiPremiumKuponYorumlari(sayfa: number, boyut = 50): Promise<PremiumKuponYorumSayfasi> {
  const p = new URLSearchParams({ sayfa: String(sayfa), boyut: String(boyut) });
  const res = await fetch(`/api/teleskor/premium/kupon-yorumlari?${p}`, { cache: "no-store" });
  return parse<PremiumKuponYorumSayfasi>(res);
}

/** V102: kupon yorumunu siler (204; gerekçe en az 3, denetime geçer — kupon ve yorum metni yazılmaz). */
export async function apiPremiumKuponYorumuSil(id: number, reason: string): Promise<void> {
  const res = await fetch(`/api/teleskor/premium/kupon-yorumlari/${id}`, jsonInit("DELETE", { reason }));
  await parse<unknown>(res);
}

/**
 * V124: kupon fotoğrafı okumaları, en yeni önce, sayfa sayfa (salt okuma; görsel YOK — saklanmıyor). `boyut` en çok
 * 100. Eski api-1'de uç yok (404).
 */
export async function apiPremiumKuponGorselleri(sayfa: number, boyut = 50): Promise<PremiumKuponGorselSayfasi> {
  const p = new URLSearchParams({ sayfa: String(sayfa), boyut: String(boyut) });
  const res = await fetch(`/api/teleskor/premium/kupon-gorselleri?${p}`, { cache: "no-store" });
  return parse<PremiumKuponGorselSayfasi>(res);
}

/** V104: tahmin koçu yorumları (en yeni önce, sayfalı). */
export async function apiPremiumKocYorumlari(sayfa: number, boyut = 50): Promise<PremiumYorumDefteri<PremiumKocYorumu>> {
  const p = new URLSearchParams({ sayfa: String(sayfa), boyut: String(boyut) });
  const res = await fetch(`/api/teleskor/premium/koc-yorumlari?${p}`, { cache: "no-store" });
  return parse<PremiumYorumDefteri<PremiumKocYorumu>>(res);
}

/** V104: koç yorumunu siler (204; gerekçe en az 3, denetime geçer — yorum metni yazılmaz). */
export async function apiPremiumKocYorumuSil(id: number, reason: string): Promise<void> {
  const res = await fetch(`/api/teleskor/premium/koc-yorumlari/${id}`, jsonInit("DELETE", { reason }));
  await parse<unknown>(res);
}

/** V106: oyuncu karşılaştırması yorumları (en yeni önce, sayfalı). */
export async function apiPremiumKarsilastirmaYorumlari(
  sayfa: number,
  boyut = 50,
): Promise<PremiumYorumDefteri<PremiumKarsilastirmaYorumu>> {
  const p = new URLSearchParams({ sayfa: String(sayfa), boyut: String(boyut) });
  const res = await fetch(`/api/teleskor/premium/karsilastirma-yorumlari?${p}`, { cache: "no-store" });
  return parse<PremiumYorumDefteri<PremiumKarsilastirmaYorumu>>(res);
}

/** V106: karşılaştırma yorumunu siler (204; gerekçe en az 3, denetime geçer). */
export async function apiPremiumKarsilastirmaYorumuSil(id: number, reason: string): Promise<void> {
  const res = await fetch(`/api/teleskor/premium/karsilastirma-yorumlari/${id}`, jsonInit("DELETE", { reason }));
  await parse<unknown>(res);
}

/** V105: favori takım bildirimleri — sayaçlar, panel durumu ve gönderilenler (tur boşsa hepsi). */
export async function apiPremiumBildirimler(
  tur: PremiumBildirimTuru | null,
  sayfa: number,
  boyut = 50,
): Promise<PremiumBildirimDefteri> {
  const p = new URLSearchParams({ sayfa: String(sayfa), boyut: String(boyut) });
  if (tur) p.set("tur", tur);
  const res = await fetch(`/api/teleskor/premium/bildirimler?${p}`, { cache: "no-store" });
  return parse<PremiumBildirimDefteri>(res);
}

/**
 * V115: "Ne kaçırdım?" canlı yapay zekâ özetleri, en yeni önce; `macId` verilirse
 * yalnız o maç. Eski api-1'de uç yok (404).
 */
export async function apiPremiumCanliOzetler(
  sayfa: number,
  boyut = 50,
  macId?: number | null,
): Promise<PremiumCanliOzetDefteri> {
  const p = new URLSearchParams({ sayfa: String(sayfa), boyut: String(boyut) });
  if (macId != null) p.set("macId", String(macId));
  const res = await fetch(`/api/teleskor/premium/canli-ozetler?${p}`, { cache: "no-store" });
  return parse<PremiumCanliOzetDefteri>(res);
}

/** V115: canlı özeti siler (204; aynı imza bir sonraki istekte yeniden üretilebilir; metin denetime girmez). */
export async function apiPremiumCanliOzetSil(id: number, reason: string): Promise<void> {
  const res = await fetch(`/api/teleskor/premium/canli-ozetler/${id}`, jsonInit("DELETE", { reason }));
  await parse<unknown>(res);
}

/** V115: maç sonu analizleri — sayaçlar ve süzgeçli sayfa (eski api-1'de uç yok: 404). */
export async function apiPremiumMacAnalizleri(
  filtre: PremiumMacAnaliziSuzgeci,
  sayfa: number,
  boyut = 50,
): Promise<PremiumMacAnaliziListesi> {
  const p = new URLSearchParams({ filtre, sayfa: String(sayfa), boyut: String(boyut) });
  const res = await fetch(`/api/teleskor/premium/mac-analizleri?${p}`, { cache: "no-store" });
  return parse<PremiumMacAnaliziListesi>(res);
}

/** V115: bir maçın analizi (gizliye rağmen), satırı ve üretim defteri; analiz yoksa 404. */
export async function apiPremiumMacAnalizi(macId: number): Promise<PremiumMacAnaliziDetayi> {
  const res = await fetch(`/api/teleskor/premium/mac-analizleri/${macId}`, { cache: "no-store" });
  return parse<PremiumMacAnaliziDetayi>(res);
}

/**
 * V115: analizi şimdi (yeniden) üret — 202. HAZIR analizin içeriği yenisi yazılana
 * kadar uygulamada kalır; hedef denetimi elle üretimde atlanır. Kesin bitmemiş,
 * futbol olmayan ya da şu an üretilen maçta 409.
 */
export async function apiPremiumMacAnaliziUret(
  macId: number,
  reason: string,
): Promise<{ kuyrukta: boolean; mesaj: string }> {
  const res = await fetch(`/api/teleskor/premium/mac-analizleri/${macId}/uret`, jsonInit("POST", { reason }));
  return parse<{ kuyrukta: boolean; mesaj: string }>(res);
}

/** V115: analizi gizle / yayına al (gizli analiz uygulamada yok, vitrinden düşer). Yanıt güncel satır. */
export async function apiPremiumMacAnaliziGizle(
  macId: number,
  gizli: boolean,
  reason: string,
): Promise<PremiumMacAnaliziSatiri> {
  const res = await fetch(`/api/teleskor/premium/mac-analizleri/${macId}/gizli`, jsonInit("PUT", { gizli, reason }));
  return parse<PremiumMacAnaliziSatiri>(res);
}

/**
 * V118: transfer etki raporları — sayaçlar ve süzgeçli, İMLEÇLİ sayfa (`oncesi` = önceki sayfanın `sonraki`'si;
 * `q` oyuncu ya da takım adı, en çok 60 karakter). Eski api-1'de uç yok (404).
 */
export async function apiPremiumTransferRaporlari(p: {
  durum: PremiumTransferRaporuSuzgeci;
  q?: string | null;
  oncesi?: number | null;
  boyut?: number;
}): Promise<PremiumTransferRaporuListesi> {
  const q = new URLSearchParams({ durum: p.durum, boyut: String(p.boyut ?? 50) });
  if (p.q) q.set("q", p.q);
  if (p.oncesi != null) q.set("oncesi", String(p.oncesi));
  const res = await fetch(`/api/teleskor/premium/transfer-raporlari?${q}`, { cache: "no-store" });
  return parse<PremiumTransferRaporuListesi>(res);
}

/** V118: bir transfer raporu — satır, rapor (gizliye rağmen) ve üretim defteri; yoksa 404. */
export async function apiPremiumTransferRaporu(id: number): Promise<PremiumTransferRaporuDetayi> {
  const res = await fetch(`/api/teleskor/premium/transfer-raporlari/${id}`, { cache: "no-store" });
  return parse<PremiumTransferRaporuDetayi>(res);
}

/**
 * V118: oyuncunun son 365 gündeki gelen transferi (takım verilirse ona) için raporu şimdi (yeniden) üret — 202.
 * Transfer yoksa 404; panel kapalı, Claude anahtarı yok ya da rapor şu an üretiliyorsa 409.
 */
export async function apiPremiumTransferRaporuUret(
  oyuncuId: number,
  takimId: number | null,
  reason: string,
): Promise<PremiumTransferUretYaniti> {
  const govde: Record<string, unknown> = { oyuncuId, reason };
  if (takimId != null) govde.takimId = takimId;
  const res = await fetch(`/api/teleskor/premium/transfer-raporlari/uret`, jsonInit("POST", govde));
  return parse<PremiumTransferUretYaniti>(res);
}

/** V118: raporu yeniden üret — 202; HAZIR içerik yenisi yazılana kadar uygulamada kalır. */
export async function apiPremiumTransferRaporuYeniden(id: number, reason: string): Promise<PremiumTransferUretYaniti> {
  const res = await fetch(`/api/teleskor/premium/transfer-raporlari/${id}/yeniden`, jsonInit("POST", { reason }));
  return parse<PremiumTransferUretYaniti>(res);
}

/** V118: raporu gizle / yayına al (gizli rapor uygulamada yok). Yanıt güncel satır. */
export async function apiPremiumTransferRaporuGizle(
  id: number,
  gizli: boolean,
  reason: string,
): Promise<PremiumTransferRaporuSatiri> {
  const res = await fetch(`/api/teleskor/premium/transfer-raporlari/${id}/gizli`, jsonInit("PUT", { gizli, reason }));
  return parse<PremiumTransferRaporuSatiri>(res);
}

/**
 * V119: maç günü brifingleri ve Pazartesi bültenleri — sayaçlar + imleçli sayfa (`oncesi` = önceki sayfanın
 * `sonraki`'si). `tur` TUMU|MAC|HAFTA, `durum` süzgeci, `q` takım ya da rakip adı (≤ 60).
 */
export async function apiPremiumBrifingler(p: {
  tur: PremiumBrifingTurSuzgeci;
  durum: PremiumBrifingSuzgeci;
  q?: string | null;
  oncesi?: number | null;
  boyut?: number;
}): Promise<PremiumBrifingListesi> {
  const q = new URLSearchParams({ tur: p.tur, durum: p.durum, boyut: String(p.boyut ?? 50) });
  if (p.q) q.set("q", p.q);
  if (p.oncesi != null) q.set("oncesi", String(p.oncesi));
  const res = await fetch(`/api/teleskor/premium/brifingler?${q}`, { cache: "no-store" });
  return parse<PremiumBrifingListesi>(res);
}

/** V119: bir brifing ya da bülten — satır, künye, içerik (gizliye rağmen) ve üretim defteri; yoksa 404. */
export async function apiPremiumBrifing(id: number): Promise<PremiumBrifingDetayi> {
  const res = await fetch(`/api/teleskor/premium/brifingler/${id}`, { cache: "no-store" });
  return parse<PremiumBrifingDetayi>(res);
}

/**
 * V119: brifing (`tur` MAC: takım + maç) ya da bülten (`tur` HAFTA: takım + hafta, boşsa son biten hafta) şimdi
 * (yeniden) üret — 202. Maç/takım yok 404; maç başlamış / oynanmayacak, hafta bitmemiş, panel kapalı, Claude
 * anahtarı yok ya da şu an hazırlanıyorsa 409 (mesaj api-1'in).
 */
export async function apiPremiumBrifingUret(p: {
  tur: PremiumBrifingTuru;
  takimId: number;
  macId?: number | null;
  hafta?: string | null;
  reason: string;
}): Promise<PremiumBrifingUretYaniti> {
  const govde: Record<string, unknown> = { tur: p.tur, takimId: p.takimId, reason: p.reason };
  if (p.tur === "MAC" && p.macId != null) govde.macId = p.macId;
  if (p.tur === "HAFTA" && p.hafta) govde.hafta = p.hafta;
  const res = await fetch(`/api/teleskor/premium/brifingler/uret`, jsonInit("POST", govde));
  return parse<PremiumBrifingUretYaniti>(res);
}

/** V119: brifingi ya da bülteni yeniden üret — 202; HAZIR içerik yenisi yazılana kadar uygulamada kalır. */
export async function apiPremiumBrifingYeniden(id: number, reason: string): Promise<PremiumBrifingUretYaniti> {
  const res = await fetch(`/api/teleskor/premium/brifingler/${id}/yeniden`, jsonInit("POST", { reason }));
  return parse<PremiumBrifingUretYaniti>(res);
}

/** V119: brifingi ya da bülteni gizle / yayına al (gizli içerik uygulamada yok). Yanıt güncel satır. */
export async function apiPremiumBrifingGizle(id: number, gizli: boolean, reason: string): Promise<PremiumBrifingSatiri> {
  const res = await fetch(`/api/teleskor/premium/brifingler/${id}/gizli`, jsonInit("PUT", { gizli, reason }));
  return parse<PremiumBrifingSatiri>(res);
}

/**
 * V120: oyuncu scout raporları — sayaçlar + imleçli sayfa (`oncesi` = önceki sayfanın `sonraki`'si). `durum`
 * süzgeci, `q` oyuncu ya da takım adı (≤ 60; İ/I duyarsız).
 */
export async function apiPremiumOyuncuRaporlari(p: {
  durum: PremiumOyuncuRaporuSuzgeci;
  q?: string | null;
  oncesi?: number | null;
  boyut?: number;
}): Promise<PremiumOyuncuRaporuListesi> {
  const q = new URLSearchParams({ durum: p.durum, boyut: String(p.boyut ?? 50) });
  if (p.q) q.set("q", p.q);
  if (p.oncesi != null) q.set("oncesi", String(p.oncesi));
  const res = await fetch(`/api/teleskor/premium/oyuncu-raporlari?${q}`, { cache: "no-store" });
  return parse<PremiumOyuncuRaporuListesi>(res);
}

/** V120: bir scout raporu — satır, künye, rapor (gizliye rağmen; başlığın kaynağı) ve üretim defteri; yoksa 404. */
export async function apiPremiumOyuncuRaporu(id: number): Promise<PremiumOyuncuRaporuDetayi> {
  const res = await fetch(`/api/teleskor/premium/oyuncu-raporlari/${id}`, { cache: "no-store" });
  return parse<PremiumOyuncuRaporuDetayi>(res);
}

/**
 * V120: oyuncunun scout raporunu şimdi (yeniden) üret — 202. Satır varsa yeniden üretime işaretlenir, yoksa açılır
 * (günlük tavana bakmaz, sayılır). Futbolcu değil 400, oyuncu yok 404, panel kapalı / Claude anahtarı yok / şu an
 * üretiliyor 409, motor kapalı 503 (mesaj api-1'in).
 */
export async function apiPremiumOyuncuRaporuUret(oyuncuId: number, reason: string): Promise<PremiumOyuncuRaporuUretYaniti> {
  const res = await fetch(`/api/teleskor/premium/oyuncu-raporlari/uret`, jsonInit("POST", { oyuncuId, reason }));
  return parse<PremiumOyuncuRaporuUretYaniti>(res);
}

/** V120: raporu yeniden üret — 202; HAZIR içerik yenisi yazılana kadar uygulamada kalır. */
export async function apiPremiumOyuncuRaporuYeniden(id: number, reason: string): Promise<PremiumOyuncuRaporuUretYaniti> {
  const res = await fetch(`/api/teleskor/premium/oyuncu-raporlari/${id}/yeniden`, jsonInit("POST", { reason }));
  return parse<PremiumOyuncuRaporuUretYaniti>(res);
}

/** V120: raporu gizle / yayına al (gizli rapor uygulamada YOK `GIZLI`). Yanıt güncel satır. */
export async function apiPremiumOyuncuRaporuGizle(
  id: number,
  gizli: boolean,
  reason: string,
): Promise<PremiumOyuncuRaporuSatiri> {
  const res = await fetch(`/api/teleskor/premium/oyuncu-raporlari/${id}/gizli`, jsonInit("PUT", { gizli, reason }));
  return parse<PremiumOyuncuRaporuSatiri>(res);
}

/** V121: lejyoner bültenleri (en yeni hafta önce, en çok 52) + özelliğin ayarları + son biten hafta. */
export async function apiPremiumLejyonerler(): Promise<PremiumLejyonerListesi> {
  const res = await fetch(`/api/teleskor/premium/lejyoner`, { cache: "no-store" });
  return parse<PremiumLejyonerListesi>(res);
}

/** V121: bir bülten — satır, veri, metin (gizliye rağmen) ve üretim defteri; yoksa 404. */
export async function apiPremiumLejyoner(id: number): Promise<PremiumLejyonerDetayi> {
  const res = await fetch(`/api/teleskor/premium/lejyoner/${id}`, { cache: "no-store" });
  return parse<PremiumLejyonerDetayi>(res);
}

/**
 * V121: bir haftanın bültenini elle üret — 202. `hafta` bir Pazartesi (YYYY-AA-GG; boşsa son biten hafta). Pazartesi
 * değil 400; hafta bitmedi, panel kapalı, Claude anahtarı yok ya da şu an hazırlanıyor 409 (mesaj api-1'in).
 */
export async function apiPremiumLejyonerUret(hafta: string | null, reason: string): Promise<PremiumLejyonerUretYaniti> {
  const res = await fetch(`/api/teleskor/premium/lejyoner/uret`, jsonInit("POST", { hafta, reason }));
  return parse<PremiumLejyonerUretYaniti>(res);
}

/** V121: bülteni yeniden üret — 202; HAZIR içerik yenisi yazılana kadar uygulamada kalır. */
export async function apiPremiumLejyonerYeniden(id: number, reason: string): Promise<PremiumLejyonerUretYaniti> {
  const res = await fetch(`/api/teleskor/premium/lejyoner/${id}/yeniden`, jsonInit("POST", { reason }));
  return parse<PremiumLejyonerUretYaniti>(res);
}

/** V121: bülteni gizle / yayına al (gizli bülten uygulamada yok). Yanıt güncel satır. */
export async function apiPremiumLejyonerGizle(id: number, gizli: boolean, reason: string): Promise<PremiumLejyonerSatiri> {
  const res = await fetch(`/api/teleskor/premium/lejyoner/${id}/gizli`, jsonInit("PUT", { gizli, reason }));
  return parse<PremiumLejyonerSatiri>(res);
}

/** V121: panelin elle listesi (EKLE kuralları atlar, CIKAR her şeyi ezer). */
export async function apiPremiumLejyonerListe(): Promise<PremiumLejyonerListeSatiri[]> {
  const res = await fetch(`/api/teleskor/premium/lejyoner/liste`, { cache: "no-store" });
  return (await parse<{ liste?: PremiumLejyonerListeSatiri[] }>(res)).liste ?? [];
}

/** V121: elle listeye yaz (oyuncu başına tek satır; varsa üzerine yazılır). Yanıt güncel liste. */
export async function apiPremiumLejyonerListeyeYaz(p: {
  oyuncuId: number;
  islem: PremiumLejyonerIslem;
  ad?: string | null;
  not?: string | null;
  reason: string;
}): Promise<PremiumLejyonerListeSatiri[]> {
  const res = await fetch(`/api/teleskor/premium/lejyoner/liste`, jsonInit("PUT", p));
  return (await parse<{ liste?: PremiumLejyonerListeSatiri[] }>(res)).liste ?? [];
}

/** V121: elle listeden sil (oyuncu yeniden kurallarla değerlendirilir); listede yoksa 404. Yanıt güncel liste. */
export async function apiPremiumLejyonerListedenSil(oyuncuId: number, reason: string): Promise<PremiumLejyonerListeSatiri[]> {
  const res = await fetch(`/api/teleskor/premium/lejyoner/liste/${oyuncuId}`, jsonInit("DELETE", { reason }));
  return (await parse<{ liste?: PremiumLejyonerListeSatiri[] }>(res)).liste ?? [];
}

/** V121: motorun bugünkü listesi (son 7 gün, elle listeyle) — kim girdi, kim çıktı. Motor kapalı 503. */
export async function apiPremiumLejyonerOnizleme(): Promise<PremiumLejyonerOnizleme> {
  const res = await fetch(`/api/teleskor/premium/lejyoner/onizleme`, { cache: "no-store" });
  return parse<PremiumLejyonerOnizleme>(res);
}

/** V107: haftalık yarışmanın bir haftası (hafta = o haftanın herhangi bir günü, YYYY-MM-DD; boşsa bu hafta). */
export async function apiPremiumYarisma(hafta: string | null): Promise<PremiumYarismaHaftasi> {
  const p = new URLSearchParams();
  if (hafta) p.set("hafta", hafta);
  const q = p.toString() ? `?${p}` : "";
  const res = await fetch(`/api/teleskor/premium/yarisma${q}`, { cache: "no-store" });
  return parse<PremiumYarismaHaftasi>(res);
}

/** V107: biten haftanın ödenmemiş ödüllerini öder (tekrar ödemez; gerekçe en az 3, denetime geçer). */
export async function apiPremiumYarismaOde(
  hafta: string,
  reason: string,
): Promise<{ hafta: string; odenen: number; toplamTp: number }> {
  const res = await fetch(`/api/teleskor/premium/yarisma/ode`, jsonInit("POST", { hafta, reason }));
  return parse<{ hafta: string; odenen: number; toplamTp: number }>(res);
}

/** V109: Premium anketleri (en yeni önce, oy ve yorum sayılarıyla). */
export async function apiPremiumAnketler(): Promise<PremiumAnketListesi> {
  const res = await fetch(`/api/teleskor/premium/anketler`, { cache: "no-store" });
  return parse<PremiumAnketListesi>(res);
}

/** V109: tek anket — sonuç (gizli sonuçlu ankette de) ve yorumlar. */
export async function apiPremiumAnket(id: number): Promise<PremiumAnket> {
  const res = await fetch(`/api/teleskor/premium/anketler/${id}`, { cache: "no-store" });
  return parse<PremiumAnket>(res);
}

/** V109: yeni anket (taslak) ya da düzenleme (id verilirse; oy verilmiş ankette seçenekler değişmez, 409). */
export async function apiPremiumAnketKaydet(id: number | null, istek: PremiumAnketIstegi): Promise<PremiumAnket> {
  const res = await fetch(
    id == null ? `/api/teleskor/premium/anketler` : `/api/teleskor/premium/anketler/${id}`,
    jsonInit(id == null ? "POST" : "PUT", istek),
  );
  return parse<PremiumAnket>(res);
}

/** V109: yayımla / kapat / yeniden aç / taslağa al (gerekçe en az 3, denetime geçer). */
export async function apiPremiumAnketDurum(
  id: number,
  durum: PremiumAnketDurumu,
  reason: string,
): Promise<PremiumAnket> {
  const res = await fetch(`/api/teleskor/premium/anketler/${id}/durum`, jsonInit("POST", { durum, reason }));
  return parse<PremiumAnket>(res);
}

/**
 * V110: anket görseli ya da videosu — dosya Teleskor'un medya hattına İŞLEMİ YAPAN
 * yöneticinin hesabıyla yüklenir (destek cevabı ekinin BFF yolu, `/api/teleskor/destek/medya`:
 * görsel `/me/medya` 5 MB, video `/me/medya-video` 50 MB / 60 sn); dönen kimlik anket
 * kaydedilirken `medya` / `secenekMedyasi` içinde gider. Kaydedilmeyen dosyayı gece temizliği siler.
 */
export async function apiPremiumAnketDosya(dosya: File): Promise<PremiumAnketMedyasi> {
  const form = new FormData();
  form.append("file", dosya);
  const res = await fetch("/api/teleskor/destek/medya", { method: "POST", body: form });
  return parse<PremiumAnketMedyasi>(res);
}

/** V109: anketi oylarıyla siler. */
export async function apiPremiumAnketSil(id: number, reason: string): Promise<void> {
  const res = await fetch(`/api/teleskor/premium/anketler/${id}`, jsonInit("DELETE", { reason }));
  await parse<unknown>(res);
}

/** V109: bir üyenin anket yorumunu siler (oy kalır). */
export async function apiPremiumAnketYorumSil(id: number, userId: number, reason: string): Promise<void> {
  const res = await fetch(`/api/teleskor/premium/anketler/${id}/yorumlar/${userId}`, jsonInit("DELETE", { reason }));
  await parse<unknown>(res);
}

/** Erken erişim kataloğu ve listedekiler (yazma Uygulama Ayarları ucundan). */
export async function apiPremiumErkenErisim(): Promise<PremiumErkenErisim> {
  const res = await fetch(`/api/teleskor/premium/erken-erisim`, { cache: "no-store" });
  return parse<PremiumErkenErisim>(res);
}

/** V99: devre arası ya da maç sonu yorumunu elle yeniden üretir (202, kuyrukta). */
export async function apiPremiumYorumUret(
  macId: number,
  tur: PremiumYorumTuru,
  reason: string,
): Promise<{ mesaj?: string; mac?: string } | null> {
  const res = await fetch(`/api/teleskor/premium/rehberler/${macId}/yorum`, jsonInit("POST", { tur, reason }));
  return parse<{ mesaj?: string; mac?: string } | null>(res);
}

// ---- TELESKOR — Premium takım dosyaları (V100) ----

/** Takım dosyaları (en yeni önce) + bugünün sayaçları + etkin dosya ayarları. */
export async function apiPremiumDosyalar(p: {
  gun?: string;
  q?: string;
  durum?: string;
  limit?: number;
}): Promise<PremiumDosyaListesi> {
  const res = await fetch(`/api/teleskor/premium/dosyalar${sorguDizesi(p)}`, { cache: "no-store" });
  return parse<PremiumDosyaListesi>(res);
}

/** Bir dosyanın tamamı: bulgular (kaynaklarıyla), kodla atılanlar, takımın defteri. */
export async function apiPremiumDosya(id: number): Promise<PremiumDosyaDetayi> {
  const res = await fetch(`/api/teleskor/premium/dosyalar/${id}`, { cache: "no-store" });
  return parse<PremiumDosyaDetayi>(res);
}

/** Takımın dosyasını elle hazırlatır (202, kuyrukta; 404 takım yok, 409 görev çalışmıyor). */
export async function apiPremiumDosyaUret(takimId: number, reason: string): Promise<PremiumDosyaUretYaniti> {
  const res = await fetch("/api/teleskor/premium/dosyalar/uret", jsonInit("POST", { takimId, reason }));
  return parse<PremiumDosyaUretYaniti>(res);
}

/** Bulguyu gizler / yeniden açar; yanıt dosyanın güncel hâli (defter yok). */
export async function apiPremiumDosyaBulguGizle(
  id: number,
  no: number,
  gizli: boolean,
  reason: string,
): Promise<PremiumDosyaDetayi> {
  const res = await fetch(`/api/teleskor/premium/dosyalar/${id}/bulgular/${no}/gizli`, jsonInit("PUT", { gizli, reason }));
  return parse<PremiumDosyaDetayi>(res);
}

/**
 * V101: bulguyu ekip olarak teyit eder ya da teyidi kaldırır (gerekçe en az 3).
 * Teyitli bulgu güveni YÜKSEK, uygulamada görünür (gizli değilse); yanıt dosyanın
 * güncel hâli (defter yok).
 */
export async function apiPremiumDosyaBulguOnay(
  id: number,
  no: number,
  onay: boolean,
  reason: string,
): Promise<PremiumDosyaDetayi> {
  const res = await fetch(`/api/teleskor/premium/dosyalar/${id}/bulgular/${no}/onay`, jsonInit("PUT", { onay, reason }));
  return parse<PremiumDosyaDetayi>(res);
}

/**
 * V101: dosyayı ŞİMDİ kendi verimizle yeniden doğrular. `macId` yoksa son
 * doğrulamanın maçı (o da yoksa kadrosuz). 409: dosya hazır değil. Yanıt
 * dosyanın güncel hâli (defter yok); doğrulama düşerse eski hâli.
 */
export async function apiPremiumDosyaDogrula(id: number, macId?: number | null): Promise<PremiumDosyaDetayi> {
  const res = await fetch(`/api/teleskor/premium/dosyalar/${id}/dogrula`, jsonInit("POST", macId != null ? { macId } : {}));
  return parse<PremiumDosyaDetayi>(res);
}

/** Öne çıkan lig listesi (spor başına ayrı). */
export async function apiTeleskorOneCikanLigler(
  spor: string,
): Promise<OneCikanLigYaniti> {
  const res = await fetch(
    `/api/teleskor/one-cikan-ligler?spor=${encodeURIComponent(spor)}`,
    { cache: "no-store" },
  );
  return parse<OneCikanLigYaniti>(res);
}

/** Listeyi BÜTÜN olarak kaydeder; yanıt kaydedilmiş listenin kendisi. */
export async function apiTeleskorOneCikanLigKaydet(
  istek: OneCikanLigIstegi,
): Promise<OneCikanLigYaniti> {
  const res = await fetch(
    "/api/teleskor/one-cikan-ligler",
    jsonInit("PUT", istek),
  );
  return parse<OneCikanLigYaniti>(res);
}

/** Listeye eklenecek ligi aramak için. */
export async function apiTeleskorLigAra(
  spor: string,
  q: string,
): Promise<OneCikanLigAramaSatiri[]> {
  const res = await fetch(
    `/api/teleskor/one-cikan-ligler/ara?spor=${encodeURIComponent(spor)}&q=${encodeURIComponent(q)}`,
    { cache: "no-store" },
  );
  return parse<OneCikanLigAramaSatiri[]>(res);
}

// ---- Teleskor: maç özeti videosu (V55) ----

/** Günün maçları — özet eklenecek maçı seçmek için. */
export async function apiTeleskorOzetMaclari(
  date: string,
  sport: string,
): Promise<unknown> {
  const res = await fetch(
    `/api/teleskor/mac-ozeti/maclar?date=${encodeURIComponent(date)}&sport=${encodeURIComponent(sport)}`,
    { cache: "no-store" },
  );
  return parse<unknown>(res);
}

/**
 * Verilen maçlarda özet var mı — gün ekranı.
 *
 * <p>Maç başına ayrı istek yerine TEK istek: 600 maçlık bir cumartesi
 * aksi hâlde 600 istek ederdi.
 *
 * <p><b>Kimlikler GÖVDEDE, adres satırında değil.</b> İlk sürüm
 * `?ids=1,2,3` yazıyordu ve üretimde 520 ile patladı: gerçek bir günde
 * ~1900 maç var, yani ~16 KB'lık bir adres — nginx'in 8 KB'lık başlık
 * tamponunu aşıyor ve istek origin'e hiç ulaşmıyor.
 */
export async function apiTeleskorOzetDurumlari(
  macIds: number[],
): Promise<Record<string, TeleskorMacOzeti>> {
  if (macIds.length === 0) return {};
  const res = await fetch(
    "/api/teleskor/mac-ozeti",
    jsonInit("POST", { ids: macIds.map(String) }),
  );
  return parse<Record<string, TeleskorMacOzeti>>(res);
}

/** Son eklenen özetler. */
export async function apiTeleskorSonOzetler(
  limit = 50,
): Promise<TeleskorMacOzeti[]> {
  const res = await fetch(`/api/teleskor/mac-ozeti?limit=${limit}`, {
    cache: "no-store",
  });
  return parse<TeleskorMacOzeti[]>(res);
}

/**
 * Özeti kaydeder.
 *
 * @param adres bağlantı YA DA tam `<iframe>` bloğu — sunucu ikisini de
 *              kabul edip yalnız oynatıcı adresini saklıyor.
 */
export async function apiTeleskorOzetKaydet(
  macId: number,
  adres: string,
  baslik: string | null,
  yayinda: boolean,
): Promise<TeleskorMacOzeti> {
  const res = await fetch(
    `/api/teleskor/mac-ozeti/${macId}`,
    jsonInit("PUT", { adres, baslik, yayinda }),
  );
  return parse<TeleskorMacOzeti>(res);
}

/** Günün maçlarında hangi nabız videosu var (otomatik/elle) — tek istek. */
export async function apiTeleskorNabizDurumlari(
  macIds: number[],
): Promise<Record<string, TeleskorNabizVideosu>> {
  if (macIds.length === 0) return {};
  const res = await fetch(
    "/api/teleskor/mac-ozeti/nabiz",
    jsonInit("POST", { ids: macIds.map(String) }),
  );
  return parse<Record<string, TeleskorNabizVideosu>>(res);
}

/** Özet videosunu sunucuda üretmeye başlar (202; durum için yokla). */
export async function apiTeleskorOzetUret(
  macId: number,
): Promise<TeleskorOzetUretim> {
  const res = await fetch(`/api/teleskor/mac-ozeti/${macId}/uret`, {
    method: "POST",
    headers: { "x-requested-with": "fetch" },
  });
  return parse<TeleskorOzetUretim>(res);
}

/** Üretim durumu; sunucuda iş yoksa null. */
export async function apiTeleskorOzetUretimDurumu(
  macId: number,
): Promise<TeleskorOzetUretim | null> {
  const res = await fetch(`/api/teleskor/mac-ozeti/${macId}/uretim`, {
    headers: { "x-requested-with": "fetch" },
  });
  return parse<TeleskorOzetUretim | null>(res);
}

/** Özeti siler (idempotent). */
export async function apiTeleskorOzetSil(macId: number): Promise<void> {
  const res = await fetch(`/api/teleskor/mac-ozeti/${macId}`, {
    method: "DELETE",
    headers: { "x-requested-with": "fetch" },
  });
  if (!res.ok) await parse<unknown>(res);
}

/** Nabız videosunu düzenler (adres/başlık/yayında) — V65; adres kuralı sunucuda. */
export async function apiTeleskorNabizKaydet(
  macId: number,
  adres: string,
  baslik: string | null,
  yayinda: boolean,
): Promise<TeleskorNabizVideosu> {
  const res = await fetch(
    `/api/teleskor/mac-ozeti/${macId}/nabiz`,
    jsonInit("PUT", { adres, baslik, yayinda }),
  );
  return parse<TeleskorNabizVideosu>(res);
}

export async function apiTeleskorNabizSil(macId: number): Promise<void> {
  const res = await fetch(`/api/teleskor/mac-ozeti/${macId}/nabiz`, {
    method: "DELETE",
    headers: { "x-requested-with": "fetch" },
  });
  if (!res.ok) await parse<unknown>(res);
}

// ---- Teleskor: sürüm notları (Gelen Kutusu) ----

/** Sürüm notları — yayınlanmamış (ileri tarihli) olanlar da geliyor. */
export async function apiTeleskorSurumNotlari(): Promise<SurumNotu[]> {
  const res = await fetch("/api/teleskor/surum-notu", { method: "GET" });
  return parse<SurumNotu[]>(res);
}

/**
 * Sürüm notu yazar.
 *
 * <p>BİLDİRİM GÖNDERMİYOR: not Gelen Kutusu'na düşüyor, telefon
 * titremiyor. Duyurulmak isteniyorsa Duyurular sayfasından ayrıca bir
 * DUYURU gönderilmeli — iki iş, iki bilinçli tık.
 */
export async function apiTeleskorSurumNotuYaz(
  istek: SurumNotuIstegi,
): Promise<{ id: number }> {
  const res = await fetch("/api/teleskor/surum-notu", jsonInit("POST", istek));
  return parse<{ id: number }>(res);
}

/** Başlık ve metni düzeltir; sürüm ve görseller değişmez. */
export async function apiTeleskorSurumNotuDuzelt(
  id: number,
  baslik: string,
  metin: string,
): Promise<void> {
  const res = await fetch(
    `/api/teleskor/surum-notu/${id}`,
    jsonInit("PUT", { baslik, metin }),
  );
  await parse<unknown>(res);
}

export async function apiTeleskorSurumNotuSil(id: number): Promise<void> {
  const res = await fetch(`/api/teleskor/surum-notu/${id}`, {
    method: "DELETE",
  });
  await parse<unknown>(res);
}

// ---------------------------------------------------------------------------
// VERİ DÜZELTME MASASI (motor V96) — alan yamaları
// ---------------------------------------------------------------------------

export async function apiVeriAlanlar(): Promise<VeriAlani[]> {
  const res = await fetch("/api/teleskor/veri/alanlar", { cache: "no-store" });
  return parse<VeriAlani[]>(res);
}

export async function apiVeriEksik(lig: number): Promise<TakimEksigi[]> {
  const res = await fetch(`/api/teleskor/veri/eksik?lig=${lig}`, {
    cache: "no-store",
  });
  return parse<TakimEksigi[]>(res);
}

export async function apiVeriOyuncular(takim: number): Promise<VeriOyuncusu[]> {
  const res = await fetch(`/api/teleskor/veri/oyuncular?takim=${takim}`, {
    cache: "no-store",
  });
  return parse<VeriOyuncusu[]>(res);
}

/**
 * Stadyum seçici. `q` ile arar, `ids` ile mevcut değerin adını çözer.
 * İkisi de boşsa istek ATILMIYOR — cevabı zaten boş liste.
 */
export async function apiVeriStadyumlar(
  arama: { q?: string; ids?: number[] },
): Promise<VeriStadyumu[]> {
  const q = (arama.q ?? "").trim();
  const ids = (arama.ids ?? []).join(",");
  if (!ids && q.length < 2) return [];
  const res = await fetch(
    `/api/teleskor/veri/stadyumlar?q=${encodeURIComponent(q)}&ids=${ids}`,
    { cache: "no-store" },
  );
  return parse<VeriStadyumu[]>(res);
}

/**
 * Sağlayıcıda olmayan bir stadyumu açar. Motor aynı adda kayıt bulursa 409
 * döner ve mesajında var olanı gösterir; `yineDeAc: true` ile geçilir.
 */
export async function apiVeriStadyumAc(
  istek: YeniStadyum,
): Promise<VeriStadyumu> {
  const res = await fetch("/api/teleskor/veri/stadyumlar", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(istek),
  });
  return parse<VeriStadyumu>(res);
}

export async function apiVeriKayit(
  tur: string,
  id: number,
): Promise<VeriKaydi> {
  const res = await fetch(
    `/api/teleskor/veri/kayit?tur=${encodeURIComponent(tur)}&id=${id}`,
    { cache: "no-store" },
  );
  return parse<VeriKaydi>(res);
}

/** `deger` null ise alan boşaltılır; `kaldir` ise yama silinir. */
/**
 * @param takimId panelde açık takım (varsa) — ürün backend'i yamadan sonra o
 *   takımın kadro ve künye önbelleğini de siler; yamalanan kaydınkini zaten siler.
 */
export async function apiVeriYaz(takimId: number | undefined, istek: {
  tur: string;
  id: number;
  alan: string;
  deger?: string | null;
  gerekce?: string;
  kaldir?: boolean;
}): Promise<{ yazildi?: boolean; kaldirildi?: boolean; not?: string }> {
  const yol = takimId ? `/api/teleskor/veri?takim=${takimId}` : "/api/teleskor/veri";
  const res = await fetch(yol, jsonInit("PUT", istek));
  return parse<{ yazildi?: boolean; kaldirildi?: boolean; not?: string }>(res);
}

/** Teknik direktör seçici (motor V107). */
export async function apiVeriTeknikDirektorler(
  arama: { q?: string; ids?: number[] },
): Promise<VeriTeknikDirektor[]> {
  const q = (arama.q ?? "").trim();
  const ids = (arama.ids ?? []).join(",");
  if (!ids && q.length < 2) return [];
  const res = await fetch(
    `/api/teleskor/veri/teknik-direktorler?q=${encodeURIComponent(q)}&ids=${ids}`,
    { cache: "no-store" },
  );
  return parse<VeriTeknikDirektor[]>(res);
}

/** Katalogda olmayan teknik direktörü açar; 409 = aynı adda kayıt var. */
export async function apiVeriTeknikDirektorAc(istek: {
  ad: string;
  takimId?: number;
  gerekce: string;
  yineDeAc?: boolean;
}): Promise<VeriTeknikDirektor> {
  const res = await fetch("/api/teleskor/veri/teknik-direktorler", jsonInit("POST", istek));
  return parse<VeriTeknikDirektor>(res);
}

/** Ligin teknik direktör kontrol listesi (motor V107). */
export async function apiVeriTdUyusmazlik(lig: number): Promise<VeriTdUyusmazlik[]> {
  const res = await fetch(`/api/teleskor/veri/td-uyusmazlik?lig=${lig}`, { cache: "no-store" });
  return parse<VeriTdUyusmazlik[]>(res);
}

/** Ülke seçici (motor V106). */
export async function apiVeriUlkeler(
  arama: { q?: string; ids?: number[] },
  spor = 1,
): Promise<VeriUlkesi[]> {
  const q = (arama.q ?? "").trim();
  const ids = (arama.ids ?? []).join(",");
  if (!ids && q.length < 1) return [];
  const res = await fetch(
    `/api/teleskor/veri/ulkeler?q=${encodeURIComponent(q)}&ids=${ids}&spor=${spor}`,
    { cache: "no-store" },
  );
  return parse<VeriUlkesi[]>(res);
}

/** Vatandaşlık düzeltmesi yaz; `kaldir` ise sağlayıcının listesine döner. */
export async function apiVeriVatandaslikYaz(istek: {
  id: number;
  ulkeIdler?: number[];
  gerekce?: string;
  kaldir?: boolean;
}): Promise<VatandaslikDurumu> {
  const res = await fetch("/api/teleskor/veri/vatandaslik", jsonInit("PUT", istek));
  return parse<VatandaslikDurumu>(res);
}

/**
 * Oyuncu fotoğrafı / takım logosu yükle (motor V106). `dosya` Base64 data URL.
 * @param takimId panelde açık takım — kadro önbelleği de silinsin
 */
export async function apiVeriGorsel(takimId: number | undefined, istek: {
  tur: "PLAYER" | "TEAM" | "COMPETITION";
  id: number;
  dosya: string;
  gerekce: string;
  /** Hangi görsel alanı (motor V123/V124: takımda ve ligde logo_koyu_url / logo_acik_url); yoksa logo_url. */
  alan?: string;
}): Promise<{ yazildi: boolean; adres: string }> {
  const yol = takimId ? `/api/teleskor/veri/gorsel?takim=${takimId}` : "/api/teleskor/veri/gorsel";
  const res = await fetch(yol, jsonInit("POST", istek));
  return parse<{ yazildi: boolean; adres: string }>(res);
}

// ---------------------------------------------------------------------------
// KADRO MASASI (motor V105) — takım kadrosunda elle düzeltme
// ---------------------------------------------------------------------------

export async function apiKadroTakimlar(lig: number): Promise<KadroTakimOzeti[]> {
  const res = await fetch(`/api/teleskor/kadro/takimlar?lig=${lig}`, {
    cache: "no-store",
  });
  return parse<KadroTakimOzeti[]>(res);
}

export async function apiKadroTakim(takim: number): Promise<KadroTakimKadrosu> {
  const res = await fetch(`/api/teleskor/kadro/takim?takim=${takim}`, {
    cache: "no-store",
  });
  return parse<KadroTakimKadrosu>(res);
}

export async function apiKadroOyuncuAra(q: string): Promise<KadroOyuncuBulgusu[]> {
  if (q.trim().length < 2) return [];
  const res = await fetch(
    `/api/teleskor/kadro/oyuncu-ara?q=${encodeURIComponent(q.trim())}`,
    { cache: "no-store" },
  );
  return parse<KadroOyuncuBulgusu[]>(res);
}

export async function apiKadroTakimAra(q: string): Promise<KadroTakimBulgusu[]> {
  if (q.trim().length < 2) return [];
  const res = await fetch(
    `/api/teleskor/kadro/takim-ara?q=${encodeURIComponent(q.trim())}`,
    { cache: "no-store" },
  );
  const r = await parse<{ sonuclar?: KadroTakimBulgusu[] }>(res);
  return r.sonuclar ?? [];
}

export async function apiKadroDuzeltmeler(
  lig: number | null,
  kapali: boolean,
): Promise<KadroDuzeltme[]> {
  const ligParam = lig ? `&lig=${lig}` : "";
  const res = await fetch(
    `/api/teleskor/kadro/duzeltmeler?kapali=${kapali}${ligParam}`,
    { cache: "no-store" },
  );
  return parse<KadroDuzeltme[]>(res);
}

/** `ekTakim`: taşımada eski takım — yalnız önbellek ipucu. */
export async function apiKadroYaz(
  istek: {
    takimId: number;
    oyuncuId: number;
    islem: KadroIslem;
    mevki?: string | null;
    forma?: string | null;
    gerekce: string;
  },
  ekTakim?: number,
): Promise<KadroDuzeltme> {
  const res = await fetch(
    `/api/teleskor/kadro${ekTakim ? `?ekTakim=${ekTakim}` : ""}`,
    jsonInit("POST", istek),
  );
  return parse<KadroDuzeltme>(res);
}

export async function apiKadroGeriAl(id: number, ekTakim?: number): Promise<KadroDuzeltme> {
  const res = await fetch(
    `/api/teleskor/kadro/${id}${ekTakim ? `?ekTakim=${ekTakim}` : ""}`,
    { method: "DELETE" },
  );
  return parse<KadroDuzeltme>(res);
}

export async function apiKadroKapatDene(): Promise<{ kapanan: number }> {
  const res = await fetch("/api/teleskor/kadro/kapat-dene", { method: "POST" });
  return parse<{ kapanan: number }>(res);
}

// ---------------------------------------------------------------------------
// TELESKOR HABERLERİ (V69) — /api/teleskor/haber
// ---------------------------------------------------------------------------

export async function apiTeleskorHaberler(
  durum: string,
  q: string,
  sayfa: number,
): Promise<TeleskorHaberListesi> {
  const p = new URLSearchParams();
  if (durum) p.set("durum", durum);
  if (q.trim()) p.set("q", q.trim());
  p.set("sayfa", String(sayfa));
  const res = await fetch(`/api/teleskor/haber?${p.toString()}`, { method: "GET" });
  return parse<TeleskorHaberListesi>(res);
}

export async function apiTeleskorHaber(id: number): Promise<TeleskorHaberDetayi> {
  const res = await fetch(`/api/teleskor/haber/${id}`, { method: "GET" });
  return parse<TeleskorHaberDetayi>(res);
}

export async function apiTeleskorHaberKaydet(
  id: number | null,
  istek: TeleskorHaberIstegi,
): Promise<TeleskorHaberDetayi> {
  const res = await fetch(id ? `/api/teleskor/haber/${id}` : `/api/teleskor/haber`, {
    method: id ? "PUT" : "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(istek),
  });
  return parse<TeleskorHaberDetayi>(res);
}

export async function apiTeleskorHaberSil(id: number): Promise<void> {
  const res = await fetch(`/api/teleskor/haber/${id}`, { method: "DELETE" });
  await parse<unknown>(res);
}

export async function apiTeleskorHaberIndexNow(id: number): Promise<void> {
  const res = await fetch(`/api/teleskor/haber/${id}/indexnow`, { method: "POST" });
  await parse<unknown>(res);
}

export async function apiTeleskorHaberVarlikAra(
  tur: TeleskorVarlikTur,
  q: string,
  spor: string | null,
): Promise<TeleskorHaberVarlik[]> {
  const p = new URLSearchParams({ tur, q, spor: spor ?? "FOOTBALL" });
  const res = await fetch(`/api/teleskor/haber/varlik-ara?${p.toString()}`, { method: "GET" });
  return parse<TeleskorHaberVarlik[]>(res);
}

/**
 * Teleskor haber görseli — ilerlemeli (RichEditor ve kapak). Yanıtı
 * editörün beklediği `{ url }` biçimine çeviriyor; kapak için `anahtar` da var.
 */
export function apiTeleskorHaberGorsel(
  dosya: File,
  onIlerleme?: (yuzde: number) => void,
): Promise<{ url: string; anahtar: string }> {
  return new Promise((cevap, hata) => {
    const form = new FormData();
    form.append("file", dosya);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/teleskor/haber/gorsel");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onIlerleme) onIlerleme(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      let govde: { anahtar?: string; adres?: string; message?: string } = {};
      try {
        govde = xhr.responseText ? JSON.parse(xhr.responseText) : {};
      } catch {
        govde = { message: xhr.responseText };
      }
      if (xhr.status >= 200 && xhr.status < 300 && govde.adres && govde.anahtar) {
        cevap({ url: govde.adres, anahtar: govde.anahtar });
        return;
      }
      hata(new ApiError(xhr.status, govde.message ?? "Görsel yüklenemedi."));
    };
    xhr.onerror = () => hata(new ApiError(0, "Sunucuya ulaşılamadı."));
    xhr.send(form);
  });
}

// ---- Site haritası (ADMIN ve SEO) ----

export async function apiSiteHaritasi(): Promise<SiteHaritasiAyarlari> {
  const res = await fetch("/api/teleskor/site-haritasi", { cache: "no-store" });
  return parse<SiteHaritasiAyarlari>(res);
}

export async function apiSiteHaritasiTur(
  tur: string,
  istek: { acik: boolean; oncelik: number | null; siklik: string | null },
): Promise<SiteHaritasiAyarlari> {
  const res = await fetch(
    `/api/teleskor/site-haritasi/turler/${encodeURIComponent(tur)}`,
    jsonInit("PUT", istek),
  );
  return parse<SiteHaritasiAyarlari>(res);
}

export async function apiSiteHaritasiEkAdresEkle(istek: {
  yol: string;
  oncelik: number | null;
  siklik: string | null;
  not: string;
}): Promise<SiteHaritasiEkAdres> {
  const res = await fetch("/api/teleskor/site-haritasi/ek-adresler", jsonInit("POST", istek));
  return parse<SiteHaritasiEkAdres>(res);
}

export async function apiSiteHaritasiEkAdresSil(id: number): Promise<void> {
  const res = await fetch(`/api/teleskor/site-haritasi/ek-adresler/${id}`, { method: "DELETE" });
  await parse<unknown>(res);
}

export async function apiSiteHaritasiHaricEkle(istek: {
  kalip: string;
  noindex: boolean;
  not: string;
}): Promise<SiteHaritasiHaric> {
  const res = await fetch("/api/teleskor/site-haritasi/haricler", jsonInit("POST", istek));
  return parse<SiteHaritasiHaric>(res);
}

export async function apiSiteHaritasiHaricSil(id: number): Promise<void> {
  const res = await fetch(`/api/teleskor/site-haritasi/haricler/${id}`, { method: "DELETE" });
  await parse<unknown>(res);
}

export async function apiSiteHaritasiHaricNoindex(id: number, noindex: boolean): Promise<SiteHaritasiAyarlari> {
  const res = await fetch(`/api/teleskor/site-haritasi/haricler/${id}`, jsonInit("PUT", { noindex }));
  return parse<SiteHaritasiAyarlari>(res);
}

export async function apiSiteHaritasiRobotsEkle(istek: {
  kural: "ALLOW" | "DISALLOW";
  yol: string;
  not: string;
}): Promise<SiteHaritasiRobots> {
  const res = await fetch("/api/teleskor/site-haritasi/robots", jsonInit("POST", istek));
  return parse<SiteHaritasiRobots>(res);
}

export async function apiSiteHaritasiRobotsSil(id: number): Promise<void> {
  const res = await fetch(`/api/teleskor/site-haritasi/robots/${id}`, { method: "DELETE" });
  await parse<unknown>(res);
}

export async function apiSiteHaritasiGecmis(sayfa: number): Promise<SiteHaritasiGecmis> {
  const res = await fetch(`/api/teleskor/site-haritasi/gecmis?sayfa=${sayfa}`, { cache: "no-store" });
  return parse<SiteHaritasiGecmis>(res);
}

export async function apiSiteHaritasiIndexNow(adresler: string[]): Promise<SiteHaritasiIndexNowSonucu> {
  const res = await fetch("/api/teleskor/site-haritasi/indexnow", jsonInit("POST", { adresler }));
  return parse<SiteHaritasiIndexNowSonucu>(res);
}

export async function apiSiteHaritasiOzet(): Promise<SiteHaritasiOzeti> {
  const res = await fetch("/api/teleskor/site-haritasi/ozet", { cache: "no-store" });
  return parse<SiteHaritasiOzeti>(res);
}

export async function apiSiteHaritasiDosya(yol: string, q: string): Promise<SiteHaritasiDosyasi> {
  const res = await fetch(
    `/api/teleskor/site-haritasi/dosya?yol=${encodeURIComponent(yol)}&q=${encodeURIComponent(q)}`,
    { cache: "no-store" },
  );
  return parse<SiteHaritasiDosyasi>(res);
}

export async function apiSiteHaritasiDenetle(adres: string): Promise<SiteHaritasiAdresDenetimi> {
  const res = await fetch(`/api/teleskor/site-haritasi/denetle?adres=${encodeURIComponent(adres)}`, {
    cache: "no-store",
  });
  return parse<SiteHaritasiAdresDenetimi>(res);
}

export async function apiSiteHaritasiRobotsTxt(): Promise<{ metin: string }> {
  const res = await fetch("/api/teleskor/site-haritasi/robots-txt", { cache: "no-store" });
  return parse<{ metin: string }>(res);
}

export async function apiSayfaMetaListe(q: string, sayfa: number): Promise<SayfaMetaListesi> {
  const res = await fetch(`/api/teleskor/site-haritasi/sayfalar?q=${encodeURIComponent(q)}&sayfa=${sayfa}`, {
    cache: "no-store",
  });
  return parse<SayfaMetaListesi>(res);
}

export async function apiSayfaMetaYaz(istek: {
  yol: string;
  baslik: string;
  aciklama: string;
  not: string;
}): Promise<SayfaMetaListesi> {
  const res = await fetch("/api/teleskor/site-haritasi/sayfalar", jsonInit("PUT", istek));
  return parse<SayfaMetaListesi>(res);
}

export async function apiSayfaMetaSil(id: number): Promise<void> {
  const res = await fetch(`/api/teleskor/site-haritasi/sayfalar/${id}`, { method: "DELETE" });
  await parse<unknown>(res);
}

export async function apiAltSayfaTaramasi(adres: string): Promise<AltSayfaTaramasi> {
  const res = await fetch(`/api/teleskor/site-haritasi/alt-sayfalar?adres=${encodeURIComponent(adres)}`, {
    cache: "no-store",
  });
  return parse<AltSayfaTaramasi>(res);
}

// ---- Üyenin şifresi (yönetici) ----

export async function apiTeleskorSifreBaglantisi(id: number, reason: string): Promise<void> {
  const res = await fetch(`/api/teleskor/users/${id}/sifre-baglantisi`, jsonInit("POST", { reason }));
  await parse<{ ok: boolean }>(res);
}

export async function apiTeleskorSifreBelirle(
  id: number,
  sifre: string,
  oturumlariKapat: boolean,
  reason: string,
): Promise<{ oturumlarKapandi: boolean }> {
  const res = await fetch(`/api/teleskor/users/${id}/sifre`, jsonInit("PUT", { sifre, oturumlariKapat, reason }));
  return parse<{ oturumlarKapandi: boolean }>(res);
}

// ---------------------------------------------------------------------------
// Kim Daha Değerli? (api-1 V75)
// ---------------------------------------------------------------------------

export type KddHavuzSatiri = {
  id: number;
  ad: string;
  foto?: string | null;
  takim?: string | null;
  lig?: string | null;
  deger: number;
  birim?: string | null;
  degerTarihi?: string | null;
  haric: boolean;
};
export type KddHavuz = { olusturuldu: string; toplam: number; haricSayisi: number; oyuncular: KddHavuzSatiri[] };
export type KddHaric = { playerId: number; ad: string | null; notu: string | null; eklendi: string; ekleyen: string | null };
export type KddOyuncuOzeti = { id: number; ad: string; takim?: string | null; deger: number; birim?: string | null };
export type KddIstatistik = {
  gun: string;
  bicimler: { mod: string; baslayan: number; biten: number; misafir: number; uye: number; ortalamaDogru: number | null; enIyi: number }[];
  duelloAcilan: number;
  gununDuellosu?: {
    kod: string;
    bitiren: number;
    sorular: { no: number; sol: KddOyuncuOzeti; sag: KddOyuncuOzeti; dogruTaraf: "SOL" | "SAG"; cevaplayan: number; dogruOrani: number | null }[];
  };
};

export async function apiTeleskorKddHavuz(q: string, sadeceHaric: boolean): Promise<KddHavuz> {
  const res = await fetch(`/api/teleskor/kdd/havuz?q=${encodeURIComponent(q)}&sadeceHaric=${sadeceHaric}`, { cache: "no-store" });
  return parse<KddHavuz>(res);
}

export async function apiTeleskorKddTazele(): Promise<{ toplam: number }> {
  const res = await fetch("/api/teleskor/kdd/havuz/tazele", jsonInit("POST", {}));
  return parse<{ toplam: number }>(res);
}

export async function apiTeleskorKddHaricler(): Promise<KddHaric[]> {
  const res = await fetch("/api/teleskor/kdd/haric", { cache: "no-store" });
  return parse<KddHaric[]>(res);
}

export async function apiTeleskorKddHaricEkle(playerId: number, notu: string): Promise<void> {
  const res = await fetch("/api/teleskor/kdd/haric", jsonInit("POST", { playerId, notu }));
  await parse<unknown>(res);
}

export async function apiTeleskorKddHaricSil(playerId: number): Promise<void> {
  const res = await fetch(`/api/teleskor/kdd/haric/${playerId}`, { method: "DELETE" });
  await parse<unknown>(res);
}

export async function apiTeleskorKddIstatistik(gun: string): Promise<KddIstatistik> {
  const res = await fetch(`/api/teleskor/kdd/istatistik${gun ? `?gun=${gun}` : ""}`, { cache: "no-store" });
  return parse<KddIstatistik>(res);
}

// ---------------------------------------------------------------------------
// TV KANALI DÜZELTME (motor V118) — /api/teleskor/tv
// ---------------------------------------------------------------------------

export async function apiTvUlkeler(): Promise<TvUlke[]> {
  const res = await fetch("/api/teleskor/tv/ulkeler", { cache: "no-store" });
  return parse<TvUlke[]>(res);
}

/** `q`: takım adı (en az 2 harf) ya da maç kimliği. */
export async function apiTvMaclar(gun: string, q: string): Promise<TvMac[]> {
  const res = await fetch(
    `/api/teleskor/tv/maclar?gun=${encodeURIComponent(gun)}&q=${encodeURIComponent(q.trim())}`,
    { cache: "no-store" },
  );
  return parse<TvMac[]>(res);
}

export async function apiTvDuzeltmeler(kaldirilan: boolean): Promise<TvDefterSatiri[]> {
  const res = await fetch(`/api/teleskor/tv/duzeltmeler?kaldirilan=${kaldirilan}`, {
    cache: "no-store",
  });
  return parse<TvDefterSatiri[]>(res);
}

export async function apiTvEkle(istek: {
  macId: number;
  ulkeId: number;
  kanal: string;
  gerekce: string;
}): Promise<TvDuzeltme> {
  const res = await fetch("/api/teleskor/tv", jsonInit("POST", istek));
  return parse<TvDuzeltme>(res);
}

export async function apiTvKaldir(id: number): Promise<TvDuzeltme> {
  const res = await fetch(`/api/teleskor/tv/${id}`, { method: "DELETE" });
  return parse<TvDuzeltme>(res);
}

// ---- Teleskor: video kanalları (V131) ----

export async function apiVideoKanallari(): Promise<VideoKanalSayfasi> {
  const res = await fetch("/api/teleskor/videolar/kanallar", { cache: "no-store" });
  return parse<VideoKanalSayfasi>(res);
}

export async function apiVideoKanaliEkle(istek: {
  adres: string;
  takimId?: number;
  takimAdi?: string;
  yalnizYayin?: boolean;
}): Promise<VideoKanali> {
  const res = await fetch("/api/teleskor/videolar/kanallar", jsonInit("POST", istek));
  return parse<VideoKanali>(res);
}

export async function apiVideoKanaliGuncelle(
  id: number,
  istek: { acik: boolean; takimId?: number | null; takimAdi?: string | null; yalnizYayin?: boolean },
): Promise<VideoKanali> {
  const res = await fetch(`/api/teleskor/videolar/kanallar/${id}`, jsonInit("PUT", istek));
  return parse<VideoKanali>(res);
}

export async function apiVideoKanaliSirala(idler: number[]): Promise<VideoKanali[]> {
  const res = await fetch("/api/teleskor/videolar/kanallar/sira", jsonInit("PUT", { idler }));
  return parse<VideoKanali[]>(res);
}

export async function apiVideoKanaliSil(id: number): Promise<void> {
  const res = await fetch(`/api/teleskor/videolar/kanallar/${id}`, { method: "DELETE" });
  if (!res.ok) await parse<unknown>(res);
}

export async function apiVideoTara(): Promise<void> {
  const res = await fetch("/api/teleskor/videolar/tara", jsonInit("POST"));
  if (!res.ok) await parse<unknown>(res);
}

export async function apiVideolar(p: {
  suzgec: VideoSuzgeci;
  kanal?: number;
  oncesi?: string;
  oncesiId?: number;
}): Promise<VideoSayfasi> {
  const q = new URLSearchParams({ suzgec: p.suzgec });
  if (p.kanal) q.set("kanal", String(p.kanal));
  if (p.oncesi && p.oncesiId) {
    q.set("oncesi", p.oncesi);
    q.set("oncesiId", String(p.oncesiId));
  }
  const res = await fetch(`/api/teleskor/videolar?${q}`, { cache: "no-store" });
  return parse<VideoSayfasi>(res);
}

export async function apiVideoKarari(id: string, karar: "GIZLE" | "GOSTER" | null): Promise<VideoSatiri> {
  const res = await fetch(`/api/teleskor/videolar/karar/${id}`, jsonInit("PUT", { karar }));
  return parse<VideoSatiri>(res);
}

// ---- Teleskor: maç yayınları (V134) ----

export async function apiMacYayinlari(): Promise<MacYayinSayfasi> {
  return parse<MacYayinSayfasi>(await fetch("/api/teleskor/mac-yayinlari", { cache: "no-store" }));
}

export async function apiMacYayinBak(adres: string): Promise<MacYayinBakisi> {
  const res = await fetch(`/api/teleskor/mac-yayinlari/bak?adres=${encodeURIComponent(adres)}`, { cache: "no-store" });
  return parse<MacYayinBakisi>(res);
}

export async function apiMacYayinMaclari(gun: string, q: string): Promise<MacYayinMaci[]> {
  const res = await fetch(`/api/teleskor/mac-yayinlari/maclar?gun=${gun}&q=${encodeURIComponent(q)}`, { cache: "no-store" });
  return parse<MacYayinMaci[]>(res);
}

export async function apiMacYayiniEkle(adres: string, macId: number): Promise<MacYayini> {
  return parse<MacYayini>(await fetch("/api/teleskor/mac-yayinlari", jsonInit("POST", { adres, macId })));
}

export async function apiMacYayiniOnayla(id: number, macId?: number): Promise<MacYayini> {
  return parse<MacYayini>(await fetch(`/api/teleskor/mac-yayinlari/${id}`, jsonInit("PUT", { macId })));
}

export async function apiMacYayiniKaldir(id: number): Promise<void> {
  const res = await fetch(`/api/teleskor/mac-yayinlari/${id}`, { method: "DELETE" });
  if (!res.ok) await parse<unknown>(res);
}

// ---- Teleskor: Spor Toto (V136) ----

export async function apiToto(): Promise<TotoSayfasi> {
  return parse<TotoSayfasi>(await fetch("/api/teleskor/spor-toto", { cache: "no-store" }));
}

export async function apiTotoYenile(): Promise<void> {
  const res = await fetch("/api/teleskor/spor-toto/yenile", { method: "POST" });
  if (!res.ok) await parse<unknown>(res);
}

export async function apiTotoEkle(ad: string, metin: string): Promise<TotoHaftasi> {
  return parse<TotoHaftasi>(await fetch("/api/teleskor/spor-toto", jsonInit("POST", { ad, metin })));
}

export async function apiTotoGizle(hafta: number, gizli: boolean): Promise<TotoHaftasi> {
  return parse<TotoHaftasi>(await fetch(`/api/teleskor/spor-toto/${hafta}`, jsonInit("PUT", { gizli })));
}

/** `macId: 0` bağlantıyı kaldırır; `sonuc: ""` elle yazılmış sonucu boşaltır. */
export async function apiTotoMac(
  hafta: number,
  sira: number,
  degisen: { macId?: number; sonuc?: string; noter?: boolean },
): Promise<TotoHaftasi> {
  return parse<TotoHaftasi>(await fetch(`/api/teleskor/spor-toto/${hafta}/mac/${sira}`, jsonInit("PUT", degisen)));
}

// ---- Teleskor: akış denetimi (V132) ----

const sorgu = (p: Record<string, string | number | boolean | null | undefined>) => {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(p)) if (v != null && v !== "" && v !== false) s.set(k, String(v));
  return s.toString();
};

export async function apiAkisDenetimi(): Promise<AkisDenetimOzeti> {
  return parse<AkisDenetimOzeti>(await fetch("/api/teleskor/akis-denetimi", { cache: "no-store" }));
}

export async function apiAkisDenetimListesi(
  tur: "gonderiler" | "yorumlar",
  p: {
    q?: string;
    kullanici?: string;
    macId?: string;
    fotografli?: boolean;
    silinen?: boolean;
    supheli?: boolean;
    oncesi?: number | null;
  },
): Promise<AkisDenetimSayfasi> {
  return parse<AkisDenetimSayfasi>(
    await fetch(`/api/teleskor/akis-denetimi/${tur}?${sorgu(p)}`, { cache: "no-store" }),
  );
}

export async function apiKaldirmaOnizleme(tur: IcerikTuru, id: number, sebep: string): Promise<KaldirmaOnizlemesi> {
  return parse<KaldirmaOnizlemesi>(
    await fetch(`/api/teleskor/akis-denetimi/onizleme?${sorgu({ tur, id, sebep })}`, { cache: "no-store" }),
  );
}

export async function apiIcerikKaldir(istek: KaldirmaIstegi): Promise<KaldirmaSonucu> {
  return parse<KaldirmaSonucu>(await fetch("/api/teleskor/akis-denetimi/kaldir", jsonInit("POST", istek)));
}

export async function apiIhlaller(kullanici?: string, oncesi?: number | null): Promise<IhlalDefteri> {
  return parse<IhlalDefteri>(
    await fetch(`/api/teleskor/akis-denetimi/ihlaller?${sorgu({ kullanici, oncesi })}`, { cache: "no-store" }),
  );
}

export async function apiIhlalGeriAl(id: number, gerekce: string): Promise<IhlalKaydi> {
  return parse<IhlalKaydi>(await fetch(`/api/teleskor/akis-denetimi/ihlaller/${id}`, jsonInit("POST", { gerekce })));
}

export async function apiFotoTemiz(gonderiId: number): Promise<void> {
  await parse<{ gonderiId: number }>(
    await fetch(`/api/teleskor/akis-denetimi/foto/${gonderiId}`, jsonInit("POST", {})),
  );
}

// ---- Teleskor: widget siteleri (V81) ----

export async function apiTeleskorWidgetSiteleri(): Promise<WidgetSitesiSatiri[]> {
  const res = await fetch("/api/teleskor/widget-siteleri", { cache: "no-store" });
  return parse<WidgetSitesiSatiri[]>(res);
}

export async function apiTeleskorWidgetSitesiEkle(
  istek: WidgetSitesiIstegi,
): Promise<WidgetSitesi> {
  const res = await fetch("/api/teleskor/widget-siteleri", jsonInit("POST", istek));
  return parse<WidgetSitesi>(res);
}

export async function apiTeleskorWidgetSitesiGuncelle(
  id: number,
  istek: WidgetSitesiIstegi,
): Promise<WidgetSitesi> {
  const res = await fetch(`/api/teleskor/widget-siteleri/${id}`, jsonInit("PUT", istek));
  return parse<WidgetSitesi>(res);
}

/** Eski anahtar hemen geçersiz olur: o siteye yeni gömme kodu verilmeli. */
export async function apiTeleskorWidgetAnahtarYenile(id: number): Promise<WidgetSitesi> {
  const res = await fetch(`/api/teleskor/widget-siteleri/${id}/anahtar-yenile`, jsonInit("POST"));
  return parse<WidgetSitesi>(res);
}

export async function apiTeleskorWidgetKullanim(gun = 30): Promise<WidgetKullanimi> {
  const res = await fetch(`/api/teleskor/widget-siteleri/kullanim?gun=${gun}`, { cache: "no-store" });
  return parse<WidgetKullanimi>(res);
}

// ---------------------------------------------------------------------------
// OYUNCU DÜZENLEME (motor V119) — /api/teleskor/oyuncu-duzeltme
// ---------------------------------------------------------------------------

const OD = "/api/teleskor/oyuncu-duzeltme";

export async function apiOyuncuOduller(oyuncuId: number): Promise<OyuncuOdulDurumu> {
  const res = await fetch(`${OD}/${oyuncuId}/oduller`, { cache: "no-store" });
  return parse<OyuncuOdulDurumu>(res);
}

export async function apiOyuncuOdulAra(q: string): Promise<OyuncuOdul[]> {
  if (q.trim().length < 2) return [];
  const res = await fetch(`${OD}/odul-ara?q=${encodeURIComponent(q.trim())}`, { cache: "no-store" });
  return parse<OyuncuOdul[]>(res);
}

export async function apiOyuncuOdulYaz(
  oyuncuId: number,
  istek: OyuncuOdulIstegi,
): Promise<OyuncuOdulDurumu> {
  const res = await fetch(`${OD}/${oyuncuId}/oduller`, jsonInit("POST", istek));
  return parse<OyuncuOdulDurumu>(res);
}

export async function apiOyuncuOdulKaldir(duzeltmeId: number): Promise<OyuncuOdulDurumu> {
  const res = await fetch(`${OD}/oduller/${duzeltmeId}`, { method: "DELETE" });
  return parse<OyuncuOdulDurumu>(res);
}

export async function apiOyuncuTransferler(oyuncuId: number): Promise<OyuncuTransferDurumu> {
  const res = await fetch(`${OD}/${oyuncuId}/transferler`, { cache: "no-store" });
  return parse<OyuncuTransferDurumu>(res);
}

export async function apiOyuncuTransferTurleri(oyuncuId: number): Promise<OyuncuTransferTuru[]> {
  const res = await fetch(`${OD}/${oyuncuId}/transfer-turleri`, { cache: "no-store" });
  return parse<OyuncuTransferTuru[]>(res);
}

export async function apiOyuncuTransferYaz(
  oyuncuId: number,
  istek: OyuncuTransferIstegi,
): Promise<OyuncuTransferDurumu> {
  const res = await fetch(`${OD}/${oyuncuId}/transferler`, jsonInit("POST", istek));
  return parse<OyuncuTransferDurumu>(res);
}

export async function apiOyuncuTransferKaldir(duzeltmeId: number): Promise<OyuncuTransferDurumu> {
  const res = await fetch(`${OD}/transferler/${duzeltmeId}`, { method: "DELETE" });
  return parse<OyuncuTransferDurumu>(res);
}

export async function apiOyuncuSakatliklar(oyuncuId: number): Promise<OyuncuSakatlikDurumu> {
  const res = await fetch(`${OD}/${oyuncuId}/sakatliklar`, { cache: "no-store" });
  return parse<OyuncuSakatlikDurumu>(res);
}

export async function apiOyuncuSakatlikTurleri(): Promise<OyuncuSakatlikTuru[]> {
  const res = await fetch(`${OD}/sakatlik-turleri`, { cache: "no-store" });
  return parse<OyuncuSakatlikTuru[]>(res);
}

export async function apiOyuncuSakatlikSebepAra(q: string): Promise<OyuncuSakatlikSebebi[]> {
  if (q.trim().length < 2) return [];
  const res = await fetch(`${OD}/sakatlik-sebep-ara?q=${encodeURIComponent(q.trim())}`, { cache: "no-store" });
  return parse<OyuncuSakatlikSebebi[]>(res);
}

export async function apiOyuncuSakatlikYaz(
  oyuncuId: number,
  istek: OyuncuSakatlikIstegi,
): Promise<OyuncuSakatlikDurumu> {
  const res = await fetch(`${OD}/${oyuncuId}/sakatliklar`, jsonInit("POST", istek));
  return parse<OyuncuSakatlikDurumu>(res);
}

export async function apiOyuncuSakatlikKaldir(duzeltmeId: number): Promise<OyuncuSakatlikDurumu> {
  const res = await fetch(`${OD}/sakatliklar/${duzeltmeId}`, { method: "DELETE" });
  return parse<OyuncuSakatlikDurumu>(res);
}

export async function apiOyuncuSezonlar(oyuncuId: number): Promise<OyuncuSezonDurumu> {
  const res = await fetch(`${OD}/${oyuncuId}/sezonlar`, { cache: "no-store" });
  return parse<OyuncuSezonDurumu>(res);
}

export async function apiOyuncuSezonKalemleri(): Promise<OyuncuSezonKalemi[]> {
  const res = await fetch(`${OD}/sezon-kalemleri`, { cache: "no-store" });
  return parse<OyuncuSezonKalemi[]>(res);
}

export async function apiOyuncuLigAra(q: string): Promise<OyuncuDuzeltmeLig[]> {
  if (q.trim().length < 2) return [];
  const res = await fetch(`${OD}/lig-ara?q=${encodeURIComponent(q.trim())}`, { cache: "no-store" });
  return parse<OyuncuDuzeltmeLig[]>(res);
}

export async function apiOyuncuLigSezonlari(ligId: number): Promise<OyuncuLigSezonu[]> {
  const res = await fetch(`${OD}/lig-sezonlari?lig=${ligId}`, { cache: "no-store" });
  return parse<OyuncuLigSezonu[]>(res);
}

export async function apiOyuncuSezonYaz(oyuncuId: number, istek: OyuncuSezonIstegi): Promise<OyuncuSezonDurumu> {
  const res = await fetch(`${OD}/${oyuncuId}/sezonlar`, jsonInit("POST", istek));
  return parse<OyuncuSezonDurumu>(res);
}

export async function apiOyuncuSezonKaldir(duzeltmeId: number): Promise<OyuncuSezonDurumu> {
  const res = await fetch(`${OD}/sezonlar/${duzeltmeId}`, { method: "DELETE" });
  return parse<OyuncuSezonDurumu>(res);
}

export async function apiOyuncuBiyografi(oyuncuId: number): Promise<OyuncuBiyografiDurumu> {
  const res = await fetch(`${OD}/${oyuncuId}/biyografi`, { cache: "no-store" });
  return parse<OyuncuBiyografiDurumu>(res);
}

export async function apiOyuncuBiyografiYaz(oyuncuId: number, metin: string, gerekce: string): Promise<OyuncuBiyografiDurumu> {
  const res = await fetch(`${OD}/${oyuncuId}/biyografi`, jsonInit("POST", { metin, gerekce }));
  return parse<OyuncuBiyografiDurumu>(res);
}

export async function apiOyuncuBiyografiKaldir(oyuncuId: number): Promise<OyuncuBiyografiDurumu> {
  const res = await fetch(`${OD}/${oyuncuId}/biyografi`, { method: "DELETE" });
  return parse<OyuncuBiyografiDurumu>(res);
}

// ---------------------------------------------------------------- V113 mağaza ödemesi

/** V113: mağaza abonelikleri + sayaçlar + yapılandırma durumu. */
export async function apiPremiumSatinAlmalar(q: {
  durum?: string;
  platform?: string;
  q?: string;
  sayfa?: number;
  boyut?: number;
}): Promise<PremiumSatinAlmaSayfasi> {
  const p = new URLSearchParams();
  if (q.durum) p.set("durum", q.durum);
  if (q.platform) p.set("platform", q.platform);
  if (q.q) p.set("q", q.q);
  p.set("sayfa", String(q.sayfa ?? 0));
  p.set("boyut", String(q.boyut ?? 50));
  const res = await fetch(`/api/teleskor/premium/satin-almalar?${p}`, { cache: "no-store" });
  return parse<PremiumSatinAlmaSayfasi>(res);
}

/** V113: mağaza bildirimleri defteri (en yeni önce). */
export async function apiPremiumOdemeBildirimleri(adet = 100): Promise<PremiumOdemeBildirimi[]> {
  const res = await fetch(`/api/teleskor/premium/satin-almalar/bildirimler?adet=${adet}`, { cache: "no-store" });
  return parse<PremiumOdemeBildirimi[]>(res);
}

/** V113: aboneliği mağazaya yeniden sor (gerekçe en az 3, denetime geçer). */
export async function apiPremiumSatinAlmaYenile(id: number, reason: string): Promise<PremiumSatinAlmaYenileSonucu> {
  const res = await fetch(`/api/teleskor/premium/satin-almalar/${id}/yenile`, jsonInit("POST", { reason }));
  return parse<PremiumSatinAlmaYenileSonucu>(res);
}

/**
 * V123: "ücretsiz deneme bitiyor" bildirimini ŞİMDİ gönder (gerekçe en az 3, denetime `PREMIUM_ODEME_YONETILDI`).
 * Pencereye ve saate bakılmaz; abonelik başına yine bir kez. 409'un Türkçe sebebi (zaten gönderildi, denemede değil,
 * uygulama tanımıyor, kullanıcı kapatmış, şu an gidemez) `ApiError.message`'ta olduğu gibi.
 */
export async function apiPremiumDenemeHatirlatmasi(id: number, reason: string): Promise<PremiumDenemeHatirlatmasiSonucu> {
  const res = await fetch(
    `/api/teleskor/premium/satin-almalar/${id}/deneme-hatirlatmasi`,
    jsonInit("POST", { reason }),
  );
  return parse<PremiumDenemeHatirlatmasiSonucu>(res);
}

/** V113: Apple'dan bu sunucunun bildirim adresine TEST bildirimi iste. */
export async function apiPremiumAppleTest(sandbox: boolean, reason: string): Promise<{ istendi: boolean; ortam: string }> {
  const res = await fetch(`/api/teleskor/premium/satin-almalar/apple-test`, jsonInit("POST", { sandbox, reason }));
  return parse<{ istendi: boolean; ortam: string }>(res);
}

// ---- TELESKOR — Oranlar (`/api/v1/admin/oranlar/*`) ----

/**
 * Oran çekiminin durumu: program (bugünkü istek / kredi / tavan, son tazeleme, son hata, spor başına eşleşme) ve
 * V117'den beri `detay` (ayrıntılı oranların sayaçları). Oranlar sunucuda kapalıysa (ORAN_ENABLED) uç yok: 404.
 */
export async function apiOranDurumu(): Promise<OranDurumu> {
  const res = await fetch("/api/teleskor/oranlar/durum", { cache: "no-store" });
  return parse<OranDurumu>(res);
}

/** Programı şimdi çek (gün başına spor sayısı kadar istek, kredi harcar; eşzamanlı). Yanıt güncel durum. */
export async function apiOranTazele(): Promise<OranDurumu> {
  const res = await fetch("/api/teleskor/oranlar/tazele", { method: "POST" });
  return parse<OranDurumu>(res);
}

/**
 * V117: son `gun` (1-30) günde çekilmiş ayrıntılarda görülen oyunlar, en sık önce (en çok 500). Sorgu 5 sn'de
 * bitmezse 503 (sunucunun mesajı: gün sayısını küçült).
 */
export async function apiOranOyunlari(gun: number): Promise<OranOyunu[]> {
  const res = await fetch(`/api/teleskor/oranlar/oyunlar?gun=${gun}`, { cache: "no-store" });
  return parse<OranOyunu[]>(res);
}
