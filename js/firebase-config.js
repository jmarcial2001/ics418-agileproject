import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";

import { getAuth } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import { getDatabase } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

const firebaseConfig = {
    apiKey: "AIzaSyCcVLAcxKslOrPN0AdfMgONliw1vgRy9dE",
    authDomain: "ka-lama-kiosk.firebaseapp.com",
    databaseURL: "https://ka-lama-kiosk-default-rtdb.firebaseio.com",
    projectId: "ka-lama-kiosk",
    storageBucket: "ka-lama-kiosk.firebasestorage.app",
    messagingSenderId: "1083902427985",
    appId: "1:1083902427985:web:19c3d62163d09959a10970"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

export { app, auth, db };