import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { signInWithEmailAndPassword, sendPasswordResetEmail } from "firebase/auth"; 
import { auth } from "./firebase"; 

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  
  // STATE MODAL RESET
  const [isResetOpen, setIsResetOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetMessage, setResetMessage] = useState("");

  const navigate = useNavigate();

  // LOGIN FLOW
  const handleLogin = async (e) => {
    e.preventDefault(); setLoading(true); setError("");
    try { await signInWithEmailAndPassword(auth, email, password); navigate("/"); } 
    catch (err) { setError("Email atau password salah."); } 
    finally { setLoading(false); }
  };

  // RESET FLOW
  const handleResetPassword = async (e) => {
      e.preventDefault();
      if(!resetEmail) { setResetMessage("Masukkan email dulu!"); return; }
      try {
          await sendPasswordResetEmail(auth, resetEmail);
          setResetMessage("✅ Link reset telah dikirim ke email Anda. Cek Inbox/Spam.");
          setTimeout(() => { setIsResetOpen(false); setResetMessage(""); setResetEmail(""); }, 4000); 
      } catch (err) {
          if(err.code === 'auth/user-not-found') setResetMessage("❌ Email tidak terdaftar.");
          else setResetMessage("❌ Gagal: " + err.message);
      }
  };

  return (
    <div className="min-h-screen bg-[#F3F4F6] flex items-center justify-center p-4 relative overflow-hidden">
      {/* Dekorasi Background */}
      <div className="absolute top-0 left-0 w-full h-64 bg-gradient-to-b from-blue-600 to-indigo-700 rounded-b-[3rem] shadow-2xl"></div>

      <div className="relative z-10 w-full max-w-sm bg-white rounded-[2rem] shadow-xl p-8 pt-10">
        <div className="absolute -top-12 left-1/2 transform -translate-x-1/2">
            <div className="w-24 h-24 bg-white rounded-3xl p-2 shadow-lg">
                <div className="w-full h-full bg-gradient-to-br from-blue-500 to-purple-600 rounded-2xl flex items-center justify-center text-4xl shadow-inner">
                    🔐
                </div>
            </div>
        </div>

        <div className="mt-8 text-center mb-8">
          <h1 className="text-2xl font-black text-gray-800">Selamat Datang</h1>
          <p className="text-gray-400 text-sm">Silakan login untuk masuk ke dashboard</p>
        </div>

        {error && <div className="mb-4 p-3 bg-red-50 text-red-500 text-sm rounded-xl text-center font-bold animate-pulse">{error}</div>}

        <form onSubmit={handleLogin} className="space-y-5">
          <div>
            <label className="block text-xs font-bold text-gray-400 uppercase ml-1 mb-1">Email Sekolah</label>
            <input 
                type="email" 
                className="w-full bg-gray-50 border-none rounded-xl px-4 py-3.5 text-gray-700 font-medium focus:ring-2 focus:ring-indigo-200 outline-none transition"
                placeholder="nama@sekolah.id" 
                value={email} onChange={(e) => setEmail(e.target.value)} required 
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-400 uppercase ml-1 mb-1">Password</label>
            <input 
                type="password" 
                className="w-full bg-gray-50 border-none rounded-xl px-4 py-3.5 text-gray-700 font-medium focus:ring-2 focus:ring-indigo-200 outline-none transition"
                placeholder="••••••••" 
                value={password} onChange={(e) => setPassword(e.target.value)} required 
            />
            {/* POSISI BARU: TOMBOL LUPA PASSWORD DI BAWAH INPUT */}
            <div className="text-right mt-2 mr-1">
                <button type="button" onClick={() => setIsResetOpen(true)} className="text-xs font-bold text-blue-500 hover:text-blue-700 transition">
                    Lupa Password?
                </button>
            </div>
          </div>
          
          <button 
            type="submit" 
            disabled={loading}
            className="w-full py-4 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold rounded-xl shadow-lg shadow-blue-500/30 hover:shadow-blue-500/50 hover:-translate-y-1 transition transform disabled:opacity-50"
          >
            {loading ? "Memproses..." : "Masuk Aplikasi"}
          </button>
        </form>

        <div className="mt-8 text-center">
            <Link to="/" className="text-sm font-bold text-gray-400 hover:text-blue-600 transition">Kembali ke Depan</Link>
        </div>
      </div>

      {/* MODAL RESET PASSWORD */}
      {isResetOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in">
              <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden p-6 relative">
                  <button onClick={() => setIsResetOpen(false)} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 text-xl font-bold">&times;</button>
                  <div className="text-center mb-6">
                      <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center text-2xl mx-auto mb-3">📧</div>
                      <h2 className="text-lg font-black text-gray-800">Reset Password</h2>
                      <p className="text-xs text-gray-400">Masukkan email Anda untuk menerima link reset.</p>
                  </div>
                  {resetMessage && (<div className={`p-3 rounded-xl text-center text-xs font-bold mb-4 ${resetMessage.includes("✅") ? "bg-green-50 text-green-600" : "bg-red-50 text-red-600"}`}>{resetMessage}</div>)}
                  <form onSubmit={handleResetPassword}>
                      <input type="email" className="w-full bg-gray-50 border-none rounded-xl px-4 py-3 mb-4 text-center font-bold text-gray-700 focus:ring-2 focus:ring-blue-200 outline-none" placeholder="email@sekolah.id" value={resetEmail} onChange={(e) => setResetEmail(e.target.value)} autoFocus />
                      <button type="submit" className="w-full py-3 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 transition shadow-lg shadow-blue-200">Kirim Link Reset</button>
                  </form>
              </div>
          </div>
      )}
    </div>
  );
}

export default Login;