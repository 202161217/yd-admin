/**
 * 一次性探针：真机里 `<style>` 在各 profile 下的去留 + FORBID_TAGS 是否被尊重。
 *
 * 动机：audit-profile-tightening.mjs 的 F2 证伪（源码注入 FORBID_TAGS: ["style"]）
 * 预测应变红，实测仍绿 → 必须查清是「探针失效」还是「style 本就不在任何一档里活」。
 * ⚠️ 必须真机：happy-dom 下 DOMPurify 的 sanitize 直接返回空串（实测）。
 */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { launchHeadlessEdge, assertGlobals } from "./lib/cdp-browser.mjs";

const ROOT = resolve(import.meta.dirname, "..");
async function main() {
  const depsDir = join(ROOT, "node_modules", ".vite", "deps");
  const dompurifySrc = await readFile(
    join(ROOT, "node_modules", "dompurify", "dist", "purify.min.js"),
    "utf8",
  );

  const server = createServer(async (req, res) => {
    try {
      const urlPath = decodeURIComponent((req.url ?? "/").split("?")[0]);
      if (urlPath === "/" || urlPath === "/blank.html") {
        res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        res.end("<!doctype html><html><body></body></html>");
        return;
      }
      const file = join(depsDir, urlPath.replace(/^\//, ""));
      const body = await readFile(file);
      res.writeHead(200, {
        "content-type": MIME[join(file).split(".").pop()] ?? "application/octet-stream",
        "access-control-allow-origin": "*",
      });
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end("404");
    }
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}`;
  const { cdp, close } = await launchHeadlessEdge("probe-style", {
    initialUrl: `${base}/blank.html`,
    pageUrlPattern: /^http:\/\/127\.0\.0\.1/,
  });

  try {
    await cdp.eval(`
      (() => {
        ${dompurifySrc}
        window.__purify = typeof DOMPurify !== "undefined" ? DOMPurify : window.DOMPurify;
        window.__SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><style>.a{fill:red}</style><rect class="a" width="5" height="5"/></svg>';
        return true;
      })()
    `);
    await assertGlobals(cdp, { __purify: "function" }, "DOMPurify 注入");

    const out = await cdp.eval(`
      (() => {
        const p = window.__purify, s = window.__SVG;
        const wide   = p.sanitize(s, { USE_PROFILES: { html: true, svg: true, svgFilters: true } });
        const narrow = p.sanitize(s, { USE_PROFILES: { svg: true, svgFilters: true } });
        const prod   = p.sanitize(s, { USE_PROFILES: { svg: true, svgFilters: true }, ADD_ATTR: ["role"] });
        const forbid = p.sanitize(s, { USE_PROFILES: { svg: true, svgFilters: true }, ADD_ATTR: ["role"], FORBID_TAGS: ["style"] });
        return {
          hasStyleWide: wide.includes("<style"), hasStyleNarrow: narrow.includes("<style"),
          hasStyleProd: prod.includes("<style"), hasStyleForbid: forbid.includes("<style"),
          wide, narrow, prod, forbid,
        };
      })()
    `);

    console.log("=== 真机 DOMPurify：<style> 去留 ===\\n");
    console.log("wide  含 <style>:", out.hasStyleWide);
    console.log("narrow含 <style>:", out.hasStyleNarrow);
    console.log("prod  含 <style>:", out.hasStyleProd);
    console.log("forbid含 <style>:", out.hasStyleForbid);
    console.log("\\nforbid 原文:", out.forbid);
    console.log("\\nprod   原文:", out.prod);
  } finally {
    close();
    server.close();
  }
}

main().catch((err) => {
  console.error("核验失败：", err);
  process.exit(2);
});
