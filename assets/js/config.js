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

  // Google Maps
  MAPS_NAME: 'Pijat Bugar Refleksi dan Full Body Depok',
  MAPS_ADDRESS: 'Jl. Sukatani No.A3, RT.4/RW.4, Bedahan, Kec. Sawangan, Kota Depok 16519',
  MAPS_URL: 'https://maps.app.goo.gl/EKAn9XU8c4DAzArP9',
  MAPS_EMBED: 'https://www.google.com/maps/embed?origin=mfe&pb=!1m12!1m8!1m3!1d7929.5494582057163!2d106.7685694!3d-6.4229685!3m2!1i1024!2i768!4f13.1!2m1!1sPijat+Bugar+Refleksi+dan+Full+Body+Depok!6i16',
};
