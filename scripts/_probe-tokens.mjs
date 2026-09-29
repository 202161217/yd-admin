import { readFileSync, readdirSync } from "fs";
const dir = "src/styles/tokens";
for (const f of readdirSync(dir)) {
  if (!f.endsWith(".css")) continue;
  const t = readFileSync(dir + "/" + f, "utf-8");
  for (const m of t.matchAll(/(--yd-(?:ai-code|color)-(?:fg|bg))\s*:\s*([^;]+);/g)) {
    console.log(f.padEnd(18), m[1].padEnd(26), m[2].trim());
  }
}
