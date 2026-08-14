import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

const firebaseConfig = {
    apiKey: "AIzaSyC6m_kJaVejrAEofBrht5tJwk3sW5UN92U",
    authDomain: "mixflow-f5037.firebaseapp.com",
    projectId: "mixflow-f5037",
    storageBucket: "mixflow-f5037.firebasestorage.app",
    messagingSenderId: "6777933775",
    appId: "1:6777933775:web:2e583dbb4c5a9e05be0cba",
    measurementId: "G-4V2TXL4686",
};

const app = initializeApp(firebaseConfig);
const firebaseAuth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

export { app, firebaseAuth, googleProvider };
