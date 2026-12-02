import { readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { parse } from "dotenv";

let contents;
try {
  contents = readFileSync(".env", "utf8");
} catch {
  console.error(".env bulunamadı. Önce mevcut Atlas bağlantı dosyanı backend klasörüne koy.");
  process.exit(1);
}

const values = parse(contents);
const newline = contents.includes("\r\n") ? "\r\n" : "\n";
const original = contents;
for (const [key, value] of [
  ["JWT_SECRET", () => randomBytes(48).toString("hex")],
  ["JWT_EXPIRES_IN", () => "1h"],
]) {
  if (values[key]?.trim()) continue;
  const line = `${key}=${value()}`;
  const pattern = new RegExp(`^(?:export[ \\t]+)?${key}[ \\t]*=[^\\r\\n]*`, "gm");
  if (pattern.test(contents)) {
    contents = contents.replace(pattern, () => line);
  } else {
    contents += (contents && !contents.endsWith("\n") ? newline : "") + line + newline;
  }
}
if (contents !== original) writeFileSync(".env", contents, "utf8");
console.log("JWT ayarları hazır. Mevcut MongoDB bağlantısı korundu.");
