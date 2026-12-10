# Портфолио Евгении Бондаревой

Одностраничный статический сайт на Astro. Десктопная композиция собрана из экспорта Figma 1440 × 7200 и пропорционально масштабируется. Слои находятся в `public/design/`, а их позиции заданы в `src/pages/index.astro`. Подписи для скринридеров повторяют тексты макета.

Требуется Node.js 22.12 или новее.

```sh
npm ci
npm run dev
npm run build
```

Для Cloudflare Pages с Git команда сборки `npm run build`, выходная папка `dist`. Для Direct Upload подойдёт ZIP с содержимым `dist` и файлом `index.html` в корне.

Плеер использует два синтезированных демотрека.

## GitHub Pages
Use GitHub Actions as the Pages source. On push to main, the workflow installs dependencies, builds the site and publishes dist. No build artifacts are committed.
