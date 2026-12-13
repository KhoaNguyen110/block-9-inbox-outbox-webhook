import express from 'express';
export function app() {
  const server = express();
  server.disable('x-powered-by');
  // Both APIs bind to loopback. Reject browser-origin mutations from other sites.
  server.use((req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff');
    const allowedHosts = [`127.0.0.1:${req.socket.localPort}`, `localhost:${req.socket.localPort}`];
    if (!allowedHosts.includes(req.headers.host)) return res.status(403).json({ error: 'UNTRUSTED_HOST' });
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.headers.origin
      && req.headers.origin !== `http://${req.headers.host}`) return res.status(403).json({ error: 'UNTRUSTED_ORIGIN' });
    next();
  });
  return server;
}
export function errors(server) {
  server.use((error, req, res, next) => {
    console.error(JSON.stringify({ event: 'http_error', path: req.path, detail: error.message }));
    if (res.headersSent) return next(error);
    res.status(error.status && error.status < 500 ? error.status : 503).json({ error: error.status && error.status < 500 ? error.message : 'UNAVAILABLE',
      message: error.status === 409 ? 'Một lượt chạy hoặc thao tác demo đang diễn ra. Hãy chờ hoàn tất rồi thử lại.' : undefined });
  });
}
export function listen(server, port, role) {
  server.listen(port, '127.0.0.1', () => console.log(JSON.stringify({ event: 'listening', role, port })));
}
