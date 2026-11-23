<template>
  <div
    :class="[cn('yd-login-centered'), e(`theme--${type}`)]"
    :data-theme="type === 'dark' ? 'dark' : undefined"
    :style="{ minHeight }"
  >
    <div :class="e('bg-pattern')">
      <div v-for="i in 6" :key="i" :class="e('bg-shape')" :style="bgShapeStyle(i)" />
    </div>

    <div :class="e('card')">
      <div :class="e('header')">
        <div :class="e('logo')">
          <slot name="logo">
            <svg :class="e('logo-svg')" viewBox="0 0 40 40" fill="none">
              <rect
                width="40"
                height="40"
                rx="8"
                :fill="
                  type === 'dark' ? 'var(--yd-login-logo-fill-dark)' : 'var(--yd-login-logo-fill)'
                "
              />
              <path
                d="M12 20L18 26L28 14"
                stroke="#fff"
                stroke-width="3"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </slot>
        </div>
        <h1 :class="e('title')">{{ displayTitle }}</h1>
        <p :class="e('subtitle')">{{ displaySubtitle }}</p>
      </div>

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
        <!-- Account login -->
        <template v-if="activeTab === 'account'">
          <div :class="e('field')">
            <label :class="e('label')">{{ displayUsernameLabel }}</label>
            <YdInput
              v-model="formData.username"
              :placeholder="displayUsernamePlaceholder"
              autocomplete="username"
            >
              <template #prefix>
                <YdIcon name="user" :size="16" />
              </template>
            </YdInput>
          </div>

          <div :class="e('field')">
            <label :class="e('label')">{{ displayPasswordLabel }}</label>
            <YdInput
              v-model="formData.password"
              :type="showPassword ? 'text' : 'password'"
              :placeholder="displayPasswordPlaceholder"
              autocomplete="current-password"
            >
              <template #prefix>
                <YdIcon name="lock" :size="16" />
              </template>
              <template #suffix>
                <button
                  type="button"
                  :class="e('input-suffix')"
                  :aria-label="showPassword ? t('input.hidePassword') : t('input.showPassword')"
                  :aria-pressed="showPassword"
                  @click="showPassword = !showPassword"
                >
                  <YdIcon :name="showPassword ? 'eye-off' : 'eye'" :size="16" />
                </button>
              </template>
            </YdInput>
          </div>
        </template>

        <!-- Phone login -->
        <template v-if="activeTab === 'phone'">
          <div :class="e('field')">
            <label :class="e('label')">{{ displayPhoneLabel }}</label>
            <YdInput
              v-model="formData.phone"
              :placeholder="displayPhonePlaceholder"
              type="tel"
              maxlength="11"
              autocomplete="tel"
            >
              <template #prefix>
                <YdIcon name="phone" :size="16" />
              </template>
            </YdInput>
          </div>

          <div :class="e('field')">
            <label :class="e('label')">{{ displayCodeLabel }}</label>
            <YdInput
              v-model="formData.code"
              :placeholder="displayCodePlaceholder"
              type="text"
              maxlength="6"
              autocomplete="one-time-code"
            >
              <template #prefix>
                <YdIcon name="lock" :size="16" />
              </template>
              <template #suffix>
                <button
                  type="button"
                  :class="[e('send-code'), { [e('send-code--disabled')]: countdown > 0 }]"
                  :disabled="countdown > 0"
                  @click="handleSendCode"
                >
                  {{ countdown > 0 ? `${countdown}s` : displaySendCodeText }}
                </button>
              </template>
            </YdInput>
          </div>
        </template>

        <!-- Image Captcha -->
        <div v-if="showCaptcha && captchaType === 'image'" :class="e('field')">
          <label :class="e('label')">{{ displayCaptchaLabel }}</label>
          <YdInput
            v-model="formData.captchaCode"
            :placeholder="displayCaptchaPlaceholder"
            type="text"
            maxlength="4"
            autocomplete="off"
          >
            <template #prefix>
              <YdIcon name="shield" :size="16" />
            </template>
            <template #suffix>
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
            </template>
          </YdInput>
        </div>

        <!-- SMS Captcha -->
        <div v-if="showCaptcha && captchaType === 'sms'" :class="e('field')">
          <label :class="e('label')">{{ displayCaptchaLabel }}</label>
          <YdInput
            v-model="formData.captchaCode"
            :placeholder="displayCaptchaPlaceholder"
            type="text"
            maxlength="6"
            autocomplete="one-time-code"
          >
            <template #prefix>
              <YdIcon name="lock" :size="16" />
            </template>
            <template #suffix>
              <button
                type="button"
                :class="[e('send-code'), { [e('send-code--disabled')]: captchaCountdown > 0 }]"
                :disabled="captchaCountdown > 0"
                @click="handleSendCaptchaCode"
              >
                {{ captchaCountdown > 0 ? `${captchaCountdown}s` : displaySendCodeText }}
              </button>
            </template>
          </YdInput>
        </div>

        <div v-if="showOptions" :class="e('options-row')">
          <label v-if="showRemember" :class="e('checkbox-label')">
            <input type="checkbox" v-model="formData.remember" :class="e('checkbox')" />
            <span>{{ displayRememberText }}</span>
          </label>
          <a
            v-if="showForgot"
            :class="e('forgot-link')"
            href="#"
            @click.prevent="$emit('forgot-password')"
          >
            {{ displayForgotText }}
          </a>
        </div>

        <div v-if="errorMsg" :class="e('error-msg')" role="alert">
          <YdIcon name="alert-circle" :size="16" />
          <span>{{ errorMsg }}</span>
        </div>

        <button
          type="submit"
          :class="[e('submit-btn'), { [e('submit-btn--loading')]: loading }]"
          :disabled="loading"
          :aria-busy="loading"
        >
          <span v-if="loading" :class="e('spinner')" aria-hidden="true" />
          {{ loading ? displayLoadingText : displaySubmitText }}
        </button>
      </form>

      <div v-if="showSocial" :class="e('social-section')">
        <div :class="e('divider-line')">
          <span>{{ displaySocialText }}</span>
        </div>
        <div :class="e('social-icons')">
          <button
            type="button"
            v-for="social in displaySocials"
            :key="social.key"
            :class="e('social-icon')"
            :title="social.label"
            :aria-label="social.label"
            @click="$emit('social-login', social.key)"
          >
            <span aria-hidden="true">{{ social.icon }}</span>
          </button>
        </div>
      </div>

      <div :class="e('footer-text')">
        <slot name="footer">
          {{ displayFooterText }}
        </slot>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import "./login-centered.css";
import { computed, ref, watch } from "vue";
import { cn } from "../../../utils/core";
import YdCaptcha from "../captcha/captcha.vue";
import YdInput from "../input/input.vue";
import YdIcon from "../icon/icon.vue";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import { useLoginForm } from "../../../composables/use-login-form";
import type { LoginBaseProps, LoginEmits } from "./types";
import { getLoginBaseDefaults } from "./types";
const { e } = useNamespace("yd-login-centered");
const { t } = useI18nSafe();

defineOptions({ name: "YdLoginCentered" });

interface Props extends LoginBaseProps {
  /** 页面视觉风格预设（§9.11：结构形态归 type；theme 名保留给主题模式） */
  type?: "default" | "gradient" | "minimal" | "dark";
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
}

const props = withDefaults(defineProps<Props>(), {
  ...getLoginBaseDefaults(),
  title: "",
  subtitle: "",
  usernameLabel: "",
  passwordLabel: "",
  phoneLabel: "",
  codeLabel: "",
  captchaLabel: "",
  rememberText: "",
  socialText: "",
  footerText: "",
  showTabs: true,
  showOptions: true,
  showRemember: true,
  showForgot: true,
  showAccountLogin: true,
  showPhoneLogin: true,
  type: "default",
  loading: false,
  error: "",
  captchaSrc: "",
  captchaCode: "",
  captchaMode: "client",
  captchaWidth: 120,
  captchaHeight: 40,
  captchaFontSize: 24,
  captchaBgColor: "#f5f5f5",
});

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
  defaultTab: props.tabs?.[0]?.key || "account",
  onSendCode: (phone) => emit("send-code", phone),
  onSendCaptchaCode: () => emit("send-captcha-code"),
  captchaMode: props.captchaMode,
  captchaAnswer: computed(() => props.captchaCode),
});

// 受控 loading / error → 单向同步进表单状态。
//
// ⚠️ 必须有 `immediate: true`：`watch` 默认**不**对初值触发，而这两个是「受控 prop」，
// 调用方在挂载时就传 `:loading="reqing"` / `:error="msg"` 是常见用法 ——
// 少了 immediate 会导致初值被静默丢弃。
// 用 `() => props.x` 单源形式而非 `() => [a, b]`（后者恒触发，本项目已踩过此坑）。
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

/**
 * 点击图形验证码：仅 `server` 模式有意义（图片由服务端下发，需宿主刷新）。
 * 与 `YdLogin` 的行为保持一致 —— 共享的 `LoginEmits` 里声明了 `captcha-click`，
 * 此前本变体从未 emit，属于「同一个共享契约只在一半实现里生效」。
 */
function handleCaptchaClick() {
  if (props.captchaMode === "server") {
    emit("captcha-click");
  }
}

const availableTabs = computed(() => {
  return displayTabs.value.filter((tab) => {
    if (tab.key === "account") return props.showAccountLogin;
    if (tab.key === "phone") return props.showPhoneLogin;
    return true;
  });
});

// ⚠️ 必须用**多源数组形式**：`watch(() => [a, b], cb)` 每次返回新数组 → 恒触发（见 login.vue 同处注释）。
watch(
  [() => props.showAccountLogin, () => props.showPhoneLogin],
  () => {
    const currentAvailable = availableTabs.value;
    if (currentAvailable.length === 0) return;
    if (!currentAvailable.find((t) => t.key === activeTab.value)) {
      const firstTab = currentAvailable[0];
      if (firstTab) activeTab.value = firstTab.key;
    }
  },
  { immediate: true },
);

function handleSubmit() {
  if (!validateForm()) return;
  emit("submit", { ...formData });
}

// 暴露方法给父组件调用
defineExpose({
  /** 刷新验证码（清空输入并重新生成/请求验证码图片） */
  refreshCaptcha,
  /** 重置表单所有字段 */
  resetForm,
});

function bgShapeStyle(i: number) {
  const positions: Array<{
    top?: string;
    left?: string;
    right?: string;
    bottom?: string;
    size: string;
    delay: string;
  }> = [
    { top: "10%", left: "5%", size: "300px", delay: "0s" },
    { top: "60%", right: "10%", size: "200px", delay: "1s" },
    { bottom: "10%", left: "30%", size: "150px", delay: "2s" },
    { top: "30%", right: "30%", size: "100px", delay: "0.5s" },
    { bottom: "30%", left: "10%", size: "250px", delay: "1.5s" },
    { top: "50%", left: "50%", size: "180px", delay: "3s" },
  ];
  const p = positions[i - 1];
  if (!p) return {};
  return {
    width: p.size,
    height: p.size,
    ...p,
    animationDelay: p.delay,
  };
}
</script>
