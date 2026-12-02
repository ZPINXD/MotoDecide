import { Router } from 'express';
import pool from '../db.js';
import { hitungPangkat, hitungWP } from '../lib/wp.js';
import { hitungAHPDetail } from '../lib/ahp.js';
import { JENIS_KRITERIA, KOLOM_MOTOR } from '../lib/konstanta.js';

const router = Router();

// POST /api/sesi/:id/peringkat
router.post('/sesi/:id/peringkat', async (req, res) => {
  try {
    const sesiId = req.params.id;

    // Cek sesi ada
    const [sesi] = await pool.query(
      'SELECT id, status, putaran_ulang FROM sesi_kuesioner WHERE id = ?',
      [sesiId]
    );
    if (sesi.length === 0) {
      return res.status(404).json({ error: { kode: 'SESI_TIDAK_DITEMUKAN', pesan: 'Sesi tidak ditemukan' } });
    }

    // Jika sesi sudah 2 putaran dan masih berstatus 'berjalan', auto-set ke 'tidak_konsisten_dilanjutkan'
    if (sesi[0].status === 'berjalan' && sesi[0].putaran_ulang >= 2) {
      await pool.query(
        "UPDATE sesi_kuesioner SET status = 'tidak_konsisten_dilanjutkan' WHERE id = ?",
        [sesiId]
      );
      sesi[0].status = 'tidak_konsisten_dilanjutkan';
    }

    if (!['konsisten', 'tidak_konsisten_dilanjutkan'].includes(sesi[0].status)) {
      return res.status(409).json({ error: { kode: 'BELUM_KONSISTEN', pesan: 'Sesi belum konsisten' } });
    }

    // Ambil bobot sesi
    const [bobotRows] = await pool.query(
      'SELECT kriteria_id, bobot FROM bobot_sesi WHERE sesi_id = ? ORDER BY kriteria_id',
      [sesiId]
    );
    if (bobotRows.length !== 7) {
      return res.status(409).json({ error: { kode: 'BELUM_KONSISTEN', pesan: 'Bobot belum lengkap' } });
    }
    const bobot = bobotRows.map((r) => parseFloat(r.bobot));
    const pangkat = hitungPangkat(bobot);

    // Filter motor
    const { harga_max, tahun_min, km_max, cc_max, jumlah = 10 } = req.body;

    const hargaMax = harga_max != null ? parseInt(harga_max, 10) : null;
    const tahunMin = tahun_min != null ? parseInt(tahun_min, 10) : null;
    const kmMax = km_max != null ? parseInt(km_max, 10) : null;
    const ccMax = cc_max != null ? parseInt(cc_max, 10) : null;
    const parsedJumlah = parseInt(jumlah, 10);
    const jml = parsedJumlah === 0 ? Infinity : Math.max(parsedJumlah || 10, 1);

    const [motorRows] = await pool.query(
      `SELECT * FROM motor
       WHERE (? IS NULL OR harga <= ?)
         AND (? IS NULL OR tahun >= ?)
         AND (? IS NULL OR km <= ?)
         AND (? IS NULL OR cc <= ?)`,
      [hargaMax, hargaMax, tahunMin, tahunMin, kmMax, kmMax, ccMax, ccMax]
    );

    if (motorRows.length === 0) {
      return res.json({ total_kandidat: 0, hasil: [] });
    }

    // Hitung WP
    const hasilWP = hitungWP(motorRows, pangkat);
    const maxV = hasilWP[0]?.nilaiV || 1;

    // Ambil top N
    const topN = hasilWP.slice(0, jml);

    // Hapus hasil lama untuk sesi ini
    await pool.query('DELETE FROM hasil_wp WHERE sesi_id = ?', [sesiId]);

    // Simpan ke hasil_wp (gunakan INSERT ... ON DUPLICATE KEY UPDATE agar aman dari race condition)
    const hasilResponse = [];
    for (let idx = 0; idx < topN.length; idx++) {
      const h = topN[idx];
      const peringkat = idx + 1;

      try {
        await pool.query(
          `INSERT INTO hasil_wp (sesi_id, motor_id, nilai_s, nilai_v, peringkat)
           VALUES (?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             nilai_s = VALUES(nilai_s),
             nilai_v = VALUES(nilai_v),
             peringkat = VALUES(peringkat)`,
          [sesiId, h.motor.id, h.nilaiS, h.nilaiV, peringkat]
        );
      } catch (insertErr) {
        console.warn('hasil_wp insert warning:', insertErr.message);
      }

      hasilResponse.push({
        peringkat,
        motor: {
          id: h.motor.id,
          kode: h.motor.kode,
          merek: h.motor.merek,
          model: h.motor.model,
          tahun: h.motor.tahun,
          harga: h.motor.harga,
          km: h.motor.km,
          cc: h.motor.cc,
          skor_mesin: h.motor.skor_mesin,
          skor_body: h.motor.skor_body,
          skor_dokumen: h.motor.skor_dokumen,
          foto_url: h.motor.foto_url,
          tautan_iklan: h.motor.tautan_iklan,
        },
        nilai_v: h.nilaiV,
        persentase_kesesuaian: maxV > 0 ? (h.nilaiV / maxV) * 100 : 0,
        kontribusi: h.kontribusi,
      });
    }

    res.json({
      total_kandidat: motorRows.length,
      hasil: hasilResponse,
    });
  } catch (err) {
    console.error('Peringkat error:', err);
    res.status(500).json({ error: { kode: 'SERVER_ERROR', pesan: 'Gagal menghitung peringkat' } });
  }
});

// GET /api/sesi/:id/tahapan
router.get('/sesi/:id/tahapan', async (req, res) => {
  try {
    const sesiId = req.params.id;

    // Cek sesi ada dan konsisten / dilanjutkan
    const [sesi] = await pool.query(
      'SELECT id, status, putaran_ulang, cr FROM sesi_kuesioner WHERE id = ?',
      [sesiId]
    );
    if (sesi.length === 0) {
      return res.status(404).json({ error: { kode: 'SESI_TIDAK_DITEMUKAN', pesan: 'Sesi tidak ditemukan' } });
    }

    if (!['konsisten', 'tidak_konsisten_dilanjutkan'].includes(sesi[0].status)) {
      return res.status(409).json({ error: { kode: 'BELUM_KONSISTEN', pesan: 'Sesi belum konsisten atau diselesaikan' } });
    }

    // Ambil jawaban kuesioner
    const [jawabanRows] = await pool.query(
      `SELECT p.kriteria_kiri_id, p.kriteria_kanan_id, j.arah, j.tingkat,
              k1.kode as kode_kiri, k1.nama as nama_kiri,
              k2.kode as kode_kanan, k2.nama as nama_kanan
       FROM jawaban j
       JOIN pertanyaan p ON j.pertanyaan_id = p.id
       JOIN kriteria k1 ON p.kriteria_kiri_id = k1.id
       JOIN kriteria k2 ON p.kriteria_kanan_id = k2.id
       WHERE j.sesi_id = ?
       ORDER BY j.pertanyaan_id`,
      [sesiId]
    );

    if (jawabanRows.length !== 21) {
      return res.status(400).json({ error: { kode: 'JAWABAN_BELUM_LENGKAP', pesan: 'Jawaban kuesioner belum lengkap (harus 21)' } });
    }

    // Hitung detail AHP (Tahap 1, 2, 3)
    const ahpDetail = hitungAHPDetail(jawabanRows);

    // Ambil kriteria (Tahap 4)
    const [kriteriaRows] = await pool.query('SELECT id, kode, nama, jenis, kolom_motor FROM kriteria ORDER BY id');
    const tahap4Kriteria = kriteriaRows.map((k, idx) => ({
      id: k.id,
      kode: k.kode,
      nama: k.nama,
      jenis: k.jenis,
      kolom_motor: k.kolom_motor,
      bobot: ahpDetail.bobot[idx],
      pangkat: k.jenis === 'cost' ? -ahpDetail.bobot[idx] : ahpDetail.bobot[idx],
    }));

    const pangkat = tahap4Kriteria.map((k) => k.pangkat);

    // Filter motor opsional dari query (Tahap 5 & 6)
    const { harga_max, tahun_min, km_max, cc_max } = req.query;
    const hargaMax = harga_max ? parseInt(harga_max, 10) : null;
    const tahunMin = tahun_min ? parseInt(tahun_min, 10) : null;
    const kmMax = km_max ? parseInt(km_max, 10) : null;
    const ccMax = cc_max ? parseInt(cc_max, 10) : null;

    const [motorRows] = await pool.query(
      `SELECT * FROM motor
       WHERE (? IS NULL OR harga <= ?)
         AND (? IS NULL OR tahun >= ?)
         AND (? IS NULL OR km <= ?)
         AND (? IS NULL OR cc <= ?)
       ORDER BY id`,
      [hargaMax, hargaMax, tahunMin, tahunMin, kmMax, kmMax, ccMax, ccMax]
    );

    // Hitung WP
    const hasilWP = hitungWP(motorRows, pangkat);
    const sumS = hasilWP.reduce((acc, h) => acc + h.nilaiS, 0);
    const maxV = hasilWP[0]?.nilaiV || 1;

    // Format Tahap 5: Nilai Kriteria, S_i, V_i
    const tahap5Motor = hasilWP.map((h) => ({
      motor: h.motor,
      nilaiS: h.nilaiS,
      nilaiV: h.nilaiV,
    }));

    // Format Tahap 6: Peringkat dan Persentase Kesesuaian
    const tahap6Peringkat = hasilWP.map((h, idx) => ({
      peringkat: idx + 1,
      motor: h.motor,
      nilaiV: h.nilaiV,
      persentaseKesesuaian: maxV > 0 ? (h.nilaiV / maxV) * 100 : 0,
      kontribusi: h.kontribusi,
    }));

    res.json({
      sesi: sesi[0],
      tahap1: {
        kriteria: kriteriaRows,
        matriks: ahpDetail.matriks,
        detailMatriks: ahpDetail.detailMatriks,
      },
      tahap2: {
        colSum: ahpDetail.colSum,
        norm: ahpDetail.norm,
        bobot: ahpDetail.bobot,
        totalBobot: ahpDetail.totalBobot,
      },
      tahap3: {
        ws: ahpDetail.ws,
        cv: ahpDetail.cv,
        lambdaMaks: ahpDetail.lambdaMaks,
        ci: ahpDetail.ci,
        ri: ahpDetail.ri,
        cr: ahpDetail.cr,
        konsisten: ahpDetail.konsisten,
      },
      tahap4: {
        kriteria: tahap4Kriteria,
      },
      tahap5: {
        totalKandidat: motorRows.length,
        sumS,
        motor: tahap5Motor,
      },
      tahap6: {
        rumus: 'Persentase Kesesuaian = (V_i / V_maks) × 100%',
        maxV,
        peringkat: tahap6Peringkat,
      },
    });
  } catch (err) {
    console.error('Tahapan error:', err);
    res.status(500).json({ error: { kode: 'SERVER_ERROR', pesan: 'Gagal memuat tahapan perhitungan' } });
  }
});

// POST /api/sesi/:id/sensitivitas
router.post('/sesi/:id/sensitivitas', async (req, res) => {
  try {
    const sesiId = req.params.id;
    const { kriteria_kode, bobot_baru, harga_max, tahun_min, km_max, cc_max } = req.body;

    if (!kriteria_kode || bobot_baru == null) {
      return res.status(400).json({ error: { kode: 'BAD_REQUEST', pesan: 'kriteria_kode dan bobot_baru wajib diisi' } });
    }

    const bobotBaruTerpilih = parseFloat(bobot_baru);
    if (isNaN(bobotBaruTerpilih) || bobotBaruTerpilih <= 0 || bobotBaruTerpilih >= 1) {
      return res.status(400).json({ error: { kode: 'BAD_REQUEST', pesan: 'bobot_baru harus berupa angka antara 0 dan 1' } });
    }

    // Ambil kriteria dan bobot tersimpan
    const [kriteriaRows] = await pool.query('SELECT id, kode, nama, jenis FROM kriteria ORDER BY id');
    const [bobotRows] = await pool.query(
      'SELECT kriteria_id, bobot FROM bobot_sesi WHERE sesi_id = ? ORDER BY kriteria_id',
      [sesiId]
    );

    if (bobotRows.length !== 7) {
      return res.status(409).json({ error: { kode: 'BELUM_KONSISTEN', pesan: 'Bobot sesi belum lengkap' } });
    }

    const bobotLama = bobotRows.map((r) => parseFloat(r.bobot));
    const idxTerpilih = kriteriaRows.findIndex((k) => k.kode === kriteria_kode);
    if (idxTerpilih === -1) {
      return res.status(404).json({ error: { kode: 'KRITERIA_TIDAK_DITEMUKAN', pesan: 'Kriteria tidak ditemukan' } });
    }

    const bobotLamaTerpilih = bobotLama[idxTerpilih];

    // Hitung bobot baru secara proporsional:
    // w_baru,j = w_lama,j * (1 - w_baru,terpilih) / (1 - w_lama,terpilih)
    const faktorSkala = (1 - bobotLamaTerpilih) !== 0
      ? (1 - bobotBaruTerpilih) / (1 - bobotLamaTerpilih)
      : 0;

    const bobotBaru = bobotLama.map((w, j) => {
      if (j === idxTerpilih) return bobotBaruTerpilih;
      return w * faktorSkala;
    });

    // Pangkat baru
    const pangkatLama = hitungPangkat(bobotLama);
    const pangkatBaru = hitungPangkat(bobotBaru);

    // Ambil motor kandidat
    const hargaMax = harga_max ? parseInt(harga_max, 10) : null;
    const tahunMin = tahun_min ? parseInt(tahun_min, 10) : null;
    const kmMax = km_max ? parseInt(km_max, 10) : null;
    const ccMax = cc_max ? parseInt(cc_max, 10) : null;

    const [motorRows] = await pool.query(
      `SELECT * FROM motor
       WHERE (? IS NULL OR harga <= ?)
         AND (? IS NULL OR tahun >= ?)
         AND (? IS NULL OR km <= ?)
         AND (? IS NULL OR cc <= ?)
       ORDER BY id`,
      [hargaMax, hargaMax, tahunMin, tahunMin, kmMax, kmMax, ccMax, ccMax]
    );

    if (motorRows.length === 0) {
      return res.json({
        kriteria: kriteriaRows.map((k, idx) => ({
          kode: k.kode,
          nama: k.nama,
          bobotLama: bobotLama[idx],
          bobotBaru: bobotBaru[idx],
        })),
        hasil: [],
      });
    }

    // Hitung ranking lama vs ranking baru
    const hasilWPLama = hitungWP(motorRows, pangkatLama);
    const hasilWPBaru = hitungWP(motorRows, pangkatBaru);

    const mapRankLama = new Map();
    hasilWPLama.forEach((item, idx) => {
      mapRankLama.set(item.motor.id, { rank: idx + 1, nilaiV: item.nilaiV });
    });

    const maxVBaru = hasilWPBaru[0]?.nilaiV || 1;

    const hasilSensitivitas = hasilWPBaru.map((item, idx) => {
      const rankBaru = idx + 1;
      const dataLama = mapRankLama.get(item.motor.id);
      const rankLama = dataLama ? dataLama.rank : rankBaru;
      const selisih = rankLama - rankBaru; // positif = naik, negatif = turun, 0 = tetap

      let status = 'tetap';
      if (selisih > 0) status = 'naik';
      else if (selisih < 0) status = 'turun';

      return {
        motor: item.motor,
        rankLama,
        rankBaru,
        selisih,
        status, // 'naik' | 'turun' | 'tetap'
        nilaiVAwal: dataLama ? dataLama.nilaiV : 0,
        nilaiVBaru: item.nilaiV,
        persentaseBaru: maxVBaru > 0 ? (item.nilaiV / maxVBaru) * 100 : 0,
      };
    });

    res.json({
      kriteriaTerpilih: kriteriaRows[idxTerpilih],
      kriteria: kriteriaRows.map((k, idx) => ({
        kode: k.kode,
        nama: k.nama,
        bobotLama: bobotLama[idx],
        bobotBaru: bobotBaru[idx],
        terpilih: idx === idxTerpilih,
      })),
      totalBobotBaru: bobotBaru.reduce((a, b) => a + b, 0),
      hasil: hasilSensitivitas,
    });
  } catch (err) {
    console.error('Sensitivitas error:', err);
    res.status(500).json({ error: { kode: 'SERVER_ERROR', pesan: 'Gagal melakukan analisis sensitivitas' } });
  }
});

export default router;
