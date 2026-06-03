const express = require('express');
const { getDb } = require('../config/firebase');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

const shopsCol = () => getDb().collection('shops');
const usersCol = () => getDb().collection('users');
const productsCol = () => getDb().collection('products');

router.get('/', async (req, res) => {
  try {
    const snap = await shopsCol().orderBy('name', 'asc').get();
    const shops = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    res.json({ shops });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const doc = await shopsCol().doc(req.params.id).get();
    if (!doc.exists) return res.status(404).json({ error: 'Boutique introuvable' });
    const shop = { id: doc.id, ...doc.data() };

    const prodSnap = await productsCol().where('shopId', '==', shop.id).get();
    const products = prodSnap.docs.map(d => ({ id: d.id, ...d.data() }));

    const ownerDoc = await usersCol().doc(shop.ownerId).get();
    const owner = ownerDoc.exists ? { id: ownerDoc.id, ...ownerDoc.data() } : null;

    res.json({ shop, products, owner });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== 'seller') {
      return res.status(403).json({ error: 'Seuls les vendeurs peuvent créer une boutique' });
    }

    const existingSnap = await shopsCol().where('ownerId', '==', req.user.id).get();
    if (!existingSnap.empty) return res.status(409).json({ error: 'Vous avez déjà une boutique' });

    const { name, description, emoji, color, category } = req.body;
    if (!name) return res.status(400).json({ error: 'Nom de boutique requis' });

    const docRef = shopsCol().doc();
    const shop = {
      id: docRef.id,
      ownerId: req.user.id,
      name,
      description: description || 'Bienvenue dans notre boutique !',
      emoji: emoji || '🏪',
      color: color || '#C9A84C',
      category: category || 'Général',
      products: [],
      rating: 5.0,
      sales: 0,
      createdAt: new Date().toISOString(),
    };

    await docRef.set(shop);
    res.status(201).json({ shop });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const doc = await shopsCol().doc(req.params.id).get();
    if (!doc.exists) return res.status(404).json({ error: 'Boutique introuvable' });
    const shop = { id: doc.id, ...doc.data() };

    if (shop.ownerId !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Non autorisé' });
    }

    const updates = {};
    ['name', 'description', 'emoji', 'color', 'category'].forEach(f => {
      if (req.body[f] !== undefined) updates[f] = req.body[f];
    });

    await shopsCol().doc(req.params.id).update(updates);
    const updated = await shopsCol().doc(req.params.id).get();
    res.json({ shop: { id: updated.id, ...updated.data() } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
