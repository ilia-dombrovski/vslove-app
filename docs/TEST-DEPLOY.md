# Публикация тестовой копии

Firebase Hosting обслуживает сайт проекта `vslove-test` по адресу https://vslove-test.web.app/. После подключения пользовательского домена https://test.bible-fire.ru/ открывает тот же релиз. Публикация ручная. Слияние в `dev` само по себе не выпускает версию в Firebase Hosting.

## Выпуск из dev

Используйте чистую рабочую копию репозитория. Войдите в Firebase CLI под аккаунтом с доступом к Hosting проекта `vslove-test`. В настройках веб-приложения этого проекта возьмите шесть значений веб-конфигурации и задайте соответствующие переменные окружения.

| Поле | Переменная |
| --- | --- |
| apiKey | FIREBASE_API_KEY |
| authDomain | FIREBASE_AUTH_DOMAIN |
| projectId | FIREBASE_PROJECT_ID |
| storageBucket | FIREBASE_STORAGE_BUCKET |
| messagingSenderId | FIREBASE_MESSAGING_SENDER_ID |
| appId | FIREBASE_APP_ID |

Из корня репозитория выполните команды по порядку. При ошибке сборки остановите выпуск.

```sh
git switch dev
git pull --ff-only origin dev
node .cloudflare/build-test.mjs && firebase deploy --only hosting --project vslove-test --config firebase.test.json
```

Сборка создаёт `dist/` с тестовым `firebase-config.js`. Конфигурация `firebase.test.json` публикует этот каталог и задаёт заголовок `X-Robots-Tag: noindex, nofollow`. Для уже опубликованной первой версии использовался API Firebase Hosting, исходники `dev` и веб-конфигурация тестового проекта. У последующих ручных выпусков через CLI тот же сайт назначения.

## Проверка выпуска

1. Сравните `version.json` в рабочей копии с ответами обоих адресов после подключения домена. Убедитесь в консоли Hosting, что пользовательский домен имеет статус Connected.
2. Проверьте `firebase-config.js` на опубликованном сайте. Значение `projectId` должно быть `vslove-test`.
3. В Firebase Authentication для тестового проекта включите Google и проверьте оба имени в Authorized domains. Войдите с тестовой учётной записью, отметьте один отрывок и проверьте сохранение после обновления страницы.

## Инфраструктура

DNS зоны ведётся в Cloudflare. Для пользовательского домена используйте записи, показанные Firebase Hosting, в режиме DNS only. При миграции дождитесь готовности сертификата до переключения адресных записей. Сборки из Git у прежнего Worker `vslove-test` отключаются при переключении. Конфигурация Wrangler больше не назначает Worker пользовательский домен.

Основная версия публикуется GitHub Pages из `main`. База и пользователи теста принадлежат отдельному проекту. Напоминания и push друзьям отправляются из боевого проекта.
