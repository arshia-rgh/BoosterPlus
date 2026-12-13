// Serves the component sheet (card #555): node tests/fixtures/design-system/serve.mjs [port]
// Test-only; the same isolated Vite setup the fixture specs use.
import { createServer } from "vite";
import { fileURLToPath } from "node:url";

const server = await createServer({
  configFile: false,
  envFile: false,
  cacheDir: fileURLToPath(
    new URL("../../../node_modules/.vite-design-system", import.meta.url),
  ),
  root: fileURLToPath(new URL(".", import.meta.url)),
  publicDir: false,
  server: {
    host: "127.0.0.1",
    port: Number(process.argv[2] ?? 5555),
    strictPort: true,
  },
  logLevel: "info",
});
await server.listen();
server.printUrls();
