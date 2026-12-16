// Demo (GitHub Pages) sürümü ayarları. Normal kullanımda (Flask ile) ikisi de kapalıdır.
//   NEXT_PUBLIC_DEMO=1            -> sunucu yerine tarayıcıda çalışan sahte API kullanılır (lib/demo.js)
//   NEXT_PUBLIC_BASE_PATH=/depo   -> GitHub Pages alt klasörü (örn. https://kullanici.github.io/depo/)
export const DEMO = process.env.NEXT_PUBLIC_DEMO === '1';
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';

/** Statik dosya (görsel vb.) yoluna alt klasörü ekler. */
export const dosyaYolu = (y) => (y && y.startsWith('/') && !y.startsWith('//') ? BASE + y : y);

/** Tarayıcıdaki adresten alt klasörü çıkarır (router.push için: Next kendisi BASE'i ekler). */
export const temizYol = (p) => (BASE && p.startsWith(BASE) ? p.slice(BASE.length) || '/' : p);

/** Hizmet detay adresi. Flask'ta /hizmetler/6-slug/ yönlendirmesi vardır; statik barındırmada yoktur -> ?id= kullanılır. */
export const hizmetYolu = (h) => (DEMO ? `${BASE}/hizmetler/detay/?id=${h.hizmet_id}` : `/hizmetler/${h.hizmet_id}-${h.slug}`);
