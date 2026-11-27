<template>
  <div :class="cn('yd-login')">
    <div :class="e('bg')">
      <div :class="e('bg-circle')" />
      <div :class="e('bg-circle')" :style="{ right: '10%', top: '20%' }" />
    </div>

    <div :class="e('container')">
      <div :class="e('brand')">
        <div :class="e('brand-content')">
          <div :class="e('logo')">
            <slot name="logo">
              <span :class="e('logo-icon')"><YdIcon name="lightbulb" :size="24" /></span>
            </slot>
          </div>
          <h1 :class="e('title')">{{ displayTitle }}</h1>
          <p :class="e('subtitle')">{{ displaySubtitle }}</p>
          <div :class="e('features')">
            <div v-for="(feature, idx) in displayFeatures" :key="idx" :class="e('feature')">
              <span :class="e('feature-icon')"><YdIcon :name="feature.icon" :size="16" /></span>
              <span :class="e('feature-text')">{{ feature.text }}</span>
            </div>
          </div>
        </div>
      </div>

      <div :class="e('form-section')">
        <div :class="e('form-card')">
          <h2 :class="e('form-title')">{{ displayFormTitle }}</h2>

          <div v-if="showTabs && availableTabs.length > 1" :class="e('tabs')">
            <button
              type="button"
              v-for="tab in availableTabs"
              :key="tab.key"
              :class="[e('tab'), { [e('tab--active')]: activeTab === tab.key }]"
              :aria-pressed="activeTab === tab.key"
              @click="activeTab = tab.key"
            >
              {{ tab.label }}
            </button>
          </div>

          <form :class="e('form')" @submit.prevent="handleSubmit">
            <!-- CSRF Token (隐藏字段) -->
            <input v-if="csrfToken" type="hidden" name="_csrf" :value="csrfToken" />

            <!-- Account login -->
            <template v-if="showAccountLogin && activeTab === 'account'">
              <div :class="e('field')">
                <label :class="e('label')">{{ displayUsernameLabel }}</label>
                <div :class="e('input-wrapper')">
                  <span :class="e('input-icon')"><YdIcon name="user" :size="16" /></span>
                  <input
                    v-model="formData.username"
                    :class="e('input')"
                    :placeholder="displayUsernamePlaceholder"
                    autocomplete="username"
                  />
                </div>
              </div>

              <div :class="e('field')">
                <label :class="e('label')">{{ displayPasswordLabel }}</label>
                <div :class="e('input-wrapper')">
                  <span :class="e('input-icon')"><YdIcon name="lock" :size="16" /></span>
                  <input
                    v-model="formData.password"
                    :type="showPassword ? 'text' : 'password'"
                    :class="e('input')"
                    :placeholder="displayPasswordPlaceholder"
                    autocomplete="current-password"
                  />
                  <button
                    type="button"
                    :class="e('toggle-pwd')"
                    :aria-label="showPassword ? t('input.hidePassword') : t('input.showPassword')"
                    :aria-pressed="showPassword"
                    @click="showPassword = !showPassword"
                  >
                    <YdIcon :name="showPassword ? 'eye' : 'eye-off'" :size="16" />
                  </button>
                </div>
              </div>

              <div v-if="showCaptcha && captchaType === 'image'" :class="e('field')">
                <label :class="e('label')">{{ displayCaptchaLabel }}</label>
                <div :class="e('captcha-row')">
                  <div :class="e('input-wrapper')" style="flex: 1">
                    <span :class="e('input-icon')"><YdIcon name="shield" :size="16" /></span>
                    <input
                      v-model="formData.captchaCode"
                      :class="e('input')"
                      :placeholder="displayCaptchaPlaceholder"
                      type="text"
                      maxlength="4"
                      autocomplete="off"
                    />
                  </div>
                  <YdCaptcha
                    :class="e('captcha-img')"
                    :src="captchaSrc"
                    :code="localCaptchaCode"
                    :mode="captchaMode"
                    :width="captchaWidth"
                    :height="captchaHeight"
                    :fontSize="captchaFontSize"
                    :bgColor="captchaBgColor"
                    :key="captchaKey"
                    @change="handleCaptchaChange"
                    @click="handleCaptchaClick"
                  />
                </div>
              </div>

              <div v-if="showCaptcha && captchaType === 'sms'" :class="e('field')">
                <label :class="e('label')">{{ displayCaptchaLabel }}</label>
                <div :class="e('input-wrapper')">
                  <span :class="e('input-icon')"><YdIcon name="lock" :size="16" /></span>
                  <input
                    v-model="formData.captchaCode"
                    :class="e('input')"
                    :placeholder="displayCaptchaPlaceholder"
                    type="text"
                    maxlength="6"
                    autocomplete="one-time-code"
                  />
                  <button
                    type="button"
                    :class="[e('send-code'), { [e('send-code--disabled')]: captchaCountdown > 0 }]"
                    :disabled="captchaCountdown > 0"
                    @click="handleSendCaptchaCode"
                  >
                    {{ captchaCountdown > 0 ? `${captchaCountdown}s` : displaySendCodeText }}
                  </button>
                </div>
              </div>

              <div v-if="showOptions" :class="e('options')">
                <label v-if="showRemember" :class="e('remember')">
                  <input type="checkbox" v-model="formData.remember" />
                  <span>{{ displayRememberText }}</span>
                </label>
                <a
                  v-if="showForgot"
                  :class="e('forgot')"
                  href="#"
                  @click.prevent="$emit('forgot-password')"
                >
                  {{ displayForgotText }}
                </a>
              </div>
            </template>

            <!-- Phone login -->
            <template v-if="showPhoneLogin && activeTab === 'phone'">
              <div :class="e('field')">
                <label :class="e('label')">{{ displayPhoneLabel }}</label>
                <div :class="e('input-wrapper')">
                  <span :class="e('input-icon')"><YdIcon name="phone" :size="16" /></span>
                  <input
                    v-model="formData.phone"
                    :class="e('input')"
                    :placeholder="displayPhonePlaceholder"
                    type="tel"
                    maxlength="11"
                    autocomplete="tel"
                  />
                </div>
              </div>

              <div :class="e('field')">
                <label :class="e('label')">{{ displayCodeLabel }}</label>
                <div :class="e('input-wrapper')">
                  <span :class="e('input-icon')"><YdIcon name="lock" :size="16" /></span>
                  <input
                    v-model="formData.code"
                    :class="e('input')"
                    :placeholder="displayCodePlaceholder"
                    type="text"
                    maxlength="6"
                    autocomplete="one-time-code"
                  />
                  <button
                    type="button"
                    :class="[e('send-code'), { [e('send-code--disabled')]: countdown > 0 }]"
                    :disabled="countdown > 0"
                    @click="handleSendCode"
                  >
                    {{ countdown > 0 ? `${countdown}s` : displaySendCodeText }}
                  </button>
                </div>
              </div>

              <div v-if="showCaptcha && captchaType === 'image'" :class="e('field')">
                <label :class="e('label')">{{ displayCaptchaLabel }}</label>
                <div :class="e('captcha-row')">
                  <div :class="e('input-wrapper')" style="flex: 1">
                    <span :class="e('input-icon')"><YdIcon name="shield" :size="16" /></span>
                    <input
                      v-model="formData.captchaCode"
                      :class="e('input')"
                      :placeholder="displayCaptchaPlaceholder"
                      type="text"
                      maxlength="4"
                      autocomplete="off"
                    />
                  </div>
                  <YdCaptcha
                    :class="e('captcha-img')"
                    :src="captchaSrc"
                    :code="localCaptchaCode"
                    :mode="captchaMode"
                    :width="captchaWidth"
                    :height="captchaHeight"
                    :fontSize="captchaFontSize"
                    :bgColor="captchaBgColor"
                    :key="captchaKey"
                    @change="handleCaptchaChange"
                    @click="handleCaptchaClick"
                  />
                </div>
              </div>

              <div v-if="showCaptcha && captchaType === 'sms'" :class="e('field')">
                <label :class="e('label')">{{ displayCaptchaLabel }}</label>
                <div :class="e('input-wrapper')">
                  <span :class="e('input-icon')"><YdIcon name="lock" :size="16" /></span>
                  <input
                    v-model="formData.captchaCode"
                    :class="e('input')"
                    :placeholder="displayCaptchaPlaceholder"
                    type="text"
                    maxlength="6"
                    autocomplete="one-time-code"
                  />
                  <button
                    type="button"
                    :class="[e('send-code'), { [e('send-code--disabled')]: captchaCountdown > 0 }]"
                    :disabled="captchaCountdown > 0"
                    @click="handleSendCaptchaCode"
                  >
                    {{ captchaCountdown > 0 ? `${captchaCountdown}s` : displaySendCodeText }}
                  </button>
                </div>
              </div>

              <div v-if="showOptions" :class="e('options')">
                <label v-if="showRemember" :class="e('remember')">
                  <input type="checkbox" v-model="formData.remember" />
                  <span>{{ displayRememberText }}</span>
                </label>
                <a
                  v-if="showForgot"
                  :class="e('forgot')"
                  href="#"
                  @click.prevent="$emit('forgot-password')"
                >
                  {{ displayForgotText }}
                </a>
              </div>
            </template>

            <div v-if="errorMsg" :class="e('error')" role="alert">
              <YdIcon name="alert-circle" :size="16" />
              {{ errorMsg }}
            </div>

            <button
              type="submit"
              :class="[e('submit'), { [e('submit--loading')]: loading }]"
              :disabled="loading"
              :aria-busy="loading"
            >
              <span v-if="loading" :class="e('spinner')" aria-hidden="true" />
              {{ loading ? displayLoadingText : displaySubmitText }}
            </button>
          </form>

          <div v-if="showSocial" :class="e('divider')">
            <span>{{ displaySocialText }}</span>
          </div>

          <div v-if="showSocial" :class="e('social')">
            <button
              type="button"
              v-for="social in displaySocials"
              :key="social.key"
              :class="e('social-btn')"
              :title="social.label"
              :aria-label="social.label"
              @click="$emit('social-login', social.key)"
            >
              <span aria-hidden="true">{{ social.icon }}</span>
            </button>
          </div>

          <div :class="e('footer-links')">
            <slot name="footer">
              <span>{{ displayFooterText }}</span>
            </slot>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { cn } from "../../../utils/core";
import YdCaptcha from "../captcha/captcha.vue";
import YdIcon from "../icon/icon.vue";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import { useLoginForm } from "../../../composables/use-login-form";
import type { LoginBaseProps, LoginEmits, Feature } from "./types";
import { getLoginBaseDefaults } from "./types";
const { e } = useNamespace("yd-login");
const { t } = useI18nSafe();

defineOptions({ name: "YdLogin" });

interface Props extends LoginBaseProps {
  formTitle?: string;
  /**
   * 提交中的加载态（受控）。
   *
   * 组件内部的表单校验会临时占用该状态；外部传入值会**单向同步**进来，
   * 用于「提交请求进行中」这类外部可控场景。
   */
  loading?: boolean;
  /** 错误提示文案（受控）；置空字符串可清除外部错误 */
  error?: string;
  /** 是否显示选项行（记住我 + 忘记密码） */
  showOptions?: boolean;
  /** 是否显示"记住我" */
  showRemember?: boolean;
  /** 是否显示"忘记密码" */
  showForgot?: boolean;
  /** 是否显示账号登录 */
  showAccountLogin?: boolean;
  /** 是否显示手机登录 */
  showPhoneLogin?: boolean;
  /** 后端提供的验证码图片地址 */
  captchaSrc?: string;
  /** 后端提供的验证码答案 */
  captchaCode?: string;
  /** 验证码模式：客户端生成并校验，或后端提供图片由后端校验 */
  captchaMode?: "client" | "server";
  /** 验证码宽度 */
  captchaWidth?: number;
  /** 验证码高度 */
  captchaHeight?: number;
  /** 验证码字体大小（客户端生成时有效） */
  captchaFontSize?: number;
  /** 验证码背景颜色（客户端生成时有效） */
  captchaBgColor?: string;
  /** 左侧功能特性列表 */
  features?: Feature[];
  /**
   * CSRF Token
   * 用于防止跨站请求伪造攻击
   * 建议从服务端获取并注入
   * @see https://owasp.org/www-community/attacks/csrf
   */
  csrfToken?: string;
}

const props = withDefaults(defineProps<Props>(), {
  ...getLoginBaseDefaults(),
  formTitle: "",
  loading: false,
  error: "",
  features: () => [],
  showTabs: true,
  showOptions: true,
  showRemember: true,
  showForgot: true,
  showAccountLogin: true,
  showPhoneLogin: true,
  captchaSrc: "",
  captchaCode: "",
  captchaMode: "client",
  captchaWidth: 120,
  captchaHeight: 40,
  captchaFontSize: 24,
  captchaBgColor: "#f5f5f5",
  csrfToken: "",
});

// ⚠️ 曾经多声明过一个 `tab-change` 事件：**从未 emit、文档没有、全域零消费者**
//    （`YdLayout` 另有一个同名但载荷不同的 `tab-change`，保留只会造成歧义）——
//    已删除。标签切换若确需对外暴露，应连同文档一起新增，而不是留一个死声明。
interface Emits extends LoginEmits {}

const emit = defineEmits<Emits>();

// ── i18n computed fallbacks for all text props ──
const displayTitle = computed(() => props.title || t("login.title"));
const displaySubtitle = computed(() => props.subtitle || t("login.subtitle"));
const displayUsernameLabel = computed(() => props.usernameLabel || t("login.username"));
const displayPasswordLabel = computed(() => props.passwordLabel || t("login.password"));
const displayPhoneLabel = computed(() => props.phoneLabel || t("login.phone"));
const displayCodeLabel = computed(() => props.codeLabel || t("login.captcha"));
const displayCaptchaLabel = computed(() => props.captchaLabel || t("login.imageCaptcha"));
const displayUsernamePlaceholder = computed(
  () => props.usernamePlaceholder || t("login.usernamePlaceholder"),
);
const displayPasswordPlaceholder = computed(
  () => props.passwordPlaceholder || t("login.passwordPlaceholder"),
);
const displayPhonePlaceholder = computed(
  () => props.phonePlaceholder || t("login.phonePlaceholder"),
);
const displayCodePlaceholder = computed(
  () => props.codePlaceholder || t("login.smsCodePlaceholder"),
);
const displayCaptchaPlaceholder = computed(
  () => props.captchaPlaceholder || t("login.captchaPlaceholder"),
);
const displaySendCodeText = computed(() => props.sendCodeText || t("login.sendCode"));
const displayRememberText = computed(() => props.rememberText || t("login.remember"));
const displayForgotText = computed(() => props.forgotText || t("login.forgot"));
const displaySubmitText = computed(() => props.submitText || t("login.loginButton"));
const displayLoadingText = computed(() => props.loadingText || t("login.logging"));
const displaySocialText = computed(() => props.socialText || t("login.socialText"));
const displayFooterText = computed(() => props.footerText || t("login.footerText"));
const displayFeatures = computed(() => {
  if (props.features && props.features.length > 0) return props.features;
  return [
    { icon: "star", text: t("login.feature1") },
    { icon: "lightbulb", text: t("login.feature2") },
    { icon: "shield", text: t("login.feature3") },
  ] as Feature[];
});
const displayTabs = computed(() => {
  if (props.tabs && props.tabs.length > 0) return props.tabs;
  return [
    { key: "account", label: t("login.accountLogin") },
    { key: "phone", label: t("login.phoneLogin") },
  ];
});
const displaySocials = computed(() => {
  if (props.socials && props.socials.length > 0) return props.socials;
  return [
    { key: "wechat", label: t("login.wechat"), icon: "💬" },
    { key: "github", label: "GitHub", icon: "🐙" },
    { key: "google", label: "Google", icon: "🔵" },
  ];
});

// 根据 showAccountLogin 和 showPhoneLogin 过滤可用的登录方式
const availableTabs = computed(() => {
  return displayTabs.value.filter((tab) => {
    if (tab.key === "account") return props.showAccountLogin;
    if (tab.key === "phone") return props.showPhoneLogin;
    return true;
  });
});

// tab 可见时用通用标题，避免「账号登录」标题与同名 tab 重复
const displayFormTitle = computed(() => {
  if (props.formTitle) return props.formTitle;
  return props.showTabs && availableTabs.value.length > 1
    ? t("login.formTitle")
    : t("login.accountLogin");
});

// 如果当前活动标签不可用，切换到第一个可用的标签
const captchaKey = ref(0);
const localCaptchaCode = ref("");

const {
  formData,
  activeTab,
  errorMsg,
  showPassword,
  countdown,
  captchaCountdown,
  handleSubmit: validateForm,
  handleSendCode,
  handleSendCaptchaCode,
  refreshCaptcha,
  resetForm,
  setLoading,
  setError,
} = useLoginForm({
  showCaptcha: props.showCaptcha,
  captchaType: props.captchaType,
  captchaCode: localCaptchaCode,
  captchaKey,
  defaultTab: displayTabs.value[0]?.key || "account",
  onSendCode: (phone) => emit("send-code", phone),
  onSendCaptchaCode: () => emit("send-captcha-code"),
  captchaMode: props.captchaMode,
  captchaAnswer: computed(() => props.captchaCode),
});

// 受控 loading / error → 单向同步进表单状态。
//
// ⚠️ 必须有 `immediate: true`：`watch` 默认**不**对初值触发，而这两个是「受控 prop」，
// 调用方在挂载时就传 `:loading="reqing"` / `:error="msg"` 是常见用法 ——
// 少了 immediate 会导致初值被静默丢弃（本项目新增测试 `login-controlled-state.test.ts`
// 已钉死该行为）。
//
// ⚠️ 用 `() => props.x` 单源形式而非 `() => [a, b]`：后者每次返回新数组、
// `Object.is` 恒不等 → 回调每次渲染都触发（本项目已踩过此坑）。
watch(
  () => props.loading,
  (v) => setLoading(v),
  { immediate: true },
);
watch(
  () => props.error,
  (v) => setError(v ?? ""),
  { immediate: true },
);

function handleCaptchaChange(code: string) {
  localCaptchaCode.value = code;
}

function handleCaptchaClick() {
  if (props.captchaMode === "server") {
    emit("captcha-click");
  }
}

// 监听 availableTabs 变化，自动切换到可用的标签
// ⚠️ 必须用**多源数组形式** `watch([() => a, () => b], cb)`。
// 写成 `watch(() => [a, b], cb)` 时每次求值都返回**新数组**，`Object.is` 恒不相等，
// 于是 watch 源永远「变化」—— 表现为「无论如何都触发」或（配合其他机制时）「该触发不触发」。
// 这里若写错，动态隐藏登录方式后会停在空白 tab（静默功能失效）。
watch(
  [() => props.showAccountLogin, () => props.showPhoneLogin],
  () => {
    const currentAvailable = availableTabs.value;
    if (currentAvailable.length === 0) return;
    if (!currentAvailable.find((t) => t.key === activeTab.value)) {
      const firstTab = currentAvailable[0];
      if (firstTab) {
        activeTab.value = firstTab.key;
      }
    }
  },
  { immediate: true },
);

function handleSubmit() {
  if (!validateForm()) return;
  // 包含 CSRF token 的表单数据
  const submitData = {
    ...formData,
    _csrf: props.csrfToken || undefined,
  };
  emit("submit", submitData);
}

// 暴露方法给父组件调用
defineExpose({
  /** 刷新验证码（清空输入并重新生成/请求验证码图片） */
  refreshCaptcha,
  /** 重置表单所有字段 */
  resetForm,
});
</script>

<style scoped>
.yd-login {
  position: relative;
  width: 100%;
  min-height: v-bind("props.minHeight");
  display: flex;
  align-items: center;
  /* safe center：内容高于视口时回退到起始对齐，保证顶部可达可滚动 */
  align-items: safe center;
  justify-content: center;
  background: var(--yd-color-muted);
  overflow-x: hidden;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: var(--yd-scrollbar-thumb) var(--yd-scrollbar-track);
}
.yd-login__bg {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}
.yd-login__bg-circle {
  position: absolute;
  width: 400px;
  height: 400px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--yd-color-primary-100), var(--yd-color-primary-50));
  opacity: 0.6;
  filter: blur(60px);
  will-change: transform, opacity;
  inset-inline-end: -100px;
  bottom: -100px;
}
.yd-login__container {
  position: relative;
  z-index: 1;
  display: flex;
  width: 100%;
  max-width: 1200px;
  min-height: 600px;
  background: var(--yd-color-bg);
  border-radius: var(--yd-radius-lg);
  box-shadow: var(--yd-shadow-lg);
  overflow: hidden;
}
.yd-login__brand {
  flex: 1;
  background: linear-gradient(135deg, var(--yd-color-primary-600), var(--yd-color-primary-800));
  color: var(--yd-text-inverse);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--yd-spacing-xl);
}
.yd-login__brand-content {
  max-width: 400px;
}
.yd-login__logo {
  margin-bottom: var(--yd-spacing-lg);
}
.yd-login__logo-icon {
  font-size: var(--yd-font-size-4xl);
}
.yd-login__title {
  font-size: var(--yd-font-size-3xl);
  font-weight: 700;
  margin: 0 0 var(--yd-spacing-sm);
}
.yd-login__subtitle {
  font-size: var(--yd-font-size-base);
  opacity: 0.8;
  margin: 0 0 var(--yd-spacing-xl);
}
.yd-login__features {
  display: flex;
  flex-direction: column;
  gap: var(--yd-spacing-md);
}
.yd-login__feature {
  display: flex;
  align-items: center;
  gap: var(--yd-spacing-sm);
  font-size: var(--yd-font-size-sm);
  opacity: 0.9;
}
.yd-login__feature-icon {
  font-size: var(--yd-font-size-xl);
}
.yd-login__form-section {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--yd-spacing-xl);
}
.yd-login__form-card {
  width: 100%;
  max-width: 400px;
}
.yd-login__form-title {
  font-size: var(--yd-font-size-2xl);
  font-weight: 600;
  color: var(--yd-color-fg);
  margin: 0 0 var(--yd-spacing-lg);
}
.yd-login__tabs {
  display: flex;
  gap: var(--yd-spacing-lg);
  margin-bottom: var(--yd-spacing-lg);
  border-bottom: 1px solid var(--yd-color-border);
}
.yd-login__tab {
  padding: var(--yd-spacing-sm) 0;
  border: none;
  background: none;
  font-size: var(--yd-font-size-base);
  color: var(--yd-color-muted-fg);
  cursor: pointer;
  position: relative;
  transition: color var(--yd-transition-fast);
}
.yd-login__tab:hover {
  color: var(--yd-color-fg);
}
.yd-login__tab--active {
  color: var(--yd-color-primary-600);
  font-weight: var(--yd-font-weight-medium);
}
.yd-login__tab--active::after {
  content: "";
  position: absolute;
  bottom: -1px;
  left: 0;
  right: 0;
  height: 2px;
  background: var(--yd-color-primary-500);
}
.yd-login__form {
  display: flex;
  flex-direction: column;
  gap: var(--yd-spacing-lg);
}
.yd-login__field {
  display: flex;
  flex-direction: column;
}
.yd-login__label {
  font-size: var(--yd-font-size-sm);
  font-weight: var(--yd-font-weight-medium);
  color: var(--yd-color-fg);
  margin-bottom: var(--yd-spacing-md);
}
.yd-login__input-wrapper {
  display: flex;
  align-items: center;
  min-height: 40px;
  border: 1px solid var(--yd-color-border);
  border-radius: var(--yd-radius-base);
  padding: 0 var(--yd-spacing-base);
  transition:
    border-color var(--yd-transition-fast),
    box-shadow var(--yd-transition-fast);
  background: var(--yd-color-bg);
}
.yd-login__input-wrapper:focus-within {
  border-color: var(--yd-color-primary-500);
  box-shadow: 0 0 0 2px var(--yd-color-primary-100);
}
.yd-login__input-icon {
  font-size: var(--yd-font-size-base);
  color: var(--yd-color-muted-fg);
  flex-shrink: 0;
}
.yd-login__input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  padding: var(--yd-spacing-sm) var(--yd-spacing-sm);
  font-size: var(--yd-font-size-base);
  background: transparent;
  color: var(--yd-color-fg);
}
.yd-login__input::placeholder {
  color: var(--yd-color-muted-fg);
}
.yd-login__toggle-pwd {
  background: none;
  border: none;
  cursor: pointer;
  font-size: var(--yd-font-size-base);
  padding: 4px;
}
.yd-login__send-code {
  background: none;
  border: none;
  cursor: pointer;
  font-size: var(--yd-font-size-sm);
  color: var(--yd-color-primary-500);
  padding: 0 var(--yd-spacing-sm);
  min-height: 24px;
  white-space: nowrap;
  flex-shrink: 0;
}
.yd-login__send-code:hover:not(:disabled) {
  color: var(--yd-color-primary-600);
}
.yd-login__send-code--disabled {
  color: var(--yd-color-muted-fg);
  cursor: not-allowed;
}
.yd-login__captcha-row {
  display: flex;
  gap: var(--yd-spacing-sm);
  align-items: center;
}
.yd-login__captcha-row .yd-login__input-wrapper {
  min-height: 40px;
}
.yd-login__captcha-img {
  flex-shrink: 0;
}
.yd-login__options {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: var(--yd-font-size-sm);
}
.yd-login__remember {
  display: flex;
  align-items: center;
  gap: var(--yd-spacing-xs);
  color: var(--yd-color-muted-fg);
  cursor: pointer;
}
.yd-login__remember input[type="checkbox"] {
  accent-color: var(--yd-color-primary-500);
}
.yd-login__forgot {
  color: var(--yd-color-primary-500);
  text-decoration: none;
  transition: color var(--yd-transition-fast);
}
.yd-login__forgot:hover {
  color: var(--yd-color-primary-600);
  text-decoration: underline;
}
.yd-login__error {
  display: flex;
  align-items: center;
  gap: var(--yd-spacing-xs);
  padding: var(--yd-spacing-sm);
  background: var(--yd-login-error-muted);
  color: var(--yd-color-error);
  border-radius: var(--yd-radius-sm);
  font-size: var(--yd-font-size-sm);
}
.yd-login__submit {
  width: 100%;
  min-height: 40px;
  padding: 0 var(--yd-spacing-lg);
  border: none;
  line-height: 1;
  border-radius: var(--yd-radius-base);
  background: var(--yd-color-primary-500);
  color: var(--yd-text-inverse);
  font-size: var(--yd-font-size-base);
  font-weight: var(--yd-font-weight-medium);
  cursor: pointer;
  transition:
    background-color var(--yd-transition-fast),
    box-shadow var(--yd-transition-fast);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--yd-spacing-xs);
}
.yd-login__submit:focus-visible,
.yd-login__tab:focus-visible,
.yd-login__social-btn:focus-visible,
.yd-login__toggle-pwd:focus-visible,
.yd-login__send-code:focus-visible,
.yd-login__forgot:focus-visible {
  outline: 2px solid var(--yd-color-primary-500);
  outline-offset: 2px;
}
.yd-login__submit:hover:not(:disabled) {
  background: var(--yd-color-primary-600);
}
.yd-login__submit:disabled {
  opacity: 0.7;
  cursor: not-allowed;
}
.yd-login__spinner {
  width: 16px;
  height: 16px;
  border: 2px solid rgba(255, 255, 255, 0.3);
  border-top-color: var(--yd-text-inverse);
  border-radius: 50%;
  animation: yd-spin 0.6s linear infinite;
}
.yd-login__divider {
  display: flex;
  align-items: center;
  gap: var(--yd-spacing-sm);
  margin: var(--yd-spacing-md) 0;
  color: var(--yd-color-muted-fg);
  font-size: var(--yd-font-size-xs);
}
.yd-login__divider::before,
.yd-login__divider::after {
  content: "";
  flex: 1;
  height: 1px;
  background: var(--yd-color-border);
}
.yd-login__social {
  display: flex;
  justify-content: center;
  gap: var(--yd-spacing-md);
}
.yd-login__social-btn {
  width: 40px;
  height: 40px;
  border: 1px solid var(--yd-color-border);
  border-radius: 50%;
  background: var(--yd-color-bg);
  cursor: pointer;
  font-size: var(--yd-font-size-xl);
  display: flex;
  align-items: center;
  justify-content: center;
  transition:
    border-color var(--yd-transition-fast),
    background-color var(--yd-transition-fast);
}
.yd-login__social-btn:hover {
  border-color: var(--yd-color-primary-300);
  background: var(--yd-color-primary-50);
}
.yd-login__footer-links {
  text-align: center;
  margin-top: var(--yd-spacing-xl);
  font-size: var(--yd-font-size-xs);
  color: var(--yd-color-muted-fg);
}
@media (max-width: 768px) {
  .yd-login__brand {
    display: none;
  }
  .yd-login__container {
    max-width: 400px;
    min-height: auto;
    margin: var(--yd-spacing-lg);
  }
}

/* Dark theme - 使用全局 data-theme 属性 */
:global([data-theme="dark"]) .yd-login {
  background: var(--yd-color-bg);
}
:global([data-theme="dark"]) .yd-login__container {
  background: var(--yd-color-bg-elevated);
  border-color: var(--yd-color-border);
}
:global([data-theme="dark"]) .yd-login__brand {
  background: linear-gradient(
    135deg,
    var(--yd-login-brand-dark-start),
    var(--yd-login-brand-dark-end)
  );
}
:global([data-theme="dark"]) .yd-login__form-title,
:global([data-theme="dark"]) .yd-login__label,
:global([data-theme="dark"]) .yd-login__tab {
  color: var(--yd-color-fg);
}
:global([data-theme="dark"]) .yd-login__input-wrapper,
:global([data-theme="dark"]) .yd-login__input-group {
  background: var(--yd-color-bg);
  border-color: var(--yd-color-border);
}
:global([data-theme="dark"]) .yd-login__input {
  color: var(--yd-color-fg);
}
:global([data-theme="dark"]) .yd-login__input::placeholder {
  color: var(--yd-color-fg-muted);
}
:global([data-theme="dark"]) .yd-login__remember span,
:global([data-theme="dark"]) .yd-login__divider {
  color: var(--yd-color-fg-muted);
}
:global([data-theme="dark"]) .yd-login__social-btn {
  background: var(--yd-color-bg);
  border-color: var(--yd-color-border);
}
:global([data-theme="dark"]) .yd-login__social-btn:hover {
  background: var(--yd-color-muted);
}
:global([data-theme="dark"]) .yd-login__footer-links {
  color: var(--yd-color-fg-muted);
}
/* 提交按钮旋转是持续动画，尊重「减少动态」偏好（WCAG 2.1 SC 2.3.3） */
@media (prefers-reduced-motion: reduce) {
  .yd-login__spinner {
    animation: none !important;
  }
}
</style>
