"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import {
  apiTeleskorSikayetler,
  apiTeleskorSikayetKapat,
  ApiError,
} from "@/lib/api-client";
import type { TeleskorSohbetSikayeti } from "@/lib/types";
import { formatDate } from "@/lib/format";
import KaldirPenceresi, { type KaldirmaHedefi } from "./akis/KaldirPenceresi";
import TeleskorOnayModal from "./TeleskorOnayModal";
import TeleskorMacSohbetleri from "./TeleskorMacSohbetleri";

type Sekme = "sikayet" | "maclar";

/** Adresteki ?sekme; sunucuda ve tanınmayan değerde "sikayet". */
function adrestekiSekme(): Sekme {
  return new URLSearchParams(window.location.search).get("sekme") === "maclar" ? "maclar" : "sikayet";
}
const abonelikYok = () => () => {};
const sunucudaSekme = (): Sekme => "sikayet";

/**
 * SOHBET — iki sekme: Şikayetler (bekleyen moderasyon işi) ve Maç sohbetleri
 * (hangi maçta ne yazılmış; 4 Ekim 2026). Seçili sekme adreste (`?sekme=`).
 */
export default function TeleskorSohbetClient() {
  // Açılışta sekme adresten (eskiden açılış efekti state'e yazıyordu);
  // yönetici bir sekmeye bastıktan sonra onun seçimi (null = henüz basmadı).
  const [sekmeSecim, setSekme] = useState<Sekme | null>(null);
  const adrestenSekme = useSyncExternalStore(abonelikYok, adrestekiSekme, sunucudaSekme);
  const sekme = sekmeSecim ?? adrestenSekme;
  function sec(s: Sekme) {
    setSekme(s);
    const sp = new URLSearchParams(window.location.search);
    if (s === "maclar") sp.set("sekme", s); else sp.delete("sekme");
    window.history.replaceState(null, "", `${window.location.pathname}${sp.size ? `?${sp}` : ""}`);
  }
  return (
    <div className="stack">
      <div className="spread">
        <h1 className="page-title">Sohbet</h1>
        <div style={{ display: "flex", gap: 6 }}>
          <button className={`btn btn-sm${sekme === "sikayet" ? " btn-primary" : ""}`} onClick={() => sec("sikayet")}>Şikayetler</button>
          <button className={`btn btn-sm${sekme === "maclar" ? " btn-primary" : ""}`} onClick={() => sec("maclar")}>Maç sohbetleri</button>
        </div>
      </div>
      {sekme === "sikayet" ? <SikayetlerSekmesi /> : <TeleskorMacSohbetleri />}
    </div>
  );
}

/**
 * SOHBET MODERASYONU — maç sohbetinde şikayet edilen mesajlar.
 *
 * <h3>İki farklı sonuç, iki farklı düğme</h3>
 * <ul>
 *   <li><b>Mesajı sil:</b> mesaj görünmez olur ve üstündeki BÜTÜN bekleyen
 *       şikayetler kapanır. Satır gerçekten silinmiyor
 *       ({@code deleted_at}) — şikayetin işaret ettiği içerik kanıt olarak
 *       durmalı.</li>
 *   <li><b>Şikayeti kapat:</b> mesaja DOKUNULMAZ, yalnız şikayet yersiz
 *       bulunmuş sayılır.</li>
 * </ul>
 * İkisi tek düğmeye indirilseydi "haklı şikayet" ile "asılsız ihbar"
 * ayrımı kaybolurdu.
 *
 * <h3>Aynı mesaj birden çok kez şikayet edilebilir</h3>
 * Liste ŞİKAYET başına satır gösteriyor, mesaj başına değil: kaç kişinin
 * şikayet ettiği bir bilgi. Aynı mesajın satırları gruplanıyor ki
 * yönetici aynı gövdeyi üst üste okumasın.
 */
function SikayetlerSekmesi() {
  const [satirlar, setSatirlar] = useState<TeleskorSohbetSikayeti[]>([]);
  const [loading, setLoading] = useState(true);
  const [hata, setHata] = useState<string | null>(null);
  const [kaldirilan, setKaldirilan] = useState<KaldirmaHedefi | null>(null);
  const [bilgi, setBilgi] = useState<string | null>(null);
  const [onay, setOnay] = useState<{
    baslik: string;
    uyari: string;
    tehlikeli: boolean;
    onayMetni: string;
    calistir: () => Promise<void>;
  } | null>(null);

  // İlk yükleme efektten: loading zaten true başlıyor. Elle tazeleme ve
  // işlem sonrası yenile()'den geçer ki "Yükleniyor" eskisi gibi görünsün.
  const load = useCallback(
    () =>
      apiTeleskorSikayetler(100)
        .then(
          (y) => {
            setSatirlar(y);
            setHata(null);
          },
          (e) => {
            setHata(e instanceof ApiError ? e.message : "Şikayetler alınamadı.");
          },
        )
        .finally(() => setLoading(false)),
    [],
  );

  const yenile = useCallback(() => {
    setLoading(true);
    return load();
  }, [load]);

  useEffect(() => {
    load();
  }, [load]);

  // MESAJ BAŞINA GRUPLAMA: aynı mesajı beş kişi şikayet ettiyse gövdeyi
  // beş kez okumak gerekmesin. Sayı da bir bilgi — listede gösteriliyor.
  const gruplar = new Map<number, TeleskorSohbetSikayeti[]>();
  for (const s of satirlar) {
    const liste = gruplar.get(s.mesaj_id) ?? [];
    liste.push(s);
    gruplar.set(s.mesaj_id, liste);
  }

  function mesajSil(g: TeleskorSohbetSikayeti[]) {
    setKaldirilan({ tur: "SOHBET", id: g[0].mesaj_id, kullaniciAdi: g[0].yazar ?? undefined });
  }

  function sikayetKapat(s: TeleskorSohbetSikayeti) {
    setOnay({
      baslik: "Şikayeti kapat",
      uyari:
        "Şikayet yersiz bulunmuş sayılacak. Mesaja DOKUNULMAZ, yerinde " +
        "kalır ve kullanıcılara görünmeye devam eder.",
      tehlikeli: false,
      onayMetni: "Yersiz bul ve kapat",
      calistir: async () => {
        await apiTeleskorSikayetKapat(s.sikayet_id);
        await yenile();
      },
    });
  }

  return (
    <div className="stack">
      <div className="spread">
        <div className="muted" style={{ fontSize: 13 }}>
          Maç sohbetinde kullanıcıların şikayet ettiği mesajlar. Bekleyen
          şikayetler burada; kapatılanlar listeden düşer.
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
            {[...gruplar.values()].map((g) => (
              <SikayetKarti
                key={g[0].mesaj_id}
                grup={g}
                onSil={() => mesajSil(g)}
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
          }}
        />
      )}

      {onay && (
        <TeleskorOnayModal
          baslik={onay.baslik}
          uyari={onay.uyari}
          alanEtiketi="Not (isteğe bağlı — yalnız kendi kaydın için)"
          alanIpucu="Boş bırakabilirsin"
          // Teleskor bu iki uçta gerekçe İSTEMİYOR; alan zorunlu
          // yapılsaydı sunucunun sormadığı bir şeyi dayatmış olurduk.
          zorunlu={false}
          onayMetni={onay.onayMetni}
          tehlikeli={onay.tehlikeli}
          onKapat={() => setOnay(null)}
          onOnayla={async () => {
            await onay.calistir();
            setOnay(null);
            setHata(null);
          }}
        />
      )}
    </div>
  );
}

function SikayetKarti({
  grup,
  onSil,
  onKapat,
}: {
  grup: TeleskorSohbetSikayeti[];
  onSil: () => void;
  onKapat: (s: TeleskorSohbetSikayeti) => void;
}) {
  const ilk = grup[0];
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
            {ilk.yazar ?? `#${ilk.yazar_id}`}
            <span className="muted" style={{ fontWeight: 400, marginLeft: 8 }}>
              maç #{ilk.match_id}
            </span>
            {grup.length > 1 && (
              <span className="badge" style={{ marginLeft: 8 }}>
                {grup.length} şikayet
              </span>
            )}
          </div>
          <div
            style={{
              marginTop: 8,
              padding: "10px 12px",
              background: "var(--pill, rgba(0,0,0,0.04))",
              borderRadius: 8,
              fontSize: 13.5,
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
            }}
          >
            {ilk.body}
          </div>
        </div>
        <button
          className="btn btn-sm btn-danger"
          style={{ marginLeft: 12 }}
          onClick={onSil}
        >
          Mesajı sil
        </button>
      </div>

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
              <b>Sebep:</b> {s.reason || "—"}
              <span className="muted" style={{ marginLeft: 8 }}>
                #{s.reporter_id} · {formatDate(s.created_at)}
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
