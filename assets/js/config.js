/**
 * Konfigurasi situs. Satu-satunya file yang perlu diedit setelah deploy Apps Script.
 * TIDAK ADA rahasia di sini — semua nilai di file ini publik.
 */
window.APP_CONFIG = {
  BRAND: 'Relaksasi Homecare',
  WA_NUMBER: '6281283187310', // format 62xxx, tanpa + / spasi
  WA_DISPLAY: '0812-8318-7310',

  // URL Web App Apps Script (berakhiran /exec). Kosongkan → mode "WhatsApp saja" (tanpa rekap Sheet).
  API_URL: '',

  API_TIMEOUT_MS: 8000,
};
