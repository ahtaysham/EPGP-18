const fs = require('node:fs');
const host = (process.env.POSTHOG_HOST || 'https://us.posthog.com').replace(/\/+$/, '');
const projectId = process.env.POSTHOG_PROJECT_ID || '831885';
const apiKey = process.env.POSTHOG_PERSONAL_API_KEY;
const output = 'analytics/traffic.json';

// Read-only legacy baseline captured from planner_analytics_events.
// PostHog and Supabase both received page_view events during the overlap,
// so only PostHog events strictly after this timestamp are added.
const LEGACY_CUTOFF = '2026-12-28 15:08:36.823043';
const LEGACY = {
  page_views: 1353,
  unique_visitors: 81,
  identified_visitors: 34,
  daily: [{"day":"2026-12-16","page_views":51,"unique_visitors":7},{"day":"2026-12-17","page_views":43,"unique_visitors":8},{"day":"2026-12-18","page_views":95,"unique_visitors":9},{"day":"2026-12-19","page_views":248,"unique_visitors":20},{"day":"2026-12-20","page_views":295,"unique_visitors":13},{"day":"2026-12-21","page_views":143,"unique_visitors":8},{"day":"2026-12-22","page_views":37,"unique_visitors":9},{"day":"2026-12-23","page_views":61,"unique_visitors":7},{"day":"2026-12-24","page_views":42,"unique_visitors":10},{"day":"2026-12-25","page_views":14,"unique_visitors":4},{"day":"2026-12-26","page_views":134,"unique_visitors":15},{"day":"2026-12-27","page_views":109,"unique_visitors":16},{"day":"2026-12-28","page_views":81,"unique_visitors":6}]
};

async function main() {
  fs.mkdirSync('analytics', { recursive: true });
  if (!apiKey) {
    fs.writeFileSync(output, JSON.stringify({configured:false,source:'PostHog',fetched_at:new Date().toISOString(),page_views:LEGACY.page_views,unique_visitors:LEGACY.unique_visitors,identified_visitors:LEGACY.identified_visitors,daily:LEGACY.daily,sections:[],message:'Add POSTHOG_PERSONAL_API_KEY to this repository to enable live PostHog reporting.'}, null, 2));
    console.log('PostHog secret not configured. Published legacy-only analytics snapshot; deployment can continue.');
    return;
  }
  if (!/^\d+$/.test(projectId)) throw new Error('POSTHOG_PROJECT_ID must be numeric.');
  async function query(hogql) {
    const response = await fetch(`${host}/api/projects/${projectId}/query/`, {
      method:'POST',
      headers:{Authorization:`Bearer ${apiKey}`,'Content-Type':'application/json'},
      body:JSON.stringify({query:{kind:'HogQLQuery',query:hogql}})
    });
    if (!response.ok) throw new Error(`PostHog API HTTP ${response.status}: ${(await response.text()).slice(0,300)}`);
    return response.json();
  }
  const after = `timestamp > toDateTime64('${LEGACY_CUTOFF}', 6, 'UTC')`;
  const [summary,daily,sections,active7,active30,platforms]=await Promise.all([
    query(`SELECT count(), uniq(distinct_id), uniqIf(person_id, person_id IS NOT NULL) FROM events WHERE event = 'page_view' AND ${after}`),
    query(`SELECT toDate(timestamp), count(), uniq(distinct_id) FROM events WHERE event = 'page_view' AND ${after} GROUP BY toDate(timestamp) ORDER BY toDate(timestamp)`),
    query("SELECT properties.section, count() FROM events WHERE event = 'page_view' AND timestamp >= now() - INTERVAL 30 DAY GROUP BY properties.section ORDER BY count() DESC LIMIT 20"),
    query("SELECT uniq(distinct_id) FROM events WHERE event = 'page_view' AND timestamp >= now() - INTERVAL 7 DAY"),
    query("SELECT uniq(distinct_id) FROM events WHERE event = 'page_view' AND timestamp >= now() - INTERVAL 30 DAY"),
    query(`SELECT properties.platform, count() FROM events WHERE event = 'page_view' AND ${after} GROUP BY properties.platform ORDER BY count() DESC`)
  ]);
  const row=summary.results?.[0]||[0,0,0],week=active7.results?.[0]||[0],active=active30.results?.[0]||[0];
  const merged=new Map(LEGACY.daily.map(x=>[x.day,{...x,source:'legacy'}]));
  for (const x of (daily.results||[])) {
    const day=String(x[0]).slice(0,10), existing=merged.get(day);
    if(existing) {
      // Preserve legacy visitor counts on the transition date; IDs are not
      // cross-compatible, but page views after the cutoff are non-overlapping.
      existing.page_views += Number(x[1]||0);
      existing.posthog_unique_visitors = Number(x[2]||0);
      existing.source='legacy+posthog';
    } else {
      merged.set(day,{day,page_views:Number(x[1]||0),unique_visitors:Number(x[2]||0),source:'posthog'});
    }
  }
  const allDaily=[...merged.values()].sort((a,b)=>a.day.localeCompare(b.day));
  const postViews=Number(row[0]||0);
  const totalViews=LEGACY.page_views+postViews;
  fs.writeFileSync(output,JSON.stringify({
    configured:true,source:'Reconciled legacy Supabase + PostHog',fetched_at:new Date().toISOString(),
    reconciliation:{legacy_cutoff_utc:LEGACY_CUTOFF,legacy_page_views:LEGACY.page_views,posthog_page_views_after_cutoff:postViews,unique_visitor_method:'Legacy and PostHog visitor IDs are not cross-compatible; lifetime unique visitors are reported from the legacy source only.'},
    page_views:totalViews,unique_visitors:LEGACY.unique_visitors,identified_visitors:LEGACY.identified_visitors,
    active_7d:{unique_visitors:Number(week[0]||0)},active_30d:{unique_visitors:Number(active[0]||0)},
    daily:allDaily,sections:(sections.results||[]).map(x=>({section:String(x[0]||'Other'),views:Number(x[1]||0)})),
    platforms:[{platform:'EPGP-18',page_views:LEGACY.page_views,source:'legacy baseline'},...(platforms.results||[]).map(x=>({platform:String(x[0]||'Unclassified'),page_views:Number(x[1]||0),source:'PostHog'}))]
  },null,2));
  console.log(`Reconciled analytics: ${LEGACY.page_views} legacy views + ${postViews} post-cutover PostHog views = ${totalViews} lifetime page views.`);
}
main().catch(e=>{console.error(e);process.exit(1);});
