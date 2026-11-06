// Cleanup tool: 精确识别并列出 playground-data.ts 里的 dead exports + 行号范围
// 安全删除 —— 先跑一遍确认，再执行删除
import { readFileSync, readdirSync, writeFileSync } from "fs";
import { join } from "path";

const pgDir = join(import.meta.dirname, "..", "docs", ".vitepress", "theme", "playground");
const dataPath = join(pgDir, "playground-data.ts");
const data = readFileSync(dataPath, "utf-8");
const lines = data.split("\n");

// 1. 收集所有 exports + 它们的行号范围
//    export const foo = ref([\n      // 多行数组\n      ...\n    ]);
//    需要检测 { 和 } 的嵌套深度来确定结束行
const exports = []; // { name, startLine, endLine, lineCount }

const exportPattern = /^export (const|let|var|function)\s+(\w+)/;
let i = 0;
while (i < lines.length) {
  const m = lines[i].trim().match(exportPattern);
  if (m) {
    const name = m[2];
    const startLine = i;
    // 从这行开始，跟踪花括号/圆括号深度直到找到终止行
    let depth = 0;
    let endLine = i;
    let j = i;
    // 初始深度：检查当前行里的括号平衡
    for (const ch of lines[i]) {
      if (ch === "{" || ch === "(") depth++;
      if (ch === "}" || ch === ")") depth--;
    }
    // 如果当前行已经闭合（depth <= 0），那就是单行声明
    if (depth <= 0 && lines[i].includes(";")) {
      endLine = i;
    } else {
      // 继续向下找，直到 depth 回到 0 且这行以 ; 结尾或只有 ); / };
      j++;
      while (j < lines.length) {
        // 跳过注释和空白？不——保持精确，逐字符检查
        for (const ch of lines[j]) {
          if (ch === "{" || ch === "(" || ch === "[") depth++;
          if (ch === "}" || ch === ")" || ch === "]") depth--;
        }
        if (depth <= 0) {
          // 检查是否是终止行（以 ; 结尾或这行只有 }/]);
          const trimmed = lines[j].trim();
          if (trimmed.endsWith(";") || trimmed === "}" || trimmed === "};" || trimmed === "];") {
            endLine = j;
            break;
          }
        }
        j++;
        if (j >= lines.length) {
          endLine = i; // 兜底
          break;
        }
      }
    }
    exports.push({ name, startLine, endLine, lineCount: endLine - startLine + 1 });
    i = endLine + 1;
  } else {
    i++;
  }
}

console.log(`Total exports with line ranges: ${exports.length}`);

// 2. 收集所有 .vue 文件的引用
const pgVueFiles = readdirSync(pgDir).filter((f) => f.endsWith(".vue"));
const allVueContent = [];
for (const f of pgVueFiles) {
  allVueContent.push(readFileSync(join(pgDir, f), "utf-8"));
}
// 也检查 playground-data.ts 自身内部引用
const selfContent = data;

// 3. 判断每个 export 是否 dead
const dead = [];
const live = [];
for (const exp of exports) {
  const re = new RegExp(`\\b${exp.name}\\b`, "g");
  let vueRefs = 0;
  for (const c of allVueContent) {
    const matches = c.match(re);
    if (matches) vueRefs += matches.length;
  }
  const selfMatches = selfContent.match(re) || [];
  const selfRefs = selfMatches.length;

  // Dead = 没有任何 .vue 文件引用 + 自身只有 1 次（就是 export 那行）
  if (vueRefs === 0 && selfRefs <= 1) {
    dead.push(exp);
  } else {
    live.push(exp);
  }
}

console.log(`\nLive: ${live.length}, Dead: ${dead.length}`);

// 4. 输出 dead exports 清单
console.log(`\n=== DEAD EXPORTS TO DELETE ===`);
let totalLinesToDelete = 0;
for (const d of dead) {
  const preview = lines[d.startLine].trim().substring(0, 80);
  console.log(`  L${d.startLine + 1}-${d.endLine + 1} (${d.lineCount} lines): ${preview}`);
  totalLinesToDelete += d.lineCount;
}

console.log(`\nTotal lines to delete: ${totalLinesToDelete}`);

// 5. 生成删除后的新文件
// 从后往前删，行号不会变
const sortedDead = [...dead].sort((a, b) => b.startLine - a.startLine);
const newLines = [...lines];
for (const d of sortedDead) {
  newLines.splice(d.startLine, d.lineCount);
}

// 清理连续的空行（3+ 空行 → 1 空行）
let cleaned = [];
let blankRun = 0;
for (const l of newLines) {
  if (l.trim() === "") {
    blankRun++;
    if (blankRun <= 1) cleaned.push(l);
  } else {
    blankRun = 0;
    cleaned.push(l);
  }
}

const newContent = cleaned.join("\n");
console.log(`\nNew file lines: ${cleaned.length} (was ${lines.length})`);

// 写回
writeFileSync(dataPath, newContent, "utf-8");
console.log(`\n✅ Written to ${dataPath}`);
