// Сборка тестовой копии (test.bible-fire.ru) для Firebase Hosting.
// Копирует статический сайт в dist/ и подменяет firebase-config.js конфигом тестового
// проекта Firebase из переменных окружения сборки. Боевой конфиг в репозитории не меняется,
// поэтому слияние dev в main его не затронет.
import { cpSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const PROD_PROJECT = "fire-app-a69cc";
const VARS = {
  apiKey: "FIREBASE_API_KEY",
  authDomain: "FIREBASE_AUTH_DOMAIN",
  projectId: "FIREBASE_PROJECT_ID",
  storageBucket: "FIREBASE_STORAGE_BUCKET",
  messagingSenderId: "FIREBASE_MESSAGING_SENDER_ID",
  appId: "FIREBASE_APP_ID"
};
// Не попадает на сайт. functions/ нельзя оставлять: это Firebase Functions, а не сайт.
const SKIP = new Set([
  ".git", ".github", ".cloudflare", ".claude", "functions", "tests", "docs", "dist",
  "node_modules", "CNAME", "AGENTS.md", "README.md", "DESIGN.md", "firebase.json", "firebase.test.json", ".firebase", "firebase-debug.log", "firestore.rules"
]);

const config = {};
const missing = [];
for (const [key, name] of Object.entries(VARS)) {
  const value = (process.env[name] || "").trim();
  if (value) config[key] = value; else missing.push(name);
}
if (missing.length) {
  console.error(`Не заданы переменные сборки: ${missing.join(", ")}`);
  process.exit(1);
}
// Тестовая копия не должна писать в боевую базу, даже если переменные заданы по ошибке.
if (Object.values(config).some(value => value.includes(PROD_PROJECT))) {
  console.error(`Конфиг указывает на боевой проект ${PROD_PROJECT}, сборка остановлена`);
  process.exit(1);
}

if (config.projectId !== "vslove-test") {
  console.error("Ожидается тестовый проект vslove-test");
  process.exit(1);
}

const root = resolve(process.cwd());
const out = resolve(root, "dist");
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
// Копируем верхнеуровневые элементы по одному: cpSync не копирует каталог внутрь самого себя.
for (const name of readdirSync(root)) {
  if (SKIP.has(name)) continue;
  cpSync(resolve(root, name), resolve(out, name), { recursive: true });
}

// Отдельный макет доступен только на тестовом сайте по адресу /design/.
cpSync(resolve(root, ".cloudflare/design"), resolve(out, "design"), { recursive: true });

// Explicit opt-in only after the Google OAuth callback is registered.
// The deployed config remains JSON-shaped for the next build to read.
config.testSameOriginAuth = process.env.TEST_AUTH_SAME_ORIGIN === "true";
writeFileSync(resolve(out, "firebase-config.js"), `export const firebaseConfig = ${JSON.stringify(config, null, 2)};\n`);
// Тестовую копию не должны индексировать поисковики.
writeFileSync(resolve(out, "_headers"), "/*\n  X-Robots-Tag: noindex, nofollow\n");
console.log(`dist/ собран для проекта ${config.projectId}`);
