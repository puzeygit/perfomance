# Как воспроизвести замеры

В этой директории находятся исходные данные и реализации четырёх задач для браузера, Node.js, Deno, Bun и Python. Каждый скрипт самостоятельно находит входные файлы относительно своего расположения, поэтому команды можно запускать из корня репозитория, не меняя пути внутри исходников.

## Что потребуется

Для запуска установите только те среды, результаты которых хотите проверить:

- актуальный Chrome или другой браузер на Chromium;
- Node.js 20 или новее;
- Deno 2 или новее;
- Bun 1 или новее;
- Python 3.11 или новее;
- npm, входящий в комплект Node.js, для установки `sharp` в четвёртой задаче.

Команды ниже записаны для macOS и Linux. JavaScript-команды можно выполнять и в Windows из PowerShell. Python-скрипты получают RSS через Unix-модуль `resource`, поэтому в текущем виде поддерживают macOS и Linux.

Перед сравнением сохраните версии сред и сведения о компьютере:

```bash
node --version
deno --version
bun --version
python3 --version
```

Также полезно записать модель процессора, объём оперативной памяти и операционную систему: результаты с разных машин нельзя сравнивать без этого контекста.

## Задачи

| Директория | Что измеряется |
| --- | --- |
| `task-1` | Нормализация текста, подсчёт частоты слов и сортировка результата |
| `task-2/pure` | Агрегация уже загруженного и распарсенного массива заказов |
| `task-2/full` | Чтение `orders.json`, разбор JSON и последующая агрегация |
| `task-3` | Поиск дублей и пересечения двух наборов идентификаторов |
| `task-4` | Последовательное декодирование, уменьшение и кодирование четырёх JPEG-файлов |

В `task-2` используются два одинаковых файла данных, однако границы измерения различаются: вариант `pure` не включает чтение и разбор JSON, тогда как `full` повторяет полный цикл на каждом прогоне.

## Node.js

Из корня репозитория выполните:

```bash
node data/task-1/node.mjs
node data/task-2/pure/node.mjs
node data/task-2/full/node.mjs
node data/task-3/node.mjs
```

Для `task-4` сначала установите зафиксированные в `package-lock.json` зависимости:

```bash
cd data/task-4
npm ci
npm run bench
```

## Deno

Из корня репозитория выполните:

```bash
deno run --allow-read data/task-1/deno.mjs
deno run --allow-read data/task-2/pure/deno.mjs
deno run --allow-read data/task-2/full/deno.mjs
deno run --allow-read data/task-3/deno.mjs
```

В `task-4` используется нативный пакет `sharp`, поэтому Deno должен установить его локально и получить разрешение на install-скрипт:

```bash
cd data/task-4
deno install --allow-scripts=npm:sharp
deno run --allow-read --allow-write --allow-env --allow-ffi --allow-sys deno.mjs
```

Если Deno и остальные JavaScript-среды установлены для разных архитектур процессора, например одна работает через Rosetta, `sharp` может не загрузить нативный модуль. Для воспроизводимого сравнения все среды должны использовать одну архитектуру.

## Bun

Первые три задачи не требуют зависимостей:

```bash
bun data/task-1/bun.mjs
bun data/task-2/pure/bun.mjs
bun data/task-2/full/bun.mjs
bun data/task-3/bun.mjs
```

Для `task-4` установите `sharp` через Bun:

```bash
cd data/task-4
bun install
bun bun.mjs
```

## Python

Первые три задачи используют только стандартную библиотеку:

```bash
python3 data/task-1/python.py
python3 data/task-2/pure/python.py
python3 data/task-2/full/python.py
python3 data/task-3/python.py
```

Для `task-4` рекомендуется отдельное виртуальное окружение:

```bash
cd data/task-4
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install -r requirements.txt
python3 python.py
```

## Браузер

Не открывайте `index.html` через `file://`: задачи загружают исходные данные с помощью `fetch()`, которому нужен HTTP-сервер. Из корня репозитория запустите:

```bash
python3 -m http.server 8080
```

Затем откройте нужную страницу и нажмите **Run benchmark**:

- [task-1](http://localhost:8080/data/task-1/index.html)
- [task-2, pure](http://localhost:8080/data/task-2/pure/index.html)
- [task-2, full](http://localhost:8080/data/task-2/full/index.html)
- [task-3](http://localhost:8080/data/task-3/index.html)
- [task-4](http://localhost:8080/data/task-4/index.html)

Результат появится на странице и в консоли DevTools. Сервер можно остановить сочетанием `Ctrl+C` в терминале.

### Автоматический прогон

Скрипт `run-browser-benchmarks.mjs` последовательно открывает те же страницы через Chrome DevTools Protocol и собирает JSON, который они выводят. Сначала запустите HTTP-сервер из корня репозитория, а во втором терминале — Chrome или Chromium с отдельным временным профилем и включённой удалённой отладкой.

Пример для macOS:

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --headless=new \
  --remote-debugging-port=9222 \
  --user-data-dir=/tmp/runtime-benchmark-chrome \
  about:blank
```

Пример для Linux, если исполняемый файл называется `google-chrome`:

```bash
google-chrome \
  --headless=new \
  --remote-debugging-port=9222 \
  --user-data-dir=/tmp/runtime-benchmark-chrome \
  about:blank
```

Затем из корня репозитория выполните:

```bash
node --experimental-websocket run-browser-benchmarks.mjs \
  --base-url http://localhost:8080 \
  --cdp-url http://localhost:9222
```

В Node.js 22 и новее флаг `--experimental-websocket` не требуется. Чтобы запустить только часть задач, передайте `--task` один или несколько раз, например:

```bash
node --experimental-websocket run-browser-benchmarks.mjs \
  --base-url http://localhost:8080 \
  --cdp-url http://localhost:9222 \
  --task task-2-pure \
  --task task-2-full
```

Адреса не зашиты в скрипт: их также можно передать переменными окружения `BENCH_BASE_URL` и `BENCH_CDP_URL`. Доступные параметры выводятся командой `node run-browser-benchmarks.mjs --help`.

### Память браузера

Браузерные скрипты выводят только время. Для оценки памяти откройте DevTools, выберите **More tools → Performance monitor** и включите **JS heap size** — объём памяти, занятый JavaScript-объектами в управляемой куче V8. Зафиксируйте значение перед запуском и максимум во время выполнения, после чего вычислите дельту:

```text
дельта JS heap = максимум во время задачи - значение до запуска
```

Этот показатель полезен для сравнения браузерных прогонов между собой, но не эквивалентен RSS, который выводят CLI-среды: RSS включает более широкий объём памяти процесса, в том числе нативные библиотеки и служебные структуры рантайма.

## Как читать результат

Каждый запуск выводит набор отдельных измерений и сводные значения:

- `medianMs` или `median_ms` — медиана, основная цифра для сравнения времени;
- `minMs` / `min_ms` и `maxMs` / `max_ms` — границы наблюдавшихся значений;
- `peakRssMb` или `max_rss_mb` — максимальный RSS процесса во время запуска;
- `samples` — все измерения в миллисекундах.

Не сравнивайте один случайный `min` и не смешивайте RSS с дельтой `JS heap size`. Для проверки результата лучше выполнить каждый скрипт не менее трёх раз отдельными запусками и сравнить медианы.

## Условия повторяемого прогона

Чтобы снизить влияние посторонней нагрузки:

1. Подключите ноутбук к питанию и отключите энергосберегающий режим.
2. Закройте тяжёлые приложения, фоновые сборки и лишние вкладки браузера.
3. Используйте одинаковые версии исходных файлов и зависимостей.
4. Запускайте среды по очереди, а не параллельно.
5. Для браузера используйте отдельный профиль или окно инкогнито без расширений и оставляйте открытой только страницу задачи.
6. Перед публикацией результата укажите медиану нескольких запусков, версии сред и конфигурацию машины.

Небольшое расхождение с цифрами из статьи нормально: на результат влияют процессор, операционная система, версии рантаймов, фоновые процессы и температурный режим компьютера.
