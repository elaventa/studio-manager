// Demo data for showing Studio Manager to studios.
//
//   node scripts/seed-demo.mjs
//
// Creates ONE made-up business, "Sunset Ink Studio (Demo)", with 3 studios,
// artists, an owner login and a staff login, about 60 clients and two months
// of visits, signed consent forms and WhatsApp follow-ups. The logins are
// written to demo-login.local.txt (git-ignored), never printed to the repo.
//
// Safety:
// - It only ever touches the business with exactly DEMO_NAME.
// - Phone numbers are fake on purpose: Indian ones start with +91 1 (no
//   Indian mobile does), UK ones are Ofcom's 07700 900xxx range reserved
//   for films and TV. Tapping "Send on WhatsApp" reaches nobody.
// - To start over, delete the demo business first (needs migration 003):
//     delete from businesses where name = 'Sunset Ink Studio (Demo)';
//     delete from auth.users where email like 'demo.%@example.com';
//
// Uses the secret key from .env.local, so run it only against your own
// development project.

import { readFileSync, writeFileSync } from "node:fs";
import { randomBytes, randomUUID } from "node:crypto";
import { deflateSync } from "node:zlib";
import { createClient } from "@supabase/supabase-js";

const DEMO_NAME = "Sunset Ink Studio (Demo)";
const TZ_OFFSET_MIN = 330; // Asia/Kolkata

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split(/\r?\n/)
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);
const URL_ = env.NEXT_PUBLIC_SUPABASE_URL;
const admin = createClient(URL_, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const template = JSON.parse(readFileSync(new URL("../supabase/form-templates/form-template.tattoo-consent.v1.json", import.meta.url), "utf8"));

// ---------------------------------------------------------------- helpers
let seed = 20261205;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (a) => a[Math.floor(rand() * a.length)];
const between = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));
const chance = (p) => rand() < p;
const must = (r, what) => {
  if (r.error) throw new Error(`${what}: ${r.error.message}`);
  return r.data;
};
const istDate = (d) => new Date(d.getTime() + TZ_OFFSET_MIN * 60000).toISOString().slice(0, 10);
/** A moment on IST day `daysAgo` at hh:mm IST. */
const istAt = (daysAgo, hh, mm) => {
  const today = istDate(new Date());
  const day = new Date(Date.parse(today + "T00:00:00Z") - daysAgo * 86400000);
  return new Date(day.getTime() + (hh * 60 + mm - TZ_OFFSET_MIN) * 60000);
};

// A signature-looking PNG (a random scribble), so signed forms show one.
function signaturePng() {
  const W = 360, H = 120;
  const px = Buffer.alloc((W * 3 + 1) * H, 255);
  for (let y = 0; y < H; y++) px[y * (W * 3 + 1)] = 0;
  const dot = (x, y) => {
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++) {
        const X = Math.round(x + dx), Y = Math.round(y + dy);
        if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
        const o = Y * (W * 3 + 1) + 1 + X * 3;
        px[o] = 25; px[o + 1] = 20; px[o + 2] = 60;
      }
  };
  const a = 18 + rand() * 14, f1 = 0.04 + rand() * 0.05, f2 = 0.11 + rand() * 0.08, ph = rand() * 6;
  for (let x = 20; x < W - 30; x += 0.5) dot(x, H / 2 + a * Math.sin(x * f1 + ph) * Math.cos(x * f2));
  for (let x = 40; x < W - 80; x += 0.5) dot(x, H - 28 + 3 * Math.sin(x * 0.2));
  const crcT = [];
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(px)), chunk("IEND", Buffer.alloc(0))]);
}

// ---------------------------------------------------------------- data
const FIRST = ["Anita", "Rohan", "Priya", "Joel", "Sneha", "Karan", "Leah", "Aditya", "Riya", "Nikhil", "Ananya", "Glen", "Pooja", "Siddharth", "Meghna", "Vikram", "Tanvi", "Arjun", "Shreya", "Kevin", "Nisha", "Rahul", "Diya", "Aaron", "Kavya", "Manish", "Sonia", "Varun", "Ishita", "Neil", "Aisha", "Pranav", "Maria", "Dev", "Ritika", "Sahil", "Neha", "Clyde", "Fatima", "Yash", "Lavina", "Abhishek", "Sanjana", "Ashwin", "Trisha", "Rehan", "Gauri", "Omkar"];
const LAST = ["Fernandes", "D'Souza", "Naik", "Kamat", "Pereira", "Sharma", "Gupta", "Nair", "Menon", "Rodrigues", "Prabhu", "Mehta", "Desai", "Iyer", "Shetty", "Colaco", "Gaonkar", "Kulkarni", "Pillai", "Verma", "Dias", "Joshi", "Kapoor", "Bhat"];
const TOURISTS = ["Emma Clarke", "Lukas Weber", "Sofia Rossi", "James Holloway", "Chloe Martin", "Oliver Bennett", "Mia Jansen", "Noah Fischer", "Hannah Schmidt", "Liam O'Connor"];
const DESIGNS = [
  ["Fine-line rose", 4500, 9000], ["Small lotus", 2500, 5000], ["Mandala", 12000, 22000], ["Name script", 2500, 4500],
  ["Om symbol", 2500, 4000], ["Compass and map", 14000, 26000], ["Wave and sun", 6000, 11000], ["Dreamcatcher", 9000, 16000],
  ["Lion portrait", 25000, 45000], ["Butterfly", 3500, 7000], ["Feather", 3500, 6500], ["Geometric wolf", 15000, 28000],
  ["Coconut palm", 4000, 8000], ["Ganesha line art", 9000, 18000], ["Initials and date", 2500, 4500], ["Koi fish", 18000, 35000],
];
const PLACES = [["left_forearm", "left forearm"], ["right_forearm", "right forearm"], ["left_wrist", "left wrist"], ["right_ankle", "right ankle"], ["upper_back", "upper back"], ["left_shoulder", "left shoulder"], ["right_upper_arm", "right upper arm"], ["left_ribs", "left ribs"], ["right_calf", "right calf"], ["neck", "back of neck"]];

// ---------------------------------------------------------------- run
const existing = must(await admin.from("businesses").select("id").eq("name", DEMO_NAME), "check demo");
if (existing.length) {
  console.error(`"${DEMO_NAME}" already exists. Delete it first (see the top of this file), then run again.`);
  process.exit(1);
}

const password = "Demo-" + randomBytes(4).toString("hex") + "-Goa";
const ownerEmail = "demo.owner@example.com";
const staffEmail = "demo.staff@example.com";
const owner = must(await admin.auth.admin.createUser({ email: ownerEmail, password, email_confirm: true }), "owner login").user;
const staffUser = must(await admin.auth.admin.createUser({ email: staffEmail, password, email_confirm: true }), "staff login").user;

// create_business() needs the owner's own session (it reads auth.uid()).
const asOwner = createClient(URL_, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
must(await asOwner.auth.signInWithPassword({ email: ownerEmail, password }), "owner sign-in");
const biz = must(await asOwner.rpc("create_business", { p_name: DEMO_NAME, p_vertical: "tattoo", p_owner_name: "Prakash Demo" }), "business");
await asOwner.auth.signOut();

must(await admin.from("businesses").update({ privacy_contact_name: "Prakash Demo", privacy_contact_email: "privacy@example.com", privacy_contact_phone: "+91 10000 00000" }).eq("id", biz), "privacy contact");

const hours = (open, close) => Object.fromEntries(["mon", "tue", "wed", "thu", "fri", "sat", "sun"].map((d) => [d, [[open, close]]]));
const branches = must(
  await admin.from("branches").insert([
    { business_id: biz, name: "Colva Beach", address: "Beach Road, Colva, South Goa", phone: "+911000000101", google_review_url: "https://g.page/r/demo-colva/review", opening_hours: hours("10:00", "21:00") },
    { business_id: biz, name: "Palolem", address: "Main Road, Palolem, Canacona", phone: "+911000000102", google_review_url: "https://g.page/r/demo-palolem/review", opening_hours: hours("11:00", "22:00") },
    { business_id: biz, name: "Margao", address: "Station Road, Margao", phone: "+911000000103", google_review_url: "https://g.page/r/demo-margao/review", opening_hours: { ...hours("10:00", "20:00"), sun: [] } },
  ]).select("id, name"),
  "branches",
);
const [colva, palolem, margao] = branches;
must(await admin.from("members").update({ default_branch_id: colva.id }).eq("business_id", biz).eq("user_id", owner.id), "owner branch");

const artists = must(
  await admin.from("members").insert([
    { business_id: biz, user_id: null, role: "staff", display_name: "Sanjay Kamat", is_artist: true, default_branch_id: colva.id, phone: "+911000000201" },
    { business_id: biz, user_id: null, role: "staff", display_name: "Leona D'Costa", is_artist: true, default_branch_id: colva.id, phone: "+911000000202" },
    { business_id: biz, user_id: null, role: "staff", display_name: "Arvind Naik", is_artist: true, default_branch_id: palolem.id, phone: "+911000000203" },
    { business_id: biz, user_id: null, role: "staff", display_name: "Maya Fernandes", is_artist: true, default_branch_id: margao.id, phone: "+911000000204" },
    { business_id: biz, user_id: staffUser.id, role: "staff", display_name: "Ritu (front desk)", is_artist: false, default_branch_id: colva.id, phone: null },
  ]).select("id, display_name, default_branch_id, is_artist"),
  "team",
).filter((m) => m.is_artist);
const artistsAt = (branchId) => artists.filter((a) => a.default_branch_id === branchId);

// The consent form, published as version 1.
const tpl = must(await admin.from("form_templates").insert({ business_id: biz, name: "Tattoo consent", kind: "consent" }).select("id").single(), "form");
const ver = must(await admin.from("form_template_versions").insert({ business_id: biz, template_id: tpl.id, version: 1, schema: template, published_at: istAt(70, 9, 0).toISOString(), created_by: owner.id }).select("id").single(), "form version");
must(await admin.from("form_templates").update({ current_version_id: ver.id }).eq("id", tpl.id), "publish form");

// Clients
const clients = [];
const usedPhones = new Set();
const fakePhone = (uk) => {
  let p;
  do p = uk ? `+447700900${String(between(0, 999)).padStart(3, "0")}` : `+911${String(between(0, 999999999)).padStart(9, "0")}`;
  while (usedPhones.has(p));
  usedPhones.add(p);
  return p;
};
for (let i = 0; i < 62; i++) {
  const tourist = i % 7 === 3;
  const name = tourist ? TOURISTS[Math.floor(i / 7) % TOURISTS.length] : `${pick(FIRST)} ${pick(LAST)}`;
  const age = between(19, 48);
  clients.push({
    id: randomUUID(),
    business_id: biz,
    full_name: name,
    phone: fakePhone(tourist),
    date_of_birth: `${2026 - age}-${String(between(1, 12)).padStart(2, "0")}-${String(between(1, 28)).padStart(2, "0")}`,
    whatsapp_opt_in: chance(0.7),
    custom: { heard_from: pick(["google", "instagram", "instagram", "friend", "walk_in"]), ...(chance(0.5) ? { instagram: "@" + name.split(" ")[0].toLowerCase() + between(10, 99) } : {}) },
    first_branch_id: pick([colva.id, colva.id, palolem.id, margao.id]),
  });
}

// Visits over the last 60 days (busier on weekends), plus today.
const visits = [];
for (let daysAgo = 60; daysAgo >= 0; daysAgo--) {
  const dow = istAt(daysAgo, 12, 0).getUTCDay();
  const n = daysAgo === 0 ? 4 : dow === 0 || dow === 6 ? between(3, 5) : between(1, 3);
  for (let k = 0; k < n; k++) {
    const returning = chance(0.2) && visits.length ? pick(visits).client_id : null;
    const client = returning ? clients.find((c) => c.id === returning) : pick(clients);
    const branch = chance(0.5) ? colva : chance(0.6) ? palolem : margao;
    const artist = pick(artistsAt(branch.id).length ? artistsAt(branch.id) : artists);
    const [design, lo, hi] = pick(DESIGNS);
    const [area, areaText] = pick(PLACES);
    const service = chance(0.08) ? "touch_up" : chance(0.06) ? "cover_up" : "tattoo";
    // Today's visits are in the past few hours, whatever time the script runs.
    const at = daysAgo === 0 ? new Date(Date.now() - (40 + k * 50 + between(0, 20)) * 60000) : istAt(daysAgo, between(10, 19), pick([0, 15, 30, 45]));
    const status = daysAgo > 0 ? (chance(0.04) ? "cancelled" : "completed") : ["completed", "completed", "in_progress", "checked_in"][k] ?? "checked_in";
    const amount = service === "touch_up" ? pick([0, 500, 1000]) : Math.round(between(lo, hi) / 500) * 500;
    visits.push({
      id: randomUUID(),
      business_id: biz,
      branch_id: branch.id,
      client_id: client.id,
      artist_id: artist.id,
      service_type: service,
      description: service === "touch_up" ? `Touch-up: ${design.toLowerCase()}, ${areaText}` : `${design}, ${areaText}`,
      status,
      visit_at: at.toISOString(),
      completed_at: status === "completed" ? new Date(Math.min(Date.now() - 60000, at.getTime() + between(60, 240) * 60000)).toISOString() : null,
      amount: status === "cancelled" ? null : amount,
      created_by: owner.id,
      _area: area,
      _design: design,
    });
  }
}
// Each client's first visit date becomes their "first seen" date.
const firstVisit = new Map();
for (const v of [...visits].sort((a, b) => a.visit_at.localeCompare(b.visit_at))) if (!firstVisit.has(v.client_id)) firstVisit.set(v.client_id, v);
const seenClients = clients.filter((c) => firstVisit.has(c.id));
for (const c of seenClients) {
  c.created_at = firstVisit.get(c.id).visit_at;
  c.first_branch_id = firstVisit.get(c.id).branch_id;
  c.whatsapp_opt_in_at = c.whatsapp_opt_in ? c.created_at : null;
}
must(await admin.from("clients").insert(seenClients), "clients");

// Completed visits fire the follow-up trigger, which schedules messages
// from completed_at, so they land on realistic past and future dates.
for (let i = 0; i < visits.length; i += 50) {
  must(await admin.from("visits").insert(visits.slice(i, i + 50).map((v) => {
    const row = { ...v };
    delete row._area;
    delete row._design;
    return row;
  })), "visits");
}

// Signed consent forms for every visit (except touch-ups of earlier work).
const byClient = new Map();
let forms = 0;
for (const v of visits) {
  if (v.service_type === "touch_up" && byClient.has(v.client_id)) continue;
  byClient.set(v.client_id, true);
  const c = seenClients.find((x) => x.id === v.client_id);
  const subId = randomUUID();
  const fileId = randomUUID();
  const path = `${biz}/${c.id}/${fileId}.png`;
  must(await admin.storage.from("client-files").upload(path, signaturePng(), { contentType: "image/png" }), "signature upload");
  const at = new Date(new Date(v.visit_at).getTime() - between(5, 25) * 60000).toISOString();
  const allergic = chance(0.1);
  const consentAt = { accepted: true, at };
  const answers = {
    full_name: c.full_name,
    phone: c.phone,
    dob: c.date_of_birth,
    heard_from: c.custom.heard_from,
    ...(c.custom.instagram ? { instagram: c.custom.instagram } : {}),
    client_id_doc: { doc_type: c.phone.startsWith("+44") ? "passport" : pick(["driving_licence", "voter_id", "aadhaar_masked", "passport"]), number_last4: String(between(1000, 9999)), file_ids: [] },
    allergies: allergic ? { answer: true, details: pick(["Latex", "Nickel", "Penicillin"]) } : { answer: false },
    conditions: chance(0.08) ? [pick(["diabetes", "blood_thinners", "skin"])] : ["none"],
    alcohol_24h: { answer: chance(0.03) },
    meal_today: { answer: !chance(0.05) },
    service: v.service_type,
    placement: { areas: [v._area] },
    design_notes: v._design,
    size_cm: between(4, 30),
    c_risks: consentAt, c_truthful: consentAt, c_aftercare: consentAt, c_data: consentAt,
    c_photos_portfolio: { accepted: chance(0.6), at },
    c_whatsapp: { accepted: c.whatsapp_opt_in, at },
    client_signature: { file_id: fileId },
  };
  must(await admin.from("form_submissions").insert({
    id: subId, business_id: biz, branch_id: v.branch_id, client_id: c.id, visit_id: v.id, template_version_id: ver.id,
    answers,
    consent: {
      notice_version: template.notice.version, language: chance(0.85) ? "en" : "hi", agreed_at: at,
      accepted: ["c_risks", "c_truthful", "c_aftercare", "c_data", ...(answers.c_photos_portfolio.accepted ? ["c_photos_portfolio"] : []), ...(c.whatsapp_opt_in ? ["c_whatsapp"] : [])],
      declined: [...(answers.c_photos_portfolio.accepted ? [] : ["c_photos_portfolio"]), ...(c.whatsapp_opt_in ? [] : ["c_whatsapp"])],
      user_agent: "Demo data",
    },
    submitted_via: chance(0.6) ? "kiosk" : "qr",
    submitted_at: at,
  }), "form");
  must(await admin.from("files").insert({ id: fileId, business_id: biz, client_id: c.id, visit_id: v.id, submission_id: subId, field_id: "client_signature", kind: "signature", sensitivity: "normal", path, mime_type: "image/png" }), "signature row");
  forms++;
}

// Past follow-ups: most were sent, a few skipped, a couple left overdue.
const today = istDate(new Date());
const tasks = must(await admin.from("follow_up_tasks").select("id, due_date").eq("business_id", biz).lt("due_date", today), "tasks");
const doers = [owner.id, staffUser.id, staffUser.id];
let sent = 0;
for (const t of tasks) {
  const r = rand();
  if (r < 0.03) continue; // still pending: shows as overdue
  const status = r < 0.9 ? "sent" : "skipped";
  const actedAt = new Date(Date.parse(t.due_date + "T00:00:00Z") + (between(10, 18) * 60 - TZ_OFFSET_MIN) * 60000).toISOString();
  must(await admin.from("follow_up_tasks").update({ status, acted_by: pick(doers), acted_at: actedAt }).eq("id", t.id), "task");
  if (status === "sent") sent++;
}

writeFileSync(
  new URL("../demo-login.local.txt", import.meta.url),
  `Studio Manager demo logins (local only, not in git)\n\nOwner (sees everything, incl. Reports and Settings):\n  ${ownerEmail}\n  ${password}\n\nFront desk staff (no Reports or Settings):\n  ${staffEmail}\n  ${password}\n\nBusiness: ${DEMO_NAME}\n`,
);
console.log(`Done: ${seenClients.length} clients, ${visits.length} visits, ${forms} signed forms, ${sent} messages marked sent.`);
console.log("Logins saved to demo-login.local.txt");
