const { getAuth } = require('../config/firebase');

async function authMiddleware(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentification requise' });
  }
  try {
    const token = header.split(' ')[1];
    const decoded = await getAuth().verifyIdToken(token);
    req.user = {
      id: decoded.uid,
      email: decoded.email || '',
      name: decoded.name || decoded.email?.split('@')[0] || 'Utilisateur',
      role: decoded.role || 'client',
    };
    next();
  } catch (err) {
    console.error('Auth error:', err.message);
    res.status(401).json({ error: 'Token invalide ou expiré' });
  }
}

async function optionalAuth(req, res, next) {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    try {
      const token = header.split(' ')[1];
      const decoded = await getAuth().verifyIdToken(token);
      req.user = {
        id: decoded.uid,
        email: decoded.email || '',
        name: decoded.name || decoded.email?.split('@')[0] || 'Utilisateur',
        role: decoded.role || 'client',
      };
    } catch {}
  }
  next();
}

module.exports = { authMiddleware, optionalAuth };
