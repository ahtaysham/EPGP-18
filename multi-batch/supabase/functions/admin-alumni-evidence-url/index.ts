import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405, headers: corsHeaders });
  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey || !serviceKey) return new Response(JSON.stringify({error:"Evidence service is not configured."}), {status:503,headers:{...corsHeaders,"Content-Type":"application/json"}});
  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return new Response(JSON.stringify({error:"Authentication required."}), {status:401,headers:{...corsHeaders,"Content-Type":"application/json"}});
  try {
    const userDb = createClient(url, anonKey, {global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}});
    const {data:userData,error:userError} = await userDb.auth.getUser();
    if (userError || !userData.user) return new Response(JSON.stringify({error:"Authentication required."}), {status:401,headers:{...corsHeaders,"Content-Type":"application/json"}});
    const {data:isAdmin,error:adminError} = await userDb.rpc("epgp_is_platform_admin");
    if (adminError || isAdmin !== true) return new Response(JSON.stringify({error:"Active platform administrator access required."}), {status:403,headers:{...corsHeaders,"Content-Type":"application/json"}});
    const body = await req.json().catch(() => ({}));
    const requestId = typeof body.request_id === "string" ? body.request_id : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId)) return new Response(JSON.stringify({error:"A valid verification request ID is required."}), {status:400,headers:{...corsHeaders,"Content-Type":"application/json"}});
    const adminDb = createClient(url, serviceKey, {auth:{persistSession:false,autoRefreshToken:false}});
    const {data:request,error:requestError} = await adminDb.from("epgp_alumni_verification_requests").select("id,evidence_object_path").eq("id",requestId).maybeSingle();
    if (requestError) throw new Error("Unable to load evidence record.");
    if (!request?.evidence_object_path) return new Response(JSON.stringify({error:"No evidence file is attached to this request."}), {status:404,headers:{...corsHeaders,"Content-Type":"application/json"}});
    const {data:signed,error:signError} = await adminDb.storage.from("epgp-alumni-evidence").createSignedUrl(request.evidence_object_path,60,{download:false});
    if (signError || !signed?.signedUrl) throw new Error("Unable to create a short-lived evidence link.");
    // Fail closed: do not issue a bearer URL unless the access event is durably recorded.
    const {error:auditError} = await adminDb.from("epgp_admin_evidence_access_log").insert({
      actor_user_id:userData.user.id,
      request_id:request.id,
      event_type:"signed_url_issued",
      expires_in_seconds:60
    });
    if (auditError) throw new Error("Evidence access could not be audited; no link was issued.");
    return new Response(JSON.stringify({signed_url:signed.signedUrl,expires_in:60}), {headers:{...corsHeaders,"Content-Type":"application/json","Cache-Control":"no-store"}});
  } catch (error) {
    const message = error instanceof Error ? error.message : "Evidence access failed.";
    return new Response(JSON.stringify({error:message}), {status:400,headers:{...corsHeaders,"Content-Type":"application/json","Cache-Control":"no-store"}});
  }
});
