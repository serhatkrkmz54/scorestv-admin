import { resolveUser } from "@/lib/auth-server";
import { teleskorConfigured } from "@/lib/teleskor";
import TeleskorOranlarClient from "@/components/TeleskorOranlarClient";

export const dynamic = "force-dynamic";

/**
 * Oranlar — YALNIZ ADMIN: "Programı şimdi çek" kredi harcar; api-1'in oran yönetim uçları da yalnız ADMIN
 * (14 Aralık'a kadar her üyeye açıktı). Ayrıntılı oranların tavanı ve aç/kapa ayarı Uygulama Ayarları'nda.
 */
export default async function TeleskorOranlarPage() {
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
        <div className="alert alert-error">
          <b>Teleskor bağlantısı kurulu değil.</b>
          <div style={{ marginTop: 6, fontSize: 13 }}>
            Sunucuda <code>TELESKOR_BACKEND_URL</code> tanımlanmalı.
          </div>
        </div>
      </div>
    );
  }
  return <TeleskorOranlarClient />;
}
