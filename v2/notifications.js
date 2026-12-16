/* EPGP Planner notification centre. Add <script src="./notifications.js"></script> before </body>. */
(() => {
 const URL="https://wkouqhuxuvifkobtzgak.supabase.co";
 const KEY="sb_publishable_wwfhNwec0dW_f7pPHlAthw_tbtfNJZg";
 const VAPID_PUBLIC_KEY="REPLACE_WITH_VAPID_PUBLIC_KEY";
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const db=window.supabase.createClient(URL,KEY); let user=null,admin=false;
 const style=document.createElement("style");style.textContent=`
 #pnBell{position:fixed;right:18px;bottom:18px;z-index:9998;border:0;border-radius:30px;padding:13px 17px;background:#173b55;color:white;font-weight:700}
 #pnPanel{display:none;position:fixed;right:16px;bottom:75px;width:min(430px,calc(100vw - 32px));max-height:75vh;overflow:auto;background:white;color:#172536;border:1px solid #ddd;border-radius:14px;box-shadow:0 12px 40px #0003;z-index:9999;padding:16px}
 .pnitem{border:1px solid #ddd;border-radius:9px;padding:10px;margin:8px 0}.pnunread{border-left:4px solid #c39a4b;background:#fffdf7}
 #pnAdmin{margin:18px 0;padding:16px;border:1px solid #ddd;border-radius:12px;background:white;color:#172536}
 #pnAdmin input,#pnAdmin textarea,#pnAdmin select{box-sizing:border-box;width:100%;padding:9px;margin:5px 0 10px;border:1px solid #ccd5df;border-radius:7px}
 #pnAdmin button,.pnbtn{padding:8px 12px;border:0;border-radius:7px;background:#173b55;color:white;margin:4px;cursor:pointer}`;
 document.head.appendChild(style);
 const panel=document.createElement("div");panel.id="pnPanel";panel.innerHTML='<div style="display:flex;justify-content:space-between"><h3>🔔 Notifications</h3><button id="pnClose" class="pnbtn">Close</button></div><div id="pnList">Sign in to view notifications.</div>';document.body.appendChild(panel);
 const bell=document.createElement("button");bell.id="pnBell";bell.textContent="🔔 Notifications";document.body.appendChild(bell);
 bell.onclick=()=>{panel.style.display=panel.style.display==="block"?"none":"block";load();};document.getElementById("pnClose").onclick=()=>panel.style.display="none";
 function toast(m){if(typeof window.toast==="function")window.toast(m);else alert(m);}
 function adminUI(){
  if(!admin||document.getElementById("pnAdmin"))return;
  const host=document.getElementById("dashboard");if(!host)return;
  const el=document.createElement("section");el.id="pnAdmin";
  el.innerHTML=`<h3>📣 Admin Notification Publisher</h3>
  <label>Title</label><input id="pnTitle" maxlength="160" placeholder="Announcement title">
  <label>Message</label><textarea id="pnBody" rows="4" maxlength="2000" placeholder="Write announcement"></textarea>
  <label>Audience</label><select id="pnAudience"><option value="all">Entire EPGP-18 batch</option><option value="track">Selected track</option><option value="course">Selected course</option><option value="selected">Selected students (UUIDs)</option></select>
  <div id="pnTrackWrap" hidden><label>Track</label><select id="pnTrack"><option>0</option><option>1</option><option>2</option><option>3</option><option>4</option><option>5</option></select></div>
  <div id="pnCourseWrap" hidden><label>Course ID</label><input id="pnCourse" placeholder="Exact course_id from course_enrollments"></div>
  <div id="pnSelectedWrap" hidden><label>Student UUIDs (comma-separated)</label><textarea id="pnSelected"></textarea></div>
  <label>Priority</label><select id="pnPriority"><option value="normal">Normal</option><option value="important">Important</option><option value="urgent">Urgent</option></select>
  <label>Delivery</label><select id="pnChannel"><option value="both">In-app + push</option><option value="in_app">In-app only</option><option value="push">Push only</option></select>
  <button id="pnPublish">Publish</button><span id="pnStatus"></span>`;
  host.insertBefore(el,host.children[1]||null);
  document.getElementById("pnAudience").onchange=()=>{let v=document.getElementById("pnAudience").value;document.getElementById("pnTrackWrap").hidden=v!=="track";document.getElementById("pnCourseWrap").hidden=v!=="course";document.getElementById("pnSelectedWrap").hidden=v!=="selected";};
  document.getElementById("pnPublish").onclick=publish;
 }
 async function recipients(){
  let mode=document.getElementById("pnAudience").value,q;
  if(mode==="selected"){let a=document.getElementById("pnSelected").value.split(",").map(x=>x.trim()).filter(Boolean);if(!a.length||a.some(x=>!/^[0-9a-f-]{36}$/i.test(x)))throw Error("Enter valid student UUIDs.");return [...new Set(a)];}
  if(mode==="track")q=await db.from("course_enrollments").select("user_id").eq("track",Number(document.getElementById("pnTrack").value));
  else if(mode==="course"){let id=document.getElementById("pnCourse").value.trim();if(!id)throw Error("Enter a course_id.");q=await db.from("course_enrollments").select("user_id").eq("course_id",id);}
  else q=await db.from("cohort_profiles").select("id");
  if(q.error)throw q.error;return [...new Set((q.data||[]).map(x=>x.user_id||x.id))];
 }
 async function publish(){
  let status=document.getElementById("pnStatus");
  try{
   let title=document.getElementById("pnTitle").value.trim(),body=document.getElementById("pnBody").value.trim();
   if(title.length<2||body.length<2)throw Error("Enter a title and message.");
   status.textContent="Finding recipients…";let ids=await recipients();if(!ids.length)throw Error("No recipients found.");
   let channel=document.getElementById("pnChannel").value;
   let rows=ids.map(recipient_user_id=>({recipient_user_id,title,body,priority:document.getElementById("pnPriority").value,channel,created_by:user.id,delivery_status:channel==="in_app"?"not_requested":"pending"}));
   let {data,error}=await db.from("planner_notifications").insert(rows).select("id");
   if(error)throw error;
   if(channel!=="in_app"){
    let {data:{session}}=await db.auth.getSession();
    let res=await fetch(URL+"/functions/v1/send-notification-push",{method:"POST",headers:{"Content-Type":"application/json","apikey":KEY,"Authorization":"Bearer "+session.access_token},body:JSON.stringify({notification_ids:data.map(x=>x.id)})});
    let result=await res.json();if(!res.ok)throw Error(result.error||"Push dispatch failed; in-app records were saved.");
   }
   status.textContent=` Published to ${ids.length} students.`;document.getElementById("pnTitle").value="";document.getElementById("pnBody").value="";
  }catch(e){status.textContent=" "+e.message;}
 }
 async function load(){
  if(!user)return;let {data,error}=await db.from("planner_notifications").select("*").eq("recipient_user_id",user.id).is("archived_at",null).order("created_at",{ascending:false}).limit(50);
  if(error){document.getElementById("pnList").textContent=error.message;return;}
  let rows=data||[],unread=rows.filter(x=>!x.read_at).length;bell.textContent=`🔔 Notifications (${unread})`;
  document.getElementById("pnList").innerHTML=rows.length?rows.map(n=>`<article class="pnitem ${n.read_at?"":"pnunread"}"><b>${esc(n.title)}</b> · ${esc(n.priority)}<p style="white-space:pre-wrap">${esc(n.body)}</p><small>${new Date(n.created_at).toLocaleString()} · ${n.read_at?"Read":"Unread"}</small>${n.read_at?"":`<br><button class="pnbtn" data-read="${n.id}">Mark read</button>`}</article>`).join(""):"<p>No notifications yet.</p>";
  document.querySelectorAll("[data-read]").forEach(b=>b.onclick=async()=>{let {error}=await db.from("planner_notifications").update({read_at:new Date().toISOString()}).eq("id",b.dataset.read).eq("recipient_user_id",user.id);if(error)toast(error.message);else load();});
 }
 function b64(s){let p="=".repeat((4-s.length%4)%4),b=atob((s+p).replace(/-/g,"+").replace(/_/g,"/"));return Uint8Array.from([...b].map(c=>c.charCodeAt(0)));}
 async function pushOptIn(){
  if(!("serviceWorker"in navigator)||!("PushManager"in window))throw Error("Push is unsupported in this browser.");
  if(!VAPID_PUBLIC_KEY.startsWith("B"))throw Error("Add your VAPID public key in notifications.js first.");
  if(await Notification.requestPermission()!=="granted")throw Error("Notification permission not granted.");
  let reg=await navigator.serviceWorker.register("./notifications-sw.js",{scope:"./"});
  let sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64(VAPID_PUBLIC_KEY)}),j=sub.toJSON();
  let {error}=await db.from("planner_push_subscriptions").upsert({user_id:user.id,endpoint:j.endpoint,p256dh:j.keys.p256dh,auth_key:j.keys.auth,user_agent:navigator.userAgent,updated_at:new Date().toISOString()},{onConflict:"endpoint"});
  if(error)throw error;toast("Background push enabled on this device.");
 }
 async function start(){
  let {data:{session}}=await db.auth.getSession();user=session?.user||null;if(!user)return;
  let {data:ad}=await db.from("app_admins").select("role").eq("user_id",user.id).maybeSingle();admin=ad?.role==="admin";adminUI();
  if("serviceWorker"in navigator&&location.protocol==="https:")navigator.serviceWorker.register("./notifications-sw.js",{scope:"./"}).catch(console.warn);
  await load();
  if(!document.getElementById("pnPushEnable")){let b=document.createElement("button");b.id="pnPushEnable";b.className="pnbtn";b.textContent="Enable background push";b.style.cssText="position:fixed;right:18px;bottom:70px;z-index:9997";b.onclick=()=>pushOptIn().catch(e=>toast(e.message));document.body.appendChild(b);}
  db.channel("planner-notifications-"+user.id).on("postgres_changes",{event:"INSERT",schema:"public",table:"planner_notifications",filter:"recipient_user_id=eq."+user.id},p=>{toast("New notification: "+p.new.title);load();}).subscribe();
 }
 db.auth.onAuthStateChange(()=>setTimeout(()=>start().catch(console.error),0));start().catch(console.error);
})();