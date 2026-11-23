<template>
  <div
    :class="cn('yd-captcha')"
    role="button"
    tabindex="0"
    :aria-label="t('captcha.refresh')"
    @click="refresh"
    @keydown.enter="refresh"
    @keydown.space.prevent="refresh"
  >
    <!-- 客户端生成验证码 -->
    <canvas
      v-if="mode === 'client' && !src"
      ref="canvasRef"
      :class="e('canvas')"
      :width="safeWidth"
      :height="safeHeight"
      role="img"
      :aria-label="t('captcha.image')"
    />
    <!-- 后端提供的图片验证码 -->
    <img
      v-else-if="src"
      :class="e('image')"
      :src="src"
      :alt="t('captcha.image')"
      :width="safeWidth"
      :height="safeHeight"
    />
    <!-- 验证码不可用（server 模式但未提供图片地址） -->
    <div
      v-else
      :class="e('placeholder')"
      :style="{ width: safeWidth + 'px', height: safeHeight + 'px' }"
    >
      <YdIcon :class="e('placeholder-icon')" name="image-file" :size="20" />
      <span :class="e('placeholder-text')">{{ t("captcha.unavailable") }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import "./captcha.css";
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import { t } from "../../../locales";
import YdIcon from "../icon/icon.vue";
const { e } = useNamespace("yd-captcha");

defineOptions({ name: "YdCaptcha" });

interface Props {
  /** 验证码长度（客户端生成时有效） */
  length?: number;
  /** 宽度 */
  width?: number;
  /** 高度 */
  height?: number;
  /** 字体大小（客户端生成时有效） */
  fontSize?: number;
  /** 背景颜色（客户端生成时有效） */
  bgColor?: string;
  /** 后端提供的验证码图片地址 */
  src?: string;
  /** 后端提供的验证码答案（用于校验） */
  code?: string;
  /** 验证码模式：客户端生成并校验，或后端提供图片由后端校验 */
  mode?: "client" | "server";
  /** 验证码有效期（秒），0 表示不过期 */
  ttl?: number;
}

const props = withDefaults(defineProps<Props>(), {
  length: 4,
  width: 120,
  height: 40,
  fontSize: 24,
  bgColor: "#f5f5f5",
  src: "",
  code: "",
  mode: "client",
  ttl: 0,
});

interface Emits {
  (e: "change", code: string): void;
}

const emit = defineEmits<Emits>();

const canvasRef = ref<HTMLCanvasElement>();
const generatedCode = ref("");
let ttlTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * 有效期的秒数换算成毫秒后交给 `setTimeout`。⚠️ 运行时会把延时**截断到 32 位有符号整数**：
 * `Infinity` / `NaN` 越界后都被压成 **1ms**（Node 还会打印 `TimeoutOverflowWarning`），
 * 于是"永不过期"的 `ttl=Infinity` 实际表现为**验证码在 1 毫秒后立即失效** ——
 * 用户还没看清就已经被清空，而控制台只有一条容易被忽略的警告。
 * 归一为"有限正数秒"，其余（0 / 负数 / NaN / Infinity / null）统一视为不过期。
 */
const safeTtlMs = computed(() => {
  const v = props.ttl;
  if (typeof v !== "number" || !Number.isFinite(v) || v <= 0) return 0;
  // 上限按 2^31-1 毫秒（约 24.8 天）截断，再大同样会被运行时收窄。
  return Math.min(v * 1000, 2 ** 31 - 1);
});

/**
 * 画布尺寸 / 字号直接进入 `fillRect`、坐标乘法与 `ctx.font` 字符串。
 * `NaN` 让 `fillRect` 静默不绘制任何内容（画布纯白），`${NaN}px Arial` 是非法字体串
 * 被浏览器忽略 → 字符按默认 10px 绘制；负尺寸则让 canvas 属性归 0，元素完全不可见。
 * 三者都不抛错，只表现为"验证码空白/字很小"。
 */
function positiveNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : fallback;
}

const safeWidth = computed(() => positiveNumber(props.width, 120));
const safeHeight = computed(() => positiveNumber(props.height, 40));
const safeFontSize = computed(() => positiveNumber(props.fontSize, 24));
const safeLength = computed(() => {
  const v = props.length;
  return typeof v === "number" && Number.isFinite(v) ? Math.max(Math.trunc(v), 1) : 4;
});

function startTtlTimer() {
  clearTtlTimer();
  if (safeTtlMs.value > 0 && props.mode === "client") {
    ttlTimer = setTimeout(() => {
      generatedCode.value = "";
      emit("change", "");
      draw();
    }, safeTtlMs.value);
  }
}

function clearTtlTimer() {
  if (ttlTimer) {
    clearTimeout(ttlTimer);
    ttlTimer = null;
  }
}

/** Secure random number in [0, 1) using Web Crypto API */
function secureRandom(): number {
  // 无 Web Crypto 的环境退回 Math.random：验证码本身是可公开的视觉挑战，
  // 不能被当作安全凭证；先保证不抛错（六审 J）
  if (typeof crypto === "undefined" || typeof crypto.getRandomValues !== "function") {
    return Math.random();
  }
  const array = new Uint32Array(1);
  crypto.getRandomValues(array);
  return (array[0] ?? 0) / (0xffffffff + 1);
}

function randomColor(min: number, max: number) {
  const r = Math.floor(secureRandom() * (max - min) + min);
  const g = Math.floor(secureRandom() * (max - min) + min);
  const b = Math.floor(secureRandom() * (max - min) + min);
  return `rgb(${r},${g},${b})`;
}

function generateCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let result = "";
  for (let i = 0; i < safeLength.value; i++) {
    result += chars[Math.floor(secureRandom() * chars.length)];
  }
  return result;
}

function draw() {
  const canvas = canvasRef.value;
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const w = safeWidth.value;
  const h = safeHeight.value;

  // 使用后端提供的答案或生成随机码
  const currentCode = props.code || generateCode();
  generatedCode.value = currentCode;
  startTtlTimer();

  // Background
  ctx.fillStyle = props.bgColor;
  ctx.fillRect(0, 0, w, h);

  // Noise lines
  for (let i = 0; i < 5; i++) {
    ctx.strokeStyle = randomColor(150, 200);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(secureRandom() * w, secureRandom() * h);
    ctx.lineTo(secureRandom() * w, secureRandom() * h);
    ctx.stroke();
  }

  // Noise dots
  for (let i = 0; i < 30; i++) {
    ctx.fillStyle = randomColor(150, 200);
    ctx.beginPath();
    ctx.arc(secureRandom() * w, secureRandom() * h, 1, 0, 2 * Math.PI);
    ctx.fill();
  }

  // Characters
  const charWidth = w / (safeLength.value + 1);
  for (let i = 0; i < currentCode.length; i++) {
    ctx.save();
    ctx.font = `${safeFontSize.value}px Arial`;
    ctx.fillStyle = randomColor(50, 120);
    ctx.textBaseline = "middle";
    const x = charWidth * (i + 0.5);
    const y = h / 2;
    const angle = (secureRandom() - 0.5) * 0.4;
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillText(currentCode[i] ?? "", 0, 0);
    ctx.restore();
  }

  emit("change", currentCode);
}

function refresh() {
  // Server 模式：不进行客户端绘制
  if (props.mode === "server") return;
  if (!props.src) {
    draw();
  }
}

defineExpose({ refresh });

onMounted(() => {
  draw();
});

onUnmounted(() => {
  clearTtlTimer();
});

// ⚠️ 必须用**多源数组形式** `watch([() => a, () => b], cb)`。
// 写成 `watch(() => [a, b], cb)` 时每次返回**新数组**，`Object.is` 恒不等 → 恒触发，
// 每次 prop 变化都会重跑 draw()（无谓 canvas 重绘）。
watch(
  [
    () => props.length,
    () => props.width,
    () => props.height,
    () => props.fontSize,
    () => props.src,
    () => props.code,
    () => props.mode,
  ],
  () => {
    // Server 模式：直接使用后端提供的信息，不做客户端校验
    if (props.mode === "server") {
      generatedCode.value = "";
      return;
    }
    if (!props.src) {
      draw();
    } else {
      // 后端提供图片时，直接发出后端的验证码
      generatedCode.value = props.code || "";
      emit("change", generatedCode.value);
    }
  },
);
</script>
