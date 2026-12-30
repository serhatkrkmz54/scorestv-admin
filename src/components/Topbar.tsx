"use client";

import { useState, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ExternalLink, LogOut, Menu } from "lucide-react";
import { useMobilMenu } from "@/components/MobilMenu";
import { apiLogout } from "@/lib/api-client";
import { gorunenAd, type AppUser } from "@/lib/types";
import { ROL_ADI } from "@/lib/panel-rol";
import { APP_STORE_ADRESI, PLAY_ADRESI } from "@/lib/magaza";

/** Apple logosu (tek renk, metin rengini alır). */
function AppleLogo() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
    </svg>
  );
}

/** Google Play logosu (tek renk, metin rengini alır). */
function PlayLogo() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M22.018 13.298l-3.919 2.218-3.515-3.493 3.543-3.521 3.891 2.202a1.49 1.49 0 0 1 0 2.594zM1.337.924a1.486 1.486 0 0 0-.112.568v21.017c0 .217.045.419.124.6l11.155-11.087L1.337.924zm12.207 10.065l3.258-3.238L3.45.195a1.466 1.466 0 0 0-.946-.179l11.04 10.973zm0 2.067l-11 10.933c.298.036.612-.016.906-.183l13.324-7.54-3.23-3.21z" />
    </svg>
  );
}

/** Rota → sayfa başlığı (menüdeki adlar). */
const BASLIKLAR: [string, string][] = [
  ["/teleskor/haber/yeni", "Yeni Haber"],
  ["/teleskor/haber", "Haberler"],
  ["/teleskor/duyuru", "Duyurular"],
  ["/teleskor/surum-notu", "Sürüm Notları"],
  ["/teleskor/mac-ozeti", "Maç Özeti"],
  ["/teleskor/mac-yayinlari", "Maç Yayınları"],
  ["/teleskor/spor-toto", "Spor Toto"],
  ["/teleskor/video-kanallari", "Video Kanalları"],
  ["/teleskor/widget-siteleri", "Widget Siteleri"],
  ["/teleskor/one-cikan-ligler", "Öne Çıkan Ligler"],
  ["/teleskor/kadro", "Kadro Masası"],
  ["/teleskor/tv", "TV Kanalı Düzeltme"],
  ["/teleskor/oranlar", "Oranlar"],
  ["/teleskor/veri", "Veri Düzeltme"],
  ["/teleskor/oyuncu-duzenleme", "Oyuncu Profili"],
  ["/teleskor/ceviri", "Çeviri Düzeltme"],
  ["/teleskor/uyeler", "Üyeler"],
  ["/teleskor/kitle", "Kitle"],
  ["/teleskor/destek", "Destek"],
  ["/teleskor/sohbet", "Sohbet"],
  ["/teleskor/akis", "Akış Denetimi"],
  ["/teleskor/market/siparisler", "Market Siparişleri"],
  ["/teleskor/market", "Telepuan Marketi"],
  ["/teleskor/ayarlar", "Uygulama Ayarları"],
  ["/teleskor/sozlesme", "Sözleşmeler"],
  ["/teleskor/denetim", "Denetim Kaydı"],
  ["/teleskor/saglik", "Sistem Sağlığı"],
  ["/teleskor/motor", "Motor"],
  ["/teleskor/site-haritasi", "Site Haritası"],
  ["/settings", "Panel Ayarları"],
];

// SAAT bir dış kaynak: saniyede bir uyarılan abonelik, anlık değer saniyeye
// yuvarlanmış zaman (aynı saniyede aynı değer — React'in istediği kararlılık).
// Sunucuda ve hidrasyonda null; efekt içinde setState yok.
function saatAbone(uyar: () => void) {
  const id = setInterval(uyar, 1000);
  return () => clearInterval(id);
}
const saatSaniyesi = () => Math.floor(Date.now() / 1000);
const sunucudaSaatYok = () => null;

function pageTitle(pathname: string): string {
  const bulunan = BASLIKLAR.find(([onek]) => pathname === onek || pathname.startsWith(onek + "/"));
  return bulunan ? bulunan[1] : "Yönetim Paneli";
}

export default function Topbar({ user }: { user: AppUser }) {
  const router = useRouter();
  const pathname = usePathname();
  const [busy, setBusy] = useState(false);
  const menu = useMobilMenu();

  // Canlı tarih & saat (topbar ortası). SSR/hydration uyuşmazlığı olmasın diye
  // sunucuda null; istemcide saniyede bir güncellenir.
  const saniye = useSyncExternalStore(saatAbone, saatSaniyesi, sunucudaSaatYok);
  const now = saniye === null ? null : new Date(saniye * 1000);

  const title = pageTitle(pathname);
  const roleBadge = ROL_ADI[user.role] ?? user.role;

  const initials = gorunenAd(user)
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const timeStr = now
    ? now.toLocaleTimeString("tr-TR", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
    : "--:--:--";
  const dateStr = now
    ? now.toLocaleDateString("tr-TR", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "";

  async function logout() {
    setBusy(true);
    await apiLogout();
    router.replace("/login");
    router.refresh();
  }

  return (
    <header className="topbar">
      {/* Yalnız dar ekranda görünür (CSS): kenar çubuğu çekmecesini açar. */}
      <button className="menu-dugmesi" onClick={menu.ac} aria-label="Menüyü aç" title="Menü">
        <Menu size={20} />
      </button>
      <div className="topbar-title">{title}</div>

      {/* Hızlı erişim — canlı sitedeki haberler sayfası (yayın sonrası kontrol). */}
      <nav className="topbar-quick" aria-label="Hızlı erişim">
        <a
          href="https://www.teleskor.com.tr/haber"
          target="_blank"
          rel="noopener noreferrer"
          className="topbar-quick-link"
        >
          <ExternalLink size={15} />
          Haberler Sayfası
        </a>
      </nav>

      <div className="topbar-clock" suppressHydrationWarning>
        <span className="clock-time">{timeStr}</span>
        <span className="clock-date">{dateStr}</span>
      </div>

      <div className="topbar-user">
        {/* MAĞAZA SAYFALARI — yöneticiler uygulamanın mağazadaki hâline
            (sürüm, yorumlar, görseller) tek tıkla baksın; yeni sekmede. */}
        <nav className="topbar-magaza" aria-label="Mağaza sayfaları">
          <a
            href={APP_STORE_ADRESI}
            target="_blank"
            rel="noopener noreferrer"
            className="topbar-quick-link"
            title="App Store sayfasını aç"
            aria-label="App Store sayfasını aç"
          >
            <AppleLogo />
            <span className="topbar-magaza-ad">App Store</span>
          </a>
          <a
            href={PLAY_ADRESI}
            target="_blank"
            rel="noopener noreferrer"
            className="topbar-quick-link"
            title="Google Play sayfasını aç"
            aria-label="Google Play sayfasını aç"
          >
            <PlayLogo />
            <span className="topbar-magaza-ad">Google Play</span>
          </a>
        </nav>
        <div className="user-chip">
          <div className="user-avatar">{initials}</div>
          <div className="user-meta">
            <div className="name">{gorunenAd(user)}</div>
            <span className="user-role-badge">{roleBadge}</span>
          </div>
        </div>
        <button
          className="topbar-logout"
          onClick={logout}
          disabled={busy}
          title="Çıkış Yap"
          aria-label="Çıkış Yap"
        >
          <LogOut size={17} />
        </button>
      </div>
    </header>
  );
}
