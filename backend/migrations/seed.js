require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { getDb, getAuth, initFirebase } = require('../config/firebase');

async function seed() {
  initFirebase();
  const db = getDb();
  const auth = getAuth();
  const now = new Date().toISOString();

  console.log('🌱 Seeding Firebase avec les données de démo...\n');

  // ─── USERS ──────────────────────────────────────
  const demoUsers = [
    { uid: 'demo-admin', email: 'admin@abl.com', password: 'abl2024', name: 'Super Admin', role: 'admin' },
    { uid: 'demo-seller1', email: 'seller@abl.com', password: 'abl2024', name: 'Mamadou Diallo', role: 'seller' },
    { uid: 'demo-seller2', email: 'seller2@abl.com', password: 'abl2024', name: 'Aïssatou Bah', role: 'seller' },
    { uid: 'demo-client', email: 'client@abl.com', password: 'abl2024', name: 'Fatou Ndiaye', role: 'client' },
  ];

  const userIds = {};
  console.log('  [INFO] Création des utilisateurs Firebase Auth...');
  for (const u of demoUsers) {
    try {
      await auth.createUser({ uid: u.uid, email: u.email, password: u.password, displayName: u.name });
      await auth.setCustomUserClaims(u.uid, { role: u.role });
      console.log(`  ✅ Auth: ${u.email}`);
    } catch (e) {
      if (e.code === 'auth/uid-already-exists' || e.code === 'auth/email-already-exists') {
        console.log(`  ⚠️  Auth: ${u.email} existe déjà`);
      } else {
        console.log(`  ⚠️  Auth: ${u.email} non créé (${e.code || e.message}) — utilisation Firestore uniquement`);
      }
    }
    await db.collection('users').doc(u.uid).set({ id: u.uid, email: u.email, name: u.name, role: u.role, createdAt: now });
    userIds[u.uid] = u.uid;
    console.log(`  ✅ Firestore: ${u.name} (${u.role})`);
  }

  // ─── SHOPS ──────────────────────────────────────
  const shops = [
    { id: 'shop-1', ownerId: userIds['demo-seller1'], name: 'Dakar Fashion House', description: 'Mode africaine contemporaine — boubous, bazin, wax et plus.', emoji: '👗', color: '#8B1A1A', category: 'Mode', rating: 4.8, sales: 142 },
    { id: 'shop-2', ownerId: userIds['demo-seller2'], name: 'TechHub Dakar', description: 'Smartphones, accessoires et électronique au meilleur prix.', emoji: '📱', color: '#1A3A8B', category: 'Tech', rating: 4.6, sales: 89 },
    { id: 'shop-3', ownerId: userIds['demo-seller1'], name: 'Saveurs du Terroir', description: 'Produits locaux, épices, huiles et céréales du Sénégal.', emoji: '🌶️', color: '#2D6A2D', category: 'Alimentation', rating: 4.9, sales: 203 },
  ];

  for (const shop of shops) {
    await db.collection('shops').doc(shop.id).set({ ...shop, products: [], createdAt: now });
    console.log(`  ✅ Boutique: ${shop.name}`);
  }

  // ─── PRODUCTS ────────────────────────────────────
  const products = [
    { id: 'prod-1', shopId: 'shop-1', name: 'Boubou Grand Bazin', price: 45000, emoji: '👘', category: 'Mode', description: 'Boubou en grand bazin riche, brodé main.', stock: 15, sold: 42 },
    { id: 'prod-2', shopId: 'shop-1', name: 'Robe Wax Ankara', price: 18500, emoji: '👗', category: 'Mode', description: 'Robe en tissu wax imprimé ankara.', stock: 30, sold: 67 },
    { id: 'prod-3', shopId: 'shop-1', name: 'Ensemble Foulard Wax', price: 8000, emoji: '🧣', category: 'Mode', description: 'Foulard et pochette en wax.', stock: 50, sold: 28 },
    { id: 'prod-4', shopId: 'shop-2', name: 'iPhone 14 Pro', price: 620000, emoji: '📱', category: 'Tech', description: 'Apple iPhone 14 Pro 256Go, garantie 1 an.', stock: 5, sold: 12 },
    { id: 'prod-5', shopId: 'shop-2', name: 'Écouteurs Bluetooth', price: 25000, emoji: '🎧', category: 'Tech', description: 'Écouteurs sans fil, réduction de bruit, 30h.', stock: 20, sold: 34 },
    { id: 'prod-6', shopId: 'shop-3', name: 'Huile de Palme Rouge', price: 3500, emoji: '🫙', category: 'Alimentation', description: 'Huile de palme rouge naturelle, 1 litre.', stock: 100, sold: 89 },
    { id: 'prod-7', shopId: 'shop-3', name: 'Épices Yassa Mix', price: 2500, emoji: '🌶️', category: 'Alimentation', description: 'Mélange épices yassa, 500g.', stock: 200, sold: 156 },
  ];

  for (const p of products) {
    await db.collection('products').doc(p.id).set({ ...p, createdAt: now });
    // Add product ID to shop's product list
    const shopRef = db.collection('shops').doc(p.shopId);
    await shopRef.update({ products: [...((await shopRef.get()).data().products || []), p.id] });
    console.log(`  ✅ Produit: ${p.name} (${fmt(p.price)})`);
  }

  // ─── ORDERS ──────────────────────────────────────
  const orders = [
    { id: 'ord-1', clientId: userIds['demo-client'], items: [{ productId: 'prod-2', qty: 1 }], total: 18500, status: 'livré', date: '2024-02-10', commission: 185, payMethod: 'wave', payPhone: '77 000 00 01' },
    { id: 'ord-2', clientId: userIds['demo-client'], items: [{ productId: 'prod-6', qty: 3 }], total: 10500, status: 'en cours', date: '2024-02-14', commission: 105, payMethod: 'orange', payPhone: '76 000 00 02' },
    { id: 'ord-3', clientId: userIds['demo-client'], items: [{ productId: 'prod-5', qty: 1 }], total: 25000, status: 'expédié', date: '2024-02-15', commission: 250, payMethod: 'wave', payPhone: '77 000 00 01' },
  ];

  for (const o of orders) {
    await db.collection('orders').doc(o.id).set(o);
    console.log(`  ✅ Commande: #${o.id} (${fmt(o.total)})`);
  }

  // ─── MESSAGES ────────────────────────────────────
  const messages = [
    { id: 'msg-1', senderId: userIds['demo-client'], receiverId: userIds['demo-seller1'], text: 'Bonjour ! Est-ce que le boubou est disponible en taille XL ?', ts: Date.now() - 3600000, read: true },
    { id: 'msg-2', senderId: userIds['demo-seller1'], receiverId: userIds['demo-client'], text: 'Oui bien sûr ! Nous avons du XL en stock. Souhaitez-vous passer commande ?', ts: Date.now() - 3000000, read: true },
    { id: 'msg-3', senderId: userIds['demo-client'], receiverId: userIds['demo-seller1'], text: "Parfait ! Je vais l'ajouter au panier. Merci !", ts: Date.now() - 2400000, read: false },
    { id: 'msg-4', senderId: userIds['demo-client'], receiverId: userIds['demo-seller2'], text: 'Bonjour, livrez-vous à Thiès ?', ts: Date.now() - 7200000, read: false },
  ];

  for (const m of messages) {
    await db.collection('messages').doc(m.id).set(m);
  }
  console.log('  ✅ Messages: 4 messages de démo');

  console.log('\n✨ Seed terminé avec succès !\n');
  process.exit(0);
}

function fmt(n) { return Number(n).toLocaleString('fr-FR') + ' FCFA'; }

seed().catch(err => {
  console.error('❌ Erreur seed:', err);
  process.exit(1);
});
