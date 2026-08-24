import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';

async function bench(name, fn, { warmup = 3, runs = 20 } = {}) {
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

function analyzeIds(a, b) {
  const seen = new Set();
  const duplicates = new Set();

  for (const id of a) {
    if (seen.has(id)) duplicates.add(id);
    else seen.add(id);
  }

  const bSet = new Set(b);
  let intersection = 0;

  for (const id of seen) {
    if (bSet.has(id)) intersection++;
  }

  return { uniqueA: seen.size, duplicates: duplicates.size, intersection };
}

const idsA = JSON.parse(readFileSync(new URL('./ids-a.json', import.meta.url), 'utf8'));
const idsB = JSON.parse(readFileSync(new URL('./ids-b.json', import.meta.url), 'utf8'));

const result = await bench('task-3 analyze ids node', () => {
  analyzeIds(idsA, idsB);
});

console.log(JSON.stringify(result, null, 2));
