import React, { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import ConfirmationModal from "./ConfirmationModal";

function Navbar() {
  const { userData, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  const confirmLogout = async () => {
    try { await logout(); navigate("/"); } catch (error) { console.error("Gagal logout", error); }
    setIsLogoutModalOpen(false);
  };

  const getTitle = () => {
    if (userData?.role === "admin") return "";
    if (userData?.role === "bendahara") return "";
    if (userData?.role === "guru") return "";
    return "TabunganKu";
  };

  // Helper untuk menampilkan NIP dengan rapi
  const getNIPDisplay = () => {
      if (!userData?.nip || userData.nip === "-") {
          return "NIP Tidak Terdaftar";
      }
      return `NIP. ${userData.nip}`;
  };

  if (location.pathname === "/login") return null;

  return (
    <>
      <ConfirmationModal 
        isOpen={isLogoutModalOpen} onClose={() => setIsLogoutModalOpen(false)} onConfirm={confirmLogout}
        title="Keluar Aplikasi?" message="Anda harus login ulang untuk mengakses data." isDangerous={true}
      />

      {/* ================= DESKTOP NAVBAR (Sticky Top) ================= */}
      <nav className="hidden md:block bg-white/90 backdrop-blur-md sticky top-0 z-40 border-b border-gray-200/50 px-8 py-4 shadow-sm">
        <div className="max-w-6xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-4">
            {/* Ikon Role */}
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-white font-bold shadow-lg text-xl
                ${userData?.role === 'admin' ? 'bg-gradient-to-br from-purple-500 to-indigo-600 shadow-purple-200' : 
                  userData?.role === 'bendahara' ? 'bg-gradient-to-br from-emerald-500 to-teal-600 shadow-emerald-200' : 
                  'bg-gradient-to-br from-blue-500 to-cyan-600 shadow-blue-200'}`}>
                {userData?.role ? userData.role.charAt(0).toUpperCase() : 'T'}
            </div>
            
            <div>
                {/* Judul Halaman */}
                <h1 className="text-xl font-black text-gray-800 tracking-tight leading-none mb-1">{getTitle()}</h1>
                {/* Nama & NIP */}
                <div className="flex flex-col">
                    <span className="font-bold text-gray-700 text-sm">{userData?.displayName || "Pengguna"}</span>
                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{getNIPDisplay()}</span>
                </div>
            </div>
          </div>
          <button onClick={() => setIsLogoutModalOpen(true)} className="px-6 py-2.5 rounded-xl bg-red-50 text-red-600 hover:bg-red-600 hover:text-white transition font-bold text-sm shadow-sm hover:shadow-md">Logout</button>
        </div>
      </nav>

      {/* ================= MOBILE NAVBAR (Fixed Bottom - Clean Info & Logout) ================= */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-sm border-t border-gray-100 z-[100] pb-safe shadow-[0_-4px_20px_rgba(0,0,0,0.03)]">
        <div className="flex justify-between items-center h-18 px-6 py-3">
          
          {/* KIRI: Informasi User (Nama & NIP) */}
          <div className="flex items-center gap-3">
              {/* Avatar Kecil di Mobile */}
              <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-sm shadow-md
                  ${userData?.role === 'admin' ? 'bg-purple-500' : 
                    userData?.role === 'bendahara' ? 'bg-emerald-500' : 
                    'bg-blue-500'}`}>
                  {userData?.displayName ? userData.displayName.charAt(0).toUpperCase() : 'U'}
              </div>
              <div className="flex flex-col justify-center">
                 {/* Nama Utama */}
                 <span className="text-sm font-black text-gray-800 line-clamp-1 leading-tight">
                   {userData?.displayName || "Pengguna"}
                 </span>
                 {/* NIP di bawahnya */}
                 <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">
                   {getNIPDisplay()}
                 </span>
              </div>
          </div>

          {/* KANAN: Tombol Logout (Simpel Modern) */}
          <button 
            onClick={() => setIsLogoutModalOpen(true)} 
            className="flex items-center gap-2 bg-red-50 text-red-500 px-4 py-2 rounded-xl font-bold text-xs active:scale-95 transition border border-red-100 hover:bg-red-100"
          >
            <span>Keluar</span>
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15M12 9l-3 3m0 0l3 3m-3-3h12.75" />
            </svg>
          </button>

        </div>
      </nav>
    </>
  );
}

export default Navbar;