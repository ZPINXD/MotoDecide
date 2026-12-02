import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { hitungPeringkat } from '../api/client.js';
import KartuMotor from '../components/KartuMotor.jsx';
import TabelPeringkat from '../components/TabelPeringkat.jsx';
import Stepper from '../components/Stepper.jsx';

export default function Hasil() {
  const navigate = useNavigate();
  const sesiId = sessionStorage.getItem('sesi_id');
  const namaPengguna = sessionStorage.getItem('nama_pengguna');

  const [hasil, setHasil] = useState([]);
  const [totalKandidat, setTotalKandidat] = useState(0);
  const [jumlah, setJumlah] = useState(10);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [viewMode, setViewMode] = useState('kartu'); // 'kartu' | 'tabel'

  // Filter dropdown state
  const [filter, setFilter] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem('filter') || '{}');
    } catch {
      return {};
    }
  });

  const handleFilterChange = (key, value) => {
    const newFilter = { ...filter };
    if (value) {
      newFilter[key] = value;
    } else {
      delete newFilter[key];
    }
    setFilter(newFilter);
    sessionStorage.setItem('filter', JSON.stringify(newFilter));
  };

  const handleResetFilter = () => {
    setFilter({});
    sessionStorage.removeItem('filter');
  };

  useEffect(() => {
    let isMounted = true;

    if (!sesiId) {
      navigate('/kuesioner');
      return;
    }

    const fetchPeringkat = async () => {
      setLoading(true);
      try {
        const data = await hitungPeringkat(sesiId, { ...filter, jumlah });

        if (!isMounted) return;

        const rawHasil = data.hasil || [];
        const maxV = rawHasil[0]?.nilai_v || 1;

        // Gunakan rumus yang sama dengan halaman Tahapan: (V_i / V_maks) × 100%
        const formattedHasil = rawHasil.map((h) => {
          const nilaiPersentase =
            h.persentase_kesesuaian ?? (maxV > 0 ? (h.nilai_v / maxV) * 100 : 0);
          return {
            ...h,
            persentase: nilaiPersentase.toFixed(2),
          };
        });

        setHasil(formattedHasil);
        setTotalKandidat(data.total_kandidat);
        setError(null); // Clear previous error

        // Simpan kontribusi & persentase ke sessionStorage untuk halaman detail
        for (const h of formattedHasil) {
          if (h.kontribusi) {
            sessionStorage.setItem('kontribusi_' + h.motor.id, JSON.stringify(h.kontribusi));
          }
          sessionStorage.setItem('persentase_' + h.motor.id, h.persentase.toString());
        }
      } catch (err) {
        if (!isMounted) return;

        if (err.kode === 'SESI_TIDAK_DITEMUKAN') {
          sessionStorage.clear();
          navigate('/');
          return;
        }
        if (err.kode === 'BELUM_KONSISTEN') {
          navigate('/kuesioner');
          return;
        }
        setError(err.pesan || 'Gagal memuat hasil rekomendasi motor.');
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchPeringkat();

    return () => {
      isMounted = false;
    };
  }, [jumlah, filter, sesiId, navigate]);

  const handleJumlahChange = (e) => {
    const val = parseInt(e.target.value, 10);
    setJumlah(val);
  };

  if (loading && hasil.length === 0) {
    return (
      <div className="page">
        <div className="container">
          <Stepper activeStep={2} />
          <div className="loading">
            <div className="spinner"></div> Menghitung kesesuaian motor dengan preferensi Anda...
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="container">
        <Stepper activeStep={2} />

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h1 className="page-judul" style={{ marginBottom: 4 }}>
              Rekomendasi Motor Bekas Terbaik {namaPengguna ? `untuk ${namaPengguna}` : ''}
            </h1>
            <p className="page-subjudul" style={{ marginBottom: 0 }}>
              Ditemukan {totalKandidat} motor yang sesuai dengan preferensi kuesioner dan kriteria filter Anda
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: 4 }}>
              <button
                className={`btn btn-sm ${viewMode === 'kartu' ? 'btn-primer' : 'btn-sekunder'}`}
                onClick={() => setViewMode('kartu')}
              >
                Kartu
              </button>
              <button
                className={`btn btn-sm ${viewMode === 'tabel' ? 'btn-primer' : 'btn-sekunder'}`}
                onClick={() => setViewMode('tabel')}
              >
                Tabel
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <label className="form-label" style={{ marginBottom: 0, whiteSpace: 'nowrap' }}>Tampilkan:</label>
              <select className="form-select" value={jumlah} onChange={handleJumlahChange} style={{ width: 'auto' }}>
                <option value={5}>5 Motor</option>
                <option value={10}>10 Motor</option>
                <option value={20}>20 Motor</option>
                <option value={30}>30 Motor</option>
                <option value={0}>Semua Motor</option>
              </select>
            </div>
          </div>
        </div>

        {/* PANEL FILTER DROPDOWN INTERAKTIF */}
        <div className="card" style={{ marginBottom: 24, padding: '16px 20px', background: 'var(--putih)', border: '1px solid var(--border-light)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
            <span style={{ fontWeight: 700, fontSize: 15, color: 'var(--primer)', display: 'flex', alignItems: 'center', gap: 6 }}>
              🔍 Filter Spesifikasi Motor
            </span>
            {Object.keys(filter).length > 0 && (
              <button
                onClick={handleResetFilter}
                className="btn btn-sm btn-sekunder"
                style={{ fontSize: 12, padding: '4px 10px' }}
              >
                ↺ Reset Semua Filter
              </button>
            )}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
            <div>
              <label className="form-label" style={{ fontSize: 12, marginBottom: 4, fontWeight: 600 }}>Harga Maksimum:</label>
              <select
                className="form-select"
                value={filter.harga_max || ''}
                onChange={(e) => handleFilterChange('harga_max', e.target.value)}
                style={{ padding: '8px 12px', fontSize: 14 }}
              >
                <option value="">Semua Budget</option>
                <option value="10000000">≤ Rp 10 Juta</option>
                <option value="15000000">≤ Rp 15 Juta</option>
                <option value="20000000">≤ Rp 20 Juta</option>
                <option value="25000000">≤ Rp 25 Juta</option>
                <option value="35000000">≤ Rp 35 Juta</option>
              </select>
            </div>

            <div>
              <label className="form-label" style={{ fontSize: 12, marginBottom: 4, fontWeight: 600 }}>Tahun Minimum:</label>
              <select
                className="form-select"
                value={filter.tahun_min || ''}
                onChange={(e) => handleFilterChange('tahun_min', e.target.value)}
                style={{ padding: '8px 12px', fontSize: 14 }}
              >
                <option value="">Semua Tahun</option>
                <option value="2024">≥ 2024</option>
                <option value="2023">≥ 2023</option>
                <option value="2022">≥ 2022</option>
                <option value="2020">≥ 2020</option>
                <option value="2018">≥ 2018</option>
              </select>
            </div>

            <div>
              <label className="form-label" style={{ fontSize: 12, marginBottom: 4, fontWeight: 600 }}>KM Maksimum:</label>
              <select
                className="form-select"
                value={filter.km_max || ''}
                onChange={(e) => handleFilterChange('km_max', e.target.value)}
                style={{ padding: '8px 12px', fontSize: 14 }}
              >
                <option value="">Semua Jarak Tempuh</option>
                <option value="10000">≤ 10.000 km</option>
                <option value="20000">≤ 20.000 km</option>
                <option value="30000">≤ 30.000 km</option>
                <option value="50000">≤ 50.000 km</option>
              </select>
            </div>

            <div>
              <label className="form-label" style={{ fontSize: 12, marginBottom: 4, fontWeight: 600 }}>Kapasitas Mesin (CC):</label>
              <select
                className="form-select"
                value={filter.cc_max || ''}
                onChange={(e) => handleFilterChange('cc_max', e.target.value)}
                style={{ padding: '8px 12px', fontSize: 14 }}
              >
                <option value="">Semua Kapasitas</option>
                <option value="115">≤ 115 CC</option>
                <option value="125">≤ 125 CC</option>
                <option value="160">≤ 160 CC</option>
                <option value="250">≤ 250 CC</option>
              </select>
            </div>
          </div>
        </div>

        {error && <div className="pesan pesan-error" style={{ marginBottom: 16 }}>{error}</div>}

        {hasil.length === 0 && !loading ? (
          <div className="kosong card">
            <h3>Tidak ada motor yang sesuai</h3>
            <p>Kombinasi filter terlalu ketat. Coba pilih "Semua" pada filter di atas untuk melihat kandidat motor.</p>
            <button className="btn btn-primer" onClick={handleResetFilter} style={{ marginTop: 16 }}>
              ↺ Reset Semua Filter
            </button>
          </div>
        ) : (
          <div>
            {viewMode === 'kartu' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {hasil.map((h) => (
                  <KartuMotor
                    key={h.motor.id}
                    peringkat={h.peringkat}
                    motor={h.motor}
                    persentase={h.persentase}
                  />
                ))}
              </div>
            ) : (
              <TabelPeringkat hasil={hasil} />
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 32, flexWrap: 'wrap', gap: 12 }}>
              <button className="btn btn-primer" onClick={() => navigate('/tahapan')}>
                📊 Lihat Tahapan Perhitungan
              </button>
              <button className="btn btn-sekunder" onClick={() => navigate('/kuesioner')}>
                ↺ Atur Ulang Prioritas
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
