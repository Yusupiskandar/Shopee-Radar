import { requirePage } from "@/lib/server/auth";
import AdminCustomers from "./AdminCustomers";

export const metadata = { title: "Pelanggan — Admin" };

export default async function Page() {
  await requirePage("admin");
  return <AdminCustomers />;
}
