import { initializeApp } from "https://www.gstatic.com/firebasejs/12.14.0/firebase-app.js";
import { getAnalytics, isSupported } from "https://www.gstatic.com/firebasejs/12.14.0/firebase-analytics.js";
import { getDatabase } from "https://www.gstatic.com/firebasejs/12.14.0/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyAG_46YA-26Uzm06AGpE7fdvfRaWtqXOoc",
  authDomain: "todo-wonjin.firebaseapp.com",
  databaseURL: "https://todo-wonjin-default-rtdb.firebaseio.com",
  projectId: "todo-wonjin",
  storageBucket: "todo-wonjin.firebasestorage.app",
  messagingSenderId: "637015414571",
  appId: "1:637015414571:web:0c1852557d018a478c176e",
  measurementId: "G-K0FD5S0248",
};

export const firebaseApp = initializeApp(firebaseConfig);
export const database = getDatabase(firebaseApp);

export let analytics = null;

if (await isSupported()) {
  analytics = getAnalytics(firebaseApp);
}
