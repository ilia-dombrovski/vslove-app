import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, verify } from "node:crypto";
import { tick } from "./timer.mjs";

const now = Date.parse("2026-12-30T12:05:00Z");
const legacy = { GITHUB_ACTIONS_TOKEN: "test" };
const success = { event: "workflow_dispatch", display_title: "Reading reminders (timer)",
  status: "completed", conclusion: "success", created_at: "2026-12-30T12:00:20Z" };

test("retry failed or previous quarter, skip successful and active runs", async t => {
  let runs;
  const requests = [];
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    if (opts.method === "GET") return Response.json({ workflow_runs: runs });
    requests.push(JSON.parse(opts.body));
    return new Response(null, {status: 204});
  });
  for (const [run, expected] of [
    [success, "done"],
    [{...success, status:"in_progress", conclusion:null}, "pending"],
    [{...success, conclusion:"failure"}, "dispatched"],
    [{...success, display_title:"Reading reminders (test)"}, "dispatched"],
    [{...success, created_at:"2026-12-30T11:59:59Z"}, "dispatched"]
  ]) {
    runs = [run];
    assert.equal(await tick(legacy, now), expected);
  }
  assert.deepEqual(requests, Array(3).fill({ref:"main",inputs:{force:"false"}}));
});

test("installation token is scoped and refreshed on each tick", async t => {
  const {privateKey, publicKey} = generateKeyPairSync("rsa", {modulusLength:2048});
  const env = {...legacy, GITHUB_APP_CLIENT_ID:"client", GITHUB_INSTALLATION_ID:"42",
    GITHUB_APP_PRIVATE_KEY: privateKey.export({format:"pem", type:"pkcs1"})};
  let calls = 0;
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    if (url.endsWith("/app/installations/42/access_tokens")) {
      const [head, payload, sig] = opts.headers.Authorization.slice(7).split(".");
      assert.ok(verify("RSA-SHA256", Buffer.from(head+"."+payload), publicKey, Buffer.from(sig,"base64url")));
      assert.deepEqual(JSON.parse(opts.body), {repositories:["vslove-app"], permissions:{actions:"write"}});
      return Response.json({token:"installation"+(++calls)});
    }
    assert.equal(opts.headers.Authorization, "Bearer installation"+calls);
    return Response.json({workflow_runs:[success]});
  });
  await tick(env,now);
  await tick(env,now);
  assert.equal(calls,2);
});

test("access errors fail visibly without dispatch or leaking the secret", async t => {
  const fetch = t.mock.method(globalThis,"fetch",async () => new Response("sensitive",{status:401}));
  await assert.rejects(tick(legacy,now), /runs: HTTP 401$/);
  assert.equal(fetch.mock.callCount(),1);
});
