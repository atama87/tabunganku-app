import React, { useState } from "react";
import { db } from "./firebase";
import { collection, query, where, getDocs, orderBy, limit } from "firebase/firestore";
import { Link } from "react-router-dom";

function StudentCheck() {
  // STATE DATA
  const [nisn, setNisn] = useState("");
  const [studentData, setStudentData] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // STATE FILTER TANGGAL
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // LOGIKA PENCARIAN (SAMA SEPERTI SEBELUMNYA)
  const handleCheck = async (e) => {
    e.preventDefault();
    if (!nisn) return;
    setLoading(true); setError(""); setStudentData(null); setTransactions([]); setStartDate(""); setEndDate("");

    try {
      const qStudent = query(collection(db, "students"), where("nisn", "==", nisn));
      const studentSnap = await getDocs(qStudent);

      if (studentSnap.empty) {
        setError("NISN tidak ditemukan. Coba periksa kembali.");
        setLoading(false); return;
      }

      const studentDoc = studentSnap.docs[0];
      setStudentData({ id: studentDoc.id, ...studentDoc.data() });

      const qTrans = query(
        collection(db, "transactions"), 
        where("studentId", "==", studentDoc.id),
        orderBy("date", "desc"),
        limit(50) 
      );
      const transSnap = await getDocs(qTrans);
      setTransactions(transSnap.docs.map(d => ({ id: d.id, ...d.data() })));

    } catch (err) { console.error(err); setError("Terjadi kesalahan sistem."); } 
    finally { setLoading(false); }
  };

  // LOGIKA FILTER
  const filteredTransactions = transactions.filter(t => {
      if (!startDate && !endDate) return true;
      const tDate = t.date?.toDate();
      if (!tDate) return false;
      const start = startDate ? new Date(startDate) : new Date('2000-01-01');
      const end = endDate ? new Date(endDate) : new Date();
      start.setHours(0,0,0,0); end.setHours(23,59,59,999);
      return tDate >= start && tDate <= end;
  });

  return (
    <div className="min-h-screen bg-[#F3F4F6] flex flex-col items-center justify-center p-4 relative overflow-y-auto">
      
      {/* 1. BACKGROUND HEADER (IDENTIK DENGAN LOGIN) */}
      <div className="absolute top-0 left-0 w-full h-64 bg-gradient-to-b from-blue-600 to-indigo-700 rounded-b-[3rem] shadow-2xl z-0"></div>

      {/* WRAPPER UTAMA */}
      <div className="relative z-10 w-full max-w-sm flex flex-col gap-6 mt-10 mb-10">

        {/* 2. KARTU PENCARIAN (DESAIN IDENTIK DENGAN KARTU LOGIN) */}
        <div className="bg-white rounded-[2rem] shadow-xl p-8 pt-12 relative animate-fade-in">
            
            {/* FLOATING ICON (Posisi Absolute di Atas - Identik Login) */}
            <div className="absolute -top-12 left-1/2 transform -translate-x-1/2">
                <div className="w-24 h-24 bg-white rounded-3xl p-2 shadow-lg">
                    {/* Pakai warna Hijau/Teal untuk membedakan dengan Login Guru */}
                    <div className="w-full h-full bg-gradient-to-br from-emerald-400 to-teal-600 rounded-2xl flex items-center justify-center text-4xl shadow-inner text-white">
                        🔍
                    </div>
                </div>
            </div>

            <div className="mt-6 text-center mb-8">
                <h1 className="text-2xl font-black text-gray-800">Cek Tabungan</h1>
                <p className="text-gray-400 text-sm mt-1">Pantau saldo & riwayat siswa</p>
            </div>

            <form onSubmit={handleCheck} className="space-y-5">
                <div>
                    <label className="block text-xs font-bold text-gray-400 uppercase ml-1 mb-1">NISN Siswa</label>
                    <input 
                        type="number" 
                        className="w-full bg-gray-50 border-none rounded-xl px-4 py-3.5 text-gray-800 font-bold text-lg text-center focus:ring-2 focus:ring-emerald-200 outline-none transition placeholder-gray-300"
                        placeholder="Contoh: 1234567890" 
                        value={nisn} onChange={(e) => setNisn(e.target.value)} autoFocus required 
                    />
                </div>
                
                <button 
                    type="submit" 
                    disabled={loading}
                    className="w-full py-4 bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-bold rounded-xl shadow-lg shadow-emerald-500/30 hover:shadow-emerald-500/50 hover:-translate-y-1 transition transform disabled:opacity-50"
                >
                    {loading ? "Memuat Data..." : "Lihat Saldo Saya"}
                </button>
            </form>

            {error && <div className="mt-4 p-3 bg-red-50 text-red-500 text-sm rounded-xl text-center font-bold animate-pulse">{error}</div>}
            
            <div className="mt-6 text-center">
                <Link to="/" className="text-sm font-bold text-gray-400 hover:text-emerald-600 transition">Kembali ke Depan</Link>
            </div>
        </div>

        {/* 3. HASIL PENCARIAN (MUNCUL SEBAGAI KARTU BARU DI BAWAHNYA) */}
        {studentData && (
            <div className="animate-slide-up space-y-4">
                
                {/* KARTU SALDO (Gradient Style) */}
                <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-blue-600 to-indigo-700 p-8 text-white shadow-xl">
                    <div className="relative z-10 text-center">
                        <p className="text-blue-200 text-xs font-bold uppercase tracking-widest mb-2">Total Saldo Saat Ini</p>
                        <h2 className="text-4xl font-black mb-3 tracking-tight">Rp {studentData.currentBalance?.toLocaleString("id-ID")}</h2>
                        <div className="inline-block bg-white/20 backdrop-blur-md rounded-xl px-4 py-1.5">
                            <p className="text-sm font-bold">{studentData.name}</p>
                        </div>
                    </div>
                    {/* Hiasan Background */}
                    <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-3xl -mr-10 -mt-10"></div>
                    <div className="absolute bottom-0 left-0 w-32 h-32 bg-white/10 rounded-full blur-3xl -ml-10 -mb-10"></div>
                </div>

                {/* KARTU RIWAYAT (White Style) */}
                <div className="bg-white rounded-[2rem] shadow-xl p-6">
                    <h3 className="font-bold text-gray-800 text-lg mb-4 flex items-center gap-2">
                        <span>📜</span> Riwayat Mutasi
                    </h3>
                    
                    {/* FILTER TANGGAL */}
                    <div className="flex gap-2 mb-4 bg-gray-50 p-2 rounded-xl">
                        <input type="date" className="w-1/2 bg-white border-none rounded-lg px-2 py-2 text-xs font-bold text-gray-600 focus:ring-2 focus:ring-emerald-100 outline-none" value={startDate} onChange={e=>setStartDate(e.target.value)} />
                        <span className="self-center text-gray-300">-</span>
                        <input type="date" className="w-1/2 bg-white border-none rounded-lg px-2 py-2 text-xs font-bold text-gray-600 focus:ring-2 focus:ring-emerald-100 outline-none" value={endDate} onChange={e=>setEndDate(e.target.value)} />
                    </div>

                    {filteredTransactions.length === 0 ? (
                        <div className="text-center py-8 text-gray-400 text-sm border-2 border-dashed border-gray-100 rounded-xl">
                            Belum ada transaksi {startDate ? "pada tanggal ini" : ""}.
                        </div>
                    ) : (
                        <div className="space-y-3 max-h-[400px] overflow-y-auto pr-1 custom-scrollbar">
                            {filteredTransactions.map(t => (
                                <div key={t.id} className="flex justify-between items-center p-3 hover:bg-gray-50 rounded-2xl border border-gray-50 transition duration-200">
                                    <div className="flex items-center gap-3">
                                        <div className={`w-10 h-10 rounded-full flex items-center justify-center text-lg shadow-sm ${t.type === 'DEPOSIT' ? 'bg-emerald-100 text-emerald-600' : 'bg-orange-100 text-orange-600'}`}>
                                            {t.type === 'DEPOSIT' ? '⬇️' : '⬆️'}
                                        </div>
                                        <div>
                                            <p className="font-bold text-xs text-gray-800 uppercase tracking-wide">
                                                {t.type === 'DEPOSIT' ? 'Setor Tunai' : 'Penarikan'}
                                            </p>
                                            <p className="text-[10px] text-gray-400 font-bold">
                                                {t.date?.toDate().toLocaleDateString("id-ID", { day: 'numeric', month: 'short', year: 'numeric' })}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <p className={`font-black text-sm ${t.type === 'DEPOSIT' ? 'text-emerald-600' : 'text-orange-600'}`}>
                                            {t.type === 'DEPOSIT' ? '+' : '-'} Rp {t.amount.toLocaleString()}
                                        </p>
                                        <span className={`text-[9px] px-1.5 py-0.5 rounded-md font-bold uppercase ${t.status === 'PENDING' ? 'bg-yellow-100 text-yellow-600' : 'bg-gray-100 text-gray-500'}`}>
                                            {t.status === 'PENDING' ? 'Proses' : 'Sukses'}
                                        </span>
                                    </div>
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