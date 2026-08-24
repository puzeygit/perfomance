const IMAGE_FILES = [
  './image-1.jpeg',
  './image-2.jpeg',
  './image-3.jpeg',
  './image-4.jpeg',
];

async function resizeOne(file, size = 320) {
  const bitmap = await createImageBitmap(file.blob);
  const ratio = Math.min(size / bitmap.width, size / bitmap.height, 1);
  const width = Math.round(bitmap.width * ratio);
  const height = Math.round(bitmap.height * ratio);
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d');

  ctx.drawImage(bitmap, 0, 0, width, height);

  const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.82 });
  bitmap.close?.();

  return { file: file.name, width, height, bytes: blob.size };
}

async function resizeBatch(files, size = 320) {
  const rows = [];

  for (const file of files) {
    rows.push(await resizeOne(file, size));
  }

  return rows;
}

async function bench(name, fn, { warmup = 1, runs = 10 } = {}) {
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
const filesPromise = Promise.all(
  IMAGE_FILES.map(async (url) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Failed to load ${url}: ${response.status}`);
    return { name: url.split('/').pop(), blob: await response.blob() };
  })
);

async function runBenchmark() {
  runButton.disabled = true;
  output.textContent = 'Running...';

  try {
    const files = await filesPromise;
    const result = await bench('task-4 resize images browser', () => {
      return resizeBatch(files);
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
