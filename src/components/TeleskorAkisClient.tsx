"use client";

import { useCallback, useEffect, useState } from "react";
import {
  apiTeleskorAkisSikayetler,
  apiTeleskorAkisSikayetKapat,
  apiTeleskorGonderiHassas,
  ApiError,
} from "@/lib/api-client";
import type {
  TeleskorAkisSikayeti,
  TeleskorGonderiMedyasi,
} from "@/lib/types";
import { formatDate } from "@/lib/format";
import KaldirPenceresi, { type KaldirmaHedefi } from "./akis/KaldirPenceresi";
import TeleskorOnayModal from "./TeleskorOnayModal";

/**
 * SOSYAL AKIŞ MODERASYONU — şikayet edilen gönderi ve yorumlar.
 *
 * <h3>Sohbet ekranından farkı: İKİ HEDEF TÜRÜ</h3>
 * Bir şikayetin hedefi gönderinin kendisi ya da altındaki bir yorum
 * olabiliyor. Ayrım {@code yorum_id} alanında — doluysa hedef yorum.
 * Yönetici her iki durumda da GÖNDERİYİ görüyor: "salak" yazan bir
 * yorumun hedefi gönderinin içeriği olabilir ve bağlam olmadan karar
 * verilemez.
 *
 * <h3>Üç farklı sonuç</h3>
 * <ul>
 *   <li><b>Kaldır (V132):</b> gönderi ya da yorum; sebep ve ceza
 *       {@link KaldirPenceresi}'nde, kullanıcıya haber gider.</li>
 *   <li><b>Yersiz bul:</b> içeriğe hiç dokunulmaz, şikayet kapanır.</li>
 *   <li><b>Hassas işaretle (V91):</b> gönderi SİLİNMEZ; uygulamada
 *       bulanık ya da gizli gösterilir. Gerekçe zorunlu.</li>
 * </ul>
 *
 * <h3>Satırlar HEDEF başına gruplanıyor</h3>
 * Aynı gönderiyi beş kişi şikayet ettiyse yönetici metni beş kez
 * okumasın. Sayı da bir bilgi ve kartta gösteriliyor.
 */
export default function TeleskorAkisClient({ onDegisti }: { onDegisti?: () => void } = {}) {
  const [satirlar, setSatirlar] = useState<TeleskorAkisSikayeti[]>([]);
  const [loading, setLoading] = useState(true);
  const [hata, setHata] = useState<string | null>(null);
  const [bilgi, setBilgi] = useState<string | null>(null);
  /** Kaldırma penceresi (V132): sebep, ceza ve kullanıcıya haber. */
  const [kaldirilan, setKaldirilan] = useState<KaldirmaHedefi | null>(null);
  const [onay, setOnay] = useState<{
    baslik: string;
    uyari: string;
    tehlikeli: boolean;
    onayMetni: string;
    /** Gerekçe zorunlu mu (yalnız hassas işaretinde — sunucu istiyor). */
    gerekceli?: boolean;
    calistir: (not: string) => Promise<void>;
  } | null>(null);

  // İlk yükleme efektten: durum yalnız sözün geri çağrılarında yazılıyor
  // (react-hooks/set-state-in-effect). `loading` zaten true başlıyor;
  // elle tazeleme `yenile` ile (önce yükleniyor durumunu açıyor).
  const load = useCallback(
    () =>
      apiTeleskorAkisSikayetler(100)
        .then(
          (r) => {
            setSatirlar(r);
            setHata(null);
          },
          (e) => {
            setHata(e instanceof ApiError ? e.message : "Şikayetler alınamadı.");
          },
        )
        .finally(() => setLoading(false)),
    [],
  );

  useEffect(() => {
    load();
  }, [load]);

  const yenile = useCallback(() => {
    setLoading(true);
    return load();
  }, [load]);

  // HEDEF BAŞINA GRUPLAMA. Anahtar hem türü hem kimliği taşıyor:
  // yalnız kimlikle gruplasaydık 7 numaralı gönderi ile 7 numaralı
  // yorumun şikayetleri aynı karta düşerdi — iki ayrı kimlik uzayı.
  const gruplar = new Map<string, TeleskorAkisSikayeti[]>();
  for (const s of satirlar) {
    const anahtar =
      s.yorum_id != null ? `y${s.yorum_id}` : `g${s.gonderi_id}`;
    const liste = gruplar.get(anahtar) ?? [];
    liste.push(s);
    gruplar.set(anahtar, liste);
  }

  function gonderiSil(g: TeleskorAkisSikayeti[]) {
    setKaldirilan({ tur: "GONDERI", id: g[0].gonderi_id!, kullaniciAdi: g[0].gonderi_yazari ?? undefined });
  }

  function yorumSil(g: TeleskorAkisSikayeti[]) {
    setKaldirilan({ tur: "YORUM", id: g[0].yorum_id!, kullaniciAdi: g[0].yorum_yazari ?? undefined });
  }

  function hassasDegistir(g: TeleskorAkisSikayeti[]) {
    const ilk = g[0];
    const isaretle = !ilk.hassas_moderasyon;
    setOnay({
      baslik: isaretle ? "Hassas içerik olarak işaretle" : "Hassas işaretini kaldır",
      uyari: isaretle
        ? `${ilk.gonderi_yazari ?? "?"} kullanıcısının gönderisi hassas içerik ` +
          "olarak işaretlenecek. Gönderi SİLİNMEZ; uygulamada izleyenin " +
          "tercihine göre bulanık ya da gizli görünür. Şikayetler açık kalır."
        : "Yöneticinin koyduğu hassas işareti kalkacak." +
          (ilk.hassas_yazar
            ? " Yazar gönderiyi KENDİSİ de hassas işaretlemiş; o işaret kalır, " +
              "gönderi yine hassas görünür."
            : " Gönderi uygulamada normal görünür."),
      tehlikeli: false,
      onayMetni: isaretle ? "Hassas işaretle" : "İşareti kaldır",
      gerekceli: true,
      calistir: async (gerekce) => {
        await apiTeleskorGonderiHassas(ilk.gonderi_id!, isaretle, gerekce);
        await yenile();
      },
    });
  }

  function sikayetKapat(s: TeleskorAkisSikayeti) {
    setOnay({
      baslik: "Şikayeti kapat",
      uyari:
        "Şikayet yersiz bulunmuş sayılacak. İçeriğe DOKUNULMAZ, yerinde " +
        "kalır ve kullanıcılara görünmeye devam eder.",
      tehlikeli: false,
      onayMetni: "Yersiz bul ve kapat",
      calistir: async () => {
        await apiTeleskorAkisSikayetKapat(s.sikayet_id);
        await yenile();
      },
    });
  }

  return (
    <div className="stack">
      <div className="spread">
        <div className="muted" style={{ fontSize: 13 }}>
          Kullanıcıların şikâyet ettiği gönderiler ve yorumlar. Kapatılanlar listeden düşer.
        </div>
        <button className="btn" onClick={yenile}>
          Yenile
        </button>
      </div>

      {hata && <div className="alert alert-error">{hata}</div>}
      {bilgi && <div className="alert alert-success">{bilgi}</div>}

      <div className="card card-pad">
        {loading ? (
          <div className="muted" style={{ fontSize: 13 }}>
            Yükleniyor…
          </div>
        ) : gruplar.size === 0 ? (
          <div className="muted" style={{ fontSize: 13 }}>
            Bekleyen şikayet yok.
          </div>
        ) : (
          <div className="stack">
            {[...gruplar.entries()].map(([anahtar, g]) => (
              <SikayetKarti
                key={anahtar}
                grup={g}
                onGonderiSil={() => gonderiSil(g)}
                onHassas={() => hassasDegistir(g)}
                onYorumSil={() => yorumSil(g)}
                onKapat={sikayetKapat}
              />
            ))}
          </div>
        )}
      </div>

      {kaldirilan && (
        <KaldirPenceresi
          hedefler={[kaldirilan]}
          onKapat={() => setKaldirilan(null)}
          onBitti={(_, ozet) => {
            setKaldirilan(null);
            setBilgi(ozet);
            void yenile();
            onDegisti?.();
          }}
        />
      )}

      {onay && (
        <TeleskorOnayModal
          baslik={onay.baslik}
          uyari={onay.uyari}
          alanEtiketi={
            onay.gerekceli
              ? "Gerekçe (zorunlu — denetim kaydına girer)"
              : "Not (isteğe bağlı — yalnız kendi kaydın için)"
          }
          alanIpucu={
            onay.gerekceli ? "En az 3 karakter" : "Boş bırakabilirsin"
          }
          // Silme ve kapatma uçları gerekçe İSTEMİYOR; zorunlu yapılsaydı
          // sunucunun sormadığı bir şeyi dayatmış olurduk. Hassas işareti
          // istiyor (en çok 200 karakteri kayda giriyor).
          zorunlu={onay.gerekceli ?? false}
          azamiUzunluk={onay.gerekceli ? 200 : 300}
          onayMetni={onay.onayMetni}
          tehlikeli={onay.tehlikeli}
          onKapat={() => setOnay(null)}
          onOnayla={async (deger) => {
            if (onay.gerekceli && deger.length < 3) {
              throw new ApiError(400, "Gerekçe en az 3 karakter olmalı.");
            }
            await onay.calistir(deger);
            setOnay(null);
            setHata(null);
          }}
        />
      )}
    </div>
  );
}

/** Uygulamanın şikâyet sebepleri (sunucu `SikayetService.SEBEPLER`). */
const SIKAYET_SEBEBI: Record<string, string> = {
  HAKARET: "Hakaret ya da küfür",
  SPAM: "Spam ya da reklam",
  NEFRET: "Nefret söylemi",
  BAHIS: "Bahis kuponu ya da bahis sitesi",
  DIGER: "Diğer",
};

// ---------------------------------------------------------------------

function SikayetKarti({
  grup,
  onGonderiSil,
  onHassas,
  onYorumSil,
  onKapat,
}: {
  grup: TeleskorAkisSikayeti[];
  onGonderiSil: () => void;
  onHassas: () => void;
  onYorumSil: () => void;
  onKapat: (s: TeleskorAkisSikayeti) => void;
}) {
  const ilk = grup[0];
  const yorumHedefi = ilk.yorum_id != null;
  const gonderiSilinmis = ilk.gonderi_silindi != null;
  const yorumSilinmis = ilk.yorum_silindi != null;
  // HABERİN YORUMU (sunucu V126): bağlam gönderi değil haber; haberin
  // kendisi şikâyet edilemiyor, o yüzden yalnız yorum silinebiliyor.
  const haberYorumu = ilk.haber_id != null;

  return (
    <div
      style={{
        border: "1px solid var(--border)",
        borderRadius: 10,
        padding: 14,
      }}
    >
      <div className="spread" style={{ alignItems: "flex-start" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600, fontSize: 13.5 }}>
            {/* HEDEF TÜRÜ EN BAŞTA: yöneticinin ilk sorusu "neye
                bakıyorum". Aşağıdaki iki kutu her zaman aynı sırada
                (önce gönderi, sonra yorum) ve bu rozet olmadan hangisinin
                şikayet edildiği ancak düğmelere bakarak anlaşılırdı. */}
            <span className="badge">
              {yorumHedefi ? "Yorum şikayeti" : "Gönderi şikayeti"}
            </span>
            {/* MAÇ ARTIK ZORUNLU DEĞİL (sunucu V41: düz gönderi).
                Koşulsuz basılsaydı maçsız gönderilerde "maç #null"
                yazardı — yöneticiye var olmayan bir kimlik göstermek,
                hiçbir şey göstermemekten kötü. */}
            {ilk.mac_id != null ? (
              <span
                className="muted"
                style={{ fontWeight: 400, marginLeft: 8 }}
              >
                maç #{ilk.mac_id}
              </span>
            ) : (
              <span
                className="muted"
                style={{ fontWeight: 400, marginLeft: 8 }}
              >
                {haberYorumu ? "haber yorumu" : "serbest gönderi"}
              </span>
            )}
            {grup.length > 1 && (
              <span className="badge" style={{ marginLeft: 8 }}>
                {grup.length} şikayet
              </span>
            )}
          </div>
        </div>
      </div>

      {haberYorumu && (
        <div className="muted" style={{ marginTop: 10, fontSize: 13 }}>
          Haber:{" "}
          <a
            href={`https://www.teleskor.com.tr/haber/${ilk.haber_slug ?? ""}`}
            target="_blank"
            rel="noreferrer"
          >
            {ilk.haber_baslik ?? `#${ilk.haber_id}`}
          </a>
        </div>
      )}

      {/* GÖNDERİ — yorum şikayetinde de gösteriliyor (bağlam). */}
      {!haberYorumu && <Icerik
        etiket={
          yorumHedefi
            ? `Alıntılanan gönderi · ${ilk.gonderi_yazari ?? "?"}`
            : `Gönderi · ${ilk.gonderi_yazari ?? "?"}`
        }
        // Yorum gönderisinde tahmin yok; satır hiç çizilmiyor.
        tahmin={ilk.tahmin || undefined}
        metin={ilk.gonderi_metni}
        medya={ilk.medya}
        silinmis={gonderiSilinmis}
        hassasYazar={ilk.hassas_yazar === true}
        hassasYonetici={ilk.hassas_moderasyon === true}
        // Yorum şikayetinde gönderi SOLGUN: hedef o değil, bağlam.
        vurgulu={!yorumHedefi}
        eylem={
          gonderiSilinmis ? null : (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <button className="btn btn-sm btn-danger" onClick={onGonderiSil}>
                Gönderiyi kaldır
              </button>
              <button className="btn btn-sm" onClick={onHassas}>
                {ilk.hassas_moderasyon ? "Hassas işaretini kaldır" : "Hassas işaretle"}
              </button>
            </div>
          )
        }
      />}

      {yorumHedefi && (
        <Icerik
          etiket={`Şikayet edilen yorum · ${ilk.yorum_yazari ?? "?"}`}
          metin={ilk.yorum_metni}
          silinmis={yorumSilinmis}
          vurgulu
          eylem={
            yorumSilinmis ? null : (
              <button className="btn btn-sm btn-danger" onClick={onYorumSil}>
                Yorumu kaldır
              </button>
            )
          }
        />
      )}

      <div style={{ marginTop: 10 }}>
        {grup.map((s) => (
          <div
            key={s.sikayet_id}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "6px 0",
              borderTop: "1px solid var(--border)",
              fontSize: 12.5,
            }}
          >
            <span style={{ flex: 1 }}>
              <b>Sebep:</b> {SIKAYET_SEBEBI[s.sebep ?? ""] ?? (s.sebep || "—")}
              <span className="muted" style={{ marginLeft: 8 }}>
                #{s.sikayet_eden} · {formatDate(s.created_at)}
              </span>
            </span>
            <button className="btn btn-sm" onClick={() => onKapat(s)}>
              Yersiz bul
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Tek bir içerik kutusu (gönderi ya da yorum).
 *
 * <p>ZATEN SİLİNMİŞ içerikte silme düğmesi GÖSTERİLMİYOR: sunucu ikinci
 * silmeye 404 dönüyor ve düğmeyi göstermek yöneticiyi bir hataya davet
 * etmek olurdu. Kutu yine de çiziliyor — şikayetin neye açıldığı
 * görünmeli.
 */
/**
 * ŞİKAYET EDİLEN EKLER.
 *
 * <h3>Küçük sürüm gösteriliyor, büyük DEĞİL</h3>
 * Moderasyon listesinde onlarca kart olabiliyor; her biri 1080 piksellik
 * bir görsel indirseydi ekran açılmazdı. Tam hâli yeni sekmede.
 *
 * <h3>Video OYNATILMIYOR, kapak gösteriliyor</h3>
 * Sayfada beş video birden otomatik oynasaydı hem bant genişliği hem
 * dikkat dağılırdı. Yönetici kapağa bakıp karar veremiyorsa bağlantıyı
 * yeni sekmede açıyor.
 */
export function Ekler({ medya }: { medya: TeleskorGonderiMedyasi[] }) {
  return (
    <div
      style={{
        marginTop: 8,
        display: "flex",
        flexWrap: "wrap",
        gap: 8,
      }}
    >
      {medya.map((m, i) => {
        const video = m.tur === "VIDEO";
        // AÇILACAK ADRES: videoda mp4, fotoğrafta büyük sürüm.
        const hedef = (video ? m.video : m.buyuk) || m.kucuk;
        return (
          <a
            key={i}
            href={hedef}
            target="_blank"
            rel="noreferrer"
            title={video ? "Videoyu aç" : "Fotoğrafı aç"}
            style={{
              position: "relative",
              display: "block",
              width: 96,
              height: 96,
              borderRadius: 8,
              overflow: "hidden",
              border: "1px solid var(--border)",
              background: "var(--pill, rgba(0,0,0,0.06))",
            }}
          >
            {m.kucuk && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={m.kucuk}
                alt=""
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            )}
            {video && (
              <span
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#fff",
                  fontSize: 22,
                  textShadow: "0 1px 4px rgba(0,0,0,.7)",
                }}
              >
                ▶
              </span>
            )}
            {video && m.saniye ? (
              <span
                style={{
                  position: "absolute",
                  right: 4,
                  bottom: 4,
                  padding: "1px 5px",
                  borderRadius: 4,
                  background: "rgba(0,0,0,.65)",
                  color: "#fff",
                  fontSize: 11,
                }}
              >
                {Math.floor(m.saniye / 60)}:
                {String(m.saniye % 60).padStart(2, "0")}
              </span>
            ) : null}
          </a>
        );
      })}
    </div>
  );
}

function Icerik({
  etiket,
  tahmin,
  metin,
  medya,
  silinmis,
  hassasYazar = false,
  hassasYonetici = false,
  vurgulu,
  eylem,
}: {
  etiket: string;
  tahmin?: string;
  metin: string | null;
  medya?: TeleskorGonderiMedyasi[] | null;
  silinmis: boolean;
  /** Yazar kendi gönderisini hassas işaretlemiş (panel kaldıramaz). */
  hassasYazar?: boolean;
  /** Yönetici hassas işaretlemiş. */
  hassasYonetici?: boolean;
  vurgulu: boolean;
  eylem: React.ReactNode;
}) {
  return (
    <div
      style={{
        marginTop: 10,
        display: "flex",
        alignItems: "flex-start",
        gap: 12,
        opacity: vurgulu && !silinmis ? 1 : 0.62,
      }}
    >
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="muted" style={{ fontSize: 12 }}>
          {etiket}
          {silinmis && (
            <span className="badge" style={{ marginLeft: 8 }}>
              Silinmiş
            </span>
          )}
          {/* İKİ İŞARET AYRI YAZILIYOR: yönetici kendi işaretini kaldırsa
              da yazarınki kalır ve gönderi hassas görünmeye devam eder —
              rozet tek olsaydı "kaldırdım ama hâlâ bulanık" sorusu
              cevapsız kalırdı. */}
          {hassasYonetici && (
            <span className="badge" style={{ marginLeft: 8 }}>
              Hassas (yönetici)
            </span>
          )}
          {hassasYazar && (
            <span className="badge" style={{ marginLeft: 8 }}>
              Hassas (yazar)
            </span>
          )}
        </div>
        <div
          style={{
            marginTop: 5,
            padding: "10px 12px",
            background: "var(--pill, rgba(0,0,0,0.04))",
            borderRadius: 8,
            fontSize: 13.5,
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
          }}
        >
          {tahmin && (
            <div style={{ fontWeight: 600, marginBottom: metin ? 6 : 0 }}>
              {tahmin}
            </div>
          )}
          {/* METİN BOŞ OLABİLİR: gönderide yorum yazmak isteğe bağlı.
              Boş bir kutu göstermek yerine bunu açıkça söylüyoruz —
              yönetici "metin yüklenmedi mi?" diye düşünmesin. */}
          {metin && metin.trim().length > 0 ? (
            metin
          ) : (
            <span className="muted">(metin yok — yalnız tahmin)</span>
          )}
          {medya && medya.length > 0 && <Ekler medya={medya} />}
        </div>
      </div>
      {eylem}
    </div>
  );
}
