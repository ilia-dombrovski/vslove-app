import { createSign } from "node:crypto";
import { Buffer } from "node:buffer";

const repo = "ilia-dombrovski/vslove-app";
const workflow = `/repos/${repo}/actions/workflows/remind.yml`;
const refreshWorkflow = `/repos/${repo}/actions/workflows/refresh-push-token.yml`;
const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");

async function github(path, token, body) {
  const response = await fetch("https://api.github.com" + path, {
    method: body ? "POST" : "GET",
    redirect: "error",
    signal: AbortSignal.timeout(12000),
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      "User-Agent": "vslove-reading-reminders"
    },
    body: body && JSON.stringify(body)
  });
  if (!response.ok) throw new Error(`GitHub ${path.split("?")[0]}: HTTP ${response.status}`);
  return response;
}

async function accessToken(env) {
  const { GITHUB_APP_CLIENT_ID: iss, GITHUB_INSTALLATION_ID: id, GITHUB_APP_PRIVATE_KEY: key } = env;
  if (!iss && !id && !key && env.GITHUB_ACTIONS_TOKEN) return env.GITHUB_ACTIONS_TOKEN;
  if (!iss || !key || !/^\d+$/.test(id)) throw new Error("Incomplete GitHub App settings");
  const now = Math.floor(Date.now() / 1000);
  const payload = encode({ alg: "RS256", typ: "JWT" }) + "." + encode({ iss, iat: now - 60, exp: now + 300 });
  const signature = createSign("RSA-SHA256").update(payload).sign(key, "base64url");
  const response = await github(`/app/installations/${id}/access_tokens`, payload + "." + signature, {
    repositories: [repo.split("/")[1]], permissions: { actions: "write" }
  });
  const { token } = await response.json();
  if (!token) throw new Error("Missing GitHub App token");
  return token;
}

async function ensureRun(path, token, now, accepts, dispatch) {
  // Align with local whole hours, including UTC offsets ending in :15, :30 or :45.
  const start = Math.floor(now / 900000) * 900000;
  const response = await github(path + "/runs?branch=main&per_page=30", token);
  const { workflow_runs: runs } = await response.json();
  for (const run of runs) {
    const created = Date.parse(run.created_at);
    if (created > now + 60000) continue;
    if (run.status !== "completed" && created > now - 600000) return "pending";
    if (created >= start && run.conclusion === "success" &&
        accepts(run)) return "done";
  }
  await github(path + "/dispatches", token, dispatch);
  return "dispatched";
}

const readingRun = (token, now) => ensureRun(workflow, token, now,
  run => run.event === "schedule" || run.display_title === "Reading reminders (timer)",
  { ref: "main", inputs: { force: "false" } });
const refreshRun = (token, now) => ensureRun(refreshWorkflow, token, now,
  run => ["schedule", "workflow_dispatch", "push"].includes(run.event), { ref: "main" });

export async function tick(env, now) {
  return readingRun(await accessToken(env), now);
}

export async function tickAll(env, now) {
  const token = await accessToken(env);
  // Failure of one workflow must not prevent the other from running.
  const results = await Promise.allSettled([readingRun(token, now), refreshRun(token, now)]);
  const names = ["Reading reminders", "Push authorization"];
  results.forEach((result, i) => {
    if (result.status === "fulfilled") console.log(names[i] + ":", result.value);
    else console.error(names[i] + ":", result.reason instanceof Error ? result.reason.message : "failed");
  });
  if (results.some(result => result.status === "rejected")) throw new Error("One or more timer checks failed");
  return results.map(result => result.value);
}
export default {
  async scheduled(event, env) {
    await tickAll(env, Date.now());
  }
};
