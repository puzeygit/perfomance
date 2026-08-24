import { parseArgs } from 'node:util';

const TASKS = [
  { name: 'task-1', path: 'data/task-1/index.html' },
  { name: 'task-2-pure', path: 'data/task-2/pure/index.html' },
  { name: 'task-2-full', path: 'data/task-2/full/index.html' },
  { name: 'task-3', path: 'data/task-3/index.html' },
  { name: 'task-4', path: 'data/task-4/index.html' },
];

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function printUsage() {
  console.log(`Usage:
  node --experimental-websocket run-browser-benchmarks.mjs \\
    --base-url <benchmark-server-url> \\
    --cdp-url <browser-debugging-url>

Options:
  --base-url  URL of the HTTP server serving this repository
  --cdp-url   Chrome DevTools Protocol HTTP endpoint
  --task      Task to run; may be repeated (default: all tasks)
  --timeout   Timeout per task in milliseconds (default: 120000)
  --help      Show this help

The URLs can also be supplied through BENCH_BASE_URL and BENCH_CDP_URL.`);
}

function parseCli() {
  const { values } = parseArgs({
    options: {
      'base-url': { type: 'string' },
      'cdp-url': { type: 'string' },
      task: { type: 'string', multiple: true },
      timeout: { type: 'string', default: '120000' },
      help: { type: 'boolean', short: 'h' },
    },
    strict: true,
  });

  if (values.help) {
    printUsage();
    process.exit(0);
  }

  const baseUrl = values['base-url'] ?? process.env.BENCH_BASE_URL;
  const cdpUrl = values['cdp-url'] ?? process.env.BENCH_CDP_URL;
  const timeout = Number(values.timeout);

  if (!baseUrl || !cdpUrl) {
    throw new Error('Both --base-url and --cdp-url are required. Use --help for details.');
  }

  if (!Number.isFinite(timeout) || timeout <= 0) {
    throw new Error('--timeout must be a positive number.');
  }

  const requestedTasks = values.task ?? [];
  const unknownTasks = requestedTasks.filter(
    (name) => !TASKS.some((task) => task.name === name),
  );

  if (unknownTasks.length > 0) {
    throw new Error(`Unknown task: ${unknownTasks.join(', ')}`);
  }

  const tasks = requestedTasks.length === 0
    ? TASKS
    : TASKS.filter((task) => requestedTasks.includes(task.name));

  return {
    baseUrl: new URL(baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`),
    cdpUrl: new URL(cdpUrl.endsWith('/') ? cdpUrl : `${cdpUrl}/`),
    tasks,
    timeout,
  };
}

async function readJson(response, context) {
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`${context} failed (${response.status}): ${body}`);
  }

  return response.json();
}

async function createTarget(cdpUrl) {
  const endpoint = new URL('json/new', cdpUrl);
  const response = await fetch(endpoint, { method: 'PUT' });
  return readJson(response, 'Creating a browser target');
}

async function closeTarget(cdpUrl, targetId) {
  const endpoint = new URL(`json/close/${encodeURIComponent(targetId)}`, cdpUrl);

  try {
    await fetch(endpoint);
  } catch {
    // The WebSocket may close before the CDP HTTP endpoint acknowledges it.
  }
}

function createCdpClient(webSocketUrl) {
  const socket = new WebSocket(webSocketUrl);
  const pending = new Map();
  let nextId = 0;

  const ready = new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', () => {
      reject(new Error('Could not connect to the browser debugging endpoint.'));
    }, { once: true });
  });

  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    const request = pending.get(message.id);

    if (!request) return;
    pending.delete(message.id);

    if (message.error) {
      request.reject(new Error(`${message.error.message} (${message.error.code})`));
    } else {
      request.resolve(message.result);
    }
  });

  socket.addEventListener('close', () => {
    for (const request of pending.values()) {
      request.reject(new Error('Browser debugging connection closed unexpectedly.'));
    }
    pending.clear();
  });

  return {
    ready,
    send(method, params = {}) {
      const id = ++nextId;
      const response = new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject });
      });

      socket.send(JSON.stringify({ id, method, params }));
      return response;
    },
    close() {
      socket.close();
    },
  };
}

async function evaluate(client, expression) {
  const response = await client.send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });

  if (response.exceptionDetails) {
    throw new Error(response.exceptionDetails.exception?.description
      ?? response.exceptionDetails.text
      ?? 'Evaluation failed in the browser.');
  }

  return response.result.value;
}

async function waitFor(client, predicate, timeout, errorMessage) {
  const deadline = Date.now() + timeout;

  while (Date.now() < deadline) {
    const result = await predicate();
    if (result !== undefined) return result;
    await delay(50);
  }

  throw new Error(errorMessage);
}

async function waitForDocument(client, timeout) {
  await waitFor(
    client,
    async () => {
      const state = await evaluate(client, 'document.readyState');
      return state === 'complete' ? true : undefined;
    },
    timeout,
    'Page did not finish loading before the timeout.',
  );
}

async function waitForBenchmark(client, timeout) {
  return waitFor(
    client,
    async () => {
      const state = await evaluate(client, `(() => {
        const output = document.querySelector('#output');
        const button = document.querySelector('#run');

        if (!output || !button) {
          return { error: 'The page does not expose #output and #run elements.' };
        }

        const text = output.textContent.trim();
        if (button.disabled || text === '' || text === 'Ready' || text === 'Running...') {
          return null;
        }

        try {
          return { result: JSON.parse(text) };
        } catch {
          return { error: text };
        }
      })()`);

      if (state?.error) throw new Error(state.error);
      return state?.result;
    },
    timeout,
    'Benchmark did not finish before the timeout.',
  );
}

async function runTask(task, config) {
  const target = await createTarget(config.cdpUrl);
  const client = createCdpClient(target.webSocketDebuggerUrl);

  try {
    await client.ready;
    await client.send('Runtime.enable');
    await client.send('Page.enable');

    const pageUrl = new URL(task.path, config.baseUrl);
    pageUrl.searchParams.set('auto', '1');
    await client.send('Page.navigate', { url: pageUrl.href });
    await waitForDocument(client, config.timeout);

    return await waitForBenchmark(client, config.timeout);
  } finally {
    client.close();
    await closeTarget(config.cdpUrl, target.id);
  }
}

async function main() {
  const config = parseCli();

  if (typeof WebSocket === 'undefined') {
    throw new Error(
      'This script needs Node.js 22+ or Node.js 20 with --experimental-websocket.',
    );
  }

  const results = {};

  for (const task of config.tasks) {
    process.stderr.write(`Running ${task.name}...\n`);
    results[task.name] = await runTask(task, config);
  }

  console.log(JSON.stringify(results, null, 2));
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
