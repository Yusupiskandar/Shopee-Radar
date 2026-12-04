// Setelan aplikasi dari env (dibaca di server). Lihat .env.example.
export const config = {
  appName: process.env.APP_NAME || "Shopee Radar",
  /** Nomor WhatsApp admin, format internasional tanpa + (mis. 6281234567890). */
  whatsapp: process.env.WHATSAPP_NUMBER || "",
  /** Teks harga sewa, mis. "Rp50.000 / 30 hari". */
  priceText: process.env.RENT_PRICE_TEXT || "",
  /** Instruksi pembayaran (rekening/e-wallet). */
  paymentInfo: process.env.PAYMENT_INFO || "",
  /** Menu Buat Video butuh ffmpeg/Chrome lokal: matikan di versi online (FEATURE_VIDEO=false). */
  featureVideo: process.env.FEATURE_VIDEO !== "false",
  /** Batas baris ekspor CSV untuk pelanggan (0 = ekspor dimatikan). Admin tidak dibatasi. */
  customerExportLimit: Number(process.env.CUSTOMER_EXPORT_LIMIT ?? 50),
};

export function waLink(text: string): string {
  return config.whatsapp ? `https://wa.me/${config.whatsapp}?text=${encodeURIComponent(text)}` : "";
}
