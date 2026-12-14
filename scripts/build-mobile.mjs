import { cp, mkdir, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { build, loadEnv } from 'vite';
import { SolverData } from '../server/src/ai/solverData.js';
import { aiPreflop } from '../server/src/ai/preflop.js';
import { CardAbstraction } from '../src/back/ai/mccfr/cardAbstraction.js';
import { parseServerOrigin } from '../src/front/net/backend.js';

const outDir = 'dist-mobile';
const origin = loadEnv('mobile', process.cwd()).VITE_MOBILE_SERVER_URL?.trim();
if (origin) parseServerOrigin(origin);

await build({
  mode: 'mobile',
  build: { outDir, copyPublicDir: false, sourcemap: false },
});

// Keep the full desktop art in public/. Only ship the models and card
// textures the renderer uses, with smaller maps for the room.
for (const folder of ['models', 'textures/cards']) {
  await cp(join('public', folder), join(outDir, folder), {
    recursive: true,
    filter: (file) => !file.endsWith('poker_table.glb') && !file.endsWith('.pdf'),
  });
}
for (const folder of ['textures/floor', 'textures/wall']) {
  const target = join(outDir, folder);
  await mkdir(target, { recursive: true });
  for (const file of await readdir(join('public', folder))) {
    if (!/\.(jpg|png)$/.test(file)) continue;
    await sharp(join('public', folder, file))
      .resize(1024, 1024, { fit: 'inside', withoutEnlargement: true })
      .toFile(join(target, file));
  }
}

await mkdir(join(outDir, 'ai'), { recursive: true });
await cp('public/ai/equity169.json', join(outDir, 'ai/equity169.json'));
if (!origin) {
  for (const file of CardAbstraction.FILES) {
    await cp(join('public/ai/mccfr', file), join(outDir, 'ai/mccfr', file));
  }
  const charts = await aiPreflop(new SolverData());
  await writeFile(join(outDir, 'ai/preflop.json'), JSON.stringify(charts));
}
