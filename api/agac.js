// Vercel Serverless Function — ağacı OKU (GET) ve KAYDET (POST)
// Konum: /api/agac  →  Vercel otomatik olarak bu yolu oluşturur.
//
// Ortam değişkeni gerekir: DATABASE_URL  (Neon bağlantı dizesi)
// Vercel panel → Project → Settings → Environment Variables → DATABASE_URL ekle.

import { jetonDogrula, jetonUret } from './giris.js';
import { db } from './_lib/db.js';
import { KAYIT, AILE } from './_lib/ayar.js';
import { kayitEkle, medyaEkle } from './_lib/kayit.js';
import { yeniKardesIhlali, kardesIhlaliMetni } from './_lib/agac.js';
import { damgala, celiskiBul, uyarilariYaz } from './_lib/denetim.js';
import { DENETIM_UYARI } from './_lib/ayar.js';
import { akisYaz, nabiz } from './_lib/canli.js';

// Ağaca KÜÇÜK ve SINIRLI bir değişiklik işler (tam ağaç yazımı yalnız yöneticide).
// Güncel sürüm okunur, `degistir(veri)` uygulanır, koşullu yazılır; arada başka kayıt
// olduysa yeniden denenir (yöneticinin tam kaydıyla aynı çakışma kuralı).
async function agacYamala(sql, kim, degistir, kimKisi = null) {
  for (let i = 0; i < KAYIT.deneme; i++) {
    const [row] = await sql`select veri, guncelleme from agac where id = 1`;
    if (!row) throw Object.assign(new Error('Ağaç henüz yok'), { kod: 404, hata: 'Ağaç henüz yok' });
    const sonuc = degistir(row.veri);
    const kimO = { kisi: kimKisi || (sonuc.id || null), ad: kim };
    sonuc.veri = damgala(row.veri, sonuc.veri, kimO);
    const ihlal = yeniKardesIhlali(row.veri, sonuc.veri);
    if (ihlal.length) throw Object.assign(new Error('kural'), { kod: 409, hata: kardesIhlaliMetni(ihlal), var: ihlal[0].ids.find((i) => i !== sonuc.id) });
    const [kayit] = await sql`
      update agac set veri = ${JSON.stringify(sonuc.veri)}::jsonb, guncelleyen = ${kim}, guncelleme = now()
      where id = 1 and date_trunc('milliseconds', guncelleme) = date_trunc('milliseconds', ${row.guncelleme}::timestamptz)
      returning guncelleme`;
    if (kayit) {
      await sql`insert into gunluk (veri, guncelleyen) values (${JSON.stringify(sonuc.veri)}::jsonb, ${kim})`;
      const celiskiler = celiskiBul(row.veri, sonuc.veri, kimO);
      try { await uyarilariYaz(sql, celiskiler, kimO); } catch (e) { /* hatırlatma yazılamasa da kayıt geçerli */ }
      try { await akisYaz(sql, row.veri, sonuc.veri, kimO); } catch (e) { /* akış yazılamasa da kayıt geçerli */ }
      return { ...sonuc, guncelleme: kayit.guncelleme, uyarilar: celiskiler.map((c) => ({ mesaj: c.mesaj, ids: c.ids })) };
    }
  }
  throw Object.assign(new Error('Ağaç şu an çok yoğun'), { kod: 409, hata: 'Ağaç şu an başka biri tarafından değiştiriliyor — tekrar dene' });
}
const yamaHatasi = (res, e) => res.status(e.kod || 500).json({ ok: false, hata: e.hata || String(e.message || e), ...(e.var ? { var: e.var } : {}) });

export default async function handler(req, res) {
  // CORS (aynı site zaten sorunsuz; yine de açık tutuyoruz)
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const sql = db();
  try {
    // NABIZ: sürüm + şu an sitede olanlar + yeni olaylar (tam ağaç değil — her 6 sn çağrılır)
    if (req.method === 'GET' && String((req.query && req.query.adim) || '') === 'nabiz') {
      res.setHeader('Cache-Control', 'no-store');
      const q = req.query || {};
      const kisiVarMi = (id) => /^[a-z]\w{0,39}$/i.test(id);   // ağaç kimliği biçimi (p12…, n4)
      return res.status(200).json({ ok: true, ...(await nabiz(sql, { cihaz: q.cihaz, kisi: q.kisi, son: q.son }, kisiVarMi)) });
    }
    if (req.method === 'GET') {
      // ağacı oku
      const rows = await sql`select veri, guncelleme, guncelleyen from agac where id = 1`;
      const row = rows[0] || { veri: { nodes: [], edges: [], marriages: [], motherEdges: [] } };
      return res.status(200).json({
        ok: true,
        veri: row.veri,
        guncelleme: row.guncelleme || null,
        guncelleyen: row.guncelleyen || null,
      });
    }

    const adim = String((req.query && req.query.adim) || '');
    // KAYIT: ağaçta olmayan aile üyesi kendini mevcut bir kişiye bağlayarak ekler.
    // Aile/yönetici şifresi (ya da geçerli oturum) şart; bağsız kayıt kayitEkle'de reddedilir.
    if (req.method === 'POST' && adim === 'kayit') {
      const body = req.body || {};
      const oturum = jetonDogrula(body.jeton);
      const sifre = String(body.sifre || '').trim();
      const rol = oturum ? oturum.rol
        : (sifre && sifre === (process.env.ADMIN_SIFRESI || '\0')) ? 'admin'
        : (sifre && sifre === (process.env.AILE_SIFRESI || '\0')) ? 'aile' : null;
      if (!rol) return res.status(401).json({ ok: false, hata: sifre ? 'Aile şifresi yanlış' : 'Kayıt için aile şifresi gerekli' });
      try {
        const ad = String(body.ad || '').slice(0, 80);
        const r = await agacYamala(sql, `${ad} (kayıt)`, (v) => kayitEkle(v, body));
        return res.status(200).json({ ok: true, kisi: r.id, ad: r.kisi.name, rol, jeton: jetonUret(rol, r.id), guncelleme: r.guncelleme, uyarilar: r.uyarilar });
      } catch (e) { return yamaHatasi(res, e); }
    }
    // FOTOĞRAF / GALERİ: aile üyesinin yüklediği medya ONAYSIZ işlenir (yalnız medya alanı;
    // ağacın geri kalanına dokunulmaz). Bağlantı kendi deposumuzdan olmalı (medyaEkle denetler).
    // ÖZ-DENETİM hatırlatmaları: kişinin okunmamış uyarıları / okundu işareti
    if (req.method === 'POST' && (adim === 'uyarilar' || adim === 'uyari-okundu')) {
      const oturum = jetonDogrula((req.body || {}).jeton);
      if (!oturum) return res.status(401).json({ ok: false, hata: 'Giriş gerekli' });
      if (!oturum.kisi) return res.status(200).json({ ok: true, uyarilar: [] });
      if (adim === 'uyari-okundu') {
        const ids = Array.isArray(req.body.ids) ? req.body.ids.map(Number).filter(Number.isFinite) : null;
        if (ids && ids.length) await sql`update uyari set okundu = true where kisi_id = ${oturum.kisi} and id = any(${ids})`;
        else await sql`update uyari set okundu = true where kisi_id = ${oturum.kisi}`;
        return res.status(200).json({ ok: true });
      }
      const rows = await sql`select id, mesaj, ids, kaynak_ad, olusma from uyari where kisi_id = ${oturum.kisi} and okundu = false order by olusma desc limit ${DENETIM_UYARI.listeMax}`;
      return res.status(200).json({ ok: true, uyarilar: rows });
    }

    if (req.method === 'POST' && adim === 'medya') {
      const body = req.body || {};
      const oturum = jetonDogrula(body.jeton);
      if (!oturum) return res.status(401).json({ ok: false, hata: 'Oturumun süresi dolmuş — yeniden giriş yap' });
      try {
        const kim = String(body.guncelleyen || oturum.rol).slice(0, 80);
        const r = await agacYamala(sql, kim, (v) => medyaEkle(v, String(body.kisi_id || ''), body.alan, body.url, !!body.video), oturum.kisi || null);
        return res.status(200).json({ ok: true, profil: r.profil, guncelleme: r.guncelleme, uyarilar: r.uyarilar });
      } catch (e) { return yamaHatasi(res, e); }
    }

    if (req.method === 'POST') {
      // ağacı kaydet (tüm ağaç JSON olarak gelir)
      const body = req.body || {};
      let veri = body.veri;
      const token = (body.token || '').toString();
      const kim = (body.guncelleyen || '').toString().slice(0, 80);
      if (!veri || !Array.isArray(veri.nodes)) {
        return res.status(400).json({ ok: false, hata: 'Geçersiz veri' });
      }
      // DOĞRUDAN kayıt: aile şifresiyle giren herkes (aile) ve yönetici. Onay kuyruğu yok.
      const oturum = jetonDogrula(body.jeton);
      // Oturum geçersiz (süresi dolmuş / OTURUM_GIZLI değişmiş) → 401: istemci şifre sorar ve yeniden dener.
      if (!oturum) return res.status(401).json({ ok: false, hata: 'Oturumun süresi dolmuş — yeniden giriş yap' });
      if (!['aile', 'admin'].includes(oturum.rol)) return res.status(403).json({ ok: false, hata: 'Kayıt yetkisi yok' });
      // KURAL: anne-babası aynı iki kişi aynı adı taşıyamaz (yalnız bu kayıtla YENİ oluşan ihlal engellenir)
      const kimO = { kisi: oturum.kisi || null, ad: kim || (oturum.rol === 'admin' ? 'Yönetici' : 'Aile üyesi') };
      let celiskiler = [], oncekiVeri = null;
      {
        const [simdiki] = await sql`select veri from agac where id = 1`;
        oncekiVeri = simdiki ? simdiki.veri : null;
        // ÖZ-DENETİM: kim ekledi / değiştirdi damgası + bu kaydın getirdiği çelişkiler
        veri = damgala(simdiki ? simdiki.veri : null, veri, kimO);
        celiskiler = celiskiBul(simdiki ? simdiki.veri : null, veri, kimO);
        const ihlal = yeniKardesIhlali(simdiki ? simdiki.veri : null, veri);
        if (ihlal.length) return res.status(400).json({ ok: false, kural: 'ayni-ad-kardes', catisma: ihlal, hata: kardesIhlaliMetni(ihlal) });
        // Güvenlik ağı: aile üyesi tek kayıtta AILE.silmeMax'tan fazla kişi silemez (yanlışlıkla toplu silme)
        if (oturum.rol !== 'admin' && simdiki) {
          const yeniIds = new Set(veri.nodes.map((n) => n.id));
          const silinen = (simdiki.veri.nodes || []).filter((n) => !yeniIds.has(n.id));
          if (silinen.length > AILE.silmeMax)
            return res.status(403).json({ ok: false, kural: 'toplu-silme', hata: `Tek seferde ${silinen.length} kişi silinmek isteniyor; ${AILE.silmeMax}'ten fazlasını yalnız yönetici silebilir.` });
        }
      }
      const kosullu = typeof body.onceki === 'string' && body.onceki;
      const [kayit] = kosullu
        ? await sql`
            update agac
            set veri = ${JSON.stringify(veri)}::jsonb, guncelleyen = ${kim}, guncelleme = now()
            where id = 1
              and date_trunc('milliseconds', guncelleme) = date_trunc('milliseconds', ${body.onceki}::timestamptz)
            returning guncelleme`
        : await sql`
            update agac
            set veri = ${JSON.stringify(veri)}::jsonb, guncelleyen = ${kim}, guncelleme = now()
            where id = 1
            returning guncelleme`;
      if (!kayit) {
        const [simdi] = await sql`select veri, guncelleme, guncelleyen from agac where id = 1`;
        return res.status(409).json({ ok: false, cakisma: true, hata: 'Ağaç başka bir cihazda değişti',
          veri: simdi ? simdi.veri : null, guncelleme: simdi ? simdi.guncelleme : null, guncelleyen: simdi ? simdi.guncelleyen : null });
      }
      // günlüğe de yaz (geri alma imkânı için)
      await sql`
        insert into gunluk (veri, guncelleyen)
        values (${JSON.stringify(veri)}::jsonb, ${kim})
      `;
      // Öz-denetim: ilgili öteki kişilere hatırlatma (+ push); kaydedene yanıtta uyarı
      try { await uyarilariYaz(sql, celiskiler, kimO); } catch (e) { /* hatırlatma yazılamasa da kayıt geçerli */ }
      try { await akisYaz(sql, oncekiVeri, veri, kimO); } catch (e) { /* akış yazılamasa da kayıt geçerli */ }
      // güncelleme zamanı: kaydeden cihaz kendi kaydını "başkasından gelen yeni sürüm" sanmasın
      return res.status(200).json({ ok: true, guncelleme: kayit ? kayit.guncelleme : null, uyarilar: celiskiler.map((c) => ({ mesaj: c.mesaj, ids: c.ids })) });
    }

    return res.status(405).json({ ok: false, hata: 'Yöntem desteklenmiyor' });
  } catch (e) {
    return res.status(500).json({ ok: false, hata: String(e.message || e) });
  }
}
