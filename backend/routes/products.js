const express = require('express');
const { getDb } = require('../config/firebase');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

const productsCol = () => getDb().collection('products');
const shopsCol = () => getDb().collection('shops');

router.get('/', async (req, res) => {
  try {
    const { category, search } = req.query;
    let query = productsCol().orderBy('createdAt', 'desc');

    if (category && category !== 'Tous') {
      query = productsCol().where('category', '==', category).orderBy('createdAt', 'desc');
    }

    const snap = await query.get();
    let products = snap.docs.map(d => ({ id: d.id, ...d.data() }));

    if (search) {
      const s = search.toLowerCase();
      products = products.filter(p =>
        p.name.toLowerCase().includes(s) || (p.description || '').toLowerCase().includes(s)
      );
    }

    res.json({ products });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', authMiddleware, async (req, res) => {
  try {
    const shopSnap = await shopsCol().where('ownerId', '==', req.user.id).get();
    if (shopSnap.empty) return res.status(403).json({ error: "Vous n'avez pas de boutique" });
    const shop = { id: shopSnap.docs[0].id, ...shopSnap.docs[0].data() };

    const { name, price, category, description, stock, emoji } = req.body;
    if (!name || !price) return res.status(400).json({ error: 'Nom et prix requis' });

    const docRef = productsCol().doc();
    const product = {
      id: docRef.id,
      shopId: shop.id,
      name,
      price: parseFloat(price),
      emoji: emoji || '📦',
      category: category || 'Général',
      description: description || name,
      stock: parseInt(stock) || 0,
      sold: 0,
      createdAt: new Date().toISOString(),
    };

    await docRef.set(product);
    await shopsCol().doc(shop.id).update({
      products: [...(shop.products || []), product.id],
    });

    res.status(201).json({ product });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const doc = await productsCol().doc(req.params.id).get();
    if (!doc.exists) return res.status(404).json({ error: 'Produit introuvable' });
    const p = { id: doc.id, ...doc.data() };

    const shopDoc = await shopsCol().doc(p.shopId).get();
    const shop = { id: shopDoc.id, ...shopDoc.data() };
    if (shop.ownerId !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Non autorisé' });
    }

    const updates = {};
    ['name', 'price', 'emoji', 'category', 'description', 'stock'].forEach(f => {
      if (req.body[f] !== undefined) updates[f] = req.body[f];
    });

    await productsCol().doc(req.params.id).update(updates);
    const updated = await productsCol().doc(req.params.id).get();
    res.json({ product: { id: updated.id, ...updated.data() } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const doc = await productsCol().doc(req.params.id).get();
    if (!doc.exists) return res.status(404).json({ error: 'Produit introuvable' });
    const p = { id: doc.id, ...doc.data() };

    const shopDoc = await shopsCol().doc(p.shopId).get();
    const shop = { id: shopDoc.id, ...shopDoc.data() };
    if (shop.ownerId !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Non autorisé' });
    }

    await productsCol().doc(req.params.id).delete();
    await shopsCol().doc(p.shopId).update({
      products: (shop.products || []).filter(id => id !== req.params.id),
    });

    res.json({ message: 'Produit supprimé' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
