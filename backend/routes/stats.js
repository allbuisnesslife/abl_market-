const express = require('express');
const { getDb } = require('../config/firebase');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const shopsSnap = await getDb().collection('shops').get();
    const productsSnap = await getDb().collection('products').get();
    const ordersSnap = await getDb().collection('orders').get();

    const orders = ordersSnap.docs.map(d => d.data());
    const totalRevenue = orders.reduce((s, o) => s + (o.total || 0), 0);
    const totalCommission = orders.reduce((s, o) => s + (o.commission || 0), 0);

    res.json({
      shops: shopsSnap.size,
      products: productsSnap.size,
      orders: ordersSnap.size,
      totalRevenue,
      totalCommission,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/admin', authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Accès refusé' });

    const usersSnap = await getDb().collection('users').get();
    const ordersSnap = await getDb().collection('orders').get();

    const users = usersSnap.docs.map(d => d.data());
    const orders = ordersSnap.docs.map(d => d.data());

    const sellers = users.filter(u => u.role === 'seller').length;
    const clients = users.filter(u => u.role === 'client').length;
    const waveTotal = orders.filter(o => o.payMethod === 'wave').reduce((s, o) => s + (o.total || 0), 0);
    const omTotal = orders.filter(o => o.payMethod === 'orange').reduce((s, o) => s + (o.total || 0), 0);

    res.json({ sellers, clients, orders: orders.length, waveTotal, omTotal });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
