import { createSign } from "node:crypto";
import { Buffer } from "node:buffer";

const repo = "ilia-dombrovski/vslove-app";
const workflow = `/repos/${repo}/actions/workflows/remind.yml`;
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

export async function tick(env, now) {
  const token = await accessToken(env);
  // Align with local whole hours, including UTC offsets ending in :15, :30 or :45.
  const start = Math.floor(now / 900000) * 900000;
  const response = await github(workflow + "/runs?branch=main&per_page=30", token);
  const { workflow_runs: runs } = await response.json();
  for (const run of runs) {
    const created = Date.parse(run.created_at);
    if (created > now + 60000) continue;
    if (run.status !== "completed" && created > now - 600000) return "pending";
    if (created >= start && run.conclusion === "success" &&
        (run.event === "schedule" || run.display_title === "Reading reminders (timer)")) return "done";
  }
  await github(workflow + "/dispatches", token, { ref: "main", inputs: { force: "false" } });
  return "dispatched";
}

export default {
  async scheduled(event, env) {
    console.log("Reading reminders:", await tick(env, Date.now()));
  }
};
