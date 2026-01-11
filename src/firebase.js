import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Pastikan export 'firebaseConfig' ditambahkan!
export const firebaseConfig = {
  apiKey: "AIzaSyBZMzVcqNpmj4DAeT7_7usnfqgg8xelUuE",
  authDomain: "tabunganku-a7f84.firebaseapp.com",
  projectId: "tabunganku-a7f84",
  storageBucket: "tabunganku-a7f84.firebasestorage.app",
  messagingSenderId: "750380422046",
  appId: "1:750380422046:web:8e240de6f4fd5a11fefc8f",
  measurementId: "G-ELV7DBG911"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);