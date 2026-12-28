import { resolveUser } from "@/lib/auth-server";
import { teleskorConfigured } from "@/lib/teleskor";
import TeleskorVideoKanallariClient from "@/components/TeleskorVideoKanallariClient";

export const dynamic = "force-dynamic";

/** Video kanalları — uygulamanın Akış › Videolar sekmesi. YALNIZ ADMIN. */
export default async function TeleskorVideoKanallariPage() {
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
  return <TeleskorVideoKanallariClient />;
}
