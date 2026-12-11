import Link from "next/link";
import { redirect } from "next/navigation";
import { config, waLink } from "@/lib/config";
import { currentUser } from "@/lib/server/auth";
import LoginForm from "./LoginForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Masuk" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (await currentUser()) redirect("/");
  const { next } = await searchParams;
  // Hanya path internal, supaya tidak bisa dipakai untuk mengalihkan ke situs lain.
  const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
  const wa = waLink(`Halo, saya ingin berlangganan ${config.appName}.`);

  return (
    <div className="grid min-h-screen place-items-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center gap-2.5">
          <div className="grid h-9 w-9 place-items-center rounded-lg bg-orange-500 font-bold text-white">
            {config.appName.charAt(0).toUpperCase()}
          </div>
          <div>
            <div className="font-semibold">{config.appName}</div>
            <div className="text-xs text-slate-500">Riset produk affiliate</div>
          </div>
        </div>
        <div className="card p-6">
          <h1 className="mb-4 text-lg font-semibold">Masuk</h1>
          <LoginForm next={safeNext} />
        </div>
        <p className="mt-4 text-center text-xs text-slate-500">
          Belum punya akun?{" "}
          {wa ? (
            <a href={wa} target="_blank" rel="noreferrer" className="font-medium text-orange-600 hover:underline">
              Hubungi admin lewat WhatsApp
            </a>
          ) : (
            "Hubungi admin untuk berlangganan."
          )}
        </p>
        <p className="mt-2 text-center text-xs">
          <Link href="/" className="text-slate-500 hover:text-slate-700 hover:underline">
            ← Kembali ke beranda
          </Link>
        </p>
      </div>
    </div>
  );
}
