/**
 * Konfigurasi situs. Satu-satunya file yang perlu diedit setelah deploy Apps Script.
 * TIDAK ADA rahasia di sini — semua nilai di file ini publik.
 */
window.APP_CONFIG = {
  BRAND: 'Relaksasi Homecare',
  WA_NUMBER: '6281283187310', // format 62xxx, tanpa + / spasi
  WA_DISPLAY: '0812-8318-7310',

  // URL Web App Apps Script (berakhiran /exec). Kosongkan → mode "WhatsApp saja" (tanpa rekap Sheet).
  API_URL: 'https://script.google.com/macros/s/AKfycbyFAJWD0C6O14t3vY6C019xrYiMaZQCZtc6_y96UnT_h5oKBwmDuoH20MTMDx9lIV0Bmg/exec',

  API_TIMEOUT_MS: 8000,
};
