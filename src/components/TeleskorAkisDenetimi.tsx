"use client";

import { useCallback, useEffect, useState } from "react";
import { apiAkisDenetimi, ApiError } from "@/lib/api-client";
import { sureMetni } from "@/lib/akis-denetimi";
import type { AkisDenetimOzeti } from "@/lib/types";
import IhlalListesi from "./akis/IhlalListesi";
import PaylasimListesi from "./akis/PaylasimListesi";
import TeleskorAkisClient from "./TeleskorAkisClient";

type Sekme = "gonderiler" | "yorumlar" | "sikayetler" | "incelenecek" | "ihlaller";

/** Sosyal akışın denetimi (V132): bütün paylaşımlar, şikâyetler, şüpheli fotoğraflar, ihlal defteri. */
export default function TeleskorAkisDenetimi() {
  const [sekme, setSekme] = useState<Sekme>("gonderiler");
  const [ozet, setOzet] = useState<AkisDenetimOzeti | null>(null);
  const [hata, setHata] = useState<string | null>(null);

  const yukle = useCallback(
    () =>
      apiAkisDenetimi().then(
        (o) => {
          setOzet(o);
          setHata(null);
        },
        (e) => setHata(e instanceof ApiError ? e.message : "Akış denetimi alınamadı."),
      ),
    [],
  );
  useEffect(() => {
    void yukle();
  }, [yukle]);

  const sekmeler: { kod: Sekme; ad: string; sayi?: number }[] = [
    { kod: "gonderiler", ad: "Gönderiler" },
    { kod: "yorumlar", ad: "Yorumlar" },
    { kod: "sikayetler", ad: "Şikâyetler", sayi: ozet?.sikayet },
    { kod: "incelenecek", ad: "İncelenecek", sayi: ozet?.supheli },
    { kod: "ihlaller", ad: "İhlaller" },
  ];

  return (
    <div className="stack">
      <div>
        <h1 className="page-title">Akış Denetimi</h1>
        {ozet && (
          <div className="muted" style={{ fontSize: 13 }}>
            Ceza sırası:{" "}
            {ozet.basamaklar.map((s) => (s === 0 ? "uyarı" : sureMetni(s))).join(", ")}, sonra hesabın askıya alınması
            (sizin seçiminizle). İhlal {ozet.gecerlilikGun} gün sayılır. Ayarlar → Akış denetimi.
          </div>
        )}
      </div>
      {hata && <div className="alert alert-error">{hata}</div>}
      <div className="tabs" role="tablist">
        {sekmeler.map((s) => (
          <button
            key={s.kod}
            type="button"
            role="tab"
            aria-selected={sekme === s.kod}
            className={`tab${sekme === s.kod ? " active" : ""}`}
            onClick={() => {
              setSekme(s.kod);
              void yukle();
            }}
          >
            {s.ad}
            {s.sayi ? ` (${s.sayi})` : ""}
          </button>
        ))}
      </div>

      {sekme === "gonderiler" && <PaylasimListesi key="g" tur="gonderiler" onDegisti={yukle} />}
      {sekme === "yorumlar" && <PaylasimListesi key="y" tur="yorumlar" onDegisti={yukle} />}
      {sekme === "sikayetler" && <TeleskorAkisClient onDegisti={yukle} />}
      {sekme === "incelenecek" && (
        <>
          {ozet && !ozet.foto.acik && (
            <div className="alert alert-info" style={{ fontSize: 13 }}>
              Fotoğraf kontrolü kapalı. Açılınca yapay zekâ yeni fotoğraflara bakar, bahis kuponu ya da uygunsuz görüntü
              şüphesini buraya düşürür; hiçbir şeyi kendiliğinden kaldırmaz. Yeni gizlilik metni yayınlandıktan sonra
              Ayarlar → Akış denetimi → “Fotoğrafa yapay zekâ baksın” ile açılır.
            </div>
          )}
          {ozet?.foto.acik && (
            <div className="muted" style={{ fontSize: 13 }}>
              {ozet.foto.anahtar
                ? `Bugün ${ozet.foto.bugun} gönderinin fotoğrafına bakıldı (günde en çok ${ozet.foto.gunluk}).`
                : "Sunucuda yapay zekâ anahtarı tanımlı değil; kontrol çalışmıyor."}
            </div>
          )}
          <PaylasimListesi key="s" tur="gonderiler" supheli bosMetin="İncelenecek fotoğraf yok." onDegisti={yukle} />
        </>
      )}
      {sekme === "ihlaller" && <IhlalListesi />}
    </div>
  );
}
