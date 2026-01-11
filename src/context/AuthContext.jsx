import React, { createContext, useContext, useState, useEffect } from 'react';
import { auth, db } from '../firebase'; 
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';

const AuthContext = createContext();

export const useAuth = () => {
  return useContext(AuthContext);
};

export const AuthProvider = ({ children }) => {
  // PENTING: Kita pakai nama 'user' (bukan currentUser) biar cocok dengan App.jsx
  const [user, setUser] = useState(null);
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (authUser) => {
      // 1. Simpan data user Auth
      setUser(authUser);

      if (authUser) {
        // 2. Jika login, ambil data profil dari Firestore
        try {
          const userDocRef = doc(db, 'users', authUser.uid);
          const userDocSnap = await getDoc(userDocRef);
          
          if (userDocSnap.exists()) {
            setUserData(userDocSnap.data());
          } else {
            console.warn("Dokumen user tidak ditemukan di Firestore!");
            setUserData(null);
          }
        } catch (error) {
          console.error("Gagal mengambil data user:", error);
        }
      } else {
        // 3. Jika logout, kosongkan data
        setUserData(null);
      }
      
      // 4. Matikan loading
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  // Fungsi Logout helper
  const logout = () => {
    return signOut(auth);
  }

  // PENTING: Value yang dikirim harus punya kunci 'user', 'userData', dan 'loading'
  const value = {
    user,     // Pastikan ini ada!
    userData, // Ini sudah benar sebelumnya (makanya role: guru muncul)
    loading,  // Pastikan ini ada!
    logout
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children} 
    </AuthContext.Provider>
  );
};

// Pastikan export default ada untuk menghindari error import
export default AuthContext;