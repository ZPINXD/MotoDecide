import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getTahapanPerhitungan, hitungSensitivitas } from '../api/client.js';

export default function TahapanPerhitungan() {
  const navigate = useNavigate();
  const sesiId = sessionStorage.getItem('sesi_id');

  const [dataTahap, setDataTahap] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // State untuk Tahap 8 (Analisis Sensitivitas)
  const [kriteriaTerpilih, setKriteriaTerpilih] = useState('C1');
  const [bobotInput, setBobotInput] = useState('0.40');
  const [hasilSensitivitas, setHasilSensitivitas] = useState(null);
  const [loadingSensitivitas, setLoadingSensitivitas] = useState(false);
  const [errorSensitivitas, setErrorSensitivitas] = useState(null);

  useEffect(() => {
    if (!sesiId) {
      navigate('/kuesioner');
      return;
    }

    const fetchData = async () => {
      setLoading(true);
      try {
        const filter = JSON.parse(sessionStorage.getItem('filter') || '{}');
        const res = await getTahapanPerhitungan(sesiId, filter);
        setDataTahap(res);

        // Set initial selected weight for sensitivity
        if (res.tahap4?.kriteria?.length > 0) {
          const firstKrit = res.tahap4.kriteria[0];
          setKriteriaTerpilih(firstKrit.kode);
          setBobotInput(Number(firstKrit.bobot.toFixed(4)).toString());
        }
      } catch (err) {
        if (err.kode === 'BELUM_KONSISTEN') {
          navigate('/kuesioner');
          return;
        }
        setError(err.pesan || 'Gagal memuat data tahapan perhitungan.');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [sesiId, navigate]);

  // Handler Analisis Sensitivitas
  const handleJalankanSensitivitas = async () => {
    if (!dataTahap) return;
    const nilaiBobot = parseFloat(String(bobotInput).replace(',', '.'));
    if (isNaN(nilaiBobot) || nilaiBobot <= 0 || nilaiBobot >= 1) {
      setErrorSensitivitas('Bobot baru harus berupa angka lebih dari 0 dan kurang dari 1 (contoh: 0.074).');
      return;
    }

    setLoadingSensitivitas(true);
    setErrorSensitivitas(null);
    try {
      const filter = JSON.parse(sessionStorage.getItem('filter') || '{}');
      const res = await hitungSensitivitas(sesiId, {
        kriteria_kode: kriteriaTerpilih,
        bobot_baru: nilaiBobot,
        ...filter,
      });
      setHasilSensitivitas(res);
    } catch (err) {
      setErrorSensitivitas(err.pesan || 'Gagal menjalankan analisis sensitivitas.');
    } finally {
      setLoadingSensitivitas(false);
    }
  };

  // Format Helper
  const fmt6 = (num) => (num != null ? Number(num).toFixed(6) : '0.000000');
  const fmtTitik = (num) => new Intl.NumberFormat('id-ID').format(num || 0);

  if (loading) {
    return (
      <div className="page">
        <div className="container">
          <div className="loading">
            <div className="spinner"></div> Memuat tahapan perhitungan AHP & WP...
          </div>
        </div>
      </div>
    );
  }

  if (error || !dataTahap) {
    return (
      <div className="page">
        <div className="container">
          <div className="pesan pesan-error">{error || 'Data tahapan perhitungan tidak tersedia.'}</div>
          <button className="btn btn-sekunder" onClick={() => navigate('/hasil')} style={{ marginTop: 16 }}>
            ← Kembali ke Hasil
          </button>
        </div>
      </div>
    );
  }

  const { tahap1, tahap2, tahap3, tahap4, tahap5, tahap6 } = dataTahap;
  const kriteriaList = tahap1.kriteria;

  return (
    <div className="page">
      <div className="container">
        {/* Header Halaman */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 28, flexWrap: 'wrap', gap: 16 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
              <button onClick={() => navigate('/hasil')} className="btn btn-sm btn-sekunder">
                ← Kembali ke Hasil
              </button>
              <span className="badge badge-info">Dokumentasi & Verifikasi UAS</span>
            </div>
            <h1 className="page-judul" style={{ marginBottom: 4 }}>Tahapan Perhitungan Keputusan</h1>
            <p className="page-subjudul" style={{ marginBottom: 0 }}>
              Transparansi perhitungan matematis metode Analytical Hierarchy Process (AHP) dan Weighted Product (WP).
            </p>
          </div>
        </div>

        {/* TAHAP 1 */}
        <section className="tahap-section card">
          <div className="tahap-header">
            <h2 className="tahap-title">
              <span>Tahap 1: Matriks Perbandingan Berpasangan (7 × 7)</span>
            </h2>
            <p className="tahap-desc">
              Matriks perbandingan berpasangan dibentuk berdasarkan 21 jawaban preferensi pengguna, dengan nilai kebalikan ditampilkan sebagai pecahan.
            </p>
          </div>

          <div className="table-responsive">
            <table className="tabel">
              <thead>
                <tr>
                  <th>Kriteria</th>
                  {kriteriaList.map((k) => (
                    <th key={k.id} style={{ textAlign: 'center', minWidth: 70 }}>
                      {k.kode}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {kriteriaList.map((rowK, i) => (
                  <tr key={rowK.id}>
                    <td style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                      {rowK.kode} - {rowK.nama}
                    </td>
                    {tahap1.detailMatriks[i].map((cell, j) => {
                      let cellClass = 'cell-diagonal';
                      if (cell.tipe === 'input') cellClass = 'cell-input';
                      else if (cell.tipe === 'kebalikan') cellClass = 'cell-kebalikan';

                      return (
                        <td key={j} className={cellClass} title={`Nilai: ${cell.nilai.toFixed(4)}`}>
                          {cell.teks}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 13, color: 'var(--teks-sekunder)', marginTop: 8 }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 14, height: 14, background: '#eff6ff', border: '1px solid #bfdbfe', display: 'inline-block', borderRadius: 3 }}></span>
              <strong>Biru:</strong> Jawaban langsung dari pengguna
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 14, height: 14, background: '#fefce8', border: '1px solid #fef08a', display: 'inline-block', borderRadius: 3 }}></span>
              <strong>Kuning:</strong> Nilai kebalikan (resiprokal / pecahan)
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 14, height: 14, background: '#f8fafc', border: '1px solid #e2e8f0', display: 'inline-block', borderRadius: 3 }}></span>
              <strong>Abu-abu:</strong> Diagonal utama (nilai = 1)
            </span>
          </div>
        </section>

        {/* TAHAP 2 */}
        <section className="tahap-section card">
          <div className="tahap-header">
            <h2 className="tahap-title">
              <span>Tahap 2: Normalisasi Matriks & Bobot Prioritas (w_i)</span>
            </h2>
            <p className="tahap-desc">
              Setiap nilai matriks dibagi dengan jumlah kolomnya, kemudian bobot prioritas dihitung dari nilai rata-rata tiap baris.
            </p>
          </div>

          <div className="table-responsive">
            <table className="tabel">
              <thead>
                <tr>
                  <th>Kriteria</th>
                  {kriteriaList.map((k) => (
                    <th key={k.id} style={{ textAlign: 'right', minWidth: 85 }}>{k.kode}</th>
                  ))}
                  <th style={{ textAlign: 'right', background: 'var(--aksen)', color: 'var(--putih)', minWidth: 110 }}>
                    Bobot (w_i)
                  </th>
                </tr>
              </thead>
              <tbody>
                {kriteriaList.map((k, i) => (
                  <tr key={k.id}>
                    <td style={{ fontWeight: 600 }}>{k.kode} - {k.nama}</td>
                    {tahap2.norm[i].map((val, j) => (
                      <td key={j} style={{ textAlign: 'right', fontFamily: 'var(--mono)', fontSize: 13 }}>
                        {fmt6(val)}
                      </td>
                    ))}
                    <td style={{ textAlign: 'right', fontWeight: 800, color: 'var(--aksen)', fontFamily: 'var(--mono)', fontSize: 13, background: 'rgba(24, 188, 156, 0.05)' }}>
                      {fmt6(tahap2.bobot[i])}
                    </td>
                  </tr>
                ))}
                <tr style={{ background: '#f8fafc', fontWeight: 700 }}>
                  <td>Jumlah Kolom</td>
                  {tahap2.colSum.map((sum, j) => (
                    <td key={j} style={{ textAlign: 'right', fontFamily: 'var(--mono)', fontSize: 13, color: 'var(--primer)' }}>
                      {fmt6(sum)}
                    </td>
                  ))}
                  <td style={{ textAlign: 'right', fontFamily: 'var(--mono)', fontSize: 13, color: 'var(--aksen)' }}>
                    Total = {fmt6(tahap2.totalBobot)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* TAHAP 3 */}
        <section className="tahap-section card">
          <div className="tahap-header">
            <h2 className="tahap-title">
              <span>Tahap 3: Pengujian Rasio Konsistensi (Consistency Ratio - CR)</span>
            </h2>
            <p className="tahap-desc">
              Pengujian konsistensi dilakukan dengan menghitung Weighted Sum Vector (WS), Consistency Vector (CV), λmaks, CI, dan CR terhadap Random Index RI = 1,32.
            </p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(300px, 1.4fr) minmax(260px, 1fr)', gap: 24, alignItems: 'start' }}>
            <div className="table-responsive" style={{ marginBottom: 0 }}>
              <table className="tabel">
                <thead>
                  <tr>
                    <th>Kriteria</th>
                    <th style={{ textAlign: 'right' }}>Bobot (w_i)</th>
                    <th style={{ textAlign: 'right' }}>WS Vector (A × w)</th>
                    <th style={{ textAlign: 'right' }}>CV (WS / w)</th>
                  </tr>
                </thead>
                <tbody>
                  {kriteriaList.map((k, i) => (
                    <tr key={k.id}>
                      <td style={{ fontWeight: 600 }}>{k.kode} - {k.nama}</td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--mono)' }}>{fmt6(tahap2.bobot[i])}</td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--mono)' }}>{fmt6(tahap3.ws[i])}</td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--mono)', fontWeight: 700 }}>{fmt6(tahap3.cv[i])}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ background: '#f8fafc', border: '1px solid var(--border-light)', borderRadius: 'var(--radius)', padding: 20 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 14, color: 'var(--primer)' }}>
                Hasil Parameter Uji Konsistensi
              </h3>
              <dl className="detail-attr" style={{ gridTemplateColumns: '130px 1fr', rowGap: 12 }}>
                <dt>λmaks (Rata-rata CV)</dt>
                <dd style={{ fontFamily: 'var(--mono)', fontWeight: 700 }}>{fmt6(tahap3.lambdaMaks)}</dd>

                <dt>Ukuran Matriks (n)</dt>
                <dd style={{ fontFamily: 'var(--mono)' }}>7 kriteria</dd>

                <dt>CI = (λmaks - 7) / 6</dt>
                <dd style={{ fontFamily: 'var(--mono)', fontWeight: 700 }}>{fmt6(tahap3.ci)}</dd>

                <dt>RI (Saaty, n=7)</dt>
                <dd style={{ fontFamily: 'var(--mono)' }}>{fmt6(tahap3.ri)}</dd>

                <dt>CR = CI / RI</dt>
                <dd style={{ fontFamily: 'var(--mono)', fontWeight: 800, fontSize: 17, color: tahap3.konsisten ? 'var(--sukses)' : 'var(--peringatan)' }}>
                  {fmt6(tahap3.cr)}
                </dd>

                <dt>Status Konsistensi</dt>
                <dd>
                  {tahap3.konsisten ? (
                    <span className="badge badge-sukses">KONSISTEN (CR ≤ 0,10)</span>
                  ) : (
                    <span className="badge badge-peringatan">TIDAK KONSISTEN (Dilanjutkan)</span>
                  )}
                </dd>
              </dl>
            </div>
          </div>
        </section>

        {/* TAHAP 4 */}
        <section className="tahap-section card">
          <div className="tahap-header">
            <h2 className="tahap-title">
              <span>Tahap 4: Penentuan Jenis Kriteria & Pangkat Bobot (WP)</span>
            </h2>
            <p className="tahap-desc">
              Kriteria berjenis Cost (Harga, Kilometer) bernilai pangkat negatif (-w), sedangkan kriteria Benefit bernilai pangkat positif (+w).
            </p>
          </div>

          <div className="table-responsive">
            <table className="tabel">
              <thead>
                <tr>
                  <th>Kode</th>
                  <th>Nama Kriteria</th>
                  <th>Kolom Motor</th>
                  <th>Jenis Kriteria</th>
                  <th style={{ textAlign: 'right' }}>Bobot AHP (w_j)</th>
                  <th style={{ textAlign: 'right' }}>Pangkat Bobot (p_j)</th>
                </tr>
              </thead>
              <tbody>
                {tahap4.kriteria.map((k) => (
                  <tr key={k.id}>
                    <td style={{ fontWeight: 700 }}>{k.kode}</td>
                    <td>{k.nama}</td>
                    <td style={{ fontFamily: 'var(--mono)', fontSize: 13, color: 'var(--teks-sekunder)' }}>{k.kolom_motor}</td>
                    <td>
                      <span className={`badge ${k.jenis === 'cost' ? 'badge-bahaya' : 'badge-sukses'}`}>
                        {k.jenis.toUpperCase()}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--mono)' }}>{fmt6(k.bobot)}</td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--mono)', fontWeight: 800, color: k.pangkat < 0 ? 'var(--bahaya)' : 'var(--sukses)' }}>
                      {fmt6(k.pangkat)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* TAHAP 5 */}
        <section className="tahap-section card">
          <div className="tahap-header">
            <h2 className="tahap-title">
              <span>Tahap 5: Nilai Kriteria Motor, Vektor S (S_i), dan Vektor V (V_i)</span>
            </h2>
            <p className="tahap-desc">
              Nilai S_i dihitung dari perkalian seluruh nilai kriteria yang telah dipangkatkan (dihitung dalam bentuk logaritma di backend untuk mencegah overflow), lalu dinormalisasi menjadi V_i = S_i / ΣS.
            </p>
          </div>

          <div className="table-responsive">
            <table className="tabel">
              <thead>
                <tr>
                  <th>No</th>
                  <th>Motor</th>
                  <th style={{ textAlign: 'right' }}>Harga (Rp)</th>
                  <th style={{ textAlign: 'right' }}>Tahun</th>
                  <th style={{ textAlign: 'right' }}>KM</th>
                  <th style={{ textAlign: 'right' }}>CC</th>
                  <th style={{ textAlign: 'center' }}>Mesin</th>
                  <th style={{ textAlign: 'center' }}>Body</th>
                  <th style={{ textAlign: 'center' }}>Dokumen</th>
                  <th style={{ textAlign: 'right', background: '#f1f5f9', color: 'var(--primer)', fontWeight: 800 }}>Nilai S_i</th>
                  <th style={{ textAlign: 'right', background: 'var(--primer)', color: 'var(--putih)', fontWeight: 800 }}>Nilai V_i</th>
                </tr>
              </thead>
              <tbody>
                {tahap5.motor.map((m, idx) => (
                  <tr key={m.motor.id}>
                    <td>{idx + 1}</td>
                    <td style={{ fontWeight: 600 }}>{m.motor.merek} {m.motor.model}</td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--mono)', fontSize: 13 }}>{fmtTitik(m.motor.harga)}</td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--mono)', fontSize: 13 }}>{m.motor.tahun}</td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--mono)', fontSize: 13 }}>{fmtTitik(m.motor.km)}</td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--mono)', fontSize: 13 }}>{m.motor.cc}</td>
                    <td style={{ textAlign: 'center' }}>{m.motor.skor_mesin}</td>
                    <td style={{ textAlign: 'center' }}>{m.motor.skor_body}</td>
                    <td style={{ textAlign: 'center' }}>{m.motor.skor_dokumen}</td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--mono)', fontSize: 13, background: '#f8fafc' }}>
                      {fmt6(m.nilaiS)}
                    </td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--mono)', fontSize: 13, fontWeight: 800, color: 'var(--primer)', background: '#eff6ff' }}>
                      {fmt6(m.nilaiV)}
                    </td>
                  </tr>
                ))}
                <tr style={{ background: '#f8fafc', fontWeight: 700 }}>
                  <td colSpan={9} style={{ textAlign: 'right' }}>Total Jumlah S (Σ S_i):</td>
                  <td style={{ textAlign: 'right', fontFamily: 'var(--mono)', fontSize: 13, color: 'var(--primer)' }}>
                    {fmt6(tahap5.sumS)}
                  </td>
                  <td style={{ textAlign: 'right', fontFamily: 'var(--mono)', fontSize: 13, color: 'var(--primer)' }}>
                    1.000000
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* TAHAP 6 */}
        <section className="tahap-section card">
          <div className="tahap-header">
            <h2 className="tahap-title">
              <span>Tahap 6: Peringkat Rekomendasi & Persentase Kesesuaian</span>
            </h2>
            <p className="tahap-desc">
              Peringkat motor ditentukan berdasarkan nilai preferensi V_i terbesar ke terkecil, dengan rumus persentase kesesuaian:
            </p>
          </div>

          <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 'var(--radius)', padding: '12px 18px', marginBottom: 20 }}>
            <span style={{ fontSize: 15, fontWeight: 700, color: '#1e40af', fontFamily: 'var(--mono)' }}>
              Persentase Kesesuaian = (V_i / V_maks) × 100%
            </span>
            <span style={{ fontSize: 13, color: '#3b82f6', marginLeft: 16 }}>
              (dengan V_maks = {fmt6(tahap6.maxV)})
            </span>
          </div>

          <div className="table-responsive">
            <table className="tabel">
              <thead>
                <tr>
                  <th style={{ width: 60, textAlign: 'center' }}>Rank</th>
                  <th>Motor</th>
                  <th>Tahun</th>
                  <th style={{ textAlign: 'right' }}>Harga</th>
                  <th style={{ textAlign: 'right' }}>Nilai V_i</th>
                  <th style={{ textAlign: 'right' }}>Persentase Kesesuaian</th>
                  <th style={{ textAlign: 'center' }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {tahap6.peringkat.map((p) => (
                  <tr key={p.motor.id}>
                    <td style={{ textAlign: 'center' }}>
                      <span className={`motor-peringkat ${p.peringkat <= 3 ? 'top-3' : ''}`} style={{ width: 32, height: 32, fontSize: 13, margin: '0 auto' }}>
                        #{p.peringkat}
                      </span>
                    </td>
                    <td style={{ fontWeight: 700 }}>{p.motor.merek} {p.motor.model}</td>
                    <td>{p.motor.tahun}</td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--mono)' }}>Rp {fmtTitik(p.motor.harga)}</td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--mono)', fontWeight: 700 }}>{fmt6(p.nilaiV)}</td>
                    <td style={{ textAlign: 'right', fontWeight: 800, color: 'var(--aksen)' }}>
                      {p.persentaseKesesuaian.toFixed(2)}%
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <button
                        onClick={() => navigate(`/motor/${p.motor.id}`)}
                        className="btn btn-sm btn-sekunder"
                      >
                        Detail
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* TAHAP 7 */}
        <section className="tahap-section card">
          <div className="tahap-header">
            <h2 className="tahap-title">
              <span>Tahap 7: Kontribusi Kriteria Per Motor</span>
            </h2>
            <p className="tahap-desc">
              Kontribusi setiap kriteria terhadap keputusan akhir motor dihitung secara spesifik menggunakan formula pangkat dan logaritma natural:
            </p>
          </div>

          <div style={{ background: '#f8fafc', border: '1px solid var(--border-light)', borderRadius: 'var(--radius)', padding: 18 }}>
            <div style={{ fontFamily: 'var(--mono)', fontSize: 15, fontWeight: 700, color: 'var(--primer)', marginBottom: 8 }}>
              Kontribusi_ij = pangkat_j × (ln(nilai_ij) − rata_rata_ln_j)
            </div>
            <p style={{ fontSize: 14, color: 'var(--teks-sekunder)', marginBottom: 0, lineHeight: 1.6 }}>
              Formula ini mengukur keunggulan atau kelemahan relatif tiap kriteria terhadap rata-rata kandidat (bebas satuan). Nilai positif (hijau) berarti kriteria tersebut mendorong peringkat motor naik dibanding rata-rata, sedangkan nilai negatif (merah) menahannya turun. Visualisasi diagram batang kontribusi per kriteria dapat dilihat di halaman <strong>Detail Motor</strong>.
            </p>
          </div>
        </section>

        {/* TAHAP 8 */}
        <section className="tahap-section card" style={{ border: '2px solid var(--aksen)' }}>
          <div className="tahap-header">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
              <h2 className="tahap-title" style={{ color: 'var(--primer)' }}>
                <span>Tahap 8: Analisis Sensitivitas Bobot Kriteria (Wajib UAS)</span>
              </h2>
              <span className="badge badge-sukses">Simulasi Interaktif</span>
            </div>
            <p className="tahap-desc">
              Pilih satu kriteria untuk diubah bobotnya. Bobot kriteria lainnya akan diskalakan secara proporsional sesuai rumus w_baru = w_lama × (1 - w_baru_pilih) / (1 - w_lama_pilih) sehingga total bobot tetap 1.
            </p>
          </div>

          {/* Controls Interaktif */}
          <div style={{ background: '#f8fafc', padding: 20, borderRadius: 'var(--radius)', border: '1px solid var(--border-light)', marginBottom: 24 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 20, alignItems: 'flex-end' }}>
              <div>
                <label className="form-label" style={{ fontWeight: 700 }}>Pilih Kriteria yang Diuji:</label>
                <select
                  className="form-select"
                  value={kriteriaTerpilih}
                  onChange={(e) => {
                    const kode = e.target.value;
                    setKriteriaTerpilih(kode);
                    const k = tahap4.kriteria.find((item) => item.kode === kode);
                    if (k) setBobotInput(Number(k.bobot.toFixed(4)).toString());
                  }}
                >
                  {tahap4.kriteria.map((k) => (
                    <option key={k.kode} value={k.kode}>
                      {k.kode} - {k.nama} (Bobot Awal: {fmt6(k.bobot)})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="input-bobot-baru" className="form-label" style={{ fontWeight: 700 }}>
                  Bobot Baru:
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 42 }}>
                  <input
                    type="range"
                    min="0.01"
                    max="0.99"
                    step="0.001"
                    value={(() => {
                      const num = parseFloat(String(bobotInput).replace(',', '.'));
                      if (isNaN(num)) return 0.01;
                      return Math.min(0.99, Math.max(0.01, num));
                    })()}
                    onChange={(e) => setBobotInput(e.target.value)}
                    style={{ flex: 1, minWidth: 0, accentColor: 'var(--aksen)' }}
                  />
                  <input
                    id="input-bobot-baru"
                    type="text"
                    inputMode="decimal"
                    className="form-input"
                    value={bobotInput}
                    onChange={(e) => {
                      const val = e.target.value.replace(',', '.');
                      if (/^\d*\.?\d*$/.test(val)) {
                        setBobotInput(val);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleJalankanSensitivitas();
                    }}
                    placeholder="0.074"
                    aria-label="Input nilai bobot baru"
                    style={{
                      width: 82,
                      flexShrink: 0,
                      padding: '6px 8px',
                      textAlign: 'center',
                      fontSize: 14,
                      fontWeight: 800,
                      color: 'var(--aksen)',
                      fontFamily: 'var(--mono)',
                    }}
                  />
                </div>
              </div>

              <div>
                <button
                  onClick={handleJalankanSensitivitas}
                  disabled={loadingSensitivitas}
                  className="btn btn-primer"
                  style={{ width: '100%' }}
                >
                  {loadingSensitivitas ? 'Menghitung...' : '⚡ Hitung Ulang Peringkat'}
                </button>
              </div>
            </div>

            {errorSensitivitas && (
              <div className="pesan pesan-error" style={{ marginTop: 16 }}>
                {errorSensitivitas}
              </div>
            )}
          </div>

          {/* Hasil Sensitivitas */}
          {hasilSensitivitas && (
            <div>
              <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 12, color: 'var(--primer)' }}>
                1. Perbandingan Bobot Hasil Penskalaan Proporsional (Total = {fmt6(hasilSensitivitas.totalBobotBaru)})
              </h3>
              <div className="table-responsive">
                <table className="tabel">
                  <thead>
                    <tr>
                      <th>Kriteria</th>
                      <th style={{ textAlign: 'right' }}>Bobot Semula</th>
                      <th style={{ textAlign: 'right' }}>Bobot Baru</th>
                      <th style={{ textAlign: 'right' }}>Perubahan</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hasilSensitivitas.kriteria.map((k) => {
                      const selisihBobot = k.bobotBaru - k.bobotLama;
                      return (
                        <tr key={k.kode} style={k.terpilih ? { background: '#eff6ff', fontWeight: 700 } : {}}>
                          <td>
                            {k.kode} - {k.nama} {k.terpilih && '(Dipilih Pengguna)'}
                          </td>
                          <td style={{ textAlign: 'right', fontFamily: 'var(--mono)' }}>{fmt6(k.bobotLama)}</td>
                          <td style={{ textAlign: 'right', fontFamily: 'var(--mono)', fontWeight: 700, color: k.terpilih ? '#1d4ed8' : 'var(--teks)' }}>
                            {fmt6(k.bobotBaru)}
                          </td>
                          <td style={{ textAlign: 'right', fontFamily: 'var(--mono)' }}>
                            {selisihBobot > 0 ? `+${fmt6(selisihBobot)}` : fmt6(selisihBobot)}
                          </td>
                          <td>
                            {k.terpilih ? (
                              <span className="badge badge-info">Kriteria Terpilih</span>
                            ) : (
                              <span className="badge badge-sekunder">Terskalakan Proporsional</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <h3 style={{ fontSize: 16, fontWeight: 700, marginTop: 24, marginBottom: 12, color: 'var(--primer)' }}>
                2. Pergerakan Posisi Peringkat Motor (Sensitivitas)
              </h3>
              <div className="table-responsive">
                <table className="tabel">
                  <thead>
                    <tr>
                      <th style={{ width: 100 }}>Rank Baru</th>
                      <th>Motor</th>
                      <th style={{ textAlign: 'center' }}>Rank Semula</th>
                      <th style={{ textAlign: 'center' }}>Perubahan</th>
                      <th style={{ textAlign: 'right' }}>Nilai V Semula</th>
                      <th style={{ textAlign: 'right' }}>Nilai V Baru</th>
                      <th style={{ textAlign: 'right' }}>Kesesuaian Baru</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hasilSensitivitas.hasil.map((h) => {
                      let badge = <span className="badge-tetap">TETAP (=)</span>;
                      if (h.status === 'naik') {
                        badge = <span className="badge-naik">NAIK (+{h.selisih}) ▲</span>;
                      } else if (h.status === 'turun') {
                        badge = <span className="badge-turun">TURUN ({h.selisih}) ▼</span>;
                      }

                      return (
                        <tr key={h.motor.id}>
                          <td>
                            <span className={`motor-peringkat ${h.rankBaru <= 3 ? 'top-3' : ''}`} style={{ width: 30, height: 30, fontSize: 13 }}>
                              #{h.rankBaru}
                            </span>
                          </td>
                          <td style={{ fontWeight: 700 }}>{h.motor.merek} {h.motor.model} ({h.motor.tahun})</td>
                          <td style={{ textAlign: 'center', fontFamily: 'var(--mono)' }}>#{h.rankLama}</td>
                          <td style={{ textAlign: 'center' }}>{badge}</td>
                          <td style={{ textAlign: 'right', fontFamily: 'var(--mono)', color: 'var(--teks-sekunder)' }}>{fmt6(h.nilaiVAwal)}</td>
                          <td style={{ textAlign: 'right', fontFamily: 'var(--mono)', fontWeight: 700, color: 'var(--primer)' }}>{fmt6(h.nilaiVBaru)}</td>
                          <td style={{ textAlign: 'right', fontWeight: 800, color: 'var(--aksen)' }}>
                            {h.persentaseBaru.toFixed(2)}%
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div style={{ marginTop: 12, fontSize: 13, color: 'var(--teks-sekunder)', fontStyle: 'italic' }}>
                * Catatan: Bobot yang tersimpan dalam profil sesi Anda di database tidak berubah. Perhitungan ini murni simulasi analisis sensitivitas.
              </div>
            </div>
          )}
        </section>

        {/* Tombol Navigasi Bawah */}
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 32 }}>
          <button onClick={() => navigate('/hasil')} className="btn btn-primer">
            ← Kembali ke Rekomendasi Hasil
          </button>
          <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="btn btn-sekunder">
            ↑ Ke Atas Halaman
          </button>
        </div>
      </div>
    </div>
  );
}
