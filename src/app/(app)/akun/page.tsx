import RenewInfo from "@/components/RenewInfo";
import { daysUntil, isActive, requirePage } from "@/lib/server/auth";
import PasswordForm from "./PasswordForm";

export const metadata = { title: "Akun" };

export default async function Page() {
  const user = await requirePage("login");
  const active = isActive(user);
  const until = user.activeUntil;
  const daysLeft = daysUntil(until) ?? 0;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <h1 className="text-xl font-semibold tracking-tight">Akun</h1>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="card">
          <div className="card-head">
            <h2>Status sewa</h2>
          </div>
          <div className="flex flex-col gap-2 p-4 text-sm">
            <Row label="Email" value={user.email} />
            {user.name && <Row label="Nama" value={user.name} />}
            {user.role === "admin" ? (
              <Row label="Peran" value="Admin (tanpa batas waktu)" />
            ) : (
              <>
                <Row
                  label="Status"
                  value={
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${active ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-700"}`}>
                      {user.disabled ? "Dinonaktifkan" : active ? "Aktif" : "Habis"}
                    </span>
                  }
                />
                <Row
                  label="Berlaku sampai"
                  value={until ? until.toLocaleString("id-ID", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }) : "-"}
                />
                {active && <Row label="Sisa" value={`${daysLeft} hari`} />}
              </>
            )}
          </div>
        </div>
        <div className="card">
          <div className="card-head">
            <h2>Ganti password</h2>
          </div>
          <div className="p-4">
            <PasswordForm />
          </div>
        </div>
      </div>
      {user.role === "customer" && (
        <div className="card">
          <div className="card-head">
            <h2>Perpanjang sewa</h2>
          </div>
          <div className="p-4">
            <RenewInfo email={user.email} />
          </div>
        </div>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-slate-500">{label}</span>
      <span className="text-right font-medium text-slate-900">{value}</span>
    </div>
  );
}
