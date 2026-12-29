"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { apiAkisDenetimListesi, apiFotoTemiz, ApiError } from "@/lib/api-client";
import { FOTO_BULGUSU, FOTO_SEBEBI } from "@/lib/akis-denetimi";
import { formatDate } from "@/lib/format";
import type { AkisSatiri } from "@/lib/types";
import { Ekler } from "../TeleskorAkisClient";
import KaldirPenceresi, { type KaldirmaHedefi } from "./KaldirPenceresi";

/**
 * Bütün gönderiler ya da yorumlar (V132): şikâyet beklemeden, en yeni önce.
 * `supheli`: yalnız fotoğraf kontrolünün şüpheli bulup kimsenin bakmadıkları.
 */
export default function PaylasimListesi({
  tur,
  supheli = false,
  bosMetin,
  onDegisti,
}: {
  tur: "gonderiler" | "yorumlar";
  supheli?: boolean;
  bosMetin?: string;
  onDegisti?: () => void;
}) {
  const [satirlar, setSatirlar] = useState<AkisSatiri[] | null>(null);
  const [sonraki, setSonraki] = useState<number | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [bilgi, setBilgi] = useState<string | null>(null);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [secili, setSecili] = useState<Set<number>>(new Set());
  const [pencere, setPencere] = useState<{ hedefler: KaldirmaHedefi[]; sebep?: string } | null>(null);
  const [surum, setSurum] = useState(0);

  // Kutulardaki metin ayrı, uygulanan süzgeç ayrı: her tuşta istek gitmesin.
  const [q, setQ] = useState("");
  const [kullanici, setKullanici] = useState("");
  const [macId, setMacId] = useState("");
  const [suzgec, setSuzgec] = useState({ q: "", kullanici: "", macId: "", fotografli: false, silinen: false });

  // Süzgeç hızlı değişince geç gelen eski yanıt yenisini ezmesin.
  useEffect(() => {
    let iptal = false;
    apiAkisDenetimListesi(tur, { ...suzgec, supheli }).then(
      (s) => {
        if (iptal) return;
        setSatirlar(s.satirlar);
        setSonraki(s.sonraki ?? null);
        setSecili(new Set());
        setHata(null);
      },
      (e) => !iptal && setHata(e instanceof ApiError ? e.message : "Liste alınamadı."),
    );
    return () => {
      iptal = true;
    };
  }, [tur, supheli, suzgec, surum]);

  const dahaFazla = useCallback(() => {
    if (sonraki == null) return;
    setYukleniyor(true);
    apiAkisDenetimListesi(tur, { ...suzgec, supheli, oncesi: sonraki })
      .then(
        (s) => {
          setSatirlar((l) => [...(l ?? []), ...s.satirlar]);
          setSonraki(s.sonraki ?? null);
        },
        (e) => setHata(e instanceof ApiError ? e.message : "Liste alınamadı."),
      )
      .finally(() => setYukleniyor(false));
  }, [tur, supheli, suzgec, sonraki]);

  const uygula = (ek: Partial<typeof suzgec> = {}) =>
    setSuzgec((s) => ({ ...s, q: q.trim(), kullanici: kullanici.trim(), macId: macId.trim(), ...ek }));

  const hedef = (s: AkisSatiri): KaldirmaHedefi => ({
    tur: s.tur,
    id: s.id,
    uyeId: s.yazar.id,
    kullaniciAdi: s.yazar.kullaniciAdi,
  });

  return (
    <div className="stack">
      {!supheli && (
        <form
          className="card card-pad"
          style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}
          onSubmit={(e) => {
            e.preventDefault();
            uygula();
          }}
        >
          <input
            className="input"
            style={{ flex: "2 1 180px", width: "auto" }}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Metinde ara"
            aria-label="Metinde ara"
          />
          <input
            className="input"
            style={{ flex: "1 1 140px", width: "auto" }}
            value={kullanici}
            onChange={(e) => setKullanici(e.target.value)}
            placeholder="Kullanıcı adı"
            aria-label="Kullanıcı adı"
          />
          {tur === "gonderiler" && (
            <input
              className="input"
              style={{ flex: "1 1 110px", width: "auto" }}
              value={macId}
              inputMode="numeric"
              onChange={(e) => setMacId(e.target.value.replace(/\D/g, ""))}
              placeholder="Maç no"
              aria-label="Maç no"
            />
          )}
          <button className="btn btn-primary" type="submit">
            Ara
          </button>
          {tur === "gonderiler" && (
            <label style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 13 }}>
              <input
                type="checkbox"
                checked={suzgec.fotografli}
                onChange={(e) => uygula({ fotografli: e.target.checked })}
              />
              Yalnız fotoğraflı
            </label>
          )}
          <label style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 13 }}>
            <input
              type="checkbox"
              checked={suzgec.silinen}
              onChange={(e) => uygula({ silinen: e.target.checked })}
            />
            Kaldırılanlar
          </label>
        </form>
      )}

      {hata && <div className="alert alert-error">{hata}</div>}
      {bilgi && <div className="alert alert-success">{bilgi}</div>}

      {secili.size > 0 && satirlar && (
        <div className="card card-pad spread" style={{ position: "sticky", top: 8, zIndex: 5 }}>
          <span>{secili.size} seçildi</span>
          <span style={{ display: "flex", gap: 8 }}>
            <button className="btn btn-sm" onClick={() => setSecili(new Set())}>
              Seçimi bırak
            </button>
            <button
              className="btn btn-sm btn-danger"
              // Eskiden yeniye: "uyarıdan önce" kuralı sıraya bağlı değil ama defter okunur olsun.
              onClick={() =>
                setPencere({ hedefler: satirlar.filter((s) => secili.has(s.id)).map(hedef).reverse() })
              }
            >
              Seçilenleri kaldır
            </button>
          </span>
        </div>
      )}

      {satirlar == null && !hata && <div className="card card-pad muted">Yükleniyor…</div>}
      {satirlar?.length === 0 && (
        <div className="card card-pad muted" style={{ fontSize: 13 }}>
          {bosMetin ?? "Bu süzgeçle paylaşım yok."}
        </div>
      )}

      {satirlar?.map((s) => (
        <Satir
          key={`${s.tur}${s.id}`}
          satir={s}
          supheli={supheli}
          secili={secili.has(s.id)}
          onSec={() =>
            setSecili((k) => {
              const y = new Set(k);
              if (!y.delete(s.id)) y.add(s.id);
              return y;
            })
          }
          onKaldir={() =>
            setPencere({ hedefler: [hedef(s)], sebep: supheli && s.fotoBulgu ? FOTO_SEBEBI[s.fotoBulgu] : undefined })
          }
          onUye={() => {
            const ad = s.yazar.kullaniciAdi ?? "";
            setKullanici(ad);
            setSuzgec((x) => ({ ...x, kullanici: ad }));
          }}
          onTemiz={async () => {
            try {
              await apiFotoTemiz(s.id);
              setSatirlar((l) => l?.filter((x) => x.id !== s.id) ?? null);
              onDegisti?.();
            } catch (e) {
              setHata(e instanceof ApiError ? e.message : "İşaretlenemedi.");
            }
          }}
        />
      ))}

      {sonraki != null && (
        <button className="btn" disabled={yukleniyor} onClick={dahaFazla}>
          {yukleniyor ? "Yükleniyor…" : "Daha eski"}
        </button>
      )}

      {pencere && (
        <KaldirPenceresi
          hedefler={pencere.hedefler}
          sebep={pencere.sebep}
          onKapat={() => setPencere(null)}
          onBitti={(_, ozet) => {
            setPencere(null);
            setBilgi(ozet);
            setSurum((x) => x + 1);
            onDegisti?.();
          }}
        />
      )}
    </div>
  );
}

function Satir({
  satir: s,
  supheli,
  secili,
  onSec,
  onKaldir,
  onUye,
  onTemiz,
}: {
  satir: AkisSatiri;
  supheli: boolean;
  secili: boolean;
  onSec: () => void;
  onKaldir: () => void;
  onUye: () => void;
  onTemiz: () => void;
}) {
  const y = s.yazar;
  return (
    <div className="card card-pad" style={{ opacity: s.kaldirildi ? 0.65 : 1 }}>
      <div className="spread" style={{ alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
        <div style={{ display: "flex", gap: 10, flex: "1 1 260px", minWidth: 0 }}>
          {!s.kaldirildi && !supheli && (
            <input
              type="checkbox"
              checked={secili}
              onChange={onSec}
              aria-label={`${s.id} numaralı paylaşımı seç`}
              style={{ marginTop: 3, alignSelf: "flex-start" }}
            />
          )}
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: 13, display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
              <button type="button" className="btn btn-ghost btn-sm" style={{ padding: "0 4px" }} onClick={onUye}>
                <b>@{y.kullaniciAdi ?? `#${y.id}`}</b>
              </button>
              {y.onayli && <span className="badge badge-info">Onaylı</span>}
              {y.yonetici && <span className="badge">Yönetici</span>}
              {y.ihlal > 0 && <span className="badge badge-flag">{y.ihlal} ihlal</span>}
              {y.yasakBitis && <span className="badge badge-flag">Yasak: {formatDate(y.yasakBitis)}</span>}
              {y.durum !== "ACTIVE" && <span className="badge">{y.durum === "SUSPENDED" ? "Askıda" : "Kapalı hesap"}</span>}
              <span className="muted">{formatDate(s.zaman)}</span>
              {s.sikayet > 0 && <span className="badge badge-flag">{s.sikayet} şikâyet</span>}
              {(s.hassasModerasyon || s.hassasYazar) && <span className="badge">Hassas</span>}
              {s.kaldirildi && <span className="badge">Kaldırıldı</span>}
              {supheli && s.fotoBulgu && (
                <span className="badge badge-flag">
                  {FOTO_BULGUSU[s.fotoBulgu]} (%{s.fotoGuven})
                </span>
              )}
            </div>
            {(s.mac || s.macId != null || s.haberBaslik || s.gonderiMetni) && (
              <div className="muted" style={{ fontSize: 12.5, marginTop: 4 }}>
                {s.haberBaslik ? (
                  <a href={`https://www.teleskor.com.tr/haber/${s.haberSlug ?? ""}`} target="_blank" rel="noreferrer">
                    Haber: {s.haberBaslik}
                  </a>
                ) : (
                  <>
                    {s.mac ?? (s.macId != null ? `Maç #${s.macId}` : "")}
                    {s.lig ? ` · ${s.lig}` : ""}
                    {s.tur === "YORUM" && s.gonderiMetni ? `${s.mac ? " · " : ""}Gönderi: “${s.gonderiMetni}”` : ""}
                  </>
                )}
              </div>
            )}
            {s.tahmin && <div style={{ fontWeight: 600, fontSize: 13.5, marginTop: 6 }}>{s.tahmin}</div>}
            {s.metin?.trim() && (
              <div style={{ fontSize: 14, marginTop: 6, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{s.metin}</div>
            )}
            {s.medya && s.medya.length > 0 && !s.kaldirildi && <Ekler medya={s.medya} />}
            {s.medya && s.medya.length > 0 && s.kaldirildi && (
              <div className="muted" style={{ fontSize: 12.5, marginTop: 6 }}>
                {s.medya.length} dosya (silindi)
              </div>
            )}
          </div>
        </div>
        {!s.kaldirildi && (
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {supheli && (
              <button className="btn btn-sm" onClick={onTemiz}>
                Sorun yok
              </button>
            )}
            <Link className="btn btn-sm" href={`/teleskor/uyeler?q=${encodeURIComponent(y.kullaniciAdi ?? "")}`}>
              Üye
            </Link>
            <button className="btn btn-sm btn-danger" onClick={onKaldir}>
              Kaldır
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
