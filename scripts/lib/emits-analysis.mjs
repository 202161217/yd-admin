/**
 * emits 静态分析共享库
 *
 * 背景：**两个守卫必须对「某组件声明了哪些事件」给出完全一致的答案**，
 *   否则会出现「audit-emits 说这是死事件，check-event-listeners 说它已声明」的自相矛盾，
 *   使用者无法判断该信哪个。
 *     - `audit-emits.mjs`        —— 声明 → 调用（找「声明了但从未 emit」）
 *     - `check-event-listeners.js` —— 监听 → 声明（找「监听了但组件没声明」）
 *   两者共用本模块的解析结果，**单一事实来源**。
 *
 * 覆盖的 `defineEmits` 写法（全部实测存在）：
 *   ① `defineEmits<{ (e: "x"): void }>()`            —— 内联类型字面量
 *   ② `defineEmits<Emits>()` + `interface Emits {}`  —— 同文件命名接口
 *   ③ `interface Emits extends Base {}`              —— 继承链（递归展开）
 *   ④ 接口写在**同目录 `types.ts`**（AI 族组件约定）
 *   ⑤ `defineEmits(["a", "b"])` / `defineEmits({ a: null })` —— 运行时数组 / 对象
 *   ⑥ `defineComponent({ name: "YdX", emits: ["a", "b"] })`  —— 选项式（`tree-node.ts`）
 *
 * ⚠️ ⑤⑥ 是**运行时声明**：`defineEmits<T>()` 的类型参数拿不到，必须单独解析
 *   对象/数组字面量。实测本项目仅 `tree-node.ts` 使用 ⑥ —— 但它承载了
 *   `<yd-tree-node>` 上 **27 处事件监听**，漏掉就等于这 27 处永不校验。
 *
 * ⚠️ 已知**覆盖不到**的写法（本模块会返回空集合，调用方须自行决定是否跳过）：
 *   - 从外部包 import 的 emits 类型（跨包继承无法廉价求得）
 *   - `emits: someVariable`（非字面量）
 */
import { readFileSync, readdirSync, statSync, existsSync } from "fs";
import { join, resolve, dirname } from "path";
import ts from "typescript";

/**
 * 建立 emits 分析上下文。
 * @param {string} root 仓库根目录（绝对路径）
 */
export function createEmitsAnalysis(root) {
  const SRC = join(root, "src");

  /** 递归列出目录下所有文件 */
  function walk(dir, out = []) {
    for (const ent of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, ent.name);
      if (ent.isDirectory()) walk(p, out);
      else out.push(p);
    }
    return out;
  }

  const allFiles = walk(SRC).filter((f) => /\.(ts|vue)$/.test(f));

  const cache = new Map();
  function read(f) {
    if (!cache.has(f)) cache.set(f, readFileSync(f, "utf8"));
    return cache.get(f);
  }

  /** .vue 只取 <script> 内容，交给 TS 解析器 */
  function scriptOf(file) {
    const text = read(file);
    if (!file.endsWith(".vue")) return text;
    const m = text.match(/<script[^>]*>/);
    if (!m) return null;
    const start = m.index + m[0].length;
    return text.slice(start, text.indexOf("</script>", start));
  }

  const parsedCache = new Map();
  function parse(file) {
    if (parsedCache.has(file)) return parsedCache.get(file);
    const code = scriptOf(file);
    const sf = code
      ? ts.createSourceFile(file + ".ts", code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
      : null;
    parsedCache.set(file, sf);
    return sf;
  }

  /** 索引全库 interface / type 声明（按名字） */
  const declByName = new Map();
  for (const f of allFiles) {
    const sf = parse(f);
    if (!sf) continue;
    const visit = (node) => {
      if (ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)) {
        const n = node.name.text;
        if (!declByName.has(n)) declByName.set(n, []);
        declByName.get(n).push({ file: f, node });
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
  }

  function literalString(node) {
    return node && ts.isLiteralTypeNode(node) && ts.isStringLiteral(node.literal)
      ? node.literal.text
      : null;
  }

  /** 表达式位置的字符串字面量（运行时 `emits: ["a"]` 的元素） */
  function exprString(node) {
    return node && ts.isStringLiteral(node) ? node.text : null;
  }

  /**
   * 从**运行时** `emits` 声明里抠事件名。
   * 覆盖 `emits: ["a", "b"]`（数组）与 `emits: { a: null, b: (v) => true }`（对象键）。
   * ⚠️ 非字面量（`emits: someVar`）**不报错也不猜**，只是拿不到 —— 调用方须自行兜底。
   */
  function collectRuntimeEmits(node, out) {
    if (!node) return;
    if (ts.isArrayLiteralExpression(node)) {
      for (const el of node.elements) {
        const s = exprString(el);
        if (s) out.add(s);
      }
    } else if (ts.isObjectLiteralExpression(node)) {
      for (const p of node.properties) {
        if (!p.name) continue;
        if (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) out.add(p.name.text);
      }
    }
  }

  /** 对象字面量的属性名（`{ name: "YdX", emits: [...] }`） */
  function propKey(p) {
    if (!p.name) return null;
    if (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) return p.name.text;
    return null;
  }

  /** 相对 import 闭包（emit 常被作为参数传给 composable） */
  function localDeps(file, seen = new Set()) {
    if (seen.has(file)) return seen;
    seen.add(file);
    const sf = parse(file);
    if (!sf) return seen;
    const specs = new Set();
    const visit = (node) => {
      if (
        ts.isImportDeclaration(node) &&
        node.moduleSpecifier &&
        ts.isStringLiteral(node.moduleSpecifier)
      ) {
        specs.add(node.moduleSpecifier.text);
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
    for (const s of specs) {
      if (!s.startsWith(".")) continue;
      const base = resolve(dirname(file), s);
      for (const c of [base, base + ".ts", base + ".vue", base + ".js", join(base, "index.ts")]) {
        if (existsSync(c) && statSync(c).isFile()) {
          localDeps(c, seen);
          break;
        }
      }
    }
    return seen;
  }

  /** 从类型节点里抠事件名（跟进命名引用与 extends 继承链） */
  function eventNames(typeNode, currentFile, seen = new Set()) {
    const out = new Set();
    const extractMembers = (members) => {
      for (const m of members) {
        if (ts.isCallSignatureDeclaration(m) && m.parameters.length) {
          const s = literalString(m.parameters[0].type);
          if (s) out.add(s);
        } else if ((ts.isPropertySignature(m) || ts.isMethodSignature(m)) && m.name) {
          out.add(ts.isStringLiteral(m.name) ? m.name.text : m.name.getText());
        }
      }
    };
    const visitType = (t) => {
      if (!t) return;
      // ⚠️ 继承子句里是 ExpressionWithTypeArguments，不是 TypeReferenceNode
      const refName = ts.isTypeReferenceNode(t)
        ? t.typeName.getText()
        : ts.isExpressionWithTypeArguments(t)
          ? t.expression.getText()
          : null;
      if (refName) {
        const key = currentFile + "::" + refName;
        if (seen.has(key)) return;
        seen.add(key);
        const list = declByName.get(refName) || [];
        // ⚠️ `Emits` 在几十个文件里重名，绝不能取全库并集，必须按文件作用域收窄
        const same = list.filter((d) => d.file === currentFile);
        const deps = localDeps(currentFile);
        const scoped = same.length ? same : list.filter((d) => deps.has(d.file));
        for (const { node } of scoped) {
          if (ts.isInterfaceDeclaration(node)) {
            extractMembers(node.members);
            for (const h of node.heritageClauses || []) for (const t2 of h.types) visitType(t2);
          } else if (ts.isTypeAliasDeclaration(node)) visitType(node.type);
        }
        return;
      }
      if (ts.isTypeLiteralNode(t)) return extractMembers(t.members);
      if (ts.isIntersectionTypeNode(t) || ts.isUnionTypeNode(t)) t.types.forEach(visitType);
    };
    visitType(typeNode);
    return [...out];
  }

  /**
   * 取某个组件文件**自身**声明的全部事件名 + 规范组件名。
   *
   * - `defineEmits<T>()`  → 类型式（①②③④）
   * - `defineEmits([...])` / `defineEmits({...})` → 运行时式（⑤）
   * - `defineComponent({ name, emits })` / `defineOptions({ name })` → 选项式（⑥）
   *
   * ⚠️ 组件名优先取源码里的 `name:` 而非文件名 —— 两者可以不一致
   *   （实测 `layout/layout-sidebar.vue` 文件名带连字符，而 `name:` 才是注册名）。
   *
   * @returns {{ name: string|null, declared: Set<string>, via: string[] }}
   */
  function componentMeta(file) {
    const sf = parse(file);
    const declared = new Set();
    const via = [];
    let name = null;
    if (!sf) return { name, declared, via };
    const visit = (node) => {
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
        const callee = node.expression.text;
        if (callee === "defineEmits") {
          const targ = node.typeArguments?.[0];
          if (targ) {
            for (const n of eventNames(targ, file)) declared.add(n);
            via.push(targ.getText().replace(/\s+/g, " "));
          }
          collectRuntimeEmits(node.arguments[0], declared);
        } else if (callee === "defineOptions" || callee === "defineComponent") {
          const arg = node.arguments[0];
          if (arg && ts.isObjectLiteralExpression(arg)) {
            for (const p of arg.properties) {
              if (!ts.isPropertyAssignment(p)) continue;
              const key = propKey(p);
              if (key === "name") {
                if (name === null) name = exprString(p.initializer);
              } else if (key === "emits") {
                collectRuntimeEmits(p.initializer, declared);
              }
            }
          }
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
    return { name, declared, via };
  }

  /** 只关心声明集时用它（保留旧签名） */
  function declaredOf(file) {
    const { declared, via } = componentMeta(file);
    return { declared, via };
  }

  /** 静态名 + 动态前缀（模板字符串拼接） */
  const STATIC_RE = /\$?emit\w*\s*\(\s*["'`]([^"'`]+)["'`]/g;
  const DYN_RE = /\$?emit\w*\s*\(\s*`([^`$]*)\$\{/g;
  function emitInfo(file) {
    const text = read(file);
    const statics = new Set();
    const dynamics = new Set();
    for (const m of text.matchAll(STATIC_RE)) statics.add(m[1]);
    for (const m of text.matchAll(DYN_RE)) dynamics.add(m[1]);
    return { statics, dynamics };
  }

  return {
    SRC,
    allFiles,
    walk,
    read,
    scriptOf,
    parse,
    declByName,
    literalString,
    exprString,
    collectRuntimeEmits,
    localDeps,
    eventNames,
    componentMeta,
    declaredOf,
    emitInfo,
  };
}
