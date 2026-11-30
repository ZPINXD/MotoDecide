import { useNavigate } from 'react-router-dom';
import { buatSesi, getMetodologi, getRiwayatSesi } from '../api/client.js';
import { useState, useEffect } from 'react';

export default function Beranda() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [metodologiData, setMetodologiData] = useState(null);
  const [riwayat, setRiwayat] = useState([]);

  useEffect(() => {
    getMetodologi()
      .then((data) => setMetodologiData(data))
      .catch(() => {});

    getRiwayatSesi()
      .then((data) => setRiwayat(data.riwayat || []))
      .catch(() => {});
  }, []);

  const mulai = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await buatSesi();
      sessionStorage.setItem('sesi_id', data.sesi_id);
      navigate('/kuesioner');
    } catch (err) {
      setError(err.pesan || 'Gagal membuat sesi kuesioner. Pastikan server backend sedang berjalan.');
    } finally {
      setLoading(false);
    }
  };

  const bukaRiwayat = (item, tujuan = '/hasil') => {
    sessionStorage.setItem('sesi_id', item.id);
    if (item.nama_pengguna) {
      sessionStorage.setItem('nama_pengguna', item.nama_pengguna);
    } else {
      sessionStorage.removeItem('nama_pengguna');
    }
    navigate(tujuan);
  };

  const formatTanggal = (d) => {
    try {
      return new Date(d).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return d;
    }
  };

  const formatTitik = (num) => new Intl.NumberFormat('id-ID').format(num || 0);

  return (
    <div className="page">
      <div className="container">
        {/* HERO SECTION */}
        <div className="hero">
          <h1>MotoDecide</h1>
          <p>
            Bingung memilih motor bekas yang pas untuk kebutuhan dan budget Anda?
            Sistem ini menggunakan metode <strong>AHP</strong> untuk memahami prioritas pribadi Anda dan <strong>Weighted Product (WP)</strong> untuk mencari rekomendasi motor paling cocok secara objektif.
          </p>

          <div className="langkah-grid">
            <div className="langkah-item card">
              <div className="langkah-nomor">1</div>
              <h3>Tentukan Prioritas</h3>
              <p>Jawab perbandingan sederhana kriteria motor idaman Anda dengan metode AHP.</p>
            </div>
            <div className="langkah-item card">
              <div className="langkah-nomor">2</div>
              <h3>Dapatkan Rekomendasi</h3>
              <p>Lihat peringkat motor terbaik dengan filter budget instan berbasis Weighted Product.</p>
            </div>
            <div className="langkah-item card">
              <div className="langkah-nomor">3</div>
              <h3>Telusuri Perhitungan</h3>
              <p>Transparansi penuh 8 tahap perhitungan matematis beserta simulasi analisis sensitivitas.</p>
            </div>
          </div>

          {error && <div className="pesan pesan-error" style={{ marginBottom: 16 }}>{error}</div>}

          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button className="btn btn-primer btn-lg" onClick={mulai} disabled={loading}>
              {loading ? '⏳ Menyiapkan Sesi...' : '🚀 Mulai Cari Rekomendasi Sekarang'}
            </button>
            <button
              className="btn btn-sekunder btn-lg"
              onClick={() => navigate('/katalog')}
            >
              🏍️ Lihat Semua Motor Bekas
            </button>
          </div>
        </div>

        {/* SECTION RIWAYAT PENGISIAN TERAKHIR */}
        {riwayat.length > 0 && (
          <div style={{ marginTop: 48 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
              <div>
                <h2 className="page-judul" style={{ fontSize: 22, marginBottom: 4 }}>
                  🕒 Riwayat Rekomendasi Terakhir
                </h2>
                <p className="page-subjudul" style={{ marginBottom: 0, fontSize: 14 }}>
                  5 sesi pengguna terakhir yang telah selesai. Anda dapat langsung membuka hasilnya tanpa perlu mengisi kuesioner ulang.
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {riwayat.map((item, idx) => {
                const isKonsisten = item.status === 'konsisten';
                const crVal = item.cr != null ? Number(item.cr).toFixed(4) : '-';

                return (
                  <div
                    key={item.id}
                    className="card"
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 16,
                      padding: '16px 20px',
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 240 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4, flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 800, fontSize: 16, color: 'var(--primer)' }}>
                          👤 {item.nama_pengguna || `Pengguna #${idx + 1}`}
                        </span>
                        <span className={`badge ${isKonsisten ? 'badge-sukses' : 'badge-peringatan'}`} style={{ fontSize: 12 }}>
                          {isKonsisten ? `Konsisten (CR: ${crVal})` : `Dilanjutkan (CR: ${crVal})`}
                        </span>
                        <span style={{ fontSize: 13, color: 'var(--teks-sekunder)' }}>
                          • {formatTanggal(item.diperbarui_pada || item.dibuat_pada)}
                        </span>
                      </div>

                      {item.top_motor_merek ? (
                        <div style={{ fontSize: 14, color: 'var(--teks-sekunder)' }}>
                          🏆 Rekomendasi Teratas: <strong style={{ color: 'var(--primer)' }}>{item.top_motor_merek} {item.top_motor_model} ({item.top_motor_tahun})</strong>
                          <span style={{ marginLeft: 8, color: 'var(--aksen)', fontWeight: 700 }}>
                            Rp {formatTitik(item.top_motor_harga)}
                          </span>
                        </div>
                      ) : (
                        <div style={{ fontSize: 13, color: 'var(--teks-sekunder)', fontStyle: 'italic' }}>
                          Sesi preferensi tersimpan
                        </div>
                      )}
                    </div>

                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button
                        onClick={() => bukaRiwayat(item, '/hasil')}
                        className="btn btn-sm btn-primer"
                      >
                        Lihat Hasil ↗
                      </button>
                      <button
                        onClick={() => bukaRiwayat(item, '/tahapan')}
                        className="btn btn-sm btn-sekunder"
                      >
                        Tahapan AHP-WP 📊
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* METODOLOGI & TRANSPARANSI SISTEM SECTION */}
        <div style={{ marginTop: 60 }}>
          <h2 className="page-judul" style={{ textAlign: 'center', marginBottom: 8 }}>
            🧠 Bagaimana Sistem Kami Bekerja?
          </h2>
          <p className="page-subjudul" style={{ textAlign: 'center', maxWidth: 680, margin: '0 auto 32px' }}>
            Transparansi algoritma pengambilan keputusan menggunakan kombinasi metode ilmiah AHP dan Weighted Product.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            <div className="card">
              <h3 className="card-judul">1. Analisis Prioritas Pribadi (AHP)</h3>
              <p style={{ marginBottom: 12 }}>
                Setiap orang memiliki preferensi unik. Ada yang lebih mementingkan harga murah, ada pula yang mengutamakan kelengkapan surat dan kondisi mesin yang prima. Metode <em>Analytical Hierarchy Process</em> (AHP) mengubah perbandingan prioritas Anda menjadi bobot matematis yang presisi dan menguji konsistensi pilihan Anda.
              </p>
            </div>

            <div className="card">
              <h3 className="card-judul">2. Perhitungan Skor Kecocokan Motor (Weighted Product)</h3>
              <p style={{ marginBottom: 12 }}>
                Metode <em>Weighted Product</em> (WP) mengevaluasi seluruh alternatif motor di database dengan memangkatkan nilai atribut motor terhadap bobot preferensi Anda:
              </p>
              <ul style={{ paddingLeft: 20, lineHeight: 1.8 }}>
                <li><strong>Kriteria Cost (Biaya):</strong> Semakin rendah nilainya semakin bagus (contoh: Harga murah dan Kilometer rendah).</li>
                <li><strong>Kriteria Benefit (Keuntungan):</strong> Semakin tinggi nilainya semakin bagus (contoh: Tahun lebih muda, CC lebih besar, dan Skor Kondisi mesin/body/dokumen).</li>
                <li>Hasil akhir dikonversi menjadi <strong>Persentase Kecocokan</strong> untuk mempermudah Anda memilih motor yang paling sesuai.</li>
              </ul>
            </div>

            <div className="card">
              <h3 className="card-judul">📋 7 Kriteria yang Digunakan dalam Penilaian</h3>
              <div style={{ overflowX: 'auto', marginTop: 12 }}>
                <table className="tabel">
                  <thead>
                    <tr>
                      <th>Kode</th>
                      <th>Kriteria</th>
                      <th>Jenis Sifat</th>
                      <th>Keterangan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(metodologiData?.kriteria || [
                      { kode: 'C1', nama: 'Harga', jenis: 'cost' },
                      { kode: 'C2', nama: 'Tahun Produksi', jenis: 'benefit' },
                      { kode: 'C3', nama: 'Kilometer (Jarak Tempuh)', jenis: 'cost' },
                      { kode: 'C4', nama: 'Kapasitas Mesin (CC)', jenis: 'benefit' },
                      { kode: 'C5', nama: 'Kondisi Mesin', jenis: 'benefit' },
                      { kode: 'C6', nama: 'Kondisi Body Motor', jenis: 'benefit' },
                      { kode: 'C7', nama: 'Kelengkapan Dokumen & Pajak', jenis: 'benefit' },
                    ]).map((k) => (
                      <tr key={k.kode}>
                        <td><strong>{k.kode}</strong></td>
                        <td>{k.nama}</td>
                        <td>
                          <span className={`badge ${k.jenis === 'cost' ? 'badge-bahaya' : 'badge-sukses'}`}>
                            {k.jenis.toUpperCase()}
                          </span>
                        </td>
                        <td style={{ fontSize: 14, color: 'var(--teks-sekunder)' }}>
                          {k.jenis === 'cost' ? 'Semakin rendah nilainya, semakin diprioritaskan' : 'Semakin tinggi nilainya, semakin diprioritaskan'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
