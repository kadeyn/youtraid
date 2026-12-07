import { createClient } from "https://esm.sh/@supabase/supabase-js@2.120.0";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const $ = s => document.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money = n => n ? "$" + Number(n).toLocaleString("en-US") : "—";
let uid = null, me = "";

/* ---------- sign in (email link, no passwords) ---------- */
$("#authForm").addEventListener("submit", async e => {
  e.preventDefault();
  const email = $("#email").value.trim();
  const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname } });
  $("#authMsg").textContent = error ? "Couldn't send the link. Check the email and try again." : "Check your email for a sign-in link.";
});
$("#nameForm").addEventListener("submit", async e => {
  e.preventDefault();
  const name = $("#newName").value.trim(); if (!name) return;
  const { error } = await sb.from("profiles").upsert({ id: uid, name });
  if (error){ $("#authMsg").textContent = "Couldn't save your name."; return; }
  me = name; enter();
});
$("#lockBtn").onclick = async () => { await sb.auth.signOut(); location.reload(); };
async function onSession(session){
  if (!session){ $("#auth").classList.remove("hide"); $("#app").classList.add("hide"); return; }
  uid = session.user.id;
  const { data } = await sb.from("profiles").select("name").eq("id", uid).maybeSingle();
  if (data){ me = data.name; enter(); }
  else { $("#authForm").classList.add("hide"); $("#nameForm").classList.remove("hide"); $("#authMsg").textContent = ""; }
}
let entered = false;
async function enter(){
  $("#auth").classList.add("hide"); $("#app").classList.remove("hide");
  await load();
  if (!entered){ entered = true; sb.channel("all").on("postgres_changes", { event: "*", schema: "public" }, () => load()).subscribe(); }
}
sb.auth.getSession().then(({ data }) => onSession(data.session));
sb.auth.onAuthStateChange((ev, session) => { if (ev === "SIGNED_IN" && !entered) onSession(session); });

/* ---------- data ---------- */
const S = { items: [], wants: [], offers: [] };
const T = r => Date.parse(r.created_at) || 0;
async function load(){
  const [a, b, c] = await Promise.all([
    sb.from("items").select("*").order("created_at", { ascending: false }).limit(1000),
    sb.from("wants").select("*").order("created_at", { ascending: false }).limit(1000),
    sb.from("offers").select("*").order("created_at", { ascending: false }).limit(500),
  ]);
  if (a.error || b.error || c.error){ toast("Couldn't load. Check your connection."); return; }
  S.items = a.data.map(r => ({ ...r, oid: r.owner_id, desc: r.descr, wantsFor: r.wants_for, t: T(r) }));
  S.wants = b.data.map(r => ({ ...r, oid: r.owner_id, t: T(r) }));
  S.offers = c.data.map(r => ({ ...r, itemName: r.item_name, itemValue: r.item_value, toId: r.to_id, toOwner: r.to_owner, fromId: r.from_id, fromOwner: r.from_owner, offeredNames: r.offered_names, offeredValue: r.offered_value, t: T(r) }));
  render();
}

/* ---------- matching: one plain category tag + key words, never exact models ---------- */
const STOP = new Set("a an the and or for with of in on to my any some new used old like good nice big small".split(" "));
const words = t => String(t || "").toLowerCase().replace(/[^a-z0-9 ]/g," ").split(/\s+/).filter(w => w.length > 2 && !STOP.has(w)).map(w => w.replace(/(es|s)$/,""));
function matches(want, item){
  if (!want || !item) return false;
  const wc = words(want.category).join(" "), ic = words(item.category).join(" ");
  if (wc && ic && (wc === ic || ic.includes(wc) || wc.includes(ic))) return true;
  const hay = new Set(words([item.name, item.category, item.desc].join(" ")));
  return words(want.text + " " + want.category).some(w => hay.has(w));
}
const mine = () => S.items.filter(i => i.oid === uid);
const myWants = () => S.wants.filter(w => w.oid === uid);
const forYou = () => S.items.filter(i => i.oid !== uid && myWants().some(w => matches(w, i))).sort((a,b) => (b.t||0) - (a.t||0));
const seekers = item => S.wants.filter(w => w.oid !== item.oid && matches(w, item));

/* ---------- views ---------- */
let view = "wants", mkMode = "items", q = "";
$("#nav").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; view = b.dataset.v; render(); });

function card(i){
  const sk = seekers(i).length;
  return `<button class="card" data-open="${esc(i.id)}">
    <div class="ph">${i.photo ? `<img alt="" src="${esc(i.photo)}">` : esc((i.name||"?")[0])}<span class="tag">worth about ${money(i.value)}</span></div>
    <div class="cb"><h3>${esc(i.name)}</h3>
      <div class="meta">${esc(i.owner)} · ${esc(i.category || "item")}${i.sample ? " · sample" : ""}</div>
      <div class="wantline">Wants: <b>${esc(i.wantsFor || "open to offers")}</b></div>
      ${sk ? `<div class="meta">${sk} ${sk>1?"people are":"person is"} looking for this</div>` : ""}
    </div></button>`;
}
const emptyBox = (h,p,btn) => `<div class="empty"><h3>${h}</h3><p>${p}</p>${btn||""}</div>`;

const V = {
  wants(){
    const fy = forYou(), top = fy[0], w = myWants();
    return `<div class="head"><div><h2>Your wants</h2><p>Only items that match your want list. Nothing else.</p></div><button class="btn y" data-go="post" data-mode="want">+ Add a want</button></div>
    ${top ? `<div class="nudge"><h3>${esc(top.owner)} has ${esc(top.name)}. Swap with ${esc(top.owner)}?</h3><button class="btn y" data-offer="${esc(top.id)}">Make an offer</button></div>` : ""}
    ${w.length ? `<p>${w.map(x => `<span class="chip">${esc(x.text)}</span>`).join("")}</p>` : ""}
    ${fy.length ? `<div class="grid">${fy.map(card).join("")}</div>`
      : w.length ? emptyBox("Nothing matches yet","We'll keep checking. New posts that match your wants show up here.")
      : emptyBox("Tell us what you want","Add a want, like a refrigerator, or upload a screenshot from Pinterest. Every matching item lands here.", `<button class="btn" data-go="post" data-mode="want">Add your first want</button>`)}`;
  },
  market(){
    const ql = q.trim().toLowerCase(), items = S.items.filter(i => !ql || [i.name,i.category,i.desc,i.wantsFor,i.owner].join(" ").toLowerCase().includes(ql)).sort((a,b)=>(b.t||0)-(a.t||0));
    const wants = S.wants.filter(w => !ql || (w.text+" "+w.category+" "+w.owner).toLowerCase().includes(ql)).sort((a,b)=>(b.t||0)-(a.t||0));
    return `<div class="head"><div><h2>Marketplace</h2><p>Every item posted, and what each person wants for it.</p></div>
      <div style="display:flex;gap:10px;flex-wrap:wrap"><input class="search" id="q" placeholder="Search" value="${esc(q)}"><div class="seg"><button data-mk="items" class="${mkMode==="items"?"on":""}">Items</button><button data-mk="wants" class="${mkMode==="wants"?"on":""}">Everyone's wants</button></div></div></div>
    ${mkMode === "items"
      ? (items.length ? `<div class="grid">${items.map(card).join("")}</div>` : emptyBox("No items yet","Be the first to post something you don't use."))
      : `<p class="note">Spot something someone wants? Find it, trade for it, and set up the swap yourself.</p>` + (wants.length ? `<div class="list">${wants.map(w => {
          const have = S.items.filter(i => i.oid !== w.oid && matches(w,i)).length;
          return `<div class="li">${w.photo?`<img class="thumb" alt="" src="${esc(w.photo)}">`:""}<div class="t"><b>${esc(w.owner)}</b> wants <b>${esc(w.text)}</b><div class="meta">${esc(w.category)} · ${have} matching ${have===1?"item":"items"} posted</div></div></div>`;}).join("")}</div>` : emptyBox("No wants posted yet","Wants show up here so anyone can help make a trade happen."))}`;
  },
  post(){
    return `<div class="head"><div><h2>${postMode==="have"?"Post an item":"Add a want"}</h2><p>${postMode==="have"?"Snap a photo. We'll name it and estimate what it's worth.":"A photo, a Pinterest screenshot, or just type it."}</p></div>
      <div class="seg"><button data-pm="have" class="${postMode==="have"?"on":""}">Something I have</button><button data-pm="want" class="${postMode==="want"?"on":""}">Something I want</button></div></div>
    <form class="form" id="pf">
      <div class="drop">${draft.photo?`<img alt="" src="${esc(draft.photo)}">`:`<b>Tap to add a photo</b><span class="note">or drop one here</span>`}<input type="file" accept="image/*" id="file" aria-label="Photo"></div>
      <div class="ai" id="ai">${esc(aiMsg)}</div>
      ${postMode==="have" ? `
      <label>Product name<input name="name" required value="${esc(draft.name)}"></label>
      <div class="row2"><label>Category<input name="category" required value="${esc(draft.category)}" placeholder="refrigerator"></label>
      <label>Worth about ($)<input name="value" type="number" min="0" inputmode="numeric" value="${esc(draft.value)}"></label></div>
      <label>Description<textarea name="desc" rows="2">${esc(draft.desc)}</textarea></label>
      <label>What you want for it<input name="wantsFor" value="${esc(draft.wantsFor)}" placeholder="a bike, tools, open to offers"></label>
      <label>Notes<input name="notes" value="${esc(draft.notes)}" placeholder="pickup only, minor scratch"></label>`
      : `<label>What do you want?<input name="text" required value="${esc(draft.text)}" placeholder="a refrigerator"></label>
      <label>Category<input name="category" value="${esc(draft.category)}" placeholder="refrigerator"></label>`}
      <button class="btn" type="submit">${postMode==="have"?"Post it":"Add to my wants"}</button>
      <p class="note">Values are estimates, not prices. No money changes hands on Wantswap.</p>
    </form>`;
  },
  trades(){
    const inc = S.offers.filter(o => o.toId === uid).sort((a,b)=>b.t-a.t), out = S.offers.filter(o => o.fromId === uid).sort((a,b)=>b.t-a.t);
    const row = (o, incoming) => `<div class="li"><div class="t"><b>${incoming?esc(o.fromOwner):"You"}</b> offered <b>${esc((o.offeredNames||[]).join(", ") || "nothing yet")}</b> for <b>${esc(o.itemName)}</b>${incoming?"":` from ${esc(o.toOwner)}`}
      ${o.note?`<div class="meta">"${esc(o.note)}"</div>`:""}<div class="meta">Offered ${money(o.offeredValue)} vs ${money(o.itemValue)} · ${new Date(o.t).toLocaleDateString()}</div></div>
      <span class="st ${esc(o.status)}">${o.status==="accepted"?"Both agreed":esc(o.status)}</span>
      ${incoming && o.status==="pending" ? `<button class="btn" data-acc="${esc(o.id)}">Accept</button><button class="btn no" data-dec="${esc(o.id)}">Decline</button>` : ""}</div>`;
    return `<div class="head"><div><h2>Trades</h2><p>Offers on your items, and offers you've made.</p></div></div>
      <h3 style="margin:8px 0 10px">Offers to you</h3>${inc.length?`<div class="list">${inc.map(o=>row(o,true)).join("")}</div>`:emptyBox("No offers yet","When someone bids items on your listing, it shows up here.")}
      <h3 style="margin:24px 0 10px">Your offers</h3>${out.length?`<div class="list">${out.map(o=>row(o,false)).join("")}</div>`:emptyBox("You haven't made an offer","Open any item and tap Make an offer.")}
      <p class="note" style="margin-top:20px">An accepted offer is your trade record: items, values, both names and the date. Trades can count as taxable income.</p>`;
  },
  me(){
    const it = mine(), w = myWants(), val = it.reduce((s,i)=>s+(+i.value||0),0);
    return `<div class="head"><div><h2>${esc(me)}</h2><p>${it.length} items posted · ${money(val)} in tradeable value · ${S.offers.filter(o=>o.status==="accepted"&&(o.toId===uid||o.fromId===uid)).length} trades done</p></div></div>
    <form class="form" id="nf" style="margin-bottom:24px"><label>Your trader name<div style="display:flex;gap:8px"><input name="n" value="${esc(me)}" style="flex:1"><button class="btn alt">Save</button></div></label></form>
    <h3 style="margin-bottom:10px">Your items</h3>${it.length?`<div class="list">${it.map(i=>`<div class="li">${i.photo?`<img class="thumb" alt="" src="${esc(i.photo)}">`:""}<div class="t"><b>${esc(i.name)}</b><div class="meta">${money(i.value)} · wants ${esc(i.wantsFor||"offers")}</div></div><button class="btn no" data-del="items:${esc(i.id)}">Delete</button></div>`).join("")}</div>`:emptyBox("Nothing posted","Snap a photo of something you don't use.",`<button class="btn" data-go="post" data-mode="have">Post an item</button>`)}
    <h3 style="margin:24px 0 10px">Your wants</h3>${w.length?`<div class="list">${w.map(x=>`<div class="li"><div class="t"><b>${esc(x.text)}</b><div class="meta">${esc(x.category)}</div></div><button class="btn no" data-del="wants:${esc(x.id)}">Remove</button></div>`).join("")}</div>`:emptyBox("No wants yet","Add what you're looking for.")}`;
  }
};

function render(){
  if ($("#app").classList.contains("hide")) return;
  const focus = document.activeElement && document.activeElement.id === "q";
  [...$("#nav").children].forEach(b => { b.classList.toggle("on", b.dataset.v === view); });
  const nIn = S.offers.filter(o => o.toId === uid && o.status === "pending").length, nFy = forYou().length;
  $("#nav").children[0].innerHTML = "Your wants" + (nFy ? `<span class="n">${nFy}</span>` : "");
  $("#nav").children[3].innerHTML = "Trades" + (nIn ? `<span class="n">${nIn}</span>` : "");
  $("#who").textContent = "Trading as " + me;
  if (view === "post" && document.getElementById("pf")) return; // keep the form while typing
  $("#view").innerHTML = V[view]();
  if (focus){ const i = $("#q"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
}

/* ---------- posting with AI ---------- */
let postMode = "have", draft = {}, aiMsg = "", file = null;
function goPost(mode){ postMode = mode; draft = {}; aiMsg = ""; file = null; view = "post"; $("#view").innerHTML = ""; render(); }
function shrink(f){
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(f);
    img.onload = () => { const m = 800, k = Math.min(1, m / Math.max(img.width, img.height)), c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); c.toBlob(b => res({ data: c.toDataURL("image/jpeg", .75), blob: b }), "image/jpeg", .8); };
    img.onerror = rej; img.src = url;
  });
}
function readForm(){ const f = $("#pf"); if (f) for (const el of f.elements) if (el.name) draft[el.name] = el.value; }
async function onPhoto(f){
  readForm();
  try { const r = await shrink(f); draft.photo = r.data; file = r.blob; } catch(e){ toast("That photo couldn't be read."); return; }
  aiMsg = "Looking at your photo…"; $("#view").innerHTML = V.post();
  const { data: r, error } = await sb.functions.invoke("price-photo", { body: { image: draft.photo, mode: postMode } });
  readForm();
  if (error || !r || r.error){ aiMsg = "Couldn't read the photo. Fill in the details below."; $("#view").innerHTML = V.post(); return; }
  for (const k of ["name","category","description","value","text"]) if (r[k] != null && r[k] !== "") draft[k === "description" ? "desc" : k] = k === "value" ? Math.round(+r[k]) || "" : r[k];
  aiMsg = postMode === "have" ? `Looks like ${draft.name || "an item"}, worth about ${money(draft.value)}. Edit anything, then post.` : `Got it: ${draft.text || "your want"}. We'll show you every match.`;
  $("#view").innerHTML = V.post();
}
async function uploadPhoto(){
  if (!file) return "";
  const path = `${uid}/${crypto.randomUUID()}.jpg`;
  const { error } = await sb.storage.from("photos").upload(path, file, { contentType: "image/jpeg" });
  return error ? "" : sb.storage.from("photos").getPublicUrl(path).data.publicUrl;
}
document.addEventListener("change", e => { if (e.target.id === "file" && e.target.files[0]) onPhoto(e.target.files[0]); });
document.addEventListener("input", e => { if (e.target.id === "q"){ q = e.target.value; render(); } });
document.addEventListener("submit", async e => {
  if (e.target.id === "nf"){ e.preventDefault(); const n = e.target.n.value.trim(); if (n){ await sb.from("profiles").upsert({ id: uid, name: n }); me = n; toast("Saved"); render(); } return; }
  if (e.target.id !== "pf") return;
  e.preventDefault(); readForm();
  const btn = e.target.querySelector("button[type=submit]"); btn.disabled = true;
  const photo = await uploadPhoto();
  const { error } = postMode === "have"
    ? await sb.from("items").insert({ owner: me, name: draft.name.trim(), category: (draft.category||"").trim().toLowerCase(), value: +draft.value || 0, descr: draft.desc||"", wants_for: draft.wantsFor||"", notes: draft.notes||"", photo })
    : await sb.from("wants").insert({ owner: me, text: draft.text.trim(), category: (draft.category || draft.text).trim().toLowerCase(), photo });
  btn.disabled = false;
  if (error){ toast("Couldn't post. Try again."); return; }
  toast(postMode === "have" ? "Posted!" : "Added to your wants");
  const was = postMode; draft = {}; aiMsg = ""; file = null; view = was === "have" ? "market" : "wants"; mkMode = "items"; $("#view").innerHTML = ""; await load();
});

/* ---------- item detail and offers ---------- */
const dlg = $("#dlg"), dlb = $("#dlb");
function openItem(id){
  const i = S.items.find(x => x.id === id); if (!i) return;
  const sk = seekers(i);
  dlb.innerHTML = `<div class="ph">${i.photo?`<img alt="" src="${esc(i.photo)}">`:esc((i.name||"?")[0])}<span class="tag">worth about ${money(i.value)}</span></div>
    <h2 style="font-size:28px">${esc(i.name)}</h2>
    <div class="meta">Posted by ${esc(i.owner)} · ${esc(i.category)}${i.sample?" · sample listing":""}</div>
    ${i.desc?`<div>${esc(i.desc)}</div>`:""}
    <div class="wantline">Wants in return: <b>${esc(i.wantsFor||"open to offers")}</b></div>
    ${i.notes?`<div class="meta">Notes: ${esc(i.notes)}</div>`:""}
    ${sk.length?`<div class="meta">Also looking for this: ${sk.map(w=>esc(w.owner)).join(", ")}</div>`:""}
    <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap"><button class="btn alt" data-close>Close</button>${i.oid!==uid?`<button class="btn" data-offer="${esc(i.id)}">Make an offer</button>`:""}</div>`;
  if (!dlg.open) dlg.showModal();
}
function openOffer(id){
  const i = S.items.find(x => x.id === id); if (!i) return;
  const it = mine();
  dlb.innerHTML = `<h2 style="font-size:26px">Offer on ${esc(i.name)}</h2><div class="meta">${esc(i.owner)} wants: ${esc(i.wantsFor||"open to offers")} · worth about ${money(i.value)}</div>
    ${it.length ? `<div class="list">${it.map(m=>`<label class="pick"><input type="checkbox" value="${esc(m.id)}">${m.photo?`<img class="thumb" alt="" src="${esc(m.photo)}">`:""}<span><b>${esc(m.name)}</b><br><span class="meta">${money(m.value)}</span></span></label>`).join("")}</div>
      <div class="meta" id="tot">Pick one or more of your items.</div>
      <label class="form" style="max-width:none"><span style="font-weight:600;font-size:14px">Message (optional)</span><input id="onote" placeholder="Can pick up Saturday"></label>
      <div style="display:flex;gap:10px;justify-content:flex-end"><button class="btn alt" data-close>Cancel</button><button class="btn" data-send="${esc(i.id)}">Send offer</button></div>`
    : emptyBox("Post something first","You trade with things you own. Post an item, then come back.", `<button class="btn" data-go="post" data-mode="have">Post an item</button>`)}`;
  if (!dlg.open) dlg.showModal();
}
dlb.addEventListener("change", () => { const ids = [...dlb.querySelectorAll("input:checked")].map(x=>x.value); const v = S.items.filter(x=>ids.includes(x.id)).reduce((s,x)=>s+(+x.value||0),0); const t = $("#tot"); if (t) t.textContent = ids.length ? `${ids.length} ${ids.length>1?"items":"item"} worth about ${money(v)}` : "Pick one or more of your items."; });

document.addEventListener("click", async e => {
  const t = e.target.closest("[data-open],[data-offer],[data-go],[data-close],[data-send],[data-acc],[data-dec],[data-del],[data-mk],[data-pm]");
  if (!t) return;
  const d = t.dataset;
  if (d.open) openItem(d.open);
  else if (d.offer) openOffer(d.offer);
  else if (d.go){ dlg.close(); goPost(d.mode || "have"); }
  else if ("close" in d) dlg.close();
  else if (d.mk){ mkMode = d.mk; render(); }
  else if (d.pm){ readForm(); postMode = d.pm; aiMsg = ""; $("#view").innerHTML = V.post(); }
  else if (d.send){
    const i = S.items.find(x => x.id === d.send), ids = [...dlb.querySelectorAll("input:checked")].map(x=>x.value);
    if (!ids.length){ toast("Pick at least one item"); return; }
    const off = S.items.filter(x => ids.includes(x.id));
    const { error } = await sb.from("offers").insert({ item_id: i.id, item_name: i.name, item_value: +i.value||0, to_id: i.oid, to_owner: i.owner, from_owner: me, offered_ids: ids, offered_names: off.map(x=>x.name), offered_value: off.reduce((s,x)=>s+(+x.value||0),0), note: ($("#onote")||{}).value||"" });
    if (error){ toast("Couldn't send the offer."); return; } await load();
    dlg.close(); toast("Offer sent to " + i.owner);
  }
  else if (d.acc || d.dec){ const o = S.offers.find(x => x.id === (d.acc || d.dec)); if (o){ await sb.from("offers").update({ status: d.acc ? "accepted" : "declined", decided_at: new Date().toISOString() }).eq("id", o.id); await load(); } toast(d.acc ? "Trade agreed. Set up the handoff." : "Offer declined"); }
  else if (d.del){ const [c, id] = d.del.split(":"); await sb.from(c).delete().eq("id", id); await load(); }
});
dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });

let tt; function toast(m){ let el = $(".toast"); if (!el){ el = document.createElement("div"); el.className = "toast"; el.setAttribute("role","status"); document.body.append(el); } el.textContent = m; clearTimeout(tt); tt = setTimeout(() => el.remove(), 2600); }

