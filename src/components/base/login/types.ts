import type { LoginFormData } from "../../../composables/use-login-form";

/**
 * Shared type definitions for YdLogin / YdLoginCentered
 * Eliminates ~70% prop/emit duplication between the two login components.
 */

export interface Feature {
  icon: string;
  text: string;
}

export interface SocialOption {
  key: string;
  label: string;
  icon: string;
}

export interface TabOption {
  key: string;
  label: string;
}

/** Common login props shared across all login variants */
export interface LoginBaseProps {
  title?: string;
  subtitle?: string;
  /** 最小高度（默认 100vh） */
  minHeight?: string;
  /** 账号输入框标签 */
  usernameLabel?: string;
  /** 密码输入框标签 */
  passwordLabel?: string;
  /** 手机号输入框标签 */
  phoneLabel?: string;
  /** 短信验证码输入框标签 */
  codeLabel?: string;
  /** 图片验证码输入框标签 */
  captchaLabel?: string;
  usernamePlaceholder?: string;
  passwordPlaceholder?: string;
  phonePlaceholder?: string;
  codePlaceholder?: string;
  captchaPlaceholder?: string;
  sendCodeText?: string;
  rememberText?: string;
  forgotText?: string;
  submitText?: string;
  loadingText?: string;
  socialText?: string;
  footerText?: string;
  socials?: SocialOption[];
  tabs?: TabOption[];
  loading?: boolean;
  error?: string;
  showTabs?: boolean;
  showSocial?: boolean;
  showCaptcha?: boolean;
  /** 验证码类型：image=图片验证码, sms=短信验证码 */
  captchaType?: "image" | "sms";
}

/** Standard emits shared by all login variants */
export interface LoginEmits {
  (e: "submit", data: LoginFormData): void;
  (e: "send-code", phone: string): void;
  (e: "send-captcha-code"): void;
  (e: "forgot-password"): void;
  (e: "social-login", provider: string): void;
  (e: "captcha-click"): void;
}

/** Default values for shared login props — empty strings so i18n fallbacks apply */
export function getLoginBaseDefaults() {
  return {
    title: "",
    subtitle: "",
    minHeight: "100vh",
    usernameLabel: "",
    passwordLabel: "",
    phoneLabel: "",
    codeLabel: "",
    captchaLabel: "",
    usernamePlaceholder: "",
    passwordPlaceholder: "",
    phonePlaceholder: "",
    codePlaceholder: "",
    captchaPlaceholder: "",
    sendCodeText: "",
    rememberText: "",
    forgotText: "",
    submitText: "",
    loadingText: "",
    socialText: "",
    footerText: "",
    socials: () => [] as SocialOption[],
    tabs: () => [] as TabOption[],
    loading: false,
    error: "",
    showTabs: true,
    showSocial: true,
    showCaptcha: true,
    captchaType: "image" as const,
  };
}
