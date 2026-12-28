import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

async function sha256(value: string) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function makeIcs(rows: any[]) {
  const esc = (v: unknown) => String(v ?? "").replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
  const toUtc = (date: string, time: string) => {
    const m = time.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (!m) return null;
    let h = Number(m[1]) % 12;
    if (m[3].toUpperCase() === "PM") h += 12;
    const local = new Date(date + "T" + String(h).padStart(2, "0") + ":" + m[2] + ":00+05:30");
    return local.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  };
  const fold = (line: string) => {
    const chunks: string[] = [];
    while (line.length > 70) { chunks.push(line.slice(0, 70)); line = " " + line.slice(70); }
    chunks.push(line);
    return chunks.join("\r\n");
  };
  const events = rows.map((r) => {
    const parts = String(r.time || "").split(/\s*-\s*/);
    if (parts.length !== 2) return "";
    const start = toUtc(r.date, parts[0]);
    const end = toUtc(r.date, parts[1]);
    if (!start || !end) return "";
    const original = String(r.remarks || "").match(/(?:originally scheduled for|rescheduled session of) ([^.]*)/i)?.[1] || "";
    const uidSeed = [r.track, r.code, r.course, original || r.date].join("|");
    const uid = btoa(unescape(encodeURIComponent(uidSeed))).replace(/[^A-Za-z0-9]/g, "").slice(0, 48) + "@epgp18-planner";
    const summary = r.code + " · " + r.course;
    const description = ["Faculty: " + (r.faculty || "Not specified"), "Track: " + r.track, "Quarter V · EPGP-18", r.remarks || ""].filter(Boolean).join("\\n");
    return [
      "BEGIN:VEVENT", "UID:" + uid, "DTSTAMP:" + new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""),
      "DTSTART:" + start, "DTEND:" + end, "SUMMARY:" + esc(summary),
      "DESCRIPTION:" + esc(description), "LOCATION:" + esc("IIM Kozhikode · EPGP-18"),
      "STATUS:CONFIRMED", "END:VEVENT"
    ].join("\r\n");
  }).filter(Boolean);
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//EPGP-18//Q5 Personal Calendar//EN",
    "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:EPGP-18 Q5 - My Selected Courses",
    "X-WR-TIMEZONE:Asia/Kolkata", ...events, "END:VCALENDAR", ""
  ].join("\r\n");
}

// Merge the protected base timetable with administrator-published schedule overrides.
async function loadSchedule(admin: any) {
  const { data, error } = await admin.from("epgp18_private").select("data").eq("key", "schedule").single();
  if (error || !Array.isArray(data?.data) || !data.data.length) throw new Error("Could not load the EPGP-18 timetable.");

  const { data: overrides, error: overrideError } = await admin
    .from("epgp_schedule_entries")
    .select("entry_key,entry_data,is_deleted");
  if (overrideError) throw new Error("Could not load the latest EPGP-18 schedule changes.");

  const merged = new Map<string, any>();
  for (const row of data.data as any[]) {
    const key = row._adminKey || [row.batch || "EPGP-18", row.track, row.code, row.course, row.date, row.time].join("|");
    merged.set(key, { ...row, _adminKey: key });
  }
  for (const row of overrides || []) {
    if (row.is_deleted) merged.delete(row.entry_key);
    else merged.set(row.entry_key, { ...row.entry_data, _adminKey: row.entry_key });
  }

  return [...merged.values()]
    .filter((row: any) => !row.cancelled)
    .sort((a: any, b: any) => String(a.date || "").localeCompare(String(b.date || "")) || String(a.time || "").localeCompare(String(b.time || "")));
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const url = new URL(req.url);
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default;
  const publishable = Deno.env.get("SUPABASE_ANON_KEY") || JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}").default;
  if (!serviceKey || !publishable) return json({ error: "Calendar service configuration is incomplete." }, 500);
  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  try {
    if (req.method === "POST") {
      const auth = req.headers.get("Authorization") || "";
      const jwt = auth.startsWith("Bearer ") ? auth.slice(7) : "";
      if (!jwt) return json({ error: "Sign in with your IIMK account to enable calendar subscription." }, 401);
      const userClient = createClient(supabaseUrl, publishable, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: "Bearer " + jwt } } });
      const { data: userData, error: userError } = await userClient.auth.getUser(jwt);
      if (userError || !userData.user || !/^eil25.*@iimk\.ac\.in$/i.test(userData.user.email || "")) {
        return json({ error: "A valid EPGP-18 student sign-in is required." }, 403);
      }
      const body = await req.json();
      if (body.action !== "subscribe" || !Array.isArray(body.course_ids)) return json({ error: "Invalid subscription request." }, 400);
      const ids = [...new Set(body.course_ids.filter((x: unknown) => typeof x === "string" && x.length <= 300))];
      if (!ids.length) return json({ error: "Select at least one course before subscribing." }, 400);
      let token = typeof body.existing_token === "string" && body.existing_token.length >= 40 ? body.existing_token : "";
      if (!token) {
        const bytes = crypto.getRandomValues(new Uint8Array(32));
        token = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
      }
      const tokenHash = await sha256(token);
      const { error } = await admin.from("q5_calendar_subscriptions").upsert({
        user_id: userData.user.id, token_hash: tokenHash, course_ids: ids, updated_at: new Date().toISOString()
      }, { onConflict: "user_id" });
      if (error) throw error;
      return json({ success: true, token, feed_url: supabaseUrl + "/functions/v1/q5-calendar?token=" + token });
    }

    if (req.method === "GET") {
      const token = url.searchParams.get("token") || "";
      if (!/^[a-f0-9]{64}$/i.test(token)) return new Response("Not found", { status: 404, headers: cors });
      const tokenHash = await sha256(token);
      const { data: subscription, error } = await admin.from("q5_calendar_subscriptions")
        .select("course_ids").eq("token_hash", tokenHash).maybeSingle();
      if (error || !subscription) return new Response("Calendar subscription not found.", { status: 404, headers: cors });
      await admin.from("q5_calendar_subscriptions").update({ last_accessed_at: new Date().toISOString() }).eq("token_hash", tokenHash);
      const schedule = await loadSchedule(admin);
      const ids = new Set(subscription.course_ids || []);
      const rows = schedule.filter((r: any) => ids.has(String(r.track) + "|" + r.code + "|" + r.course));
      const ics = makeIcs(rows);
      return new Response(ics, {
        status: 200,
        headers: {
          ...cors, "Content-Type": "text/calendar; charset=utf-8",
          "Content-Disposition": 'inline; filename="EPGP18-Q5-Personal-Calendar.ics"',
          "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
          "Pragma": "no-cache", "ETag": '"' + await sha256(ics) + '"'
        }
      });
    }
    return json({ error: "Method not allowed." }, 405);
  } catch (error) {
    console.error("q5-calendar error:", error);
    return json({ error: "Calendar service could not complete the request." }, 500);
  }
});
