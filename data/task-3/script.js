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
const inputPromise = Promise.all([
  fetch('./ids-a.json').then((response) => response.json()),
  fetch('./ids-b.json').then((response) => response.json()),
]);

async function runBenchmark() {
  runButton.disabled = true;
  output.textContent = 'Running...';

  try {
    const [idsA, idsB] = await inputPromise;
    const result = await bench('task-3 analyze ids browser', () => {
      analyzeIds(idsA, idsB);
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
