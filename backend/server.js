require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, '..')));

const authRoutes = require('./routes/auth');
const shopRoutes = require('./routes/shops');
const productRoutes = require('./routes/products');
const orderRoutes = require('./routes/orders');
const messageRoutes = require('./routes/messages');
const statsRoutes = require('./routes/stats');

app.use('/api/auth', authRoutes);
app.use('/api/shops', shopRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/stats', statsRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', version: '1.0.0', database: 'firebase' });
});

app.get('/verify-email', (req, res) => {
  res.send(`
    <!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><title>Email vérifié — ABL</title>
    <style>body{font-family:Arial,sans-serif;background:#0A0A0A;color:#F5F0E8;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0}div{text-align:center;padding:40px;max-width:480px}h1{color:#C9A84C}p{color:#888;line-height:1.6}a{color:#C9A84C}</style></head>
    <body><div>
      <div style="font-size:64px;margin-bottom:16px">✅</div>
      <h1>Email confirmé !</h1>
      <p>Votre adresse email a été vérifiée avec succès via Firebase Auth.<br>Vous pouvez fermer cette page et vous connecter.</p>
      <p><a href="/">← Retour à ABL</a></p>
    </div></body></html>
  `);
});

app.listen(PORT, () => {
  console.log(`\n  🚀 ABL Server running on http://localhost:${PORT}`);
  console.log(`  📁 API: http://localhost:${PORT}/api`);
  console.log(`  🌐 App: http://localhost:${PORT}/abl.html`);
  console.log(`  🔥 Backend: Firebase Firestore + Auth\n`);
});
