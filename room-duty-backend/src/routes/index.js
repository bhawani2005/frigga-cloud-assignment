import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { requireAuth, requireRoom } from '../middleware/auth.js';
import { asyncHandler as h } from '../middleware/error.js';
import { liveStream, broadcastOnWrite } from '../live.js';
import * as auth from '../controllers/auth.controller.js';
import * as room from '../controllers/room.controller.js';
import * as duty from '../controllers/duty.controller.js';
import * as status from '../controllers/status.controller.js';
import * as roster from '../controllers/roster.controller.js';
import * as meal from '../controllers/meal.controller.js';
import * as leaderboard from '../controllers/leaderboard.controller.js';
import * as money from '../controllers/money.controller.js';
import * as swap from '../controllers/swap.controller.js';
import * as fund from '../controllers/fund.controller.js';
import * as members from '../controllers/members.controller.js';
import * as note from '../controllers/note.controller.js';
import * as user from '../controllers/user.controller.js';

const router = Router();
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false });
const roomJoinLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 15, standardHeaders: true, legacyHeaders: false });

router.get('/live', requireAuth, liveStream);
router.use(broadcastOnWrite);

router.get('/health', (_req, res) => res.json({ ok: true }));

// Auth (Welcome -> Sign Up / Sign In)
router.post('/auth/register', authLimiter, h(auth.register));
router.post('/auth/login', authLimiter, h(auth.login));
router.get('/auth/me', requireAuth, h(auth.me));

// Rooms (Create room with custom duties, or join with room code)
router.post('/rooms', requireAuth, roomJoinLimiter, h(room.createRoom));
router.post('/rooms/join', requireAuth, roomJoinLimiter, h(room.joinRoom));
router.post('/rooms/leave', requireAuth, requireRoom, h(room.leaveRoom));
router.get('/rooms/me', requireAuth, requireRoom, h(room.getMyRoom));
router.put('/rooms/me/duties', requireAuth, requireRoom, h(room.updateRoomDuties));

// Duties (room-scoped)
router.get('/duties', requireAuth, requireRoom, h(duty.getDuties));
router.patch('/duties/:id/done', requireAuth, requireRoom, h(duty.markDone));
router.post('/duties/:id/rate', requireAuth, requireRoom, h(duty.rateDuty));
router.get('/ratings/pending', requireAuth, requireRoom, h(duty.pendingRatings));
router.post('/duties/:id/reassign', requireAuth, requireRoom, h(swap.reassign));
router.get('/swaps', requireAuth, requireRoom, h(swap.mySwaps));
router.post('/swaps', requireAuth, requireRoom, h(swap.requestSwap));
router.patch('/swaps/:id/accept', requireAuth, requireRoom, h(swap.acceptSwap));
router.patch('/swaps/:id/decline', requireAuth, requireRoom, h(swap.declineSwap));
router.delete('/swaps/:id', requireAuth, requireRoom, h(swap.cancelSwap));
router.get('/leaderboard', requireAuth, requireRoom, h(leaderboard.getLeaderboard));

// Weekly roster
router.get('/roster/week', requireAuth, requireRoom, h(roster.getWeek));

// Menu + voting
router.get('/meals', requireAuth, requireRoom, h(meal.getMeal));
router.post('/meals/:id/items', requireAuth, requireRoom, h(meal.addItem));
router.delete('/meals/:id/items', requireAuth, requireRoom, h(meal.removeItem));
router.post('/meals/:id/options', requireAuth, requireRoom, h(meal.addOption));
router.delete('/meals/:id/options/:optionId', requireAuth, requireRoom, h(meal.removeOption));
router.post('/meals/:id/open-voting', requireAuth, requireRoom, h(meal.openVoting));
router.post('/meals/:id/vote', requireAuth, requireRoom, h(meal.vote));
router.post('/meals/:id/close', requireAuth, requireRoom, h(meal.close));

// Money: shared expenses + settling up
router.get('/expenses', requireAuth, requireRoom, h(money.listExpenses));
router.post('/expenses', requireAuth, requireRoom, h(money.addExpense));
router.delete('/expenses', requireAuth, requireRoom, h(money.clearAll));
router.delete('/expenses/:id', requireAuth, requireRoom, h(money.deleteExpense));
router.get('/summary', requireAuth, requireRoom, h(money.getSummary));
router.get('/balances', requireAuth, requireRoom, h(money.getBalances));
router.post('/settlements', requireAuth, requireRoom, h(money.markPaid));
router.patch('/settlements/:id/confirm', requireAuth, requireRoom, h(money.confirmPayment));
router.patch('/settlements/:id/reject', requireAuth, requireRoom, h(money.rejectPayment));
router.delete('/settlements/:id', requireAuth, requireRoom, h(money.cancelPayment));
router.post('/settlements/remind', requireAuth, requireRoom, h(money.remind));

// Room fund
router.get('/fund', requireAuth, requireRoom, h(fund.getFund));
router.post('/fund/contributions', requireAuth, requireRoom, h(fund.addContribution));
router.post('/fund/pay', requireAuth, requireRoom, h(fund.markFundPaid));
router.patch('/fund/contributions/:id/confirm', requireAuth, requireRoom, h(fund.confirmFundPayment));
router.patch('/fund/contributions/:id/reject', requireAuth, requireRoom, h(fund.rejectFundPayment));
router.delete('/fund/month', requireAuth, requireRoom, h(fund.resetMonth));
router.delete('/fund/contributions/:id', requireAuth, requireRoom, h(fund.deleteContribution));
router.put('/fund/collector', requireAuth, requireRoom, h(fund.setCollector));
router.put('/fund/target', requireAuth, requireRoom, h(fund.setTarget));
router.post('/fund/remind', requireAuth, requireRoom, h(fund.remindFund));

// Daily location status
router.get('/status', requireAuth, requireRoom, h(status.getStatuses));
router.put('/status/me', requireAuth, requireRoom, h(status.setMyStatus));

// Members
router.get('/members', requireAuth, requireRoom, h(members.listMembers));
router.patch('/members/:id/away', requireAuth, requireRoom, h(members.setAway));
router.patch('/members/:id/reset-pin', requireAuth, requireRoom, h(members.resetPin));

// Collaborative notepad
router.get('/notes', requireAuth, requireRoom, h(note.listNotes));
router.post('/notes', requireAuth, requireRoom, h(note.createNote));
router.get('/notes/:id', requireAuth, requireRoom, h(note.getNote));
router.put('/notes/:id', requireAuth, requireRoom, h(note.updateNote));
router.patch('/notes/:id', requireAuth, requireRoom, h(note.updateNote));
router.put('/notes/:id/permissions', requireAuth, requireRoom, h(note.updatePermissions));
router.delete('/notes/:id', requireAuth, requireRoom, h(note.deleteNote));

// Profile + push tokens
router.put('/users/me/upi', requireAuth, h(user.setUpi));
router.post('/users/me/fcm-token', requireAuth, h(user.addFcmToken));
router.delete('/users/me/fcm-token', requireAuth, h(user.removeFcmToken));

export default router;
