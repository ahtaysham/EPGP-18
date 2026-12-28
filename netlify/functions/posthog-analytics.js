// Netlify Function: authenticated administrator-only PostHog traffic metrics.
const json = (statusCode, body) => ({
  statusCode,
  headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  body: JSON.stringify(body)
});

exports.handler = async (event) => {
  if (event.httpMethod !== "GET") return json(405, { error: "Method not allowed" });

  const token = (event.headers.authorization || event.headers.Authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return json(401, { error: "Sign-in required" });

  const supabaseUrl = process.env.SUPABASE_URL || "https://wkouqhuxuvifkobtzgak.supabase.co";
  const supabaseKey = process.env.SUPABASE_PUBLISHABLE_KEY;
  const posthogKey = process.env.POSTHOG_PERSONAL_API_KEY;
  const projectId = process.env.POSTHOG_PROJECT_ID || "831885";
  const posthogHost = (process.env.POSTHOG_HOST || "https://us.posthog.com").replace(/\/$/, "");

  if (!supabaseKey || !posthogKey || !projectId) {
    return json(503, { error: "PostHog analytics is not configured. Set POSTHOG_PERSONAL_API_KEY and SUPABASE_PUBLISHABLE_KEY in Netlify. POSTHOG_PROJECT_ID defaults to the verified project 831885; POSTHOG_HOST defaults to the verified US cloud API host." });
  }
  if (!/^\d+$/.test(projectId)) return json(503, { error: "POSTHOG_PROJECT_ID must be the numeric PostHog project ID." });

  try {
    const authResponse = await fetch(supabaseUrl + "/auth/v1/user", {
      headers: { apikey: supabaseKey, Authorization: "Bearer " + token }
    });
    if (!authResponse.ok) return json(401, { error: "Your session is invalid or expired. Please sign in again." });
    const user = await authResponse.json();

    const roleUrl = supabaseUrl + "/rest/v1/app_admins?select=role&user_id=eq." + encodeURIComponent(user.id);
    const roleResponse = await fetch(roleUrl, {
      headers: { apikey: supabaseKey, Authorization: "Bearer " + token }
    });
    if (!roleResponse.ok) return json(403, { error: "Administrator access could not be verified." });
    const roles = await roleResponse.json();
    if (!Array.isArray(roles) || !roles.some(row => row.role === "admin")) {
      return json(403, { error: "Administrator access required." });
    }

    const queryPostHog = async (query) => {
      const response = await fetch(posthogHost + "/api/projects/" + projectId + "/query/", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + posthogKey,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ query: { kind: "HogQLQuery", query } })
      });
      if (!response.ok) {
        const detail = await response.text();
        console.error("PostHog query failed:", response.status, detail.slice(0, 500));
        throw new Error("PostHog query failed (" + response.status + "). Check project ID, host and personal API key.");
      }
      return response.json();
    };

    const [summary, daily] = await Promise.all([
      queryPostHog("SELECT count() AS page_views, uniq(distinct_id) AS unique_visitors, uniqIf(distinct_id, person_id IS NOT NULL) AS identified_visitors FROM events WHERE event = '$pageview'"),
      queryPostHog("SELECT toDate(timestamp) AS day, count() AS page_views, uniq(distinct_id) AS unique_visitors FROM events WHERE event = '$pageview' AND timestamp >= toStartOfDay(now()) - INTERVAL 6 DAY GROUP BY day ORDER BY day")
    ]);

    const totals = (summary.results && summary.results[0]) || [0, 0, 0];
    return json(200, {
      source: "PostHog",
      fetched_at: new Date().toISOString(),
      page_views: Number(totals[0] || 0),
      unique_visitors: Number(totals[1] || 0),
      identified_visitors: Number(totals[2] || 0),
      daily: (daily.results || []).map(row => ({
        day: String(row[0]),
        page_views: Number(row[1] || 0),
        unique_visitors: Number(row[2] || 0)
      }))
    });
  } catch (error) {
    console.error("PostHog analytics function error:", error);
    return json(502, { error: error.message || "Could not retrieve PostHog analytics." });
  }
};
