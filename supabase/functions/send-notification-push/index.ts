import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
const cors={"Access-Control-Allow-Origin":"https://ahtaysham.github.io","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"};
const reply=(v:unknown,s=200)=>new Response(JSON.stringify(v),{status:s,headers:{...cors,"Content-Type":"application/json"}});
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return reply({error:"Method not allowed"},405);
 try{
  const url=Deno.env.get("SUPABASE_URL")!,anon=Deno.env.get("SUPABASE_ANON_KEY")!,service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const auth=req.headers.get("Authorization")||"",caller=createClient(url,anon,{global:{headers:{Authorization:auth}}});
  const {data:u,error:ue}=await caller.auth.getUser();if(ue||!u.user)return reply({error:"Unauthorized"},401);
  const db=createClient(url,service),{data:a}=await db.from("app_admins").select("role").eq("user_id",u.user.id).maybeSingle();
  if(a?.role!=="admin")return reply({error:"Administrator access required"},403);
  const pub=Deno.env.get("VAPID_PUBLIC_KEY")!,priv=Deno.env.get("VAPID_PRIVATE_KEY")!,subject=Deno.env.get("VAPID_SUBJECT")||""mailto:Eil25ahtaysham@iimk.ac.in";
  webpush.setVapidDetails(subject,pub,priv);
  const body=await req.json(),ids=Array.isArray(body.notification_ids)?body.notification_ids.slice(0,500):[];
  if(!ids.length)return reply({error:"notification_ids required"},400);
  const {data:rows,error}=await db.from("planner_notifications").select("id,recipient_user_id,title,body").in("id",ids).in("channel",["push","both"]);
  if(error)throw error;let sent=0,failed=0;
  for(const n of rows||[]){
   const {data:subs,error:se}=await db.from("planner_push_subscriptions").select("id,endpoint,p256dh,auth_key").eq("user_id",n.recipient_user_id);if(se)throw se;
   let ok=false;
   for(const s of subs||[])try{await webpush.sendNotification({endpoint:s.endpoint,keys:{p256dh:s.p256dh,auth:s.auth_key}},JSON.stringify({title:n.title,body:n.body,url:"/EPGP-18/v2/"}));ok=true;}
   catch(e){const code=(e as {statusCode?:number}).statusCode;if(code===404||code===410)await db.from("planner_push_subscriptions").delete().eq("id",s.id);}
   await db.from("planner_notifications").update({delivery_status:ok?"sent":"failed",delivered_at:ok?new Date().toISOString():null}).eq("id",n.id);
   if(ok)sent++;else failed++;
  }
  return reply({sent,failed,processed:(rows||[]).length});
 }catch(e){console.error(e);return reply({error:e instanceof Error?e.message:"Push delivery failed"},500);}
});
