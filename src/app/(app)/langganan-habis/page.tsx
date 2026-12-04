import { redirect } from "next/navigation";
import RenewInfo from "@/components/RenewInfo";
import { isActive, requirePage } from "@/lib/server/auth";

export const metadata = { title: "Langganan berakhir" };

export default async function Page() {
  const user = await requirePage("login");
  if (isActive(user)) redirect("/");
  const until = user.activeUntil?.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4">
      <div className="card p-6">
        <h1 className="text-lg font-semibold">{user.disabled ? "Akun dinonaktifkan" : "Masa sewa sudah habis"}</h1>
        <p className="mt-1 text-sm text-slate-500">
          {user.disabled
            ? "Akun ini sedang dinonaktifkan oleh admin. Hubungi admin untuk informasi lebih lanjut."
            : until
              ? `Sewa Anda berakhir pada ${until}. Perpanjang untuk membuka data produk lagi.`
              : "Akun Anda belum memiliki masa sewa aktif. Lakukan pembayaran untuk mulai memakai."}
        </p>
      </div>
      {!user.disabled && (
        <div className="card p-6">
          <h2 className="mb-3 text-sm font-semibold">Cara perpanjang</h2>
          <RenewInfo email={user.email} />
        </div>
      )}
    </div>
  );
}
