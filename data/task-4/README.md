# Task 4: image resize benchmark

Задача последовательно декодирует четыре JPEG-файла, уменьшает каждый до размера не более 320 × 320 пикселей и снова кодирует в JPEG с качеством 82. Готовые изображения записываются в `thumbs/`; скрипты создают эту директорию автоматически.

Файлы задачи:

- `image-1.jpeg` ... `image-4.jpeg` — входные данные;
- `index.html` и `script.js` — браузерная версия на Canvas API;
- `node.mjs`, `bun.mjs`, `deno.mjs` — версии на `sharp`;
- `python.py` — версия на Pillow;
- `package.json`, `package-lock.json`, `deno.lock` и `requirements.txt` — зависимости.

Все команды ниже выполняются из директории `data/task-4`.

## Node.js

```bash
npm ci
npm run bench
```

## Deno

`sharp` содержит нативный модуль, поэтому Deno нужно разрешить его установочный скрипт:

```bash
deno install --allow-scripts=npm:sharp
deno run --allow-read --allow-write --allow-env --allow-ffi --allow-sys deno.mjs
```

## Bun

```bash
bun install
bun bun.mjs
```

## Python

```bash
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install -r requirements.txt
python3 python.py
```

## Browser

Запустите HTTP-сервер:

```bash
python3 -m http.server 8080
```

Откройте `http://localhost:8080/` и нажмите **Run benchmark**. Сервер можно остановить сочетанием `Ctrl+C`.

## Зависимости

Node.js, Bun и Deno используют `sharp`, который выполняет обработку изображений через нативную библиотеку `libvips`. Python-версия использует Pillow, а браузерная — встроенные `createImageBitmap`, `OffscreenCanvas` и JPEG-кодировщик браузера.

Если JavaScript-среды установлены для разных архитектур процессора, например одна из них работает через Rosetta, нативный модуль `sharp` может не загрузиться. Для сопоставимого прогона используйте одну архитектуру во всех средах.
