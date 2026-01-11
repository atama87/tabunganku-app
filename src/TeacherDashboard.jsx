import React, { useState, useEffect } from "react";
import { db } from "./firebase";
import { useAuth } from "./context/AuthContext";
import Navbar from "./components/Navbar"; 
import Pagination from "./components/Pagination"; 
import { 
  doc, onSnapshot, collection, query, where, orderBy,
  writeBatch, increment, serverTimestamp 
} from "firebase/firestore";

function TeacherDashboard() {
  const { userData } = useAuth();
  
  // DATA STATE
  const [classData, setClassData] = useState(null);
  const [teacherProfile, setTeacherProfile] = useState(null);
  const [students, setStudents] = useState([]);
  const [handovers, setHandovers] = useState([]);
  const [loading, setLoading] = useState(true);

  // UI STATE
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(5);
  const [toast, setToast] = useState({ show: false, message: "", type: "success" });
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  // FILTER STATE
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // MODAL STATE
  const [transModal, setTransModal] = useState({ isOpen: false, type: "", student: null, amount: "" });
  const [transDate, setTransDate] = useState(new Date().toISOString().split('T')[0]);
  const [handoverModal, setHandoverModal] = useState({ isOpen: false, amount: "" });
  
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [studentHistory, setStudentHistory] = useState([]);

  const showToast = (message, type = "success") => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ ...toast, show: false }), 3000); 
  };

  // FETCH DATA
  useEffect(() => {
    if (!userData || !userData.uid || !userData.assignedClassId) { setLoading(false); return; }
    setLoading(true);

    try {
        const unsubClass = onSnapshot(doc(db, "classes", userData.assignedClassId), (d) => { if(d.exists()) setClassData(d.data()); });
        const unsubProfile = onSnapshot(doc(db, "users", userData.uid), (d) => { if(d.exists()) setTeacherProfile(d.data()); });
        
        const qStudents = query(collection(db, "students"), where("classId", "==", userData.assignedClassId), orderBy("name"));
        const unsubStudents = onSnapshot(qStudents, (snap) => {
            setStudents(snap.docs.map(d => ({ id: d.id, ...d.data() })));
            setLoading(false);
        });

        const qHandovers = query(collection(db, "cash_handovers"), where("teacherId", "==", userData.uid), orderBy("date", "desc"));
        const unsubHandovers = onSnapshot(qHandovers, (snap) => {
            setHandovers(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        });

        return () => { unsubClass(); unsubProfile(); unsubStudents(); unsubHandovers(); };

    } catch (error) { console.error("Error fetching data:", error); setLoading(false); }
  }, [userData]);

  // LOGIC TRANSAKSI
  const openTransModal = (type, student) => {
      setTransDate(new Date().toISOString().split('T')[0]);
      setTransModal({ isOpen: true, type, student, amount: "" });
  };

  const submitTransaction = async (e) => {
    e.preventDefault();
    const amount = parseInt(transModal.amount.replace(/\./g, ''));
    if (isNaN(amount) || amount <= 0) { showToast("Nominal tidak valid!", "error"); return; }
    const { type, student } = transModal;
    const isDeposit = type === 'DEPOSIT';

    if (!isDeposit && amount > (student.currentBalance || 0)) {
        showToast(`Saldo tidak cukup! (Sisa: Rp ${student.currentBalance?.toLocaleString()})`, "error");
        return;
    }

    try {
      const batch = writeBatch(db);
      const transRef = doc(collection(db, "transactions"));
      const selectedDate = new Date(transDate);
      const now = new Date();
      selectedDate.setHours(now.getHours(), now.getMinutes(), now.getSeconds());

      batch.set(transRef, {
        type, amount, status: isDeposit ? "COMPLETED" : "PENDING",
        studentId: student.id, studentName: student.name, classId: userData.assignedClassId,
        date: selectedDate, createdAt: serverTimestamp(), processedBy: userData.uid
      });

      if (isDeposit) {
          batch.update(doc(db, "students", student.id), { currentBalance: increment(amount) });
          batch.update(doc(db, "classes", userData.assignedClassId), { totalClassBalance: increment(amount) });
          batch.update(doc(db, "aggregates", "school_summary"), { totalSchoolBalance: increment(amount) });
          batch.update(doc(db, "users", userData.uid), { cashOnHand: increment(amount) });
      } else {
          batch.update(doc(db, "aggregates", "school_summary"), { pendingWithdrawalsCount: increment(1) });
      }

      await batch.commit();
      setTransModal({ isOpen: false, type: "", student: null, amount: "" });
      showToast(isDeposit ? "Setoran berhasil!" : "Penarikan diajukan!", "success");
    } catch (e) { showToast("Gagal: " + e.message, "error"); }
  };

  const submitHandover = async (e) => {
    e.preventDefault();
    const amount = parseInt(handoverModal.amount.replace(/\./g, ''));
    const currentCash = teacherProfile?.cashOnHand || 0;
    if (isNaN(amount) || amount <= 0) return showToast("Nominal salah", "error");
    if (amount > currentCash) return showToast(`Saldo kurang! Sisa: Rp ${currentCash.toLocaleString()}`, "error");

    try {
      const batch = writeBatch(db);
      const handoverRef = doc(collection(db, "cash_handovers"));
      batch.set(handoverRef, {
        teacherId: userData.uid, teacherName: userData.displayName, 
        amount, date: serverTimestamp(), status: 'PENDING'
      });
      batch.update(doc(db, "users", userData.uid), { cashOnHand: increment(-amount) });
      await batch.commit();
      setHandoverModal({ isOpen: false, amount: "" });
      showToast("Berhasil disetor ke Bendahara", "success");
    } catch(e) { showToast("Gagal: " + e.message, "error"); }
  };

  const filteredStudents = students.filter(s => {
      const name = s.name ? s.name.toLowerCase() : ""; 
      const nisn = s.nisn ? s.nisn.toString() : "";    
      const search = searchTerm.toLowerCase();
      return name.includes(search) || nisn.includes(search);
  });

  // FILTER TANGGAL
  const getFilteredList = (list) => {
    if (!startDate && !endDate) return list;
    return list.filter(item => {
        const itemDate = item.date?.toDate();
        if (!itemDate) return false;
        const start = startDate ? new Date(startDate) : new Date('2000-01-01');
        const end = endDate ? new Date(endDate) : new Date();
        start.setHours(0, 0, 0, 0); end.setHours(23, 59, 59, 999);
        return itemDate >= start && itemDate <= end;
    });
  };

  const filteredHandovers = getFilteredList(handovers);
  const currentHandovers = filteredHandovers.slice((currentPage-1)*itemsPerPage, currentPage*itemsPerPage);
  const filteredStudentHistory = getFilteredList(studentHistory);

  useEffect(() => {
    setStudentHistory([]); 
    if (!selectedStudent) { setStartDate(""); setEndDate(""); return; }
    const q = query(collection(db, "transactions"), where("studentId", "==", selectedStudent.id), orderBy("date", "desc"));
    const unsub = onSnapshot(q, (snap) => setStudentHistory(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
    return () => unsub();
  }, [selectedStudent]);

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-blue-50 text-indigo-600 font-bold">Memuat Data...</div>;

  return (
    <div className="min-h-screen bg-[#F3F4F6] pb-24 font-sans text-gray-800">
      <Navbar />
      
      {/* CSS KHUSUS HIDE SCROLLBAR */}
      <style>{`
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>

      {toast.show && <div className={`fixed top-6 left-1/2 transform -translate-x-1/2 z-[100] px-6 py-3 rounded-full shadow-2xl text-white font-bold animate-bounce flex items-center gap-3 ${toast.type === 'error' ? 'bg-red-500' : 'bg-emerald-500'}`}><span>{toast.type === 'error' ? '⚠️' : '✨'}</span>{toast.message}</div>}

      <div className="max-w-md mx-auto px-4 mt-6 space-y-6 md:max-w-6xl">
        
        {/* HEADER CARDS */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-purple-600 to-purple-800 p-6 text-white shadow-xl shadow-purple-500/20">
                <div className="relative z-10 flex flex-col justify-between h-full">
                    <div className="flex justify-between items-start"><div><p className="text-xs font-medium text-purple-200 uppercase tracking-wider">Kelas Anda</p><h2 className="text-2xl font-bold mt-1">{classData?.name || "Memuat..."}</h2></div><div className="h-10 w-10 bg-white/20 rounded-full flex items-center justify-center backdrop-blur-sm">🏫</div></div>
                    <div className="mt-8"><p className="text-sm text-purple-200">Total Tabungan Siswa</p><p className="text-3xl font-extrabold tracking-tight">Rp {classData?.totalClassBalance?.toLocaleString("id-ID") || 0}</p></div>
                </div>
                <div className="absolute -top-10 -right-10 w-40 h-40 bg-white/10 rounded-full blur-2xl"></div>
            </div>

            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-orange-400 via-pink-500 to-rose-500 p-6 text-white shadow-xl shadow-orange-500/20">
                <div className="relative z-10">
                    <div className="flex justify-between items-start"><div><p className="text-xs font-medium text-orange-100 uppercase tracking-wider">Dompet Fisik</p><h2 className="text-xl font-bold mt-1">Uang di Tangan</h2></div><div className="h-10 w-10 bg-white/20 rounded-full flex items-center justify-center backdrop-blur-sm">👋</div></div>
                    <div className="mt-6 flex items-end justify-between"><div><p className="text-3xl font-extrabold">Rp {teacherProfile?.cashOnHand?.toLocaleString("id-ID") || 0}</p><p className="text-xs text-orange-100 mt-1">Belum disetor ke Bendahara</p></div><button onClick={() => setHandoverModal({ isOpen: true, amount: "" })} className="bg-white text-rose-600 px-4 py-2 rounded-full text-xs font-bold shadow-lg hover:bg-gray-50 active:scale-95 transition">Setor Sekarang</button></div>
                </div>
            </div>
        </div>

        {/* SEARCH BAR */}
        <div className="sticky top-20 z-30">
            <div className="relative shadow-xl shadow-gray-200/50 rounded-2xl bg-white"><div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none"><svg className="h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg></div><input type="text" className="block w-full pl-11 pr-4 py-4 rounded-2xl text-gray-700 bg-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition" placeholder="Cari siswa..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} /></div>
        </div>

        {/* === STUDENT SLIDER (GESER HORISONTAL) === */}
        <div>
            <h3 className="text-gray-500 font-bold text-sm uppercase mb-3 ml-2 tracking-wider flex items-center gap-2">
                <span>🎒</span> Daftar Siswa (Geser)
            </h3>
            
            <div className="flex gap-4 overflow-x-auto pb-6 snap-x no-scrollbar">
                {filteredStudents.map((s) => (
                    <div key={s.id} className="min-w-[85vw] md:min-w-[320px] snap-center bg-white rounded-3xl p-5 shadow-lg shadow-gray-100/50 border border-gray-100 flex flex-col justify-between">
                        
                        {/* Header Kartu */}
                        <div className="flex justify-between items-start mb-4">
                            <div className="flex items-center gap-3">
                                <div className={`h-12 w-12 rounded-full flex items-center justify-center font-bold text-white text-lg ${s.gender === 'P' ? 'bg-pink-400 shadow-pink-200 shadow-md' : 'bg-blue-400 shadow-blue-200 shadow-md'}`}>
                                    {(s.name || "?").charAt(0)}
                                </div>
                                <div>
                                    <h4 className="font-bold text-gray-800 line-clamp-1 text-lg">{s.name || "Tanpa Nama"}</h4>
                                    <p className="text-xs text-gray-400 font-mono tracking-wider">{s.nisn || "-"}</p>
                                </div>
                            </div>
                        </div>

                        {/* Saldo Display */}
                        <div className="bg-gray-50 rounded-2xl p-4 mb-5 text-center border border-gray-100">
                            <p className="text-[10px] text-gray-400 uppercase tracking-wide mb-1 font-bold">Saldo Tabungan</p>
                            <p className="text-3xl font-black text-gray-800 tracking-tight">Rp {s.currentBalance?.toLocaleString("id-ID") || 0}</p>
                        </div>

                        {/* Tombol Aksi */}
                        <div className="space-y-3">
                            <div className="grid grid-cols-2 gap-3">
                                <button onClick={() => openTransModal('DEPOSIT', s)} className="py-3 rounded-xl bg-emerald-50 text-emerald-600 font-bold text-sm hover:bg-emerald-500 hover:text-white transition shadow-sm border border-emerald-100">
                                    + Setor
                                </button>
                                <button onClick={() => openTransModal('WITHDRAWAL', s)} className="py-3 rounded-xl bg-orange-50 text-orange-600 font-bold text-sm hover:bg-orange-500 hover:text-white transition shadow-sm border border-orange-100">
                                    - Tarik
                                </button>
                            </div>
                            <button onClick={() => setSelectedStudent(s)} className="w-full py-2 text-xs text-gray-400 font-bold hover:text-indigo-600 transition uppercase tracking-widest border-t border-gray-50 mt-2">
                                Lihat Riwayat
                            </button>
                        </div>

                    </div>
                ))}
                
                {filteredStudents.length === 0 && !loading && (
                    <div className="min-w-full text-center py-12 text-gray-400 bg-white rounded-3xl border border-dashed border-gray-200">
                        <span className="text-4xl block mb-2">🤷‍♂️</span>
                        Tidak ada siswa ditemukan.
                    </div>
                )}
            </div>
        </div>

        {/* === RIWAYAT SETOR (ACCORDION) === */}
        <div className="bg-white rounded-3xl shadow-lg shadow-gray-200/50 border border-gray-100 overflow-hidden">
            <button onClick={() => setIsHistoryOpen(!isHistoryOpen)} className="w-full p-6 flex justify-between items-center bg-white hover:bg-gray-50 transition active:bg-gray-100">
                <div className="text-left"><h3 className="font-bold text-gray-800 flex items-center gap-2">📄 Riwayat Setor ke Bendahara</h3><p className="text-xs text-gray-400 mt-1">Klik untuk melihat daftar setoran Anda</p></div>
                <div className={`transition-transform duration-300 ${isHistoryOpen ? 'rotate-180' : ''}`}><svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5 text-gray-400"><path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" /></svg></div>
            </button>
            
            {isHistoryOpen && (
                <div className="animate-fade-in border-t border-gray-100">
                    {/* FILTER TANGGAL */}
                    <div className="p-4 bg-gray-50 flex gap-2 overflow-x-auto no-scrollbar">
                        <input type="date" className="bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs font-bold text-gray-600 focus:outline-none focus:border-indigo-500" value={startDate} onChange={e=>setStartDate(e.target.value)} placeholder="Mulai" />
                        <span className="self-center text-gray-400">-</span>
                        <input type="date" className="bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs font-bold text-gray-600 focus:outline-none focus:border-indigo-500" value={endDate} onChange={e=>setEndDate(e.target.value)} placeholder="Sampai" />
                        {(startDate || endDate) && <button onClick={()=>{setStartDate("");setEndDate("")}} className="px-3 py-2 bg-gray-200 rounded-lg text-xs font-bold text-gray-500 hover:bg-gray-300">Reset</button>}
                    </div>

                    <div className="divide-y divide-gray-50">
                        {filteredHandovers.length === 0 ? (
                            <div className="p-8 text-center text-gray-400 text-sm">Tidak ada riwayat pada tanggal ini.</div>
                        ) : (
                            currentHandovers.map(h => (
                                <div key={h.id} className="p-4 flex justify-between items-center hover:bg-gray-50 transition">
                                    <div className="flex items-center gap-3">
                                        <div className="h-10 w-10 rounded-full bg-indigo-50 flex items-center justify-center text-indigo-500">💸</div>
                                        <div><p className="font-bold text-gray-700 text-sm">Setor Tunai</p><p className="text-xs text-gray-400">{h.date?.toDate().toLocaleDateString("id-ID")}</p></div>
                                    </div>
                                    <div className="text-right">
                                        <p className="font-bold text-gray-800">Rp {h.amount.toLocaleString("id-ID")}</p>
                                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${h.status === 'CONFIRMED' ? 'bg-green-100 text-green-600' : 'bg-yellow-100 text-yellow-600'}`}>{h.status === 'CONFIRMED' ? 'Diterima' : 'Proses'}</span>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                    {filteredHandovers.length > 0 && (<div className="p-2 bg-gray-50"><Pagination itemsPerPage={itemsPerPage} totalItems={filteredHandovers.length} paginate={setCurrentPage} currentPage={currentPage} /></div>)}
                </div>
            )}
        </div>
      </div>

      {/* MODAL TRANSAKSI & HANDOVER (Tidak Berubah) */}
      {transModal.isOpen && (<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4 animate-fade-in"><div className="bg-white rounded-[2rem] shadow-2xl w-full max-w-sm overflow-hidden"><div className={`p-6 text-white text-center ${transModal.type === 'DEPOSIT' ? 'bg-gradient-to-r from-emerald-400 to-teal-500' : 'bg-gradient-to-r from-orange-400 to-rose-500'}`}><h2 className="font-bold uppercase tracking-widest text-sm">{transModal.type === 'DEPOSIT' ? 'Setor Tabungan' : 'Tarik Tunai'}</h2><p className="text-xl font-bold mt-1">{transModal.student?.name}</p></div><form onSubmit={submitTransaction} className="p-6 space-y-4"><div><label className="text-xs font-bold text-gray-400 uppercase block mb-2">Nominal (Rp)</label><input autoFocus type="number" className="w-full bg-gray-50 border-none rounded-2xl px-4 py-4 text-3xl font-black text-center text-gray-800 focus:ring-2 focus:ring-indigo-200 outline-none" placeholder="0" value={transModal.amount} onChange={(e) => setTransModal({...transModal, amount: e.target.value})} /></div><div><label className="text-xs font-bold text-gray-400 uppercase block mb-2">Tanggal</label><input type="date" className="w-full bg-gray-50 border-none rounded-2xl px-4 py-3 text-center font-bold text-gray-600 focus:ring-2 focus:ring-indigo-200 outline-none" value={transDate} onChange={(e) => setTransDate(e.target.value)} max={new Date().toISOString().split('T')[0]} /></div><div className="grid grid-cols-2 gap-3 pt-2"><button type="button" onClick={() => setTransModal({...transModal, isOpen:false})} className="py-4 rounded-xl font-bold text-gray-500 bg-gray-100 hover:bg-gray-200 transition">Batal</button><button type="submit" className={`py-4 rounded-xl font-bold text-white shadow-lg transform active:scale-95 transition ${transModal.type === 'DEPOSIT' ? 'bg-emerald-500 hover:bg-emerald-600 shadow-emerald-200' : 'bg-orange-500 hover:bg-orange-600 shadow-orange-200'}`}>Simpan</button></div></form></div></div>)}
      {handoverModal.isOpen && (<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4 animate-fade-in"><div className="bg-white rounded-[2rem] shadow-2xl w-full max-w-sm overflow-hidden"><div className="p-6 bg-gradient-to-r from-indigo-500 to-purple-600 text-white text-center"><h2 className="font-bold uppercase tracking-widest text-sm">Setor ke Bendahara</h2><p className="text-xs opacity-80 mt-1">Pindahkan uang fisik ke kas sekolah</p></div><form onSubmit={submitHandover} className="p-6"><div className="bg-indigo-50 rounded-xl p-3 text-center mb-6 border border-indigo-100"><p className="text-xs text-indigo-400 uppercase mb-1">Saldo Fisik Anda</p><p className="text-2xl font-black text-indigo-700">Rp {teacherProfile?.cashOnHand?.toLocaleString() || 0}</p></div><input autoFocus type="number" className="w-full bg-gray-50 border-none rounded-2xl px-4 py-4 text-3xl font-black text-center text-gray-800 focus:ring-2 focus:ring-indigo-200 outline-none mb-6" placeholder="0" value={handoverModal.amount} onChange={(e) => setHandoverModal({...handoverModal, amount: e.target.value})} /><div className="grid grid-cols-2 gap-3"><button type="button" onClick={() => setHandoverModal({...handoverModal, isOpen:false})} className="py-4 rounded-xl font-bold text-gray-500 bg-gray-100 hover:bg-gray-200 transition">Batal</button><button type="submit" className="py-4 rounded-xl font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-lg shadow-indigo-200 transition">Kirim</button></div></form></div></div>)}

      {/* MODAL DETAIL RIWAYAT (DENGAN FILTER) */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4 animate-fade-in">
          <div className="bg-white rounded-[2rem] shadow-2xl w-full max-w-lg max-h-[80vh] flex flex-col overflow-hidden">
            <div className="p-6 bg-gradient-to-r from-blue-600 to-indigo-600 text-white flex justify-between items-center"><div><h2 className="font-bold text-lg uppercase tracking-wide">Riwayat Tabungan</h2><p className="text-sm opacity-90">{selectedStudent.name || "Siswa"}</p></div><button onClick={() => setSelectedStudent(null)} className="w-8 h-8 flex items-center justify-center bg-white/20 rounded-full hover:bg-white/30 transition">&times;</button></div>
            
            {/* FILTER DI MODAL SISWA */}
            <div className="p-3 bg-gray-50 border-b border-gray-100 flex gap-2">
                 <input type="date" className="flex-1 bg-white border border-gray-200 rounded-lg px-2 py-2 text-xs font-bold text-gray-600" value={startDate} onChange={e=>setStartDate(e.target.value)} />
                 <span className="self-center text-gray-400">-</span>
                 <input type="date" className="flex-1 bg-white border border-gray-200 rounded-lg px-2 py-2 text-xs font-bold text-gray-600" value={endDate} onChange={e=>setEndDate(e.target.value)} />
                 {(startDate || endDate) && <button onClick={()=>{setStartDate("");setEndDate("")}} className="px-3 bg-gray-200 rounded-lg text-xs font-bold text-gray-500">Reset</button>}
            </div>

            <div className="overflow-y-auto flex-1 p-0">{filteredStudentHistory.length === 0 ? (<div className="p-10 text-center text-gray-400">Tidak ada transaksi pada periode ini.</div>) : (<table className="w-full text-sm text-left"><thead className="bg-gray-50 text-gray-500 font-bold text-xs uppercase sticky top-0"><tr><th className="px-6 py-3">Waktu</th><th className="px-6 py-3 text-right">Nominal</th></tr></thead><tbody className="divide-y divide-gray-100">{filteredStudentHistory.map(t => (<tr key={t.id} className="hover:bg-gray-50 transition"><td className="px-6 py-4"><div className={`font-bold text-xs mb-1 ${t.type==='DEPOSIT'?'text-emerald-600':'text-orange-600'}`}>{t.type==='DEPOSIT'?'SETORAN':'PENARIKAN'}</div><div className="text-gray-400 text-xs">{t.date?.toDate().toLocaleDateString("id-ID", {day: 'numeric', month: 'short', year: 'numeric',hour: '2-digit', minute:'2-digit'})}</div></td><td className={`px-6 py-4 text-right font-black ${t.type==='DEPOSIT'?'text-emerald-600':'text-orange-600'}`}>{t.type==='DEPOSIT'?'+':'-'} {t.amount.toLocaleString("id-ID")}</td></tr>))}</tbody></table>)}</div>
            <div className="p-4 border-t border-gray-50"><button onClick={() => setSelectedStudent(null)} className="w-full py-3 bg-gray-100 font-bold text-gray-600 rounded-xl hover:bg-gray-200 transition">Tutup</button></div>
          </div>
        </div>
      )}
    </div>
  );
}

export default TeacherDashboard;