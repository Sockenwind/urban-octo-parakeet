import { preview } from 'vite';

/** Start `vite preview` on the built dist/ folder. */
export async function startServer() {
  const server = await preview({ preview: { port: 0, host: '127.0.0.1', strictPort: false }, logLevel: 'silent' });
  const url = server.resolvedUrls?.local?.[0] ?? `http://127.0.0.1:${server.httpServer.address().port}/`;
  return { url, close: () => new Promise((r) => server.httpServer.close(r)) };
}
