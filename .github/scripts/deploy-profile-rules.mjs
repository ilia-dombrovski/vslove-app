// One-purpose deployment of the tested Firestore rules to the default production
// Firestore database. No user documents, indexes, functions or hosting are changed.
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { GoogleAuth } from 'google-auth-library';

const project = 'fire-app-a69cc';
const releaseName = `projects/${project}/releases/cloud.firestore`;
const api = 'https://firebaserules.googleapis.com/v1/';
const baselineCommit = '8134a1138023f03586eeb1a97927b590cab55252';
const target = readFileSync('firestore.rules', 'utf8');
const baseline = execFileSync('git',['show',baselineCommit+':firestore.rules'],{encoding:'utf8'});
// Compare tokens, not formatting/comments. Quoted literals remain intact.
function tokens(s) {
  return (s.match(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\*[\s\S]*?\*\/|\/\/[^\r\n]*|[\w]+|[^\s]/g)||[])
    .filter(x=>!x.startsWith('//')&&!x.startsWith('/*')).join('\n');
}
const hash = s=>createHash('sha256').update(tokens(s)).digest('hex');
const creds = JSON.parse(readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS,'utf8'));
if (creds.project_id !== project) throw Error('Credential project does not match production.');
const auth = new GoogleAuth({scopes:['https://www.googleapis.com/auth/cloud-platform']});
const client = await auth.getClient();
const request = async (method,name,data)=> (await client.request({method,url:api+name,...(data?{data}:{})})).data;
async function active() {
  const release = await request('GET',releaseName);
  const ruleset = await request('GET',release.rulesetName);
  const files = ruleset.source?.files || [];
  if(files.length!==1 || typeof files[0].content!=='string') throw Error('Unexpected rules source; refusing to overwrite.');
  return { release, text:files[0].content };
}
try {
  const before = await active();
  console.log('Current ruleset:',before.release.rulesetName);
  console.log('Current rules hash:',hash(before.text),'baseline:',hash(baseline),'target:',hash(target));
  if(hash(before.text) === hash(target)) {
    console.log('Production rules already match the tested repository version.');
  } else {
    if(hash(before.text)!==hash(baseline)) throw Error('Production rules differ from the expected pre-monitoring baseline. No release changed.');
    const next = await request('POST',`projects/${project}/rulesets`,{source:{files:[{name:'firestore.rules',content:target}]}});
    // A concurrent console publish must not be overwritten.
    if((await active()).release.rulesetName!==before.release.rulesetName) throw Error('Production rules changed concurrently. No release changed.');
    await request('PATCH',releaseName,{release:{name:releaseName,rulesetName:next.name},updateMask:'rulesetName'});
    const after = await active();
    if(after.release.rulesetName!==next.name || hash(after.text)!==hash(target)) throw Error('Could not verify the newly released rules.');
    console.log('Verified production ruleset:',after.release.rulesetName);
  }
} catch (error) {
  // Avoid dumping HTTP request config/authorization headers.
  console.error('Rules deployment stopped:',error.response?.status||'',error.response?.data?.error?.message||error.message);
  process.exitCode=1;
}
