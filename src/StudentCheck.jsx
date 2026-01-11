import React, { useState } from "react";
import { db } from "./firebase";
import { Link } from "react-router-dom";
import { collection, query, where, getDocs, orderBy, limit, doc, getDoc } from "firebase/firestore";

function StudentCheck() {
  const [nisn, setNisn] = useState("");
  const [studentData, setStudentData] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleCheck = async (e) => {
    e.preventDefault(); 
    
    // VALIDASI NISN (HARUS 10 DIGIT)
    if (!nisn.trim()) return;
    if (nisn.length !== 10) {
        setError("NISN harus terdiri dari 10 digit angka.");
        setLoading(false);
        return;
    }
    
    setLoading(true); 
    setError(""); 
    setStudentData(null); 
    setHistory([]);

    try {
      // 1. Cari Siswa
      const q = query(collection(db, "students"), where("nisn", "==", nisn));
      const snap = await getDocs(q);
      
      if (snap.empty) { 
          setError("NISN tidak ditemukan. Pastikan nomor benar."); 
          setLoading(false); 
          return; 
      }
      
      const sDoc = snap.docs[0];
      let sData = { id: sDoc.id, ...sDoc.data() };
      
      // 2. Ambil Nama Kelas
      if (sData.classId) {
        try {
            const cSnap = await getDoc(doc(db, "classes", sData.classId));
            if (cSnap.exists()) sData.className = cSnap.data().name;
        } catch (err) {
            console.log("Gagal ambil kelas:", err);
            sData.className = "Kelas"; 
        }
      }
      setStudentData(sData);

      // 3. Ambil Riwayat
      try {
          const qH = query(collection(db, "transactions"), where("studentId", "==", sData.id), orderBy("date", "desc"), limit(10));
          const snapH = await getDocs(qH);
          setHistory(snapH.docs.map(d => ({ id: d.id, ...d.data() })));
      } catch (err) {
          console.error("Gagal ambil history:", err);
      }

    } catch (err) { 
        setError("Terjadi kesalahan sistem."); 
        console.error(err);
    } finally { 
        setLoading(false); 
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F4F6] p-4 pb-10 font-sans">
      
      {/* HEADER */}
      <div className="flex justify-between items-center mb-6 pt-2">
          <Link to="/" className="flex items-center gap-2 text-gray-500 font-bold hover:text-blue-600 transition"><span>←</span> Kembali</Link>
          <div className="text-sm font-bold text-blue-600 bg-blue-50 px-3 py-1 rounded-full">Portal Wali Murid</div>
      </div>

      <div className="max-w-md mx-auto space-y-6">
        
        {/* INPUT CARD */}
        <div className="bg-white rounded-[2rem] p-6 shadow-xl shadow-gray-200/50">
            <h1 className="text-center font-black text-gray-800 text-xl mb-1">Cek Tabungan</h1>
            <p className="text-center text-gray-400 text-xs mb-6">Masukkan Nomor Induk Siswa Nasional</p>
            
            <form onSubmit={handleCheck} className="space-y-4">
                <input 
                    type="text" 
                    placeholder="Contoh: 1234567890" 
                    className="w-full bg-gray-50 border-none rounded-2xl px-4 py-4 text-center text-lg font-bold tracking-widest text-gray-800 focus:ring-2 focus:ring-blue-200 outline-none transition"
                    value={nisn}
                    onChange={(e) => setNisn(e.target.value.replace(/\D/g, ''))} // Hanya angka
                    maxLength={10} // Batasi input keyboard
                    inputMode="numeric"
                />
                <button 
                    disabled={loading || !nisn}
                    className="w-full py-4 bg-gradient-to-r from-blue-500 to-indigo-600 text-white font-bold rounded-2xl shadow-lg shadow-blue-500/30 hover:shadow-blue-500/50 hover:-translate-y-1 transition transform disabled:opacity-50"
                >
                    {loading ? "Mencari Data..." : "🔍 Lihat Saldo"}
                </button>
            </form>
            {error && <div className="mt-4 text-center text-red-500 text-sm font-bold bg-red-50 p-3 rounded-xl animate-fade-in">{error}</div>}
        </div>

        {/* HASIL PENCARIAN (Sama seperti sebelumnya) */}
        {studentData && (
            <div className="space-y-6 animate-fade-in">
                <div className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-indigo-600 via-purple-600 to-fuchsia-600 p-8 text-white shadow-2xl shadow-purple-500/40">
                    <div className="relative z-10">
                        <div className="flex justify-between items-start mb-8">
                            <div><p className="text-sm font-medium text-purple-200 uppercase tracking-wider">Total Saldo</p><h2 className="text-4xl font-black mt-1 tracking-tight">Rp {studentData.currentBalance?.toLocaleString("id-ID") || 0}</h2></div>
                            <div className="w-12 h-12 bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center text-2xl">💰</div>
                        </div>
                        <div className="flex justify-between items-end">
                            <div><p className="text-lg font-bold">{studentData.name}</p><p className="text-sm text-purple-200 font-mono tracking-wide">{studentData.nisn}</p></div>
                            <div className="text-right"><p className="text-xs text-purple-200 uppercase">Kelas</p><p className="font-bold text-lg">{studentData.className || "-"}</p></div>
                        </div>
                    </div>
                    <div className="absolute -top-24 -right-24 w-64 h-64 bg-white/10 rounded-full blur-3xl"></div><div className="absolute -bottom-24 -left-24 w-64 h-64 bg-indigo-500/30 rounded-full blur-3xl"></div>
                </div>

                <div className="bg-white rounded-[2rem] p-6 shadow-xl shadow-gray-200/50">
                    <h3 className="font-bold text-gray-800 mb-4 ml-2">Riwayat Terakhir</h3>
                    {history.length === 0 ? (<p className="text-center text-gray-400 py-6 text-sm">Belum ada riwayat transaksi.</p>) : (
                        <div className="space-y-4">
                            {history.map((t) => (
                                <div key={t.id} className="flex items-center justify-between p-2 hover:bg-gray-50 rounded-xl transition">
                                    <div className="flex items-center gap-4">
                                        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-xl ${t.type === 'DEPOSIT' ? 'bg-emerald-100 text-emerald-600' : 'bg-orange-100 text-orange-600'}`}>{t.type === 'DEPOSIT' ? '↓' : '↑'}</div>
                                        <div><p className="font-bold text-gray-800 text-sm">{t.type === 'DEPOSIT' ? 'Setoran' : 'Penarikan'}</p><p className="text-xs text-gray-400">{t.date?.toDate().toLocaleDateString("id-ID", {day:'numeric', month:'long', year:'numeric'})}</p></div>
                                    </div>
                                    <div className={`font-black text-sm ${t.type === 'DEPOSIT' ? 'text-emerald-600' : 'text-orange-600'}`}>{t.type === 'DEPOSIT' ? '+' : '-'} Rp {t.amount.toLocaleString("id-ID")}</div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        )}
      </div>
    </div>
  );
}

export default StudentCheck;