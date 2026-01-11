import React, { useState, useEffect } from "react";
import { db } from "./firebase";
import { useAuth } from "./context/AuthContext";
import Navbar from "./components/Navbar"; 
import { 
  collection, onSnapshot, query, where, orderBy, doc, 
  updateDoc, writeBatch, increment, getDoc 
} from "firebase/firestore";

function TreasurerDashboard() {
  const { userData } = useAuth();
  
  // DATA STATE
  const [classes, setClasses] = useState([]);
  const [selectedClass, setSelectedClass] = useState("");
  const [students, setStudents] = useState([]);
  const [pendingWithdrawals, setPendingWithdrawals] = useState([]);
  const [pendingHandovers, setPendingHandovers] = useState([]);
  const [teachers, setTeachers] = useState([]); // STATE BARU: DATA GURU
  const [schoolProfile, setSchoolProfile] = useState(null); 
  const [stats, setStats] = useState({ totalSchoolBalance: 0 });

  // UI STATE
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("laporan");
  const [toast, setToast] = useState({ show: false, message: "", type: "success" });

  const showToast = (message, type = "success") => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ ...toast, show: false }), 3000); 
  };

  // 1. FETCH DATA
  useEffect(() => {
    setLoading(true);
    
    // Data Kelas
    const unsubClasses = onSnapshot(query(collection(db, "classes"), orderBy("name")), (snap) => {
        setClasses(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    // Request Penarikan (PENDING)
    const unsubWithdrawals = onSnapshot(query(collection(db, "transactions"), where("type", "==", "WITHDRAWAL"), where("status", "==", "PENDING")), (snap) => {
        setPendingWithdrawals(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    // Request Setoran Fisik (PENDING)
    const unsubHandovers = onSnapshot(query(collection(db, "cash_handovers"), where("status", "==", "PENDING")), (snap) => {
        setPendingHandovers(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    // FETCH DATA GURU & SALDO FISIK MEREKA (BARU)
    const unsubTeachers = onSnapshot(query(collection(db, "users"), where("role", "==", "guru")), (snap) => {
        const teacherList = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        // Urutkan: Guru yang pegang uang terbanyak di paling kiri
        setTeachers(teacherList.sort((a, b) => (b.cashOnHand || 0) - (a.cashOnHand || 0)));
    });

    // Profil Sekolah & Total Saldo
    const fetchSchoolData = async () => {
        try {
            const docSnap = await getDoc(doc(db, "settings", "school_profile"));
            if (docSnap.exists()) setSchoolProfile(docSnap.data());
            
            const aggSnap = await getDoc(doc(db, "aggregates", "school_summary"));
            if (aggSnap.exists()) setStats(aggSnap.data());
        } catch (e) { console.error(e); }
    };
    fetchSchoolData();

    setLoading(false);
    return () => { unsubClasses(); unsubWithdrawals(); unsubHandovers(); unsubTeachers(); };
  }, []);

  // 2. FETCH SISWA PER KELAS
  useEffect(() => {
      if (!selectedClass) { setStudents([]); return; }
      const q = query(collection(db, "students"), where("classId", "==", selectedClass), orderBy("name"));
      const unsub = onSnapshot(q, (snap) => {
          setStudents(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      });
      return () => unsub();
  }, [selectedClass]);

  // ACTION HANDLERS
  const handleApproveWithdrawal = async (t) => {
      if(!window.confirm(`Setujui penarikan Rp ${t.amount.toLocaleString()}?`)) return;
      try {
          const batch = writeBatch(db);
          batch.update(doc(db, "transactions", t.id), { status: "COMPLETED" });
          batch.update(doc(db, "students", t.studentId), { currentBalance: increment(-t.amount) });
          batch.update(doc(db, "classes", t.classId), { totalClassBalance: increment(-t.amount) });
          batch.update(doc(db, "aggregates", "school_summary"), { totalSchoolBalance: increment(-t.amount), pendingWithdrawalsCount: increment(-1) });
          await batch.commit();
          showToast("Penarikan disetujui!");
      } catch (e) { showToast("Gagal: " + e.message, "error"); }
  };

  const handleApproveHandover = async (h) => {
      if(!window.confirm(`Terima uang tunai Rp ${h.amount.toLocaleString()}?`)) return;
      try {
          await updateDoc(doc(db, "cash_handovers", h.id), { status: "CONFIRMED" });
          showToast("Uang fisik diterima.");
      } catch (e) { showToast("Gagal: " + e.message, "error"); }
  };

  const handlePrint = () => window.print();

  if (loading) return <div className="min-h-screen flex items-center justify-center font-bold text-gray-500">Memuat Data...</div>;

  return (
    <div className="min-h-screen bg-[#F3F4F6] font-sans text-gray-800 app-container">
      {/* === CSS KHUSUS PRINT === */}
      <style>{`
        @media print {
            @page { size: A4; margin: 1.5cm; }
            body, html, .app-container, .min-h-screen { background-color: white !important; height: auto !important; margin: 0 !important; padding: 0 !important; overflow: visible !important; }
            nav, .header-cards, .teacher-slider, .no-print, button, .toast-container, .tabs-header { display: none !important; }
            .print-only { display: block !important; }
            .main-content { margin: 0 !important; padding: 0 !important; max-width: 100% !important; width: 100% !important; }
            .card-container { box-shadow: none !important; border: none !important; border-radius: 0 !important; background: white !important; padding: 0 !important; margin: 0 !important; }
            table { width: 100% !important; border-collapse: collapse; margin-top: 10px; }
            th, td { border: 1px solid black !important; padding: 6px 8px !important; color: black !important; font-size: 11pt !important; }
            thead { background-color: transparent !important; }
            .signature-section { display: flex !important; justify-content: space-between !important; align-items: flex-start !important; width: 100% !important; margin-top: 50px !important; }
            .sig-box { text-align: center; width: 40%; break-inside: avoid; }
        }
        .print-only { display: none; }
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>

      <div className="no-print"><Navbar /></div>
      {toast.show && <div className="fixed top-6 left-1/2 transform -translate-x-1/2 z-[100] px-6 py-3 rounded-full shadow-2xl text-white font-bold bg-emerald-500 toast-container animate-bounce">{toast.message}</div>}

      <div className="max-w-6xl mx-auto px-4 mt-8 pb-24 main-content">
        
        {/* === HEADER CARDS === */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8 header-cards">
            {/* Total Saldo */}
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-blue-600 to-blue-800 p-6 text-white shadow-xl shadow-blue-500/20">
                <div className="relative z-10">
                    <p className="text-xs font-medium text-blue-200 uppercase tracking-wider">Total Kas Sekolah</p>
                    <h2 className="text-3xl font-black mt-1">Rp {stats.totalSchoolBalance?.toLocaleString("id-ID") || 0}</h2>
                    <p className="text-[10px] text-blue-100 mt-2 opacity-80 font-medium tracking-wide">TOTAL SALDO TABUNGAN KESELURUHAN</p>
                </div>
                <div className="absolute -bottom-10 -right-10 w-32 h-32 bg-white/10 rounded-full blur-2xl"></div>
            </div>

            {/* Request Penarikan */}
            <div onClick={() => setActiveTab("penarikan")} className="cursor-pointer relative overflow-hidden rounded-3xl bg-gradient-to-br from-orange-400 to-rose-500 p-6 text-white shadow-xl shadow-orange-500/20 transform hover:scale-[1.02] transition group">
                <div className="relative z-10 flex justify-between items-start">
                    <div>
                        <p className="text-xs font-medium text-orange-100 uppercase tracking-wider">Request Penarikan</p>
                        <h2 className="text-3xl font-black mt-1">{pendingWithdrawals.length}</h2>
                        <p className="text-xs text-orange-100 mt-1">Menunggu persetujuan</p>
                    </div>
                    <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center text-white backdrop-blur-sm">🔔</div>
                </div>
                <div className="absolute -bottom-10 -right-10 w-32 h-32 bg-white/10 rounded-full blur-2xl"></div>
            </div>

            {/* Setoran Masuk */}
            <div onClick={() => setActiveTab("serah_terima")} className="cursor-pointer relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-400 to-teal-600 p-6 text-white shadow-xl shadow-teal-500/20 transform hover:scale-[1.02] transition group">
                <div className="relative z-10 flex justify-between items-start">
                    <div>
                        <p className="text-xs font-medium text-emerald-100 uppercase tracking-wider">Setoran Masuk</p>
                        <h2 className="text-3xl font-black mt-1">{pendingHandovers.length}</h2>
                        <p className="text-xs text-emerald-100 mt-1">Dari Guru Kelas</p>
                    </div>
                    <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center text-white backdrop-blur-sm">💸</div>
                </div>
                <div className="absolute -bottom-10 -right-10 w-32 h-32 bg-white/10 rounded-full blur-2xl"></div>
            </div>
        </div>

        {/* === MONITORING UANG GURU (SLIDER BARU) === */}
        <div className="mb-8 teacher-slider">
            <h3 className="text-gray-500 font-bold text-sm uppercase mb-3 ml-2 tracking-wider flex items-center gap-2">
                <span>🕵️</span> Monitoring Uang Cash di Guru
            </h3>
            <div className="flex gap-4 overflow-x-auto no-scrollbar pb-4 snap-x">
                {teachers.map((t) => (
                    <div key={t.id} className="min-w-[220px] bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex flex-col justify-between snap-start hover:shadow-md transition">
                        <div className="flex items-center gap-3 mb-3">
                            <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold text-white ${t.cashOnHand > 0 ? 'bg-purple-500' : 'bg-gray-300'}`}>
                                {t.displayName ? t.displayName.charAt(0).toUpperCase() : "?"}
                            </div>
                            <div>
                                <p className="font-bold text-sm text-gray-800 line-clamp-1">{t.displayName}</p>
                                <p className="text-[10px] text-gray-400">{t.nip ? `NIP. ${t.nip}` : "Guru Kelas"}</p>
                            </div>
                        </div>
                        <div className="bg-gray-50 rounded-xl p-3 text-center">
                            <p className="text-[10px] text-gray-400 uppercase tracking-wide mb-1">Sedang Dipegang</p>
                            <p className={`text-lg font-black ${t.cashOnHand > 0 ? 'text-purple-600' : 'text-gray-400'}`}>
                                Rp {(t.cashOnHand || 0).toLocaleString("id-ID")}
                            </p>
                        </div>
                    </div>
                ))}
                {teachers.length === 0 && (
                    <div className="w-full text-center py-6 text-gray-400 text-sm bg-white rounded-2xl border border-dashed border-gray-200">
                        Belum ada data guru.
                    </div>
                )}
            </div>
        </div>

        {/* === KONTEN UTAMA (TABS) === */}
        <div className="bg-white rounded-[2rem] shadow-xl shadow-gray-100/50 card-container overflow-hidden min-h-[600px] flex flex-col">
            <div className="tabs-header border-b border-gray-100 px-8 pt-8 pb-0 flex gap-8 overflow-x-auto no-scrollbar">
                <button onClick={() => setActiveTab("laporan")} className={`pb-4 text-sm font-bold border-b-4 transition ${activeTab === 'laporan' ? 'border-indigo-600 text-indigo-800' : 'border-transparent text-gray-400 hover:text-gray-600'}`}>📊 Laporan Kelas</button>
                <button onClick={() => setActiveTab("penarikan")} className={`pb-4 text-sm font-bold border-b-4 transition flex items-center gap-2 ${activeTab === 'penarikan' ? 'border-orange-500 text-orange-700' : 'border-transparent text-gray-400 hover:text-gray-600'}`}>💸 Penarikan {pendingWithdrawals.length > 0 && <span className="bg-orange-100 text-orange-600 text-[10px] px-2 py-0.5 rounded-full">{pendingWithdrawals.length}</span>}</button>
                <button onClick={() => setActiveTab("serah_terima")} className={`pb-4 text-sm font-bold border-b-4 transition flex items-center gap-2 ${activeTab === 'serah_terima' ? 'border-emerald-500 text-emerald-700' : 'border-transparent text-gray-400 hover:text-gray-600'}`}>🤝 Setoran Fisik {pendingHandovers.length > 0 && <span className="bg-emerald-100 text-emerald-600 text-[10px] px-2 py-0.5 rounded-full">{pendingHandovers.length}</span>}</button>
            </div>

            <div className="p-8 flex-1">
                {activeTab === 'laporan' && (
                    <>
                        <div className="flex flex-col md:flex-row justify-between items-center mb-8 no-print gap-4">
                            <div className="w-full md:w-1/3">
                                <select className="w-full bg-gray-50 border-none rounded-xl px-4 py-3 font-bold text-gray-700 focus:ring-2 focus:ring-indigo-200 outline-none" value={selectedClass} onChange={(e) => setSelectedClass(e.target.value)}><option value="">-- Pilih Kelas --</option>{classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
                            </div>
                            {selectedClass && (<button onClick={handlePrint} className="w-full md:w-auto flex items-center justify-center gap-2 bg-gray-800 text-white px-6 py-3 rounded-xl font-bold shadow-lg hover:bg-gray-700 transition transform hover:-translate-y-1">🖨️ Cetak Laporan</button>)}
                        </div>
                        {!selectedClass ? (
                            <div className="flex flex-col items-center justify-center h-64 text-gray-400 no-print"><span className="text-4xl mb-4 opacity-50">📄</span><p>Silakan pilih kelas untuk menampilkan data.</p></div>
                        ) : (
                            <div className="animate-fade-in">
                                <div className="text-center mb-6"><h2 className="text-xl font-black text-gray-800 uppercase tracking-wide">Laporan Tabungan Siswa</h2><p className="text-sm text-gray-600 font-medium mt-1">Kelas: {classes.find(c=>c.id===selectedClass)?.name} &nbsp;•&nbsp; Tanggal Cetak: {new Date().toLocaleDateString("id-ID", { day: 'numeric', month: 'long', year: 'numeric' })}</p></div>
                                <div className="overflow-x-auto"><table className="w-full text-left"><thead><tr className="bg-indigo-50 text-indigo-900 border-b border-indigo-100"><th className="p-3 font-bold text-xs uppercase border-0 rounded-tl-lg">No</th><th className="p-3 font-bold text-xs uppercase border-0">NISN</th><th className="p-3 font-bold text-xs uppercase border-0">Nama Siswa</th><th className="p-3 font-bold text-xs uppercase border-0 text-right rounded-tr-lg">Saldo Akhir (Rp)</th></tr></thead><tbody className="divide-y divide-gray-50">{students.map((s, idx) => (<tr key={s.id} className="hover:bg-gray-50"><td className="p-3 text-sm text-gray-500 border-0">{idx + 1}</td><td className="p-3 text-sm font-mono text-gray-500 border-0">{s.nisn}</td><td className="p-3 text-sm font-bold text-gray-800 border-0">{s.name}</td><td className="p-3 text-sm font-bold text-gray-800 text-right border-0">{s.currentBalance?.toLocaleString("id-ID")}</td></tr>))}<tr className="bg-gray-100 font-black text-gray-800"><td colSpan="3" className="p-3 text-right uppercase border-0 text-xs tracking-wider">Total Tabungan</td><td className="p-3 text-right border-0">Rp {students.reduce((acc, curr) => acc + (curr.currentBalance || 0), 0).toLocaleString("id-ID")}</td></tr></tbody></table></div>
                                <div className="print-only signature-section"><div className="sig-box"><p className="mb-20 text-sm">Mengetahui,<br/>Kepala Sekolah</p><p className="font-bold underline text-sm">{schoolProfile?.principal || "(.........................)"}</p><p className="text-xs">NIP. {schoolProfile?.nip || "-"}</p></div><div className="sig-box"><p className="mb-20 text-sm">Dibuat Oleh,<br/>Bendahara</p><p className="font-bold underline text-sm">{userData?.displayName || "(.........................)"}</p><p className="text-xs">NIP. {userData?.nip || "-"}</p></div></div>
                            </div>
                        )}
                    </>
                )}
                {activeTab === 'penarikan' && (
                    <div className="space-y-4 animate-fade-in">
                        {pendingWithdrawals.length === 0 ? <div className="text-center py-10 text-gray-400"><span className="text-4xl block mb-2">✅</span><p>Tidak ada permintaan penarikan.</p></div> : pendingWithdrawals.map(t => (<div key={t.id} className="flex flex-col sm:flex-row justify-between items-center p-4 bg-white border border-orange-100 rounded-2xl hover:shadow-md transition"><div className="mb-2 sm:mb-0"><p className="font-bold text-gray-800">{t.studentName}</p><p className="text-xs text-gray-500">{t.date?.toDate().toLocaleDateString()} • {classes.find(c=>c.id===t.classId)?.name}</p></div><div className="flex items-center gap-4"><span className="font-black text-lg text-orange-600">Rp {t.amount.toLocaleString()}</span><button onClick={() => handleApproveWithdrawal(t)} className="bg-orange-50 text-orange-600 border border-orange-200 px-5 py-2 rounded-xl text-xs font-bold hover:bg-orange-500 hover:text-white transition">Setujui</button></div></div>))}
                    </div>
                )}
                {activeTab === 'serah_terima' && (
                    <div className="space-y-4 animate-fade-in">
                        {pendingHandovers.length === 0 ? <div className="text-center py-10 text-gray-400"><span className="text-4xl block mb-2">✅</span><p>Semua setoran fisik sudah diterima.</p></div> : pendingHandovers.map(h => (<div key={h.id} className="flex flex-col sm:flex-row justify-between items-center p-4 bg-white border border-emerald-100 rounded-2xl hover:shadow-md transition"><div className="mb-2 sm:mb-0"><p className="font-bold text-gray-800">{h.teacherName}</p><p className="text-xs text-gray-500">Setoran Tunai Guru</p></div><div className="flex items-center gap-4"><span className="font-black text-lg text-emerald-600">Rp {h.amount.toLocaleString()}</span><button onClick={() => handleApproveHandover(h)} className="bg-emerald-50 text-emerald-600 border border-emerald-200 px-5 py-2 rounded-xl text-xs font-bold hover:bg-emerald-500 hover:text-white transition">Terima Uang</button></div></div>))}
                    </div>
                )}
            </div>
        </div>
      </div>
    </div>
  );
}

export default TreasurerDashboard;