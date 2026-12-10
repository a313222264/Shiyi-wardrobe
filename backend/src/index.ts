import { buildApp } from './app.js';

const PORT = Number(process.env.PORT ?? 3101);
const HOST = process.env.HOST ?? '127.0.0.1';

async function main() {
  const app = await buildApp();
  await app.listen({ port: PORT, host: HOST });
  console.log(`[DadaStyle Backend] listening on http://${HOST}:${PORT}`);
}

main().catch((err) => {
  console.error('[DadaStyle Backend] failed to start:', err);
  process.exit(1);
});
