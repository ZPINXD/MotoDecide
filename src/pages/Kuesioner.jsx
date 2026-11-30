import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getPertanyaan, kirimJawaban, lanjutkanSesi } from '../api/client.js';
import SkalaPilihan from '../components/SkalaPilihan.jsx';
import PasanganBermasalah from '../components/PasanganBermasalah.jsx';
import Stepper from '../components/Stepper.jsx';

export default function Kuesioner() {
  const navigate = useNavigate();
  const sesiId = sessionStorage.getItem('sesi_id');

  const [namaPengguna, setNamaPengguna] = useState(sessionStorage.getItem('nama_pengguna') || '');
  const [pertanyaan, setPertanyaan] = useState([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [jawaban, setJawaban] = useState({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  // State untuk penyesuaian prioritas
  const [mode, setMode] = useState('kuesioner'); // 'kuesioner' | 'ulang' | 'tidak_konsisten'
  const [pasanganBermasalah, setPasanganBermasalah] = useState([]);
  const [jawabanUlang, setJawabanUlang] = useState({});

  useEffect(() => {
    if (!sesiId) {
      navigate('/');
      return;
    }
    loadPertanyaan();
  }, []);

  const loadPertanyaan = async () => {
    try {
      const data = await getPertanyaan();
      setPertanyaan(data);
    } catch (err) {
      setError(err.pesan || 'Gagal memuat pertanyaan kuesioner.');
    } finally {
      setLoading(false);
    }
  };

  const handlePilih = (val) => {
    setJawaban({ ...jawaban, [pertanyaan[currentIdx].id]: val });
  };

  const lanjut = () => {
    if (currentIdx < pertanyaan.length - 1) {
      setCurrentIdx(currentIdx + 1);
    }
  };

  const kembali = () => {
    if (currentIdx > 0) {
      setCurrentIdx(currentIdx - 1);
    }
  };

  const kirim = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const nama = namaPengguna.trim() || 'Pengguna';
      sessionStorage.setItem('nama_pengguna', nama);

      const jawabanArr = pertanyaan.map((p) => ({
        pertanyaan_id: p.id,
        arah: jawaban[p.id].arah,
        tingkat: jawaban[p.id].tingkat,
      }));

      const result = await kirimJawaban(sesiId, jawabanArr, nama);

      if (result.status === 'konsisten') {
        sessionStorage.setItem('bobot', JSON.stringify(result.bobot));
        sessionStorage.setItem('cr', result.cr);
        navigate('/hasil');
      } else if (result.status === 'perlu_ulang') {
        setMode('ulang');
        const enriched = result.pasangan_bermasalah.map((p) => {
          const q = pertanyaan.find((pt) => pt.id === p.pertanyaan_id);
          return { ...p, kiri: q?.kiri, kanan: q?.kanan };
        });
        setPasanganBermasalah(enriched);
        setJawabanUlang({});
      } else if (result.status === 'tidak_konsisten') {
        setMode('tidak_konsisten');
      }
    } catch (err) {
      setError(err.pesan || 'Gagal mengirim jawaban.');
    } finally {
      setSubmitting(false);
    }
  };

  const kirimUlang = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const nama = namaPengguna.trim() || 'Pengguna';
      sessionStorage.setItem('nama_pengguna', nama);

      const jawabanArr = pasanganBermasalah.map((p) => ({
        pertanyaan_id: p.pertanyaan_id,
        arah: jawabanUlang[p.pertanyaan_id].arah,
        tingkat: jawabanUlang[p.pertanyaan_id].tingkat,
      }));

      const result = await kirimJawaban(sesiId, jawabanArr, nama);

      if (result.status === 'konsisten') {
        sessionStorage.setItem('bobot', JSON.stringify(result.bobot));
        sessionStorage.setItem('cr', result.cr);
        navigate('/hasil');
      } else if (result.status === 'perlu_ulang') {
        const enriched = result.pasangan_bermasalah.map((p) => {
          const q = pertanyaan.find((pt) => pt.id === p.pertanyaan_id);
          return { ...p, kiri: q?.kiri, kanan: q?.kanan };
        });
        setPasanganBermasalah(enriched);
        setJawabanUlang({});
      } else if (result.status === 'tidak_konsisten') {
        setMode('tidak_konsisten');
      }
    } catch (err) {
      setError(err.pesan || 'Gagal mengirim penyesuaian jawaban.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLanjutkan = async () => {
    setSubmitting(true);
    try {
      const result = await lanjutkanSesi(sesiId);
      sessionStorage.setItem('bobot', JSON.stringify(result.bobot));
      sessionStorage.setItem('cr', result.cr);
      navigate('/hasil');
    } catch (err) {
      setError(err.pesan || 'Gagal melanjutkan.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUlangi = () => {
    setMode('kuesioner');
    setCurrentIdx(0);
    setJawaban({});
    setPasanganBermasalah([]);
    setJawabanUlang({});
  };

  if (loading) {
    return (
      <div className="page">
        <div className="container">
          <Stepper activeStep={1} />
          <div className="loading"><div className="spinner"></div> Memuat pertanyaan kuesioner...</div>
        </div>
      </div>
    );
  }

  if (error && pertanyaan.length === 0) {
    return (
      <div className="page">
        <div className="container">
          <Stepper activeStep={1} />
          <div className="pesan pesan-error">{error}</div>
        </div>
      </div>
    );
  }

  // Mode: Penyesuaian preferensi yang bertolak belakang
  if (mode === 'ulang') {
    const semuaTerisi = pasanganBermasalah.every((p) => jawabanUlang[p.pertanyaan_id]);

    return (
      <div className="page">
        <div className="container">
          <Stepper activeStep={1} />
          <h1 className="page-judul">
            Penyesuaian Preferensi ({pasanganBermasalah.length} Perbandingan Perlu Disesuaikan)
          </h1>
          <p className="page-subjudul">
            Sistem mendeteksi {pasanganBermasalah.length} perbandingan yang saling bertolak belakang. Silakan sesuaikan kembali pilihan Anda hingga seluruh perbandingan konsisten.
          </p>

          {error && <div className="pesan pesan-error" style={{ marginBottom: 16 }}>{error}</div>}

          <PasanganBermasalah
            pasangan={pasanganBermasalah}
            jawaban={jawabanUlang}
            onChange={(id, val) => setJawabanUlang({ ...jawabanUlang, [id]: val })}
          />

          <div style={{ textAlign: 'center', marginTop: 24, display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              className="btn btn-primer btn-lg"
              disabled={!semuaTerisi || submitting}
              onClick={kirimUlang}
              style={{ minWidth: 260 }}
            >
              {submitting ? '⏳ Memeriksa...' : '📤 Simpan & Cek Konsistensi'}
            </button>
            <button
              type="button"
              className="btn btn-sekunder btn-lg"
              disabled={submitting}
              onClick={handleUlangi}
              style={{ minWidth: 220 }}
            >
              ↺ Ulangi dari Awal
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Mode: Kuesioner normal
  const p = pertanyaan[currentIdx];
  const sudahDipilih = jawaban[p?.id] != null;
  const semuaTerisi = pertanyaan.every((pt) => jawaban[pt.id] != null);
  const isLast = currentIdx === pertanyaan.length - 1;

  return (
    <div className="page">
      <div className="container">
        <Stepper activeStep={1} />

        <h1 className="page-judul">Kuesioner Preferensi Motor</h1>
        <p className="page-subjudul">Pilih mana yang lebih Anda utamakan di antara dua kriteria berikut</p>

        {/* INPUT NAMA PENGGUNA */}
        <div className="card" style={{ marginBottom: 20, padding: '14px 20px', display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap', border: '1px solid var(--border)' }}>
          <label style={{ fontWeight: 700, fontSize: 14, color: 'var(--primer)', whiteSpace: 'nowrap' }}>
            👤 Nama Lengkap / Panggilan:
          </label>
          <input
            type="text"
            className="form-input"
            value={namaPengguna}
            onChange={(e) => {
              setNamaPengguna(e.target.value);
              sessionStorage.setItem('nama_pengguna', e.target.value);
            }}
            placeholder="Masukkan nama Anda (misal: Budi Santoso)"
            style={{ flex: 1, minWidth: 220, padding: '8px 12px', borderRadius: 'var(--radius)', border: '1px solid var(--border)' }}
          />
        </div>

        <div className="progress">
          <div className="progress-bar">
            <div className="progress-fill" style={{ width: `${((currentIdx + 1) / pertanyaan.length) * 100}%` }}></div>
          </div>
          <span className="progress-teks">Pertanyaan {currentIdx + 1} dari {pertanyaan.length}</span>
        </div>

        {error && <div className="pesan pesan-error" style={{ marginBottom: 16 }}>{error}</div>}

        <div className="card" style={{ marginBottom: 24 }}>
          <p style={{ fontSize: 18, fontWeight: 600, marginBottom: 20, textAlign: 'center' }}>
            {p.teks}
          </p>

          <SkalaPilihan
            kiri={p.kiri}
            kanan={p.kanan}
            value={jawaban[p.id] || null}
            onChange={handlePilih}
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
          <button className="btn btn-sekunder" onClick={kembali} disabled={currentIdx === 0}>
            ← Sebelumnya
          </button>

          {isLast ? (
            <button
              className="btn btn-primer"
              disabled={!semuaTerisi || submitting}
              onClick={kirim}
            >
              {submitting ? '⏳ Menganalisis...' : '📤 Selesai & Lihat Rekomendasi Motor'}
            </button>
          ) : (
            <button className="btn btn-primer" onClick={lanjut} disabled={!sudahDipilih}>
              Selanjutnya →
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
