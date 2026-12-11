import { config, waLink } from "@/lib/config";

/** Cara memperpanjang sewa: harga, instruksi bayar, dan tombol WhatsApp (server component). */
export default function RenewInfo({ email }: { email: string }) {
  const wa = waLink(`Halo, saya ingin memperpanjang ${config.appName} untuk akun ${email}.`);
  return (
    <div className="flex flex-col gap-3 text-sm text-slate-600">
      {config.priceText && (
        <div>
          Harga sewa: <span className="font-semibold text-slate-900">{config.priceText}</span>
        </div>
      )}
      {config.paymentInfo && <div className="whitespace-pre-line rounded-md bg-slate-50 p-3 text-slate-700">{config.paymentInfo}</div>}
      <ol className="list-decimal pl-5 text-slate-600">
        <li>Transfer sesuai harga sewa.</li>
        <li>Kirim bukti transfer dan email akun Anda ke admin lewat WhatsApp.</li>
        <li>Admin memperpanjang akun Anda; tidak perlu login ulang.</li>
      </ol>
      {wa ? (
        <a href={wa} target="_blank" rel="noreferrer" className="btn-primary w-fit px-4 py-2 text-sm">
          Hubungi admin lewat WhatsApp
        </a>
      ) : (
        <div className="text-xs text-slate-400">Nomor WhatsApp admin belum diatur (WHATSAPP_NUMBER).</div>
      )}
    </div>
  );
}
