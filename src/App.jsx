import React from "react";
import { BrowserRouter as Router, Routes, Route, Link } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import Login from "./Login";
import TeacherDashboard from "./TeacherDashboard";
import TreasurerDashboard from "./TreasurerDashboard";
import AdminDashboard from "./AdminDashboard";
import StudentCheck from "./StudentCheck";

// Komponen Halaman Depan (Landing Page)
const LandingPage = () => (
  <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-purple-900 to-slate-900 flex flex-col items-center justify-center p-6 relative overflow-hidden">
    
    {/* Dekorasi Background */}
    <div className="absolute top-[-10%] left-[-10%] w-96 h-96 bg-purple-500/30 rounded-full blur-[100px]"></div>
    <div className="absolute bottom-[-10%] right-[-10%] w-96 h-96 bg-blue-500/30 rounded-full blur-[100px]"></div>

    <div className="relative z-10 w-full max-w-md text-center space-y-8">
        {/* Logo Besar */}
        <div className="inline-flex items-center justify-center w-24 h-24 rounded-3xl bg-gradient-to-tr from-blue-500 to-purple-500 shadow-2xl shadow-purple-500/40 mb-4">
            <span className="text-5xl">🏦</span>
        </div>
        
        <div>
            <h1 className="text-4xl font-black text-white tracking-tight mb-2">TabunganKu</h1>
            <p className="text-indigo-200 text-lg">Kelola tabungan sekolah dengan mudah, transparan, dan aman.</p>
        </div>

        <div className="space-y-4 pt-4">
            {/* Tombol Wali Murid (Updated: Lebih Bersih) */}
            <Link to="/cek-saldo" className="block w-full group relative overflow-hidden rounded-2xl bg-white/10 p-1 hover:bg-white/20 transition duration-300 backdrop-blur-md border border-white/10">
                <div className="relative flex items-center justify-center px-6 py-5">
                    {/* Label 'WALI MURID' dan Panah DIHAPUS. Teks dibuat Center. */}
                    <p className="text-xl font-bold text-white group-hover:scale-105 transition-transform">🔍 Cek Saldo Siswa</p>
                </div>
            </Link>

            {/* Tombol Guru */}
            <Link to="/login" className="block w-full group rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 p-1 shadow-lg shadow-blue-900/50 hover:shadow-blue-500/40 transition duration-300 transform hover:-translate-y-1">
                <div className="flex items-center justify-center gap-3 px-6 py-4">
                    <span className="text-lg">🔐</span>
                    <span className="text-lg font-bold text-white">Login Guru / Staf</span>
                </div>
            </Link>
        </div>

        <p className="text-xs text-indigo-400 mt-10">© 2026 SDN Digital Indonesia</p>
    </div>
  </div>
);

function App() {
  const { user, userData, loading } = useAuth();

  if (loading) return <div className="min-h-screen bg-slate-900 flex items-center justify-center text-white font-bold">Memuat Aplikasi...</div>;

  return (
    <Router>
      <div className="font-sans text-gray-900 bg-[#F3F4F6] min-h-screen">
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/cek-saldo" element={<StudentCheck />} />
          
          <Route path="/" element={
            !user ? <LandingPage /> : (
              <>
                 {userData?.role === 'guru' ? <TeacherDashboard /> : 
                  userData?.role === 'bendahara' ? <TreasurerDashboard /> : 
                  userData?.role === 'admin' ? <AdminDashboard /> : 
                  <div className="flex h-screen items-center justify-center flex-col gap-4">
                      <p>Akun belum aktif.</p>
                      <button onClick={()=>import('./firebase').then(m=>m.auth.signOut())} className="text-red-500 underline">Logout</button>
                  </div>}
              </>
            )
          } />
        </Routes>
      </div>
    </Router>
  );
}

export default App;