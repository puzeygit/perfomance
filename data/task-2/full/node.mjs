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

function revenueByRegion(orders) {
  const totals = new Map();

  for (const order of orders) {
    if (order.status !== 'paid' || order.cancelled) continue;
    totals.set(order.region, (totals.get(order.region) ?? 0) + order.total);
  }

  return [...totals.entries()].sort((a, b) => b[1] - a[1]);
}

const inputUrl = new URL('./orders.json', import.meta.url);

const result = await bench('task-2-full revenue by region node', () => {
  const orders = JSON.parse(readFileSync(inputUrl, 'utf8'));
  revenueByRegion(orders);
});

console.log(JSON.stringify(result, null, 2));
