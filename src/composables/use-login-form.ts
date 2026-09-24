/**
 * Login Form Composable
 * 登录表单逻辑抽离
 */

import { nextTick, onUnmounted, reactive, ref } from "vue";
import type { Ref } from "vue";
import { t } from "../locales/index.js";

export interface LoginFormData {
  username: string;
  password: string;
  phone: string;
  code: string;
  captchaCode: string;
  remember: boolean;
}

export interface UseLoginFormOptions {
  /** 是否显示验证码 */
  showCaptcha?: boolean;
  /** 验证码实例 */
  captchaCode?: Ref<string>;
  /** 验证码 key (用于刷新) */
  captchaKey?: Ref<number>;
  /** 表单类型: account | phone */
  defaultTab?: string;
  /** 发送验证码回调 */
  onSendCode?: (phone: string) => void;
  /** 发送图片/短信验证码回调（用于 captchaType=sms 模式） */
  onSendCaptchaCode?: () => void;
  /** 后端提供的验证码图片地址 */
  captchaSrc?: Ref<string>;
  /** 后端提供的验证码答案 */
  captchaAnswer?: Ref<string>;
  /** 验证码模式：客户端生成并校验，或后端提供由后端校验 */
  captchaMode?: "client" | "server";
  /** 验证码类型：image=图片验证码, sms=短信验证码 */
  captchaType?: "image" | "sms";
  /** 自定义验证规则，覆盖默认验证逻辑 */
  validators?: {
    account?: {
      username?: () => string;
      password?: () => string;
    };
    phone?: {
      phone?: () => string;
      code?: () => string;
    };
    captcha?: () => string;
  };
}

export interface UseLoginFormReturn {
  /** 表单数据 */
  formData: LoginFormData;
  /** 当前 tab */
  activeTab: Ref<string>;
  /** 错误消息 */
  errorMsg: Ref<string>;
  /** 密码可见性 */
  showPassword: Ref<boolean>;
  /** 验证码倒计时（手机登录） */
  countdown: Ref<number>;
  /** 短信验证码倒计时（captchaType=sms 模式） */
  captchaCountdown: Ref<number>;
  /** 提交中 */
  loading: Ref<boolean>;
  /** 验证并提交 */
  handleSubmit: () => boolean;
  /** 刷新验证码 */
  refreshCaptcha: () => void;
  /** 发送验证码（手机登录） */
  handleSendCode: () => void;
  /** 发送短信验证码（captchaType=sms 模式） */
  handleSendCaptchaCode: () => void;
  /** 重置表单 */
  resetForm: () => void;
  /** 设置加载状态 */
  setLoading: (loading: boolean) => void;
  /** 设置错误消息 */
  setError: (error: string) => void;
}

const DEFAULT_FORM: LoginFormData = {
  username: "",
  password: "",
  phone: "",
  code: "",
  captchaCode: "",
  remember: false,
};

/**
 * 登录表单逻辑
 */
export function useLoginForm(options: UseLoginFormOptions = {}): UseLoginFormReturn {
  const {
    showCaptcha = false,
    captchaCode,
    captchaKey,
    defaultTab = "account",
    onSendCode,
    onSendCaptchaCode,
    captchaAnswer,
    captchaMode = "client",
    captchaType = "image",
    validators: customValidators,
  } = options;

  const formData = reactive<LoginFormData>({ ...DEFAULT_FORM });
  const activeTab = ref(defaultTab);
  const errorMsg = ref("");
  const showPassword = ref(false);
  const countdown = ref(0);
  const captchaCountdown = ref(0);
  const loading = ref(false);

  let timer: ReturnType<typeof setInterval> | null = null;
  let captchaTimer: ReturnType<typeof setInterval> | null = null;

  // Cleanup interval on unmount to prevent memory leak
  onUnmounted(() => {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
    if (captchaTimer) {
      clearInterval(captchaTimer);
      captchaTimer = null;
    }
  });

  // 默认验证规则 + 支持外部覆写
  const defaultValidators = {
    account: {
      username:
        customValidators?.account?.username ??
        (() => {
          if (!formData.username) return t("login.usernamePlaceholder");
          return "";
        }),
      password:
        customValidators?.account?.password ??
        (() => {
          if (!formData.password) return t("login.passwordPlaceholder");
          return "";
        }),
    },
    phone: {
      phone:
        customValidators?.phone?.phone ??
        (() => {
          if (!formData.phone) return t("login.phonePlaceholder");
          if (!/^1\d{10}$/.test(formData.phone)) return t("login.phoneInvalid");
          return "";
        }),
      code:
        customValidators?.phone?.code ??
        (() => {
          if (!formData.code) return t("login.smsCodePlaceholder");
          return "";
        }),
    },
    captcha:
      customValidators?.captcha ??
      (() => {
        if (!showCaptcha) return "";
        if (!formData.captchaCode) {
          return captchaType === "sms"
            ? t("login.smsCodePlaceholder")
            : t("login.captchaPlaceholder");
        }
        // Server 模式下，后端负责验证码校验，前端仅检查是否填写
        if (captchaMode === "server") {
          return "";
        }
        // Client 模式下，前端进行验证码校验
        // 优先使用后端提供的验证码答案
        const expectedCode = captchaAnswer?.value || captchaCode?.value;
        if (formData.captchaCode.toUpperCase() !== expectedCode?.toUpperCase()) {
          return captchaType === "sms" ? t("login.smsCaptchaError") : t("login.imageCaptchaError");
        }
        return "";
      }),
  };

  // 验证整个表单
  function validateForm(): boolean {
    errorMsg.value = "";

    // 验证验证码
    if (showCaptcha) {
      const captchaError = defaultValidators.captcha();
      if (captchaError) {
        if (captchaKey) captchaKey.value++;
        errorMsg.value = captchaError;
        return false;
      }
    }

    // 验证当前 tab 的字段
    if (activeTab.value === "account") {
      const usernameError = defaultValidators.account.username();
      if (usernameError) {
        errorMsg.value = usernameError;
        return false;
      }
      const passwordError = defaultValidators.account.password();
      if (passwordError) {
        errorMsg.value = passwordError;
        return false;
      }
    } else if (activeTab.value === "phone") {
      const phoneError = defaultValidators.phone.phone();
      if (phoneError) {
        errorMsg.value = phoneError;
        return false;
      }
      const codeError = defaultValidators.phone.code();
      if (codeError) {
        errorMsg.value = codeError;
        return false;
      }
    }

    return true;
  }

  // 提交处理
  function handleSubmit(): boolean {
    return validateForm();
  }

  // 刷新验证码
  // 使用 nextTick 分离操作时序，确保清空输入在组件重建之前完成
  // 避免 captchaKey++ 触发的组件销毁重建与 v-model 同步冲突
  function refreshCaptcha() {
    formData.captchaCode = "";
    void nextTick(() => {
      if (captchaKey) captchaKey.value++;
    });
  }

  // 发送验证码
  function handleSendCode() {
    if (countdown.value > 0) return;

    if (!formData.phone || !/^1\d{10}$/.test(formData.phone)) {
      errorMsg.value = t("login.phoneInvalid");
      return;
    }

    errorMsg.value = "";
    countdown.value = 60;

    if (onSendCode) {
      onSendCode(formData.phone);
    }

    timer = setInterval(() => {
      countdown.value--;
      if (countdown.value <= 0 && timer) {
        clearInterval(timer);
        timer = null;
      }
    }, 1000);
  }

  // 发送短信验证码（captchaType=sms 模式）
  function handleSendCaptchaCode() {
    if (captchaCountdown.value > 0) return;

    errorMsg.value = "";
    captchaCountdown.value = 60;

    if (onSendCaptchaCode) {
      onSendCaptchaCode();
    }

    captchaTimer = setInterval(() => {
      captchaCountdown.value--;
      if (captchaCountdown.value <= 0 && captchaTimer) {
        clearInterval(captchaTimer);
        captchaTimer = null;
      }
    }, 1000);
  }

  // 重置表单
  function resetForm() {
    Object.assign(formData, DEFAULT_FORM);
    errorMsg.value = "";
    showPassword.value = false;
  }

  // 设置加载状态
  function setLoading(isLoading: boolean) {
    loading.value = isLoading;
  }

  // 设置错误消息
  function setError(error: string) {
    errorMsg.value = error;
  }

  return {
    formData,
    activeTab,
    errorMsg,
    showPassword,
    countdown,
    captchaCountdown,
    loading,
    handleSubmit,
    refreshCaptcha,
    handleSendCode,
    handleSendCaptchaCode,
    resetForm,
    setLoading,
    setError,
  };
}
