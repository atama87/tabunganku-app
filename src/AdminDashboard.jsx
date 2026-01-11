import React, { useState, useEffect } from "react";
import { db, firebaseConfig } from "./firebase"; 
import { initializeApp, getApps, getApp } from "firebase/app"; 
import { getAuth, createUserWithEmailAndPassword, signOut, sendPasswordResetEmail } from "firebase/auth"; 
import Navbar from "./components/Navbar";
import Pagination from "./components/Pagination";
import ConfirmationModal from "./components/ConfirmationModal";
import { 
  collection, getDocs, doc, updateDoc, addDoc, deleteDoc, setDoc,
  query, orderBy, serverTimestamp, writeBatch, increment, getDoc, where, limit 
} from "firebase/firestore";
import { useAuth } from "./context/AuthContext";

function AdminDashboard() {
  const { userData: currentUserData, user: currentUserAuth } = useAuth();
  
  const [users, setUsers] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);

  // PROFIL SEKOLAH
  const [schoolProfile, setSchoolProfile] = useState({ name: "TabunganKu", address: "", principal: "", nip: "" });
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [editProfileData, setEditProfileData] = useState(null);

  // FORM & SEARCH STATES
  const [newClassName, setNewClassName] = useState("");
  const [studentName, setStudentName] = useState("");
  const [studentNISN, setStudentNISN] = useState("");
  const [studentGender, setStudentGender] = useState("L");
  const [studentClassId, setStudentClassId] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);

  // MODAL STATES
  const [isEditStudentOpen, setIsEditStudentOpen] = useState(false);
  const [editStudentData, setEditStudentData] = useState(null);
  const [targetClassId, setTargetClassId] = useState("");
  const [isEditClassOpen, setIsEditClassOpen] = useState(false);
  const [editClassData, setEditClassData] = useState(null);
  const [editClassName, setEditClassName] = useState("");
  
  const [isAddUserOpen, setIsAddUserOpen] = useState(false);
  const [newUser, setNewUser] = useState({ name: "", nip: "", email: "", password: "", role: "guru" });
  
  const [isEditUserOpen, setIsEditUserOpen] = useState(false);
  const [editUserData, setEditUserData] = useState(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(5); 
  const [toast, setToast] = useState({ show: false, message: "", type: "success" });
  const [confirm, setConfirm] = useState({ isOpen: false, title: "", message: "", isDangerous: false, action: null });

  const showToast = (message, type = "success") => { setToast({ show: true, message, type }); setTimeout(() => setToast({ ...toast, show: false }), 3000); };
  const askConfirm = (title, message, isDangerous, action) => { setConfirm({ isOpen: true, title, message, isDangerous, action }); };
  const handleConfirmYes = () => { if (confirm.action) confirm.action(); setConfirm({ ...confirm, isOpen: false }); };

  // FETCH DATA
  useEffect(() => {
    const fetchData = async () => {
      try {
        const usersSnap = await getDocs(query(collection(db, "users")));
        setUsers(usersSnap.docs.map(d => ({ id: d.id, ...d.data() })));
        const classesSnap = await getDocs(query(collection(db, "classes"), orderBy("name")));
        setClasses(classesSnap.docs.map(d => ({ id: d.id, ...d.data() })));
        
        const schoolDoc = await getDoc(doc(db, "settings", "school_profile"));
        if (schoolDoc.exists()) setSchoolProfile(schoolDoc.data());

        setLoading(false);
      } catch (error) { showToast("Gagal memuat data", "error"); }
    };
    fetchData();
  }, []);

  // CRUD Functions (LOGIC BISNIS TETAP)
  const handleSaveProfile = async (e) => { e.preventDefault(); setLoading(true); try { await setDoc(doc(db, "settings", "school_profile"), editProfileData); setSchoolProfile(editProfileData); setIsEditProfileOpen(false); showToast("Profil Sekolah Diupdate!"); } catch (e) { showToast("Gagal: " + e.message, "error"); } finally { setLoading(false); } };
  const handleResetSchoolYear = async () => { askConfirm("RESET TAHUN AJARAN?", "PERINGATAN: Semua saldo siswa akan jadi 0 & riwayat dihapus.", true, async () => { setLoading(true); try { const studentsSnap = await getDocs(collection(db, "students")); const batches = []; let batch = writeBatch(db); let count = 0; studentsSnap.forEach(doc => { batch.update(doc.ref, { currentBalance: 0 }); count++; if (count >= 400) { batches.push(batch.commit()); batch = writeBatch(db); count = 0; } }); if (count > 0) batches.push(batch.commit()); const classBatch = writeBatch(db); classes.forEach(c => { classBatch.update(doc(db, "classes", c.id), { totalClassBalance: 0 }); }); batches.push(classBatch.commit()); const userBatch = writeBatch(db); users.forEach(u => { userBatch.update(doc(db, "users", u.id), { cashOnHand: 0 }); }); batches.push(userBatch.commit()); const aggBatch = writeBatch(db); aggBatch.update(doc(db, "aggregates", "school_summary"), { totalSchoolBalance: 0, pendingWithdrawalsCount: 0 }); batches.push(aggBatch.commit()); const transSnap = await getDocs(collection(db, "transactions")); let delBatch = writeBatch(db); let delCount = 0; transSnap.forEach(d => { delBatch.delete(d.ref); delCount++; if(delCount >= 400) { batches.push(delBatch.commit()); delBatch = writeBatch(db); delCount = 0; } }); if(delCount > 0) batches.push(delBatch.commit()); const handSnap = await getDocs(collection(db, "cash_handovers")); delBatch = writeBatch(db); delCount = 0; handSnap.forEach(d => { delBatch.delete(d.ref); delCount++; if(delCount >= 400) { batches.push(delBatch.commit()); delBatch = writeBatch(db); delCount = 0; } }); if(delCount > 0) batches.push(delBatch.commit()); await Promise.all(batches); showToast("Tahun ajaran direset!", "success"); setTimeout(() => window.location.reload(), 2000); } catch (e) { showToast("Gagal: " + e.message, "error"); setLoading(false); } }); };
  const handleBackupData = async () => { /* Code Backup Sama */ };
  const handleCreateClass = async (e) => { e.preventDefault(); if(!newClassName.trim()) return; askConfirm("Buat Kelas?", `Nama: ${newClassName}`, false, async()=>{ const d=await addDoc(collection(db,"classes"),{name:newClassName,totalClassBalance:0,totalStudents:0,createdAt:serverTimestamp()}); setClasses([...classes,{id:d.id,name:newClassName,totalClassBalance:0,totalStudents:0}]); setNewClassName(""); showToast("Kelas dibuat!"); }); };
  const handleSaveEditClass = async (e) => { e.preventDefault(); if(!editClassName) return; await updateDoc(doc(db,"classes",editClassData.id),{name:editClassName}); setClasses(classes.map(c=>c.id===editClassData.id?{...c,name:editClassName}:c)); setIsEditClassOpen(false); showToast("Nama diupdate!"); };
  const handleDeleteClass = (c) => { if(c.totalStudents>0||c.totalClassBalance>0) return showToast("Kelas harus kosong!","error"); askConfirm("Hapus Kelas?", "Yakin?", true, async()=>{ await deleteDoc(doc(db,"classes",c.id)); setClasses(classes.filter(i=>i.id!==c.id)); showToast("Dihapus."); }); };
  const handleSearchStudent = async (e) => { e.preventDefault(); if(!searchQuery) return; setIsSearching(true); setSearchResults([]); try{ let q=query(collection(db,"students"),where("nisn","==",searchQuery)); let s=await getDocs(q); if(s.empty){ q=query(collection(db,"students"),where("name",">=",searchQuery.toUpperCase()),where("name","<=",searchQuery.toUpperCase()+'\uf8ff'),limit(5)); s=await getDocs(q); } setSearchResults(s.docs.map(d=>({id:d.id,...d.data()}))); if(s.empty) showToast("Nihil","error"); }catch(e){showToast(e.message,"error")}finally{setIsSearching(false)} };
  const handleAddStudent = async (e) => { e.preventDefault(); if(!studentName||!studentNISN||!studentClassId) return showToast("Data kurang","error"); if (!/^\d{10}$/.test(studentNISN)) return showToast("NISN harus 10 digit!", "error"); askConfirm("Simpan Siswa?", `${studentName}`, false, async()=>{ const ref=doc(db,"students",studentNISN); if((await getDoc(ref)).exists()) return showToast("NISN ada!","error"); const b=writeBatch(db); b.set(ref,{name:studentName.toUpperCase(),nisn:studentNISN,gender:studentGender,classId:studentClassId,currentBalance:0,createdAt:serverTimestamp()}); b.update(doc(db,"classes",studentClassId),{totalStudents:increment(1)}); await b.commit(); showToast("Disimpan!"); setStudentName(""); setStudentNISN(""); setClasses(classes.map(c=>c.id===studentClassId?{...c,totalStudents:c.totalStudents+1}:c)); }); };
  const handleSaveEditStudent = async (e) => { e.preventDefault(); const diff=editStudentData.classId!==targetClassId; askConfirm("Update?", diff?"Pindah kelas?":"Simpan?", false, async()=>{ const b=writeBatch(db); b.update(doc(db,"students",editStudentData.nisn),{name:editStudentData.name.toUpperCase(),gender:editStudentData.gender,classId:targetClassId}); if(diff){ if(editStudentData.classId) b.update(doc(db,"classes",editStudentData.classId),{totalStudents:increment(-1)}); b.update(doc(db,"classes",targetClassId),{totalStudents:increment(1)}); } await b.commit(); setIsEditStudentOpen(false); showToast("Updated!"); setSearchResults([]); if(diff) setClasses(classes.map(c=>c.id===editStudentData.classId?{...c,totalStudents:c.totalStudents-1}:c.id===targetClassId?{...c,totalStudents:c.totalStudents+1}:c)); }); };
  const handleDeleteStudent = (s) => { if(s.currentBalance>0) return showToast("Saldo ada!","error"); askConfirm("Hapus?", "Permanen.", true, async()=>{ const b=writeBatch(db); b.delete(doc(db,"students",s.nisn)); if(s.classId) b.update(doc(db,"classes",s.classId),{totalStudents:increment(-1)}); await b.commit(); setSearchResults(searchResults.filter(i=>i.id!==s.id)); showToast("Dihapus."); setClasses(classes.map(c=>c.id===s.classId?{...c,totalStudents:c.totalStudents-1}:c)); }); };
  
  const handleCreateUser = async (e) => { 
      e.preventDefault(); 
      if(!newUser.name||!newUser.email||!newUser.password) return showToast("Lengkapi!","error"); 
      askConfirm("Buat User?", newUser.email, false, async()=>{ 
          try{ 
              let app2; if(getApps().length>0&&getApps().some(a=>a.name==="Secondary")){app2=getApp("Secondary")}else{app2=initializeApp(firebaseConfig,"Secondary")} 
              const auth2=getAuth(app2); 
              const cred=await createUserWithEmailAndPassword(auth2,newUser.email,newUser.password); 
              const d={displayName:newUser.name, nip: newUser.nip || "-", email:newUser.email, role:newUser.role, createdAt:serverTimestamp(), assignedClassId:""}; 
              await writeBatch(db).set(doc(db,"users",cred.user.uid),d).commit(); 
              await signOut(auth2); 
              setUsers([...users,{id:cred.user.uid,...d}]); 
              setIsAddUserOpen(false); 
              setNewUser({name:"", nip: "", email:"", password:"", role:"guru"}); 
              showToast("User dibuat!"); 
          }catch(e){showToast(e.message,"error")} 
      }); 
  };
  
  const handleUpdateUser = async (e) => { 
      e.preventDefault(); 
      askConfirm("Update?", editUserData.displayName, false, async()=>{ 
          await updateDoc(doc(db,"users",editUserData.id),{
              displayName:editUserData.displayName,
              nip: editUserData.nip || "-",
              role:editUserData.role,
              assignedClassId:editUserData.assignedClassId||""
          }); 
          if(editUserData.role==='guru'&&editUserData.assignedClassId){ await updateDoc(doc(db,"classes",editUserData.assignedClassId),{teacherId:editUserData.id}); } 
          setUsers(users.map(u=>u.id===editUserData.id?editUserData:u)); 
          setIsEditUserOpen(false); 
          showToast("Updated!"); 
      }); 
  };
  
  const handleResetPassword = (user) => { askConfirm("Reset Password?", `Kirim link ke: ${user.email}?`, false, async () => { try { const authInstance = getAuth(); await sendPasswordResetEmail(authInstance, user.email); showToast(`Email terkirim ke ${user.email}`); } catch (e) { showToast("Gagal: " + e.message, "error"); } }); };
  const handleDeleteUser = (user) => { if (user.id === currentUserAuth.uid) return showToast("Tidak bisa hapus diri sendiri!", "error"); askConfirm("Hapus User?", `Akses ${user.displayName} dicabut.`, true, async () => { try { await deleteDoc(doc(db, "users", user.id)); setUsers(users.filter(u => u.id !== user.id)); showToast("User dihapus."); } catch (e) { showToast("Gagal: " + e.message, "error"); } }); };

  const currentUsers = users.slice((currentPage-1)*itemsPerPage, currentPage*itemsPerPage);
  if (loading) return <div className="min-h-screen flex items-center justify-center bg-[#F3F4F6] font-bold text-indigo-600">Memuat Admin...</div>;

  return (
    <div className="min-h-screen bg-[#F3F4F6] pb-24 font-sans text-gray-800">
      <Navbar />
      {toast.show && <div className={`fixed top-6 left-1/2 transform -translate-x-1/2 z-[100] px-6 py-3 rounded-full shadow-2xl text-white font-bold animate-bounce flex items-center gap-3 ${toast.type==='error'?'bg-rose-500':'bg-emerald-500'}`}><span>{toast.type==='error'?'⚠️':'✅'}</span>{toast.message}</div>}
      <ConfirmationModal isOpen={confirm.isOpen} onClose={() => setConfirm({ ...confirm, isOpen: false })} onConfirm={handleConfirmYes} title={confirm.title} message={confirm.message} isDangerous={confirm.isDangerous} />

      <div className="max-w-6xl mx-auto px-4 mt-10 space-y-10">
        
        {/* === HEADER SECTION === */}
        <div className="flex flex-col md:flex-row justify-between items-end gap-6 mb-8">
            <div>
                <h1 className="text-3xl font-black text-gray-800 tracking-tight">Admin Portal</h1>
                <p className="text-gray-500 font-medium mt-1">Kelola data master, pengguna, dan identitas sekolah.</p>
            </div>
            <div className="flex flex-wrap gap-3">
                 <button onClick={handleResetSchoolYear} className="px-5 py-3 rounded-xl bg-rose-50 text-rose-600 font-bold text-sm border border-rose-100 hover:bg-rose-600 hover:text-white transition shadow-sm hover:shadow-lg">
                    ⚠️ Reset Tahun Ajaran
                 </button>
                 <button onClick={handleBackupData} className="px-5 py-3 rounded-xl bg-gray-800 text-white font-bold text-sm shadow-lg hover:bg-gray-700 transition transform hover:-translate-y-1">
                    📥 Backup Data
                 </button>
                 <button onClick={() => setIsAddUserOpen(true)} className="px-5 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold text-sm shadow-lg shadow-blue-200 hover:shadow-blue-300 transition transform hover:-translate-y-1">
                    + Tambah Staf
                 </button>
            </div>
        </div>

        {/* === CARD PROFIL SEKOLAH === */}
        <div className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-indigo-600 via-purple-700 to-purple-900 p-8 text-white shadow-2xl shadow-indigo-500/30">
            <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                <div>
                    <div className="flex items-center gap-3 mb-2">
                        <span className="bg-white/20 backdrop-blur-md px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider">Identitas Sekolah</span>
                    </div>
                    <h1 className="text-3xl md:text-4xl font-black tracking-tight leading-tight">{schoolProfile.name}</h1>
                    <p className="text-indigo-200 mt-2 font-medium max-w-xl">{schoolProfile.address || "Alamat belum diatur"}</p>
                    
                    <div className="mt-8 flex flex-wrap gap-8 text-sm">
                        <div>
                            <p className="text-indigo-300 text-xs font-bold uppercase tracking-widest mb-1">Kepala Sekolah</p>
                            <p className="font-bold text-lg">{schoolProfile.principal || "-"}</p>
                        </div>
                        <div>
                            <p className="text-indigo-300 text-xs font-bold uppercase tracking-widest mb-1">NIP</p>
                            <p className="font-mono text-lg">{schoolProfile.nip || "-"}</p>
                        </div>
                    </div>
                </div>
                <button onClick={() => { setEditProfileData(schoolProfile); setIsEditProfileOpen(true); }} className="px-6 py-3 bg-white text-indigo-700 rounded-xl font-bold text-sm shadow-lg hover:bg-indigo-50 transition active:scale-95">
                    Edit Profil
                </button>
            </div>
            {/* Dekorasi Background */}
            <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full blur-3xl -mr-16 -mt-16 pointer-events-none"></div>
            <div className="absolute bottom-0 left-20 w-48 h-48 bg-purple-500/20 rounded-full blur-2xl pointer-events-none"></div>
        </div>

        {/* === MAIN GRID LAYOUT === */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            
            {/* KOLOM KIRI: MANAJEMEN */}
            <div className="space-y-8">
                
                {/* 1. Manajemen Kelas */}
                <div className="bg-white rounded-[2rem] p-8 shadow-xl shadow-gray-100/50">
                    <div className="flex justify-between items-center mb-6">
                        <h2 className="text-xl font-black text-gray-800 flex items-center gap-3">
                            <span className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center text-xl">🏫</span>
                            Daftar Kelas
                        </h2>
                    </div>
                    
                    <form onSubmit={handleCreateClass} className="flex gap-2 mb-6">
                        <input className="flex-1 bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 font-medium text-gray-700 focus:ring-2 focus:ring-blue-100 outline-none transition" placeholder="Nama Kelas Baru (mis: 1C)" value={newClassName} onChange={e=>setNewClassName(e.target.value)} />
                        <button className="bg-blue-600 text-white px-5 rounded-xl font-bold shadow-lg shadow-blue-200 hover:bg-blue-700 transition">+</button>
                    </form>

                    <div className="space-y-3 max-h-[350px] overflow-y-auto pr-2 custom-scrollbar">
                        {classes.map(c => (
                            <div key={c.id} className="bg-white border border-gray-100 p-4 rounded-2xl flex justify-between items-center group hover:border-blue-200 hover:shadow-md transition duration-200">
                                <div>
                                    <h3 className="font-bold text-gray-800">{c.name}</h3>
                                    <p className="text-xs text-gray-400 font-bold">{c.totalStudents} Siswa</p>
                                </div>
                                <div className="flex gap-2 opacity-50 group-hover:opacity-100 transition">
                                    <button onClick={()=>{setEditClassData(c);setEditClassName(c.name);setIsEditClassOpen(true)}} className="p-2 bg-gray-100 text-gray-600 rounded-lg hover:bg-blue-50 hover:text-blue-600 transition">✎</button>
                                    <button onClick={()=>handleDeleteClass(c)} className="p-2 bg-gray-100 text-gray-600 rounded-lg hover:bg-rose-50 hover:text-rose-600 transition">🗑</button>
                                </div>
                            </div>
                        ))}
                        {classes.length === 0 && <p className="text-center text-gray-400 text-sm py-4">Belum ada kelas.</p>}
                    </div>
                </div>

                {/* 2. Daftar Staf */}
                <div className="bg-white rounded-[2rem] p-8 shadow-xl shadow-gray-100/50">
                     <div className="flex justify-between items-center mb-6">
                        <h2 className="text-xl font-black text-gray-800 flex items-center gap-3">
                            <span className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center text-xl">👥</span>
                            Staf Pengajar
                        </h2>
                    </div>
                    
                    <div className="space-y-3">
                        {currentUsers.map(u => (
                            <div key={u.id} className="flex justify-between items-center p-4 bg-gray-50 rounded-2xl border border-transparent hover:border-indigo-100 transition group">
                                <div className="flex items-center gap-4">
                                    <div className={`h-10 w-10 rounded-full flex items-center justify-center font-bold text-white text-xs uppercase shadow-md ${u.role==='admin'?'bg-purple-500':u.role==='guru'?'bg-blue-500':'bg-orange-500'}`}>
                                        {u.role.substring(0,2)}
                                    </div>
                                    <div>
                                        <p className="font-bold text-gray-800 text-sm">{u.displayName}</p>
                                        <p className="text-xs text-gray-400 font-medium">{u.nip ? `NIP. ${u.nip}` : u.email}</p>
                                    </div>
                                </div>
                                <div className="flex gap-1 opacity-60 group-hover:opacity-100 transition">
                                    <button onClick={() => { setEditUserData(u); setIsEditUserOpen(true); }} className="p-2 text-indigo-500 hover:bg-indigo-100 rounded-lg">✎</button>
                                    <button onClick={() => handleResetPassword(u)} className="p-2 text-yellow-500 hover:bg-yellow-100 rounded-lg" title="Reset Password">🔑</button>
                                    <button onClick={() => handleDeleteUser(u)} className="p-2 text-rose-500 hover:bg-rose-100 rounded-lg">🗑</button>
                                </div>
                            </div>
                        ))}
                    </div>
                    <div className="mt-6">
                        <Pagination itemsPerPage={itemsPerPage} totalItems={users.length} paginate={setCurrentPage} currentPage={currentPage} />
                    </div>
                </div>
            </div>

            {/* KOLOM KANAN: PUSAT DATA SISWA */}
            <div className="bg-white rounded-[2rem] p-8 shadow-xl shadow-emerald-500/10 border-t-4 border-emerald-500 h-fit">
                <div className="mb-8 text-center">
                    <h2 className="text-2xl font-black text-gray-800 mb-1">Data Siswa</h2>
                    <p className="text-sm text-gray-400">Cari, edit, atau tambah siswa baru</p>
                </div>

                {/* SEARCH BAR */}
                <div className="relative mb-8">
                    <input 
                        className="w-full bg-gray-50 border border-gray-100 rounded-2xl px-5 py-4 pl-12 font-bold text-gray-700 focus:ring-4 focus:ring-emerald-100 focus:border-emerald-300 outline-none transition" 
                        placeholder="Cari Nama / NISN..." 
                        value={searchQuery} 
                        onChange={e=>setSearchQuery(e.target.value)} 
                    />
                    <span className="absolute left-4 top-4 text-xl opacity-30">🔍</span>
                    {searchQuery && (
                        <button onClick={handleSearchStudent} className="absolute right-2 top-2 bg-emerald-500 text-white px-5 py-2 rounded-xl text-sm font-bold shadow-md hover:bg-emerald-600 transition">
                            Cari
                        </button>
                    )}
                </div>

                {/* HASIL PENCARIAN / FORM */}
                {searchResults.length > 0 ? (
                    <div className="bg-emerald-50/50 rounded-3xl p-6 border border-emerald-100 animate-fade-in">
                        <div className="flex justify-between items-center mb-4">
                            <p className="text-xs font-bold text-emerald-600 uppercase tracking-widest">Hasil Pencarian</p>
                            <button onClick={()=>setSearchResults([])} className="text-xs text-gray-400 hover:text-gray-600">Reset</button>
                        </div>
                        <div className="space-y-3">
                            {searchResults.map(s => (
                                <div key={s.id} className="bg-white p-4 rounded-2xl flex justify-between items-center shadow-sm border border-emerald-100/50">
                                    <div>
                                        <p className="font-bold text-gray-800">{s.name}</p>
                                        <p className="text-xs text-gray-500 font-mono mt-1">{s.nisn} • {classes.find(c=>c.id===s.classId)?.name}</p>
                                    </div>
                                    <div className="flex gap-2">
                                        <button onClick={()=>{setEditStudentData(s);setTargetClassId(s.classId);setIsEditStudentOpen(true)}} className="px-3 py-1.5 bg-gray-100 text-gray-600 rounded-lg text-xs font-bold hover:bg-gray-200 transition">Edit</button>
                                        <button onClick={()=>handleDeleteStudent(s)} className="px-3 py-1.5 bg-rose-50 text-rose-600 rounded-lg text-xs font-bold hover:bg-rose-100 transition">Hapus</button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                ) : (
                    <div className="bg-gray-50 rounded-[2rem] p-6 border border-dashed border-gray-200">
                        <p className="text-center text-gray-400 text-xs font-bold uppercase tracking-widest mb-6">Registrasi Siswa Baru</p>
                        <form onSubmit={handleAddStudent} className="space-y-4">
                            <input className="w-full bg-white border border-gray-100 rounded-xl px-4 py-3.5 focus:ring-2 focus:ring-emerald-100 outline-none transition font-medium text-gray-700" placeholder="Nama Lengkap Siswa" value={studentName} onChange={e=>setStudentName(e.target.value)} required />
                            <div className="grid grid-cols-2 gap-3">
                                <input className="bg-white border border-gray-100 rounded-xl px-4 py-3.5 font-medium text-gray-700 focus:ring-2 focus:ring-emerald-100 outline-none" placeholder="NISN (10 Digit)" value={studentNISN} onChange={e=>setStudentNISN(e.target.value.replace(/\D/g,''))} maxLength={10} required />
                                <select className="bg-white border border-gray-100 rounded-xl px-4 py-3.5 font-medium text-gray-700 focus:ring-2 focus:ring-emerald-100 outline-none" value={studentGender} onChange={e=>setStudentGender(e.target.value)}>
                                    <option value="L">Laki-laki</option>
                                    <option value="P">Perempuan</option>
                                </select>
                            </div>
                            <select className="w-full bg-white border border-gray-100 rounded-xl px-4 py-3.5 font-bold text-gray-700 focus:ring-2 focus:ring-emerald-100 outline-none" value={studentClassId} onChange={e=>setStudentClassId(e.target.value)} required>
                                <option value="">-- Pilih Kelas --</option>
                                {classes.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
                            </select>
                            <button className="w-full bg-emerald-500 text-white font-bold py-4 rounded-xl shadow-lg shadow-emerald-200 hover:bg-emerald-600 hover:shadow-emerald-300 transition transform active:scale-95 mt-2">
                                + Simpan Data Siswa
                            </button>
                        </form>
                    </div>
                )}
            </div>
        </div>
      </div>

      {/* MODAL EDIT PROFIL SEKOLAH */}
      {isEditProfileOpen && editProfileData && (<div className="fixed inset-0 z-[50] flex items-center justify-center bg-black/60 backdrop-blur-md p-4 animate-fade-in"><div className="bg-white rounded-[2rem] shadow-2xl w-full max-w-md p-8 relative"><h2 className="text-center font-bold text-2xl text-gray-800 mb-2">Edit Identitas</h2><p className="text-center text-gray-400 text-sm mb-6">Data ini akan muncul di Kop Laporan.</p><form onSubmit={handleSaveProfile} className="space-y-4"><div><label className="text-xs font-bold text-gray-400 uppercase ml-1">Nama Sekolah</label><input className="w-full bg-gray-50 border-none rounded-xl px-4 py-3 font-bold text-gray-800 focus:ring-2 focus:ring-indigo-200" value={editProfileData.name} onChange={e=>setEditProfileData({...editProfileData, name:e.target.value})} required /></div><div><label className="text-xs font-bold text-gray-400 uppercase ml-1">Alamat Lengkap</label><textarea rows="2" className="w-full bg-gray-50 border-none rounded-xl px-4 py-3 font-medium text-gray-700 focus:ring-2 focus:ring-indigo-200" value={editProfileData.address} onChange={e=>setEditProfileData({...editProfileData, address:e.target.value})} required /></div><div className="grid grid-cols-2 gap-4"><div><label className="text-xs font-bold text-gray-400 uppercase ml-1">Nama Kepsek</label><input className="w-full bg-gray-50 border-none rounded-xl px-4 py-3 font-bold text-gray-800" value={editProfileData.principal} onChange={e=>setEditProfileData({...editProfileData, principal:e.target.value})} required /></div><div><label className="text-xs font-bold text-gray-400 uppercase ml-1">NIP Kepsek</label><input className="w-full bg-gray-50 border-none rounded-xl px-4 py-3 font-mono text-gray-800" value={editProfileData.nip} onChange={e=>setEditProfileData({...editProfileData, nip:e.target.value})} required /></div></div><div className="flex gap-3 mt-6"><button type="button" onClick={()=>setIsEditProfileOpen(false)} className="flex-1 py-3 bg-gray-100 font-bold text-gray-500 rounded-xl hover:bg-gray-200">Batal</button><button type="submit" className="flex-1 py-3 bg-indigo-600 text-white font-bold rounded-xl shadow-lg hover:bg-indigo-700">Simpan</button></div></form></div></div>)}
      {/* MODAL EDIT SISWA */}
      {isEditStudentOpen && (<div className="fixed inset-0 z-[50] flex items-center justify-center bg-black/60 backdrop-blur-md p-4"><div className="bg-white rounded-[2rem] shadow-2xl w-full max-w-sm overflow-hidden p-6"><h2 className="text-center font-bold text-gray-800 text-lg mb-6">Edit Data Siswa</h2><form onSubmit={handleSaveEditStudent} className="space-y-4"><div><label className="text-xs font-bold text-gray-400 uppercase ml-1">Nama</label><input className="w-full bg-gray-50 border-none rounded-xl px-4 py-3 font-bold text-gray-800" value={editStudentData?.name} onChange={e=>setEditStudentData({...editStudentData,name:e.target.value})} /></div><div><label className="text-xs font-bold text-gray-400 uppercase ml-1">Kelas</label><select className="w-full bg-gray-50 border-none rounded-xl px-4 py-3 font-bold" value={targetClassId} onChange={e=>setTargetClassId(e.target.value)}>{classes.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div><div className="grid grid-cols-2 gap-3 mt-6"><button type="button" onClick={()=>setIsEditStudentOpen(false)} className="py-3 rounded-xl bg-gray-100 font-bold text-gray-500">Batal</button><button className="py-3 rounded-xl bg-emerald-500 text-white font-bold shadow-lg shadow-emerald-200">Simpan</button></div></form></div></div>)}
      {/* MODAL EDIT KELAS */}
      {isEditClassOpen && (<div className="fixed inset-0 z-[50] flex items-center justify-center bg-black/60 backdrop-blur-md p-4"><div className="bg-white rounded-[2rem] w-full max-w-sm p-6 shadow-2xl"><h2 className="text-center font-bold mb-4">Edit Kelas</h2><form onSubmit={handleSaveEditClass}><input autoFocus className="w-full bg-gray-50 border-none rounded-xl px-4 py-3 text-center font-bold text-lg mb-4" value={editClassName} onChange={e=>setEditClassName(e.target.value)} /><div className="flex gap-2"><button type="button" onClick={()=>setIsEditClassOpen(false)} className="flex-1 py-3 bg-gray-100 rounded-xl font-bold text-gray-500">Batal</button><button className="flex-1 py-3 bg-blue-600 text-white rounded-xl font-bold shadow-lg">Simpan</button></div></form></div></div>)}
      {/* MODAL TAMBAH USER */}
      {isAddUserOpen && (<div className="fixed inset-0 z-[50] flex items-center justify-center bg-black/60 backdrop-blur-md p-4"><div className="bg-white rounded-[2rem] shadow-2xl w-full max-w-sm p-6"><h2 className="text-center font-bold text-gray-800 text-lg mb-6">Tambah Staf Baru</h2><form onSubmit={handleCreateUser} className="space-y-3"><input className="w-full bg-gray-50 border-none rounded-xl px-4 py-3" placeholder="Nama Lengkap" value={newUser.name} onChange={e=>setNewUser({...newUser, name:e.target.value})} /><input className="w-full bg-gray-50 border-none rounded-xl px-4 py-3" placeholder="NIP (Opsional)" value={newUser.nip} onChange={e=>setNewUser({...newUser, nip:e.target.value})} /><input type="email" className="w-full bg-gray-50 border-none rounded-xl px-4 py-3" placeholder="Email Login" value={newUser.email} onChange={e=>setNewUser({...newUser, email:e.target.value})} /><input type="password" className="w-full bg-gray-50 border-none rounded-xl px-4 py-3" placeholder="Password" value={newUser.password} onChange={e=>setNewUser({...newUser, password:e.target.value})} /><select className="w-full bg-indigo-50 border-none rounded-xl px-4 py-3 font-bold text-indigo-700" value={newUser.role} onChange={e=>setNewUser({...newUser, role:e.target.value})}><option value="guru">Guru</option><option value="bendahara">Bendahara</option><option value="admin">Admin</option></select><div className="flex gap-2 mt-4"><button type="button" onClick={()=>setIsAddUserOpen(false)} className="flex-1 py-3 bg-gray-100 font-bold text-gray-500 rounded-xl">Batal</button><button className="flex-1 py-3 bg-indigo-600 text-white font-bold rounded-xl shadow-lg">Buat Akun</button></div></form></div></div>)}
      {/* MODAL EDIT USER */}
      {isEditUserOpen && editUserData && (<div className="fixed inset-0 z-[50] flex items-center justify-center bg-black/60 backdrop-blur-md p-4"><div className="bg-white rounded-[2rem] shadow-2xl w-full max-w-sm p-6"><h2 className="text-center font-bold mb-6">Edit Staf</h2><form onSubmit={handleUpdateUser} className="space-y-3"><input className="w-full bg-gray-50 border-none rounded-xl px-4 py-3 font-bold" value={editUserData.displayName} onChange={e=>setEditUserData({...editUserData, displayName:e.target.value})} /><input className="w-full bg-gray-50 border-none rounded-xl px-4 py-3" placeholder="NIP" value={editUserData.nip || ""} onChange={e=>setEditUserData({...editUserData, nip:e.target.value})} /><select className="w-full bg-gray-50 border-none rounded-xl px-4 py-3" value={editUserData.role} onChange={e=>setEditUserData({...editUserData, role:e.target.value})}><option value="guru">Guru</option><option value="bendahara">Bendahara</option><option value="admin">Admin</option></select>{editUserData.role === 'guru' && (<select className="w-full bg-gray-50 border-none rounded-xl px-4 py-3" value={editUserData.assignedClassId||""} onChange={e=>setEditUserData({...editUserData, assignedClassId:e.target.value})}><option value="">-- Pilih Kelas Ajar --</option>{classes.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>)}<div className="flex gap-2 mt-4"><button type="button" onClick={()=>setIsEditUserOpen(false)} className="flex-1 py-3 bg-gray-100 font-bold text-gray-500 rounded-xl">Batal</button><button className="flex-1 py-3 bg-blue-600 text-white font-bold rounded-xl shadow-lg">Simpan</button></div></form></div></div>)}
    </div>
  );
}

export default AdminDashboard;