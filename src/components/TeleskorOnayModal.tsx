"use client";

import { useState } from "react";
import { ApiError } from "@/lib/api-client";
import { useEscIleKapat } from "@/lib/esc-kapat";

/**
 * TEK METİN ALANLI ONAY MODALI — Teleskor işlemleri için ortak.
 *
 * <h3>Neden ortak</h3>
 * Üye ekranında (rol değiştir, hesap kapat, oturumları kapat) ve sipariş
 * ekranında (teslim et, iptal + iade) aynı şey isteniyor: bir uyarı göster,
 * tek bir metin al, işlemi çalıştır, hatayı modalın İÇİNDE göster. İki
 * yerde ayrı yazılsaydı biri düzeltilirken diğeri eskide kalırdı — bu
 * bileşenin doğduğu yer zaten üç zincirli {@code prompt()} çağrısıydı.
 *
 * <h3>Metnin KİME göründüğü çağırana bağlı</h3>
 * Üye işlemlerinde alınan metin <b>gerekçe</b>: yalnız denetim kaydına
 * giriyor. Sipariş işlemlerinde <b>kullanıcıya gösterilen not</b>: kargo
 * takip numarası, kupon kodu, iptal gerekçesi. İkisi aynı kutu ama aynı
 * şey değil, o yüzden etiket ve ipucu parametre — sabit yazılsaydı
 * ekranlardan biri yalan söylerdi.
 */
export default function TeleskorOnayModal({
  baslik,
  uyari,
  alanEtiketi,
  alanIpucu,
  zorunlu = true,
  onayMetni = "Onayla",
  tehlikeli = false,
  secim,
  baslangicDegeri = "",
  azamiUzunluk = 300,
  enAzUzunluk = 1,
  onKapat,
  onOnayla,
}: {
  baslik: string;
  uyari: string;
  alanEtiketi: string;
  alanIpucu?: string;
  /** Metin boşken onay düğmesi kapalı kalsın mı? */
  zorunlu?: boolean;
  onayMetni?: string;
  /** Geri alınamaz işlem (iptal/iade, hesap kapatma) — düğme kırmızı. */
  tehlikeli?: boolean;
  /**
   * İSTEĞE BAĞLI ikinci alan: metnin yanında bir de seçim gerektiren
   * işlemler için (bugün yalnız susturma süresi).
   *
   * Ayrı bir modal yazmak yerine buraya eklendi çünkü asıl değer bu
   * bileşenin ÇÖZDÜĞÜ şeylerde: hatayı modalın içinde göstermek (metin
   * kaybolmasın), gönderim sırasında düğmeyi kilitlemek, detay modalının
   * üstünde açılmak. İkinci bir kopya yazılsaydı o üç karar zamanla
   * ayrışırdı — ve ilk ayrışan hep hata gösterimi olur.
   */
  secim?: {
    etiket: string;
    varsayilan: string;
    secenekler: { deger: string; etiket: string }[];
  };
  /** Alanın açılıştaki metni (ör. aynı oturumda son yazılan gerekçe). */
  baslangicDegeri?: string;
  /** Alanın en çok karakteri — sunucunun sınırına göre çağıran verir. */
  azamiUzunluk?: number;
  /**
   * Zorunlu alanın en az karakteri (boşluklar sayılmaz). Sunucu gerekçeyi
   * en az 3 karakter istiyorsa çağıran 3 verir: düğme o zamana dek kapalı
   * kalır, kısa gerekçe sunucuya gidip 400 ile geri dönmez.
   */
  enAzUzunluk?: number;
  onKapat: () => void;
  onOnayla: (deger: string, secim: string) => Promise<void>;
}) {
  const [deger, setDeger] = useState(baslangicDegeri);
  const [secilen, setSecilen] = useState(secim?.varsayilan ?? "");
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const pencere = useEscIleKapat(onKapat);

  const enAz = Math.max(1, enAzUzunluk);
  const gecerli = !zorunlu || deger.trim().length >= enAz;

  async function gonder() {
    if (!gecerli) return;
    setGonderiliyor(true);
    setHata(null);
    try {
      await onOnayla(deger.trim(), secilen);
    } catch (e) {
      // HATA MODALIN İÇİNDE: modal kapanıp arkadaki sayfada gösterilseydi
      // kullanıcı yazdığı metni kaybeder ve baştan yazardı.
      setHata(e instanceof ApiError ? e.message : "İşlem tamamlanamadı.");
      setGonderiliyor(false);
    }
  }

  return (
    // zIndex 110: bu modal DETAY modalının (100) üstünde açılıyor.
    <div ref={pencere} className="modal-overlay" style={{ zIndex: 110 }} onClick={onKapat}>
      <div
        className="modal"
        style={{ maxWidth: 520 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="card-title" style={{ margin: 0 }}>
            {baslik}
          </div>
          <button className="btn btn-ghost btn-sm" onClick={onKapat}>
            Kapat
          </button>
        </div>
        <div className="card-pad">
          <div style={{ fontSize: 13, lineHeight: 1.45, marginBottom: 12 }}>
            {uyari}
          </div>

          {hata && <div className="alert alert-error">{hata}</div>}

          {secim && (
            <div className="field">
              <label className="label">{secim.etiket}</label>
              <select
                className="select"
                value={secilen}
                onChange={(e) => setSecilen(e.target.value)}
              >
                {secim.secenekler.map((s) => (
                  <option key={s.deger} value={s.deger}>
                    {s.etiket}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="field">
            <label className="label">{alanEtiketi}</label>
            <input
              className="input"
              maxLength={azamiUzunluk}
              autoFocus
              onFocus={(e) => e.target.select()}
              value={deger}
              onChange={(e) => setDeger(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") gonder();
              }}
              placeholder={alanIpucu}
            />
            {zorunlu && enAz > 1 && !gecerli && (
              <div className="muted" style={{ fontSize: 11.5, marginTop: 4 }}>
                En az {enAz} karakter.
              </div>
            )}
          </div>

          <div className="form-actions">
            <button
              className={`btn ${tehlikeli ? "btn-danger" : "btn-primary"}`}
              disabled={!gecerli || gonderiliyor}
              onClick={gonder}
            >
              {gonderiliyor ? "Uygulanıyor…" : onayMetni}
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
