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

function topWords(text, limit = 20) {
  const words = text.toLowerCase().match(/[a-zа-яё0-9]+/giu) ?? [];
  const freq = new Map();

  for (const word of words) {
    freq.set(word, (freq.get(word) ?? 0) + 1);
  }

  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit);
}

const bigText = readFileSync(new URL('./big-text.txt', import.meta.url), 'utf8');

const result = await bench('task-1 top words node', () => {
  topWords(bigText);
});

console.log(JSON.stringify(result, null, 2));
