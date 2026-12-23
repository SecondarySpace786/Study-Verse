import { existsSync, mkdirSync } from "node:fs";
import { writeFile } from "node:fs/promises";

const BASE = "https://cdn.ilmkidunya.com//files/customfiles/2026";
const books = {
  civics: `${BASE}/09/11th%20Class%20Civics%20Punjab%20Board%20Full%20Book%20PDF.pdf`,
  education: `${BASE}/09/11th%20Class%20Education%20Punjab%20Board%20Full%20Book%20PDF.pdf`,
  quran: `${BASE}/09/11th%20Class%20Tarjuma%20tul%20Quran%20Full%20Book%20PDF.pdf`,
  english: `${BASE}/09/11th%20Class%20English%20New%20Syllabus%20Punjab%20Board%20Full%20Book%20PDF.pdf`,
  islamiat: `${BASE}/10/11th%20Class%20Islamiat%20New%20Syllabus%20Punjab%20Board%20Full%20Book%20PDF.pdf`,
  urdu: `${BASE}/09/11th%20Class%20Urdu%20New%20Syllabus%20Punjab%20Board%20Full%20Book%20PDF.pdf`,
};

mkdirSync("public/textbooks", { recursive: true });

const results = await Promise.allSettled(
  Object.entries(books).map(async ([name, url]) => {
    const path = `public/textbooks/${name}.pdf`;
    if (existsSync(path)) return `${name}: already present`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${name}: server answered ${response.status}`);
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.subarray(0, 5).toString() !== "%PDF-") throw new Error(`${name}: the file is not a PDF`);
    await writeFile(path, bytes);
    return `${name}: ${(bytes.length / 1e6).toFixed(1)} MB saved`;
  }),
);

for (const result of results) console.log(result.status === "fulfilled" ? result.value : `Failed - ${result.reason.message}`);
if (results.some((result) => result.status === "rejected")) process.exitCode = 1;
