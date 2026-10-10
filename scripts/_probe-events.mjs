import { compileTemplate } from "vue/compiler-sfc";

for (const source of [`<YdFoo @size-change="x" />`, `<YdFoo @cell-click="x" />`]) {
  const { code } = compileTemplate({ source, filename: "probe.vue", id: "probe" });
  console.log("### " + source);
  console.log(code);
  console.log();
}
