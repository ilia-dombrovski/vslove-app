# Тестовая копия: test.bible-fire.ru

Ветка `dev` публикуется на `https://test.bible-fire.ru` через Cloudflare Workers (Static Assets). Тестовая копия работает на отдельном проекте Firebase и не касается боевой базы `fire-app-a69cc`. Прод (`bible-fire.ru`) по-прежнему публикуется GitHub Pages с `main`.

## Как это устроено

- `.cloudflare/build-test.mjs` копирует сайт в `dist/`, подменяет `firebase-config.js` значениями из переменных сборки и добавляет `_headers` с `noindex`. Боевой `firebase-config.js` в репозитории не меняется, поэтому слияние `dev` в `main` его не затрагивает.
- Сборка останавливается с ошибкой, если какая-то переменная не задана или содержит `fire-app-a69cc`.
- `.cloudflare/wrangler.jsonc` описывает Worker `vslove-test` и привязывает к нему домен `test.bible-fire.ru`.
- В `dist/` не попадают `functions/`, `tests/`, `docs/`, `.github/`, `CNAME`, `firestore.rules`.

## Шаг 1. Firebase: тестовый проект

1. В Firebase Console создайте проект, например `vslove-test`. Имя проекта потом не изменить.
2. **Authentication → Sign-in method**: включите Google.
3. **Authentication → Settings → Authorized domains**: добавьте `test.bible-fire.ru`.
4. **Firestore Database → Create database**: режим production, регион тот же, что у боевой базы.
5. **Project settings → Your apps → Web app**: зарегистрируйте веб-приложение и скопируйте `firebaseConfig`. Нужны шесть значений: `apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`.
6. Выложите правила Firestore из репозитория (только правила, без Hosting и Functions):
   ```bash
   firebase deploy --only firestore:rules --project <ID_ТЕСТОВОГО_ПРОЕКТА>
   ```
   Команду запускайте из корня репозитория, из ветки `dev`. Всегда указывайте `--project` явно: `.firebaserc` в репозитории нет, и без флага можно попасть не в тот проект.

Облачные функции (`notifyFriend`) в тестовый проект не нужны. Push-уведомления друзьям на тесте работать не будут, остальное работает.

## Шаг 2. Cloudflare: сборка из GitHub

1. **Workers & Pages → Create → Import a repository** и выберите `ilia-dombrovski/vslove-app`.
2. Имя проекта: `vslove-test` (должно совпадать с `name` в `.cloudflare/wrangler.jsonc`).
3. **Production branch**: `dev`.
4. **Build command**: `node .cloudflare/build-test.mjs`
5. **Deploy command**: `npx wrangler deploy --config .cloudflare/wrangler.jsonc`
6. **Root directory**: `/`.
7. **Variables and secrets** (обычные переменные сборки, не секреты, так как значения попадают в публичный сайт):
   - `FIREBASE_API_KEY`
   - `FIREBASE_AUTH_DOMAIN`
   - `FIREBASE_PROJECT_ID`
   - `FIREBASE_STORAGE_BUCKET`
   - `FIREBASE_MESSAGING_SENDER_ID`
   - `FIREBASE_APP_ID`
8. **Отключите сборки для остальных веток** (Non-production branch builds). Для `vslole-reminder-timer` такие сборки только падали.
9. Домен `bible-fire.ru` уже в Cloudflare. Запись для `test.bible-fire.ru` создаётся автоматически при первом деплое (`custom_domain: true`). Если в зоне уже есть запись `test` с другим назначением, удалите её до деплоя.

## Шаг 3. Проверка

1. Дождитесь зелёной сборки в Cloudflare.
2. Откройте `https://test.bible-fire.ru`: страница должна загрузиться.
3. Войдите через Google, поставьте отметку чтения.
4. В Firebase Console тестового проекта (Firestore) должен появиться документ пользователя. В боевой базе ничего нового появиться не должно.
5. `curl -sI https://test.bible-fire.ru | grep -i x-robots-tag` должен показать `noindex, nofollow`.

## Что не делает тестовая копия

- Не получает напоминания и push друзей: они идут из GitHub Actions в боевой проект.
- Не делится данными с продом: пользователи, прогресс и группы в тестовом проекте отдельные.
- Установленное с тестового домена PWA считается отдельным приложением.

## Локальная проверка сборки

```bash
FIREBASE_API_KEY=... FIREBASE_AUTH_DOMAIN=... FIREBASE_PROJECT_ID=... \
FIREBASE_STORAGE_BUCKET=... FIREBASE_MESSAGING_SENDER_ID=... FIREBASE_APP_ID=... \
node .cloudflare/build-test.mjs
npx wrangler deploy --dry-run --config .cloudflare/wrangler.jsonc
```
