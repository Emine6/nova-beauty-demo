// Üretimde: tamamen statik dosyalar üretilir (out/ klasörü) ve Flask sunucusu bunları servis eder -> tek süreç, tek adres.
// Geliştirmede (npm run dev): /api istekleri Flask'a (5000) yönlendirilir.
const gelistirme = process.env.NODE_ENV === 'development';

/** @type {import('next').NextConfig} */
const config = {
  trailingSlash: true,
  // Demo (GitHub Pages) derlemesi: alt klasör adresi, örn. /nova-beauty
  ...(process.env.NEXT_PUBLIC_BASE_PATH ? { basePath: process.env.NEXT_PUBLIC_BASE_PATH } : {}),
  ...(process.env.NOVA_CIKTI ? { distDir: process.env.NOVA_CIKTI } : {}),
  images: { unoptimized: true },
  reactStrictMode: true,
  poweredByHeader: false,
  ...(gelistirme
    ? { async rewrites() { return [{ source: '/api/:yol*', destination: 'http://127.0.0.1:5000/api/:yol*' }, { source: '/uploads/:yol*', destination: 'http://127.0.0.1:5000/uploads/:yol*' }]; } }
    : { output: 'export' }),
};
export default config;
