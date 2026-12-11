import { LogoutButton, SideNav, TopNav, type NavUser } from "@/components/Nav";
import { config } from "@/lib/config";
import { currentUser, isActive } from "@/lib/server/auth";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const nav: NavUser = { email: user.email, role: user.role, video: config.featureVideo, active: isActive(user) };
  const initial = config.appName.trim().charAt(0).toUpperCase() || "R";

  return (
    <div className="flex min-h-screen">
      {/* Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col bg-slate-900 text-slate-300 lg:flex">
        <div className="flex items-center gap-2.5 px-5 py-5">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-orange-500 font-bold text-white">{initial}</div>
          <div>
            <div className="text-sm font-semibold text-white">{config.appName}</div>
            <div className="text-[11px] text-slate-400">Riset affiliate</div>
          </div>
        </div>
        <div className="px-5 pb-2 pt-4 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Menu</div>
        <SideNav user={nav} />
        <div className="mt-auto border-t border-slate-800 px-5 py-4 text-[11px] leading-relaxed text-slate-500">
          <div className="truncate text-slate-300" title={user.email}>{user.email}</div>
          <div className="mb-2">{user.role === "admin" ? "Admin" : "Pelanggan"}</div>
          <LogoutButton className="flex w-full items-center justify-center gap-2 rounded-md bg-slate-800 px-3 py-2 text-sm font-medium text-slate-200 hover:bg-red-600 hover:text-white disabled:opacity-50" />
        </div>
      </aside>

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6">
          <div className="grid h-7 w-7 place-items-center rounded-md bg-orange-500 text-sm font-bold text-white lg:hidden">{initial}</div>
          <TopNav user={nav} />
        </header>
        <main className="flex-1 px-4 py-6 sm:px-6">{children}</main>
      </div>
    </div>
  );
}
