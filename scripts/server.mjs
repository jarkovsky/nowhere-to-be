// Starts a Vite dev server for the browser test and the scripts that drive the game in a browser.
import { createServer } from 'vite';

export async function startServer() {
  const server = await createServer({
    // It doesn't look out for changed files: a page that loads itself anew half way through fails a test for nothing.
    server: { port: 0, host: '127.0.0.1', watch: null, hmr: false },
    logLevel: 'error',
  });
  await server.listen();
  const { port } = server.httpServer.address();
  return { url: `http://127.0.0.1:${port}/`, close: () => server.close() };
}
