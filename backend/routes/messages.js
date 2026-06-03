const express = require('express');
const { getDb } = require('../config/firebase');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

const messagesCol = () => getDb().collection('messages');
const usersCol = () => getDb().collection('users');

router.get('/conversations', authMiddleware, async (req, res) => {
  try {
    const snap = await messagesCol()
      .where('senderId', '==', req.user.id)
      .get();
    const snap2 = await messagesCol()
      .where('receiverId', '==', req.user.id)
      .get();

    const allMsgs = [
      ...snap.docs.map(d => ({ id: d.id, ...d.data() })),
      ...snap2.docs.map(d => ({ id: d.id, ...d.data() })),
    ].sort((a, b) => (a.ts || 0) - (b.ts || 0));

    const peers = new Set();
    allMsgs.forEach(m => {
      if (m.senderId === req.user.id) peers.add(m.receiverId);
      if (m.receiverId === req.user.id) peers.add(m.senderId);
    });

    const conversations = [];
    for (const peerId of peers) {
      const peerDoc = await usersCol().doc(peerId).get();
      const peer = peerDoc.exists ? { id: peerDoc.id, ...peerDoc.data() } : null;
      const convMsgs = allMsgs.filter(m =>
        (m.senderId === req.user.id && m.receiverId === peerId) ||
        (m.senderId === peerId && m.receiverId === req.user.id)
      );
      const last = convMsgs[convMsgs.length - 1];
      const unread = convMsgs.filter(m => m.receiverId === req.user.id && !m.read).length;
      conversations.push({ peerId, peer, msgs: convMsgs, last, unread });
    }

    conversations.sort((a, b) => (b.last?.ts || 0) - (a.last?.ts || 0));
    res.json({ conversations });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:peerId', authMiddleware, async (req, res) => {
  try {
    const snap = await messagesCol()
      .where('senderId', '==', req.user.id)
      .where('receiverId', '==', req.params.peerId)
      .get();
    const snap2 = await messagesCol()
      .where('senderId', '==', req.params.peerId)
      .where('receiverId', '==', req.user.id)
      .get();

    const msgs = [
      ...snap.docs.map(d => ({ id: d.id, ...d.data() })),
      ...snap2.docs.map(d => ({ id: d.id, ...d.data() })),
    ].sort((a, b) => (a.ts || 0) - (b.ts || 0));

    // Mark as read
    const batch = getDb().batch();
    snap2.docs.forEach(d => {
      if (!d.data().read) batch.update(d.ref, { read: true });
    });
    await batch.commit();

    const peerDoc = await usersCol().doc(req.params.peerId).get();
    const peer = peerDoc.exists ? { id: peerDoc.id, ...peerDoc.data() } : null;

    res.json({ messages: msgs, peer });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/send/:receiverId', authMiddleware, async (req, res) => {
  try {
    const { text } = req.body;
    if (!text || !text.trim()) return res.status(400).json({ error: 'Message vide' });

    const receiverDoc = await usersCol().doc(req.params.receiverId).get();
    if (!receiverDoc.exists) return res.status(404).json({ error: 'Destinataire introuvable' });

    const docRef = messagesCol().doc();
    const msg = {
      id: docRef.id,
      senderId: req.user.id,
      receiverId: req.params.receiverId,
      text: text.trim(),
      read: false,
      ts: Date.now(),
    };

    await docRef.set(msg);
    res.status(201).json({ message: msg });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/unread/count', authMiddleware, async (req, res) => {
  try {
    const snap = await messagesCol()
      .where('receiverId', '==', req.user.id)
      .where('read', '==', false)
      .get();
    res.json({ unread: snap.size });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
