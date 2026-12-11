import User from '../models/User.js';
import { httpError } from '../middleware/error.js';

const UPI_RE = /^[\w.\-]{2,}@[a-zA-Z]{2,}$/;

export async function setUpi(req, res) {
  const upiId = String(req.body.upiId || '').trim();
  if (!UPI_RE.test(upiId)) throw httpError(400, 'Enter a valid UPI ID like name@okaxis');
  await User.updateOne({ _id: req.user.id }, { upiId });
  res.json({ upiId });
}

export async function addFcmToken(req, res) {
  const { token } = req.body;
  if (!token) throw httpError(400, 'token required');
  await User.updateOne({ _id: req.user.id }, { $addToSet: { fcmTokens: token } });
  res.status(204).end();
}

export async function removeFcmToken(req, res) {
  await User.updateOne({ _id: req.user.id }, { $pull: { fcmTokens: req.body.token } });
  res.status(204).end();
}
