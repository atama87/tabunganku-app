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
    if (userData?.role === "admin") return "Admin Panel";
    if (userData?.role === "bendahara") return "Keuangan";
    if (userData?.role === "guru") return "Kelas Saya";
    return "TabunganKu";
  };

  if (location.pathname === "/login") return null;

  return (
    <>
      <ConfirmationModal 
        isOpen={isLogoutModalOpen} onClose={() => setIsLogoutModalOpen(false)} onConfirm={confirmLogout}
        title="Keluar Aplikasi?" message="Anda harus login ulang untuk mengakses data." isDangerous={true}
      />

      {/* ================= DESKTOP NAVBAR (Sticky Top) ================= */}
      <nav className="hidden md:block bg-white/80 backdrop-blur-md sticky top-0 z-40 border-b border-gray-100 px-6 py-4 shadow-sm">
        <div className="max-w-6xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-purple-600 flex items-center justify-center text-white font-bold shadow-lg shadow-blue-500/30">T</div>
            <div><h1 className="text-xl font-black text-gray-800">{getTitle()}</h1><p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{userData?.displayName || "School App"}</p></div>
          </div>
          <button onClick={() => setIsLogoutModalOpen(true)} className="px-5 py-2 rounded-xl bg-red-50 text-red-500 hover:bg-red-500 hover:text-white transition font-bold text-sm">Logout</button>
        </div>
      </nav>

      {/* ================= MOBILE NAVBAR (Fixed Bottom - Clean Info & Logout) ================= */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 z-[100] pb-safe shadow-[0_-4px_20px_rgba(0,0,0,0.03)]">
        <div className="flex justify-between items-center h-16 px-6">
          
          {/* KIRI: Informasi User (Pengganti Home/Profil) */}
          <div className="flex flex-col justify-center">
             <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-0.5">
               Halo, {userData?.role === 'guru' ? 'Cikgu' : userData?.role}
             </span>
             <span className="text-sm font-black text-gray-800 line-clamp-1">
               {userData?.displayName || "Pengguna"}
             </span>
          </div>

          {/* KANAN: Tombol Logout (Simpel Modern) */}
          <button 
            onClick={() => setIsLogoutModalOpen(true)} 
            className="flex items-center gap-2 bg-red-50 text-red-500 px-5 py-2.5 rounded-xl font-bold text-xs active:scale-95 transition border border-red-100"
          >
            <span>Keluar</span>
          </button>

        </div>
      </nav>
    </>
  );
}

export default Navbar;