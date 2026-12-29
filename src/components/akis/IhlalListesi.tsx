"use client";

import { useEffect, useState } from "react";
import { apiIhlalGeriAl, apiIhlaller, ApiError } from "@/lib/api-client";
import { cezaMetni, TUR_ADI } from "@/lib/akis-denetimi";
import { formatDate } from "@/lib/format";
import type { IhlalKaydi } from "@/lib/types";
import TeleskorOnayModal from "../TeleskorOnayModal";

/** İhlal defteri (V132): kim, neden, hangi ceza; yanlış ceza buradan geri alınır. */
export default function IhlalListesi() {
  const [satirlar, setSatirlar] = useState<IhlalKaydi[] | null>(null);
  const [sonraki, setSonraki] = useState<number | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [ad, setAd] = useState("");
  const [aranan, setAranan] = useState("");
  const [secilen, setSecilen] = useState<IhlalKaydi | null>(null);

  useEffect(() => {
    let iptal = false;
    apiIhlaller(aranan).then(
      (s) => {
        if (iptal) return;
        setSatirlar(s.satirlar);
        setSonraki(s.sonraki ?? null);
        setHata(null);
      },
      (e) => !iptal && setHata(e instanceof ApiError ? e.message : "İhlaller alınamadı."),
    );
    return () => {
      iptal = true;
    };
  }, [aranan]);

  return (
    <div className="stack">
      <form
        className="card card-pad"
        style={{ display: "flex", gap: 8 }}
        onSubmit={(e) => {
          e.preventDefault();
          setAranan(ad.trim());
        }}
      >
        <input
          className="input"
          value={ad}
          onChange={(e) => setAd(e.target.value)}
          placeholder="Kullanıcı adı (boş: hepsi)"
          aria-label="Kullanıcı adı"
        />
        <button className="btn btn-primary" type="submit">
          Ara
        </button>
      </form>
      {hata && <div className="alert alert-error">{hata}</div>}
      <div className="card card-pad">
        {satirlar == null ? (
          <div className="muted">Yükleniyor…</div>
        ) : satirlar.length === 0 ? (
          <div className="muted" style={{ fontSize: 13 }}>
            İhlal kaydı yok.
          </div>
        ) : (
          satirlar.map((k, i) => (
            <div
              key={k.id}
              className="spread"
              style={{
                alignItems: "flex-start",
                gap: 12,
                flexWrap: "wrap",
                padding: "10px 0",
                borderTop: i === 0 ? undefined : "1px solid var(--border)",
                opacity: k.geriAlindi ? 0.6 : 1,
              }}
            >
              <div style={{ flex: "1 1 260px", minWidth: 0, fontSize: 13 }}>
                <div>
                  <b>@{k.kullaniciAdi ?? `#${k.userId}`}</b> · {k.sebepAdi} · <b>{cezaMetni(k.ceza, k.saat)}</b>
                  {k.basamak > 0 && !k.geriAlindi && (
                    <span className="muted"> ({k.basamak}. basamak{k.gecerli ? "" : ", süresi doldu"})</span>
                  )}
                </div>
                <div className="muted" style={{ marginTop: 3 }}>
                  {formatDate(k.zaman)} · {TUR_ADI[k.tur]} #{k.icerikId}
                  {k.medya > 0 ? ` · ${k.medya} dosya` : ""} · {k.yapan ?? "?"}
                  {k.rozetAlindi ? " · onay rozeti kaldırıldı" : ""}
                </div>
                {k.metin?.trim() && <div style={{ marginTop: 4, wordBreak: "break-word" }}>“{k.metin}”</div>}
                {k.aciklama && <div style={{ marginTop: 4 }}>Açıklama: {k.aciklama}</div>}
                {k.geriAlindi && (
                  <div style={{ marginTop: 4 }}>
                    Geri alındı: {formatDate(k.geriAlindi)} · {k.geriAlan ?? "?"} · {k.geriAlmaSebebi}
                  </div>
                )}
              </div>
              {!k.geriAlindi && (
                <button className="btn btn-sm" onClick={() => setSecilen(k)}>
                  Geri al
                </button>
              )}
            </div>
          ))
        )}
        {sonraki != null && (
          <button
            className="btn btn-sm"
            style={{ marginTop: 10 }}
            onClick={() =>
              apiIhlaller(aranan, sonraki).then(
                (s) => {
                  setSatirlar((l) => [...(l ?? []), ...s.satirlar]);
                  setSonraki(s.sonraki ?? null);
                },
                (e) => setHata(e instanceof ApiError ? e.message : "İhlaller alınamadı."),
              )
            }
          >
            Daha eski
          </button>
        )}
      </div>

      {secilen && (
        <TeleskorOnayModal
          baslik="İhlali geri al"
          uyari={
            `@${secilen.kullaniciAdi ?? "?"} için verilen "${cezaMetni(secilen.ceza, secilen.saat)}" kalkar, ihlal ` +
            "sayılmaz ve kullanıcıya bildirim gider. Kaldırılan içerik geri gelmez." +
            (secilen.rozetAlindi ? " Onay rozetini üye kartından yeniden vermen gerekir." : "")
          }
          alanEtiketi="Gerekçe (denetim kaydına girer)"
          enAzUzunluk={3}
          azamiUzunluk={200}
          onayMetni="Geri al"
          onKapat={() => setSecilen(null)}
          onOnayla={async (gerekce) => {
            const y = await apiIhlalGeriAl(secilen.id, gerekce);
            setSatirlar((l) => l?.map((x) => (x.id === y.id ? y : x)) ?? null);
            setSecilen(null);
          }}
        />
      )}
    </div>
  );
}
