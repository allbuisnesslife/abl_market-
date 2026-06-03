const express = require('express');
const { getDb, getAuth } = require('../config/firebase');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

router.post('/register', async (req, res) => {
  try {
    const { email, password, name, role } = req.body;
    if (!email || !password || !name) {
      return res.status(400).json({ error: 'Champs obligatoires : email, password, name' });
    }

    const userRecord = await getAuth().createUser({
      email,
      password,
      displayName: name,
    });

    await getAuth().setCustomUserClaims(userRecord.uid, { role: role || 'client' });

    const userData = {
      id: userRecord.uid,
      email,
      name,
      role: role || 'client',
      createdAt: new Date().toISOString(),
    };
    await getDb().collection('users').doc(userRecord.uid).set(userData);

    const token = await getAuth().createCustomToken(userRecord.uid, { role: role || 'client' });

    res.status(201).json({
      message: 'Compte créé avec succès. Vérifiez votre email.',
      token,
      user: userData,
    });
  } catch (err) {
    console.error(err);
    if (err.code === 'auth/email-already-exists') {
      return res.status(409).json({ error: 'Cet email est déjà utilisé' });
    }
    res.status(500).json({ error: err.message || 'Erreur serveur' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { idToken } = req.body;
    if (!idToken) return res.status(400).json({ error: 'Token requis' });

    const decoded = await getAuth().verifyIdToken(idToken);

    const userDoc = await getDb().collection('users').doc(decoded.uid).get();
    const user = userDoc.exists
      ? { id: userDoc.id, ...userDoc.data() }
      : { id: decoded.uid, email: decoded.email, name: decoded.name || 'User', role: decoded.role || 'client' };

    res.json({ token: idToken, user });
  } catch (err) {
    console.error(err);
    res.status(401).json({ error: 'Token invalide' });
  }
});

router.get('/me', authMiddleware, async (req, res) => {
  try {
    const userDoc = await getDb().collection('users').doc(req.user.id).get();
    if (!userDoc.exists) return res.status(404).json({ error: 'Utilisateur introuvable' });
    res.json({ user: { id: userDoc.id, ...userDoc.data() } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/verify-email', async (req, res) => {
  res.json({ message: 'Email vérifié via Firebase Auth.' });
});

router.post('/resend-verification', authMiddleware, async (req, res) => {
  try {
    const link = await getAuth().generateEmailVerificationLink(req.user.email);
    console.log('Verification link generated:', link);
    res.json({ message: 'Email de vérification envoyé (vérifiez la console)' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
