const clients = new Set();

/** GET /api/live : keeps an authenticated SSE stream open scoped to req.user.roomId (token in Authorization header). */
export function liveStream(req, res) {
  const roomId = req.user?.roomId ? String(req.user.roomId) : null;
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders();
  res.write('retry: 3000\n\n');
  const client = { res, roomId };
  clients.add(client);
  const beat = setInterval(() => res.write(': ping\n\n'), 25000);
  req.on('close', () => {
    clearInterval(beat);
    clients.delete(client);
  });
}

/** Tells open apps in the same room that something changed. */
export function broadcast(roomId) {
  for (const c of clients) {
    if (!roomId || !c.roomId || c.roomId === String(roomId)) {
      c.res.write('event: changed\ndata: 1\n\n');
    }
  }
}

export function broadcastOnWrite(req, res, next) {
  if (req.method !== 'GET') {
    res.on('finish', () => {
      if (res.statusCode < 400) broadcast(req.user?.roomId);
    });
  }
  next();
}
