import { requirePage } from "@/lib/server/auth";
import AdminData from "./AdminData";

export const metadata = { title: "Data — Admin" };

export default async function Page() {
  await requirePage("admin");
  return <AdminData />;
}
