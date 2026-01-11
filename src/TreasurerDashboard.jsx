import React, { useState, useEffect, useRef } from "react";
import { db } from "./firebase";
import { useAuth } from "./context/AuthContext";
import Navbar from "./components/Navbar";
import Pagination from "./components/Pagination";
import ConfirmationModal from "./components/ConfirmationModal";
import { 
  doc, onSnapshot, collection, query, where, orderBy,
  writeBatch, increment, serverTimestamp, updateDoc, getDocs 
} from "firebase/firestore";

function TreasurerDashboard() {
  const { userData } = useAuth();
  
  const [pendingTrans, setPendingTrans] = useState([]);
  const [pendingHandovers, setPendingHandovers] = useState([]);
  const [schoolStats, setSchoolStats] = useState(null);
  const [teachers, setTeachers] = useState([]); 
  const [classes, setClasses] = useState([]);   
  
  const [selectedClassForReport, setSelectedClassForReport] = useState("");
  const [reportData, setReportData] = useState([]); 
  const [isReportLoading, setIsReportLoading] = useState(false);

  const [loading, setLoading] = useState(true);
  const [pageTrans, setPageTrans] = useState(1);
  const [pageHandover, setPageHandover] = useState(1);
  const itemsPerPage = 5;

  const [toast, setToast] = useState({ show: false, message: "", type: "success" });
  const [confirm, setConfirm] = useState({ isOpen: false, title: "", message: "", isDangerous: false, action: null });

  const showToast = (message, type = "success") => { setToast({ show: true, message, type }); setTimeout(() => setToast({ ...toast, show: false }), 3000); };
  const askConfirm = (title, message, isDangerous, action) => { setConfirm({ isOpen: true, title, message, isDangerous, action }); };
  const handleConfirmYes = () => { if (confirm.action) confirm.action(); setConfirm({ ...confirm, isOpen: false }); };

  // FETCH DATA
  useEffect(() => {
    const unsubSchool = onSnapshot(doc(db, "aggregates", "school_summary"), (doc) => setSchoolStats(doc.data()));
    const qTrans = query(collection(db, "transactions"), where("status", "==", "PENDING"), orderBy("date", "desc"));
    const unsubTrans = onSnapshot(qTrans, (snap) => setPendingTrans(snap.docs.map(d => ({id: d.id, ...d.data()}))));
    const qHandovers = query(collection(db, "cash_handovers"), where("status", "==", "PENDING"), orderBy("date", "desc"));
    const unsubHandovers = onSnapshot(qHandovers, (snap) => setPendingHandovers(snap.docs.map(d => ({id: d.id, ...d.data()}))));
    const qTeachers = query(collection(db, "users"), where("role", "==", "guru"));
    const unsubTeachers = onSnapshot(qTeachers, (snap) => { setTeachers(snap.docs.map(d => ({id: d.id, ...d.data()}))); });
    const qClasses = query(collection(db, "classes"), orderBy("name"));
    const unsubClasses = onSnapshot(qClasses, (snap) => { setClasses(snap.docs.map(d => ({id: d.id, ...d.data()}))); setLoading(false); });
    return () => { unsubSchool(); unsubTrans(); unsubHandovers(); unsubTeachers(); unsubClasses(); };
  }, []);

  const handleGenerateReport = async (classId) => {
      setSelectedClassForReport(classId);
      if(!classId) { setReportData([]); return; }
      setIsReportLoading(true);
      try {
          const q = query(collection(db, "students"), where("classId", "==", classId), orderBy("name"));
          const snap = await getDocs(q);
          setReportData(snap.docs.map(d => ({id: d.id, ...d.data()})));
      } catch(e) { showToast("Gagal ambil data", "error"); } finally { setIsReportLoading(false); }
  };

  const handlePrint = () => { window.print(); };

  // ACTIONS
  const handleApproveWithdraw = (t) => { askConfirm("Setujui?", `Rp ${t.amount.toLocaleString()} - ${t.studentName}`, false, async()=>{ const b=writeBatch(db); b.update(doc(db,"transactions",t.id),{status:"COMPLETED",approvedBy:userData.uid,approvalDate:serverTimestamp()}); b.update(doc(db,"students",t.studentId),{currentBalance:increment(-t.amount)}); b.update(doc(db,"classes",t.classId),{totalClassBalance:increment(-t.amount)}); b.update(doc(db,"aggregates","school_summary"),{totalSchoolBalance:increment(-t.amount),pendingWithdrawalsCount:increment(-1)}); await b.commit(); showToast("Disetujui!"); }); };
  const handleRejectWithdraw = (t) => { askConfirm("Tolak?", "Batalkan penarikan?", true, async()=>{ const b=writeBatch(db); b.update(doc(db,"transactions",t.id),{status:"REJECTED",approvedBy:userData.uid}); b.update(doc(db,"aggregates","school_summary"),{pendingWithdrawalsCount:increment(-1)}); await b.commit(); showToast("Ditolak."); }); };
  const handleConfirmHandover = (h) => { askConfirm("Terima Uang?", `Rp ${h.amount.toLocaleString()} dari ${h.teacherName}`, false, async()=>{ await updateDoc(doc(db,"cash_handovers",h.id),{status:"CONFIRMED",confirmedBy:userData.uid,confirmedDate:serverTimestamp()}); showToast("Uang Diterima."); }); };

  const currentTrans = pendingTrans.slice((pageTrans-1)*itemsPerPage, pageTrans*itemsPerPage);
  const currentHandovers = pendingHandovers.slice((pageHandover-1)*itemsPerPage, pageHandover*itemsPerPage);

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-indigo-50 font-bold text-indigo-600">Memuat Keuangan...</div>;

  return (
    <div className="min-h-screen bg-[#F3F4F6] pb-24 font-sans text-gray-800">
      <Navbar />
      {toast.show && <div className={`fixed top-6 left-1/2 transform -translate-x-1/2 z-[100] px-6 py-3 rounded-full shadow-2xl text-white font-bold animate-bounce flex items-center gap-3 ${toast.type==='error'?'bg-rose-500':'bg-emerald-500'}`}><span>{toast.type==='error'?'⚠️':'✅'}</span>{toast.message}</div>}
      <ConfirmationModal isOpen={confirm.isOpen} onClose={() => setConfirm({ ...confirm, isOpen: false })} onConfirm={handleConfirmYes} title={confirm.title} message={confirm.message} isDangerous={confirm.isDangerous} />

      <div className="max-w-6xl mx-auto px-4 mt-8 space-y-8 print:hidden">
        
        {/* HEADER STATS */}
        <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-r from-indigo-700 via-purple-700 to-fuchsia-800 p-8 text-white shadow-xl shadow-purple-500/30">
            <div className="relative z-10 flex justify-between items-end">
                <div>
                    <p className="text-indigo-200 font-bold uppercase tracking-wider mb-1">Total Aset Sekolah</p>
                    <h1 className="text-4xl md:text-5xl font-black">Rp {schoolStats?.totalSchoolBalance?.toLocaleString("id-ID") || 0}</h1>
                    <p className="text-sm mt-3 opacity-80 bg-white/10 inline-block px-3 py-1 rounded-lg">Akumulasi seluruh tabungan siswa</p>
                </div>
                <div className="hidden md:block text-right">
                    <p className="text-3xl font-bold">{pendingTrans.length}</p>
                    <p className="text-xs uppercase text-indigo-200">Permintaan Penarikan</p>
                </div>
            </div>
            {/* Hiasan */}
            <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full blur-3xl -mr-16 -mt-16"></div>
        </div>

        {/* MONITORING KAS GURU */}
        <div>
            <h3 className="text-gray-500 font-bold text-sm uppercase mb-3 ml-2 tracking-wider">Monitoring Kas Guru (Belum Setor)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {teachers.map(t => (
                    <div key={t.id} className={`p-5 rounded-3xl border transition ${t.cashOnHand > 0 ? 'bg-amber-50 border-amber-100 shadow-lg shadow-amber-100/50' : 'bg-white border-transparent shadow-sm opacity-60'}`}>
                        <div className="flex justify-between items-start">
                            <div>
                                <p className="font-bold text-gray-800">{t.displayName}</p>
                                <p className="text-xs text-gray-500">Guru</p>
                            </div>
                            <span className="text-2xl">👮</span>
                        </div>
                        <div className="mt-4 text-right">
                            <p className="text-[10px] uppercase text-gray-400">Uang di Tangan</p>
                            <p className={`text-xl font-black ${t.cashOnHand > 0 ? 'text-amber-600' : 'text-gray-300'}`}>
                                Rp {t.cashOnHand?.toLocaleString() || 0}
                            </p>
                        </div>
                    </div>
                ))}
            </div>
        </div>

        {/* APPROVAL SECTION */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* PENARIKAN */}
            <div className="bg-white rounded-3xl p-6 shadow-xl shadow-gray-100/50">
                <h2 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
                    <span className="w-2 h-6 bg-rose-500 rounded-full"></span> Verifikasi Penarikan
                </h2>
                <div className="space-y-3">
                    {currentTrans.length===0?<div className="p-6 text-center text-gray-300 font-bold bg-gray-50 rounded-2xl">Semua Bersih ✨</div>:currentTrans.map(t=>(<div key={t.id} className="p-4 bg-gray-50 rounded-2xl border border-gray-100"><div className="flex justify-between mb-3"><div><p className="font-bold text-gray-800">{t.studentName}</p><p className="text-xs text-gray-400">{t.date?.toDate().toLocaleDateString()}</p></div><span className="bg-rose-100 text-rose-600 px-3 py-1 rounded-lg text-sm font-bold">- {t.amount.toLocaleString()}</span></div><div className="flex gap-2"><button onClick={()=>handleApproveWithdraw(t)} className="flex-1 py-2 bg-emerald-500 text-white rounded-xl font-bold text-xs hover:bg-emerald-600 shadow-lg shadow-emerald-200">Setujui</button><button onClick={()=>handleRejectWithdraw(t)} className="flex-1 py-2 bg-white text-rose-500 border border-rose-100 rounded-xl font-bold text-xs hover:bg-rose-50">Tolak</button></div></div>))}
                </div>
                <div className="mt-4"><Pagination itemsPerPage={itemsPerPage} totalItems={pendingTrans.length} paginate={setPageTrans} currentPage={pageTrans} /></div>
            </div>

            {/* SERAH TERIMA */}
            <div className="bg-white rounded-3xl p-6 shadow-xl shadow-gray-100/50">
                <h2 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
                    <span className="w-2 h-6 bg-indigo-500 rounded-full"></span> Terima Kas Masuk
                </h2>
                <div className="space-y-3">
                    {currentHandovers.length===0?<div className="p-6 text-center text-gray-300 font-bold bg-gray-50 rounded-2xl">Belum ada setoran</div>:currentHandovers.map(h=>(<div key={h.id} className="p-4 bg-indigo-50 rounded-2xl border border-indigo-100"><div className="flex justify-between items-center mb-4"><div><p className="font-bold text-indigo-900">{h.teacherName}</p><p className="text-xs text-indigo-400">{h.date?.toDate().toLocaleDateString()}</p></div><div className="text-right"><p className="text-[10px] uppercase text-indigo-400">Setor</p><p className="text-lg font-black text-indigo-700">Rp {h.amount.toLocaleString()}</p></div></div><button onClick={()=>handleConfirmHandover(h)} className="w-full py-3 bg-indigo-600 text-white rounded-xl font-bold text-sm hover:bg-indigo-700 shadow-lg shadow-indigo-200">Konfirmasi Terima Uang</button></div>))}
                </div>
                <div className="mt-4"><Pagination itemsPerPage={itemsPerPage} totalItems={pendingHandovers.length} paginate={setPageHandover} currentPage={pageHandover} /></div>
            </div>
        </div>

        {/* LAPORAN SECTION */}
        <div className="bg-slate-800 rounded-[2rem] p-8 text-white shadow-2xl shadow-slate-900/20 overflow-hidden relative">
             <div className="relative z-10 flex flex-col md:flex-row justify-between items-center gap-6">
                 <div>
                    <h2 className="text-2xl font-bold">Laporan Akhir & Rekap</h2>
                    <p className="text-slate-400 mt-1">Siapkan data untuk pencairan atau pembagian raport</p>
                 </div>
                 <div className="flex gap-3 bg-white/10 p-2 rounded-2xl backdrop-blur-sm">
                     <select className="bg-transparent text-white font-bold outline-none px-4 py-2 border-r border-white/20" value={selectedClassForReport} onChange={(e) => handleGenerateReport(e.target.value)}>
                         <option value="" className="text-slate-900">-- Pilih Kelas --</option>
                         {classes.map(c => <option key={c.id} value={c.id} className="text-slate-900">{c.name}</option>)}
                     </select>
                     <button onClick={handlePrint} disabled={reportData.length === 0} className="px-6 py-2 bg-white text-slate-900 rounded-xl font-bold hover:bg-slate-200 disabled:opacity-50 transition">
                        🖨️ Cetak
                     </button>
                 </div>
             </div>
             {reportData.length > 0 && (
                 <div className="mt-8 relative z-10 bg-white/5 rounded-xl p-4 border border-white/10">
                     <p className="text-center text-emerald-400 font-mono font-bold">Preview: {reportData.length} Siswa Siap Dicetak</p>
                 </div>
             )}
             {/* Decorative */}
             <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/20 rounded-full blur-3xl -mr-20 -mt-20"></div>
        </div>

      </div>

      {/* --- PRINT AREA (Sama seperti sebelumnya, disembunyikan di layar) --- */}
      <div className="hidden print:block p-8 bg-white text-black">
           <div className="text-center mb-8 border-b-2 border-black pb-4">
               <h1 className="text-2xl font-bold uppercase">Laporan Tabungan Siswa</h1>
               <h2 className="text-xl">Kelas: {classes.find(c=>c.id===selectedClassForReport)?.name}</h2>
               <p className="text-sm mt-2">Tanggal Cetak: {new Date().toLocaleDateString("id-ID", {weekday:'long', year:'numeric', month:'long', day:'numeric'})}</p>
           </div>
           <table className="w-full text-sm border-collapse border border-black">
               <thead>
                   <tr className="bg-gray-200">
                       <th className="border border-black px-2 py-1 text-center w-10">No</th>
                       <th className="border border-black px-2 py-1 text-left">NISN</th>
                       <th className="border border-black px-2 py-1 text-left">Nama Siswa</th>
                       <th className="border border-black px-2 py-1 text-right">Saldo Akhir (Rp)</th>
                       <th className="border border-black px-2 py-1 text-center w-24">Tanda Tangan</th>
                   </tr>
               </thead>
               <tbody>
                   {reportData.map((s, idx) => (
                       <tr key={s.id}>
                           <td className="border border-black px-2 py-2 text-center">{idx+1}</td>
                           <td className="border border-black px-2 py-2">{s.nisn}</td>
                           <td className="border border-black px-2 py-2 font-bold">{s.name}</td>
                           <td className="border border-black px-2 py-2 text-right">{s.currentBalance.toLocaleString()}</td>
                           <td className="border border-black px-2 py-2"></td>
                       </tr>
                   ))}
                   <tr className="bg-gray-100 font-bold">
                       <td colSpan="3" className="border border-black px-2 py-2 text-right">TOTAL KELAS</td>
                       <td className="border border-black px-2 py-2 text-right">Rp {reportData.reduce((a,b)=>a+(b.currentBalance||0),0).toLocaleString()}</td><td className="border border-black"></td>
                   </tr>
               </tbody>
           </table>
           <div className="mt-12 flex justify-between px-10"><div className="text-center"><p>Mengetahui,</p><p className="font-bold">Kepala Sekolah</p><div className="h-20"></div><p>( ........................ )</p></div><div className="text-center"><p>Dibuat Oleh,</p><p className="font-bold">Bendahara</p><div className="h-20"></div><p>( {userData?.displayName || "........................"} )</p></div></div>
      </div>
    </div>
  );
}

export default TreasurerDashboard;