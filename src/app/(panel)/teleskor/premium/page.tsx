import { resolveUser } from "@/lib/auth-server";
import { teleskorConfigured } from "@/lib/teleskor";
import TeleskorPremiumClient from "@/components/TeleskorPremiumClient";

export const dynamic = "force-dynamic";

/**
 * TELE SKOR Premium (api-1 V95-V97) — YALNIZ ADMIN: üyelik vermek ücretli
 * içeriği açar, rehber gizlemek/üretmek kullanıcının gördüğünü değiştirir.
 * Ayarların kendisi Uygulama Ayarları'nın "Premium" grubu (sayfada gömülü).
 */
export default async function Sayfa() {
  const user = await resolveUser();
  if (user?.role !== "ADMIN") {
    return (
      <div className="card card-pad">
        <div className="alert alert-error">Bu sayfa yalnız yöneticilere (ADMIN) açıktır.</div>
      </div>
    );
  }
  if (!teleskorConfigured()) {
    return (
      <div className="card card-pad">
        <div className="alert alert-error"><b>Teleskor bağlantısı kurulu değil.</b></div>
      </div>
    );
  }
  return <TeleskorPremiumClient />;
}
