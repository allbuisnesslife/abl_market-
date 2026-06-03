/**
 * Configuration Firebase pour le frontend
 */
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDkfq8VK0EPIhFZOy4snMb7a3V_EWw4Q1E",
  authDomain: "market-abl.firebaseapp.com",
  projectId: "market-abl",
  storageBucket: "market-abl.firebasestorage.app",
  messagingSenderId: "865926819305",
  appId: "1:865926819305:web:95f8259a146bd553daaf78",
  measurementId: "G-N4PY3J4BRH"
};

const API_BASE = window.location.origin + '/api';

async function getAuthToken() {
  const user = firebase.auth().currentUser;
  if (!user) return null;
  return await user.getIdToken();
}

async function api(path, options = {}) {
  const token = await getAuthToken();
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (token) headers['Authorization'] = 'Bearer ' + token;

  const res = await fetch(API_BASE + path, { ...options, headers });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Erreur API');
  return data;
}
