// Authenticated administrator-only reconciled lifetime traffic report.
const json = (statusCode, body) => ({
  statusCode,
  headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  body: JSON.stringify(body)
});
const LEGACY_CUTOFF = "2026-12-28 15:08:36.823043";
const LEGACY = {
  page_views: 1353, unique_visitors: 81, identified_visitors: 34,
  daily: [{"day":"2026-12-16","page_views":51,"unique_visitors":7,"source":"legacy"},{"day":"2026-12-17","page_views":43,"unique_visitors":8,"source":"legacy"},{"day":"2026-12-18","page_views":95,"unique_visitors":9,"source":"legacy"},{"day":"2026-12-19","page_views":248,"unique_visitors":20,"source":"legacy"},{"day":"2026-12-20","page_views":295,"unique_visitors":13,"source":"legacy"},{"day":"2026-12-21","page_views":143,"unique_visitors":8,"source":"legacy"},{"day":"2026-12-22","page_views":37,"unique_visitors":9,"source":"legacy"},{"day":"2026-12-23","page_views":61,"unique_visitors":7,"source":"legacy"},{"day":"2026-12-24","page_views":42,"unique_visitors":10,"source":"legacy"},{"day":"2026-12-25","page_views":14,"unique_visitors":4,"source":"legacy"},{"day":"2026-12-26","page_views":134,"unique_visitors":15,"source":"legacy"},{"day":"2026-12-27","page_views":109,"unique_visitors":16,"source":"legacy"},{"day":"2026-12-28","page_views":89,"unique_visitors":6,"source":"legacy"}]
};
exports.handler = async (event) => {
  if (event.httpMethod !== "GET") return json(405, { error: "Method not allowed" });
  const token = (event.headers.authorization || event.headers.Authorization || "").replace(/^Bearer\\s+/i, "");
  if (!token) return json(401, { error: "Sign-in required" });
  const supabaseUrl = process.env.SUPABASE_URL || "https://wkouqhuxuvifkobtzgak.supabase.co";
  const supabaseKey = process.env.SUPABASE_PUBLISHABLE_KEY;
  const posthogKey = process.env.POSTHOG_PERSONAL_API_KEY;
  const projectId = process.env.POSTHOG_PROJECT_ID || "831885";
  const posthogHost = (process.env.POSTHOG_HOST || "https://us.posthog.com").replace(/\\/$/, "");
  if (!supabaseKey || !posthogKey) return json(503, {error:"Analytics backend is not configured."});
  if (!/^\\d+$/.test(projectId)) return json(503, {error:"PostHog project ID must be numeric."});
  try {
    const auth = await fetch(supabaseUrl + "/auth/v1/user", {headers:{apikey:supabaseKey,Authorization:"Bearer "+token}});
    if (!auth.ok) return json(401,{error:"Your session is invalid or expired. Please sign in again."});
    const user = await auth.json();
    const roles = await fetch(supabaseUrl + "/rest/v1/app_admins?select=role&user_id=eq."+encodeURIComponent(user.id), {headers:{apikey:supabaseKey,Authorization:"Bearer "+token}});
    if (!roles.ok) return json(403,{error:"Administrator access could not be verified."});
    const roleRows = await roles.json();
    if (!Array.isArray(roleRows) || !roleRows.some(x=>x.role==="admin")) return json(403,{error:"Administrator access required."});
    const query = async (hogql) => {
      const r = await fetch(posthogHost+"/api/projects/"+projectId+"/query/",{method:"POST",headers:{Authorization:"Bearer "+posthogKey,"Content-Type":"application/json"},body:JSON.stringify({query:{kind:"HogQLQuery",query:hogql}})});
      if(!r.ok) throw new Error("PostHog query failed ("+r.status+").");
      return r.json();
    };
    const after = "timestamp > toDateTime64('"+LEGACY_CUTOFF+"', 6, 'UTC')";
    const [summary,dailyRows,activeToday,active7,active30] = await Promise.all([
      query("SELECT count(), uniq(distinct_id), uniqIf(distinct_id, person_id IS NOT NULL) FROM events WHERE event = 'page_view' AND "+after),
      query("SELECT toDate(timestamp), count(), uniq(distinct_id) FROM events WHERE event = 'page_view' AND "+after+" GROUP BY toDate(timestamp) ORDER BY toDate(timestamp)"),
      query("SELECT uniq(distinct_id) FROM events WHERE event = 'page_view' AND timestamp >= now() - INTERVAL 1 DAY"),
      query("SELECT uniq(distinct_id) FROM events WHERE event = 'page_view' AND timestamp >= now() - INTERVAL 7 DAY"),
      query("SELECT uniq(distinct_id) FROM events WHERE event = 'page_view' AND timestamp >= now() - INTERVAL 30 DAY")
    ]);
    const totals=summary.results?.[0]||[0,0,0];
    const merged=new Map(LEGACY.daily.map(x=>[x.day,{...x}]));
    for(const row of dailyRows.results||[]){
      const day=String(row[0]).slice(0,10),old=merged.get(day);
      if(old){old.page_views+=Number(row[1]||0);old.posthog_unique_visitors=Number(row[2]||0);old.source="legacy+posthog";}
      else merged.set(day,{day,page_views:Number(row[1]||0),unique_visitors:Number(row[2]||0),source:"posthog"});
    }
    const daily=[...merged.values()].sort((a,b)=>a.day.localeCompare(b.day));
    const posthogViews=Number(totals[0]||0);
    return json(200,{
      source:"Reconciled legacy Supabase + post-cutover PostHog",
      fetched_at:new Date().toISOString(),
      page_views:LEGACY.page_views+posthogViews,
      unique_visitors:LEGACY.unique_visitors,
      identified_visitors:LEGACY.identified_visitors,
      today_unique_visitors:Number(activeToday.results?.[0]?.[0]||0),
      active_7d:Number(active7.results?.[0]?.[0]||0),
      active_30d:Number(active30.results?.[0]?.[0]||0),
      reconciliation:{legacy_page_views:LEGACY.page_views,posthog_page_views_after_cutoff:posthogViews,legacy_cutoff_utc:LEGACY_CUTOFF},
      daily
    });
  } catch(error) {
    console.error("Reconciled analytics error:",error);
    return json(502,{error:error.message||"Could not retrieve analytics."});
  }
};
