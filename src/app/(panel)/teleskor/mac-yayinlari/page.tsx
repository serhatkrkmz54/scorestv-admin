import { resolveUser } from "@/lib/auth-server";
import { teleskorConfigured } from "@/lib/teleskor";
import TeleskorMacYayinlariClient from "@/components/TeleskorMacYayinlariClient";

export const dynamic = "force-dynamic";

/** Maç yayınları — maçların YouTube canlı yayınları (V134). YALNIZ ADMIN. */
export default async function TeleskorMacYayinlariPage() {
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
        </div>
      </div>
    );
  }
  return <TeleskorMacYayinlariClient />;
}
