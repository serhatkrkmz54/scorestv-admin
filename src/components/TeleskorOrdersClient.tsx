"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  apiTeleskorOrders,
  apiTeleskorSmsDurumu,
  apiTeleskorUpdateOrder,
  ApiError,
} from "@/lib/api-client";
import type { TeleskorMarketOrder, TeleskorOrderStatus, TeleskorSmsDurumu } from "@/lib/types";
import { formatDate } from "@/lib/format";
import TeleskorOnayModal from "./TeleskorOnayModal";

const DURUM_TR: Record<TeleskorOrderStatus, string> = {
  HAZIRLANIYOR: "Hazırlanıyor",
  TESLIM_EDILDI: "Teslim edildi",
  IPTAL: "İptal",
};

/**
 * Üye kartından gelen bağlantının (?kullanici=ID) üyesi; yoksa null. Adres
 * bu sayfa açıkken değişmiyor (başka arama dizesi = sayfa yeniden kurulur),
 * abonelik bu yüzden boş; sunucuda null.
 */
function urlKullanicisi(): string | null {
  return new URLSearchParams(window.location.search).get("kullanici")?.trim() || null;
}
const abonelikYok = () => () => {};
const sunucudaKullaniciYok = () => null;

/**
 * TELEFON ONAYI (V133): SMS çalışıyor mu, market şart koşuyor mu, bugün kaç
 * SMS gitti. Eski api-1'de ve okunamazsa kutu yok: sipariş listesi beklemez.
 */
function SmsDurumu() {
  const [d, setD] = useState<TeleskorSmsDurumu | null>(null);
  useEffect(() => {
    apiTeleskorSmsDurumu().then(setD, () => {});
  }, []);
  if (!d) return null;
  const durum = !d.acik
    ? "Kapalı: SMS anahtarları sunucuya girilmemiş, market telefon istemiyor."
    : d.sart
      ? "Açık: marketten alım için onaylı telefon isteniyor."
      : "SMS hazır, market henüz telefon istemiyor. Ayarlar, Telepuan grubunda \"Market: onaylı telefon şartı\".";
  return (
    <div className="card card-pad" style={{ marginBottom: 12, fontSize: 13 }}>
      <div style={{ fontWeight: 600 }}>Telefon onayı</div>
      <div className="muted">{durum}</div>
      {d.acik && (
        <div style={{ marginTop: 4 }}>
          Son 24 saat: {d.gonderilen} / {d.tavan} SMS, {d.onaylanan} numara onaylandı
          {d.dusen > 0 ? `, ${d.dusen} SMS gönderilemedi (son hata ${d.sonHata ?? "-"})` : ""}.
        </div>
      )}
    </div>
  );
}

/**
 * TELESKOR — market siparişleri.
 *
 * <h3>Bir üyenin geçmişi tek kutudan</h3>
 * Destek sorusu hep aynı: "ben bunu almıştım, ne oldu?" Arama kutusu
 * kullanıcı adı, e-posta ya da kimlikle çalışıyor — destek elindeki
 * bilgiyle arayabilmeli, hangisi olduğunu bilmek zorunda kalmamalı.
 */
export default function TeleskorOrdersClient() {
  const [rows, setRows] = useState<TeleskorMarketOrder[]>([]);
  // Üye kartından gelen bağlantı (?kullanici=ID): o üyenin BÜTÜN
  // siparişleri (durum süzgeci "Tümü"). Eskiden açılış efekti üç süzgeci
  // state'e yazıyordu; şimdi yönetici değiştirene kadar adresten türetiliyor
  // (null = yönetici bu süzgece henüz dokunmadı).
  const adrestekiUye = useSyncExternalStore(abonelikYok, urlKullanicisi, sunucudaKullaniciYok);
  const [durumSecim, setDurum] = useState<"" | TeleskorOrderStatus | null>(null);
  const [kullaniciSecim, setKullanici] = useState<string | null>(null);
  const [aramaSecim, setArama] = useState<string | null>(null);
  const durum = durumSecim ?? (adrestekiUye ? "" : "HAZIRLANIYOR");
  const kullanici = kullaniciSecim ?? adrestekiUye ?? "";
  const arama = aramaSecim ?? adrestekiUye ?? "";
  const [loading, setLoading] = useState(true);
  const [hata, setHata] = useState<string | null>(null);
  const [islemdeki, setIslemdeki] = useState<number | null>(null);

  // Durum değişikliği modalı — eskiden tarayıcının prompt() kutusuydu.
  // İptal, ödenen puanı iade eden geri alınamaz bir işlem; onayı düzgün
  // bir pencerede almak gerekiyor.
  const [durumModal, setDurumModal] = useState<{
    siparis: TeleskorMarketOrder;
    yeni: TeleskorOrderStatus;
  } | null>(null);

  // Süzgeç hızlı değişince (bağlantıdan gelen üye gibi) GEÇ gelen eski
  // yanıt yenisinin üstüne yazmasın: yalnız son isteğin cevabı işlenir.
  const istekNo = useRef(0);
  // "Yükleniyor"u açan yazım burada değil: açılışta loading zaten true,
  // süzgeç değişince süzgeci değiştiren yerde (durumSec/kullaniciSec), elle
  // tazelemede yenile()'de açılıyor.
  const load = useCallback(() => {
    const no = ++istekNo.current;
    return apiTeleskorOrders({ durum, kullanici, limit: 200 })
      .then(
        (r) => {
          if (no !== istekNo.current) return;
          setRows(r);
          setHata(null);
        },
        (e) => {
          if (no !== istekNo.current) return;
          setHata(e instanceof ApiError ? e.message : "Siparişler alınamadı.");
        },
      )
      .finally(() => {
        if (no === istekNo.current) setLoading(false);
      });
  }, [durum, kullanici]);

  const yenile = useCallback(() => {
    setLoading(true);
    return load();
  }, [load]);

  useEffect(() => {
    load();
  }, [load]);

  // Süzgeç GERÇEKTEN değişince efekt yeniden okur; aynı değerde istek yok,
  // "Yükleniyor" da açılmaz (yoksa kapatacak istek olmazdı).
  const durumSec = (d: "" | TeleskorOrderStatus) => {
    if (d !== durum) setLoading(true);
    setDurum(d);
  };
  const kullaniciSec = (k: string) => {
    if (k !== kullanici) setLoading(true);
    setKullanici(k);
  };

  async function durumUygula(
    s: TeleskorMarketOrder,
    yeni: TeleskorOrderStatus,
    not_: string,
  ) {
    setIslemdeki(s.id);
    try {
      await apiTeleskorUpdateOrder(s.id, yeni, not_ || undefined);
      await yenile();
      setHata(null);
    } finally {
      setIslemdeki(null);
    }
  }

  return (
    <div className="stack">
      <div className="spread">
        <div>
          <h1 className="page-title">Market Siparişleri</h1>
          <div className="muted" style={{ fontSize: 13 }}>
            Telepuanla alınan ürünler. <b>İptal</b>, ödenen puanı kullanıcıya
            iade eder ve stoğu geri ekler — bir kez.
          </div>
        </div>
        <button className="btn" onClick={yenile}>
          Yenile
        </button>
      </div>

      {hata && <div className="alert alert-error">{hata}</div>}

      <SmsDurumu />

      <div className="card card-pad">
        <div
          style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}
        >
          {(["HAZIRLANIYOR", "TESLIM_EDILDI", "IPTAL", ""] as const).map((d) => (
            <button
              key={d || "tumu"}
              className={`btn btn-sm ${durum === d ? "btn-primary" : ""}`}
              onClick={() => durumSec(d)}
            >
              {d ? DURUM_TR[d] : "Tümü"}
            </button>
          ))}
          <div style={{ flex: 1 }} />
          <input
            className="input"
            style={{ maxWidth: 260 }}
            value={arama}
            onChange={(e) => setArama(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") kullaniciSec(arama.trim());
            }}
            placeholder="Üye: kullanıcı adı, e-posta ya da id"
          />
          <button
            className="btn btn-sm"
            onClick={() => kullaniciSec(arama.trim())}
          >
            Ara
          </button>
          {kullanici && (
            <button
              className="btn btn-sm btn-ghost"
              onClick={() => {
                setArama("");
                kullaniciSec("");
              }}
            >
              Temizle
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
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Üye</th>
                  <th>Ürün</th>
                  <th>Puan</th>
                  <th>Teslimat bilgisi</th>
                  <th>Tarih</th>
                  <th>Durum</th>
                  <th style={{ textAlign: "right" }}>İşlemler</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{s.username ?? "—"}</div>
                      <div className="muted" style={{ fontSize: 12 }}>
                        {s.email ?? `#${s.user_id}`}
                      </div>
                      {s.telefon ? (
                        <div className="muted" style={{ fontSize: 12 }}>
                          {s.telefon} · {s.telefon_onayli ? "onaylı" : "onaysız"}
                        </div>
                      ) : null}
                    </td>
                    <td>
                      {s.urun_adi}
                      {s.premium_gun != null && (
                        <div className="muted" style={{ fontSize: 12 }}>
                          Premium {s.premium_gun} gün, kendiliğinden verildi
                        </div>
                      )}
                    </td>
                    <td>{s.odenen_puan} TP</td>
                    <td style={{ maxWidth: 240 }}>
                      {/* KİŞİSEL VERİ: hesap anonimleştirilince Teleskor
                          tarafında bu alan siliniyor, sipariş satırı kalıyor. */}
                      <div style={{ fontSize: 12.5, whiteSpace: "pre-wrap" }}>
                        {s.teslimat_notu ?? "—"}
                      </div>
                      {s.yonetici_notu && (
                        <div className="muted" style={{ fontSize: 12 }}>
                          ↳ {s.yonetici_notu}
                        </div>
                      )}
                    </td>
                    <td style={{ fontSize: 12.5 }}>
                      {formatDate(s.created_at)}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          s.durum === "TESLIM_EDILDI"
                            ? "badge-published"
                            : s.durum === "IPTAL"
                              ? "badge-archived"
                              : "badge-scheduled"
                        }`}
                      >
                        {DURUM_TR[s.durum]}
                      </span>
                    </td>
                    <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                      {s.durum === "HAZIRLANIYOR" && (
                        <button
                          className="btn btn-sm btn-success"
                          disabled={islemdeki === s.id}
                          onClick={() => setDurumModal({ siparis: s, yeni: "TESLIM_EDILDI" })}
                        >
                          Teslim
                        </button>
                      )}
                      {s.durum !== "IPTAL" && (
                        <button
                          className="btn btn-sm btn-danger"
                          style={{ marginLeft: 6 }}
                          disabled={islemdeki === s.id}
                          onClick={() => setDurumModal({ siparis: s, yeni: "IPTAL" })}
                        >
                          İptal + iade
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {durumModal && (
        <TeleskorOnayModal
          baslik={
            durumModal.yeni === "TESLIM_EDILDI"
              ? "Siparişi teslim edildi işaretle"
              : "Siparişi iptal et"
          }
          uyari={
            durumModal.yeni === "TESLIM_EDILDI"
              ? `"${durumModal.siparis.urun_adi}" teslim edildi olarak ` +
                "işaretlenecek. Yazdığın not kullanıcının Siparişlerim " +
                "ekranında görünecek."
              : `"${durumModal.siparis.urun_adi}" iptal edilecek. ` +
                `${durumModal.siparis.odenen_puan} TP kullanıcıya İADE ` +
                "EDİLECEK ve stok geri eklenecek." +
                (durumModal.siparis.premium_gun != null
                  ? ` Verilen ${durumModal.siparis.premium_gun} gün Premium geri alınacak.`
                  : "") +
                " İade bir kez yapılır; iptal edilen sipariş yeniden açılamaz."
          }
          alanEtiketi={
            durumModal.yeni === "TESLIM_EDILDI"
              ? "Kullanıcıya gösterilecek not"
              : "İptal gerekçesi — kullanıcı GÖRÜR"
          }
          alanIpucu={
            durumModal.yeni === "TESLIM_EDILDI"
              ? "Kargo takip no ya da kupon kodu"
              : "Sponsor kampanyayı durdurdu"
          }
          // Teslimde not ZORUNLU DEĞİL: kargo numarası olmayan dijital
          // ürünlerde yazacak bir şey olmayabilir. İptalde zorunlu —
          // puanı geri gelen kullanıcı sebebini görmeli.
          zorunlu={durumModal.yeni === "IPTAL"}
          onayMetni={
            durumModal.yeni === "TESLIM_EDILDI" ? "Teslim edildi" : "İptal et ve iade et"
          }
          tehlikeli={durumModal.yeni === "IPTAL"}
          onKapat={() => setDurumModal(null)}
          onOnayla={async (deger) => {
            await durumUygula(durumModal.siparis, durumModal.yeni, deger);
            setDurumModal(null);
          }}
        />
      )}
    </div>
  );
}

/** Üye kartının moderasyon özeti de aynı adları kullanır. */
export { DURUM_TR as SIPARIS_DURUM_TR };
