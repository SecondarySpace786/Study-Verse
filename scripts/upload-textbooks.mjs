// Uploads the local textbook PDFs to the private "textbooks" bucket.
// Needs the secret key, so run it only on your own machine.
import { createClient } from "@supabase/supabase-js";
import { readdirSync, readFileSync } from "node:fs";

const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SECRET_KEY: key } = process.env;
if (!url || !key) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY in .env or .env.local");

const storage = createClient(url, key, { auth: { persistSession: false } }).storage.from("textbooks");

for (const name of readdirSync("public/textbooks").filter((file) => file.endsWith(".pdf"))) {
  const { error } = await storage.upload(name, readFileSync(`public/textbooks/${name}`), { upsert: true, contentType: "application/pdf" });
  console.log(error ? `${name}: failed - ${error.message}` : `${name}: uploaded`);
  if (error) process.exitCode = 1;
}
