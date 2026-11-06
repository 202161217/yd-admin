// Complete audit: playground-data.ts exports vs ALL .vue consumers
// Also check ChatDemo.vue and AIComponentsDemo.vue which have their own inline data
import { readFileSync, readdirSync } from "fs";
import { join } from "path";

const pgDir = join(import.meta.dirname, "..", "docs", ".vitepress", "theme", "playground");

// 1. All exports from playground-data.ts
const data = readFileSync(join(pgDir, "playground-data.ts"), "utf-8");
const allExports = new Set();
for (const l of data.split("\n")) {
  const m = l.trim().match(/^export (?:const|let|var|function)\s+(\w+)/);
  if (m) allExports.add(m[1]);
}
console.log(`\nplayground-data.ts exports: ${allExports.size}`);

// 2. What section components import from playground-data.ts
const pgVueFiles = readdirSync(pgDir).filter((f) => f.endsWith(".vue"));
const consumedFromData = new Set();
const importPattern = /import\s*\{([^}]+)\}\s*from\s*['"][^'"]*playground-data[^'"]*['"]/gs;

for (const f of pgVueFiles) {
  const content = readFileSync(join(pgDir, f), "utf-8");
  let m;
  while ((m = importPattern.exec(content)) !== null) {
    for (const raw of m[1].split(",")) {
      const name = raw
        .trim()
        .replace(/^type\s+/, "")
        .trim();
      if (name) consumedFromData.add(name);
    }
  }
}

// 3. Also check ChatDemo/AIComponentsDemo — they define inline data from App.vue
//    Audit: do they reference playground-data exports at all?
const selfContained = [];
for (const f of ["ChatDemo.vue", "AIComponentsDemo.vue"]) {
  const content = readFileSync(join(pgDir, f), "utf-8");
  // Check if it references playground-data exports in its script/template
  let references = 0;
  for (const exp of allExports) {
    if (content.includes(exp)) references++;
  }
  if (references > 0) {
    selfContained.push({ file: f, references });
    console.log(
      `  ${f}: references ${references} playground-data exports (has own data + cross-refs)`,
    );
  } else {
    console.log(`  ${f}: NO playground-data references (fully self-contained)`);
  }
}

// 4. Now the BIG question: what about exports that NONE of the .vue files reference?
// These are either dead code from App.vue, OR used by playground-data.ts internally
const dead = new Set();
for (const exp of allExports) {
  // Check if ANY .vue file references it (template OR script)
  let found = false;
  for (const f of pgVueFiles) {
    const content = readFileSync(join(pgDir, f), "utf-8");
    // Use word boundary to avoid partial matches
    const re = new RegExp(`\\b${exp}\\b`, "g");
    if (re.test(content)) {
      found = true;
      break;
    }
  }
  if (!found) {
    // Also check if playground-data.ts itself uses it (internal helper)
    const selfRe = new RegExp(`\\b${exp}\\b`, "g");
    const selfCount = (data.match(selfRe) || []).length;
    if (selfCount <= 1) {
      // Only 1 occurrence = just the export line itself
      dead.add(exp);
    }
  }
}

console.log(`\n=== DEAD EXPORTS (0 references in ANY .vue + self-use ≤1: ${dead.size}) ===`);
console.log(
  `These are data/functions from App.vue that NONE of the Playground sections use — safe to delete\n`,
);

// Categorize dead exports
const categories = {};
const rules = [
  [
    /^(copilot|chat|chatPage|demoMessage|handleChat|handleCopilot|chatBubble|promptInput|reasoning|codeBlock|shiki|math|markdown|streamingText|suggestionItems|sourceItems|modelItems|artifactActiveId|demoArtifacts|toDateStr|user|greet)/,
    "AI (self-contained in ChatDemo/AIComponentsDemo)",
  ],
  [
    /^(crud|schemaForm|handleLogin|loginLoading|loginError|handleSendCode|handleFormSubmit)/,
    "Login/Crud (no standalone Login section in Playground)",
  ],
  [
    /^(generateLargeTableData|generateLargeTreeData|tableColumns\b|treeBasicNodes\b|loadingBarPercent|loadingBarStatus|contextMenuItems|imagePreviewUrls|anchorItems|breadcrumbItems|modalVisible|collapseItems|timelineItems|listData|menuActive\b|menuActiveImage|menuActive2|notificationPayloads)/,
    "Feedback/Navigation scattered items (may be duplicated in section components)",
  ],
];

for (const name of [...dead].sort()) {
  let cat = "UNKNOWN";
  for (const [re, label] of rules) {
    if (re.test(name)) {
      cat = label;
      break;
    }
  }
  if (!categories[cat]) categories[cat] = [];
  categories[cat].push(name);
}

for (const [cat, names] of Object.entries(categories)) {
  console.log(`  ${cat} (${names.length}):`);
  console.log(`    ${names.join(", ")}`);
}

// 5. Summary
console.log(`\n=== SUMMARY ===`);
console.log(`Total playground-data.ts exports: ${allExports.size}`);
console.log(`Imported by section .vue files: ${consumedFromData.size}`);
console.log(`Dead (0 references across all .vue): ${dead.size}`);
console.log(`Live (actually used): ${allExports.size - dead.size}`);

// 6. Theme-specific check — critical feature!
const themeKeys = [
  "theme",
  "toggleTheme",
  "textDirection",
  "toggleDirection",
  "sizeOptions",
  "sizeLabels",
  "cycleSize",
  "fontSize",
];
console.log(`\n=== THEME/RTL/SIZE SWITCH (critical feature) ===`);
for (const k of themeKeys) {
  let found = false;
  for (const f of pgVueFiles) {
    const content = readFileSync(join(pgDir, f), "utf-8");
    if (content.includes(k)) {
      found = true;
      console.log(`  ✅ ${k}: referenced in ${f}`);
      break;
    }
  }
  if (!found) console.log(`  ❌ ${k}: NOT referenced anywhere`);
}
