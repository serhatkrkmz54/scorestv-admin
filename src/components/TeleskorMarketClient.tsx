"use client";

import { useCallback, useEffect, useState } from "react";
import {
  apiTeleskorProducts,
  apiTeleskorCreateProduct,
  apiTeleskorUpdateProduct,
  apiTeleskorDeactivateProduct,
  apiTeleskorHaberGorsel,
  ApiError,
} from "@/lib/api-client";
import type {
  TeleskorMarketProduct,
  TeleskorMarketProductRequest,
} from "@/lib/types";

/**
 * TELESKOR — Telepuan Marketi ürün yönetimi.
 *
 * <p>Fiyat birimi TELEPUAN; para değil. Telepuan satın alınamıyor ve paraya
 * çevrilemiyor — kullanıcı ürünü yalnız oyunlardan kazandığı puanla alıyor.
 */

type Taslak = {
  ad: string;
  aciklama: string;
  gorselUrl: string;
  fiyat: string;
  stok: string;
  kisiBasiLimit: string;
  sira: string;
  teslimatNotuIstiyor: boolean;
  teslimatAciklamasi: string;
  /** Premium ürünü mü; süre metni ayrı (kutu kapanınca yazılan kaybolmasın). */
  premium: boolean;
  premiumGun: string;
  aktif: boolean;
};

const BOS: Taslak = {
  ad: "",
  aciklama: "",
  gorselUrl: "",
  fiyat: "",
  stok: "0",
  kisiBasiLimit: "",
  sira: "0",
  teslimatNotuIstiyor: false,
  teslimatAciklamasi: "",
  premium: false,
  premiumGun: "30",
  aktif: true,
};

function taslaga(u: TeleskorMarketProduct): Taslak {
  return {
    ad: u.ad,
    aciklama: u.aciklama ?? "",
    gorselUrl: u.gorsel_url ?? "",
    fiyat: String(u.fiyat),
    stok: String(u.stok),
    kisiBasiLimit: u.kisi_basi_limit == null ? "" : String(u.kisi_basi_limit),
    sira: String(u.sira),
    teslimatNotuIstiyor: u.teslimat_notu_istiyor,
    teslimatAciklamasi: u.teslimat_aciklamasi ?? "",
    premium: u.premium_gun != null,
    premiumGun: String(u.premium_gun ?? 30),
    aktif: u.aktif,
  };
}

function istege(t: Taslak): TeleskorMarketProductRequest {
  return {
    ad: t.ad.trim(),
    aciklama: t.aciklama.trim() || null,
    // Boş metin de gidiyor: null "dokunma" demek, fotoğraf kaldırılamazdı.
    gorselUrl: t.gorselUrl.trim(),
    fiyat: Number(t.fiyat),
    stok: Number(t.stok),
    // Boş bırakılan limit "sınırsız" demek — null gidiyor.
    kisiBasiLimit: t.kisiBasiLimit.trim() ? Number(t.kisiBasiLimit) : null,
    sira: Number(t.sira),
    teslimatNotuIstiyor: !t.premium && t.teslimatNotuIstiyor,
    teslimatAciklamasi: t.teslimatAciklamasi.trim() || null,
    premiumGun: t.premium ? Number(t.premiumGun) : 0,
    aktif: t.aktif,
  };
}

export default function TeleskorMarketClient() {
  const [rows, setRows] = useState<TeleskorMarketProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [hata, setHata] = useState<string | null>(null);
  const [duzenlenen, setDuzenlenen] = useState<number | "yeni" | null>(null);
  const [taslak, setTaslak] = useState<Taslak>(BOS);
  const [kaydediliyor, setKaydediliyor] = useState(false);
  /** Fotoğraf yükleme yüzdesi; null = yükleme yok. */
  const [yuklenen, setYuklenen] = useState<number | null>(null);

  // İlk yükleme efektten: durum yalnız sözün geri çağrılarında yazılıyor
  // (react-hooks/set-state-in-effect).
  const load = useCallback(
    () =>
      apiTeleskorProducts()
        .then(
          (r) => {
            setRows(r);
            setHata(null);
          },
          (e) => {
            setHata(e instanceof ApiError ? e.message : "Ürünler alınamadı.");
          },
        )
        .finally(() => setLoading(false)),
    [],
  );

  useEffect(() => {
    load();
  }, [load]);

  function yeniAc() {
    setTaslak(BOS);
    setDuzenlenen("yeni");
  }

  function duzenlemeAc(u: TeleskorMarketProduct) {
    setTaslak(taslaga(u));
    setDuzenlenen(u.id);
  }

  async function fotografYukle(dosya: File) {
    setHata(null);
    setYuklenen(0);
    try {
      const y = await apiTeleskorHaberGorsel(dosya, setYuklenen);
      setTaslak((t) => ({ ...t, gorselUrl: y.url }));
    } catch (e) {
      setHata(e instanceof ApiError ? e.message : "Fotoğraf yüklenemedi.");
    } finally {
      setYuklenen(null);
    }
  }

  async function kaydet() {
    if (!taslak.ad.trim()) {
      setHata("Ürün adı zorunlu.");
      return;
    }
    if (!Number(taslak.fiyat) || Number(taslak.fiyat) < 1) {
      setHata("Fiyat en az 1 Telepuan olmalı.");
      return;
    }
    const gun = Number(taslak.premiumGun);
    if (taslak.premium && !(Number.isInteger(gun) && gun >= 1 && gun <= 366)) {
      setHata("Premium süresi 1 ile 366 gün arasında olmalı.");
      return;
    }
    setKaydediliyor(true);
    setHata(null);
    try {
      const kayit =
        duzenlenen === "yeni"
          ? await apiTeleskorCreateProduct(istege(taslak))
          : typeof duzenlenen === "number"
            ? await apiTeleskorUpdateProduct(duzenlenen, istege(taslak))
            : null;
      setDuzenlenen(null);
      // Eski api-1 (V135 öncesi) süreyi sessizce atar: ürün puanı alır,
      // Premium vermezdi. Vitrinde bırakılmıyor.
      if (kayit && taslak.premium && kayit.premium_gun !== gun) {
        await apiTeleskorDeactivateProduct(kayit.id);
        await load();
        setHata(
          "api-1 henüz güncellenmemiş: bu ürün Premium veremez, vitrinden kaldırıldı. " +
            "Sunucuyu güncelleyip ürünü yeniden kaydet.",
        );
        return;
      }
      await load();
    } catch (e) {
      setHata(e instanceof ApiError ? e.message : "Kaydedilemedi.");
    } finally {
      setKaydediliyor(false);
    }
  }

  async function pasiflestir(u: TeleskorMarketProduct) {
    if (
      !confirm(
        `"${u.ad}" vitrinden kaldırılsın mı?\n\n` +
          "Ürün SİLİNMEZ, pasifleşir: verilmiş siparişler ve geçmiş " +
          "olduğu gibi kalır. Geri açmak için ürünü düzenleyip 'Vitrinde " +
          "görünsün' kutusunu işaretle.",
      )
    ) {
      return;
    }
    try {
      await apiTeleskorDeactivateProduct(u.id);
      await load();
    } catch (e) {
      setHata(e instanceof ApiError ? e.message : "İşlem başarısız.");
    }
  }

  return (
    <div className="stack">
      <div className="spread">
        <div>
          <h1 className="page-title">Telepuan Marketi</h1>
          <div className="muted" style={{ fontSize: 13 }}>
            Kullanıcılar oyunlardan kazandıkları <b>Telepuan</b> ile bu
            ürünleri alıyor. Telepuan satın alınamaz ve paraya çevrilemez;
            fiyat alanı para değil, puandır.
          </div>
        </div>
        <button className="btn btn-primary" onClick={yeniAc}>
          Yeni Ürün
        </button>
      </div>

      {hata && <div className="alert alert-error">{hata}</div>}

      {duzenlenen !== null && (
        <div className="card card-pad">
          <div className="card-title">
            {duzenlenen === "yeni" ? "Yeni Ürün" : "Ürünü Düzenle"}
          </div>
          <div className="form-grid">
            <div className="field">
              <label className="label">Ürün adı</label>
              <input
                className="input"
                value={taslak.ad}
                maxLength={120}
                onChange={(e) => setTaslak({ ...taslak, ad: e.target.value })}
                placeholder="Teleskor Termos"
              />
            </div>
            <div className="field">
              <label className="label">Fiyat (Telepuan)</label>
              <input
                className="input"
                type="number"
                min={1}
                value={taslak.fiyat}
                onChange={(e) => setTaslak({ ...taslak, fiyat: e.target.value })}
              />
            </div>
            <div className="field">
              <label className="label">Stok (adet)</label>
              <input
                className="input"
                type="number"
                min={0}
                value={taslak.stok}
                onChange={(e) => setTaslak({ ...taslak, stok: e.target.value })}
              />
            </div>
            <div className="field">
              <label className="label">Kişi başı limit</label>
              <input
                className="input"
                type="number"
                min={1}
                value={taslak.kisiBasiLimit}
                onChange={(e) =>
                  setTaslak({ ...taslak, kisiBasiLimit: e.target.value })
                }
                placeholder="boş = sınırsız"
              />
            </div>
            <div className="field">
              <label className="label">Sıra</label>
              <input
                className="input"
                type="number"
                value={taslak.sira}
                onChange={(e) => setTaslak({ ...taslak, sira: e.target.value })}
                placeholder="küçük olan üstte"
              />
            </div>
            <div className="field">
              <label className="label">Fotoğraf</label>
              {/* Uygulamadaki kutunun oranı: neresi kırpılıyor burada görünsün. */}
              {taslak.gorselUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={taslak.gorselUrl}
                  alt=""
                  style={{
                    width: 212,
                    height: 120,
                    objectFit: "cover",
                    borderRadius: 8,
                    display: "block",
                    marginBottom: 8,
                  }}
                />
              )}
              <label className="btn">
                {yuklenen !== null
                  ? `Yükleniyor %${yuklenen}`
                  : taslak.gorselUrl
                    ? "Değiştir"
                    : "Fotoğraf yükle"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  hidden
                  disabled={yuklenen !== null}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void fotografYukle(f);
                    e.target.value = "";
                  }}
                />
              </label>
              {taslak.gorselUrl && yuklenen === null && (
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ marginLeft: 6 }}
                  onClick={() => setTaslak({ ...taslak, gorselUrl: "" })}
                >
                  Kaldır
                </button>
              )}
              <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>
                Yatay fotoğraf en iyi görünür. JPEG, PNG ya da WebP, en fazla
                10 MB.
              </div>
            </div>
          </div>

          <div className="field" style={{ marginTop: 12 }}>
            <label className="label">Açıklama</label>
            <textarea
              className="input"
              rows={2}
              value={taslak.aciklama}
              onChange={(e) =>
                setTaslak({ ...taslak, aciklama: e.target.value })
              }
              placeholder="500 ml paslanmaz çelik termos. Sponsorumuzun katkısıyla."
            />
          </div>

          <label className="check-row" style={{ marginTop: 10 }}>
            <input
              type="checkbox"
              checked={taslak.premium}
              onChange={(e) =>
                setTaslak({ ...taslak, premium: e.target.checked })
              }
            />
            Bu ürün TELE SKOR Premium
          </label>

          {taslak.premium && (
            <div className="field" style={{ marginTop: 8, maxWidth: 420 }}>
              <label className="label" htmlFor="premium-gun">
                Premium süresi (gün)
              </label>
              <input
                id="premium-gun"
                className="input"
                type="number"
                min={1}
                max={366}
                value={taslak.premiumGun}
                onChange={(e) =>
                  setTaslak({ ...taslak, premiumGun: e.target.value })
                }
              />
              <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                Alınca Premium kendiliğinden açılır, sipariş teslim edildi
                yazılır; sizin bir şey yapmanız gerekmez. Mağazadan abone
                olanlar ve 18 yaşından küçükler alamaz.
              </div>
            </div>
          )}

          {!taslak.premium && (
            <label className="check-row" style={{ marginTop: 10 }}>
              <input
                type="checkbox"
                checked={taslak.teslimatNotuIstiyor}
                onChange={(e) =>
                  setTaslak({ ...taslak, teslimatNotuIstiyor: e.target.checked })
                }
              />
              Kullanıcıdan teslimat bilgisi iste (beden, adres, telefon…)
            </label>
          )}

          {!taslak.premium && taslak.teslimatNotuIstiyor && (
            <div className="field" style={{ marginTop: 8 }}>
              <label className="label">Kullanıcıya gösterilecek açıklama</label>
              <input
                className="input"
                maxLength={200}
                value={taslak.teslimatAciklamasi}
                onChange={(e) =>
                  setTaslak({ ...taslak, teslimatAciklamasi: e.target.value })
                }
                placeholder="Ad soyad, telefon ve açık adresini yaz"
              />
            </div>
          )}

          <label className="check-row" style={{ marginTop: 10 }}>
            <input
              type="checkbox"
              checked={taslak.aktif}
              onChange={(e) => setTaslak({ ...taslak, aktif: e.target.checked })}
            />
            Vitrinde görünsün
          </label>

          <div className="form-actions">
            <button
              className="btn btn-primary"
              disabled={kaydediliyor || yuklenen !== null}
              onClick={kaydet}
            >
              {kaydediliyor ? "Kaydediliyor…" : "Kaydet"}
            </button>
            <button
              className="btn btn-ghost"
              onClick={() => setDuzenlenen(null)}
            >
              Vazgeç
            </button>
          </div>
        </div>
      )}

      <div className="card card-pad">
        {loading ? (
          <div className="muted" style={{ fontSize: 13 }}>
            Yükleniyor…
          </div>
        ) : rows.length === 0 ? (
          <div className="muted" style={{ fontSize: 13 }}>
            Henüz ürün yok. Sağ üstteki <b>Yeni Ürün</b> ile başla.
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Ürün</th>
                  <th>Fiyat</th>
                  <th>Stok</th>
                  <th>Limit</th>
                  <th>Satış</th>
                  <th>Durum</th>
                  <th style={{ textAlign: "right" }}>İşlemler</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((u) => (
                  <tr key={u.id}>
                    <td>
                      {u.gorsel_url && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={u.gorsel_url}
                          alt=""
                          style={{
                            width: 71,
                            height: 40,
                            objectFit: "cover",
                            borderRadius: 6,
                            float: "left",
                            marginRight: 10,
                          }}
                        />
                      )}
                      <div style={{ fontWeight: 600 }}>
                        {u.ad}
                        {u.premium_gun != null && (
                          <span className="badge" style={{ marginLeft: 6 }}>
                            Premium {u.premium_gun} gün
                          </span>
                        )}
                      </div>
                      {u.aciklama && (
                        <div className="muted" style={{ fontSize: 12 }}>
                          {u.aciklama.length > 70
                            ? u.aciklama.slice(0, 70) + "…"
                            : u.aciklama}
                        </div>
                      )}
                    </td>
                    <td>{u.fiyat} TP</td>
                    <td>
                      {u.stok === 0 ? (
                        <span className="badge">tükendi</span>
                      ) : (
                        u.stok
                      )}
                    </td>
                    <td>{u.kisi_basi_limit ?? "—"}</td>
                    <td>{u.satis ?? 0}</td>
                    <td>
                      {u.aktif ? (
                        <span className="badge badge-published">vitrinde</span>
                      ) : (
                        <span className="badge badge-archived">pasif</span>
                      )}
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <button
                        className="btn btn-sm"
                        onClick={() => duzenlemeAc(u)}
                      >
                        Düzenle
                      </button>
                      {u.aktif && (
                        <button
                          className="btn btn-sm btn-danger"
                          style={{ marginLeft: 6 }}
                          onClick={() => pasiflestir(u)}
                        >
                          Kaldır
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
    </div>
  );
}
