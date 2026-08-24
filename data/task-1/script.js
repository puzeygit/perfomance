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

const output = document.querySelector('#output');
const runButton = document.querySelector('#run');
const bigTextPromise = fetch('./big-text.txt').then((response) => {
  if (!response.ok) throw new Error(`Failed to load input: ${response.status}`);
  return response.text();
});

async function runBenchmark() {
  runButton.disabled = true;
  output.textContent = 'Running...';

  try {
    const bigText = await bigTextPromise;
    const result = await bench('task-1 top words browser', () => {
      topWords(bigText);
    });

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
