import { createApp } from "vue";
import App from "./App.vue";
import "../../../src/styles/tokens.css";

import "../../../src/styles/index.ts";
import { setupI18n } from "../../../src/locales";

async function bootstrap() {
  const app = createApp(App);
  await setupI18n(app);
  app.mount("#app");
}
void bootstrap();
