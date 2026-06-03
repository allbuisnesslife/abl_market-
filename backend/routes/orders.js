const express = require('express');
const { getDb } = require('../config/firebase');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

const ordersCol = () => getDb().collection('orders');
const usersCol = () => getDb().collection('users');
const shopsCol = () => getDb().collection('shops');
const productsCol = () => getDb().collection('products');

router.get('/', authMiddleware, async (req, res) => {
  try {
    const userDoc = await usersCol().doc(req.user.id).get();
    const user = { id: userDoc.id, ...userDoc.data() };
    let orders = [];

    if (user.role === 'admin') {
      const snap = await ordersCol().orderBy('date', 'desc').get();
      orders = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    } else if (user.role === 'seller') {
      const shopSnap = await shopsCol().where('ownerId', '==', req.user.id).get();
      if (shopSnap.empty) return res.json({ orders: [] });
      const shop = { id: shopSnap.docs[0].id, ...shopSnap.docs[0].data() };
      const prodIds = shop.products || [];
      const allSnap = await ordersCol().orderBy('date', 'desc').get();
      orders = allSnap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .filter(o => (o.items || []).some(i => prodIds.includes(i.productId)));
    } else {
      const snap = await ordersCol()
        .where('clientId', '==', req.user.id)
        .orderBy('date', 'desc')
        .get();
      orders = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    }

    res.json({ orders });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== 'client') {
      return res.status(403).json({ error: 'Seuls les clients peuvent passer commande' });
    }

    const { items, payMethod, payPhone } = req.body;
    if (!items || !items.length) return res.status(400).json({ error: 'Panier vide' });

    let total = 0;
    for (const item of items) {
      const pDoc = await productsCol().doc(item.productId).get();
      if (!pDoc.exists) return res.status(404).json({ error: `Produit ${item.productId} introuvable` });
      const p = { id: pDoc.id, ...pDoc.data() };
      total += p.price * item.qty;
      await productsCol().doc(item.productId).update({
        stock: Math.max(0, (p.stock || 0) - item.qty),
        sold: (p.sold || 0) + item.qty,
      });
    }

    const commission = Math.round(total * 0.01);
    const docRef = ordersCol().doc();
    const order = {
      id: docRef.id,
      clientId: req.user.id,
      items,
      total,
      status: 'en cours',
      date: new Date().toISOString(),
      commission,
      payMethod: payMethod || 'wave',
      payPhone: payPhone || '',
    };

    await docRef.set(order);
    res.status(201).json({ order });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id/status', authMiddleware, async (req, res) => {
  try {
    const doc = await ordersCol().doc(req.params.id).get();
    if (!doc.exists) return res.status(404).json({ error: 'Commande introuvable' });

    const validStatuses = ['en cours', 'expédié', 'livré', 'annulé'];
    const { status } = req.body;
    if (!validStatuses.includes(status)) return res.status(400).json({ error: 'Statut invalide' });

    await ordersCol().doc(req.params.id).update({ status });
    res.json({ message: 'Statut mis à jour', status });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
