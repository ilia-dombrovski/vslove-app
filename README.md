# В Слове

**В Слове — приложение для ежедневного чтения Библии, духовного общения и взаимного воодушевления.**

Цель проекта — помочь читателям регулярно пребывать в Слове Божьем, следовать выбранному расписанию и поддерживать друг друга.

## Возможности

- Чтение Библии по готовым и индивидуальным расписаниям, ссылки на Восстановительный перевод.
- Отметки прочитанного, пламя дня, серии чтения, статистика и награды.
- Вопросы по прочитанному.
- Совместное чтение, группы и челленджи.
- Друзья, приглашения и воодушевления.
- Глобус читателей, отображающий их главное расписание и активность.
- Вход через Google, локальное хранение и облачная синхронизация прогресса.
- Установка веб-приложения на главный экран телефона.

## Архитектура

Приложение построено на HTML, CSS и JavaScript без обязательного этапа сборки. Firebase используется для авторизации и социальных функций.

| Файл или каталог | Назначение |
|---|---|
| `index.html` | Разметка и подключение модулей |
| `src/` | Расписания, прогресс, состояние, визуальные и социальные модули |
| `src/progress-visual.js` | Основные изображения и эффекты огонька, включая глобус |
| `styles/` | Стили интерфейса и анимации |
| `auth.js` | Авторизация и интеграция социальных функций |
| `globe.js` | Глобус читателей |
| `data.js` | Данные для чтения |
| `firestore.rules` | Правила доступа к базе |
| `manifest.webmanifest`, `sw.js` | Установка приложения и уведомления |
| `tests/` | Автоматические проверки |

### Схема взаимодействия модулей

```mermaid
flowchart TD
    Reader(("Читатель"))
    Google(("Вход через Google"))

    subgraph SOCIAL["Сообщество"]
        direction TB
        Auth["Вход и профиль<br/>auth.js"]
        Lookup["Поиск друзей<br/>src/friend-lookup.js"]
        Friends["Друзья и приглашения<br/>src/friend-actions.js"]
        Groups["Совместное чтение<br/>src/reading-groups.js"]
        Globe["Глобус читателей<br/>globe.js"]
        FriendProgress["Прогресс друзей<br/>src/friend-progress.js"]
        Encouragement["Воодушевления<br/>src/encouragement-service.js"]
        Kinds["Типы сообщений<br/>src/encouragement-config.js"]
        Auth --> Lookup & Friends & Groups & Globe & FriendProgress & Encouragement
        Encouragement -. настройки .-> Kinds
    end

    subgraph READING["Чтение и расписания"]
        direction TB
        App["Интерфейс и логика приложения<br/>src/app.js"]
        Sinai["Челлендж и вопросы по чтению<br/>sinai.html"]
        Plans["Планы чтения Библии<br/>src/bible-schedule.js"]
        Ministry["Расписания служения<br/>src/ministry-schedule.js"]
        Verses["Ссылки на стихи<br/>src/bible-verses.js"]
        App --> Sinai & Plans & Ministry & Verses
    end

    subgraph PROGRESS["Прогресс и профиль"]
        direction TB
        State["Схема состояния<br/>src/state-schema.js"]
        Progress["Отметки и серии чтения<br/>src/reading-progress.js"]
        Flame["Пламя и эффекты<br/>src/progress-visual.js"]
        Data["Данные чтения<br/>data.js"]
        Awards["Визуализация наград<br/>src/award-visual.js"]
    end

    subgraph PLATFORM["Платформа и уведомления"]
        direction TB
        DB[("Firebase Firestore")]
        Functions["Облачные функции уведомлений<br/>functions/index.js"]
        Push["Подготовка push<br/>functions/friend-push.js"]
        SW["Push и установка PWA<br/>sw.js"]
        DB -->|события сообщений| Functions
        Functions --> Push
        Functions -->|отправка push| SW
    end

    Reader -->|авторизация| Google
    Google -->|подтверждает вход| Auth
    Reader -->|читает и отмечает| App
    Auth <-->|профили и синхронизация| DB
    Encouragement -->|сообщения| DB
    App --> State & Progress & Flame & Awards
    Plans --> Data
    Progress -. синхронизация через auth.js .-> Auth
    SW -. уведомление .-> Reader

    classDef social fill:#dcfce7,stroke:#38a169,color:#14532d,stroke-width:1.5px;
    classDef reading fill:#dbeafe,stroke:#3978c6,color:#17365d,stroke-width:1.5px;
    classDef progress fill:#fef3c7,stroke:#c39334,color:#713f12,stroke-width:1.5px;
    classDef platform fill:#fce7f3,stroke:#c05b80,color:#831843,stroke-width:1.5px;
    classDef actor fill:#ede9fe,stroke:#8171bb,color:#35265d,stroke-width:1.5px;
    class Auth,Lookup,Friends,Groups,Globe,FriendProgress,Encouragement,Kinds social;
    class App,Sinai,Plans,Ministry,Verses reading;
    class State,Progress,Flame,Data,Awards progress;
    class DB,Functions,Push,SW platform;
    class Reader,Google actor;
```

Схема показывает основные функциональные связи, а не полный граф импортов JavaScript. Её исходный текст хранится в README и может обновляться вместе с архитектурой проекта.

Подробности: [архитектура проекта](docs/ARCHITECTURE.md).

## Запуск и тестирование

Для локальной разработки запустите из корня репозитория:

```sh
python3 -m http.server 8000
```

Откройте http://localhost:8000. Для облачных функций необходим настроенный Firebase и разрешённый домен авторизации.

```sh
python3 tests/run_browser.py
python3 tests/test_remind.py
node tests/social.mjs
```

Браузерным тестам нужен Chrome или Chromium; путь можно задать через CHROME_BIN. Проверки правил Firestore выполняются в изолированном Firebase Emulator. Автоматические проверки описаны в [.github/workflows/modular-regression.yml](.github/workflows/modular-regression.yml).

## Развёртывание и безопасность

Приложение можно публиковать через GitHub Pages или Firebase Hosting. Для облачных функций нужны Firebase Authentication (Google), Firestore, корректная конфигурация в `firebase-config.js` и согласованные правила доступа из `firestore.rules`. Не публикуйте приватные ключи или данные пользователей. Изменения схемы хранения и правил следует отдельно проверять перед выпуском.

## Глобус читателей

Книги Библии представлены территориями на глобусе. Положение читателя определяется главным расписанием; пламя показывает активность чтения. Пользователь может скрыть себя с глобуса. 

## Развитие проекта

Приоритеты — удобство ежедневного чтения, сохранность прогресса, доступность интерфейса и взаимное воодушевление читателей. Изменения должны сохранять совместимость существующих расписаний и пользовательских данных.

