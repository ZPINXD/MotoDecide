import SkalaPilihan from './SkalaPilihan.jsx';

/**
 * PasanganBermasalah — tampilkan pertanyaan yang perlu dijawab ulang dengan petunjuk cerdas
 * Props:
 *   pasangan: array of { pertanyaan_id, teks, jawaban_saat_ini, kiri, kanan, saran }
 *   jawaban: object { [pertanyaan_id]: { arah, tingkat } }
 *   onChange: (pertanyaan_id, val) => void
 */
export default function PasanganBermasalah({ pasangan, jawaban, onChange }) {
  const getTeksSaran = (p) => {
    if (!p.saran) return null;
    const { arah, tingkat } = p.saran;
    if (arah === 'sama' || tingkat === 1) {
      return (
        <span>
          Pilihan yang logis: <strong>Sama Penting (Skala 1)</strong> karena prioritas kedua kriteria relatif seimbang dari jawaban Anda yang lain.
        </span>
      );
    }
    const namaKriteria = arah === 'kiri' ? (p.kiri?.nama || 'Kiri') : (p.kanan?.nama || 'Kanan');
    return (
      <span>
        Agar konsisten, condongkan pilihan ke arah{' '}
        <strong style={{ color: arah === 'kiri' ? 'var(--aksen-kiri)' : 'var(--aksen-kanan)' }}>
          {namaKriteria}
        </strong>{' '}
        (disarankan tingkat <strong>{tingkat}</strong>).
      </span>
    );
  };

  return (
    <div>
      <div className="pesan pesan-peringatan" style={{ marginBottom: 20 }}>
        <strong>⚠️ Terdeteksi Pilihan yang Bertolak Belakang</strong>
        <p style={{ fontSize: 14, marginTop: 4, marginBottom: 0 }}>
          Sistem menemukan beberapa perbandingan yang kontradiktif. Silakan gunakan petunjuk logis di bawah untuk mempertimbangkan kembali dan menyesuaikan pilihan perbandingan Anda.
        </p>
      </div>

      {pasangan.map((p, idx) => {
        const saran = p.saran;

        return (
          <div key={p.pertanyaan_id} className="card" style={{ marginBottom: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
              <p style={{ fontWeight: 700, fontSize: 16, color: 'var(--primer)', margin: 0 }}>
                {idx + 1}. {p.teks}
              </p>
              {p.jawaban_saat_ini && (
                <span className="badge badge-peringatan" style={{ flexShrink: 0, marginLeft: 12 }}>
                  Pilihan sebelumnya:{' '}
                  {p.jawaban_saat_ini.arah === 'sama'
                    ? 'Sama Penting'
                    : `${p.jawaban_saat_ini.arah === 'kiri' ? p.kiri?.nama || 'Kiri' : p.kanan?.nama || 'Kanan'} (${p.jawaban_saat_ini.tingkat})`}
                </span>
              )}
            </div>

            {/* KOTAK PETUNJUK LOGIS */}
            {saran && (
              <div
                style={{
                  background: '#eff6ff',
                  border: '1px solid #bfdbfe',
                  borderRadius: 'var(--radius)',
                  padding: '10px 14px',
                  marginBottom: 16,
                  fontSize: 14,
                  color: '#1e40af',
                }}
              >
                <strong>💡 Petunjuk Logis:</strong> {getTeksSaran(p)}
              </div>
            )}

            <SkalaPilihan
              kiri={p.kiri || { kode: '', nama: 'Kiri' }}
              kanan={p.kanan || { kode: '', nama: 'Kanan' }}
              value={jawaban[p.pertanyaan_id] || null}
              onChange={(val) => onChange(p.pertanyaan_id, val)}
            />
          </div>
        );
      })}
    </div>
  );
}
