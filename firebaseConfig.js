

import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// Your web app's Firebase configuration

const firebaseConfig = {
  apiKey: "AIzaSyCE5iJ2RvlgkR5peHPwmBmmE9zGlToLbuY",
  authDomain: "ecofinds-737dc.firebaseapp.com",
  projectId: "ecofinds-737dc",
  storageBucket: "ecofinds-737dc.firebasestorage.app",
  messagingSenderId: "961990009049",
  appId: "1:961990009049:web:fa8ae263cdb5cb4483dec8"
};


// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

export default app;