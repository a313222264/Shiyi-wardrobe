import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const modelBase = path.join(root, 'frontend', 'src', 'static', 'models', 'Xenova', 'segformer_b2_clothes');
const ortTarget = path.join(root, 'frontend', 'src', 'static', 'ort');
const ortSource = path.join(root, 'frontend', 'node_modules', 'onnxruntime-web', 'dist');

async function main() {
  fs.mkdirSync(path.join(modelBase, 'onnx'), { recursive: true });
  fs.mkdirSync(ortTarget, { recursive: true });

  const files = ['config.json', 'preprocessor_config.json', 'onnx/model_quantized.onnx'];
  for (const rel of files) {
    const dest = path.join(modelBase, rel);
    if (fs.existsSync(dest)) {
      console.log(`[skip] ${rel} already exists`);
      continue;
    }
    const url = `https://huggingface.co/Xenova/segformer_b2_clothes/resolve/main/${rel}`;
    console.log(`[fetch] ${url}`);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Failed to download ${rel}: HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    fs.writeFileSync(dest, buf);
    console.log(`[saved] ${rel} (${(buf.length / 1024 / 1024).toFixed(2)} MB)`);
  }

  if (fs.existsSync(ortSource)) {
    for (const file of fs.readdirSync(ortSource)) {
      if (file.startsWith('ort-wasm-simd-threaded') && (file.endsWith('.wasm') || file.endsWith('.mjs'))) {
        fs.copyFileSync(path.join(ortSource, file), path.join(ortTarget, file));
        console.log(`[copied] ort/${file}`);
      }
    }
  } else {
    console.warn('[warn] frontend/node_modules/onnxruntime-web not found; run `npm --prefix frontend install` first.');
  }

  console.log('[done] Offline AI models and WASM runtime are ready.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
