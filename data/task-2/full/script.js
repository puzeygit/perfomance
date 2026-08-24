function revenueByRegion(orders) {
  const totals = new Map();

  for (const order of orders) {
    if (order.status !== 'paid' || order.cancelled) continue;
    totals.set(order.region, (totals.get(order.region) ?? 0) + order.total);
  }

  return [...totals.entries()].sort((a, b) => b[1] - a[1]);
}

async function bench(name, fn, { warmup = 3, runs = 20 } = {}) {
  for (let i = 0; i < warmup; i++) await fn();

  const samples = [];

  for (let i = 0; i < runs; i++) {
    const t0 = performance.now();
    await fn();
    samples.push(performance.now() - t0);
  }

  samples.sort((a, b) => a - b);

  return {
    name,
    runs,
    minMs: samples[0],
    medianMs: samples[Math.floor(samples.length / 2)],
    maxMs: samples[samples.length - 1],
    samples,
  };
}

async function runEndToEnd() {
  const orders = await fetch('./orders.json', { cache: 'no-store' })
    .then((response) => {
      if (!response.ok) throw new Error(`Failed to load input: ${response.status}`);
      return response.json();
    });

  return revenueByRegion(orders);
}

const output = document.querySelector('#output');
const runButton = document.querySelector('#run');

async function runBenchmark() {
  runButton.disabled = true;
  output.textContent = 'Running...';

  try {
    const result = await bench('task-2-full revenue by region browser', runEndToEnd);
    output.textContent = JSON.stringify(result, null, 2);
    console.log(result);
  } catch (error) {
    output.textContent = error.stack ?? String(error);
  } finally {
    runButton.disabled = false;
  }
}

runButton.addEventListener('click', runBenchmark);

if (new URLSearchParams(window.location.search).get('auto') === '1') {
  runBenchmark();
}
