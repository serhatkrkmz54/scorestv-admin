"use client";

import { useCallback, useEffect, useState, useRef, useSyncExternalStore } from "react";
import {
  apiTeleskorUsers,
  apiTeleskorUser,
  apiTeleskorCreateUser,
  apiTeleskorChangeRole,
  apiTeleskorUserStatus,
  apiTeleskorPoints,
  apiTeleskorAdjustPoints,
  apiTeleskorUserDuzenle,
  apiTeleskorKilitAc,
  apiTeleskorAvatarSil,
  apiTeleskorOnayRozeti,
  apiTeleskorSustur,
  apiTeleskorSusturmayiKaldir,
  apiTeleskorUserProfil,
  apiTeleskorSifreBaglantisi,
  ApiError,
} from "@/lib/api-client";
import type {
  TeleskorUserSummary,
  TeleskorUserDetail,
  TeleskorUserProfil,
  TeleskorFavori,
  TeleskorFavoriTuru,
  TeleskorPointAccount,
  TeleskorRole,
} from "@/lib/types";
import { formatDate } from "@/lib/format";
import Zaman from "@/components/Zaman";
import TeleskorOturumlar from "@/components/TeleskorOturumlar";
import TeleskorHareketGecmisi from "@/components/TeleskorHareketGecmisi";
import TeleskorModerasyon from "@/components/TeleskorModerasyon";
import TeleskorIcNotlar from "@/components/TeleskorIcNotlar";
import TeleskorOnayModal from "./TeleskorOnayModal";
import TeleskorSifreModal from "./TeleskorSifreModal";

const ROL_TR: Record<TeleskorRole, string> = {
  USER: "Üye",
  EDITOR: "Editör",
  ADMIN: "Yönetici",
  SEO: "SEO danışmanı",
};

const DURUM_TR: Record<string, string> = {
  ACTIVE: "Aktif",
  SELF_DEACTIVATED: "Kendi dondurdu",
  SUSPENDED: "Kapatıldı",
  DELETION_PENDING: "Silme bekliyor",
  ANONYMIZED: "Anonimleştirildi",
};

/** Üye listesi süzgeçleri; değerler sunucunun beklediği kodlar. */
const SUZGEC_ALANLARI = [
  { anahtar: "status", etiket: "Durum", secenekler: Object.entries(DURUM_TR) },
  { anahtar: "role", etiket: "Rol", secenekler: Object.entries(ROL_TR) },
  {
    anahtar: "emailVerified",
    etiket: "E-posta",
    secenekler: [
      ["true", "doğrulanmış"],
      ["false", "doğrulanmamış"],
    ],
  },
  {
    anahtar: "bagliHesap",
    etiket: "Bağlı hesap",
    secenekler: [
      ["GOOGLE", "Google"],
      ["APPLE", "Apple"],
      ["YOK", "yok (yalnız şifre)"],
    ],
  },
  {
    anahtar: "platform",
    etiket: "Açık oturum",
    secenekler: [
      ["IOS", "iOS"],
      ["ANDROID", "Android"],
      ["WEB", "Web"],
      ["YOK", "hiç yok"],
    ],
  },
  {
    anahtar: "sonGorulme",
    etiket: "Son görülme",
    secenekler: [
      ["GUN", "son 24 saat"],
      ["HAFTA", "son 7 gün"],
      ["AY", "son 30 gün"],
      ["PASIF", "30 günden eski"],
      ["HIC", "hiç görülmedi"],
    ],
  },
] as const;

type SuzgecAnahtari = (typeof SUZGEC_ALANLARI)[number]["anahtar"];
type Suzgec = Record<SuzgecAnahtari, string>;
const SUZGEC_ANAHTARLARI = SUZGEC_ALANLARI.map((a) => a.anahtar);
const BOS_SUZGEC = Object.fromEntries(SUZGEC_ANAHTARLARI.map((k) => [k, ""])) as Suzgec;

// Adres çubuğunun arama dizesi: sunucuda ve hidrasyonda null, istemcide
// window'dan (`useSyncExternalStore` hidrasyondan sonra kendisi yeniden çizer).
// Dinleme yok: dize yalnız süzgeçler okunana kadar kullanılıyor.
const adresDinlemesiYok = () => () => {};
const adresSorgusu = () => window.location.search;
const sunucudaAdresYok = () => null;

/**
 * Telepuan hareket türlerinin Türkçesi.
 *
 * <p>Sunucu ham kodu döndürüyor (`CARK_ODUL`) — bilerek: tür metin olarak
 * saklanıyor ve yeni tür eklemek ALTER TABLE istemesin diye enum değil.
 * Çeviri gösterim tarafının işi.
 *
 * <p>TANINMAYAN TÜR HAM GÖSTERİLİYOR, gizlenmiyor: sunucuya yeni bir tür
 * eklendiğinde ekranda boşluk değil kodun kendisi çıksın ve buraya
 * eklenmesi gerektiği görünsün.
 */
const TUR_TR: Record<string, string> = {
  KAYIT_BONUS: "Hoş geldin bonusu",
  CARK_ODUL: "Günlük çark",
  GUNLUK_GIRIS: "Günlük giriş ödülü",
  ANKET_KATILIM: "Skor tahmini katılımı",
  ANKET_IADE: "Skor tahmini iadesi",
  ANKET_ODUL: "Skor tahmini ödülü",
  MVP_ODUL: "Maçın oyuncusu ödülü",
  GOL_YAGMURU_ODUL: "GOLinko ödülü",
  KDD_ODUL: "Kim Daha Değerli? ödülü",
  GONDERI_ODUL: "Tahmin/kupon ödülü",
  DAVET_ODUL: "Davet ödülü",
  MAC_PAYLASIM: "Maç paylaşımı",
  PREMIUM_YARISMA: "Premium haftalık yarışma ödülü",
  MARKET_ALIM: "Market alışverişi",
  MARKET_IADE: "Market iadesi",
  ADMIN_EKLEME: "Yönetici ekledi",
  ADMIN_DUSME: "Yönetici düştü",
};

/** Favori türlerinin başlıkları — ekrandaki sıra da bu. */
const FAVORI_TR: { tur: TeleskorFavoriTuru; baslik: string }[] = [
  { tur: "TEAM", baslik: "Takımlar" },
  { tur: "LEAGUE", baslik: "Ligler" },
  { tur: "PLAYER", baslik: "Oyuncular" },
  { tur: "COACH", baslik: "Teknik direktörler" },
  { tur: "REFEREE", baslik: "Hakemler" },
  { tur: "DISLIKED_TEAM", baslik: "Sevmediği takımlar" },
  { tur: "MATCH", baslik: "Takip ettiği maçlar" },
];

/**
 * Tek favori kartı — yuvarlak görsel + ad + alt yazı.
 *
 * <p>ADI ÇÖZÜLEMEYEN KAYIT DA ÇİZİLİYOR (`#123`, soluk): favori satırı
 * veritabanında duruyor ve gizlenirse panelde "bu kullanıcının 5 değil 4
 * favorisi var" gibi görünürdü. Sebebi tooltip'te yazıyor.
 */
function FavoriKarti({ f }: { f: TeleskorFavori }) {
  const bilinmiyor = !f.katalogda || !f.ad;
  return (
    <div
      title={
        bilinmiyor
          ? `#${f.id} — adı çözülemedi (kayıt katalogda yok ya da motora ulaşılamadı)`
          : `#${f.id}${f.spor ? ` · ${f.spor === "BASKETBALL" ? "Basketbol" : "Futbol"}` : ""}`
      }
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        padding: "6px 10px 6px 6px",
        border: "1px solid var(--border, #e5e7eb)",
        borderRadius: 999,
        maxWidth: 260,
      }}
    >
      {/* next/image DEĞİL: görseller Teleskor motorunun ve sağlayıcının
          alan adlarından geliyor ve o liste önceden bilinmiyor —
          next.config'e her yeni alan adını eklemek gerekirdi. Optimize
          edilmemiş 28 pikselik bir logo bunu hak etmiyor.
          Görsel YOKSA <img> hiç çizilmiyor: olmayan bir yer tutucu
          dosyaya işaret etmek her kartta 404 üretirdi. */}
      {f.gorsel ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={f.gorsel}
          alt=""
          width={28}
          height={28}
          style={{
            borderRadius: "50%",
            objectFit: "contain",
            background: "#fff",
            flex: "0 0 auto",
          }}
          onError={(e) => {
            // Sağlayıcının görseli kırıksa kırık ikon göstermek yerine gizle.
            (e.currentTarget as HTMLImageElement).style.visibility = "hidden";
          }}
        />
      ) : (
        <div
          aria-hidden
          style={{
            width: 28,
            height: 28,
            borderRadius: "50%",
            background: "var(--border, #e5e7eb)",
            flex: "0 0 auto",
          }}
        />
      )}
      <div style={{ minWidth: 0 }}>
        <div
          style={{
            fontSize: 13,
            fontWeight: 600,
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
            opacity: bilinmiyor ? 0.6 : 1,
          }}
        >
          {f.ad ?? `#${f.id}`}
        </div>
        {f.altYazi && (
          <div className="muted" style={{ fontSize: 11.5 }}>
            {f.altYazi}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Üye detayındaki bir işlem satırı: solda ne olduğu, sağda düğmeler.
 *
 * <p>Ayrı bir bileşen çünkü dört yerde birebir aynı düzen gerekiyor ve
 * inline yazılsaydı biri değiştirilirken diğerleri geride kalırdı — dört
 * satır dört farklı hizada duran bir ekran, hiç gruplanmamış olandan
 * daha kötüdür.
 *
 * @param ayrac üstüne çizgi çeker — geri alınamaz işlemleri ayırmak için
 * @param not   düğmelerin altında küçük açıklama
 */
/** Bağlı hesap kodları okunur adla ("GOOGLE" → "Google"). */
function saglayicilar(kodlar: string[]): string {
  const ad: Record<string, string> = { GOOGLE: "Google", APPLE: "Apple" };
  return kodlar.map((k) => ad[k] ?? k).join(", ");
}

function IslemSatiri({
  baslik,
  children,
  ayrac = false,
  not,
}: {
  baslik: string;
  children: React.ReactNode;
  ayrac?: boolean;
  not?: string;
}) {
  return (
    <div
      style={{
        display: "flex",
        gap: 12,
        alignItems: "flex-start",
        padding: "10px 0",
        borderTop: ayrac ? "1px solid var(--border)" : undefined,
        marginTop: ayrac ? 6 : undefined,
      }}
    >
      <div
        className="muted"
        style={{
          width: 88,
          flexShrink: 0,
          fontSize: 12.5,
          fontWeight: 600,
          paddingTop: 6,
        }}
      >
        {baslik}
      </div>
      <div style={{ flex: 1 }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {children}
        </div>
        {not && (
          <div className="muted" style={{ fontSize: 11.5, marginTop: 6 }}>
            {not}
          </div>
        )}
      </div>
    </div>
  );
}

const BOS_YENI = {
  firstName: "",
  lastName: "",
  username: "",
  email: "",
  password: "",
  phone: "",
  role: "USER" as TeleskorRole,
  reason: "",
};

/**
 * TELESKOR — üye yönetimi.
 *
 * <p>ScoresTV'nin "Üyeler" ekranıyla karıştırma: ayrı servis, ayrı
 * veritabanı, ayrı roller. Aynı e-posta iki sistemde iki farklı kişi
 * olabilir.
 *
 * <p>Her yıkıcı işlem <b>gerekçe</b> istiyor — Teleskor tarafında zorunlu
 * ve zincirli denetim kaydına yazılıyor. Gerekçe kutusu boş bırakılamıyor;
 * bu bir form nezaketi değil, sunucunun şartı.
 */
export default function TeleskorUsersClient() {
  const [rows, setRows] = useState<TeleskorUserSummary[]>([]);
  const [toplam, setToplam] = useState(0);
  const [sayfa, setSayfa] = useState(0);
  const [arama, setArama] = useState("");
  const [q, setQ] = useState("");
  const [sirala, setSirala] = useState("");
  // SÜZGEÇLER — adres çubuğunda da tutulur (paylaşılabilir bağlantı,
  // yenilemede kaybolmaz; Kitle sayfası "görülen" sayılarından buraya bağlanır).
  const [suzgec, setSuzgec] = useState<Suzgec>(BOS_SUZGEC);
  const [suzgecHazir, setSuzgecHazir] = useState(false);
  const [loading, setLoading] = useState(true);
  const [hata, setHata] = useState<string | null>(null);

  /// AÇILAN üye — modalı ANINDA açmak için.
  ///
  /// `secili` ancak iki istek dönünce doluyor; modal yalnız ona baksaydı
  /// "Aç"a basıldıktan sonra bir süre hiçbir şey olmamış gibi görünürdü.
  /// Bu alan dokunulur dokunulmaz doluyor, modal açılıyor ve içinde
  /// "Yükleniyor…" yazıyor.
  const [acilan, setAcilan] = useState<TeleskorUserSummary | null>(null);
  const [secili, setSecili] = useState<TeleskorUserDetail | null>(null);
  const [puanlar, setPuanlar] = useState<TeleskorPointAccount | null>(null);

  // PROFİL DÖKÜMÜ AYRI YÜKLENİYOR — favori adları Teleskor motorundan
  // çözülüyor ve motor yavaşsa hesap bilgisi onu beklememeli. `null`
  // "henüz gelmedi", `false` "alınamadı" demek: ikisi ekranda farklı
  // yazıyor, çünkü "yükleniyor" ile "hata" aynı şey değil.
  const [profil, setProfil] = useState<TeleskorUserProfil | null>(null);
  const [profilHata, setProfilHata] = useState<string | null>(null);
  const [yeniAcik, setYeniAcik] = useState(false);
  const [yeni, setYeni] = useState({ ...BOS_YENI });
  const [islemde, setIslemde] = useState(false);

  // DÜZENLEME FORMU — modal içinde açılıyor, ayrı pencere DEĞİL.
  // Üçüncü bir katman (detay modalı > düzenleme modalı > onay modalı)
  // Esc sırasını da kapatma davranışını da anlaşılmaz kılardı.
  const [duzenle, setDuzenle] = useState<{
    firstName: string;
    lastName: string;
    username: string;
    email: string;
    phone: string;
    reason: string;
  } | null>(null);

  // TELEPUAN MODALI. Eskiden üç ayrı prompt() zinciriydi (miktar →
  // açıklama → gerekçe): tarayıcının kendi kutusu, geri dönüş yok, yanlış
  // yazınca baştan. Üçü tek formda.
  const [puanModal, setPuanModal] = useState<1 | -1 | null>(null);

  // GEREKÇE MODALI — rol değiştirme ve hesap işlemleri için.
  // `onayla` durumda tutuluyor: her çağıran kendi işini veriyor, modal
  // yalnız gerekçeyi topluyor.
  // Şifre: yöneticinin belirlediği şifre penceresi + son işlemin sonucu (kartta gösterilir).
  const [sifreModal, setSifreModal] = useState(false);
  const [sifreBilgi, setSifreBilgi] = useState<string | null>(null);
  const [onayModal, setOnayModal] = useState<{
    baslik: string;
    uyari: string;
    /** Susturma için süre seçimi; diğer işlemlerde yok. */
    secim?: {
      etiket: string;
      varsayilan: string;
      secenekler: { deger: string; etiket: string }[];
    };
    /** Gerekçenin etiketi: susturmada metin KULLANICIYA gösteriliyor. */
    alanEtiketi?: string;
    alanIpucu?: string;
    onayla: (gerekce: string, secilen: string) => Promise<void>;
  } | null>(null);

  // Süzgeç hızlı değişince geç gelen ESKİ yanıt yenisinin üstüne yazmasın.
  const istekNo = useRef(0);
  // Durum yazımları yalnız söz geri çağrılarında (efektten çağrılıyor). "Yükleniyor"u
  // açan yazım burada değil: açılışta loading zaten true, ölçüt değişince aşağıda
  // çizim sırasında, işlemlerden sonraki tazelemede yenile()'de açılıyor.
  const load = useCallback(() => {
    // Adres çubuğundaki süzgeçler okunmadan istek yok (yanlış liste + titreme).
    if (!suzgecHazir) return Promise.resolve();
    const no = ++istekNo.current;
    return apiTeleskorUsers({ q, page: sayfa, size: 20, sirala, ...suzgec })
      .then((p) => {
        if (no !== istekNo.current) return;
        setRows(p.content);
        setToplam(p.totalElements);
        setHata(null);
      })
      .catch((e) => {
        if (no !== istekNo.current) return;
        setHata(e instanceof ApiError ? e.message : "Üyeler alınamadı.");
      })
      .finally(() => {
        if (no === istekNo.current) setLoading(false);
      });
  }, [q, sayfa, sirala, suzgec, suzgecHazir]);

  const yenile = useCallback(() => {
    if (!suzgecHazir) return Promise.resolve();
    setLoading(true);
    return load();
  }, [load, suzgecHazir]);

  // İlk açılışta adres çubuğundaki süzgeçler (useSearchParams yerine
  // window: Suspense sınırı gerekmez); sonra her değişiklik adrese yazılır.
  // Efekt yerine çizim sırasında: adres hidrasyondan sonra gelir, bir kez okunur.
  const adres = useSyncExternalStore(adresDinlemesiYok, adresSorgusu, sunucudaAdresYok);
  if (adres !== null && !suzgecHazir) {
    const sp = new URLSearchParams(adres);
    const ilk = { ...BOS_SUZGEC };
    for (const k of SUZGEC_ANAHTARLARI) ilk[k] = sp.get(k) ?? "";
    setSuzgec(ilk);
    setQ(sp.get("q") ?? "");
    setArama(sp.get("q") ?? "");
    setSirala(sp.get("sirala") ?? "");
    setSuzgecHazir(true);
  }

  // Liste ölçütü değişince (load yeniden kurulup efekt çalışacak) "Yükleniyor" açılır;
  // eskiden load'un kendi başındaki yazımdı. Süzgeçler okunmadan load istek atmıyordu.
  const [oncekiOlcut, setOncekiOlcut] = useState({ q, sayfa, sirala, suzgec, suzgecHazir });
  if (
    !Object.is(oncekiOlcut.q, q) ||
    !Object.is(oncekiOlcut.sayfa, sayfa) ||
    !Object.is(oncekiOlcut.sirala, sirala) ||
    !Object.is(oncekiOlcut.suzgec, suzgec) ||
    !Object.is(oncekiOlcut.suzgecHazir, suzgecHazir)
  ) {
    setOncekiOlcut({ q, sayfa, sirala, suzgec, suzgecHazir });
    if (suzgecHazir) setLoading(true);
  }
  useEffect(() => {
    if (!suzgecHazir) return;
    const sp = new URLSearchParams();
    if (q) sp.set("q", q);
    if (sirala) sp.set("sirala", sirala);
    for (const k of SUZGEC_ANAHTARLARI) if (suzgec[k]) sp.set(k, suzgec[k]);
    const yeni = `${window.location.pathname}${sp.size ? `?${sp}` : ""}`;
    if (yeni !== `${window.location.pathname}${window.location.search}`) {
      window.history.replaceState(null, "", yeni);
    }
  }, [q, sirala, suzgec, suzgecHazir]);

  function suzgecDegistir(k: SuzgecAnahtari, v: string) {
    setSayfa(0);
    setSuzgec((s) => ({ ...s, [k]: v }));
  }
  const suzgecSayisi = SUZGEC_ANAHTARLARI.filter((k) => suzgec[k]).length;

  useEffect(() => {
    load();
  }, [load]);

  // MODAL AÇIKKEN: Esc kapatıyor, arka plan KAYDIRILMIYOR.
  //
  // İkincisi görsel bir ayrıntı değil: kilit olmasaydı modalın içindeki
  // hareket listesinin sonuna gelince tekerlek arkadaki üye tablosunu
  // kaydırmaya başlardı ve modal kapanınca liste bambaşka bir yerde
  // olurdu.
  useEffect(() => {
    if (!secili) return;
    const onKey = (e: KeyboardEvent) => {
      // ÜSTTEKİ modal varsa Esc onu kapatıyor; detay modalı açık kalıyor.
      // Tek kural olsaydı "vazgeç"e basmak yerine Esc'e basan kullanıcı
      // iki pencereyi birden kapatır ve baştan başlardı.
      if (e.key !== "Escape") return;
      if (puanModal !== null) {
        setPuanModal(null);
        return;
      }
      if (onayModal) {
        setOnayModal(null);
        return;
      }
      if (sifreModal) {
        setSifreModal(false);
        return;
      }
      kapat();
    };
    window.addEventListener("keydown", onKey);
    const oncekiOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      // Eski değere DÖNÜLÜYOR, boşaltılmıyor: başka bir yer kilidi
      // koymuşsa onu kaldırmış olurduk.
      document.body.style.overflow = oncekiOverflow;
    };
  }, [secili, puanModal, onayModal, sifreModal]);

  function kapat() {
    setSifreModal(false);
    setSifreBilgi(null);
    setAcilan(null);
    setSecili(null);
    setPuanlar(null);
    setProfil(null);
    setProfilHata(null);
    setDuzenle(null);
  }

  async function detayAc(u: TeleskorUserSummary) {
    // Modal ANINDA açılıyor; içerik geldikçe doluyor.
    if (acilan?.id !== u.id) setSifreBilgi(null);
    setAcilan(u);
    setSecili(null);
    setPuanlar(null);
    setProfil(null);
    setProfilHata(null);
    // Profil dökümü BEKLENMİYOR (await yok): motor yavaş olabilir ve
    // hesap bilgisi ile düğmeler onu beklerse yönetim işi gecikirdi.
    apiTeleskorUserProfil(u.id)
      .then(setProfil)
      .catch((e) =>
        setProfilHata(
          e instanceof ApiError ? e.message : "Profil bilgisi alınamadı.",
        ),
      );
    try {
      // İkisi PARALEL: sıralı olsaydı pencere iki gidiş-dönüş bekletirdi
      // ve ikisi birbirine bağlı değil.
      const [d, p] = await Promise.all([
        apiTeleskorUser(u.id),
        apiTeleskorPoints(u.id),
      ]);
      setSecili(d);
      setPuanlar(p);
    } catch (e) {
      setHata(e instanceof ApiError ? e.message : "Üye açılamadı.");
    }
  }

  /** Önerilen yol: şifreyi kullanıcı kendisi belirler (e-postadaki bağlantı/kod, 24 saat). */
  function sifreBaglantisi(u: TeleskorUserDetail) {
    setOnayModal({
      baslik: u.hasPassword ? "Yeni şifre bağlantısı gönder" : "Şifre oluşturma bağlantısı gönder",
      uyari:
        `${u.email} adresine şifre belirleme bağlantısı ve 6 haneli kod gider (24 saat geçerli, tek kullanımlık). ` +
        (u.hasPassword
          ? "Kullanıcı yeni şifresini kendisi belirler; belirleyince açık oturumları kapanır."
          : "Hesap şu an yalnız Google/Apple ile giriyor: kullanıcı bir şifre oluşturur, sosyal girişi de sürer. Şifreyi oluşturunca açık oturumları kapanır.") +
        " Şifreyi kimse görmez.",
      onayla: async (gerekce) => {
        await apiTeleskorSifreBaglantisi(u.id, gerekce);
        setSifreBilgi(`Bağlantı ${u.email} adresine gönderildi (24 saat geçerli).`);
      },
    });
  }

  function rolDegistir(u: TeleskorUserDetail, rol: TeleskorRole) {
    setOnayModal({
      baslik: `Rolü "${ROL_TR[rol]}" yap`,
      uyari:
        rol === "ADMIN"
          ? `${u.username} TÜM yönetim uçlarına erişecek. Rol değişikliği ` +
            "kullanıcının oturumlarını yenilenmeye zorlar."
          : rol === "SEO"
            ? `${u.username} panele girebilecek ama YALNIZ Site Haritası ekranını görecek ` +
              "(başka hiçbir yönetim işlemi yapamaz). Oturumları yenilenmeye zorlanacak."
          : `${u.username} kullanıcısının rolü değişecek ve oturumları ` +
            "yenilenmeye zorlanacak.",
      onayla: async (gerekce) => {
        await apiTeleskorChangeRole(u.id, rol, gerekce);
        await detayAc(u);
        await yenile();
      },
    });
  }

  function durumIslemi(
    u: TeleskorUserDetail,
    islem: "disable" | "enable" | "revoke-sessions",
  ) {
    const [baslik, uyari] =
      islem === "disable"
        ? [
            "Hesabı kapat",
            `${u.username} hesabı kapatılacak ve açık oturumları ANINDA düşecek.`,
          ]
        : islem === "enable"
          ? ["Hesabı aç", `${u.username} hesabı yeniden açılacak.`]
          : [
              "Oturumları kapat",
              `${u.username} kullanıcısının TÜM oturumları kapatılacak. ` +
                "Hesap ele geçirilmiş şüphesinde kullanılır; kullanıcı her " +
                "cihazda yeniden giriş yapmak zorunda kalır.",
            ];
    setOnayModal({
      baslik,
      uyari,
      onayla: async (gerekce) => {
        await apiTeleskorUserStatus(u.id, islem, gerekce);
        await detayAc(u);
        await yenile();
      },
    });
  }

  function kilitAc(u: TeleskorUserDetail) {
    setOnayModal({
      baslik: "Kaba kuvvet kilidini aç",
      uyari:
        `${u.username} şifresini üst üste yanlış girdiği için 15 dakika ` +
        "bekliyor olabilir. Kilit açılınca hemen deneyebilir.",
      onayla: async (gerekce) => {
        await apiTeleskorKilitAc(u.id, gerekce);
      },
    });
  }

  /**
   * ONAYLI HESAP ROZETİ.
   *
   * Uyarı metni bilerek uzun: bu düğme "doğrulanmış e-posta" gibi teknik
   * bir işaret değil, uygulamada herkesin gördüğü bir GÜVEN işareti.
   * Yanlış verilirse kullanıcılar sahte bir hesaba gerçek sanıp güvenir.
   */
  function onayRozeti(u: TeleskorUserDetail) {
    const verilecek = !u.onayli;
    setOnayModal({
      baslik: verilecek ? "Onaylı hesap rozeti ver" : "Onaylı hesap rozetini geri al",
      uyari: verilecek
        ? `${u.username} hesabı uygulamada ONAYLI görünecek. Bu rozet bir ` +
          "KİMLİK iddiasıdır ('bu hesap gerçekten o kulüp, o gazeteci'), " +
          "e-posta doğrulaması DEĞİL — o zaten neredeyse her hesapta var. " +
          "Kimliği doğrulamadan verme: kullanıcılar rozete bakıp güveniyor."
        : `${u.username} hesabının onay rozeti kaldırılacak. Kullanıcının ` +
          "oturumları KAPANMIYOR; rozet token'da taşınmıyor.",
      onayla: async (gerekce) => {
        await apiTeleskorOnayRozeti(u.id, verilecek, gerekce);
        await detayAc(u);
        await yenile();
      },
    });
  }

  /**
   * SUSTURMA — süreli yazma yasağı.
   *
   * <p>Gerekçe kutusunun etiketi burada bilerek farklı: bu metin denetim
   * kaydına GİRMEKLE KALMIYOR, kullanıcının ekranında birebir görünüyor.
   * "Denetim kaydına yazılır" ipucu bırakılsaydı moderatör kendi
   * notlarını yazardı ("üçüncü uyarı, bir dahakine ban") ve cezalandırılan
   * kişi onu okurdu.
   */
  function sustur(u: TeleskorUserDetail) {
    setOnayModal({
      baslik: "Kullanıcıyı sustur",
      uyari:
        `${u.username} seçilen süre boyunca gönderi, yorum ve sohbet ` +
        "mesajı YAZAMAZ. Hesabı kapanmaz: giriş yapabilir, okuyabilir, " +
        "favorilerini yönetebilir ve Bize Ulaşın'dan itiraz edebilir. " +
        "Yazdığın gerekçe kullanıcıya AYNEN gösterilir.",
      alanEtiketi: "Gerekçe (zorunlu — kullanıcıya gösterilir)",
      alanIpucu: "Örn. Küfür içeren yorum",
      secim: {
        etiket: "Süre",
        varsayilan: "24",
        secenekler: [
          { deger: "1", etiket: "1 saat" },
          { deger: "24", etiket: "1 gün" },
          { deger: "72", etiket: "3 gün" },
          { deger: "168", etiket: "7 gün" },
          { deger: "720", etiket: "30 gün" },
        ],
      },
      onayla: async (gerekce, saat) => {
        await apiTeleskorSustur(u.id, Number(saat), gerekce);
        await detayAc(u);
      },
    });
  }

  function susturmayiKaldir(u: TeleskorUserDetail) {
    setOnayModal({
      baslik: "Susturmayı kaldır",
      uyari:
        `${u.username} yeniden gönderi, yorum ve sohbet mesajı yazabilecek. ` +
        "Bu gerekçe kullanıcıya gösterilmiyor, yalnız denetim kaydına girer.",
      onayla: async (gerekce) => {
        await apiTeleskorSusturmayiKaldir(u.id, gerekce);
        await detayAc(u);
      },
    });
  }

  function avatarSil(u: TeleskorUserDetail) {
    setOnayModal({
      baslik: "Profil fotoğrafını kaldır",
      uyari:
        `${u.username} kullanıcısının profil fotoğrafı silinecek. ` +
        "Yönetici kullanıcı adına fotoğraf YÜKLEYEMEZ — bu işlem yalnız " +
        "moderasyon için, geri alınamaz.",
      onayla: async (gerekce) => {
        await apiTeleskorAvatarSil(u.id, gerekce);
        await detayAc(u);
      },
    });
  }

  function duzenlemeAc(u: TeleskorUserDetail) {
    setDuzenle({
      firstName: u.firstName ?? "",
      lastName: u.lastName ?? "",
      username: u.username,
      email: u.email,
      phone: u.phone ?? "",
      reason: "",
    });
  }

  async function duzenlemeKaydet(u: TeleskorUserDetail) {
    if (!duzenle) return;
    if (!duzenle.reason.trim()) {
      setHata("Gerekçe zorunlu.");
      return;
    }
    setIslemde(true);
    try {
      // BOŞ ALAN GÖNDERİLMİYOR: güncelleme kısmi ve boş metin "sil" demek.
      // Hepsini göndermek, dokunulmayan alanları da yeniden yazardı.
      const veri: Record<string, string> = { reason: duzenle.reason.trim() };
      if (duzenle.firstName.trim()) veri.firstName = duzenle.firstName.trim();
      if (duzenle.lastName.trim()) veri.lastName = duzenle.lastName.trim();
      if (duzenle.username.trim()) veri.username = duzenle.username.trim();
      if (duzenle.email.trim()) veri.email = duzenle.email.trim();
      if (duzenle.phone.trim()) veri.phone = duzenle.phone.trim();
      await apiTeleskorUserDuzenle(u.id, veri as never);
      setDuzenle(null);
      await detayAc(u);
      await yenile();
      setHata(null);
    } catch (e) {
      setHata(e instanceof ApiError ? e.message : "Güncellenemedi.");
    } finally {
      setIslemde(false);
    }
  }

  async function puanUygula(
    isaret: 1 | -1,
    miktar: number,
    aciklama: string,
    gerekce: string,
  ) {
    if (!secili) return;
    const r = await apiTeleskorAdjustPoints(
      secili.id,
      miktar * isaret,
      aciklama,
      gerekce,
    );
    // Bakiye SUNUCUDAN geliyor, ekranda çıkarılmıyor: aynı kullanıcıya
    // başka bir yerden puan verilmiş olabilir ve para gösteren bir alan
    // yanlış olamaz.
    setPuanlar(await apiTeleskorPoints(secili.id));
    return r.bakiye;
  }

  async function hesapAc() {
    if (!yeni.reason.trim()) {
      setHata("Gerekçe zorunlu.");
      return;
    }
    setIslemde(true);
    try {
      await apiTeleskorCreateUser({
        ...yeni,
        phone: yeni.phone.trim() || null,
      });
      setYeniAcik(false);
      setYeni({ ...BOS_YENI });
      setHata(null);
      await yenile();
    } catch (e) {
      setHata(e instanceof ApiError ? e.message : "Hesap açılamadı.");
    } finally {
      setIslemde(false);
    }
  }

  // ŞU AN susturulmuş mu? Alanın DOLU olması yetmiyor: ceza bitince satır
  // temizlenmiyor, tarih geçmişte kalıyor. Yalnız doluluğa bakılsaydı
  // cezası aylar önce dolmuş bir hesap panelde sonsuza kadar "susturuldu"
  // görünürdü — ve "Susturmayı kaldır" düğmesi 400 dönerdi.
  const susturmaAcik =
    !!secili?.mutedUntil && new Date(secili.mutedUntil).getTime() > Date.now();

  return (
    <div className="stack">
      <div className="spread">
        <div>
          <h1 className="page-title">Üyeler</h1>
          <div className="muted" style={{ fontSize: 13 }}>
            Uygulamanın ve sitenin üyeleri. Panele girebilenler rolü Yönetici
            (ADMIN) olan hesaplar.
          </div>
        </div>
        <button className="btn btn-primary" onClick={() => setYeniAcik((v) => !v)}>
          {yeniAcik ? "Kapat" : "Yeni Hesap"}
        </button>
      </div>

      {hata && <div className="alert alert-error">{hata}</div>}

      {yeniAcik && (
        <div className="card card-pad">
          <div className="card-title">Yeni Hesap</div>
          <div className="muted" style={{ fontSize: 12.5, marginBottom: 10 }}>
            Şifreyi sen belirliyorsun ve kullanıcıya kendin iletiyorsun.
            Doğrulama e-postası <b>gönderilmez</b>; onay metinleri (KVKK,
            şartlar) kullanıcı ilk girişinde kendisi kabul eder — rıza
            başkası adına verilemez.
          </div>
          <div className="form-grid">
            <div className="field">
              <label className="label">Ad</label>
              <input
                className="input"
                value={yeni.firstName}
                onChange={(e) => setYeni({ ...yeni, firstName: e.target.value })}
              />
            </div>
            <div className="field">
              <label className="label">Soyad</label>
              <input
                className="input"
                value={yeni.lastName}
                onChange={(e) => setYeni({ ...yeni, lastName: e.target.value })}
              />
            </div>
            <div className="field">
              <label className="label">Kullanıcı adı</label>
              <input
                className="input"
                value={yeni.username}
                onChange={(e) => setYeni({ ...yeni, username: e.target.value })}
                placeholder="harfle başlar, a-z 0-9 _"
              />
            </div>
            <div className="field">
              <label className="label">E-posta</label>
              <input
                className="input"
                type="email"
                value={yeni.email}
                onChange={(e) => setYeni({ ...yeni, email: e.target.value })}
              />
            </div>
            <div className="field">
              <label className="label">Şifre</label>
              <input
                className="input"
                value={yeni.password}
                onChange={(e) => setYeni({ ...yeni, password: e.target.value })}
                placeholder="8+ karakter, 3 tür"
              />
            </div>
            <div className="field">
              <label className="label">Telefon (isteğe bağlı)</label>
              <input
                className="input"
                value={yeni.phone}
                onChange={(e) => setYeni({ ...yeni, phone: e.target.value })}
                placeholder="05321234567"
              />
            </div>
            <div className="field">
              <label className="label">Rol</label>
              <select
                className="input"
                value={yeni.role}
                onChange={(e) =>
                  setYeni({ ...yeni, role: e.target.value as TeleskorRole })
                }
              >
                <option value="USER">Üye</option>
                <option value="EDITOR">Editör</option>
                <option value="ADMIN">Yönetici</option>
                <option value="SEO">SEO danışmanı (yalnız Site Haritası)</option>
              </select>
            </div>
            <div className="field">
              <label className="label">Gerekçe (zorunlu)</label>
              <input
                className="input"
                value={yeni.reason}
                onChange={(e) => setYeni({ ...yeni, reason: e.target.value })}
                placeholder="Destek ekibi hesabı"
              />
            </div>
          </div>
          <div className="form-actions">
            <button
              className="btn btn-primary"
              disabled={islemde}
              onClick={hesapAc}
            >
              {islemde ? "Açılıyor…" : "Hesabı Aç"}
            </button>
          </div>
        </div>
      )}

      <div className="card card-pad">
        <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
          <input
            className="input"
            style={{ maxWidth: 320 }}
            value={arama}
            onChange={(e) => setArama(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                setSayfa(0);
                setQ(arama.trim());
              }
            }}
            placeholder="Kullanıcı adı, e-posta, telefon, ad…"
          />
          <button
            className="btn btn-sm"
            onClick={() => {
              setSayfa(0);
              setQ(arama.trim());
            }}
          >
            Ara
          </button>
          <select
            className="input"
            style={{ maxWidth: 220 }}
            aria-label="Sıralama"
            value={sirala}
            onChange={(e) => {
              setSayfa(0);
              setSirala(e.target.value);
            }}
          >
            <option value="">En yeni üye önce</option>
            <option value="sonGorulme">Son görülen önce</option>
            <option value="sonGiris">Son giriş yapan önce</option>
          </select>
          <div style={{ flex: 1 }} />
          <span className="muted" style={{ fontSize: 12.5, alignSelf: "center" }}>
            {toplam} üye
          </span>
        </div>

        <div
          style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap", alignItems: "center" }}
        >
          {SUZGEC_ALANLARI.map((a) => (
            <select
              key={a.anahtar}
              className="input"
              style={{
                flex: "1 1 150px",
                minWidth: 0,
                maxWidth: 230,
                ...(suzgec[a.anahtar] ? { borderColor: "var(--brand)" } : {}),
              }}
              aria-label={a.etiket}
              value={suzgec[a.anahtar]}
              onChange={(e) => suzgecDegistir(a.anahtar, e.target.value)}
            >
              <option value="">{a.etiket}: tümü</option>
              {a.secenekler.map(([deger, ad]) => (
                <option key={deger} value={deger}>
                  {a.etiket}: {ad}
                </option>
              ))}
            </select>
          ))}
          {suzgecSayisi > 0 && (
            <button
              className="btn btn-sm btn-ghost"
              onClick={() => {
                setSayfa(0);
                setSuzgec(BOS_SUZGEC);
              }}
            >
              Süzgeçleri temizle ({suzgecSayisi})
            </button>
          )}
        </div>

        {loading ? (
          <div className="muted" style={{ fontSize: 13 }}>
            Yükleniyor…
          </div>
        ) : rows.length === 0 ? (
          <div className="muted" style={{ fontSize: 13 }}>
            Kayıt yok.
          </div>
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Üye</th>
                    <th>Rol</th>
                    <th>Durum</th>
                    <th title="Uygulamayı ya da siteyi en son ne zaman kullandı (açıkken yaklaşık 15 dakikada bir güncellenir)">
                      Son görülme
                    </th>
                    <th title="En son şifre, Google ya da Apple ile giriş (kayıt da sayılır)">
                      Son giriş
                    </th>
                    <th style={{ textAlign: "right" }} />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((u) => (
                    <tr key={u.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{u.username}</div>
                        <div className="muted" style={{ fontSize: 12 }}>
                          {u.email}
                          {!u.emailVerified && " · doğrulanmamış"}
                        </div>
                      </td>
                      <td>{ROL_TR[u.role] ?? u.role}</td>
                      <td>
                        <span
                          className={`badge ${
                            u.status === "ACTIVE"
                              ? "badge-published"
                              : "badge-archived"
                          }`}
                        >
                          {DURUM_TR[u.status] ?? u.status}
                        </span>
                      </td>
                      <td style={{ fontSize: 12.5 }}>
                        <Zaman iso={u.lastSeenAt} />
                      </td>
                      <td style={{ fontSize: 12.5 }}>
                        <Zaman iso={u.lastLoginAt} />
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <button className="btn btn-sm" onClick={() => detayAc(u)}>
                          Aç
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div
              style={{ display: "flex", gap: 8, marginTop: 12, alignItems: "center" }}
            >
              <button
                className="btn btn-sm"
                disabled={sayfa === 0}
                onClick={() => setSayfa((s) => Math.max(0, s - 1))}
              >
                Önceki
              </button>
              <span className="muted" style={{ fontSize: 12.5 }}>
                Sayfa {sayfa + 1}
              </span>
              <button
                className="btn btn-sm"
                disabled={(sayfa + 1) * 20 >= toplam}
                onClick={() => setSayfa((s) => s + 1)}
              >
                Sonraki
              </button>
            </div>
          </>
        )}
      </div>

      {acilan && (
        // MODAL — eskiden sayfanın ALTINA açılıyordu ve kullanıcı kaydırmak
        // zorunda kalıyordu; uzun listelerde detayın açıldığı bile
        // görünmüyordu. Zemine tıklamak ve Esc kapatıyor (MediaPicker'daki
        // kalıbın aynısı).
        //
        // Koşul `acilan`, `secili` DEĞİL: başlık ve çerçeve listedeki
        // özetten hemen çiziliyor, gövde veri gelince doluyor.
        <div className="modal-overlay" onClick={() => kapat()}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="card-title" style={{ margin: 0 }}>
                {acilan.username}{" "}
                <span className="muted" style={{ fontWeight: 400, fontSize: 13 }}>
                  #{acilan.id} · {acilan.email}
                </span>
              </div>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => kapat()}
              >
                Kapat
              </button>
            </div>

            {!secili ? (
              <div className="card-pad muted" style={{ fontSize: 13 }}>
                Yükleniyor…
              </div>
            ) : (
            <div className="card-pad">
          {/* PROFİL FOTOĞRAFI — panelde şimdiye kadar hiç görünmüyordu,
              yalnız "Fotoğrafı kaldır" düğmesi vardı: moderasyon kararı
              görmediğin bir fotoğraf üzerinden veriliyordu. Orta boy
              (160px) kullanılıyor; küçüğü rozet için, büyüğü boşuna
              indirilirdi. */}
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            {secili.avatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={secili.avatar.medium}
                alt={`${secili.username} profil fotoğrafı`}
                width={64}
                height={64}
                style={{ borderRadius: "50%", objectFit: "cover" }}
              />
            ) : (
              <div
                aria-hidden
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: "50%",
                  background: "var(--border, #e5e7eb)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 24,
                  fontWeight: 700,
                }}
              >
                {secili.username.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div>
              <div style={{ fontWeight: 700 }}>
                {secili.displayName ?? secili.username}
              </div>
              <div className="muted" style={{ fontSize: 12.5 }}>
                {secili.avatar ? "Profil fotoğrafı var" : "Profil fotoğrafı yok"}
                {profil ? (
                  profil.profilAcik ? (
                    " · Herkese açık profil AÇIK"
                  ) : (
                    <b> · Herkese açık profil KAPALI</b>
                  )
                ) : (
                  ""
                )}
              </div>
            </div>
          </div>

          <div className="form-grid" style={{ marginTop: 10 }}>
            <div className="field">
              <label className="label">Ad Soyad</label>
              <div>{secili.displayName ?? "—"}</div>
            </div>
            <div className="field">
              <label className="label">Telefon</label>
              <div>{secili.phone ?? "—"}</div>
            </div>
            <div className="field">
              <label className="label">Rol</label>
              <div>{ROL_TR[secili.role] ?? secili.role}</div>
            </div>
            <div className="field">
              <label className="label">Durum</label>
              <div>{DURUM_TR[secili.status] ?? secili.status}</div>
            </div>
            <div className="field">
              <label className="label">Açık oturum</label>
              <div>{secili.activeSessions}</div>
            </div>
            <div className="field">
              <label className="label">Son görülme</label>
              <div>
                <Zaman iso={secili.lastSeenAt} />
              </div>
            </div>
            <div className="field">
              <label className="label">Son giriş</label>
              <div>
                <Zaman iso={secili.lastLoginAt} />
              </div>
            </div>
            <div className="field">
              <label className="label">Üyelik</label>
              <div>
                <Zaman iso={secili.createdAt} />
              </div>
            </div>
            <div className="field">
              <label className="label">Giriş kilidi</label>
              <div>
                {secili.girisKilitli === true ? (
                  <span className="badge badge-archived">KİLİTLİ</span>
                ) : secili.girisKilitli === false ? (
                  <span className="muted">yok</span>
                ) : (
                  // Eski sunucu sürümü alanı göndermiyor. "Yok" yazmak
                  // bilmediğimiz bir şeyi bildiğimizi iddia etmek olurdu.
                  <span className="muted">bilinmiyor</span>
                )}
              </div>
            </div>
            <div className="field">
              <label className="label">Onaylı hesap</label>
              <div>
                {secili.onayli === true ? (
                  <span className="badge badge-published">ROZETLİ</span>
                ) : secili.onayli === false ? (
                  <span className="muted">yok</span>
                ) : (
                  // Giriş kilidiyle aynı gerekçe: eski sunucu sürümü alanı
                  // göndermiyor ve "yok" yazmak bilmediğimizi bilir gibi
                  // davranmak olurdu.
                  <span className="muted">bilinmiyor</span>
                )}
              </div>
            </div>
            <div className="field">
              <label className="label">Susturma</label>
              <div>
                {susturmaAcik ? (
                  <>
                    <span className="badge badge-archived">SUSTURULDU</span>{" "}
                    <span className="muted" style={{ fontSize: 12 }}>
                      {formatDate(secili.mutedUntil!)} tarihine kadar
                      {secili.muteReason ? ` — ${secili.muteReason}` : ""}
                    </span>
                  </>
                ) : secili.mutedUntil ? (
                  // Tarih dolu ama GEÇMİŞ: ceza bitmiş. Satır bilerek
                  // temizlenmiyor — "daha önce susturulmuş muydu" bilgisi
                  // bir sonraki moderasyon kararında işe yarıyor.
                  <span className="muted" style={{ fontSize: 12 }}>
                    süresi doldu ({formatDate(secili.mutedUntil)})
                  </span>
                ) : (
                  <span className="muted">yok</span>
                )}
              </div>
            </div>
            <div className="field">
              <label className="label">Telepuan bakiyesi</label>
              <div style={{ fontWeight: 700 }}>
                {puanlar ? `${puanlar.bakiye} TP` : "…"}
              </div>
            </div>
          </div>

          <TeleskorIcNotlar
            key={`not-${secili.id}`}
            userId={secili.id}
            username={secili.username}
            onayIste={(baslik, uyari, onayla) =>
              setOnayModal({ baslik, uyari, onayla: (gerekce) => onayla(gerekce) })
            }
          />

          {/* OTURUMLAR VE CİHAZLAR — üst bilgi (oturum sayısı, durum)
              değişince bölüm kendini yeniden yükler. */}
          <TeleskorOturumlar
            key={`${secili.id}-${secili.activeSessions}-${secili.status}`}
            userId={secili.id}
            username={secili.username}
            onayIste={(baslik, uyari, onayla) =>
              setOnayModal({ baslik, uyari, onayla: (gerekce) => onayla(gerekce) })
            }
            onDegisti={() => {
              apiTeleskorUser(secili.id).then(setSecili).catch(() => {});
            }}
          />

          <TeleskorModerasyon key={`moderasyon-${secili.id}`} userId={secili.id} />

          <TeleskorHareketGecmisi key={`hareket-${secili.id}`} userId={secili.id} />

          {/* PROFİL VE FAVORİLER — kullanıcının uygulamada gördüğü
              profilin karşılığı. Ayrı istekle geliyor (detayAc): favori
              adları Teleskor motorundan çözülüyor. */}
          <div style={{ marginTop: 16 }}>
            <div className="card-title" style={{ fontSize: 14, marginBottom: 8 }}>
              Profil ve favoriler
            </div>

            {profilHata ? (
              <div className="muted" style={{ fontSize: 13 }}>
                {profilHata}
              </div>
            ) : !profil ? (
              <div className="muted" style={{ fontSize: 13 }}>
                Yükleniyor…
              </div>
            ) : (
              <>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 14,
                    fontSize: 13,
                    marginBottom: 10,
                  }}
                >
                  <span>
                    <b>{profil.sayilar.takipci}</b> takipçi
                  </span>
                  <span>
                    <b>{profil.sayilar.takip}</b> takip
                  </span>
                  <span>
                    <b>{profil.sayilar.gonderi}</b> gönderi
                  </span>
                  <span>
                    <b>{profil.sayilar.yorum}</b> yorum
                  </span>
                  <span>
                    <b>{profil.sayilar.sohbetMesaji}</b> sohbet mesajı
                  </span>
                  <span>
                    <b>{profil.sayilar.dizilis}</b> diziliş
                  </span>
                  <span>
                    <b>{profil.sayilar.kazanilanTelepuan}</b> TP kazanmış
                  </span>
                </div>

                {/* MOTOR KAPALIYSA AÇIKÇA SÖYLENİYOR: adların boş olması
                    "favorisi yok" değil "adı çözülemedi" demek. */}
                {profil.motorUlasilamadi && (
                  <div
                    className="muted"
                    style={{ fontSize: 12.5, marginBottom: 8 }}
                  >
                    Teleskor motoruna ulaşılamadı — favori kimlikleri doğru,
                    ancak adlar ve görseller çözülemedi.
                  </div>
                )}

                {FAVORI_TR.every(
                  ({ tur }) => (profil.favoriler[tur] ?? []).length === 0,
                ) ? (
                  <div className="muted" style={{ fontSize: 13 }}>
                    Bu üyenin hiç favorisi yok.
                  </div>
                ) : (
                  FAVORI_TR.map(({ tur, baslik }) => {
                    const liste = profil.favoriler[tur] ?? [];
                    if (liste.length === 0) return null;
                    return (
                      <div key={tur} style={{ marginBottom: 10 }}>
                        <div
                          className="muted"
                          style={{ fontSize: 12, marginBottom: 5 }}
                        >
                          {baslik} ({liste.length})
                        </div>
                        <div
                          style={{ display: "flex", flexWrap: "wrap", gap: 6 }}
                        >
                          {liste.map((f) => (
                            <FavoriKarti key={`${tur}-${f.id}`} f={f} />
                          ))}
                        </div>
                      </div>
                    );
                  })
                )}
              </>
            )}
          </div>

          {/* İŞLEMLER GRUPLANDI — tek satırda on bir düğme vardı.
              Hepsi aynı boyda ve aynı renkte yan yana durduğu için
              "telepuan ekle" ile "hesabı kapat" arasında görsel bir fark
              yoktu; yanlış düğmeye basmak yalnızca dikkat meselesiydi.
              Şimdi her satırın ne yaptığı solunda yazıyor ve geri
              alınamaz olanlar EN ALTTA, kendi ayracının altında. */}
          <div style={{ marginTop: 14 }}>
            <IslemSatiri baslik="Telepuan">
              <button
                className="btn btn-sm btn-success"
                disabled={islemde}
                onClick={() => setPuanModal(1)}
              >
                Ekle
              </button>
              <button
                className="btn btn-sm"
                disabled={islemde}
                onClick={() => setPuanModal(-1)}
              >
                Düş
              </button>
            </IslemSatiri>

            <IslemSatiri baslik="Hesap">
              <button
                className="btn btn-sm"
                disabled={islemde}
                onClick={() => duzenlemeAc(secili)}
              >
                Bilgileri düzenle
              </button>
              <button
                className="btn btn-sm"
                disabled={islemde}
                onClick={() => avatarSil(secili)}
              >
                Fotoğrafı kaldır
              </button>
              {/* DÜĞME DURUM SÖYLÜYOR. Eskiden her kullanıcıda duruyordu ve
                  "kilidi aç" yazısı bir durum gibi okunuyordu — oysa hiçbir
                  şey bilmiyordu. Kilit yokken KAPALI, sebebi tooltip'te. */}
              <button
                className={`btn btn-sm ${secili.girisKilitli ? "btn-danger" : ""}`}
                disabled={islemde || secili.girisKilitli === false}
                title={
                  secili.girisKilitli === false
                    ? "Bu hesap kilitli değil — açacak bir şey yok."
                    : "Kaba kuvvet kilidini açar"
                }
                onClick={() => kilitAc(secili)}
              >
                Kilidi aç
              </button>
              {/* ROZET — sunucuda V-göçünden beri vardı ama panelde hiç
                  düğmesi yoktu, yani hiç verilemiyordu. Düğme DURUMU
                  söylüyor (kilitte olduğu gibi): rozetliyse "geri al".
                  Alan gelmiyorsa (eski sunucu) düğme kapalı — bilmediğimiz
                  bir durumu değiştirmeye kalkmıyoruz. */}
              <button
                className="btn btn-sm"
                disabled={islemde || secili.onayli === undefined}
                title={
                  secili.onayli === undefined
                    ? "Sunucu bu alanı göndermiyor; rozet durumu bilinmiyor."
                    : "Onaylı hesap rozeti bir KİMLİK iddiasıdır, e-posta doğrulaması değil."
                }
                onClick={() => onayRozeti(secili)}
              >
                {secili.onayli ? "Rozeti geri al" : "Rozet ver"}
              </button>
            </IslemSatiri>

            {/* SUSTURMA kendi satırında: hesap kapatmayla aynı yerde
                dursaydı ikisi aynı ağırlıkta görünürdü. Susturma
                hesabı KAPATMIYOR — kullanıcı giriş yapıyor, okuyor ve
                desteğe yazabiliyor; yalnız içerik üretemiyor. */}
            <IslemSatiri
              baslik="Susturma"
              not={
                susturmaAcik
                  ? "Kullanıcı gönderi, yorum ve sohbet mesajı yazamıyor; okuyabiliyor ve desteğe yazabiliyor."
                  : "Süreli yazma yasağı. Hesabı kapatmaz; gerekçe kullanıcıya gösterilir."
              }
            >
              {susturmaAcik ? (
                <button
                  className="btn btn-sm"
                  disabled={islemde}
                  onClick={() => susturmayiKaldir(secili)}
                >
                  Susturmayı kaldır
                </button>
              ) : (
                <button
                  className="btn btn-sm"
                  disabled={islemde || secili.role === "ADMIN"}
                  title={
                    secili.role === "ADMIN"
                      ? "Yönetici hesabı susturulamaz."
                      : "Gönderi, yorum ve sohbeti süreli olarak kapatır."
                  }
                  onClick={() => sustur(secili)}
                >
                  Sustur
                </button>
              )}
            </IslemSatiri>

            <IslemSatiri
              baslik="Şifre"
              not={
                sifreBilgi ??
                (secili.hasPassword
                  ? "Hesabın şifresi var" + (secili.linkedProviders?.length ? ` (ayrıca ${saglayicilar(secili.linkedProviders)} bağlı)` : "") + "."
                  : `Şifresi yok: yalnız ${secili.linkedProviders?.length ? saglayicilar(secili.linkedProviders) : "sosyal giriş"} ile giriyor.`)
              }
            >
              <button
                className="btn btn-sm"
                disabled={islemde}
                title="Kullanıcıya e-postayla şifre belirleme bağlantısı gider; şifreyi kendisi belirler (önerilen)."
                onClick={() => sifreBaglantisi(secili)}
              >
                Bağlantı gönder (e-posta)
              </button>
              <button
                className="btn btn-sm"
                disabled={islemde}
                title="Şifreyi siz belirlersiniz; kullanıcıya yalnız bilgi e-postası gider."
                onClick={() => {
                  setSifreBilgi(null);
                  setSifreModal(true);
                }}
              >
                {secili.hasPassword ? "Şifreyi ben belirleyeyim" : "Şifre tanımla"}
              </button>
            </IslemSatiri>

            <IslemSatiri baslik="Rol">
              {/* Mevcut rol düğme olarak DEĞİL, etiket olarak: "Üye yap"
                  düğmesinin yanında hangi rolde olduğu görünmezse liste
                  "hangisi seçili?" sorusunu doğuruyordu. */}
              <span className="badge" style={{ alignSelf: "center" }}>
                şu an {ROL_TR[secili.role]}
              </span>
              {(["USER", "EDITOR", "ADMIN", "SEO"] as const)
                .filter((r) => r !== secili.role)
                .map((r) => (
                  <button
                    key={r}
                    className="btn btn-sm"
                    disabled={islemde}
                    onClick={() => rolDegistir(secili, r)}
                  >
                    {ROL_TR[r]} yap
                  </button>
                ))}
            </IslemSatiri>

            <IslemSatiri
              baslik="Güvenlik"
              ayrac
              not="Kullanıcıyı doğrudan etkiler; hepsi gerekçe ister ve denetim kaydına yazılır."
            >
              <button
                className="btn btn-sm"
                disabled={islemde}
                onClick={() => durumIslemi(secili, "revoke-sessions")}
              >
                Oturumları kapat
              </button>
              {secili.status === "SUSPENDED" ? (
                <button
                  className="btn btn-sm btn-success"
                  disabled={islemde}
                  onClick={() => durumIslemi(secili, "enable")}
                >
                  Hesabı aç
                </button>
              ) : (
                <button
                  className="btn btn-sm btn-danger"
                  disabled={islemde}
                  onClick={() => durumIslemi(secili, "disable")}
                >
                  Hesabı kapat
                </button>
              )}
            </IslemSatiri>
          </div>

          {duzenle && (
            <div
              style={{
                marginTop: 14,
                padding: 14,
                border: "1px solid var(--border)",
                borderRadius: 10,
              }}
            >
              <div className="card-title" style={{ fontSize: 13 }}>
                Bilgileri düzenle
              </div>
              <div className="muted" style={{ fontSize: 12.5, marginBottom: 10 }}>
                Boş bıraktığın alana <b>dokunulmaz</b>. E-posta değişirse
                doğrulama işareti sıfırlanır, kullanıcının tüm oturumları
                kapanır ve HEM ESKİ HEM YENİ adresine bildirim gider.
              </div>
              <div className="form-grid">
                <div className="field">
                  <label className="label">Ad</label>
                  <input
                    className="input"
                    value={duzenle.firstName}
                    onChange={(e) =>
                      setDuzenle({ ...duzenle, firstName: e.target.value })
                    }
                  />
                </div>
                <div className="field">
                  <label className="label">Soyad</label>
                  <input
                    className="input"
                    value={duzenle.lastName}
                    onChange={(e) =>
                      setDuzenle({ ...duzenle, lastName: e.target.value })
                    }
                  />
                </div>
                <div className="field">
                  <label className="label">Kullanıcı adı</label>
                  <input
                    className="input"
                    value={duzenle.username}
                    onChange={(e) =>
                      setDuzenle({ ...duzenle, username: e.target.value })
                    }
                  />
                </div>
                <div className="field">
                  <label className="label">E-posta</label>
                  <input
                    className="input"
                    value={duzenle.email}
                    onChange={(e) =>
                      setDuzenle({ ...duzenle, email: e.target.value })
                    }
                  />
                </div>
                <div className="field">
                  <label className="label">Telefon</label>
                  <input
                    className="input"
                    value={duzenle.phone}
                    onChange={(e) =>
                      setDuzenle({ ...duzenle, phone: e.target.value })
                    }
                  />
                </div>
                <div className="field">
                  <label className="label">Gerekçe (zorunlu)</label>
                  <input
                    className="input"
                    value={duzenle.reason}
                    onChange={(e) =>
                      setDuzenle({ ...duzenle, reason: e.target.value })
                    }
                    placeholder="Destek talebi — kullanıcı e-postasını değiştirdi"
                  />
                </div>
              </div>
              <div className="form-actions">
                <button
                  className="btn btn-primary"
                  disabled={islemde}
                  onClick={() => duzenlemeKaydet(secili)}
                >
                  {islemde ? "Kaydediliyor…" : "Kaydet"}
                </button>
                <button
                  className="btn btn-ghost"
                  onClick={() => setDuzenle(null)}
                >
                  Vazgeç
                </button>
              </div>
            </div>
          )}

          {puanlar && puanlar.islemler.length > 0 && (
            <>
              <div className="card-title" style={{ marginTop: 18, fontSize: 13 }}>
                Son Telepuan hareketleri
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Tarih</th>
                      <th>Tür</th>
                      <th>Açıklama</th>
                      <th style={{ textAlign: "right" }}>Miktar</th>
                    </tr>
                  </thead>
                  <tbody>
                    {puanlar.islemler.slice(0, 25).map((i, idx) => (
                      <tr key={idx}>
                        <td style={{ fontSize: 12.5 }}>{formatDate(i.tarih)}</td>
                        <td style={{ fontSize: 12.5 }}>
                          {TUR_TR[i.tur] ?? i.tur}
                        </td>
                        <td style={{ fontSize: 12.5 }}>{i.aciklama ?? "—"}</td>
                        <td
                          style={{
                            textAlign: "right",
                            fontWeight: 700,
                            color:
                              i.miktar >= 0 ? "var(--ok, #16a34a)" : "var(--danger, #dc2626)",
                          }}
                        >
                          {i.miktar > 0 ? "+" : ""}
                          {i.miktar}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
            </div>
            )}
          </div>
        </div>
      )}

      {puanModal !== null && secili && (
        <PuanModal
          isaret={puanModal}
          kullaniciAdi={secili.username}
          bakiye={puanlar?.bakiye ?? 0}
          onKapat={() => setPuanModal(null)}
          onUygula={async (miktar, aciklama, gerekce) => {
            const yeni = await puanUygula(puanModal, miktar, aciklama, gerekce);
            setPuanModal(null);
            setHata(null);
            return yeni;
          }}
        />
      )}

      {sifreModal && secili && (
        <TeleskorSifreModal
          kullaniciId={secili.id}
          kullaniciAdi={secili.username}
          sifresiVar={secili.hasPassword}
          onKapat={() => setSifreModal(false)}
          onTamam={(m) => {
            setSifreModal(false);
            setSifreBilgi(m);
            void detayAc(secili);
          }}
        />
      )}
      {onayModal && (
        <TeleskorOnayModal
          key={onayModal.baslik}
          baslik={onayModal.baslik}
          uyari={onayModal.uyari}
          alanEtiketi={onayModal.alanEtiketi ?? "Gerekçe (zorunlu)"}
          alanIpucu={onayModal.alanIpucu ?? "Denetim kaydına yazılır"}
          secim={onayModal.secim}
          onKapat={() => setOnayModal(null)}
          onOnayla={async (gerekce, secilen) => {
            await onayModal.onayla(gerekce, secilen);
            setOnayModal(null);
            setHata(null);
          }}
        />
      )}
    </div>
  );
}

/**
 * TELEPUAN EKLE / DÜŞ.
 *
 * <h3>Açıklama ve gerekçe AYRI kutular — ve bu ayrım kritik</h3>
 * Açıklama kullanıcının hareket listesinde GÖRÜNÜYOR ("Yılbaşı
 * kampanyası"); gerekçe yalnız denetim kaydına giriyor ("destek talebi
 * #123 telafisi"). Tek kutu olsaydı ya iç not kullanıcıya sızardı ya da
 * denetim kaydı "neden" sorusunu cevaplayamazdı.
 */
function PuanModal({
  isaret,
  kullaniciAdi,
  bakiye,
  onKapat,
  onUygula,
}: {
  isaret: 1 | -1;
  kullaniciAdi: string;
  bakiye: number;
  onKapat: () => void;
  onUygula: (
    miktar: number,
    aciklama: string,
    gerekce: string,
  ) => Promise<number | undefined>;
}) {
  const [miktar, setMiktar] = useState("");
  const [aciklama, setAciklama] = useState("");
  const [gerekce, setGerekce] = useState("");
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  const sayi = Number(miktar.trim());
  const gecerli =
    Number.isFinite(sayi) && sayi > 0 && gerekce.trim().length > 0;
  const ekleme = isaret > 0;

  async function gonder() {
    if (!gecerli) return;
    setGonderiliyor(true);
    setHata(null);
    try {
      await onUygula(sayi, aciklama.trim(), gerekce.trim());
    } catch (e) {
      setHata(e instanceof ApiError ? e.message : "İşlem yapılamadı.");
      setGonderiliyor(false);
    }
  }

  return (
    <div className="modal-overlay" style={{ zIndex: 110 }} onClick={onKapat}>
      <div
        className="modal"
        style={{ maxWidth: 520 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="card-title" style={{ margin: 0 }}>
            {ekleme ? "Telepuan Ekle" : "Telepuan Düş"}
          </div>
          <button className="btn btn-ghost btn-sm" onClick={onKapat}>
            Kapat
          </button>
        </div>
        <div className="card-pad">
          <div className="muted" style={{ fontSize: 12.5, marginBottom: 12 }}>
            <b>{kullaniciAdi}</b> · şu anki bakiye <b>{bakiye} TP</b>
            {!ekleme && " · bakiye eksiye düşemez"}
          </div>

          {hata && <div className="alert alert-error">{hata}</div>}

          <div className="field">
            <label className="label">Miktar (TP)</label>
            <input
              className="input"
              type="number"
              min={1}
              autoFocus
              value={miktar}
              onChange={(e) => setMiktar(e.target.value)}
            />
          </div>

          <div className="field" style={{ marginTop: 10 }}>
            <label className="label">
              Açıklama — kullanıcı bunu GÖRÜR
            </label>
            <input
              className="input"
              maxLength={200}
              value={aciklama}
              onChange={(e) => setAciklama(e.target.value)}
              placeholder={
                ekleme ? "Yılbaşı kampanyası" : "Yanlış verilen puan geri alındı"
              }
            />
          </div>

          <div className="field" style={{ marginTop: 10 }}>
            <label className="label">
              Gerekçe — yalnız denetim kaydına yazılır, kullanıcı GÖRMEZ
            </label>
            <input
              className="input"
              maxLength={300}
              value={gerekce}
              onChange={(e) => setGerekce(e.target.value)}
              placeholder="Destek talebi #123 telafisi"
            />
          </div>

          <div className="form-actions">
            <button
              className={`btn ${ekleme ? "btn-success" : "btn-danger"}`}
              disabled={!gecerli || gonderiliyor}
              onClick={gonder}
            >
              {gonderiliyor
                ? "Uygulanıyor…"
                : ekleme
                  ? `${sayi > 0 ? sayi : ""} TP Ekle`
                  : `${sayi > 0 ? sayi : ""} TP Düş`}
            </button>
            <button className="btn btn-ghost" onClick={onKapat}>
              Vazgeç
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

