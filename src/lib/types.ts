// Backend (Spring) sözleşmesiyle birebir eşleşen tipler.

// ---- Auth (Teleskor, /api/v1/auth/*) ----
/** SEO (3 Ekim): panele girer ama YALNIZ Site Haritası ekranını görür. */
export type Role = "ADMIN" | "EDITOR" | "USER" | "SEO";

/** Teleskor `UserView` (GET /api/v1/auth/me) — panelin kullandığı alanlar. */
export interface AppUser {
  id: number;
  username: string;
  email: string;
  displayName: string | null;
  firstName?: string | null;
  lastName?: string | null;
  role: Role;
  hasPassword?: boolean;
  avatar?: { small?: string | null; medium?: string | null } | null;
}

/** Teleskor `TokenResponse` (giriş, yenileme, şifre değiştirme). */
export interface TokenResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresInSeconds: number;
}

/** Ekranda gösterilecek ad: görünen ad, yoksa kullanıcı adı. */
export function gorunenAd(user: AppUser): string {
  return (user.displayName ?? "").trim() || user.username || user.email;
}

// ---- News (haber) ----
// NewsStatus.java
export type NewsStatus = "DRAFT" | "SCHEDULED" | "PUBLISHED" | "ARCHIVED";

// NewsCategory.java
export type NewsCategory =
  | "TRANSFER"
  | "MATCH"
  | "INJURY"
  | "INTERVIEW"
  | "PREVIEW"
  | "RESULT"
  | "GENERAL";

// ---- TELESKOR — Telepuan Marketi ----
//
// Bu tipler AYRI bir servisin (teleskor-backend) sözleşmesi; alan adları
// oradaki SQL sütunlarıyla birebir (snake_case) çünkü uçlar satırları
// olduğu gibi döndürüyor. camelCase'e çevirmek panelde ikinci bir eşleme
// katmanı doğururdu ve bir alan adı değiştiğinde hata TypeScript'te değil
// ekranda görünürdü.

export interface TeleskorMarketProduct {
  id: number;
  ad: string;
  aciklama: string | null;
  gorsel_url: string | null;
  /** TELEPUAN. Para değil — Telepuan satılmıyor, paraya çevrilmiyor. */
  fiyat: number;
  stok: number;
  /** Bir kullanıcı en fazla kaç tane alabilir; null = sınırsız. */
  kisi_basi_limit: number | null;
  aktif: boolean;
  sira: number;
  teslimat_notu_istiyor: boolean;
  teslimat_aciklamasi: string | null;
  /** Dolu ürün TELE SKOR Premium: alınınca bu kadar gün kendiliğinden verilir (V135; sıradan üründe alan yok). */
  premium_gun?: number | null;
  created_at: string;
  updated_at: string;
  /** İptal edilmemiş sipariş sayısı — yalnız yönetici listesinde gelir. */
  satis?: number;
}

/** Ekleme/güncelleme gövdesi. Güncellemede gönderilmeyen alana DOKUNULMAZ. */
export interface TeleskorMarketProductRequest {
  ad?: string;
  aciklama?: string | null;
  gorselUrl?: string | null;
  fiyat?: number;
  stok?: number;
  kisiBasiLimit?: number | null;
  aktif?: boolean;
  sira?: number;
  teslimatNotuIstiyor?: boolean;
  teslimatAciklamasi?: string | null;
  /** 0 = sıradan ürün. */
  premiumGun?: number;
}

export type TeleskorOrderStatus = "HAZIRLANIYOR" | "TESLIM_EDILDI" | "IPTAL";

export interface TeleskorMarketOrder {
  id: number;
  user_id: number;
  username: string | null;
  email: string | null;
  urun_id: number;
  /** Sipariş anındaki ad — ürün sonradan değişse de bu satır değişmez. */
  urun_adi: string;
  /** Ödenen puan; iade tam bu kadar yapılır. */
  odenen_puan: number;
  durum: TeleskorOrderStatus;
  /** Kullanıcının yazdığı beden/adres — KİŞİSEL VERİ. */
  teslimat_notu: string | null;
  /** Kullanıcıya GÖSTERİLİYOR: kargo takip no, kupon kodu, iptal gerekçesi. */
  yonetici_notu: string | null;
  /** Premium siparişi: verilen gün; iptalde geri alınır (V135). */
  premium_gun?: number | null;
  created_at: string;
  updated_at: string;
  /** Üyenin ŞU ANKİ numarası ve SMS onayı (V133; eski api-1'de yok). */
  telefon?: string | null;
  telefon_onayli?: boolean;
}

/** SMS onayı, son 24 saat (V133). */
export interface TeleskorSmsDurumu {
  /** Anahtarlar sunucuya girilmiş. */
  acik: boolean;
  /** Market onaylı telefon istiyor (panel ayarı). */
  sart: boolean;
  gonderilen: number;
  onaylanan: number;
  dusen: number;
  tavan: number;
  sonHata: string | null;
  sonHataZamani: string | null;
}

// ---- TELESKOR — Üye yönetimi ----
//
// Teleskor'un kendi kullanıcı tablosu. ScoresTV'nin `AdminAppUser` tipiyle
// KARIŞTIRMA: ayrı servis, ayrı veritabanı, ayrı roller. Aynı e-posta iki
// sistemde iki farklı kişi olabilir.

export type TeleskorRole = "USER" | "EDITOR" | "ADMIN" | "SEO";

export type TeleskorAccountStatus =
  | "ACTIVE"
  | "SELF_DEACTIVATED"
  | "SUSPENDED"
  | "DELETION_PENDING"
  | "ANONYMIZED";

export interface TeleskorUserSummary {
  id: number;
  username: string;
  email: string;
  displayName: string | null;
  role: TeleskorRole;
  status: TeleskorAccountStatus;
  emailVerified: boolean;
  /** Son şifre / Google / Apple girişi (kayıt da sayılır). */
  lastLoginAt: string | null;
  /**
   * Son görülme: oturumun en son yenilendiği an (uygulama açıkken ~15 dk
   * hassas). Hiç görülmemişse sunucu alanı göndermiyor (`undefined`).
   */
  lastSeenAt?: string | null;
  createdAt: string;
}

export interface TeleskorUserPage {
  content: TeleskorUserSummary[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  hasNext: boolean;
}

/**
 * Profil fotoğrafının üç boyutu (Teleskor CDN adresleri).
 *
 * Fotoğrafı olmayan üyede sunucu `null` gönderiyor — boş metin DEĞİL.
 * Ekran o durumda baş harf rozeti çiziyor; kırık bir `<img>` göstermek
 * "fotoğraf var ama yüklenemedi" gibi okunurdu.
 */
export interface TeleskorAvatar {
  large: string;
  medium: string;
  small: string;
}

/** Favori bir varlık (lig, takım, oyuncu, teknik direktör, hakem, maç). */
export interface TeleskorFavori {
  /** Teleskor motorundaki kimlik — adı çözülemese bile HER ZAMAN dolu. */
  id: number;
  /**
   * Motorun katalogunda bulundu mu. `false` ise kayıt silinmiş/taslak
   * olabilir ya da motora ulaşılamamıştır — ikisinde de ad boş gelir ve
   * ekran kimliği gösterir. Favori satırı yine de listeleniyor: eksik
   * göstermek "kullanıcının böyle bir favorisi yok" demek olurdu.
   */
  katalogda: boolean;
  /**
   * Alanlar İSTEĞE BAĞLI çünkü sunucu boş değerleri hiç göndermiyor
   * (JSON'da `null` yerine alan yok — ölçüldü). Ekran hepsini "yok"
   * gibi ele alıyor; `null` bekleyip `undefined` alan bir kontrol
   * sessizce yanlış çalışırdı.
   */
  ad?: string | null;
  gorsel?: string | null;
  /** Takımda ülke, oyuncu/teknik direktörde kulüp, hakemde ülke. */
  altYazi?: string | null;
  spor?: string | null;
}

/** Favori türleri — sunucudaki `FavoriTuru` ile birebir. */
export type TeleskorFavoriTuru =
  | "LEAGUE"
  | "TEAM"
  | "PLAYER"
  | "MATCH"
  | "COACH"
  | "REFEREE"
  | "DISLIKED_TEAM";

/**
 * Üyenin profil dökümü — uygulamada gördüğü profilin yönetici karşılığı.
 */
/** Üyeye yönetici iç notu (Adım 6; kullanıcı görmez). */
export interface TeleskorUyeNotu {
  id: number;
  metin: string;
  yazanId?: number | null;
  yazan?: string | null;
  zaman: string;
}

/** Üye kartının moderasyon ve içerik özeti (Adım 4). */
export interface TeleskorSayiCifti {
  toplam: number;
  bekleyen: number;
}

export interface TeleskorModerasyonOzeti {
  gonderiSikayeti: TeleskorSayiCifti;
  yorumSikayeti: TeleskorSayiCifti;
  sohbetSikayeti: TeleskorSayiCifti;
  /** Kendisinin yaptığı şikayet sayısı. */
  sikayetEttigi: number;
  silinenGonderi: number;
  silinenYorum: number;
  silinenSohbet: number;
  susturmalar: { zaman: string; yapan?: string | null; ayrinti?: string | null }[];
  /** bekleyen = kapalı olmayan talepler. */
  destek: TeleskorSayiCifti;
  sonTalepler: { id: number; konu?: string | null; durum: string; sonMesaj?: string | null }[];
  /** bekleyen = hazırlanıyor. */
  siparis: TeleskorSayiCifti;
  harcananPuan: number;
  sonSiparisler: { id: number; urun?: string | null; puan: number; durum: string; tarih: string }[];
}

/** Üyenin açık oturumu (Adım 2). Cihaz/platform/sürüm istemcinin beyanı; IP ve ülke sunucunun. */
export interface TeleskorOturum {
  id: string;
  cihaz?: string | null;
  platform?: string | null;
  surum?: string | null;
  ilkIp?: string | null;
  sonIp?: string | null;
  ulke?: string | null;
  baslangic: string;
  sonKullanim: string;
  bitis: string;
  /** Bu oturuma bağlı açık bir bildirim cihazı var mı. */
  bildirimAcik: boolean;
}

/** Bildirim cihazı: açık olanlar ve son 30 günde kapananlar. */
export interface TeleskorBildirimCihazi {
  id: number;
  platform?: string | null;
  cihaz?: string | null;
  surum?: string | null;
  dil?: string | null;
  saatDilimi?: string | null;
  kayit: string;
  sonGorulme: string;
  kapanis?: string | null;
  /** Ham kod (LOGOUT, ADMIN, UZLASTIRMA:NOT_FOUND…). */
  kapanisSebebi?: string | null;
  oturumId?: string | null;
  kuruluKonu: number;
  bekleyenKonu: number;
}

export interface TeleskorOturumOzeti {
  oturumlar: TeleskorOturum[];
  bildirimCihazlari: TeleskorBildirimCihazi[];
}

export interface TeleskorUserProfil {
  /** Herkese açık profil kapalıysa profili kimse göremez. */
  profilAcik: boolean;
  sayilar: {
    takipci: number;
    takip: number;
    gonderi: number;
    yorum: number;
    dizilis: number;
    sohbetMesaji: number;
    kazanilanTelepuan: number;
  };
  favoriler: Record<TeleskorFavoriTuru, TeleskorFavori[]>;
  /**
   * Motora ulaşılamadı: kimlikler doğru ama adlar boş. Ekran bunu AÇIKÇA
   * yazıyor — boş adları "katalogda yok" diye okumak yanlış olurdu.
   */
  motorUlasilamadi: boolean;
}

export interface TeleskorUserDetail extends TeleskorUserSummary {
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  birthDate: string | null;
  /** Profil fotoğrafı; yoksa null (bkz. {@link TeleskorAvatar}). */
  avatar: TeleskorAvatar | null;
  phoneVerified: boolean;
  hasPassword: boolean;
  linkedProviders: string[];
  activeSessions: number;
  /**
   * ŞU AN kaba kuvvet kilidinde mi (Redis'ten okunuyor).
   *
   * Eski sunucu sürümünde alan gelmiyor → `undefined`. Ekran o durumda
   * düğmeyi çiziyor ama "kilitli" DEMİYOR: bilmemek ile kilitli olmamak
   * aynı şey değil.
   */
  girisKilitli?: boolean;
  /**
   * ONAYLI HESAP ROZETİ — yönetici elle veriyor.
   *
   * `emailVerified` ile KARIŞTIRMA: o, adresin sahibi mi sorusunun cevabı
   * ve neredeyse her hesapta true. Bu ise bir KİMLİK iddiası ("bu hesap
   * gerçekten o kulüp / o gazeteci") ve seyrek olmak zorunda.
   *
   * Eski sunucu sürümünde alan gelmiyor → `undefined`; ekran o durumda
   * rozeti çizmiyor ama "rozetsiz" de DEMİYOR.
   */
  onayli?: boolean;
  /**
   * SUSTURMA bitiş anı (ISO). Hesabı KAPATMAZ: kullanıcı giriş yapıyor,
   * okuyor ve desteğe yazabiliyor; kapanan tek şey gönderi/yorum/sohbet.
   *
   * GEÇMİŞ bir tarih "susturulmuştu, bitti" demek — satır bilerek
   * temizlenmiyor, "daha önce susturulmuş muydu" bilgisi bir sonraki
   * moderasyon kararında işe yarıyor. Ekran bu yüzden tarihi bugüne göre
   * karşılaştırıyor, yalnız doluluğa bakmıyor.
   *
   * Alan eski sunucu sürümünde gelmiyor (Jackson null alanları atıyor;
   * susturması olmayan hesapta da gelmiyor) → her iki durumda da
   * `undefined`. İkisi ayırt edilemiyor ve gerek de yok: ikisi de
   * "şu an susturulmuş değil" demek.
   */
  mutedUntil?: string | null;
  /** Kullanıcıya GÖSTERİLEN gerekçe (yazma yolundaki 403 mesajında geçiyor). */
  muteReason?: string | null;
  passwordChangedAt: string | null;
  deactivatedAt: string | null;
  deletionRequestedAt: string | null;
  anonymizedAt: string | null;
  updatedAt: string;
}

export interface TeleskorCreateUserRequest {
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  password: string;
  phone?: string | null;
  birthDate?: string | null;
  role?: TeleskorRole;
  /** ZORUNLU — zincirli denetim kaydına yazılıyor. */
  reason: string;
}

/**
 * Kullanıcının Telepuan hareketi (yönetici görünümü).
 *
 * DİKKAT: bu uç ham SQL satırı DÖNDÜRMÜYOR — alanlar sunucuda elle
 * adlandırılıyor. Marketteki `created_at` alışkanlığıyla yazılınca ekranda
 * "Invalid Date" çıktı; buradaki ad `tarih`.
 */
export interface TeleskorPointEntry {
  miktar: number;
  tur: string;
  /** Yoksa BOŞ METİN gelir, null değil. */
  aciklama: string;
  /** İlişkili maç; yoksa -1 (null değil). */
  macId: number;
  /** ISO instant — `created_at` DEĞİL. */
  tarih: string;
}

export interface TeleskorPointAccount {
  bakiye: number;
  islemler: TeleskorPointEntry[];
}

// ---- TELESKOR — Çeviri düzeltme masası (motordan geliyor) ----

export interface CeviriSatiri {
  id: number;
  ingilizce: string;
  /** Sağlayıcının çevirisi — kalitesi tutarsız, düzeltilen şey bu. */
  saglayici: string | null;
  /** Bizim elle girdiğimiz düzeltme; senkron buna ASLA dokunmuyor. */
  duzeltme: string | null;
  /** Sonuçta ekranda çıkan ad: düzeltme → sağlayıcı → İngilizce. */
  gorunen: string | null;
}

export interface CeviriSayfasi {
  toplam: number;
  satirlar: CeviriSatiri[];
}

export interface CeviriSozlukSatiri {
  adEn: string;
  adTr: string | null;
  /** Bu ad şu an veride geçiyor mu? Geçmiyorsa eski/artık bir kayıt. */
  kullaniliyor: boolean;
}

// ---- TELESKOR — Sohbet moderasyonu ----

/**
 * Bekleyen bir sohbet şikayeti + şikayet edilen mesajın gövdesi.
 *
 * <p>Alan adları ham SQL sütunları: uç satırı olduğu gibi döndürüyor.
 * AYNI MESAJ birden çok satırda görünebilir — her satır bir ŞİKAYET.
 */
/** Maçın künyesi (motordan; motor yoksa alan hiç gelmez). */
export interface TeleskorSohbetMacKunye {
  ev?: string;
  dep?: string;
  evSkor?: number;
  depSkor?: number;
  durum?: string;
  lig?: string;
  ligLogo?: string;
  baslama?: string;
}

export interface TeleskorSohbetMacSatiri {
  macId: number;
  mesaj: number;
  ilkMesaj: string;
  sonMesaj: string;
  bekleyenSikayet: number;
  mac?: TeleskorSohbetMacKunye;
}

export interface TeleskorSohbetMacListesi {
  maclar: TeleskorSohbetMacSatiri[];
  sonraki?: { once: string; onceMac: number };
  ozetGuncellendi?: string;
}

export interface TeleskorSohbetMesaji {
  id: number;
  macId: number;
  metin: string;
  yazildi: string;
  silindi?: string;
  bekleyenSikayet: number;
  toplamSikayet: number;
  yazar: { id: number; kullaniciAdi?: string; avatar?: string; durum?: string; susturmaBitis?: string };
}

export interface TeleskorSohbetMesajSayfasi {
  mesajlar: TeleskorSohbetMesaji[];
  sonrakiOncesi?: number;
  ozet?: { gorunen: number; silinen: number; yazar: number };
  mac?: TeleskorSohbetMacKunye;
  /** Üye görünümünde: mesajların geçtiği maçların künyeleri (kimlik → künye). */
  maclar?: Record<string, TeleskorSohbetMacKunye>;
}

export interface TeleskorSohbetSikayeti {
  sikayet_id: number;
  reason: string | null;
  created_at: string;
  reporter_id: number;
  mesaj_id: number;
  match_id: number;
  body: string;
  yazar_id: number;
  yazar: string | null;
}

/**
 * SOSYAL AKIŞ ŞİKAYETİ — gönderi ya da yorum.
 *
 * `yorum_id` DOLUYSA hedef yorum, BOŞSA gönderinin kendisi. Gönderi
 * alanları her iki durumda da dolu geliyor: yönetici bir yorumu tek
 * başına değil, cevap verdiği tahminle birlikte görmek zorunda —
 * "salak" yazan bir yorumun hedefi gönderinin içeriği olabilir.
 */
/** Gönderi eki — akış kartındakiyle aynı sözleşme. */
export interface TeleskorGonderiMedyasi {
  /** `FOTO` ya da `VIDEO`. */
  tur: string;
  /** Listede gösterilecek görsel; videoda KAPAK KARESİ. */
  kucuk?: string;
  buyuk?: string;
  /** Oynatılacak mp4 — yalnız videoda. */
  video?: string;
  /** Video süresi (saniye). */
  saniye?: number;
  genislik?: number;
  yukseklik?: number;
}

export interface TeleskorAkisSikayeti {
  sikayet_id: number;
  sebep: string | null;
  created_at: string;
  sikayet_eden: number;

  /** Haberin yorumunda (sunucu V126) gönderi yok, `haber_id` dolu. */
  gonderi_id: number | null;
  /** null = hedef gönderinin kendisi */
  yorum_id: number | null;
  /** Yorumun altında durduğu haber (sunucu V126); eski sunucuda alan yok. */
  haber_id?: number | null;
  haber_baslik?: string | null;
  haber_slug?: string | null;

  /**
   * Gönderinin maçı — DÜZ GÖNDERİDE null (sunucu V41).
   *
   * Tip `number` bırakılsaydı TypeScript "her zaman var" derdi ve
   * ekran koşulsuz basardı: maçsız gönderilerde "maç #null" görünürdü.
   */
  mac_id: number | null;
  /**
   * Tahminin okunabilir hâli — "MS 1" ya da kombinede "MS 1 & KG VAR".
   *
   * Sunucu tek sütun gönderiyor: ayaklar ayrı ayrı taşınsaydı panel
   * onları birleştirmek zorunda kalır ve ayıraç uygulamadakinden farklı
   * olabilirdi. Yorum gönderisinde BOŞ.
   */
  tahmin: string | null;
  gonderi_metni: string | null;
  /**
   * Gönderiye iliştirilmiş fotoğraf/video — MODERASYON İÇİN ŞART.
   *
   * Şikayetlerin çoğu görsel hakkında olacak ("uygunsuz fotoğraf") ve
   * metin sütunu o şikayeti hiç açıklamıyor. Yönetici neye baktığını
   * görmeden karar veremez; metnin bu listede olma gerekçesinin
   * aynısı.
   *
   * Adresler TAM: sunucu depo anahtarını değil CDN adresini gönderiyor,
   * yani panelin ikinci bir kopya adres taşıması gerekmiyor.
   */
  medya: TeleskorGonderiMedyasi[] | null;
  /** Dolu = gönderi zaten moderasyonla kaldırılmış. */
  gonderi_silindi: string | null;
  gonderi_yazari: string | null;
  /**
   * HASSAS İÇERİK (V91) — iki ayrı işaret: yazarın kendi işareti ve
   * yöneticinin. Panel yalnız YÖNETİCİ işaretini değiştirebilir; yazarın
   * işareti gösterilir ama kaldırılamaz. Eski sunucu alanı göndermezse
   * `undefined` (düğme yine "işaretle" der).
   */
  hassas_yazar?: boolean;
  hassas_moderasyon?: boolean;

  yorum_metni: string | null;
  yorum_silindi: string | null;
  yorum_yazari: string | null;
}

// ---- TELESKOR — Denetim kaydı ----

export interface DenetimSatiri {
  id: number;
  occurredAt: string;
  event: string;
  outcome: string;
  /** İşlemin KONUSU olan kullanıcı. */
  userId: number | null;
  /** İşlemi YAPAN yönetici (varsa). */
  actorUserId: number | null;
  subject: string | null;
  ipAddress: string | null;
  country: string | null;
  userAgent: string | null;
  requestId: string | null;
  detail: string | null;
  /** Hedef hesabın kullanıcı adı (okuma anında; eski sunucuda yok). */
  userName?: string | null;
  /** Yapan yöneticinin kullanıcı adı. */
  actorName?: string | null;
}

export interface DenetimSayfasi {
  content: DenetimSatiri[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  hasNext: boolean;
}

export interface DenetimZinciri {
  /** false = kayıtlar sonradan değiştirilmiş. */
  intact: boolean;
  checkedEntries: number;
  totalEverWritten: number;
  firstCheckedId: number | null;
  problems: string[];
  verifiedAt: string;
}

// ---- TELESKOR — Sistem sağlığı ----

export interface MotorDurumu {
  /** SAĞLIKLI | DEVRE KESİK | ULAŞILAMIYOR | TANIMSIZ */
  durum: string;
  tanimli: boolean;
  adres: string | null;
  ulasilabilir: boolean;
  yanitMs: number;
  hata: string | null;
  devreKesik: boolean;
  ustUsteHata: number;
  devreAcikKalmaSaniye: number;
}

export interface MotorUcSatiri {
  path: string;
  calls: number;
  failures: number;
  /** 404 "kayıt yok" — arıza değil (api-1, 17 Eylül); eski sunucuda gelmez. */
  notFound?: number;
  cacheHits: number;
  staleServed: number;
  shortCircuited: number;
  avgMillis: number;
  maxMillis: number;
}

export interface MotorKullanimi {
  uclar: MotorUcSatiri[];
  toplamIstek: number;
  /**
   * Önbellekten karşılanan istek sayısı.
   *
   * ADI SUNUCUNUNKİYLE BİREBİR OLMAK ZORUNDA. Burada bir süre
   * `toplamOnbellekIsabeti` yazıyordu; sunucu o alanı hiç göndermiyor
   * (`UsageReport.onbellektenKarsilanan`), yani değer `undefined` kalıyor
   * ve React onu SESSİZCE hiç çizmiyordu — ekranda "331282 istek ·
   * önbellekten" yazıyor, aradaki sayı yok. Hiçbir yerde hata patlamıyor.
   */
  onbellektenKarsilanan: number;
  /**
   * Önbellek isabet oranı (%).
   *
   * DÜŞÜK OLMASI TEK BAŞINA ARIZA DEĞİL — bkz. `onbellekCalisiyor`.
   * Her maç ayrı bir anahtar; yüzlerce maç izlenirken TOPLAM trafik
   * yükselse de ANAHTAR BAŞINA düşük kalıyor, yani ıska olağan.
   */
  onbellekIsabetOrani: number;
  olcumSaniye: number;
  /**
   * Redis'e ulaşılabiliyor mu — **"önbellek çalışmıyor" demenin tek
   * geçerli ölçütü.**
   *
   * Panel bunu eskiden isabet oranından ÇIKARIYORDU ("trafik yüksek ama
   * isabet düşükse Redis ölmüş olabilir") ve çıkarım yanlıştı: Redis ölü
   * olsaydı hiçbir isabet olamazdı, oysa aynı ekranın kendi tablosunda
   * 773 ve 548 isabet duruyordu.
   *
   * Eski sunucu sürümünde gelmiyor → `undefined`. O durumda alarm
   * ÇALMIYOR (aşağıdaki kullanım yerine bak): bilinmeyen bir durumu
   * "arızalı" saymak, düzeltmeye çalıştığımız yanlış alarmın aynısı olurdu.
   */
  onbellekCalisiyor?: boolean;
  /** Son Redis hatasının anı (ISO). Hiç hata olmadıysa gelmiyor. */
  sonHata?: string | null;
  /** Açılıştan beri kaç Redis hatası — tek tük mü, sürekli mi. */
  hataSayisi?: number;
}

export interface DbYukSatiri {
  operation: string;
  /** KULLANICI | SISTEM */
  source: string;
  executions: number;
  totalQueries: number;
  averageQueries: number;
  minQueries: number;
  maxQueries: number;
  averageMillis: number;
  /**
   * TOPLU YAZIM (batch) sayısı — N+1 teşhisinin ayırt edici alanı.
   *
   * 33 gidiş-dönüş ya bir döngüdür ya da bir toplu yazım. Bilyoner
   * bülteni ~16 bin oran satırını 500'lük partilerle yazıyor ve tek
   * çalışmada 33 gidiş-dönüş yapıyor — bu bir N+1 DEĞİL. Alarm yalnız
   * TEKİL gidiş-dönüşlere bakmalı: `averageQueries - averageBatches`.
   *
   * Eski sunucu sürümünde gelmiyor → `undefined`, sütun boş görünür.
   */
  totalBatches?: number;
  averageBatches?: number;
}

export interface DbYukRaporu {
  userQueries: number;
  systemQueries: number;
  totalQueries: number;
  operations: DbYukSatiri[];
}

export interface SaglikOzeti {
  motorDurumu: MotorDurumu | null;
  motorKullanimi: MotorKullanimi | null;
  dbYuk: DbYukRaporu | null;
}

/**
 * YAYIN TANISI — "şalteri açtım ama düğme çıkmadı" sorusunun cevabı.
 *
 * Uygulamadaki yayın düğmesinin çıkmaması için BEŞ ayrı sebep var ve
 * beşi de istemciye aynı sessiz 404 olarak görünüyor (bu doğru: üçünde
 * de düğme çizilmemeli). Bu uç aynı karar yolundan geçip hangi kapının
 * kapandığını Türkçe söylüyor.
 *
 * `VIDEO_TOKEN`'ın DEĞERİ dönmüyor, yalnız dolu mu bilgisi.
 */
export interface YayinTanisi {
  salterAcik: boolean;
  sablonVar: boolean;
  tokenVar: boolean;
  dogrulamaKurulu: boolean;
  /**
   * `?mac=` verilmediyse alan HİÇ GELMİYOR (null değil, yok) — ölçüldü.
   *
   * Sunucu boş alanları yanıta koymuyor, yani `macId === null`
   * karşılaştırması burada ASLA doğru olmaz ve "Maç #undefined" gibi bir
   * rozet çizilirdi. Karşılaştırma `== null` ile yapılıyor: hem `null`
   * hem `undefined` "maç verilmedi" demek.
   */
  macId?: number | null;
  yayinVar: boolean;
  aciklama: string;
}

// ---- TELESKOR — Sözleşme metinleri ----

export interface SozlesmeMetni {
  /** TERMS | PRIVACY | KVKK_NOTICE | MARKETING */
  type: string;
  displayName: string;
  version: string;
  url: string;
  /** Ticari ileti izni ZORUNLU olamaz (6563) — sunucu reddeder. */
  mandatory: boolean;
  effectiveFrom: string;
}

// ---- TELESKOR — Motor operasyonu ----

/**
 * Bir senkron kaynağının kontrol noktası.
 *
 * <p>{@code nextRunAt} VERİTABANINDA duruyor — motor yeniden başlasa da
 * sıradaki çalışma zamanı değişmiyor. {@code errorStreak} 3'ü aşarsa
 * müdahale gerekiyor.
 */
export interface SenkronSatiri {
  resource: string;
  /** PAGE | TIME | FULL */
  mode: string;
  page: number;
  cursorTime: number | null;
  lastRunAt: string | null;
  lastSuccessAt: string | null;
  nextRunAt: string | null;
  running: boolean;
  leaseOwner: string | null;
  lastCount: number;
  totalCount: number;
  runCount: number;
  lastDurationMs: number | null;
  bootstrapped: boolean;
  lastError: string | null;
  errorStreak: number;
  /** SAĞLIKLI | ÇALIŞIYOR | HATALI | KAPALI | … (motor üretiyor) */
  durum: string;
}

export interface SenkronPlanSatiri {
  kaynak: string;
  sira: number;
  /** ISO-8601 süre: P1D = günde bir, PT2M = iki dakikada bir */
  aralik: string;
  onKosul: string[];
  /** Sağlayıcı belgesinin önerdiği sıklık — sapma varsa göze çarpsın diye */
  not: string | null;
  gecikemez: boolean;
  gecikmeyeDuyarli: boolean;
}

export interface KotaUcu {
  path: string;
  source: string;
  calls: number;
  failures: number;
  avgMillis: number;
  maxMillis: number;
  records: number;
  errorCodes: Record<string, number>;
}

export interface KotaRaporu {
  endpoints: KotaUcu[];
  totalCalls: number;
  elapsedSeconds: number;
  usedThisMinute: number;
  limitPerMinute: number;
}

export interface MotorVeritabani {
  baglantiVar: boolean;
  ad: string | null;
  url: string | null;
  kullanici: string | null;
  surum: string | null;
  hata: string | null;
}

export interface MotorServis {
  calisiyor: boolean;
  yanit: string | null;
  hata: string | null;
}

/**
 * Canlı verinin hangi kanaldan geldiği.
 *
 * <p>Ölçüt <b>"bağlı mı" değil "veri geliyor mu"</b>: broker bağlantıyı
 * açık tutup hiçbir şey yayınlamayabilir (yanlış konu, iptal edilmiş
 * abonelik) ve o durumda ekran "bağlı" derken canlı skor sessizce durur.
 */
export interface MotorCanliKanal {
  mqttAcik: boolean;
  adres: string | null;
  konuTanimli: boolean;
  bagli: boolean;
  veriAkiyor: boolean;
  /** MQTT | yoklama */
  aktifKanal: string | null;
  baglantiZamani: string | null;
  sonMesaj: string | null;
  mesajSayisi: number;
  yazilanBolum: number;
  sonHata: string | null;
  basketbol: {
    konuTanimli: boolean;
    bagli: boolean;
    veriAkiyor: boolean;
    aktifKanal: string | null;
    sonMesaj: string | null;
    mesajSayisi: number;
    yazilanBolum: number;
    sonHata: string | null;
  } | null;
}

export interface MotorSaglayici {
  tabanAdres: string | null;
  /** Şifre asla dönmüyor — yalnız tanımlı olup olmadığı */
  kimlikTanimli: boolean;
  senkronAcik: boolean;
  dakikalikTavan: number;
}

export interface MotorKota {
  buDakika: number;
  tavan: number;
  toplamIstek: number;
  olcumSaniye: number;
}

export interface MotorDurumRaporu {
  zaman: string;
  veritabani: MotorVeritabani;
  /** Tablo → satır sayısı. -1 = tablo yok. */
  tabloSatirlari: Record<string, number>;
  redis: MotorServis;
  saglayici: MotorSaglayici;
  canliKanal: MotorCanliKanal;
  kota: MotorKota;
}

/** Motor özeti — dördü paralel çekiliyor, biri düşerse diğerleri gösteriliyor. */
export interface MotorOzeti {
  durum: MotorDurumRaporu | null;
  senkron: SenkronSatiri[] | null;
  plan: Record<string, SenkronPlanSatiri> | null;
  kota: KotaRaporu | null;
}

export interface SenkronSonucu {
  kaynak: string;
  basarili: boolean;
  kayit: number;
  sureMs: number;
  hata: string | null;
}

export interface TabloOrnegi {
  tablo: string;
  sutunlar: string[];
  satirlar: Record<string, unknown>[];
}

/** Kimlik arama — iki yön de aynı biçimde dönüyor. */
export interface KimlikSonucu {
  [k: string]: unknown;
}

export interface ArsivDosyasi {
  ad: string;
  tur: string;
  anlik_gorunt: string | null;
  kayit_okunan: number | null;
  bolum_yazilan: number | null;
  atlanan_mac: number | null;
  bilinmeyen_mac: number | null;
  basladi_at: string | null;
  bitti_at: string | null;
  son_hata: string | null;
}

export interface ArsivDurumu {
  calisiyor: boolean;
  ozet: Record<string, number>;
  dosyalar: ArsivDosyasi[];
}

/**
 * DESTEK TALEBİ — uygulamadaki "Bize Ulaşın" yazışmasının künyesi.
 *
 * Teleskor mesajları artık ScoresTV'nin iletişim kutusuna DÜŞMÜYOR
 * (Serhat'ın kararı, 3 Eylül): yazışma teleskor-backend'de yaşıyor ve
 * buradan yazılan cevabı kullanıcı UYGULAMADAN okuyor. Eskiden paneldeki
 * "Yanıtla" düğmesi bir `mailto:` bağlantısıydı; cevap hiçbir yerde
 * saklanmıyordu.
 */
export interface TeleskorDestekTalebi {
  id: number;
  konu: string;
  /** ACIK | CEVAPLANDI | KAPALI */
  durum: string;
  acilis: string;
  sonMesajAn: string;
  /** Yöneticinin okumadığı KULLANICI mesajı sayısı. */
  okunmamis: number;
  onizleme: string;
  kullaniciAdi: string | null;
  gorunenAd: string | null;
  eposta: string | null;
  /**
   * WEB ZİYARETÇİSİ (api-1 V68, 22 Eylül): iletişim formundan yazan üye
   * olmayan kişi. `gorunenAd`/`eposta` formdan, `kullaniciAdi` null,
   * cevap ona e-postayla gider (uygulaması yok, push gitmez).
   */
  misafir?: boolean;
  /**
   * Kullanıcının EN SON yazdığı cihaz (V60): IOS / ANDROID / WEB /
   * UNKNOWN ya da null (eski sunucu / bilgisiz talep). İstemci beyanı.
   */
  platform?: string | null;
  uygulamaSurumu?: string | null;
  cihazAdi?: string | null;
}

/**
 * Destek mesajına iliştirilmiş görsel ya da video (V49).
 *
 * Gönderi akışıyla AYNI hattan geçtiği için alanlar da aynı:
 * `kucuk` videoda KAPAK KARESİ, `video` yalnız videoda dolu. CDN
 * tabanı tanımsızsa (local) adresler HİÇ gelmiyor — uydurma bir adres
 * kırık resim ikonu gösterirdi.
 */
export interface TeleskorDestekEki {
  /** FOTO | VIDEO */
  tur: string;
  kucuk?: string;
  buyuk?: string;
  video?: string;
  genislik?: number | null;
  yukseklik?: number | null;
  saniye?: number | null;
}

export interface TeleskorDestekMesaji {
  id: number;
  /** KULLANICI | ADMIN */
  yazan: string;
  metin: string;
  an: string;
  /** Cevabı yazan yöneticinin görünen adı; boş olabilir. */
  adminAd: string | null;
  /** Ekler — boş dizi olabilir. */
  medya?: TeleskorDestekEki[];
}

export interface TeleskorDestekYazismasi {
  /** Web ziyaretçisi (api-1 V68): cevap e-postayla gider. */
  misafir?: boolean;
  id: number;
  konu: string;
  durum: string;
  kullaniciAdi?: string | null;
  gorunenAd?: string | null;
  eposta?: string | null;
  /** Cihaz bilgisi — liste satırıyla aynı üç alan (V60). */
  platform?: string | null;
  uygulamaSurumu?: string | null;
  cihazAdi?: string | null;
  mesajlar: TeleskorDestekMesaji[];
}

// ---- TELESKOR — Duyurular ----

/**
 * DUYURU  : hizmet bilgilendirmesi (bakım, arıza, yeni özellik).
 *           Genel yayın konusuna gider; uygulamayı kurmuş HERKES alır.
 * KAMPANYA: ticari ileti. YALNIZ açık rıza verenlere gider (6563) ve
 *           hedef kitle SEÇİLEMEZ — sunucu belirliyor.
 */
export type DuyuruTuru = "DUYURU" | "KAMPANYA";

/**
 * PLATFORM (V93, 1 Aralık 2026): boş = herkese; IOS / ANDROID = yalnız o
 * platformun cihazlarına. Kitleyi yalnız DARALTIR — kampanya yine yalnız
 * rıza verenlere gider. Platformlu duyuru konuya değil cihaz cihaz gider,
 * o yüzden sayısı kesin.
 */
export type DuyuruPlatform = "IOS" | "ANDROID";

export interface DuyuruOnizleme {
  tur: DuyuruTuru;
  ticari: boolean;
  /** Bildirim servisi kapalıysa gönderim ucu 503 döner. */
  fcmHazir: boolean;
  /**
   * Kaç kişiye gideceği. KAMPANYA'da kesin sayı; DUYURU'da alan HİÇ
   * GELMEZ (sunucu boş alanları yanıta koymuyor — ölçüldü): FCM konuya
   * kaç cihazın abone olduğunu söylemiyor ve tahmin yazılmıyor.
   */
  kitle?: number | null;
  aciklama: string;
  /** Seçilen platform; herkese ise gelmez. */
  platform?: DuyuruPlatform | null;
}

export interface DuyuruKaydi {
  id: number;
  tur: DuyuruTuru;
  baslik: string;
  metin: string;
  hedefYol: string | null;
  /** V93: herkese gönderilmişse gelmez (eski kayıtların hepsi). */
  platform?: DuyuruPlatform | null;
  /** GONDERILIYOR | TAMAM | HATA */
  durum: string;
  /** Konu yayınında bilinmiyor → gelmez. */
  hedefSayisi?: number | null;
  basarili: number;
  basarisiz: number;
  hata: string | null;
  gonderen: string | null;
  an: string;
  bittiAn: string | null;
}

export interface DuyuruIstegi {
  tur: DuyuruTuru;
  baslik: string;
  metin: string;
  hedefYol?: string;
  /** Boş = herkese. */
  platform?: DuyuruPlatform;
}

/**
 * ÖNE ÇIKAN LİG — anasayfanın üst bloğundaki bir satır.
 *
 * <p>NULL ALANLAR YANITTA HİÇ GELMİYOR (Jackson boş alanları atıyor), o
 * yüzden hepsi isteğe bağlı ve `!= null` ile karşılaştırılıyor. Aynı
 * tuzağa yayın tanısında bir kez düşüldü: `x !== null` her zaman doğru
 * çıkıyordu ve ekranda `#undefined` görünecekti.
 *
 * @property ligId  motorun iç kimliği; **yoksa lig motorda çözülemedi**
 *                  (yanlış sağlayıcı kimliği ya da motor kapalı) ve
 *                  anasayfada o kart hiç çıkmıyor
 * @property adNotu panelde kimliğin yanında duran not — ekrandaki ad
 *                  motorun katalogundan geliyor, buradan DEĞİL
 */
export interface OneCikanLig {
  sira: number;
  saglayiciId: string;
  ligId?: number | null;
  ad?: string | null;
  logo?: string | null;
  ulke?: string | null;
  ulkeBayrak?: string | null;
  adNotu?: string | null;
}

/**
 * @property kaynak "PANEL" = liste veritabanından; "AYAR" = tablo boş ve
 *                  api-1'in `.env` listesi geçerli. Ekranda açıkça
 *                  yazıyor — "kaydettim ama değişmedi" sorusunun ilk
 *                  cevabı bu.
 * @property cozulen `toplam`dan azsa listede motorda karşılığı olmayan
 *                  bir sağlayıcı kimliği var
 */
export interface OneCikanLigYaniti {
  spor: string;
  kaynak: string;
  toplam: number;
  cozulen: number;
  ligler: OneCikanLig[];
}

/**
 * Arama sonucu.
 *
 * @property saglayiciId **yoksa bu satır listeye eklenemez**: motorda o
 *                  ligin sağlayıcı eşlemesi yok ve saklanacak kalıcı bir
 *                  kimlik üretilemiyor. Ekran satırı gösteriyor ama
 *                  düğmeyi kapatıyor — gizlenseydi "aradım, çıkmadı"
 *                  denirdi.
 */
export interface OneCikanLigAramaSatiri {
  ligId: number;
  saglayiciId?: string | null;
  ad?: string | null;
  logo?: string | null;
  ulke?: string | null;
  ulkeBayrak?: string | null;
}

/**
 * MAÇ ÖZETİ — yöneticinin maç sonunda eklediği video (Teleskor V55).
 *
 * <p>`embedUrl` sunucunun ÇEVİRDİĞİ hazır gömme adresi: yönetici
 * `youtube.com/watch?v=…` yapıştırsa da burada `…/embed/…` görünüyor.
 * Panel adresi kendi kurmuyor; kural tek yerde (sunucuda) yaşıyor.
 */
export interface TeleskorMacOzeti {
  macId: number;
  baslik: string | null;
  embedUrl: string;
  saglayici: string;
  yayinda: boolean;
  adminId: number | null;
  olusturuldu: string;
  guncellendi: string;
}

/** Taraftar Nabzı videosu (V62/V63): üretilen mp4 ve kaynağı. */
export interface TeleskorNabizVideosu {
  macId: number;
  adres: string;
  baslik: string | null;
  kaynak: "OTOMATIK" | "ELLE";
  /** Panelden geri çekildiyse false — uygulama görmez (V65). */
  yayinda: boolean;
  guncellendi: string;
}

/** Sunucudaki özet videosu üretiminin durumu (15 Eylül 2026). */
export interface TeleskorOzetUretim {
  macId: number;
  durum: "KUYRUKTA" | "URETILIYOR" | "BITTI" | "HATA";
  /** üretiliyorken adım: veri / render / yukleme / kayit */
  asama: string | null;
  mesaj: string | null;
  baslangic: string;
  bitis: string | null;
  adres: string | null;
  sureSn: number | null;
}

/** Panelden yönetilen bir ürün anahtarı (V67 kataloğu). */
export interface UygulamaAyari {
  anahtar: string;
  tur: "BOOL" | "INT" | "TEXT";
  grup: string;
  etiket: string;
  aciklama: string;
  /** O anki geçerli değer (metin; tür `tur`). */
  deger: string;
  /** Satır yokken geçerli değer — çoğu api-1'in .env'inden. */
  varsayilan: string;
  kaynak: "PANEL" | "VARSAYILAN";
  guncellendi: string | null;
  guncelleyen: number | null;
  enAz: number | null;
  enCok: number | null;
  /** Yalnız bu değerler geçerliyse liste (açılır liste çizilir); serbest metinde yok (V97). */
  secenekler?: string[] | null;
}

export interface UygulamaAyariIstegi {
  deger: string;
  reason: string;
}

export interface OneCikanLigIstegi {
  spor: string;
  ligler: { saglayiciId: string; adNotu?: string | null }[];
  reason: string;
}

/**
 * SÜRÜM NOTU — "Neler değişti" metni (V54).
 *
 * <p>Kullanıcı bunu uygulamadaki Gelen Kutusu'nda duyurularla aynı
 * listede okuyor. Duyurudan farkı: bu bir BELGE, gönderim değil —
 * düzeltilebiliyor ve silinebiliyor.
 */
export interface SurumNotu {
  id: number;
  /** Ekranda görünen etiket: "1.0.72". */
  surum: string;
  baslik: string;
  metin: string;
  /** SurumKodu.coz() çıktısı — sıralanabilir sayı. */
  minSurumKod: number;
  yayinAt: string;
  /** İleri tarihli notlarda false: yazıldı ama kullanıcıya henüz gitmedi. */
  yayinda: boolean;
  medya: TeleskorDestekEki[];
}

export interface SurumNotuIstegi {
  surum: string;
  baslik: string;
  metin: string;
  /** Boş bırakılırsa `surum` kullanılıyor. */
  minSurum?: string;
  /** ISO-8601; boşsa şimdi. */
  yayinAt?: string;
  medyaIdler?: number[];
}

// ---------------------------------------------------------------------------
// VERİ DÜZELTME MASASI — alan yamaları (motor V96)
//
// Çeviri masası ADI düzeltiyor; bu masa ALANLARI: stadyum kapasitesi, şehir,
// oyuncunun mevkisi/doğum tarihi/boyu, takımın stadı. Senkron yamalı alanın
// üstüne yazamıyor (veritabanı tetikleyicisi).
// ---------------------------------------------------------------------------

export interface VeriAlani {
  tur: "VENUE" | "TEAM" | "PLAYER" | "COMPETITION";
  alan: string;
  etiket: string;
  tip: "metin" | "tamsayi" | "tarih" | "referans" | "gorsel" | "renk";
  referansTur?: string | null;
  /** Eksik raporunda sayılsın mı (web sitesi olmayan alt lig takımı eksiklik değil). */
  eksikSayilir: boolean;
}

/** Ligin bir takımı ve eksikleri — "neyi doldurmam gerekiyor" satırı. */
export interface TakimEksigi {
  takimId: number;
  takim: string;
  venueId?: number | null;
  stadyum?: string | null;
  kapasiteVar: boolean;
  sehirVar: boolean;
  oyuncu: number;
  mevkiEksik: number;
  dogumEksik: number;
  boyEksik: number;
  /** Mevkisi DE doğumu DE boyu olmayan oyuncu: "içinde hiç veri yok" kayıtlar. */
  bosOyuncu: number;
  /**
   * Kullanıcının KADRO SEKMESİNDE göreceği listenin kaynağı.
   *
   * - `SAGLAYICI` — sağlayıcının kendi kadrosu (`team_squad`), dokunulmuyor.
   * - `MAC_KADROLARI` — sağlayıcı bu takımı hiç göndermedi, motor kadroyu
   *   son 120 günün maç kadrolarından türetti.
   * - `YOK` — ikisi de yok; **kadro sekmesi bomboş açılıyor**, elle
   *   doldurulacak takım budur.
   *
   * Metin olarak taşınıyor (birlik değil): sunucu yeni bir değer eklerse
   * eski panel onu tanımaz ama listeyi de düşürmez.
   */
  kadroKaynak: "SAGLAYICI" | "MAC_KADROLARI" | "YOK" | string;
  /** O listenin kaç kişi olduğu (26 Eylül'den beri `oyuncu` ile aynı sayı: ikisi de kadro sekmesi). */
  kadro: number;
  /** Türetmede kaç maçın kadrosu birleştirildi; türetme yoksa 0. */
  turetmeMac: number;
}

export interface VeriOyuncusu {
  id: number;
  ad: string;
  mevki?: string | null;
  dogum?: string | null;
  boy?: number | null;
  yamali: boolean;
  eksik: number;
  /**
   * Uygulamanın kadro sekmesindeki kaynağı (26 Eylül'den beri liste o sekmeyle
   * birebir): `SAGLAYICI` listede · `MAC` maç kadrolarından eklendi · `ELLE`
   * Kadro Masası'ndan eklendi. Eski motor göndermez.
   */
  geldigi?: "SAGLAYICI" | "MAC" | "ELLE" | string | null;
  /** Kadro sekmesindeki forma numarası. */
  forma?: string | null;
}

// NOT: motorun yanıtında NULL alanlar HİÇ GÖNDERİLMİYOR (global NON_NULL).
// Bu yüzden aşağıdakiler `| null` değil OPSİYONEL: `yama !== null` biçiminde
// bir kontrol `undefined` için true döner ve yaması olmayan alanda "yamalı"
// işareti çıkardı. Ölçüldü — uçtan uca denemede yakalandı.
export interface VeriAlanDurumu {
  alan: string;
  etiket: string;
  tip: "metin" | "tamsayi" | "tarih" | "referans" | "gorsel" | "renk";
  referansTur?: string | null;
  /** Ana tablodaki şu anki değer (yama varsa yamanın uygulanmış hâli). */
  deger?: string | null;
  /** Elle girdiğimiz yama; senkron buna ASLA dokunmuyor. */
  yama?: string | null;
  gerekce?: string | null;
  saglayiciSonDeger?: string | null;
  /** Yama var ama sağlayıcı artık başka bir şey gönderiyor — karar kullanıcının. */
  sapma: boolean;
  /**
   * Kodlu alanın geçerli değerleri (mevki, ayak, uyruk, para birimi). Varsa
   * alan açılır liste olarak çizilir; motor listenin dışındaki değeri reddeder.
   * Eski motor göndermez.
   */
  secenekler?: { kod: string; ad: string }[] | null;
  /** Şu anki değerin görünen adı (seçeneğin adı, takım alanında takımın adı). */
  degerAd?: string | null;
  /** Alan bu masadan düzenlenmiyor: `KADRO_MASASI` (oyuncunun takımı). */
  yonlendirme?: string | null;
  /** Alanın altına yazılacak kısa bilgi. */
  aciklama?: string | null;
}

/**
 * Stadyum seçicinin bir satırı.
 *
 * `takimSayisi` SEÇMEDEN ÖNCE görünüyor: stadyum paylaşmak olağan, ama
 * paylaşıldığını bilmeden düzenlemek karışıklık üretiyor (Serhat'ta birebir
 * yaşandı: Bodrumspor'un stadını düzeltti, Muğlaspor'unki de değişti).
 */
export interface VeriStadyumu {
  id: number;
  ad: string;
  /** `real_name` — sponsorluk değişse de sabit kalan ad. */
  ozgunAd: string | null;
  sehir: string | null;
  ulke: string | null;
  kapasite: number | null;
  yamali: boolean;
  /** Yer tutucu satır: aramada çıkmaz, yalnız `ids` ile çözülünce görünür. */
  taslak: boolean;
  /**
   * Panelden açıldı (motor V99): sağlayıcıda karşılığı yok, hiçbir senkron
   * dokunamaz. Sağlayıcı aynı stadyumu sonradan gönderirse hangisinin bizim
   * olduğunu söyleyen tek bilgi bu.
   * Eski motor sürümünde gelmiyor — bu yüzden opsiyonel.
   */
  elle?: boolean;
  takimSayisi: number;
}

/** Panelden stadyum açma isteği. */
export interface YeniStadyum {
  ad: string;
  sehir?: string | null;
  kapasite?: number | null;
  /** Spor ve ülke bu takımdan miras alınır — panele ülke seçicisi koymamak için. */
  takimId?: number | null;
  gerekce: string;
  /** Aynı adda kayıt bulunduğunda ısrar. */
  yineDeAc?: boolean;
}

export interface VeriKaydi {
  tur: "VENUE" | "TEAM" | "PLAYER" | "COMPETITION";
  id: number;
  ad: string;
  alanlar: VeriAlanDurumu[];
  /**
   * Bu STADYUMU kullanan takımlar. Yalnız VENUE türünde dolu.
   * Eski motor sürümünde hiç gelmiyor — bu yüzden opsiyonel.
   */
  paylasanTakimlar?: string[];
  /** Yalnız oyuncuda (motor V106). */
  vatandaslik?: VatandaslikDurumu;
}

/** Teknik direktör seçicinin satırı (motor V107). */
export interface VeriTeknikDirektor {
  id: number;
  ad?: string;
  foto?: string;
  ulke?: string;
  /** TD sayfasında görünen takımı. */
  takim?: string;
  /** Son 365 günde kulübesinde oturduğu son takım ve tarih. */
  sonKulube?: string;
  sonKulubeTarihi?: string;
  /** Panelden açıldı. */
  elle: boolean;
  taslak: boolean;
}

/**
 * Teknik direktör kontrol listesi satırı (motor V107): takım sayfasındaki TD ile
 * son 3 maçın kulübesi. Kulübedeki kişi her zaman gerçek TD değil — karar
 * değil kontrol listesi.
 */
export interface VeriTdUyusmazlik {
  takimId: number;
  takim: string;
  logo?: string;
  durum: "AYNI" | "FARKLI" | "TEK_MAC" | "KAYIT_BOS" | "KULUBE_YOK";
  kayitTdId?: number;
  kayitTd?: string;
  yamali: boolean;
  kulube: { tdId: number; td?: string; tarih: string }[];
}

/** Ülke seçicinin satırı (motor V106). */
export interface VeriUlkesi {
  id: number;
  ad?: string;
  bayrak?: string;
  taslak: boolean;
}

/**
 * Oyuncunun vatandaşlıkları (motor V106). `duzeltme` yoksa sağlayıcının
 * listesi geçerli; boş dizi = "hiç gösterme".
 */
export interface VatandaslikDurumu {
  saglayici: VeriUlkesi[];
  duzeltme?: VeriUlkesi[];
  gerekce?: string;
  guncelleyen?: string;
  guncellendi?: string;
  /** Düzeltme yazıldıktan sonra sağlayıcının listesi değişti. */
  sapma: boolean;
}

// ---------------------------------------------------------------------------
// KADRO MASASI (motor V105) — takım kadrosunda elle düzeltme
// ---------------------------------------------------------------------------
// Motorun yanıtında NULL alanlar HİÇ gönderilmiyor (global NON_NULL) — bu
// yüzden boş olabilen alanlar opsiyonel.

export interface KadroTakimRef {
  id: number;
  ad?: string;
  logo?: string;
}

export interface KadroTakimOzeti {
  takimId: number;
  ad: string;
  logo?: string;
  /** Sağlayıcının listesindeki oyuncu. */
  listede: number;
  /** Uygulamada/sitede kadroda görünen. */
  kalan: number;
  /** Kuralların listeden düşürdüğü (başka kulüpte oynadı, transfer…). */
  otomatikCikan: number;
  /** Listede yokken maç kadrolarından eklenen. */
  mactanEklenen: number;
  /** Kadroda görünen ama bu takımda HİÇ maça çıkmamış liste oyuncusu — asıl iş listesi. */
  hicOynamamis: number;
  elleEklenen: number;
  elleCikarilan: number;
  macSayisi: number;
  /** Kadro sekmesi dolu mu (listesiz takımda türetme eşiği). */
  gorunur: boolean;
}

/** DUZELT (motor V106): yalnız forma/mevki, kadroda görünmeye karışmaz. */
export type KadroIslem = "CIKAR" | "EKLE" | "DUZELT";

export interface KadroDuzeltme {
  id: number;
  takimId: number;
  takimAd: string;
  oyuncuId: number;
  oyuncuAd: string;
  islem: KadroIslem;
  mevki?: string;
  forma?: string;
  gerekce: string;
  olusturan?: string;
  olusturuldu: string;
  kapandi?: string;
  /** SAGLAYICI_YETISTI · GERI_ALINDI · YENISI_YAZILDI · BASKA_TAKIMA_EKLENDI */
  kapanmaNedeni?: string;
  kapatan?: string;
}

export interface KadroAdayi {
  oyuncuId: number;
  ad?: string;
  foto?: string;
  mevki?: string;
  forma?: string;
  /** SAGLAYICI (sağlayıcı listesi) · MAC (maç kadrolarından) · ELLE (Kadro Masası) */
  geldigi: "SAGLAYICI" | "MAC" | "ELLE";
  kaldi: boolean;
  /** Çıktıysa neden(ler)i — motorun kuralından, Türkçe. */
  nedenler?: string[];
  /** Kadroda ama bu takımda hiç maça çıkmamış liste oyuncusu. */
  supheli: boolean;
  buradaSon?: string;
  baskaSon?: string;
  baskaTakim?: KadroTakimRef;
  transferTarihi?: string;
  transferHedef?: string;
  transferBuraya?: boolean;
  kartTakim?: KadroTakimRef;
  duzeltme?: KadroDuzeltme;
  /** DUZELT'ten önceki mevki / forma (liste ya da maç kadrosu). Eski motor göndermez. */
  hamMevki?: string;
  hamForma?: string;
}

export interface KadroTakimKadrosu {
  takimId: number;
  ad: string;
  logo?: string;
  macSayisi: number;
  adaylar: KadroAdayi[];
  /** Adayı olmayan oyuncunun açık düzeltmesi (listeden de düşmüş vb.). */
  digerDuzeltmeler: KadroDuzeltme[];
}

export interface KadroOyuncuBulgusu {
  id: number;
  ad: string;
  foto?: string;
  mevki?: string;
  dogum?: string;
  kartTakim?: KadroTakimRef;
  /** Oyuncunun açık EKLE'si olan takım (zaten başka takıma eklenmiş uyarısı). */
  masaTakim?: KadroTakimRef;
}

export interface KadroTakimBulgusu {
  id: number;
  ad?: string;
  adEn?: string;
  logo?: string;
  ulke?: string;
}

// ---------------------------------------------------------------------------
// TELESKOR HABERLERİ (teleskor-backend V69, /api/v1/admin/haber)
// ---------------------------------------------------------------------------

export type TeleskorHaberDurum = "TASLAK" | "ZAMANLI" | "YAYINDA" | "ARSIV";
export type TeleskorHaberBildirim = "YOK" | "FAVORILER" | "HERKES";
export type TeleskorVarlikTur = "TAKIM" | "LIG" | "OYUNCU";

/** Habere bağlı takım / lig / oyuncu — motorun kimliği + kart. */
export interface TeleskorHaberVarlik {
  tur: TeleskorVarlikTur;
  id: number;
  ad?: string | null;
  logo?: string | null;
  alt?: string | null;
  spor?: string | null;
}

export interface TeleskorHaberOzeti {
  id: number;
  slug: string;
  baslik: string;
  ozet: string | null;
  kapakAnahtar: string | null;
  kapakAdres: string | null;
  durum: TeleskorHaberDurum;
  kategori: string;
  spor: "FOOTBALL" | "BASKETBALL" | null;
  sonDakika: boolean;
  oneCikan: boolean;
  slider: boolean;
  sliderSira: number;
  yayinAni: string | null;
  ilkYayinAni: string | null;
  okumaDakika: number | null;
  goruntulenme: number;
  bildirim: TeleskorHaberBildirim;
  bildirimAni: string | null;
  eskiKaynak: string | null;
  eskiId: number | null;
  guncelleme: string | null;
  guncelleyen: string | null;
  adres: string;
}

export interface TeleskorHaberDetayi extends TeleskorHaberOzeti {
  govde: string;
  kaynak: string | null;
  kaynakUrl: string | null;
  varliklar: TeleskorHaberVarlik[];
  denetim: { kim: string | null; islem: string; notu: string | null; zaman: string }[];
}

export interface TeleskorHaberListesi {
  satirlar: TeleskorHaberOzeti[];
  toplam: number;
}

/** Panelin gönderdiği haber (HaberYonetimServisi.Istek). */
export interface TeleskorHaberIstegi {
  baslik: string;
  ozet: string | null;
  govde: string;
  kapakAnahtar: string | null;
  durum: TeleskorHaberDurum;
  yayinAni: string | null;
  kategori: string;
  spor: "FOOTBALL" | "BASKETBALL" | null;
  sonDakika: boolean;
  oneCikan: boolean;
  slider: boolean;
  sliderSira: number;
  kaynak: string | null;
  kaynakUrl: string | null;
  bildirim: TeleskorHaberBildirim;
  varliklar: TeleskorHaberVarlik[];
}

// ---- Site haritası (Teleskor V72, /api/v1/admin/site-haritasi) ----

export interface SiteHaritasiTuru {
  tur: string;
  ad: string;
  aciklama: string;
  acik: boolean;
  /** Boşsa sitenin kendi değeri (sayfa türüne göre değişir). */
  oncelik?: number | null;
  siklik?: string | null;
  guncelleyen?: string | null;
  guncellendi?: string | null;
}

export interface SiteHaritasiEkAdres {
  id: number;
  yol: string;
  oncelik?: number | null;
  siklik?: string | null;
  not?: string | null;
  ekleyen?: string | null;
  eklendi?: string | null;
}

export interface SiteHaritasiHaric {
  id: number;
  kalip: string;
  /** Kalıba uyan sayfalara "dizine ekleme" başlığı da konur (V73). */
  noindex: boolean;
  not?: string | null;
  ekleyen?: string | null;
  eklendi?: string | null;
}

export interface SiteHaritasiRobots {
  id: number;
  kural: "ALLOW" | "DISALLOW";
  yol: string;
  not?: string | null;
  ekleyen?: string | null;
  eklendi?: string | null;
}

export interface SiteHaritasiAyarlari {
  turler: SiteHaritasiTuru[];
  ekAdresler: SiteHaritasiEkAdres[];
  haricler: SiteHaritasiHaric[];
  robots: SiteHaritasiRobots[];
  indexNow: { acik: boolean; kalan: number; adresTavani: number };
}

export interface SiteHaritasiGecmis {
  satirlar: { id: number; zaman: string; yapan: string | null; ayrinti: string | null }[];
  dahaVar: boolean;
}

export interface SiteHaritasiIndexNowSonucu {
  gonderilen: number;
  durum: number;
  kalan: number;
}

/** Site haritasının canlı özeti (panel sunucusu siteden ve herkese açık beslemeden okur). */
export interface SiteHaritasiOzeti {
  turler: {
    tur: string;
    dosya: number;
    /** Kayıt (lig/takım/oyuncu...) sayısı; her kaydın birden çok adresi olabilir. */
    kayit: number | null;
    /** Adres sayısı yalnız tek dosyalı türlerde (genel, haber) ve maçlarda bugün için. */
    adres: number | null;
    not?: string;
  }[];
  toplamDosya: number;
  hata?: string;
}

export interface SiteHaritasiDosyasi {
  yol: string;
  tur: "dizin" | "adresler";
  toplam: number;
  /** Süzgeçten sonra kaç tane (q verildiyse). */
  eslesen: number;
  /** Son değişiklik tarihi (lastmod) yazılı satır sayısı (bütün dosyada). */
  lastmodSayisi: number;
  satirlar: { loc: string; lastmod?: string; changefreq?: string; priority?: string }[];
  /** İstek süresi (ms). */
  sure: number;
  boyut: number;
}

export interface SiteHaritasiAdresDenetimi {
  adres: string;
  yol: string;
  zincir: { adres: string; durum: number; konum?: string | null }[];
  durum: number;
  sure: number;
  boyut: number;
  icerikTuru?: string | null;
  xRobotsTag?: string | null;
  baslik?: string | null;
  aciklama?: string | null;
  canonical?: string | null;
  metaRobots?: string | null;
  dil?: string | null;
  h1: string[];
  ogBaslik?: string | null;
  ogAciklama?: string | null;
  ogGorsel?: string | null;
  yapisalVeri: string[];
  hreflang: { dil: string; adres: string }[];
  robotsTxt: { izinli: boolean; kural?: string | null };
  hata?: string;
}

export interface SayfaMetaKaydi {
  id: number;
  yol: string;
  baslik?: string | null;
  aciklama?: string | null;
  not?: string | null;
  guncelleyen?: string | null;
  guncellendi?: string | null;
}

export interface SayfaMetaListesi {
  kayitlar: SayfaMetaKaydi[];
  toplam: number;
  dahaVar: boolean;
}

export interface AltSayfaTaramasi {
  temel: string;
  satirlar: {
    adres: string;
    yol: string;
    durum: number;
    metaRobots: string | null;
    xRobotsTag: string | null;
    baslik: string | null;
    konum: string | null;
  }[];
}

// ---------------------------------------------------------------------------
// TV KANALI DÜZELTME (motor V118) — /api/teleskor/tv
// ---------------------------------------------------------------------------

/** TV listelerinde geçen ülke; `kod` sağlayıcının adı ("Turkey"). */
export interface TvUlke {
  id: number;
  kod: string;
  ad: string;
  bayrak?: string;
  kullanim: number;
}

export interface TvTakim {
  id?: number;
  ad?: string;
  logo?: string;
}

/** Sağlayıcının bir ülke bloğu. */
export interface TvSaglayiciYayin {
  ulkeId?: number;
  kod?: string;
  ulke?: string;
  kanallar: string[];
}

export interface TvDuzeltme {
  id: number;
  macId: number;
  ulkeId: number;
  kod?: string;
  ulke?: string;
  kanal: string;
  gerekce: string;
  olusturan?: string;
  olusturuldu: string;
  kaldirildi?: string;
  kaldiran?: string;
  /**
   * Veri kaynağı aynı kanalı artık kendisi veriyor (yazımı farklı olabilir:
   * "S Sports Plus" ~ "S Sport+"). Uygulama kaydı zaten atlıyor; kaldırılabilir.
   * Yalnız liste uçlarında gelir.
   */
  kaynakVeriyor?: boolean;
  /** Kaynağın yazımı. */
  kaynakAdi?: string;
}

export interface TvMac {
  macId: number;
  baslama?: string;
  durum?: string;
  lig?: string;
  ev: TvTakim;
  dep: TvTakim;
  saglayici: TvSaglayiciYayin[];
  elle: TvDuzeltme[];
}

export interface TvDefterSatiri {
  kayit: TvDuzeltme;
  baslama?: string;
  ev: TvTakim;
  dep: TvTakim;
}

/** MAÇ YAYINLARI (Teleskor V134) — maçların YouTube canlı yayınları. */
export interface MacYayinMaci {
  id: number;
  ad: string;
  lig?: string | null;
  baslama?: string | null;
  spor?: string | null;
}

export type MacYayinHali = "BEKLIYOR" | "CANLI" | "BITTI" | "KAYIP";

export interface MacYayini {
  id: number;
  videoId: string;
  baslik: string;
  kanal?: string | null;
  kapak?: string | null;
  hal: MacYayinHali;
  karar: "ONERI" | "ONAYLI" | "KALDIRILDI";
  kaynak: "ELLE" | "KANAL";
  gomulebilir: boolean;
  turkiyede: boolean;
  planlanan?: string | null;
  basladi?: string | null;
  bitti?: string | null;
  macId?: number | null;
  macAdi?: string | null;
  lig?: string | null;
  macBaslama?: string | null;
  spor?: string | null;
}

// ---- Teleskor: Spor Toto (V136) ----

export interface TotoMaci {
  sira: number;
  /** Resmî listedeki adlar. */
  ev: string;
  dep: string;
  baslama: string;
  macId?: number | null;
  /** Bizdeki maçın adı; bağlı değilse yok. */
  macAdi?: string | null;
  elle: boolean;
  /** Ev, beraberlik, deplasman; toplamı 100. */
  ihtimal?: number[] | null;
  kaynak?: "ORAN" | "MODEL" | "ORTALAMA" | null;
  sonuc?: "1" | "0" | "2" | null;
  noter: boolean;
}

export interface TotoHaftasi {
  id: number;
  resmiId?: number | null;
  ad: string;
  kapanis: string;
  gizli: boolean;
  durum: "ACIK" | "KAPANDI" | "SONUCLANDI";
  kisi: number;
  kupon: number;
  oduller: Record<string, { kisi: number; tl: number }>;
  oneriler: { kolon: number; ihtimal: number; dogru?: number | null; odul?: number | null }[];
  maclar: TotoMaci[];
}

export interface TotoSayfasi {
  acik: boolean;
  /** Resmî siteden son başarılı okuma. */
  sonOkuma?: string | null;
  sonHata?: string | null;
  haftalar: TotoHaftasi[];
}

export interface MacYayinSayfasi {
  anahtarVar: boolean;
  acik: boolean;
  sonHata?: string | null;
  /** Uygulamanın şu an gördüğü yayınların YouTube kimlikleri. */
  uygulamada: string[];
  yayinlar: MacYayini[];
}

export interface MacYayinBakisi {
  videoId: string;
  baslik: string;
  kanal?: string | null;
  kapak?: string | null;
  hal: MacYayinHali;
  gomulebilir: boolean;
  turkiyede: boolean;
  planlanan?: string | null;
  basladi?: string | null;
  bagliMac?: string | null;
  adaylar: MacYayinMaci[];
}

/** VİDEO KANALLARI (Teleskor V131) — uygulamanın Akış › Videolar sekmesi. */
export interface VideoKanali {
  id: number;
  youtubeId: string;
  ad: string;
  kullaniciAdi?: string | null;
  logo?: string | null;
  takimId?: number | null;
  takimAdi?: string | null;
  sira: number;
  acik: boolean;
  tarandi?: string | null;
  hata?: string | null;
  gorunen: number;
  elenen: number;
  gizlenen: number;
  sonVideo?: string | null;
  /** Kısa videoları gösterilmez, yalnız maç yayını için izlenir (V134; eski sunucuda alan yok). */
  yalnizYayin?: boolean;
}

export interface VideoDurumu {
  anahtarVar: boolean;
  acik: boolean;
  uygulamada: boolean;
  bugunkuIstek: number;
  istekTavani: number;
  taramaDk: number;
  enUzunSn: number;
  saklamaGun: number;
  sonTur?: string | null;
  sonHata?: string | null;
}

export interface VideoKanalSayfasi {
  durum: VideoDurumu;
  kanallar: VideoKanali[];
}

export type VideoSuzgeci = "GORUNEN" | "ELENEN" | "GIZLENEN";

export interface VideoSatiri {
  id: string;
  sira: number;
  kanalId: number;
  kanalAdi: string;
  baslik: string;
  kapak?: string | null;
  sure?: number | null;
  enBoy?: number | null;
  izlenme?: number | null;
  zaman: string;
  elenme?: string | null;
  karar?: "GIZLE" | "GOSTER" | null;
  gorunur: boolean;
}

export interface VideoSayfasi {
  videolar: VideoSatiri[];
  devam: boolean;
}

/**
 * WİDGET SİTELERİ (Teleskor V81) — teleskor.com.tr/w/... widget'larını
 * gömen siteler. `turler` gelmezse site bütün widget türlerini kullanabilir.
 */
export interface WidgetSitesi {
  id: number;
  ad: string;
  alanlar: string[];
  kendi: boolean;
  acik: boolean;
  turler?: string[] | null;
  anahtar: string;
  not?: string | null;
  guncelleyen?: string | null;
  olusturuldu: string;
  guncellendi: string;
}

export interface WidgetSitesiSatiri {
  site: WidgetSitesi;
  son30: number;
  bugun: number;
}

export interface WidgetSitesiIstegi {
  ad: string;
  alanlar: string[];
  kendi: boolean;
  acik: boolean;
  turler: string[];
  not: string;
}

export interface WidgetKullanimi {
  gun: number;
  gunler: { gun: string; siteId: number; tur: string; sayi: number }[];
  anahtarsizAlanlar: { alan: string; sayi: number; sonGun: string }[];
  siteToplamlari: Record<string, [number, number]>;
}

// ---------------------------------------------------------------------------
// OYUNCU DÜZENLEME (motor V119) — /api/teleskor/oyuncu-duzeltme
// Oyuncu profilinin başarılar ve transferler bölümüne elle kayıt.
// ---------------------------------------------------------------------------

export interface OyuncuDuzeltmeOyuncu {
  id: number;
  ad: string;
  foto?: string;
  spor: number;
}

export interface OyuncuDuzeltmeTakim {
  id: number;
  ad?: string;
  logo?: string;
}

export interface OyuncuDuzeltmeIz {
  gerekce?: string;
  olusturan?: string;
  olusturuldu?: string;
}

export interface OyuncuOdul {
  id: number;
  ad?: string;
  adEn?: string;
  logo?: string;
  /** Panelden açılmış ödül (sağlayıcının sözlüğünde yok). */
  elle: boolean;
}

export interface OyuncuSaglayiciOdul {
  odul: OyuncuOdul;
  sezon?: string;
  takim?: OyuncuDuzeltmeTakim;
  ay?: number;
  hafta?: number;
  /** Gizlendiyse gizleme kaydı. */
  gizlemeId?: number;
}

export interface OyuncuElleOdul {
  id: number;
  odul: OyuncuOdul;
  sezon?: string;
  takim?: OyuncuDuzeltmeTakim;
  ay?: number;
  hafta?: number;
  yerineId?: number;
  kaynakVeriyor: boolean;
  iz: OyuncuDuzeltmeIz;
}

export interface OyuncuOdulDurumu {
  oyuncu: OyuncuDuzeltmeOyuncu;
  saglayici: OyuncuSaglayiciOdul[];
  elle: OyuncuElleOdul[];
}

export interface OyuncuOdulAnahtari {
  honorId: number;
  sezon?: string | null;
  takimId?: number | null;
}

export interface OyuncuOdulIstegi {
  islem: "EKLE" | "GIZLE";
  honorId?: number | null;
  yeniOdulAdi?: string | null;
  sezon?: string | null;
  takimId?: number | null;
  ay?: number | null;
  hafta?: number | null;
  yerine?: OyuncuOdulAnahtari | null;
  gerekce: string;
}

export interface OyuncuTransferTuru {
  kod: number;
  ad: string;
}

export interface OyuncuSaglayiciTransfer {
  tarih?: string;
  tur?: number;
  turAdi?: string;
  cikilan?: OyuncuDuzeltmeTakim;
  cikilanAdi?: string;
  gidilen?: OyuncuDuzeltmeTakim;
  gidilenAdi?: string;
  bedel?: number;
  bedelMetni?: string;
  gizlemeId?: number;
}

export interface OyuncuElleTransfer {
  id: number;
  /** YYYY-AA-GG */
  tarih?: string;
  tur?: number;
  turAdi?: string;
  cikilan?: OyuncuDuzeltmeTakim;
  cikilanAdi?: string;
  gidilen?: OyuncuDuzeltmeTakim;
  gidilenAdi?: string;
  bedel?: number;
  bedelMetni?: string;
  yerineId?: number;
  kaynakVeriyor: boolean;
  iz: OyuncuDuzeltmeIz;
}

export interface OyuncuTransferDurumu {
  oyuncu: OyuncuDuzeltmeOyuncu;
  saglayici: OyuncuSaglayiciTransfer[];
  elle: OyuncuElleTransfer[];
}

/** Sağlayıcı satırının anahtarı: GET'teki değerler aynen geri gönderilir. */
export interface OyuncuTransferAnahtari {
  cikilanId?: number | null;
  gidilenId?: number | null;
  cikilanAdi?: string | null;
  gidilenAdi?: string | null;
  tarih?: string | null;
}

export interface OyuncuTransferIstegi {
  islem: "EKLE" | "GIZLE";
  tarih?: string | null;
  tur?: number | null;
  cikilanId?: number | null;
  cikilanAdi?: string | null;
  gidilenId?: number | null;
  gidilenAdi?: string | null;
  bedel?: number | null;
  bedelMetni?: string | null;
  yerine?: OyuncuTransferAnahtari | null;
  gerekce: string;
}

// Oyuncu Düzenleme — sakatlık geçmişi (motor V120)

export interface OyuncuSakatlikTuru {
  kod: number;
  ad: string;
}

export interface OyuncuSakatlikSebebi {
  en: string;
  tr: string;
}

export interface OyuncuSaglayiciSakatlik {
  yil?: string;
  tur?: number;
  turAdi?: string;
  sebep?: string;
  sebepEn?: string;
  baslangic?: string;
  bitis?: string;
  kacirilanMac?: number;
  kacirilanGun?: number;
  takimlar: OyuncuDuzeltmeTakim[];
  gizlemeId?: number;
}

export interface OyuncuElleSakatlik {
  id: number;
  yil?: string;
  tur?: number;
  turAdi?: string;
  sebep?: string;
  sebepEn?: string;
  sebepMetni?: string;
  /** YYYY-AA-GG */
  baslangic?: string;
  bitis?: string;
  kacirilanMac?: number;
  kacirilanGun?: number;
  takimlar: OyuncuDuzeltmeTakim[];
  yerineId?: number;
  kaynakVeriyor: boolean;
  iz: OyuncuDuzeltmeIz;
}

export interface OyuncuSakatlikDurumu {
  oyuncu: OyuncuDuzeltmeOyuncu;
  saglayici: OyuncuSaglayiciSakatlik[];
  elle: OyuncuElleSakatlik[];
}

/** Sağlayıcı satırının anahtarı: GET'teki değerler aynen geri gönderilir. */
export interface OyuncuSakatlikAnahtari {
  yil?: string | null;
  tur?: number | null;
  sebepEn?: string | null;
  baslangic?: string | null;
  bitis?: string | null;
}

export interface OyuncuSakatlikIstegi {
  islem: "EKLE" | "GIZLE";
  yil?: string | null;
  tur?: number | null;
  sebepEn?: string | null;
  sebepMetni?: string | null;
  baslangic?: string | null;
  bitis?: string | null;
  kacirilanMac?: number | null;
  kacirilanGun?: number | null;
  takimIds?: number[];
  yerine?: OyuncuSakatlikAnahtari | null;
  gerekce: string;
}

// Oyuncu Düzenleme — sezon istatistikleri (motor V121)

export interface OyuncuSezonKalemi {
  kod: string;
  ad: string;
  grup?: string;
}

export interface OyuncuDuzeltmeLig {
  id: number;
  ad: string;
  logo?: string;
}

export interface OyuncuLigSezonu {
  id: number;
  ad: string;
  yil?: number;
}

export interface OyuncuSaglayiciSezon {
  sezonId: number;
  sezonAd?: string;
  yil?: number;
  lig?: OyuncuDuzeltmeLig;
  takim?: OyuncuDuzeltmeTakim;
  /** kalem kodu -> değer; "rating" sezon toplamı x100 */
  degerler: Record<string, number>;
  ortalamaPuan?: number;
  gizlemeId?: number;
}

export interface OyuncuElleSezon {
  id: number;
  /** Bizim sezon kaydımız; metinle girilen sezonda yok */
  sezonId?: number;
  sezonAd?: string;
  yil?: number;
  lig?: OyuncuDuzeltmeLig;
  takim?: OyuncuDuzeltmeTakim;
  takimAdi?: string;
  degerler: Record<string, number>;
  ortalamaPuan?: number;
  yerineId?: number;
  kaynakVeriyor: boolean;
  iz: OyuncuDuzeltmeIz;
}

export interface OyuncuSezonDurumu {
  oyuncu: OyuncuDuzeltmeOyuncu;
  saglayici: OyuncuSaglayiciSezon[];
  elle: OyuncuElleSezon[];
}

export interface OyuncuSezonAnahtari {
  sezonId: number;
  takimId: number;
}

export interface OyuncuSezonIstegi {
  islem: "EKLE" | "GIZLE";
  sezonId?: number | null;
  sezonAdi?: string | null;
  ligId?: number | null;
  takimId?: number | null;
  takimAdi?: string | null;
  degerler?: Record<string, number>;
  ortalamaPuan?: number | null;
  yerine?: OyuncuSezonAnahtari | null;
  gerekce: string;
}

/** Motor V122: oyuncu genel bakış metninin bir sürümü (açık sürümde `kaldirildi` yok). */
export interface OyuncuBiyografiSurumu {
  id: number;
  metin: string;
  iz: OyuncuDuzeltmeIz;
  kaldirildi?: string;
  kaldiran?: string;
}

export interface OyuncuBiyografiDurumu {
  oyuncu: OyuncuDuzeltmeOyuncu;
  guncel?: OyuncuBiyografiSurumu;
  gecmis: OyuncuBiyografiSurumu[];
}


// ---- TELE SKOR PREMIUM yönetimi (api-1 V97, /api/v1/admin/premium) ----

/** Karnenin bir kalemi: tutan / karar verilebilen. */
export interface PremiumKarneOrani {
  tuttu: number;
  toplam: number;
}

/** Bir dönemin karnesi (son 30 gün ya da tüm zamanlar); kalem yoksa karar verilen rehber yok. */
export interface PremiumKarneDonemi {
  rehber: number;
  anaTercih?: PremiumKarneOrani;
  alternatif?: PremiumKarneOrani;
  uzakDur?: PremiumKarneOrani;
  macSonucu?: PremiumKarneOrani;
  skorTahmini?: PremiumKarneOrani;
  degerli?: PremiumKarneOrani;
}

export interface PremiumEtkinAyar {
  acik: boolean;
  anahtarVar: boolean;
  erisim: "UYE" | "ABONE";
  menu: "HERKES" | "UYELER";
  ligler: number[];
  pencereSaat: number;
  tazelemeDakika: number;
  gunlukTavan: number;
  model: string;
  effort: string;
  arama: number;
  ekTalimat: string;
  cihazTavani: number;
  saatlikIstek: number;
}

export interface PremiumOzet {
  durum: {
    panelAcik: boolean;
    anahtarVar: boolean;
    gorevCalisiyor: boolean;
    kullaniciyaAcik: boolean;
    turSaniye: number;
  };
  ayarlar: PremiumEtkinAyar;
  modeller: string[];
  sayaclar: {
    aktifUye: number;
    toplamUye: number;
    yaklasan: number;
    hata: number;
    gizli: number;
    sonuclanan: number;
    oynanmadi: number;
    uretiliyor: number;
    toplamRehber: number;
    bugunUretilen: number;
    bugunHata: number;
    bugunMaliyet: number;
    son30Uretilen: number;
    son30Maliyet: number;
    toplamUretilen: number;
    toplamMaliyet: number;
    /** V99: bugün sorulan "Bu maça sor" sorusu (eski sunucuda yok). */
    bugunSoru?: number;
    /** V99: bugün üretilen devre arası + maç sonu yorumu (eski sunucuda yok). */
    bugunYorum?: number;
    /** V100: bugün hazırlanan takım dosyası (eski sunucuda yok). */
    bugunDosya?: number;
    /** V102: bugün istenen "Kuponumu yorumla" yorumu (Türkiye günü; eski sunucuda yok). */
    bugunKupon?: number;
    /**
     * V114: bugün kullanılan haftalık tadım hakkı (Türkiye günü; HATA'ya düşüp
     * iade edilen kupon tadımı sayılmaz; eski sunucuda yok).
     */
    bugunTadim?: number;
    /** V115: bugün yazılan "Ne kaçırdım?" canlı yapay zekâ özeti (Türkiye günü; eski sunucuda yok). */
    bugunCanliOzet?: number;
    /** V115: bugün yazılan maç sonu analizi (kesin biten maçlar; eski sunucuda yok). */
    bugunMacAnalizi?: number;
    /** V118: bugün yazılan transfer etki raporu (başarılı üretim, Türkiye günü; eski sunucuda yok). */
    bugunTransfer?: number;
    /** V119: bugün yazılan maç günü brifingi (başarılı üretim, Türkiye günü; eski sunucuda yok). */
    bugunBrifing?: number;
    /** V119: bugün yazılan Pazartesi bülteni (başarılı üretim, Türkiye günü; eski sunucuda yok). */
    bugunBulten?: number;
    /** V120: bugün yazılan oyuncu scout raporu (başarılı üretim, yenilemeler dâhil, Türkiye günü; eski sunucuda yok). */
    bugunOyuncuRaporu?: number;
    /**
     * 16 Aralık 2026: scout raporunda bugün ZİYARETÇİNİN açtırdığı/yenilettirdiği (Redis gün sayacı). Redis'e
     * ulaşılamazsa ya da eski sunucuda alan yok.
     */
    bugunOyuncuRaporuZiyaretci?: number;
    /**
     * V124: bugün okunan kupon fotoğrafı (modelin başarılı okuması, görselde kupon bulunmayan dâhil; hata hariç,
     * Türkiye günü). Eski sunucuda alan yok.
     */
    bugunKuponGorsel?: number;
  };
  gunluk: {
    gun: string;
    uretilen: number;
    hata: number;
    maliyet: number;
    arama: number;
    /** V99: günün maliyetinin türe göre kırılımı (eski sunucuda yok). */
    maliyetRehber?: number;
    maliyetYorum?: number;
    maliyetSoru?: number;
    /** V100: takım dosyalarının maliyeti (eski sunucuda yok). */
    maliyetDosya?: number;
    /** V102: kupon yorumlarının maliyeti (eski sunucuda yok). */
    maliyetKupon?: number;
    /** V115: canlı özet ve maç analizi maliyeti (eski sunucuda yok; `maliyet` ikisini zaten içeriyor). */
    maliyetCanliOzet?: number;
    maliyetMacAnalizi?: number;
    /** V118: transfer etki raporlarının maliyeti (eski sunucuda yok; `maliyet` bunu zaten içeriyor). */
    maliyetTransfer?: number;
    /** V119: maç günü brifingi ve Pazartesi bülteni maliyeti (eski sunucuda yok; `maliyet` ikisini zaten içeriyor). */
    maliyetBrifing?: number;
    maliyetBulten?: number;
  }[];
  karne: { son30?: PremiumKarneDonemi; tum?: PremiumKarneDonemi };
  /** Katman 4: yapay zekânın olasılığı istatistik modelinden en çok kaç puan ayrılabilir (eski sunucuda yok). */
  olasilikSiniri?: number;
}

export interface PremiumUye {
  userId: number;
  kullaniciAdi: string;
  ad: string | null;
  eposta: string | null;
  hesapDurumu: string;
  bitis: string;
  suresiz: boolean;
  kaynak: "ELLE" | "APP_STORE" | "GOOGLE_PLAY";
  notu?: string | null;
  verenId?: number | null;
  veren?: string | null;
  verildi: string;
  guncellendi: string;
  aktif: boolean;
  /** V113: panelin verdiği süre ve mağaza aboneliğinin süresi (bitis ikisinin en geçi). */
  elleBitis?: string | null;
  magazaBitis?: string | null;
}

/** Süre tam olarak biriyle: gün sayısı, bitiş günü (YYYY-AA-GG) ya da süresiz. */
export interface PremiumUyelikIstegi {
  gun?: number;
  bitis?: string;
  suresiz?: boolean;
  notu?: string;
  reason: string;
}

export interface PremiumKunye {
  mac?: string;
  lig?: { id?: number; ad?: string; logo?: string };
  ev?: { id?: number; ad?: string; logo?: string };
  dep?: { id?: number; ad?: string; logo?: string };
  hafta?: string;
  /**
   * Derin analiz (3 Ara): yalnız tek rehber ayrıntısında. Panel yalnız güç
   * dengesindeki istatistik modelini (katman 4 sınırının temeli) okur.
   */
  analiz?: { gucDengesi?: { model?: Record<string, unknown> | null; piyasa?: Record<string, unknown> | null } | null } | null;
}

export interface PremiumTercih {
  kod?: string;
  pazar?: string;
  secim?: string;
  risk?: string;
  gerekce?: string;
}

export interface PremiumRehberSonucu {
  skor?: string;
  anaTercih?: "TUTTU" | "TUTMADI";
  alternatif?: "TUTTU" | "TUTMADI";
  uzakDur?: "TUTTU" | "TUTMADI";
  macSonucu?: "TUTTU" | "TUTMADI";
  skorTahmini?: "TUTTU" | "TUTMADI";
}

export interface PremiumRehberSatiri {
  macId: number;
  ligId: number;
  baslama: string;
  kunye: PremiumKunye | null;
  durum: "BEKLIYOR" | "HAZIR" | "HATA";
  hata?: string | null;
  gizli: boolean;
  gizlendi?: string | null;
  uretimSayisi: number;
  denemeSayisi: number;
  arama?: number | null;
  sonMaliyet?: number | null;
  toplamMaliyet?: number | null;
  uretildi?: string | null;
  uretiliyor: boolean;
  kadroAciklandi: boolean;
  sonucDurumu?: "BITTI" | "OYNANMADI" | null;
  sonuc?: PremiumRehberSonucu | null;
  sonuclandi?: string | null;
  anaTercih?: PremiumTercih | null;
  /** V99: listede rehberi okuyan TEKİL kişi; ayrıntıda `{tekil, toplam}`. */
  okuma?: number | PremiumOkuma | null;
}

/** V99: rehberin okunması — tekil kişi ve toplam açılış. */
export interface PremiumOkuma {
  tekil: number;
  toplam: number;
}

/** V99: devre arası ya da maç sonu yorumu (metin rehberle aynı biçimde). */
export interface PremiumYorum {
  metin: string;
  skor?: string | null;
  zaman?: string | null;
}

export interface PremiumRehberSayfasi {
  toplam: number;
  sayfa: number;
  boyut: number;
  satirlar: PremiumRehberSatiri[];
}

export interface PremiumUretimKaydi {
  /**
   * V115: defterin türü (REHBER, DEVRE, MAC_SONU, SORU…). Rehber ayrıntısında
   * canlı özet ve maç analizi satırları yok (kendi sekmelerinde). Eski sunucuda alan yok.
   */
  tur?: string | null;
  zaman: string;
  sebep: string;
  basarili: boolean;
  model?: string | null;
  arama?: number | null;
  girdiToken?: number | null;
  ciktiToken?: number | null;
  maliyet?: number | null;
  sureMs?: number | null;
  hata?: string | null;
  isteyen?: string | null;
}

export interface PremiumRehberDetayi extends PremiumRehberSatiri {
  metin?: string | null;
  ozet?: {
    ozet?: string;
    olasiliklar?: Record<string, number>;
    skorlar?: string[];
    guven?: string;
    anaTercih?: PremiumTercih;
    alternatif?: PremiumTercih;
    uzakDur?: PremiumTercih;
    /** Katman 4: yapay zekânın olasılığı sınıra çekildiyse (yoksa alan yok). */
    olasilikSiniri?: PremiumOlasilikSiniri | null;
  } | null;
  paket?: unknown;
  girdiToken?: number | null;
  ciktiToken?: number | null;
  olusturuldu?: string | null;
  uretimler: PremiumUretimKaydi[];
  /** V99 — yalnız varsa. */
  devreYorumu?: PremiumYorum | null;
  macSonuYorumu?: PremiumYorum | null;
  okuma?: PremiumOkuma | null;
  soruSayisi?: number | null;
  /** V101: rehberin kullandığı iki takım dosyası (yoksa alan yok). */
  istihbarat?: { ev?: PremiumIstihbaratDosyasi | null; dep?: PremiumIstihbaratDosyasi | null } | null;
  /** Katman 4: sonuçlanmış rehberin pazar → kaynak → Brier'i (sonuçlanmamışsa ya da eski sunucuda yok). */
  isabet?: PremiumRehberIsabeti | null;
}

/**
 * Katman 4: rehber özetindeki sınır kaydı — `ham` yapay zekânın ilk
 * olasılıkları, `alanlar` sınırın değiştirdiği alanlar (ms1, msX, ms2,
 * ust25, kgVar), `sinir` o üretimdeki puan.
 */
export interface PremiumOlasilikSiniri {
  sinir: number;
  ham: Record<string, number>;
  alanlar?: string[];
}

/** V99: elle yeniden üretilen yorumun türü. */
export type PremiumYorumTuru = "DEVRE" | "MAC_SONU";

// ---- TELE SKOR Premium ölçümü (V99, GET /api/v1/admin/premium/olcum) ----

export interface PremiumSayac {
  tekil: number;
  toplam: number;
}

/** Huninin bir adımı; sıra sunucununki (sunucunun kendi saydığı olaylar da içinde). */
export interface PremiumHuniAdimi extends PremiumSayac {
  olay: string;
  ad: string;
}

export interface PremiumOlcumLig {
  ligId: number;
  lig: string | null;
  rehber: number;
  okunanRehber: number;
  tekilOkuyucu: number;
  okuma: number;
  maliyet: number;
  /** Okuma yoksa sunucu null ya da hiç göndermeyebilir. */
  okumaBasinaMaliyet?: number | null;
  /**
   * Dönemde maçı BAŞLAMIŞ içerikli rehber (api-1 10 Ara; eski api-1'de yok). `rehber − basladiRehber` =
   * yaklaşan maçların rehberleri — henüz okunmamaları olağan, "okunmuyor" işaretine girmez.
   */
  basladiRehber?: number | null;
  /** `basladiRehber`'den okunan (aynı sürüm; eski api-1'de yok). */
  okunanBasladi?: number | null;
}

export interface PremiumOkunmayanRehber {
  macId: number;
  mac: string | null;
  lig: string | null;
  baslama: string;
  maliyet: number;
}

export interface PremiumYorumOlcumu {
  adet: number;
  maliyet: number;
  /** Yalnız soru satırında. */
  hata?: number;
  tekilSoran?: number;
}

export interface PremiumOlcum {
  donem: { bas: string; son: string; gun: number };
  huni: PremiumHuniAdimi[];
  gunluk: { gun: string; olaylar: Record<string, PremiumSayac> }[];
  uyelik: { aktif: number; baslayan: number; biten: number };
  ligler: PremiumOlcumLig[];
  okunmayanlar: PremiumOkunmayanRehber[];
  yorumlar: {
    devre?: PremiumYorumOlcumu;
    macSonu?: PremiumYorumOlcumu;
    soru?: PremiumYorumOlcumu;
    /** V100: takım dosyaları (eski sunucuda yok). */
    dosya?: PremiumYorumOlcumu;
    /** V102: "Kuponumu yorumla" yorumları (eski sunucuda yok). */
    kupon?: PremiumYorumOlcumu;
    /** V115: "Ne kaçırdım?" canlı özeti ve maç sonu analizi (eski sunucuda yok). */
    canliOzet?: PremiumYorumOlcumu;
    macAnalizi?: PremiumYorumOlcumu;
    /** V118: transfer etki raporları (eski sunucuda yok). */
    transfer?: PremiumYorumOlcumu;
    /** V119: maç günü brifingleri ve Pazartesi bültenleri (eski sunucuda yok). */
    brifing?: PremiumYorumOlcumu;
    bulten?: PremiumYorumOlcumu;
    /** V120: oyuncu scout raporları (eski sunucuda yok). */
    oyuncu?: PremiumYorumOlcumu;
    /** V124: kupon fotoğrafı okumaları (maliyet defterden, kalıcı; eski sunucuda yok). */
    kuponGorsel?: PremiumYorumOlcumu;
    /** V137: Spor Toto kuponunu görüntüden okuma (eski sunucuda yok). */
    sporTotoGorsel?: PremiumYorumOlcumu;
  };
}

// ---- "Bu maça sor" soruları (V99, GET/DELETE /api/v1/admin/premium/sorular) ----

export interface PremiumSoru {
  id: number;
  macId: number;
  mac: string | null;
  userId: number;
  kullaniciAdi: string | null;
  soru: string;
  cevap?: string | null;
  durum: "BEKLIYOR" | "CEVAPLANDI" | "HATA" | string;
  hata?: string | null;
  maliyet?: number | null;
  zaman: string;
  cevaplandi?: string | null;
}

export interface PremiumSoruSayfasi {
  toplam: number;
  satirlar: PremiumSoru[];
}

// ---- "Kuponumu yorumla" (V102, GET/DELETE /api/v1/admin/premium/kupon-yorumlari) ----

/**
 * Kuponun bir ayağı — sayılar İSTEK ANINDA kodla hesaplanıp saklanır
 * (`KuponHesabi`); alan yoksa o bilgi yok (sunucu boş alan yazmaz).
 */
export interface PremiumKuponAyagi {
  sira: number;
  macId: number;
  /** "Ev - Dep"; motorda olmayan maçta yok. */
  mac?: string | null;
  baslama?: string | null;
  /** MS | SKOR | ALT_UST_2_5 | KG */
  pazar: string;
  secim: string;
  /** Tahminin Türkçe adı ("Ev sahibi kazanır"). */
  ad: string;
  durum: "BASLAMADI" | "CANLI" | "BITTI" | "OYNANMIYOR" | string;
  /** Normal süre skoru ("1-0"); başlamamış / oynanmayan maçta yok. */
  skor?: string | null;
  dakika?: number | null;
  /** Kodun olasılığı, yüzde. */
  olasilik?: number | null;
  /** Normal süre bittiyse. */
  sonuc?: "TUTTU" | "TUTMADI" | string | null;
  /** Marjsız piyasa olasılığı, yüzde. */
  piyasa?: number | null;
  oran?: number | null;
  oranKaynagi?: "KULLANICI" | "PIYASA" | string | null;
  /** Olasılık − piyasa, puan (yalnız başlamamış maçta, piyasa varsa). */
  fark?: number | null;
  deger?: "DEGERLI" | "SINIRDA" | "KARSILAMIYOR" | string | null;
}

export interface PremiumKuponToplami {
  olasilik?: number | null;
  piyasa?: number | null;
  oran?: number | null;
  /** 1 birim için yüzde: p × oran − 1. */
  beklenenGetiri?: number | null;
  ayak: number;
  tutan: number;
  tutmayan: number;
  oynanmayan?: number | null;
  durum: "SURUYOR" | "TUTTU" | "YATTI" | string;
}

export interface PremiumKuponHesabi {
  ayaklar: PremiumKuponAyagi[];
  toplam: PremiumKuponToplami;
  /** Karara bağlanmamış ayaklardan en düşük olasılıklı. */
  enZayif?: { sira: number; olasilik: number } | null;
  /** Aynı maçta 2+ ayak: birlikte hesaplanır, bağımsız değil. */
  ayniMac?: { macId: number; mac?: string | null; birlikte: number; ayriAyriCarpim: number }[] | null;
}

export interface PremiumKuponYorumu {
  id: number;
  userId: number;
  kullaniciAdi?: string | null;
  /** Yorum bir gönderiden istendiyse (gönderi sonradan silinirse yok). */
  gonderiId?: number | null;
  /**
   * api-1 V112 (7 Aralık 2026): kupon akışta BAŞKASININ gönderisi. Eski
   * api-1'de alan yok (hepsi kendi kuponu ya da elle kurulan).
   */
  akistan?: boolean | null;
  /** Akıştaki kuponun sahibinin kullanıcı adı (gönderi duruyorsa). */
  gonderiSahibi?: string | null;
  /**
   * api-1 V114 (9 Aralık 2026): Premium üyesi olmayan hesap haftalık TADIM
   * hakkıyla yorumlattı (günlük kupon hakkından düşmez, genel tavana sayılır).
   * Eski api-1'de alan yok.
   */
  tadim?: boolean | null;
  hesap?: PremiumKuponHesabi | null;
  yorum?: string | null;
  /** Panel işleyicinin iç durumunu da görür: ISLENIYOR. */
  durum: "BEKLIYOR" | "ISLENIYOR" | "CEVAPLANDI" | "HATA" | string;
  hata?: string | null;
  maliyet?: number | null;
  zaman: string;
  cevaplandi?: string | null;
}

/**
 * V104 koç / V106 karşılaştırma yorumlarının ve V115 canlı özetlerin ortak
 * alanları (panel defteri). Canlı özet kullanıcıya bağlı değil: `userId` yok.
 */
export interface PremiumYorumOrtak {
  id: number;
  userId?: number | null;
  kullaniciAdi?: string | null;
  yorum?: string | null;
  durum: "BEKLIYOR" | "ISLENIYOR" | "CEVAPLANDI" | "HATA" | string;
  hata?: string | null;
  maliyet?: number | null;
  zaman?: string | null;
  cevaplandi?: string | null;
}

export interface PremiumYorumDefteri<T> {
  toplam: number;
  sayfa?: number;
  boyut?: number;
  satirlar: T[];
}

/** V104: tahmin koçu yorumu; `ozet` yorum anındaki karnenin özeti, `gun` dönem (0 = tümü). */
export interface PremiumKocYorumu extends PremiumYorumOrtak {
  gun?: number | null;
  ozet?: {
    /** sonuçlanan ayak */
    ayak?: number;
    tuttu?: number;
    tutmadi?: number;
    kararsiz?: number;
    bekleyen?: number;
    isabet?: number | null;
    [k: string]: unknown;
  } | null;
}

/** V106: oyuncu karşılaştırması yorumu (sıralı ikili). */
export interface PremiumKarsilastirmaYorumu extends PremiumYorumOrtak {
  a: number;
  b: number;
  aAd?: string | null;
  bAd?: string | null;
}

/** V123: "DENEME" = ücretsiz deneme bitiyor (maçı ve takımı yok, `hedef: "premium"`); eski sunucuda yok. */
export type PremiumBildirimTuru =
  | "REHBER"
  | "KADRO"
  | "OLASILIK"
  | "MAC_ANALIZI"
  | "TRANSFER"
  | "BULTEN"
  | "LEJYONER"
  | "DENEME";

/** V105: favori takım bildirimleri defteri. */
export interface PremiumBildirimDefteri {
  durum: {
    acik: boolean;
    rehber: boolean;
    kadro: boolean;
    olasilik: boolean;
    esik: number;
    macBasina: number;
  };
  /** V115: `macAnalizi` = maç analizi bildirimini tanıyan (1.0.123+) ve açık tutan hesap (eski sunucuda yok). */
  kayitli: {
    toplam: number;
    rehber: number;
    kadro: number;
    olasilik: number;
    macAnalizi?: number;
    /** V118: "Transfer raporu hazır" bildirimini tanıyan ve açık tutan hesap (eski sunucuda yok). */
    transferRaporu?: number;
    /** V119: "Pazartesi bülteni hazır" bildirimini tanıyan (1.0.131+) ve açık tutan hesap (eski sunucuda yok). */
    bulten?: number;
    /** V121: "Lejyoner bülteni hazır" bildirimini tanıyan ve açık tutan hesap (eski sunucuda yok). */
    lejyoner?: number;
    /** V123: "Ücretsiz deneme bitiyor" bildirimini tanıyan (1.0.138+) ve açık tutan hesap (eski sunucuda yok). */
    deneme?: number;
  };
  /** V115 öncesi sunucuda MAC_ANALIZI anahtarı yok. */
  son24Saat: Partial<Record<PremiumBildirimTuru, number>>;
  son30Gun: Partial<Record<PremiumBildirimTuru, number>>;
  sayfa: number;
  boyut: number;
  bildirimler: {
    tur: PremiumBildirimTuru | string;
    macId: number;
    takimId?: number | null;
    baslik: string;
    metin?: string | null;
    zaman?: string | null;
    id?: number;
    userId?: number;
    kullaniciAdi?: string | null;
    /**
     * V118: TRANSFER satırında "trr:<rapor kimliği>"; V119: BULTEN satırında "blt:<hafta>" (haftanın Pazartesisi,
     * YYYY-AA-GG; `takimId` favori sırasıyla ilk hazır bültenin takımı); V121: LEJYONER satırında "lj:<hafta>" (`takimId`
     * millî takım). Üçünde de maç yok (`macId` 0). V123: DENEME satırında "premium" (Premium merkezi; `macId` ve `takimId` 0).
     */
    hedef?: string | null;
  }[];
}

/** V107: yarışma satırı (sıralama ya da ödenen). Panelde kapalı profil de tam künyeyle gelir. */
export interface PremiumYarismaSatiri {
  sira?: number;
  yazar: { kullaniciAdi?: string; gorunenAd?: string; avatar?: string; onayli?: boolean };
  puan: number;
  tuttu: number;
  sonuclanan: number;
  isabet?: number;
  odul?: number;
  tp?: number;
}

export interface PremiumYarismaHaftasi {
  hafta: { bas: string; bit: string };
  durum: "SURUYOR" | "BITTI" | "ODENDI" | string;
  oduller: number[];
  enAz: number;
  puanlama: { ayak: number; skor: number };
  siralama: PremiumYarismaSatiri[];
  kazananlar?: PremiumYarismaSatiri[];
  acik: boolean;
}

export interface PremiumKuponYorumSayfasi {
  toplam: number;
  sayfa?: number;
  boyut?: number;
  satirlar: PremiumKuponYorumu[];
}

// ---- Kupon fotoğrafı okumaları (V124, GET /api/v1/admin/premium/kupon-gorselleri; görsel YOK) ----

/**
 * Bir kupon fotoğrafı okuması (panel defteri). Görselin kendisi saklanmaz ve
 * hiçbir yanıtta yok; okumanın doğruluğu sayılarla izlenir. Sunucu boş alanı
 * yazmaz (bekleyen ya da zaman aşımına düşen satırda model / token yok).
 */
export interface PremiumKuponGorseli {
  id: number;
  userId: number;
  /** Hesap silinmişse yok. */
  kullaniciAdi?: string | null;
  /** Panel işleyicinin iç durumunu da görür: ISLENIYOR (kullanıcıya BEKLIYOR görünür). */
  durum: "BEKLIYOR" | "ISLENIYOR" | "HAZIR" | "HATA" | string;
  /** Yükleme anı. */
  zaman: string;
  /** HAZIR ya da HATA'ya düştüğü an. */
  islendi?: string | null;
  /** Yalnız HAZIR: modelin görselde kupon görüp görmediği (false → hak iade edilmez). */
  kupon?: boolean | null;
  /** Yalnız HAZIR: okunan ayak sayısı ve bunlardan maçı + türü eşleşen (yorumlanabilir) ayak sayısı. */
  okunanAyak?: number | null;
  hazirAyak?: number | null;
  /**
   * Ayak durumlarının sayısı (HAZIR, BELIRSIZ, BULUNAMADI, BASKETBOL, DESTEKLENMIYOR,
   * ESKI, UZAK, TEKRAR, OKUNAMADI); okunmamış satırda boş.
   */
  durumlar?: Record<string, number> | null;
  model?: string | null;
  girdiToken?: number | null;
  ciktiToken?: number | null;
  maliyet?: number | null;
  sureMs?: number | null;
  /** Kullanıcının gördüğü Türkçe sebep (HATA). */
  hata?: string | null;
  /** Yalnız panelde: son başarısız denemenin teknik sebebi (defterden). */
  teknikHata?: string | null;
  /** Geçici hatadan sonra yapılan yeniden deneme sayısı. */
  deneme?: number | null;
  /** Okumadan yazılan kupon yorumu (yorum silinirse yok). */
  yorumId?: number | null;
  yorumaDondu?: boolean | null;
}

export interface PremiumKuponGorselSayfasi {
  toplam: number;
  sayfa?: number;
  boyut?: number;
  satirlar: PremiumKuponGorseli[];
}

export interface PremiumMac {
  macId: number;
  baslama: string;
  durum: string;
  ligId: number | null;
  lig: string | null;
  ligLogo?: string | null;
  ulke?: string | null;
  ev: string | null;
  /** V100: ev sahibinin motor kimliği (takım dosyası düğmesi; eski sunucuda yok). */
  evId?: number | null;
  evLogo?: string | null;
  dep: string | null;
  /** V100: deplasmanın motor kimliği (eski sunucuda yok). */
  depId?: number | null;
  depLogo?: string | null;
  ligSecili: boolean;
  rehber?: {
    durum: "BEKLIYOR" | "HAZIR" | "HATA";
    gizli: boolean;
    sonucDurumu?: string | null;
    uretiliyor: boolean;
    uretildi?: string | null;
  } | null;
}

export interface PremiumMacListesi {
  gun: string;
  ligler: number[];
  maclar: PremiumMac[];
}

// ---- TELE SKOR Premium takım dosyaları (V100, /api/v1/admin/premium/dosyalar) ----

export type PremiumDosyaDurumu = "URETILIYOR" | "HAZIR" | "HATA";

/** Dosya ayarlarının etkin değerleri (panel ayarı, yoksa .env varsayılanı). */
export interface PremiumDosyaAyarlari {
  acik: boolean;
  model: string;
  arama: number;
  okuma: number;
  gunlukTavan: number;
  tazelikSaat: number;
  beklemeDk: number;
  uygulamada: boolean;
}

export interface PremiumDosyaSatiri {
  id: number;
  takimId: number;
  takimAdi: string | null;
  /** Türkiye günü, YYYY-AA-GG. */
  gun: string;
  durum: PremiumDosyaDurumu | string;
  ozet?: string | null;
  deneme: number;
  hata?: string | null;
  uretildi?: string | null;
  guncellendi?: string | null;
  model?: string | null;
  maliyet?: number | null;
  /** Aracın aramada / okumada gördüğü adres sayısı; yoksa kaynaklar denetlenemedi. */
  gorulenAdres?: number | null;
  bulguSayisi: number;
  gizliSayisi: number;
  soylentiSayisi: number;
  elenenSayisi: number;
  /** V101: verimizle doğrulanan bulgu sayısı (eski sunucuda yok). */
  dogrulananSayisi?: number | null;
  /** V101: verimizle çelişen ve ekibin teyit ETMEDİĞİ bulgu sayısı. */
  celiskiSayisi?: number | null;
  /** V101: ekibin teyit ettiği bulgu sayısı. */
  onaySayisi?: number | null;
  /** V101: son doğrulamanın zamanı; hiç doğrulanmadıysa null. */
  dogrulandi?: string | null;
  /** V101: son doğrulama açıklanan resmî kadroyla mı yapıldı. */
  kadroIleDogrulandi?: boolean | null;
}

export interface PremiumDosyaListesi {
  /** Dosya görevi çalışıyor mu (Claude anahtarı tanımlı). */
  calisiyor: boolean;
  ayarlar: PremiumDosyaAyarlari;
  bugun: { uretilen: number; hata: number; maliyet: number };
  satirlar: PremiumDosyaSatiri[];
}

export interface PremiumDosyaKaynagi {
  ad?: string | null;
  adres?: string | null;
  tarih?: string | null;
}

export type PremiumDosyaGuven = "YUKSEK" | "ORTA" | "DUSUK";
export type PremiumDosyaEtki = "OLUMLU" | "OLUMSUZ" | "BELIRSIZ";

export interface PremiumDosyaBulgusu {
  /** Dosya içindeki sıra; gizleme bu numarayla. */
  no: number;
  kategori?: string | null;
  baslik: string;
  ayrinti?: string | null;
  oyuncular?: string[] | null;
  tarih?: string | null;
  guven?: PremiumDosyaGuven | string | null;
  soylenti?: boolean | null;
  kriz?: boolean | null;
  etki?: PremiumDosyaEtki | string | null;
  /** 1 küçük · 2 orta · 3 büyük. */
  buyukluk?: number | null;
  kaynaklar?: PremiumDosyaKaynagi[] | null;
  gizli?: boolean | null;
  /** V101: bulgunun kendi verimizle karşılaştırılması (hiç doğrulanmadıysa yok). */
  dogrulama?: PremiumBulguDogrulamasi | null;
  /** V101: yönetici teyidi ("TELE SKOR ekibi teyit etti"); yoksa teyitsiz. */
  onay?: PremiumBulguOnayi | null;
  /**
   * V101: uygulamanın ve modelin gördüğü güven. `guven` kuralın güveni; doğrulanan
   * bir basamak yukarı, teyitli YÜKSEK, adı eşleşmeyen oyuncuda en çok ORTA.
   */
  guvenEtkin?: PremiumDosyaGuven | string | null;
  /** V101: bulgu kullanıcıya (uygulamanın son gelişmeler bölümüne) görünüyor mu. */
  uygulamada?: boolean | null;
}

/** V101: bir bulgunun doğrulama hükmü. */
export type PremiumDogrulamaDurumu = "DOGRULANDI" | "CELISKI" | "TEYITSIZ" | "KAPSAM_DISI";

/** V101: bulgunun verimizle sınanan iddiası (oyuncu müsaitliği ya da teknik direktör). */
export type PremiumDogrulamaIddiasi =
  | "OYNAMAYACAK"
  | "SUPHELI"
  | "DONUYOR"
  | "ILK_11"
  | "YEDEK"
  | "TD_AYRILDI"
  | "TD_YENI";

/** V101: bulgudaki bir oyuncunun kendi verimizle eşleşmesi ve hükmü. */
export interface PremiumDogrulamaOyuncusu {
  oyuncuId: number;
  ad?: string | null;
  durum: PremiumDogrulamaDurumu | string;
  sebep?: string | null;
}

/** V101: bulgunun doğrulaması (`bulgular[].dogrulama`). */
export interface PremiumBulguDogrulamasi {
  durum: PremiumDogrulamaDurumu | string;
  iddia?: PremiumDogrulamaIddiasi | string | null;
  sebep?: string | null;
  oyuncular?: PremiumDogrulamaOyuncusu[] | null;
  /** Bulgudaki oyuncu adı takımın hiçbir listesinde bulunamadı. */
  eslesmedi?: boolean | null;
  /** Eşleşmeyen oyuncu adları. */
  eslesmeyen?: string[] | null;
  /** Resmî (açıklanan) kadroyla mı sınandı. */
  kadro?: boolean | null;
  zaman?: string | null;
}

/** V101: yönetici teyidi (`bulgular[].onay`). */
export interface PremiumBulguOnayi {
  kim?: number | null;
  ad?: string | null;
  zaman?: string | null;
  gerekce?: string | null;
}

/** V101: dosyanın son doğrulamasının özeti (dosya gövdesinde `dogrulama`). */
export interface PremiumDosyaDogrulamasi {
  zaman?: string | null;
  macId?: number | null;
  kadro?: boolean | null;
  sayilar?: Partial<Record<PremiumDogrulamaDurumu, number>> | null;
}

/** Kodla atılan bulgu ve sebebi (kaynak görülmedi, eski haber, özel hayat…). */
export interface PremiumDosyaElenen {
  baslik?: string | null;
  sebep?: string | null;
}

export interface PremiumDosyaDetayi {
  id: number;
  takimId: number;
  takimAdi: string | null;
  gun: string;
  durum: PremiumDosyaDurumu | string;
  ozet?: string | null;
  bulgular: PremiumDosyaBulgusu[];
  elenen: PremiumDosyaElenen[];
  gorulenAdres?: number | null;
  /** false: araç adres döndürmedi, kaynaklar denetlenemedi (bulgular düşük güvenli). */
  kaynakDogrulandi: boolean;
  deneme: number;
  hata?: string | null;
  uretildi?: string | null;
  guncellendi?: string | null;
  model?: string | null;
  maliyet?: number | null;
  /** Takımın dosya defteri; yalnız tek dosya okumasında (gizleme yanıtında yok). */
  uretimler?: PremiumUretimKaydi[];
  /** V101: son doğrulamanın özeti; hiç doğrulanmadıysa null, eski sunucuda yok. */
  dogrulama?: PremiumDosyaDogrulamasi | null;
}

/**
 * V101: rehber ayrıntısındaki takım dosyası (`istihbarat.ev` / `.dep`) — rehberin o
 * maçta kullandığı dosya; bulgular kaynakları, gizleme, teyit ve doğrulamayla.
 */
export interface PremiumIstihbaratDosyasi {
  id: number;
  takimId: number;
  takimAdi: string | null;
  gun: string;
  uretildi?: string | null;
  ozet?: string | null;
  bulgular: PremiumDosyaBulgusu[];
  dogrulama?: PremiumDosyaDogrulamasi | null;
}

/** POST /dosyalar/uret yanıtı (202). */
export interface PremiumDosyaUretYaniti {
  takimId: number;
  takim: string;
  kuyrukta: boolean;
}

// ---- TELE SKOR Premium katman 4: olasılıkların isabeti (GET /api/v1/admin/premium/kalibrasyon) ----

/** Olasılık kaynakları, panelde bu sırayla. */
export type PremiumIsabetKaynagi = "yapayZeka" | "yapayZekaHam" | "istatistik" | "piyasa";

/** Ölçülen pazarlar: maç sonucu (1/X/2), 2,5 Üst, KG Var. */
export type PremiumIsabetPazari = "ms" | "ust25" | "kgVar";

/** Rehber ayrıntısındaki isabet: pazar → kaynak → Brier (olmayan kaynak yok). */
export type PremiumRehberIsabeti = Partial<Record<PremiumIsabetPazari, Partial<Record<PremiumIsabetKaynagi, number>>>>;

export type PremiumIsabetHukmu = "AYIRT_EDILEMEZ" | "KAYNAK_DAHA_ISABETLI" | "KARSI_DAHA_ISABETLI";

/**
 * Eşleştirilmiş fark: iki kaynağın da olduğu maçlarda ortalama
 * (Brier kaynak − Brier karşı); eksi = kaynak daha isabetli.
 */
export interface PremiumIsabetFarki {
  kaynak: PremiumIsabetKaynagi;
  karsi: PremiumIsabetKaynagi;
  mac: number;
  fark: number;
  /** En az 2 maçta. */
  standartHata?: number;
  hukum: PremiumIsabetHukmu;
  /** Yalnız sınırın etkisi çiftinde (yapayZeka − yapayZekaHam): sınır uygulanmış rehber sayısı. */
  sinirlananMac?: number;
}

export interface PremiumPazarIsabeti {
  /** Hiç bilgi taşımayan tahminin Brier'i: MS'te üçe eşit bölmek 0,667, ikili pazarda yazı-tura 0,25. */
  taban: number;
  /** Her kaynak kendi maç kümesinde. */
  kaynaklar: Partial<Record<PremiumIsabetKaynagi, { mac: number; brier: number }>>;
  /** Bütün kaynakların birlikte olduğu maçlar (KG Var'da piyasa yok). */
  ortak: { mac: number } & Partial<Record<PremiumIsabetKaynagi, number>>;
  farklar: PremiumIsabetFarki[];
}

/** MS güvenilirlik tablosunun bir aralığı (yüzde). */
export interface PremiumGuvenilirlikSatiri {
  aralik: string;
  adet: number;
  tahmin: number;
  gerceklesen: number;
}

/** İstatistik modeli taramasının bir satırı: üç pazarın ortalama Brier'i. */
export interface PremiumTaramaSatiri {
  ms?: number;
  ust25?: number;
  kgVar?: number;
  mevcut?: boolean;
}

export interface PremiumIstatistikModeliOlcumu {
  /** Beklenen golleri (λ) saklı sonuçlanmış rehber. */
  mac: number;
  rho: number;
  rhoTaramasi?: (PremiumTaramaSatiri & { rho: number })[];
  enIyiRho?: Partial<Record<PremiumIsabetPazari, number>>;
  olcekTaramasi?: (PremiumTaramaSatiri & { olcek: number })[];
  enIyiOlcek?: Partial<Record<PremiumIsabetPazari, number>>;
  golEgilimi?: {
    beklenenEv: number;
    gerceklesenEv: number;
    beklenenDep: number;
    gerceklesenDep: number;
    beklenenToplam: number;
    gerceklesenToplam: number;
  };
}

export interface PremiumKalibrasyon {
  /** 0 = bütün zamanlar. */
  gun: number;
  olasilikSiniri: number;
  /** Dönemde başlamış, sonuçlanmış rehber. */
  rehber: number;
  /** Bunların kaçında yapay zekânın olasılığı sınıra çekilmişti. */
  sinirlanan: number;
  yeterliEsik: number;
  /** MS ortak kümesi en az `yeterliEsik` maç mı. */
  yeterli: boolean;
  /** Ölçüm en yeni bu kadar rehberle sınırlandıysa. */
  kesildi?: number;
  pazarlar: Partial<Record<PremiumIsabetPazari, PremiumPazarIsabeti>>;
  guvenilirlik: Partial<Record<PremiumIsabetKaynagi, PremiumGuvenilirlikSatiri[]>>;
  istatistikModeli: PremiumIstatistikModeliOlcumu;
  /** Dönemde ÜRETİLEN rehberler (sonuçlanmamışlar dâhil). */
  uretim: { olasilikli: number; sinirlanan: number; temelli: number };
}

/**
 * V110: anketin ya da seçeneğin dosyası (Teleskor medya hattı). Videoda `kucuk`/`buyuk`
 * kapak karesi, `video` mp4. Depo kapalıyken (yerel) adresler gelmez.
 */
export interface PremiumAnketMedyasi {
  id: number;
  tur: "FOTO" | "VIDEO" | string;
  kucuk?: string;
  buyuk?: string;
  video?: string;
  genislik?: number;
  yukseklik?: number;
  saniye?: number;
}

/** V109: Premium anketi (panel görünümü; kullanıcı ucu `benim` ekler). */
export interface PremiumAnketSecenegi {
  id: number;
  metin: string;
  /** V110: seçeneğin görseli ya da videosu (yalnız varsa). */
  medya?: PremiumAnketMedyasi;
}

export interface PremiumAnketSonucu {
  oyVeren: number;
  secenekler: { id: number; sayi: number; yuzde: number }[];
}

export interface PremiumAnketYorumu {
  userId: number;
  yazar: { kullaniciAdi?: string; gorunenAd?: string; avatar?: string };
  secimler: number[];
  yorum: string;
  zaman: string;
}

export type PremiumAnketDurumu = "TASLAK" | "YAYINDA" | "KAPALI";

export interface PremiumAnket {
  id: number;
  soru: string;
  aciklama?: string;
  /** V110: anketin kendi dosyaları (sırasıyla; yalnız varsa). */
  medya?: PremiumAnketMedyasi[];
  secenekler: PremiumAnketSecenegi[];
  coklu: boolean;
  enCok?: number;
  yorumAcik: boolean;
  sonucGorunur: boolean;
  /** Yayında VE bitişi gelmemiş. */
  acik: boolean;
  bitis?: string;
  yayin?: string;
  durum: PremiumAnketDurumu | string;
  kapanis?: string;
  olusturma?: string;
  oyVeren?: number;
  yorumSayisi?: number;
  sonuc?: PremiumAnketSonucu;
  yorumlar?: PremiumAnketYorumu[];
}

export interface PremiumAnketListesi {
  acik: boolean;
  anketler: PremiumAnket[];
}

export interface PremiumAnketIstegi {
  soru: string;
  aciklama?: string;
  secenekler: string[];
  coklu: boolean;
  enCok?: number | null;
  yorumAcik: boolean;
  sonucGorunur: boolean;
  /** Türkiye saati "2026-12-20T23:59" ya da boş (elle kapatılana kadar). */
  bitis?: string | null;
  reason: string;
  /** V110: anketin dosyaları, TAM liste (en çok 4, tek video); alan yoksa dosyalara dokunulmaz. */
  medya?: number[];
  /** V110: `secenekler` ile aynı uzunluk ve sıra; dosyasız seçenekte null. */
  secenekMedyasi?: (number | null)[];
}

/** Erken erişim kataloğu (api-1 `GET /admin/premium/erken-erisim`). */
export interface PremiumErkenErisim {
  anahtar: string;
  katalog: { kod: string; ad: string; aciklama: string; acik: boolean }[];
}

// ---------------------------------------------------------------- V113 mağaza ödemesi

export type PremiumAbonelikDurumu =
  | "DENEME"
  | "AKTIF"
  | "EK_SURE"
  | "ODEME_SORUNU"
  | "DURAKLATILDI"
  | "BEKLIYOR"
  | "SURESI_DOLDU"
  | "IADE";

/** Bir mağaza aboneliği (işlem kimliği ve belirteç yanıtta yok). */
export interface PremiumSatinAlma {
  id: number;
  userId: number;
  kullaniciAdi: string;
  platform: "APP_STORE" | "GOOGLE_PLAY";
  urun: string;
  durum: PremiumAbonelikDurumu;
  deneme: boolean;
  otomatikYenileme: boolean;
  donemSonu?: string | null;
  erisimBitis?: string | null;
  ortam: "PRODUCTION" | "SANDBOX";
  olusturuldu: string;
  guncellendi: string;
  sonKontrol: string;
  sonIslem?: string | null;
  /**
   * V123: bu abonelik için "ücretsiz deneme bitiyor" bildiriminin gittiği an (ISO). Yalnız gittiyse var; eski sunucuda
   * hiç yok.
   */
  denemeHatirlatmasi?: string | null;
}

export interface PremiumSatinAlmaSayaclari {
  erisimli: number;
  deneme: number;
  ucretli: number;
  apple: number;
  google: number;
  yenilemesiKapali: number;
  iade: number;
  deneme_ortami: number;
  toplam: number;
}

export interface PremiumOdemeYapilandirma {
  kip: "KAPALI" | "TEST" | "ACIK" | string;
  /** V140: telefona göre ayrı kip (eski api-1'de yok). */
  kipAndroid?: string;
  kipIos?: string;
  testHesaplari: string[];
  urunler: string[];
  apple: { hazir: boolean; eksik: string[] };
  google: { hazir: boolean; eksik: string[] };
}

export interface PremiumSatinAlmaSayfasi {
  toplam: number;
  sayfa: number;
  boyut: number;
  satirlar: PremiumSatinAlma[];
  sayaclar: PremiumSatinAlmaSayaclari;
  yapilandirma: PremiumOdemeYapilandirma;
}

export interface PremiumOdemeBildirimi {
  id: number;
  platform: "APP_STORE" | "GOOGLE_PLAY";
  tur: string;
  altTur?: string | null;
  ortam?: string | null;
  sonuc: "ALINDI" | "ISLENDI" | "SAHIPSIZ" | "YOK_SAYILDI" | "HATA";
  hata?: string | null;
  deneme: number;
  zaman: string;
  satinAlmaId?: number | null;
  kullaniciAdi?: string | null;
}

export interface PremiumSatinAlmaYenileSonucu {
  durum: PremiumAbonelikDurumu;
  erisimBitis?: string | null;
  otomatikYenileme: boolean;
}

/** V123: "ücretsiz deneme bitiyor" bildirimini panelden şimdi gönder — 200'de giden başlık ve metin. */
export interface PremiumDenemeHatirlatmasiSonucu {
  gonderildi: boolean;
  baslik: string;
  metin: string;
}

// ---- "Ne kaçırdım?" canlı özeti ve maç sonu analizi (V115) ----

/**
 * V115: canlı yapay zekâ özeti (`GET /admin/premium/canli-ozetler`). Maç +
 * imza (skor, kırmızı kart, 15 dakikalık dilim, VAR iptali) başına TEK satır,
 * herkes aynı metni okur; kullanıcıya bağlı değil (`userId` yok). Defterin
 * ortak alanları (`yorum`, `zaman`, `cevaplandi`) panelin diğer defterleriyle aynı.
 */
export interface PremiumCanliOzet extends PremiumYorumOrtak {
  macId: number;
  macAdi?: string | null;
  ligId?: number | null;
  imza: string;
  /** "67. dakika itibarıyla", "Devre arası itibarıyla" … */
  zamanEtiketi?: string | null;
  skor?: string | null;
  durum: "BEKLIYOR" | "ISLENIYOR" | "HAZIR" | "HATA" | string;
  model?: string | null;
  girdiToken?: number | null;
  ciktiToken?: number | null;
  sureMs?: number | null;
}

export interface PremiumCanliOzetDefteri extends PremiumYorumDefteri<PremiumCanliOzet> {
  /** Türkiye günü: yazılan, hata alan, ortak günlük tavan. */
  bugun?: { uretilen: number; hata: number; tavan: number };
}

export type PremiumMacAnaliziDurumu = "BEKLIYOR" | "ISLENIYOR" | "HAZIR" | "HATA" | "VERISIZ" | "HEDEF_DEGIL";
export type PremiumMacAnaliziSuzgeci = "TUMU" | "HAZIR" | "HATA" | "BEKLIYOR" | "VERISIZ" | "HEDEF_DEGIL" | "GIZLI";

/** V115: maç sonu analizinin panel satırı (liste ve ayrıntı aynı biçim). */
export interface PremiumMacAnaliziSatiri {
  macId: number;
  /** "Ev - Dep" */
  mac?: string | null;
  lig?: string | null;
  ligId?: number | null;
  baslama?: string | null;
  /** Neden üretildi: lig listesi, favori takım, favori oyuncu, panelden. */
  sebep: "LIG" | "TAKIM" | "OYUNCU" | "ELLE" | string;
  durum: PremiumMacAnaliziDurumu | string;
  gizli: boolean;
  /** Panelden yeniden üretim istendi; HAZIR içerik yenisi yazılana kadar kalır. */
  yeniden: boolean;
  deneme: number;
  hata?: string | null;
  uretildi?: string | null;
  /** Tek seferlik "ikinci bakış" (oyuncu puanları sonradan geldiyse) yapıldı. */
  tazelendi?: string | null;
  toplamMaliyet?: number | null;
  bildirimZamani?: string | null;
  bildirimSayisi?: number | null;
  kirilma?: number | null;
  degisiklik?: number | null;
  oyuncu?: number | null;
  /** KAYIT (dakika dakika istatistik) | ANLATIM | … */
  kaynak?: string | null;
}

export interface PremiumMacAnaliziListesi {
  toplam: number;
  sayfa: number;
  boyut: number;
  sayilar: {
    bugunAcilan: number;
    bugunHazir: number;
    bugunHata: number;
    tavan: number;
    hazir: number;
    hata: number;
    gizli: number;
    verisiz: number;
    hedefDegil: number;
  };
  satirlar: PremiumMacAnaliziSatiri[];
}

/** Bir takımın bir pencerede istatistiği (kırılma anının öncesi / sonrası). */
export interface PremiumAnalizPenceresi {
  sut?: number;
  isabetliSut?: number;
  tehlikeliAtak?: number;
  korner?: number;
  xg?: number;
  baski?: number;
  baskiPayi?: number;
}

/** Metni olmayan maddede `metinKaynagi: "KOD"` (başlık kodun, cümle yok). */
export interface PremiumAnalizKirilma {
  no: number;
  /** GOL | KIRMIZI | DEGISIKLIK | BASKI | VAR … */
  tur: string;
  dakika?: string | null;
  dakikaSayi?: number | null;
  uzatma?: number | null;
  devre?: number | null;
  olayTarafi?: "EV" | "DEP" | string | null;
  lehine?: "EV" | "DEP" | string | null;
  etki?: number | null;
  kisiler?: { rol: string; oyuncuId?: number | null; ad?: string | null }[];
  pencereDk?: number | null;
  once?: { ev?: PremiumAnalizPenceresi; dep?: PremiumAnalizPenceresi; baski?: number; baskiPayi?: number } | null;
  sonra?: { ev?: PremiumAnalizPenceresi; dep?: PremiumAnalizPenceresi; baski?: number; baskiPayi?: number } | null;
  baslik?: string | null;
  cumle?: string | null;
  metinKaynagi?: "KOD" | string | null;
}

export interface PremiumAnalizDegisiklik {
  no: number;
  tur: string;
  dakika?: string | null;
  dakikaSayi?: number | null;
  degisenler?: {
    giren?: { oyuncuId?: number | null; ad?: string | null; puan?: number | null } | null;
    cikan?: { oyuncuId?: number | null; ad?: string | null; puan?: number | null } | null;
  }[];
  kisi?: { oyuncuId?: number | null; ad?: string | null } | null;
  pencereDk?: number | null;
  once?: PremiumAnalizPenceresi | null;
  sonra?: PremiumAnalizPenceresi | null;
  fark?: PremiumAnalizPenceresi | null;
  /** OLUMLU | OLUMSUZ | NOTR */
  sonuc?: string | null;
  cumle?: string | null;
  metinKaynagi?: "KOD" | string | null;
}

export interface PremiumAnalizTakimKarnesi {
  teknikDirektor?: string | null;
  ozet?: { sayi: number; olumlu: number; olumsuz: number; notr: number } | null;
  kalemler?: PremiumAnalizDegisiklik[];
}

export interface PremiumAnalizOyuncu {
  no: number;
  oyuncuId?: number | null;
  ad?: string | null;
  foto?: string | null;
  takim?: "EV" | "DEP" | string | null;
  takimId?: number | null;
  puan?: number | null;
  dakika?: number | null;
  sezonOrtalamasi?: number | null;
  fark?: number | null;
  kalemler?: { kod: string; ad: string; mac: number; beklenen?: number | null }[];
  yuzdelik?: { kod: string; ad: string; yuzdelik: number } | null;
  cumle?: string | null;
  metinKaynagi?: "KOD" | string | null;
}

/** V115: maç sonu analizinin gövdesi (uygulamanın gördüğü + panelde `metinKaynagi`). Boş bölüm yazılmaz. */
export interface PremiumMacAnalizi {
  macId: number;
  durum?: string;
  uretildi?: string | null;
  baslik?: string | null;
  ozet?: string | null;
  kunye?: {
    ev?: { id?: number; ad?: string; logo?: string } | null;
    dep?: { id?: number; ad?: string; logo?: string } | null;
    lig?: { id?: number; ad?: string; logo?: string } | null;
    skor?: {
      ev?: number;
      dep?: number;
      ilkYariEv?: number;
      ilkYariDep?: number;
      penaltiEv?: number;
      penaltiDep?: number;
    } | null;
    skorMetni?: string | null;
    penaltiMetni?: string | null;
    baslama?: string | null;
  } | null;
  kapsam?: { kaynak?: string | null; momentum?: boolean; oyuncu?: boolean } | null;
  kirilmalar?: PremiumAnalizKirilma[];
  degisiklikler?: { ev?: PremiumAnalizTakimKarnesi | null; dep?: PremiumAnalizTakimKarnesi | null } | null;
  oyuncular?: { oneCikan?: PremiumAnalizOyuncu[]; beklentininAltinda?: PremiumAnalizOyuncu[] } | null;
}

/** Maç analizinin üretim defteri satırı (`premium_rehber_uretim`, tür MAC_ANALIZI). */
export interface PremiumMacAnaliziDefterSatiri {
  zaman: string;
  basarili: boolean;
  /** LIG | TAKIM | OYUNCU | ELLE | TAZELEME */
  sebep?: string | null;
  model?: string | null;
  girdiToken?: number | null;
  ciktiToken?: number | null;
  maliyet?: number | null;
  sureMs?: number | null;
  hata?: string | null;
  isteyen?: string | null;
}

export interface PremiumMacAnaliziDetayi {
  satir: PremiumMacAnaliziSatiri;
  /** Gizliye rağmen gelir; hiç üretilmediyse (bekliyor, verisiz, hedef dışı) yok. */
  analiz?: PremiumMacAnalizi | null;
  defter: PremiumMacAnaliziDefterSatiri[];
}

// ---- TRANSFER ETKİ RAPORU (V118, `/api/v1/admin/premium/transfer-raporlari`) ----

/** Sunucunun satır durumu (BEKLIYOR + ISLENIYOR "bekliyor" süzgecinde birlikte). */
export type PremiumTransferRaporuDurumu = "BEKLIYOR" | "ISLENIYOR" | "HAZIR" | "HATA" | "VERISIZ";
export type PremiumTransferRaporuSuzgeci = "TUMU" | "HAZIR" | "BEKLIYOR" | "HATA" | "VERISIZ" | "GIZLI";

/** Kodun hükümleri (liste satırında yalnız yazılmış olanlar). */
export interface PremiumTransferHukum {
  /** KIRALIK | BEDELSIZ | UCUZ | DEGERINDE | PAHALI | BILINMIYOR */
  bedel?: string;
  /** ILK_11_ADAYI | ROTASYON | DERINLIK | BILINMIYOR */
  rol?: string;
  /** DUSUK | ORTA | YUKSEK */
  sakatlikRiski?: string;
}

/** Panelin liste satırı (liste ve ayrıntı aynı biçim). Null alan yazılmaz. */
export interface PremiumTransferRaporuSatiri {
  id: number;
  oyuncuId: number;
  oyuncu?: string;
  takimId: number;
  takim?: string;
  eskiTakim?: string;
  ligId?: number;
  lig?: string;
  /** 1 Kiralık · 3 Transfer · 7 İmzaladı */
  tur: number;
  bedelMetni?: string;
  transferTarihi?: string;
  /** LIG | TAKIM | ELLE */
  sebep: string;
  durum: PremiumTransferRaporuDurumu | string;
  gizli: boolean;
  /** Panelden yeniden üretim istendi; HAZIR içerik yenisi yazılana kadar kalır. */
  yeniden: boolean;
  deneme: number;
  hata?: string;
  uretildi?: string;
  toplamMaliyet?: number | null;
  bildirimZamani?: string;
  bildirimSayisi?: number;
  baslik?: string;
  hukum?: PremiumTransferHukum;
  olusturuldu?: string;
}

export interface PremiumTransferRaporuListesi {
  sayilar: {
    bugunAcilan: number;
    bugunHazir: number;
    tavan: number;
    hazir: number;
    hata: number;
    bekliyor: number;
    verisiz: number;
    gizli: number;
  };
  satirlar: PremiumTransferRaporuSatiri[];
  /** Yalnız sonraki sayfa varken: son satırın kimliği (`oncesi` olarak geri gider). */
  sonraki?: number;
}

export interface PremiumTransferTakim {
  id?: number;
  ad?: string;
  logo?: string;
  lig?: { id?: number; ad?: string; logo?: string } | null;
}

export interface PremiumTransferKunye {
  oyuncu?: {
    id?: number;
    ad?: string;
    foto?: string;
    yas?: number;
    mevki?: string;
    mevkiAdi?: string;
    uyruk?: { ad?: string; bayrak?: string } | null;
  } | null;
  eski?: PremiumTransferTakim | null;
  yeni?: PremiumTransferTakim | null;
  tur?: number;
  turAdi?: string;
  tarih?: string;
  bedel?: number;
  bedelMetni?: string;
}

export interface PremiumTransferDegerNoktasi {
  tarih?: string;
  deger?: number;
}

export interface PremiumTransferBedel {
  hukum?: string;
  oran?: number;
  bedel?: number;
  bedelMetni?: string;
  birim?: string;
  tarihtekiDeger?: number;
  tarihtekiDegerBirim?: string;
  guncelDeger?: number;
  guncelTarih?: string;
  oncekiDeger?: number;
  degisimYuzde?: number;
  /** YUKSELIYOR | DUSUYOR | SABIT | BILINMIYOR */
  seyir?: string;
  zirve?: PremiumTransferDegerNoktasi | null;
  gecmis?: PremiumTransferDegerNoktasi[];
}

export interface PremiumTransferKalem {
  kod?: string;
  ad?: string;
  /** Etkin yüzdelik (düşük iyi kalemde 100 − değer). */
  yuzdelik?: number;
  doksanda?: number;
  dusukIyi?: boolean;
}

export interface PremiumTransferGucluZayif {
  sezonId?: number;
  sezonAd?: string;
  ligAd?: string;
  takimAd?: string;
  mevki?: string;
  havuzBoyu?: number;
  dakika?: number;
  guclu?: PremiumTransferKalem[];
  zayif?: PremiumTransferKalem[];
}

export interface PremiumTransferFormSezonu {
  sezonAd?: string;
  ligAd?: string;
  takimAd?: string;
  takimLogo?: string;
  mac?: number;
  ilkOnbir?: number;
  dakika?: number;
  gol?: number;
  asist?: number;
  puan?: number;
}

export interface PremiumTransferForm {
  /** YUKSELIYOR | DUSUYOR | SABIT | BILINMIYOR */
  egilim?: string;
  puanFarki?: number;
  sezonlar?: PremiumTransferFormSezonu[];
}

export interface PremiumTransferSakatlikKaydi {
  tur?: number;
  turAdi?: string;
  yil?: string;
  sebep?: string;
  sebepEn?: string;
  baslangic?: string;
  bitis?: string;
  kacirilanGun?: number;
  kacirilanMac?: number;
}

export interface PremiumTransferSakatlik {
  /** DUSUK | ORTA | YUKSEK */
  risk?: string;
  sayi?: number;
  toplamGun?: number;
  kacirilanMac?: number;
  enUzun?: { sebep?: string; gun?: number; baslangic?: string } | null;
  suAnSakat?: boolean;
  cezaSayisi?: number;
  pencereGun?: number;
  kayitlar?: PremiumTransferSakatlikKaydi[];
}

export interface PremiumTransferRakip {
  id?: number;
  ad?: string;
  foto?: string;
  yas?: number;
  deger?: number;
  birim?: string;
  dakika?: number;
  mac?: number;
}

export interface PremiumTransferRakipler {
  mevki?: string;
  mevkiAdi?: string;
  sezonAd?: string;
  /** ILK_11_ADAYI | ROTASYON | DERINLIK | BILINMIYOR */
  rol?: string;
  ilk11Kontenjani?: number;
  mevkiSayisi?: number;
  degerSirasi?: number;
  enCokOynayan?: { id?: number; ad?: string; mac?: number; dakika?: number } | null;
  oyuncular?: PremiumTransferRakip[];
}

export interface PremiumTransferKatkiKalemi {
  kod?: string;
  ad?: string;
  oyuncu?: number;
  rakip?: number;
  farkYuzde?: number;
  dusukIyi?: boolean;
}

export interface PremiumTransferKatki {
  sezonAd?: string;
  ligAd?: string;
  yeniSezonAd?: string;
  yeniLigAd?: string;
  ligFarki?: boolean;
  ortakKalem?: number;
  rakipSayisi?: number;
  artilar?: PremiumTransferKatkiKalemi[];
  eksiler?: PremiumTransferKatkiKalemi[];
}

/** Raporun gövdesi (uygulamanın HAZIR gövdesi + panelde `durum` ve `baslikKaynagi`). Boş bölüm yazılmaz. */
export interface PremiumTransferRaporu {
  id: number;
  durum?: string;
  kunye?: PremiumTransferKunye | null;
  baslik?: string;
  ozet?: string;
  bedel?: PremiumTransferBedel | null;
  gucluZayif?: PremiumTransferGucluZayif | null;
  form?: PremiumTransferForm | null;
  sakatlik?: PremiumTransferSakatlik | null;
  rakipler?: PremiumTransferRakipler | null;
  katki?: PremiumTransferKatki | null;
  /** Modelin bölüm başına tek cümlesi (yalnız eşleşen ve hükümle çelişmeyenler). */
  yorumlar?: Partial<Record<"bedel" | "gucluZayif" | "sakatlik" | "rakipler" | "katki", string>>;
  /** Yazılmayan bölüm → Türkçe gerekçe. */
  eksikler?: Record<string, string>;
  uretildi?: string;
  /** MODEL | KOD (model başlığı düştüyse kodun başlığı). */
  baslikKaynagi?: string;
}

/** Transfer raporunun üretim defteri satırı (`premium_rehber_uretim`, tür TRANSFER). */
export interface PremiumTransferDefterSatiri {
  zaman: string;
  basarili: boolean;
  /** LIG | TAKIM | ELLE | YENIDEN */
  sebep?: string | null;
  model?: string | null;
  girdiToken?: number | null;
  ciktiToken?: number | null;
  maliyet?: number | null;
  sureMs?: number | null;
  hata?: string | null;
  isteyen?: string | null;
}

export interface PremiumTransferRaporuDetayi {
  satir: PremiumTransferRaporuSatiri;
  kunye?: PremiumTransferKunye | null;
  /** Veri hesaplanmışsa (gizliye rağmen); bekliyor / verisiz satırda yok. */
  rapor?: PremiumTransferRaporu | null;
  defter: PremiumTransferDefterSatiri[];
}

export interface PremiumTransferUretYaniti {
  kuyrukta: boolean;
  id: number;
  /** Elle üretimde: yeni satır mı açıldı (yoksa var olan rapor yeniden üretime işaretlendi). */
  yeni?: boolean;
  mesaj: string;
}

// ---- MAÇ GÜNÜ BRİFİNGİ + PAZARTESİ BÜLTENİ (V119, `/api/v1/admin/premium/brifingler`; sözleşme 11) ----

/** MAC = maç günü brifingi (takım + maç), HAFTA = Pazartesi bülteni (takım + hafta). */
export type PremiumBrifingTuru = "MAC" | "HAFTA";
export type PremiumBrifingTurSuzgeci = "TUMU" | PremiumBrifingTuru;
/** Sunucunun satır durumu (BEKLIYOR + ISLENIYOR + yeniden "bekliyor" süzgecinde birlikte). */
export type PremiumBrifingDurumu = "BEKLIYOR" | "ISLENIYOR" | "HAZIR" | "HATA" | "VERISIZ";
export type PremiumBrifingSuzgeci = "TUMU" | "HAZIR" | "BEKLIYOR" | "HATA" | "VERISIZ" | "GIZLI";

/** Panelin liste satırı (liste, ayrıntı ve gizle yanıtı aynı biçim). Null alan yazılmaz. */
export interface PremiumBrifingSatiri {
  id: number;
  tur: PremiumBrifingTuru | string;
  takimId: number;
  takim?: string;
  /** Yalnız MAC satırında. */
  macId?: number;
  rakipId?: number;
  rakip?: string;
  /** MAC: maçın Türkiye günü; HAFTA: raporlanan haftanın Pazartesisi (YYYY-AA-GG). */
  hafta?: string;
  ligId?: number;
  lig?: string;
  /** Yalnız MAC satırında: maçın başlama anı. */
  baslama?: string;
  /** FAVORI | LIG | ELLE */
  sebep: string;
  durum: PremiumBrifingDurumu | string;
  gizli: boolean;
  /** Panelden yeniden üretim istendi; HAZIR içerik yenisi yazılana kadar kalır. */
  yeniden: boolean;
  deneme: number;
  /** HATA'nın ya da VERISIZ'in sebebi ("Maç başladı", "Maç oynanmayacak", "Veri yok"…). */
  hata?: string;
  uretildi?: string;
  toplamMaliyet?: number | null;
  baslik?: string;
  olusturuldu?: string;
}

export interface PremiumBrifingListesi {
  sayilar: {
    /** Bugün açılan (iki tür; VERISIZ sayılmaz — günlük tavanın kuralı). */
    bugunAcilan: number;
    bugunBrifing: number;
    bugunBulten: number;
    bugunHazir: number;
    tavan: number;
    hazir: number;
    hata: number;
    bekliyor: number;
    verisiz: number;
    gizli: number;
  };
  satirlar: PremiumBrifingSatiri[];
  /** Yalnız sonraki sayfa varken: son satırın kimliği (`oncesi` olarak geri gider). */
  sonraki?: number;
}

export interface PremiumBrifingTakim {
  id?: number;
  ad?: string;
  logo?: string;
}

/**
 * Künye. MAC: `macId, baslama, takim, rakip, ic, lig, hafta? (lig haftası, SAYI), asama?`;
 * HAFTA: `hafta` (Pazartesi, METİN), `haftaSonu`, `takim`, `lig?`.
 */
export interface PremiumBrifingKunye {
  tur?: PremiumBrifingTuru | string;
  macId?: number;
  baslama?: string;
  takim?: PremiumBrifingTakim | null;
  rakip?: PremiumBrifingTakim | null;
  /** Takım bu maçta ev sahibi mi. */
  ic?: boolean;
  lig?: PremiumBrifingTakim | null;
  hafta?: number | string;
  haftaSonu?: string;
  asama?: string;
}

/** Bölümlerin ortak alanı: modelin denetimden geçen cümlesi (yoksa model yazmadı ya da cümle düştü). */
interface PremiumBrifingYorumlu {
  yorum?: string;
}

/** Form, sonuçlar, fikstür ve aralarındaki maçların satırı (takımın gözünden). */
export interface PremiumBrifingMac {
  macId?: number;
  tarih?: string;
  lig?: string;
  /** Takım ev sahibi mi. */
  ic?: boolean;
  rakip?: PremiumBrifingTakim | null;
  atti?: number;
  yedi?: number;
  /** G | B | M (penaltılar dâhil). */
  sonuc?: string;
  /** Bültende: maç penaltılarla bitti. */
  penalti?: boolean;
  /** Fikstürde: rakibin puan durumundaki sırası. */
  rakipSira?: number;
  /** Fikstürde: ZOR | ORTA | KOLAY | BILINMIYOR (beklentinin sayısı gelmez). */
  zorluk?: string;
}

export interface PremiumBrifingForm extends PremiumBrifingYorumlu {
  maclar?: PremiumBrifingMac[];
  macSayisi?: number;
  galibiyet?: number;
  beraberlik?: number;
  maglubiyet?: number;
  puan?: number;
  attigiMacBasi?: number;
  yedigiMacBasi?: number;
  golYemedigi?: number;
  golAtamadigi?: number;
  /** IYI | ORTA | KOTU (3 maçtan azsa yok). */
  etiket?: string;
}

/** Sakat / cezalı oyuncu; kilit eksikte oyuncu formu da (maç, ilk 11, gol, asist, puan). */
export interface PremiumBrifingOyuncu {
  oyuncuId?: number;
  ad?: string;
  foto?: string;
  tur?: number;
  turAdi?: string;
  sebep?: string;
  kacirdigi?: number;
  bitis?: string;
  mac?: number;
  ilk11?: number;
  gol?: number;
  asist?: number;
  puan?: number;
}

export interface PremiumBrifingEksikler extends PremiumBrifingYorumlu {
  sayi?: number;
  liste?: PremiumBrifingOyuncu[];
  kilit?: PremiumBrifingOyuncu[];
}

export interface PremiumBrifingOyuncular extends PremiumBrifingYorumlu {
  dikkat?: PremiumBrifingOyuncu | null;
  formdakiler?: PremiumBrifingOyuncu[];
  rakipTehlikeli?: PremiumBrifingOyuncu | null;
  /** Düzenli ilk 11'deki oyuncu SAYISI. */
  duzenliIlk11?: number;
  incelenenMac?: number;
}

export interface PremiumBrifingHakem extends PremiumBrifingYorumlu {
  id?: number;
  ad?: string;
  foto?: string;
  mac?: number;
  sariMacBasi?: number;
  kirmiziMacBasi?: number;
  penaltiMacBasi?: number;
  kartPuani?: number;
  lig?: { sari?: number; kirmizi?: number; penalti?: number; kartPuani?: number } | null;
  /** 100 = lig ortalaması. */
  endeks?: number;
  yeterli?: boolean;
  kartSirasi?: number;
  hakemSayisi?: number;
  /** SERT | NORMAL | SAKIN (yalnız yeterli veride). */
  etiket?: string;
}

/** Rakibin zayıf yanı: kod + kodun cümlesi + sayıları. */
export type PremiumBrifingRakipMaddesi = Record<string, unknown> & { kod?: string; metin?: string };

export interface PremiumBrifingRakip extends PremiumBrifingYorumlu {
  maddeler?: PremiumBrifingRakipMaddesi[];
  /** Hiçbir kural tutmadı ("Belirgin zayıf yan yok."). */
  yok?: boolean;
  metin?: string;
}

export interface PremiumBrifingDurum extends PremiumBrifingYorumlu {
  sira?: number;
  takimSayisi?: number;
  puan?: number;
  oynanan?: number;
  bolge?: string;
  bolgeRenk?: string;
  /** YUKSEK | ORTA | DUSUK */
  onem?: string;
  lidereFark?: number;
  durum?: string[];
  rakip?: { sira?: number; puan?: number; bolge?: string } | null;
  aralarinda?: {
    maclar?: PremiumBrifingMac[];
    galibiyet?: number;
    beraberlik?: number;
    maglubiyet?: number;
  } | null;
}

export interface PremiumBultenSonuclar extends PremiumBrifingYorumlu {
  maclar?: PremiumBrifingMac[];
  macSayisi?: number;
  galibiyet?: number;
  beraberlik?: number;
  maglubiyet?: number;
  puan?: number;
  attigi?: number;
  yedigi?: number;
}

export interface PremiumBultenSans extends PremiumBrifingYorumlu {
  /** Sezon xG tablosundan: puan − xPuan; SANSLI (≥ +3) | DENGELI | SANSSIZ (≤ −3). */
  sezon?: { mac?: number; puan?: number; xPuan?: number; fark?: number; etiket?: string } | null;
  /** Haftanın maçlarında gol − xG. */
  hafta?: { mac?: number; gol?: number; xg?: number; fark?: number } | null;
}

export interface PremiumBultenSeyir extends PremiumBrifingYorumlu {
  basSira?: number;
  sonSira?: number;
  /** Artı = yükseldi. */
  degisim?: number;
  haftaPuani?: number;
  sira?: number;
  takimSayisi?: number;
  puan?: number;
  oynanan?: number;
  bolge?: string;
  bolgeRenk?: string;
}

export interface PremiumBultenFikstur extends PremiumBrifingYorumlu {
  maclar?: PremiumBrifingMac[];
  ozet?: { zor?: number; orta?: number; kolay?: number; bilinmiyor?: number } | null;
}

export interface PremiumBultenYildiz extends PremiumBrifingYorumlu {
  oyuncuId?: number;
  ad?: string;
  foto?: string;
  puan?: number;
  dakika?: number;
  gol?: number;
  asist?: number;
  macId?: number;
  /** Rakibin adı (metin). */
  rakip?: string;
}

/**
 * Bölümler (sözleşmenin sırasıyla): brifing `form, eksikler, oyuncular, hakem, rakip, durum`; bülten `sonuclar, sans,
 * seyir, fikstur, yildiz`. Veri yoksa bölüm YOK (gerekçesi içeriğin `eksikler`'inde).
 */
export interface PremiumBrifingBolumleri {
  form?: PremiumBrifingForm;
  eksikler?: PremiumBrifingEksikler;
  oyuncular?: PremiumBrifingOyuncular;
  hakem?: PremiumBrifingHakem;
  rakip?: PremiumBrifingRakip;
  durum?: PremiumBrifingDurum;
  sonuclar?: PremiumBultenSonuclar;
  sans?: PremiumBultenSans;
  seyir?: PremiumBultenSeyir;
  fikstur?: PremiumBultenFikstur;
  yildiz?: PremiumBultenYildiz;
}

/** HAZIR gövdesi (uygulamanınki) + panelde satırın `durum`'u ve `baslikKaynagi`. */
export interface PremiumBrifingIcerik {
  id: number;
  durum?: string;
  kunye?: PremiumBrifingKunye | null;
  baslik?: string;
  giris?: string;
  bolumler?: PremiumBrifingBolumleri;
  /** Yazılmayan bölüm → Türkçe gerekçe (brifingin `bolumler.eksikler` BÖLÜMÜNDEN ayrı). */
  eksikler?: Record<string, string>;
  uretildi?: string;
  /** MODEL | KOD (modelin başlığı düştüyse kodun başlığı). */
  baslikKaynagi?: string;
}

/** Üretim defteri satırı (`premium_rehber_uretim`, tür BRIFING | BULTEN). */
export interface PremiumBrifingDefterSatiri {
  zaman: string;
  basarili: boolean;
  /** FAVORI | LIG | ELLE | YENIDEN */
  sebep?: string | null;
  model?: string | null;
  girdiToken?: number | null;
  ciktiToken?: number | null;
  maliyet?: number | null;
  sureMs?: number | null;
  hata?: string | null;
  isteyen?: string | null;
  /** BRIFING | BULTEN */
  tur?: string | null;
}

export interface PremiumBrifingDetayi {
  satir: PremiumBrifingSatiri;
  kunye?: PremiumBrifingKunye | null;
  /** Veri hesaplanmışsa (gizliye rağmen); bekleyen ya da verisi olmayan satırda yok. */
  icerik?: PremiumBrifingIcerik | null;
  defter: PremiumBrifingDefterSatiri[];
}

export interface PremiumBrifingUretYaniti {
  kuyrukta: boolean;
  id: number;
  /** Elle üretimde: yeni satır mı açıldı (yoksa var olan satır yeniden üretime işaretlendi). */
  yeni?: boolean;
  mesaj: string;
}

// ---- OYUNCU SCOUT RAPORU (V120, `/api/v1/admin/premium/oyuncu-raporlari`; sözleşme 12) ----

/** Sunucunun satır durumu (BEKLIYOR + ISLENIYOR + yeniden "bekliyor" süzgecinde birlikte). */
export type PremiumOyuncuRaporuDurumu = "BEKLIYOR" | "ISLENIYOR" | "HAZIR" | "HATA" | "VERISIZ";
export type PremiumOyuncuRaporuSuzgeci = "TUMU" | "HAZIR" | "BEKLIYOR" | "HATA" | "VERISIZ" | "GIZLI";

/** Panelin liste satırı (liste, ayrıntı ve gizle yanıtı aynı biçim). Null alan yazılmaz. */
export interface PremiumOyuncuRaporuSatiri {
  id: number;
  oyuncuId: number;
  /** Künyedeki oyuncu adı. */
  oyuncu?: string;
  /** Künyedeki mevki adı ("Ofansif orta saha"). */
  mevki?: string;
  takimId?: number;
  takim?: string;
  durum: PremiumOyuncuRaporuDurumu | string;
  gizli: boolean;
  /** Yeniden üretime işaretli (panel ya da yeni maç / tazelik); HAZIR içerik yenisi yazılana kadar kalır. */
  yeniden: boolean;
  /** ISTEK | YENILEME | ELLE — son işi açan sebep. */
  sebep: string;
  deneme: number;
  /** HATA'nın, VERISIZ'in ya da ertelenen işin sebebi. */
  hata?: string;
  /** İçeriğin yazıldığı an (yalnız başarılı üretimde değişir). */
  uretildi?: string;
  /** Son işlemin bittiği an (başarılı, verisiz ya da hata). */
  islendi?: string;
  uretimSayisi: number;
  toplamMaliyet?: number | null;
  /** İşlenen verinin imzası: oyuncunun en yeni resmî maçı ("m<macId>"; maç yoksa "m0"). */
  imza?: string;
  baslik?: string;
  olusturuldu?: string;
}

export interface PremiumOyuncuRaporuListesi {
  sayilar: {
    /** Bugünkü sayılan tetikler (açılış + yenileme + elle; VERISIZ biten sayılmaz) — günlük tavanın sayımı. */
    bugunTetik: number;
    bugunHazir: number;
    tavan: number;
    hazir: number;
    hata: number;
    bekliyor: number;
    verisiz: number;
    gizli: number;
  };
  satirlar: PremiumOyuncuRaporuSatiri[];
  /** Yalnız sonraki sayfa varken: son satırın kimliği (`oncesi` olarak geri gider). */
  sonraki?: number;
}

export interface PremiumOyuncuRaporuTakim {
  id?: number;
  ad?: string;
  logo?: string;
}

/** `{oyuncu {id, ad, foto?, yas?, mevki?, mevkiAdi?, uyruk? {ad, bayrak?}}, takim?, deger?, degerBirim?}`. */
export interface PremiumOyuncuRaporuKunye {
  oyuncu?: {
    id?: number;
    ad?: string;
    foto?: string;
    yas?: number;
    mevki?: string;
    mevkiAdi?: string;
    uyruk?: { ad?: string; bayrak?: string } | null;
  } | null;
  takim?: PremiumOyuncuRaporuTakim | null;
  deger?: number;
  degerBirim?: string;
}

/** Bölümlerin ortak alanı: modelin denetimden geçen cümlesi (yoksa model yazmadı ya da cümle düştü). */
interface PremiumOyuncuRaporuYorumlu {
  yorum?: string;
}

/** Mevki profili kalemi: `yuzdelik` ETKİN yüzdelik (düşük iyi kalemde ters çevrilmiş). */
export interface PremiumOyuncuRaporuKalem {
  ad?: string;
  kod?: string;
  doksanda?: number;
  dusukIyi?: boolean;
  yuzdelik?: number;
}

export interface PremiumOyuncuRaporuMevkiProfili extends PremiumOyuncuRaporuYorumlu {
  guclu?: PremiumOyuncuRaporuKalem[];
  zayif?: PremiumOyuncuRaporuKalem[];
  ligAd?: string;
  sezonAd?: string;
  sezonId?: number;
  takimAd?: string;
  /** Yüzdelik havuzunun mevkisi (G/D/M/F) ve adı. */
  mevki?: string;
  mevkiAdi?: string;
  dakika?: number;
  havuzBoyu?: number;
}

export interface PremiumOyuncuRaporuMac {
  macId?: number;
  tarih?: string;
  lig?: PremiumOyuncuRaporuTakim | null;
  takim?: PremiumOyuncuRaporuTakim | null;
  rakip?: PremiumOyuncuRaporuTakim | null;
  ic?: boolean;
  /** Normal süre skoru, oyuncunun takımının gözünden. */
  atti?: number;
  yedi?: number;
  sonuc?: string;
  penalti?: boolean;
  ilk11?: boolean;
  dakika?: number;
  gol?: number;
  asist?: number;
  /** Yalnız > 0 ve dakika ≥ 20. */
  puan?: number;
}

export interface PremiumOyuncuRaporuForm extends PremiumOyuncuRaporuYorumlu {
  maclar?: PremiumOyuncuRaporuMac[];
  macSayisi?: number;
  puanliMac?: number;
  ortalama?: number;
  son5?: number;
  onceki5?: number;
  fark?: number;
  yariBoyu?: number;
  /** YUKSELIS | DUSUS | DURAGAN | BILINMIYOR */
  egilim?: string;
  gol?: number;
  asist?: number;
  ilk11?: number;
  dakika?: number;
}

export interface PremiumOyuncuRaporuYetenek extends PremiumOyuncuRaporuYorumlu {
  genelPuan?: number;
  bazGenelPuan?: number;
  degisim?: number;
  /** ARTIS | DUSUS | SABIT | BILINMIYOR */
  yon?: string;
  degisenler?: { ad?: string; once?: number; simdi?: number; fark?: number }[];
  besgen?: { ad?: string; puan?: number; fark?: number }[];
  bazTarih?: string;
  sonTarih?: string;
  /**
   * GERÇEK pencere: taban görüntüden bugüne gün (kayıt 14 Ekim 2026'da başladı, ilk aylarda 365'ten kısa); tek
   * görüntüde yok.
   */
  pencereGun?: number;
  /** Yalnız 16 Aralık 2026 öncesi üretilen raporda (sabit 12; yeni yanıtta yok, yerine `pencereGun`). */
  pencereAy?: number;
}

export interface PremiumOyuncuRaporuDeger extends PremiumOyuncuRaporuYorumlu {
  guncelDeger?: number;
  guncelTarih?: string;
  /** YUKSELIYOR | DUSUYOR | SABIT | BILINMIYOR (±%15) */
  seyir?: string;
  degisimYuzde?: number;
  /** 12 ay önceki değer. */
  oncekiDeger?: number;
  zirve?: { deger?: number; tarih?: string } | null;
  gecmis?: { deger?: number; tarih?: string }[];
  sonKayitGun?: number;
  zirvede?: boolean;
  /** Güncelin zirveye yüzdesi. */
  zirveyeOran?: number;
  birim?: string;
  pencereAy?: number;
}

export interface PremiumOyuncuRaporuSakatlikKaydi {
  tur?: number;
  turAdi?: string;
  yil?: string;
  sebep?: string;
  sebepEn?: string;
  baslangic?: string;
  bitis?: string;
  kacirilanGun?: number;
  kacirilanMac?: number;
  takimlar?: PremiumOyuncuRaporuTakim[];
}

export interface PremiumOyuncuRaporuSahadaKalma extends PremiumOyuncuRaporuYorumlu {
  sakatlik?: {
    sayi?: number;
    toplamGun?: number;
    kacirilanMac?: number;
    enUzun?: { gun?: number; sebep?: string; baslangic?: string } | null;
    kayitlar?: PremiumOyuncuRaporuSakatlikKaydi[];
    suAnSakat?: boolean;
  } | null;
  ceza?: { sayi?: number; kacirilanMac?: number; kacirilanGun?: number } | null;
  /** Kulübün resmî maçlarında sahada kalma (pencere `baslangic`'tan bugüne). */
  kulup?: {
    takim?: PremiumOyuncuRaporuTakim | null;
    baslangic?: string;
    gelis?: string;
    takimMaci?: number;
    kadroda?: number;
    oynadi?: number;
    ilk11?: number;
    dakika?: number;
    oynamaOrani?: number;
    ilk11Orani?: number;
    /** Bir maçın dakikası bilinmiyorsa yok. */
    dakikaPayi?: number;
  } | null;
  kulupSebebi?: string;
  /** Pencerenin gün sayısı (365) ve ay karşılığı (12). */
  pencereAy?: number;
  pencereGun?: number;
}

export interface PremiumOyuncuRaporuKulupDonemi {
  takimId?: number;
  takim?: string;
  logo?: string;
  baslangicYili?: number;
  bitisYili?: number;
  /** "2019-2023", aynı yıl "2023", açık "2024-". */
  donem?: string;
  kiralik?: boolean;
  guncel?: boolean;
}

export interface PremiumOyuncuRaporuKariyer extends PremiumOyuncuRaporuYorumlu {
  kulupler?: PremiumOyuncuRaporuKulupDonemi[];
  kulupSayisi?: number;
  kiralikSayisi?: number;
  milli?: {
    takimId?: number;
    takim?: string;
    logo?: string;
    mac?: number;
    gol?: number;
    ilkYil?: number;
    sonYil?: number;
    guncelKadroda?: boolean;
  }[];
}

/** Başarılar: modele cümle yazdırılmaz (`yorum` hiç gelmez). */
export interface PremiumOyuncuRaporuBasarilar {
  toplam?: number;
  oduller?: { ad?: string; adet?: number; tur?: string; sonSezon?: string }[];
}

/** Bölümler sözleşmenin sırasıyla; verisi olmayan bölüm yok (gerekçesi `eksikler`'de). */
export interface PremiumOyuncuRaporuBolumleri {
  mevkiProfili?: PremiumOyuncuRaporuMevkiProfili;
  form?: PremiumOyuncuRaporuForm;
  yetenek?: PremiumOyuncuRaporuYetenek;
  deger?: PremiumOyuncuRaporuDeger;
  sahadaKalma?: PremiumOyuncuRaporuSahadaKalma;
  kariyer?: PremiumOyuncuRaporuKariyer;
  basarilar?: PremiumOyuncuRaporuBasarilar;
}

/**
 * Raporun içeriği (uygulamanın HAZIR gövdesi + satırın durumu + başlığın kaynağı): veri hesaplanmışsa gizliye
 * rağmen; verisiz satırda bölümsüz + `eksikler`, metin yok.
 */
export interface PremiumOyuncuRaporu {
  oyuncuId: number;
  id: number;
  durum: string;
  kunye?: PremiumOyuncuRaporuKunye | null;
  baslik?: string;
  /** MODEL | KOD — modelin başlığı kurallardan geçmediyse kodun başlığı ("<Ad> için scout raporu"). */
  baslikKaynagi?: string;
  giris?: string;
  bolumler?: PremiumOyuncuRaporuBolumleri;
  /** Yazılmayan bölüm → Türkçe gerekçe. */
  eksikler?: Record<string, string>;
  uretildi?: string;
}

export interface PremiumOyuncuRaporuDefterSatiri {
  zaman: string;
  basarili: boolean;
  /** ISTEK | YENILEME | ELLE */
  sebep?: string | null;
  model?: string | null;
  girdiToken?: number | null;
  ciktiToken?: number | null;
  maliyet?: number | null;
  sureMs?: number | null;
  hata?: string | null;
  isteyen?: string | null;
}

export interface PremiumOyuncuRaporuDetayi {
  satir: PremiumOyuncuRaporuSatiri;
  kunye?: PremiumOyuncuRaporuKunye | null;
  rapor?: PremiumOyuncuRaporu | null;
  defter: PremiumOyuncuRaporuDefterSatiri[];
}

export interface PremiumOyuncuRaporuUretYaniti {
  kuyrukta: boolean;
  id: number;
  /** Elle üretimde: yeni satır mı açıldı (yoksa var olan satır yeniden üretime işaretlendi). */
  yeni?: boolean;
  mesaj: string;
}

// ---- LEJYONER BÜLTENİ (V121, `/api/v1/admin/premium/lejyoner`; sözleşme 13) ----

/** Sunucunun satır durumu. */
export type PremiumLejyonerDurumu = "BEKLIYOR" | "ISLENIYOR" | "HAZIR" | "HATA" | "VERISIZ";
/** HAFTA = olağan bülten; RADAR = millî maç yaklaşırken "millî takım radarı" bölümüyle. */
export type PremiumLejyonerSurumu = "HAFTA" | "RADAR";

/** Bültenin ana sayıları (`veri.sayilar`; listede de). */
export interface PremiumLejyonerSayilari {
  oyuncu?: number;
  oynayan?: number;
  mac?: number;
  gol?: number;
  asist?: number;
  dakika?: number;
}

/** Hafta satırı (liste, ayrıntı ve gizle yanıtı aynı biçim). Null alan yazılmaz. */
export interface PremiumLejyonerSatiri {
  id: number;
  /** Raporlanan haftanın Pazartesisi (YYYY-AA-GG). */
  hafta: string;
  milliTakim: number;
  /** OTOMATIK | ELLE */
  sebep: string;
  surum: PremiumLejyonerSurumu | string;
  durum: PremiumLejyonerDurumu | string;
  gizli: boolean;
  /** Yeniden üretim istendi; HAZIR içerik yenisi yazılana kadar kalır. */
  yeniden: boolean;
  deneme: number;
  uretildi?: string;
  /** HATA ya da VERISIZ'in sebebi (yenilemede son geçici hata). */
  hata?: string;
  maliyetUsd?: number | null;
  sayilar?: PremiumLejyonerSayilari;
  baslik?: string;
}

export interface PremiumLejyonerListesi {
  /** En yeni hafta önce, en çok 52. */
  bultenler: PremiumLejyonerSatiri[];
  ayarlar: {
    acik: boolean;
    milliTakim: number;
    limit: number;
    radarGun: number;
    bildirim: boolean;
    /** Claude anahtarı var (üretim yapılabilir). */
    calisiyor: boolean;
  };
  /** Son biten haftanın Pazartesisi (Pazartesi 05:00'ten önce bir önceki). */
  sonHafta: string;
}

export interface PremiumLejyonerKart {
  id?: number;
  ad?: string;
  logo?: string;
}

/** Oyuncunun bir haftalık özeti. */
export interface PremiumLejyonerHaftasi {
  mac?: number;
  oynadi?: number;
  ilk11?: number;
  dakika?: number;
  gol?: number;
  asist?: number;
  sari?: number;
  kirmizi?: number;
  ortPuan?: number | null;
  milliMac?: number;
}

/** Oyuncunun haftadaki bir maçı (`maclar`). */
export interface PremiumLejyonerMaci {
  macId?: number;
  tarih?: string;
  ev?: boolean;
  takim?: PremiumLejyonerKart;
  rakip?: PremiumLejyonerKart;
  lig?: PremiumLejyonerKart;
  atti?: number;
  yedi?: number;
  /** G | B | M */
  sonuc?: string;
  ilk11?: boolean;
  oynadi?: boolean;
  dakika?: number;
  gol?: number;
  asist?: number;
  sari?: number;
  kirmizi?: number;
  puan?: number;
  milli?: boolean;
}

export interface PremiumLejyonerSakatligi {
  tur?: number | string;
  turAdi?: string;
  sebep?: string;
  baslangic?: string;
  bitis?: string;
  kacirdigiMac?: number;
}

/** Oyuncunun kartı (bölümler, oyuncu listesi, önizleme). */
export interface PremiumLejyonerOyuncu {
  id: number;
  ad?: string;
  foto?: string;
  mevki?: string;
  yas?: number;
  takim?: PremiumLejyonerKart;
  /** Kulübün ülkesi. */
  ulke?: { ad?: string; bayrak?: string };
  lig?: PremiumLejyonerKart;
  deger?: number;
  birim?: string;
  milliKadro?: boolean;
  /** Panelin elle listesinden (EKLE) geldi. */
  elle?: boolean;
  hafta?: PremiumLejyonerHaftasi;
  maclar?: PremiumLejyonerMaci[];
  sakatliklar?: PremiumLejyonerSakatligi[];
  // Bölüme özgü alanlar.
  /** lejyoner: skor = 3·gol + 2·asist + 2·max(0, ort − 6,5) + 0,5·ilk 11. */
  skor?: number;
  /** oynamayanlar: SAKAT | CEZALI | YEDEKTE | MAC_YOK. */
  sebep?: string;
  sebepMetni?: string;
  /** sakatlananlar. */
  tur?: number | string;
  turAdi?: string;
  baslangic?: string;
  bitis?: string;
  /** deger: pencere başındaki ve bugünkü değer. */
  once?: number;
  simdi?: number;
  fark?: number;
  yuzde?: number;
}

export interface PremiumLejyonerMilliMac {
  macId?: number;
  tarih?: string;
  ev?: PremiumLejyonerKart;
  deplasman?: PremiumLejyonerKart;
  lig?: PremiumLejyonerKart;
}

/** Bölümler (yalnız verisi olanlar). */
export interface PremiumLejyonerBolumleri {
  lejyoner?: PremiumLejyonerOyuncu;
  golAsist?: PremiumLejyonerOyuncu[];
  puanlar?: PremiumLejyonerOyuncu[];
  oynamayanlar?: PremiumLejyonerOyuncu[];
  sakatlananlar?: PremiumLejyonerOyuncu[];
  deger?: PremiumLejyonerOyuncu[];
  milliRadar?: { maclar?: PremiumLejyonerMilliMac[]; kadro?: PremiumLejyonerOyuncu[] };
}

export interface PremiumLejyonerVeri {
  hafta?: string;
  baslangic?: string;
  bitis?: string;
  surum?: string;
  milliTakim?: { id?: number; ad?: string; taslak?: boolean };
  sayilar?: PremiumLejyonerSayilari;
  bolumler?: PremiumLejyonerBolumleri;
  oyuncular?: PremiumLejyonerOyuncu[];
  milliMaclar?: PremiumLejyonerMilliMac[];
}

/** Modelin metni: başlık, giriş ve bölüm başına en çok bir cümle. */
export interface PremiumLejyonerMetin {
  baslik?: string;
  giris?: string;
  bolumler?: Record<string, string>;
  /** MODEL | KOD ("Lejyoner bülteni: 7-13 Aralık"; modelinki kurallardan geçmedi). */
  baslikKaynagi?: string;
}

export interface PremiumLejyonerDefterSatiri {
  zaman: string;
  sebep?: string;
  basarili: boolean;
  model?: string;
  girdiToken?: number;
  ciktiToken?: number;
  maliyetUsd?: number;
  sureMs?: number;
  hata?: string;
  /** Elle isteyen yöneticinin kullanıcı adı. */
  isteyen?: string;
}

/** Bir bülten: satır + veri + metin (gizliye rağmen) + üretim defteri. */
export interface PremiumLejyonerDetayi extends PremiumLejyonerSatiri {
  veri: PremiumLejyonerVeri;
  metin: PremiumLejyonerMetin;
  defter: PremiumLejyonerDefterSatiri[];
}

export interface PremiumLejyonerUretYaniti {
  kuyrukta: boolean;
  id: number;
  hafta?: string;
  mesaj: string;
}

export type PremiumLejyonerIslem = "EKLE" | "CIKAR";

/** Elle liste satırı: EKLE kuralları atlar, CIKAR her şeyi ezer (oyuncu başına tek satır). */
export interface PremiumLejyonerListeSatiri {
  oyuncuId: number;
  islem: PremiumLejyonerIslem | string;
  ad?: string;
  not?: string;
  yapanId?: number;
  olusturuldu?: string | null;
}

/** Motorun bugünkü listesi (son 7 gün, elle listeyle). */
export interface PremiumLejyonerOnizleme {
  baslangic: string;
  bitis: string;
  /** Kurallardan geçen aday sayısı (oyuncu sınırından önce). */
  aday?: number;
  milliTakim?: { id?: number; ad?: string; taslak?: boolean } | null;
  ulke?: { id?: number; ad?: string; bayrak?: string } | null;
  oyuncular: PremiumLejyonerOyuncu[];
  /** Elle listedeki CIKAR kimlikleri (listede yoklar). */
  cikarilanlar: number[];
}

// ---- ORANLAR (`/api/v1/admin/oranlar/*`; ayrıntılı oyunlar V117) ----

export interface OranSporDurumu {
  spor: string;
  programda: number;
  fiksturde: number;
  eslesen: number;
  eslesmeyen: string[];
}

/** V117: ayrıntılı oranların ("Tüm oranlar") sayaçları (eski sunucuda yok). */
export interface OranDetayDurumu {
  bugunIstek: number;
  bugunKredi: number;
  tavan: number;
  acik: boolean;
  macSayisi: number;
  sonCekim?: string | null;
  sonHata?: string | null;
  sonHataAni?: string | null;
  ucusta: number;
}

export interface OranDurumu {
  sonTazeleme?: string | null;
  /** Sayacın Türkiye günü (YYYY-AA-GG). */
  gun: string;
  bugunIstek: number;
  bugunKredi: number;
  gunlukIstekTavani: number;
  sonTurMac: number;
  sonTurEslesen: number;
  sonHata?: string | null;
  sonHataAni?: string | null;
  sporlar?: OranSporDurumu[] | null;
  detay?: OranDetayDurumu | null;
  /** V139: oranların o anki kaynağı; sayaç ve tavan o kaynağın. Eski api-1'de alan yok. */
  kaynak?: "IDDAA" | "KREDILI";
}

/** V117: ayrıntılarda görülen oyun (adlar sağlayıcının). */
export interface OranOyunu {
  ad: string;
  spor: string;
  macSayisi: number;
  gruplar: string[];
  secenekler: string[];
}

// ---- Teleskor: akış denetimi (V132) ----

export type IcerikTuru = "GONDERI" | "YORUM" | "SOHBET";
export type CezaTuru = "YOK" | "UYARI" | "SUSTUR" | "HESAP";

export interface AkisDenetimOzeti {
  sebepler: { kod: string; ad: string; kural: string }[];
  /** Paylaşım yasağı süreleri (saat); 0 = yalnız uyarı. */
  basamaklar: number[];
  bahisSitesiSaat: number;
  gecerlilikGun: number;
  sikayet: number;
  supheli: number;
  foto: { acik: boolean; anahtar: boolean; bugun: number; gunluk: number };
}

export interface AkisYazari {
  id: number;
  kullaniciAdi?: string;
  onayli: boolean;
  yonetici: boolean;
  durum: string;
  yasakBitis?: string | null;
  /** Süresi dolmamış ihlal sayısı. */
  ihlal: number;
}

export interface AkisSatiri {
  tur: "GONDERI" | "YORUM";
  id: number;
  metin?: string | null;
  macId?: number | null;
  mac?: string;
  lig?: string;
  kategori?: string;
  tahmin?: string;
  zaman: string;
  kaldirildi?: string | null;
  begeni?: number;
  yorum?: number;
  hassasYazar?: boolean;
  hassasModerasyon?: boolean;
  haber?: boolean;
  sikayet: number;
  foto?: "BEKLIYOR" | "TEMIZ" | "SUPHELI" | "HATA";
  fotoBulgu?: "KUPON" | "BAHIS_SITESI" | "UYGUNSUZ" | null;
  fotoGuven?: number | null;
  gonderiId?: number | null;
  gonderiMetni?: string | null;
  haberBaslik?: string | null;
  haberSlug?: string | null;
  yazar: AkisYazari;
  medya?: TeleskorGonderiMedyasi[];
}

export interface AkisDenetimSayfasi {
  satirlar: AkisSatiri[];
  sonraki?: number | null;
}

export interface IhlalKaydi {
  id: number;
  userId: number;
  kullaniciAdi?: string;
  tur: IcerikTuru;
  icerikId: number;
  sebep: string;
  sebepAdi: string;
  aciklama?: string | null;
  metin?: string | null;
  medya: number;
  macId?: number | null;
  icerikTarihi: string;
  basamak: number;
  ceza: CezaTuru;
  saat?: number | null;
  yasakBitis?: string | null;
  rozetAlindi: boolean;
  yapan?: string | null;
  zaman: string;
  gecerli: boolean;
  geriAlindi?: string | null;
  geriAlan?: string | null;
  geriAlmaSebebi?: string | null;
}

export interface IhlalDefteri {
  satirlar: IhlalKaydi[];
  sonraki?: number | null;
}

export interface KaldirmaOnizlemesi {
  uye: {
    id: number;
    kullaniciAdi?: string;
    onayli: boolean;
    yonetici: boolean;
    durum: string;
    yasakBitis?: string;
  };
  oneri: { basamak: number; ceza: CezaTuru; saat?: number; cezaMetni: string; oncekiKapsam: boolean };
  gecmis: IhlalKaydi[];
}

export interface KaldirmaIstegi {
  tur: IcerikTuru;
  id: number;
  sebep: string;
  aciklama?: string;
  ceza: "ONERILEN" | CezaTuru;
  saat?: number;
  rozetAl?: boolean;
}

export interface KaldirmaSonucu {
  ihlalId: number;
  userId: number;
  kullaniciAdi?: string;
  basamak: number;
  ceza: CezaTuru;
  saat?: number | null;
  oncekiKapsam: boolean;
  rozetAlindi: boolean;
  cezaMetni: string;
}
