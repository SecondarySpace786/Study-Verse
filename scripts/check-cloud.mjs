// Reports which parts of the Supabase setup exist. Prints no keys.
// With --live it also creates two temporary users to prove sync, access rules and Realtime, then deletes them.
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { TEXTBOOKS } from "../src/data/textbooks.ts";

const { NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: publishable, SUPABASE_SECRET_KEY: secret } = process.env;
if (!url || !publishable || !secret) throw new Error("Set the Supabase URL, publishable key and secret key in .env or .env.local");

const connect = (key) => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const admin = connect(secret);

function report(name, ok, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok || !detail ? "" : `: ${detail}`}`);
  if (!ok) process.exitCode = 1;
}

// Not a HEAD request: it has no error body, so a missing table can look present.
const table = await admin.from("records").select("id").limit(1);
report("records table", !table.error, table.error?.message || `HTTP ${table.status}`);

const buckets = await admin.storage.listBuckets();
for (const name of ["user-files", "textbooks"]) {
  const bucket = buckets.data?.find((b) => b.id === name);
  report(`private bucket "${name}"`, !!bucket && !bucket.public, buckets.error?.message ?? "missing or public");
}
const profiles = await admin.from("profiles").select("id").limit(1);
report("profiles table", !profiles.error, profiles.error?.message);

for (const book of TEXTBOOKS.filter((b) => b.file)) await checkTextbook(`${book.file}.pdf`, book.totalPages);

const signedOut = await connect(publishable).from("records").select("id").limit(1);
report("signed-out visitors read nothing", !!signedOut.error || signedOut.data.length === 0);

const settings = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: publishable } }).then((r) => r.json());
console.log(`      sign-ups ${settings.disable_signup ? "disabled" : "OPEN"}, Google sign-in ${settings.external?.google ? "on" : "off"}`);

if (process.argv.includes("--live") && !table.error) await live();

/** Downloads the stored file the way a browser would and proves it is the whole book. */
async function checkTextbook(name, expectedPages) {
  try {
    const signed = await admin.storage.from("textbooks").createSignedUrl(name, 60);
    if (signed.error) throw new Error(signed.error.message);
    const response = await fetch(signed.data.signedUrl);
    const type = response.headers.get("content-type");
    const bytes = new Uint8Array(await response.arrayBuffer());
    const facts = `HTTP ${response.status}, ${type}, ${bytes.length} bytes`;
    if (!response.ok) throw new Error(facts);
    if (!Buffer.from(bytes.subarray(0, 1024)).includes("%PDF-")) throw new Error(`no PDF signature (${facts})`);
    const task = getDocument({ data: bytes, verbosity: 0 });
    const doc = await task.promise;
    for (let page = 1; page <= doc.numPages; page++) await doc.getPage(page);
    const pages = doc.numPages;
    await task.destroy();
    if (pages !== expectedPages) throw new Error(`${pages} pages, expected ${expectedPages} (${facts})`);
    report(`textbook ${name}: ${facts}, signature ok, ${pages} pages`, true);
  } catch (error) {
    report(`textbook ${name}`, false, error.message);
  }
}

async function signedInUser(created) {
  const email = `check-${randomUUID()}@example.com`;
  const password = randomUUID();
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  created.push(data.user.id);
  const client = connect(publishable);
  const signIn = await client.auth.signInWithPassword({ email, password });
  if (signIn.error) throw signIn.error;
  return { client, id: data.user.id };
}

async function live() {
  const created = [];
  try {
    const first = await signedInUser(created);
    const second = await signedInUser(created);

    let heard;
    const changed = new Promise((resolve) => (heard = resolve));
    await new Promise((resolve, reject) => {
      first.client
        .channel("check")
        .on("postgres_changes", { event: "*", schema: "public", table: "records", filter: `user_id=eq.${first.id}` }, () => heard(true))
        .subscribe((status) => (status === "SUBSCRIBED" ? resolve() : status !== "CLOSED" && reject(new Error(`Realtime: ${status}`))));
    });
    await new Promise((resolve) => setTimeout(resolve, 2000));

    const push = (title, updated_at) => first.client.rpc("push_records", { rows: [{ tbl: "exams", id: "check", data: { title }, updated_at, deleted: false }] });
    const started = Date.now();
    const sent = await push("newer", 2);
    report("push a record", !sent.error, sent.error?.message);
    const arrived = await Promise.race([changed, new Promise((resolve) => setTimeout(() => resolve(false), 10000))]);
    report(`Realtime event (${Date.now() - started} ms)`, arrived);

    await push("older", 1);
    if (!profiles.error) {
      await first.client.from("profiles").update({ custom_name: "Check" }).eq("id", first.id);
      const own = await first.client.from("profiles").select("id,custom_name");
      report("profile is created and editable", own.data?.length === 1 && own.data[0].custom_name === "Check", own.error?.message);
      const other = await second.client.from("profiles").select("id").eq("id", first.id);
      report("another account cannot read the profile", !other.error && other.data.length === 0, other.error?.message);
    }
    const mine = await first.client.from("records").select("data").eq("id", "check");
    report("older write is ignored", mine.data?.[0]?.data.title === "newer", mine.error?.message);
    const theirs = await second.client.from("records").select("data");
    report("another account cannot read it", !theirs.error && theirs.data.length === 0, theirs.error?.message);
    const forged = await second.client.rpc("push_records", { rows: [{ user_id: first.id, tbl: "exams", id: "forged", data: {}, updated_at: 3, deleted: false }] });
    report("another account cannot write into it", !!forged.error, "run supabase/migrations/0003_account_isolation.sql");
    await second.client.from("records").update({ data: { title: "changed" } }).eq("user_id", first.id);
    await second.client.from("records").delete().eq("user_id", first.id);
    const kept = await first.client.from("records").select("data").eq("id", "check");
    report("another account cannot change or delete it", kept.data?.[0]?.data.title === "newer", kept.error?.message);

    const path = `${first.id}/check.txt`;
    const upload = await first.client.storage.from("user-files").upload(path, new Blob(["ok"]));
    report("upload own file", !upload.error, upload.error?.message);
    const stolen = await second.client.storage.from("user-files").download(path);
    report("another account cannot download it", !!stolen.error);
    await admin.storage.from("user-files").remove([path]);
    await first.client.removeAllChannels();
  } catch (error) {
    report("live check", false, error.message);
  } finally {
    for (const id of created) await admin.auth.admin.deleteUser(id);
    console.log(`      removed ${created.length} temporary users`);
  }
}
