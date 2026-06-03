const admin = require('firebase-admin');

let firestore = null;

function initFirebase() {
  if (firestore) return firestore;

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n');

  if (projectId && clientEmail && privateKey) {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId,
        clientEmail,
        privateKey,
      }),
    });
  } else {
    // Use default credentials (local emulator or GCP environment)
    admin.initializeApp();
  }

  firestore = admin.firestore();
  console.log('  🔥 Firebase Firestore initialisé');
  return firestore;
}

function getDb() {
  return firestore || initFirebase();
}

function getAuth() {
  return admin.auth();
}

module.exports = { getDb, getAuth, admin, initFirebase };
