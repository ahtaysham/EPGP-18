// Supabase Edge Function: send-alumni-notifications
// Deploy only to an isolated staging project after the SQL migration is approved.
// Required secrets: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, RESEND_API_KEY, EMAIL_FROM.
// Never place these secrets in browser code or commit real values.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-worker-secret",
};

const copy: Record<string, { subject: string; heading: string; body: string }> = {
  request_submitted: {
    subject: "Your EPGP alumni verification request was received",
    heading: "Request received",
    body: "Your alumni verification request has been submitted. You can sign in to the EPGP Planner portal to review its status.",
  },
  correction_requested: {
    subject: "Action required: EPGP alumni verification",
    heading: "More information is required",
    body: "An administrator has requested a correction or additional information. Sign in to the EPGP Planner portal to read the instructions and respond.",
  },
  request_resubmitted: {
    subject: "Your updated EPGP alumni verification was received",
    heading: "Updated request received",
    body: "Your corrected alumni verification submission has been received and is awaiting review.",
  },
  request_approved: {
    subject: "Your EPGP alumni verification was approved",
    heading: "Verification approved",
    body: "Your alumni verification has been approved. Sign in to the EPGP Planner portal to access your updated membership.",
  },
  request_rejected: {
    subject: "An update on your EPGP alumni verification",
    heading: "Verification decision available",
    body: "A decision has been recorded for your alumni verification request. Sign in to the EPGP Planner portal to review its status.",
  },
};

function htmlEscape(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[c]!);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405, headers: corsHeaders });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const resendKey = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("EMAIL_FROM");
  if (!supabaseUrl || !serviceKey || !resendKey || !from) {
    return new Response(JSON.stringify({ error: "Email service environment is incomplete." }), {
      status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  // This endpoint is intended for a trusted scheduler/worker. The service key
  // remains server-side; do not expose or invoke this endpoint from the student UI.
  const supplied = req.headers.get("x-worker-secret");
  const workerSecret = Deno.env.get("WORKER_SECRET");
  if (!workerSecret || supplied !== workerSecret) {
    return new Response("Unauthorized", { status: 401, headers: corsHeaders });
  }

  const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  const { data: jobs, error: claimError } = await db.rpc("epgp_claim_alumni_notifications", { p_limit: 20 });
  if (claimError) {
    return new Response(JSON.stringify({ error: "Unable to claim notification jobs." }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  let sent = 0, failed = 0;
  for (const job of (jobs ?? [])) {
    try {
      const { data: userResult, error: userError } = await db.auth.admin.getUserById(job.recipient_user_id);
      const email = userResult?.user?.email;
      if (userError || !email) throw new Error("Recipient email is unavailable.");
      const message = copy[job.event_type];
      if (!message) throw new Error("Unsupported notification event.");

      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${resendKey}`,
          "Content-Type": "application/json",
          "Idempotency-Key": job.id,
        },
        body: JSON.stringify({
          from,
          to: [email],
          subject: message.subject,
          html: `<div style="font-family:Arial,sans-serif;line-height:1.6;color:#172033;max-width:600px;margin:auto"><h2>${htmlEscape(message.heading)}</h2><p>${htmlEscape(message.body)}</p><p>For privacy, request details are available only after signing in to the EPGP Planner portal.</p></div>`,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(`Email provider returned HTTP ${response.status}: ${JSON.stringify(result).slice(0, 500)}`);

      const { error: updateError } = await db.from("epgp_notification_outbox")
        .update({ delivery_status: "sent", sent_at: new Date().toISOString(), provider_message_id: result.id ?? null, last_error: null })
        .eq("id", job.id);
      if (updateError) throw new Error("Email sent but outbox status update failed; provider idempotency protects retry.");
      sent++;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown delivery error";
      await db.from("epgp_notification_outbox")
        .update({ delivery_status: "failed", last_error: message.slice(0, 1000) })
        .eq("id", job.id);
      failed++;
    }
  }

  return new Response(JSON.stringify({ claimed: jobs?.length ?? 0, sent, failed }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
