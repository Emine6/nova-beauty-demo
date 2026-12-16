// DEMO SÜRÜMÜ: Sunucu (Flask/PostgreSQL) olmadan, tüm API'yi tarayıcıda taklit eder.
// Veriler lib/demo-veri.json içindedir (betikler/demo_veri_uret.py ile gerçek örnek veriden üretildi).
// Giriş, randevu, iptal, erteleme ve profil değişiklikleri tarayıcının localStorage'ında tutulur; sunucuya hiçbir şey gitmez.
import V from './demo-veri.json';

const ANAHTAR = 'nova_demo_v1';
const IPTAL_ESIGI_SAAT = 12;
const MAKS_GUN = 90;
const KAPALI_DURUMLAR = ['Tamamlandi', 'IptalEdildi', 'Gelmedi'];
const DEMO_UYE = { kullanici_id: 6, ad_soyad: 'Ayşe Yılmaz', eposta: 'ayse.yilmaz@ornek.com', telefon: '05324102211', rol: 'uye' };
const DEMO_PAROLA = 'Nova2026!';

// ---------- zaman yardımcıları (Türkiye saati) ----------
const trParcalar = () => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { tarih: `${p.year}-${p.month}-${p.day}`, dk: Number(p.hour) * 60 + Number(p.minute) };
};
const bugun = () => trParcalar().tarih;
const sdk = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const dkSaat = (d) => `${String(Math.floor(d / 60)).padStart(2, '0')}:${String(d % 60).padStart(2, '0')}`;
const gunEkle = (t, n) => { const d = new Date(`${t}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const haftaGunu = (t) => new Date(`${t}T12:00:00Z`).getUTCDay();          // 0 Pazar … 1 Pazartesi
const gunFarki = (a, b) => Math.round((new Date(`${a}T12:00:00Z`) - new Date(`${b}T12:00:00Z`)) / 86400000);
const baslangicDk = (r) => gunFarki(r.randevu_tarihi, bugun()) * 1440 + sdk(r.baslangic_saati);   // şimdiye göre dakika (şimdi = trParcalar().dk)

// ---------- kalıcı durum ----------
let bellek = null;
const oku = () => {
  if (bellek) return bellek;
  try { const s = localStorage.getItem(ANAHTAR); if (s) { bellek = JSON.parse(s); return bellek; } } catch { /* yok say */ }
  bellek = { kullanici: null, randevular: null, kullanicilar: [], sonId: 100 };
  return bellek;
};
const yaz = () => { try { localStorage.setItem(ANAHTAR, JSON.stringify(bellek)); } catch { /* yok say */ } };

const hizmet = (id) => V.hizmetler.find((h) => h.hizmet_id === Number(id));
const uzman = (id) => V.uzmanlar.find((u) => u.uzman_id === Number(id));

const ilkRandevular = () => {
  const t = bugun();
  bellekKullanici = DEMO_UYE;                                              // örnek randevular Ayşe Yılmaz'a aittir
  const yap = (id, gun, saat, hid, uid, durum, not) => kayitOlustur({ randevu_id: id, referans_kodu: `NB-2026-${String(4000 + id * 37).slice(-4)}`, tarih: gunEkle(t, gun), saat, hizmetler: [hid], uzman_id: uid, durum, not });
  const liste = [yap(1, -20, '15:00', 21, 3, 'Tamamlandi', ''), yap(2, 3, '11:00', 16, 2, 'Onaylandi', 'Doğal görünüm tercih ediyorum'), yap(3, 5, '14:00', 6, 1, 'Onaylandi', '')];
  bellekKullanici = null;
  return liste;
};

let bellekKullanici = null;
const kayitOlustur = ({ randevu_id, referans_kodu, tarih, saat, hizmetler, uzman_id, durum = 'Onaylandi', not = '', kampanya_id = null, indirim = 0 }) => {
  const hs = hizmetler.map(hizmet);
  const sure = hs.reduce((a, h) => a + h.sure_dk, 0);
  const u = uzman(uzman_id);
  const fiyat = Math.round(hs.reduce((a, h) => a + h.fiyat, 0) * (1 - indirim / 100) * 100) / 100;
  const k = bellekKullanici || oku().kullanici || DEMO_UYE;
  return {
    randevu_id, kullanici_id: k.kullanici_id, referans_kodu, randevu_tarihi: tarih, baslangic_saati: saat, bitis_saati: dkSaat(sdk(saat) + sure),
    uygulanan_fiyat: fiyat, uygulanan_sure_dk: sure, durum, hizmet_adlari: hs.map((h) => h.hizmet_adi).join(', '),
    uzman_ad: u.ad_soyad, uzman_unvan: u.unvan, musteri_ad: k.ad_soyad, musteri_telefon: k.telefon, kaynak: 'web',
    kampanya_id, uzman_id, musteri_notu: not || null, hizmet_idleri: hizmetler,
  };
};

const zenginlestir = (r) => {
  const simdiDk = trParcalar().dk;
  const fark = baslangicDk(r) - simdiDk;                                   // dakika
  const bitisFark = gunFarki(r.randevu_tarihi, bugun()) * 1440 + sdk(r.bitis_saati) - simdiDk;
  const gecmis = bitisFark < 0 || KAPALI_DURUMLAR.includes(r.durum);
  return { ...r, gecmis_mi: gecmis, degistirilebilir: !gecmis && fark >= IPTAL_ESIGI_SAAT * 60, salon_telefonu: V.ayarlar.salon.telefon };
};

const randevular = () => { const s = oku(); if (!s.randevular) { s.randevular = ilkRandevular(); yaz(); } return s.randevular; };

// ---------- uygunluk (boş saat) üretimi ----------
const kod = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0); };
const HUCRELER = []; for (let d = 9 * 60 + 30; d < 19 * 60 + 30; d += 30) if (!(d >= 12 * 60 + 30 && d < 14 * 60)) HUCRELER.push(d);   // 12:30–14:00 öğle arası

const hucreDolu = (uid, tarih, d, haric) => {
  if (kod(`${uid}|${tarih}|${d}`) % 100 < 28) return true;                // “başka müşteriler”
  return randevular().some((r) => r.randevu_id !== haric && r.uzman_id === uid && r.randevu_tarihi === tarih && !KAPALI_DURUMLAR.includes(r.durum)
    && d < sdk(r.bitis_saati) && d + 30 > sdk(r.baslangic_saati));
};

const uygunUzmanlar = (ids) => V.uzmanlar.filter((u) => ids.every((i) => (V.uzman_hizmetleri[String(u.uzman_id)] || []).includes(i)));

const slotlar = (ids, uid, tarih, haric = 0) => {
  const sure = ids.reduce((a, i) => a + hizmet(i).sure_dk, 0);
  const gerekli = Math.ceil(sure / 30);
  const t = bugun();
  if (tarih <= t || gunFarki(tarih, t) > MAKS_GUN || haftaGunu(tarih) === 1) return [];
  const adaylar = uid ? uygunUzmanlar(ids).filter((u) => u.uzman_id === uid) : uygunUzmanlar(ids);
  const sonuc = [];
  for (const d of HUCRELER) {
    for (const u of adaylar) {
      let tamam = true;
      for (let i = 0; i < gerekli; i++) { const c = d + i * 30; if (!HUCRELER.includes(c) || hucreDolu(u.uzman_id, tarih, c, haric)) { tamam = false; break; } }
      if (tamam) { sonuc.push({ saat: dkSaat(d), uzman_id: u.uzman_id }); break; }
    }
  }
  return sonuc;
};

const gunler = (ids, uid, ay, haric = 0) => {
  const [y, m] = ay.split('-').map(Number);
  const say = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const sonuc = {};
  for (let g = 1; g <= say; g++) { const t = `${ay}-${String(g).padStart(2, '0')}`; sonuc[t] = slotlar(ids, uid, t, haric).length > 0; }
  return { gunler: sonuc };
};

// ---------- yanıt yardımcıları ----------
const tamam = (veri, durum = 200) => ({ yanit: { ok: true, status: durum }, veri });
const hata = (durum, code, message) => ({ yanit: { ok: false, status: durum }, veri: { error: { code, message, details: [] } } });
const DEMO_KAPALI = (ne) => hata(403, 'DEMO_MODE', `Bu özellik (${ne}) demo sürümünde kapalı. Tam sürüm Flask + PostgreSQL ile çalışır.`);

const sayfa = (liste) => ({ items: liste, page: 1, pageSize: liste.length || 1, total: liste.length });
const resimler = (g) => g;                                                // yollar Resim bileşeninde alt klasörle birleştirilir
const idler = (s) => (s || '').split(',').map(Number).filter(Boolean);
const rakam = (s) => (s || '').replace(/\D/g, '');

const kullaniciBul = (kimlik) => {
  const k = (kimlik || '').trim().toLowerCase();
  const adaylar = [{ ...DEMO_UYE, parola: DEMO_PAROLA }, ...oku().kullanicilar];
  return adaylar.find((u) => u.eposta.toLowerCase() === k || (rakam(k).length >= 10 && rakam(u.telefon) === rakam(k)));
};
const acik = (k) => { const { parola, ...r } = k; return r; };            // eslint-disable-line no-unused-vars

// ---------- ana yönlendirici ----------
export function demoIstegi(yol, { metot = 'GET', govde } = {}) {
  const [yolSade, sorguMetni = ''] = yol.split('?');
  const q = new URLSearchParams(sorguMetni);
  const s = oku();
  let m;

  // --- herkese açık veriler ---
  if (metot === 'GET') {
    if (yolSade === '/settings') {
      return tamam({ ...V.ayarlar, bugun: bugun(), iptal_esigi_saat: IPTAL_ESIGI_SAAT, maks_ileri_gun: MAKS_GUN,
        demo_hesaplar: [{ etiket: 'Kayıtlı Üye', ad: 'Ayşe Yılmaz', kimlik: DEMO_UYE.eposta, parola: DEMO_PAROLA }], demo_surumu: true });
    }
    if (yolSade === '/categories') return tamam(V.kategoriler);
    if (yolSade === '/services') {
      const kat = Number(q.get('categoryId')) || 0;
      return tamam(sayfa(V.hizmetler.filter((h) => !kat || h.kategori_id === kat)));
    }
    if ((m = yolSade.match(/^\/services\/(\d+)$/))) {
      const d = V.hizmet_detay[m[1]];
      return d ? tamam(d) : hata(404, 'NOT_FOUND', 'Hizmet bulunamadı.');
    }
    if (yolSade === '/experts') {
      const ids = idler(q.get('serviceIds'));
      return tamam(sayfa(V.uzmanlar.filter((u) => ids.every((i) => (V.uzman_hizmetleri[String(u.uzman_id)] || []).includes(i)))));
    }
    if (yolSade === '/campaigns') return tamam(V.kampanyalar);
    if (yolSade === '/gallery') return tamam(V.galeri.map(resimler));
    if (yolSade === '/social') return tamam(V.sosyal);
    if (yolSade === '/availability') return tamam({ slotlar: slotlar(idler(q.get('serviceIds')), Number(q.get('expertId')) || 0, q.get('date')),
      toplam_sure_dk: idler(q.get('serviceIds')).reduce((a, i) => a + hizmet(i).sure_dk, 0), toplam_fiyat: idler(q.get('serviceIds')).reduce((a, i) => a + hizmet(i).fiyat, 0) });
    if (yolSade === '/availability/days') return tamam(gunler(idler(q.get('serviceIds')), Number(q.get('expertId')) || 0, q.get('month')));
  }

  if (yolSade === '/contact' && metot === 'POST') {
    if (!govde?.ad_soyad || !govde?.mesaj) return hata(422, 'VALIDATION_ERROR', 'Ad ve mesaj zorunludur.');
    return tamam({ mesaj: 'Mesajınız alındı (demo: gerçekte kaydedilmez). En kısa sürede sizinle iletişime geçeceğiz.' }, 201);
  }

  // --- oturum ---
  if (yolSade === '/auth/refresh' && metot === 'POST') {
    return s.kullanici ? tamam({ accessToken: 'demo-token', expiresIn: 900, kullanici: s.kullanici }) : hata(401, 'UNAUTHORIZED', 'Oturum bulunamadı.');
  }
  if (yolSade === '/auth/login' && metot === 'POST') {
    const kid = (govde?.kimlik || '').trim().toLowerCase();
    if (/novabeauty\.test$/.test(kid)) return hata(403, 'DEMO_MODE', 'Bu demo sürümünde yalnızca üye hesabı açıktır. “Kayıtlı Üye” ile giriş yapın.');
    const u = kullaniciBul(kid);
    if (!u || u.parola !== govde?.parola) return hata(401, 'UNAUTHORIZED', 'E-posta/telefon numarası veya parola hatalı.');
    s.kullanici = acik(u); yaz();
    return tamam({ accessToken: 'demo-token', expiresIn: 900, kullanici: s.kullanici });
  }
  if (yolSade === '/auth/logout' && metot === 'POST') { s.kullanici = null; yaz(); return tamam({}, 204); }
  if (yolSade === '/auth/register' && metot === 'POST') {
    const v = govde || {};
    if (!v.ad_soyad || !v.eposta || !v.telefon || !v.parola) return hata(422, 'VALIDATION_ERROR', 'Tüm alanları doldurun.');
    if ((v.parola || '').length < 8) return hata(422, 'VALIDATION_ERROR', 'Parola en az 8 karakter olmalıdır.');
    if (!v.kvkk_onay) return hata(422, 'VALIDATION_ERROR', 'KVKK aydınlatma metnini onaylamalısınız.');
    if (kullaniciBul(v.eposta) || kullaniciBul(v.telefon)) return hata(409, 'CONFLICT', 'Bu e-posta veya telefon ile kayıtlı bir hesap zaten var.');
    s.kullanicilar.push({ kullanici_id: ++s.sonId, ad_soyad: v.ad_soyad.trim(), eposta: v.eposta.trim(), telefon: v.telefon.trim(), rol: 'uye', parola: v.parola }); yaz();
    return tamam({ mesaj: 'Kaydınız başarıyla oluşturuldu. Şimdi giriş yapabilirsiniz.' }, 201);
  }
  if (yolSade === '/auth/password-reset' && metot === 'POST') return tamam({ mesaj: 'Bu e-posta adresiyle kayıtlı bir hesap varsa sıfırlama bağlantısı gönderildi. (Demo: e-posta gönderilmez.)' });
  if (yolSade === '/auth/password-reset/confirm' && metot === 'POST') return DEMO_KAPALI('parola sıfırlama');

  // --- üye işlemleri (giriş gerekir) ---
  const k = s.kullanici;
  if (yolSade.startsWith('/admin') || yolSade.startsWith('/expert')) return DEMO_KAPALI('yönetim ve uzman panelleri');
  if (!k) return hata(401, 'UNAUTHORIZED', 'Bu işlem için oturum açmalısınız.');

  if (yolSade === '/users/me' && metot === 'GET') return tamam({ kullanici: k });
  if (yolSade === '/users/me' && metot === 'PATCH') {
    const v = govde || {};
    if (v.yeni_parola) {
      const kayit = k.kullanici_id === DEMO_UYE.kullanici_id ? { parola: DEMO_PAROLA } : s.kullanicilar.find((u) => u.kullanici_id === k.kullanici_id);
      if (!kayit || kayit.parola !== v.mevcut_parola) return hata(422, 'VALIDATION_ERROR', 'Mevcut parolanız hatalı.');
      return DEMO_KAPALI('parola değiştirme');
    }
    s.kullanici = { ...k, ad_soyad: v.ad_soyad || k.ad_soyad, eposta: v.eposta || k.eposta, telefon: v.telefon || k.telefon };
    const kayit = s.kullanicilar.find((u) => u.kullanici_id === k.kullanici_id); if (kayit) Object.assign(kayit, s.kullanici);
    yaz();
    return tamam({ mesaj: 'Profiliniz güncellendi.', kullanici: s.kullanici });
  }

  if (yolSade === '/appointments/mine' && metot === 'GET') {
    const liste = randevular().filter((x) => x.kullanici_id === k.kullanici_id).map(zenginlestir);
    const gelecek = liste.filter((r) => !r.gecmis_mi).sort((a, b) => baslangicDk(a) - baslangicDk(b));
    const gecmis = liste.filter((r) => r.gecmis_mi).sort((a, b) => baslangicDk(b) - baslangicDk(a));
    return tamam(sayfa([...gelecek, ...gecmis]));
  }

  if (yolSade === '/appointments' && metot === 'POST') {
    const v = govde || {};
    const ids = (v.serviceIds || []).map(Number);
    if (!ids.length || !v.date || !v.time) return hata(422, 'VALIDATION_ERROR', 'Hizmet, tarih ve saat seçin.');
    if (!v.kvkk_onay) return hata(422, 'VALIDATION_ERROR', 'KVKK aydınlatma metnini onaylamalısınız.');
    const uygun = slotlar(ids, Number(v.expertId) || 0, v.date).find((x) => x.saat === v.time);
    if (!uygun) return { yanit: { ok: false, status: 409 }, veri: { error: { code: 'APPOINTMENT_SLOT_UNAVAILABLE', message: 'Seçtiğiniz saat dilimi az önce doldu. Lütfen güncel saatlerden birini seçin.', details: [], alternatifler: [] } } };
    const kamp = V.kampanyalar.find((c) => c.kampanya_id === v.campaignId);
    const r = kayitOlustur({ randevu_id: ++s.sonId, referans_kodu: `NB-${bugun().slice(0, 4)}-${String(1000 + (kod(`${s.sonId}${v.date}${v.time}`) % 9000))}`,
      tarih: v.date, saat: v.time, hizmetler: ids, uzman_id: uygun.uzman_id, not: v.note || '', kampanya_id: kamp ? kamp.kampanya_id : null, indirim: kamp?.indirim_orani || 0 });
    randevular().push(r); yaz();
    return tamam({ randevu: zenginlestir(r), mesaj: 'Randevunuz başarıyla oluşturuldu ve onaylandı. (Demo: SMS/WhatsApp gönderilmez.)' }, 201);
  }

  if ((m = yolSade.match(/^\/appointments\/(\d+)\/(cancel|reschedule|availability|availability\/days)$/))) {
    const r = randevular().find((x) => x.randevu_id === Number(m[1]) && x.kullanici_id === k.kullanici_id);
    if (!r) return hata(404, 'NOT_FOUND', 'Randevu bulunamadı.');
    const z = zenginlestir(r);
    if (m[2] === 'availability') return tamam({ slotlar: slotlar(r.hizmet_idleri, r.uzman_id, q.get('date'), r.randevu_id), toplam_sure_dk: r.uygulanan_sure_dk, toplam_fiyat: r.uygulanan_fiyat });
    if (m[2] === 'availability/days') return tamam(gunler(r.hizmet_idleri, r.uzman_id, q.get('month'), r.randevu_id));
    if (!z.degistirilebilir) return hata(409, 'CANCELLATION_WINDOW_CLOSED', `Randevuya ${IPTAL_ESIGI_SAAT} saatten az kaldığı için online işlem yapılamaz. Lütfen salonu arayın.`);
    if (m[2] === 'cancel') { r.durum = 'IptalEdildi'; yaz(); return tamam({}, 204); }
    const v = govde || {};
    if (!slotlar(r.hizmet_idleri, r.uzman_id, v.date, r.randevu_id).some((x) => x.saat === v.time)) return hata(409, 'APPOINTMENT_SLOT_UNAVAILABLE', 'Seçtiğiniz saat dolu. Lütfen başka bir saat seçin.');
    r.randevu_tarihi = v.date; r.baslangic_saati = v.time; r.bitis_saati = dkSaat(sdk(v.time) + r.uygulanan_sure_dk); yaz();
    return tamam({ randevu: zenginlestir(r), mesaj: 'Randevunuz ertelendi.' });
  }

  return hata(404, 'NOT_FOUND', 'Bu özellik demo sürümünde bulunmuyor.');
}
