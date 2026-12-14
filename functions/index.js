import { initializeApp } from "firebase-admin/app";
import { FieldValue, Timestamp, getFirestore } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { onDocumentCreated } from "firebase-functions/v2/firestore";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { localityBands } from "./locality-counts.js";
import { friendPush } from "./friend-push.js";

initializeApp();

const invalidTokens = new Set([
  "messaging/registration-token-not-registered",
  "messaging/invalid-registration-token"
]);

export const notifyFriend = onDocumentCreated("cheers/{recipient}/inbox/{messageId}", async event => {
  const message = event.data?.data();
  if (!message) return;
  const settings = getFirestore().doc("push/" + event.params.recipient);
  const push = friendPush(message, event.params.messageId, (await settings.get()).data());
  if (!push) return;

  const db = getFirestore();
  const ref = event.data.ref;
  const claimed = await db.runTransaction(async tx => {
    const snapshot = await tx.get(ref);
    if (!snapshot.exists) return false;
    const state = snapshot.data();
    if (state.friendPushDeliveredAt || (state.friendPushLeaseUntil?.toMillis() || 0) > Date.now()) return false;
    tx.update(ref, {friendPushLeaseUntil: Timestamp.fromMillis(Date.now() + 180000)});
    return true;
  });
  if (!claimed) return;
  const expired = [];
  let delivered = false;
  try {
  for (let offset = 0; offset < push.tokens.length; offset += 500) {
    const tokens = push.tokens.slice(offset, offset + 500);
    const result = await getMessaging().sendEachForMulticast({
      tokens,
      data: push.data,
      webpush: {headers: {Urgency: "high", TTL: "3600"}}
    });
    result.responses.forEach((response, index) => {
      if (response.success) delivered = true;
      const code = response.error?.code;
      if (invalidTokens.has(code)) expired.push(tokens[index]);
      else if (code) console.warn("Friend notification delivery failed", code);
    });
  }
  if (expired.length) await settings.update({tokens: FieldValue.arrayRemove(...expired)});
  } finally {
    await db.runTransaction(async tx => {
      if (!(await tx.get(ref)).exists) return;
      const patch = {friendPushLeaseUntil: FieldValue.delete()};
      if (delivered) patch.friendPushDeliveredAt = FieldValue.serverTimestamp();
      tx.update(ref, patch);
    });
  }
});

/* Private city selections are read only by this trusted server for aggregation.
   No UID, individual city, or exact small group count is sent to clients. */
const localityCache = new Map();
export const getLocalityCounts = onCall({maxInstances:3,timeoutSeconds:45}, async request => {
  if (!request.auth) throw new HttpsError("unauthenticated","Sign in first.");
  const day=request.data?.day;
  const now=new Date(), utc=Date.parse(now.toISOString().slice(0,10)+"T00:00:00Z");
  const parsed=typeof day==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(day)?Date.parse(day+"T00:00:00Z"):NaN;
  if (!Number.isFinite(parsed)||new Date(parsed).toISOString().slice(0,10)!==day||Math.abs(parsed-utc)>86400000)
    throw new HttpsError("invalid-argument","Invalid reading day.");
  for(const [key,entry] of localityCache) if(entry.expires<=Date.now()) localityCache.delete(key);
  let entry=localityCache.get(day);
  if(!entry){
    const promise=(async()=>{
      const db=getFirestore(), active=await db.collection("globe").where("lit","==",day).select().get();
      const rows=[];
      for(let offset=0;offset<active.docs.length;offset+=200){
        const refs=active.docs.slice(offset,offset+200).map(d=>db.collection("globeLocalities").doc(d.id));
        const settings=await db.getAll(...refs);
        for(const s of settings)if(s.exists)rows.push({uid:s.id,city:s.data().city});
      }
      const bands=localityBands(rows);
      // Resolve only aggregated GeoNames IDs, never send a reader's UID or a small locality to the provider.
      const result=[];
      for(let offset=0;offset<bands.length;offset+=8){
        const part=await Promise.all(bands.slice(offset,offset+8).map(async row=>{
          if(!row.id.startsWith("geo_"))return row;
          try{
            const u=new URL("https://geocoding-api.open-meteo.com/v1/get");
            u.searchParams.set("id",row.id.slice(4));u.searchParams.set("language","ru");
            const response=await fetch(u,{signal:AbortSignal.timeout(6000)});
            if(!response.ok)return null;
            const p=await response.json();
            if("geo_"+p.id!==row.id||!/^PPL/.test(p.feature_code||"")||!p.name||!Number.isFinite(p.latitude)||!Number.isFinite(p.longitude)||Math.abs(p.latitude)>90||Math.abs(p.longitude)>180)return null;
            return {...row,name:String(p.name).slice(0,120),country:String(p.country||"").slice(0,120),region:String(p.admin1||"").slice(0,120),lat:p.latitude,lon:p.longitude};
          }catch(e){return null;}
        }));
        result.push(...part.filter(Boolean));
      }
      return {cities:result};
    })();
    entry={expires:Date.now()+60000,promise};localityCache.set(day,entry);
  }
  try{return await entry.promise;}
  catch(e){if(localityCache.get(day)===entry)localityCache.delete(day);throw e;}
});
