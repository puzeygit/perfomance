import { mkdir, readdir } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import sharp from 'sharp';

async function bench(name, fn, { warmup = 1, runs = 10 } = {}) {
  for (let i = 0; i < warmup; i++) await fn();

  const samples = [];
  let peakRss = process.memoryUsage.rss();

  for (let i = 0; i < runs; i++) {
    const t0 = performance.now();
    await fn();
    samples.push(performance.now() - t0);
    peakRss = Math.max(peakRss, process.memoryUsage.rss());
  }

  samples.sort((a, b) => a - b);

  return {
    name,
    runs,
    minMs: samples[0],
    medianMs: samples[Math.floor(samples.length / 2)],
    maxMs: samples[samples.length - 1],
    peakRssMb: Math.round(peakRss / 1024 / 1024),
    samples,
  };
}

const taskDir = fileURLToPath(new URL('./', import.meta.url));
await mkdir(join(taskDir, 'thumbs'), { recursive: true });

async function resizeOne(file, size = 320) {
  const info = await sharp(file)
    .resize({ width: size, height: size, fit: 'inside' })
    .jpeg({ quality: 82 })
    .toFile(join(taskDir, 'thumbs', basename(file)));

  return { file, width: info.width, height: info.height, bytes: info.size };
}

async function resizeBatch(files, size = 320) {
  const rows = [];

  for (const file of files) {
    rows.push(await resizeOne(file, size));
  }

  return rows;
}

const files = (await readdir(taskDir))
  .filter((file) => /^image-\d+\.jpeg$/u.test(file))
  .sort()
  .map((file) => join(taskDir, file));

const result = await bench('task-4 resize images node', () => {
  return resizeBatch(files);
});

console.log(JSON.stringify(result, null, 2));
