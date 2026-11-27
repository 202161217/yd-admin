import {
  computed,
  onMounted,
  onUnmounted,
  ref,
  toValue,
  watch,
  type MaybeRefOrGetter,
  type Ref,
} from "vue";
import type { FlowAnimationConfig, FlowConnection } from "./types";

export type { FlowAnimationConfig };

export interface Particle {
  /** Connection index this particle travels on */
  connectionIndex: number;
  /** Progress along path (0-1) */
  progress: number;
  /** Unique ID */
  id: string;
}

export interface ParticlePosition {
  x: number;
  y: number;
  connectionId: string;
  size: number;
  color: string;
}

/**
 * Flow animation composable — manages particle and transition animations.
 *
 * Particles travel along connection paths, creating a "flowing" visual effect.
 * Particles are distributed evenly across animated connections and loop
 * continuously.
 *
 * @param connections - Ref to connection array
 * @param connectionPaths - Ref to array of SVG path strings (same order as connections)
 * @param config - Animation configuration
 */
export function useFlowAnimation(
  connections: Ref<FlowConnection[]>,
  connectionPaths: Ref<string[]>,
  config?: MaybeRefOrGetter<FlowAnimationConfig>,
) {
  const DEFAULT_PARTICLE_COLOR = "var(--yd-color-primary-500, #3b82f6)";

  /** 有限非负数原样返回，否则回落默认值；`0` 是合法值（速度 0 = 静止、尺寸 0 = 不可见、时长 0 = 瞬时到位） */
  function finiteOr(raw: number | undefined, fallback: number): number {
    return typeof raw === "number" && Number.isFinite(raw) && raw >= 0 ? raw : fallback;
  }

  /**
   * 每次读取而非启动时快照：animationConfig prop 变更需即时改变粒子开关/速度/尺寸/配色。
   * 数值项在此统一归一 —— 这里是 tick / computeDrawClips / particlePositions 的唯一汇合点：
   * 未归一的值会直接进入 `progress += speed`（NaN 冻结粒子、Infinity 永不回绕）、
   * `elapsed / duration`（NaN / 负值产出非法 dashoffset）与 SVG `r` 属性。
   */
  function resolvedConfig(): Required<FlowAnimationConfig> {
    const {
      particle = false,
      particleSpeed = 0.008,
      particleSize = 4,
      particleColor = DEFAULT_PARTICLE_COLOR,
      connectionDraw = false,
      connectionDrawDuration = 500,
    } = toValue(config) ?? {};
    return {
      particle,
      particleSpeed: finiteOr(particleSpeed, 0.008),
      particleSize: finiteOr(particleSize, 4),
      particleColor: particleColor || DEFAULT_PARTICLE_COLOR,
      connectionDraw,
      connectionDrawDuration: finiteOr(connectionDrawDuration, 500),
    };
  }

  /** Active particles */
  const particles = ref<Particle[]>([]);

  /** Connection draw progress (0-1 per connection) */
  const drawProgress = ref<Map<string, number>>(new Map());

  /** Animation frame handle */
  let animFrameId: number | null = null;

  /** Particle counter for IDs */
  let nextParticleId = 0;

  /**
   * Compute total path length for a connection using SVG path API.
   * Falls back to a rough estimate based on straight-line distance.
   */
  function getPathLength(pathD: string): number {
    // Try to parse a rough length from the path data
    // M x y L x y L x y pattern → sum of segment lengths
    const segments = pathD.match(/[ML]\s*[-\d.]+\s+[-\d.]+/g);
    if (!segments || segments.length < 2) return 100;

    let length = 0;
    let prevX = 0;
    let prevY = 0;

    for (const seg of segments) {
      const match = seg.match(/[-\d.]+/g);
      if (match && match.length >= 2) {
        const x = parseFloat(match[0]);
        const y = parseFloat(match[1]!);
        if (!isNaN(x) && !isNaN(y)) {
          if (prevX !== 0 || prevY !== 0) {
            length += Math.hypot(x - prevX, y - prevY);
          }
          prevX = x;
          prevY = y;
        }
      }
    }

    return length || 100;
  }

  /**
   * Get a point along an SVG path at a given progress (0-1).
   * Uses SVG path API when available, falls back to linear interpolation.
   */
  function getPointOnPath(
    pathElement: SVGPathElement | null,
    pathD: string,
    progress: number,
  ): { x: number; y: number } {
    if (pathElement && typeof pathElement.getPointAtLength === "function") {
      const length = pathElement.getTotalLength();
      const point = pathElement.getPointAtLength(length * progress);
      return { x: point.x, y: point.y };
    }

    // Fallback: linear interpolation between first and last point in path
    const segments = pathD.match(/[-\d.]+/g);
    if (segments && segments.length >= 4) {
      const startX = parseFloat(segments[0]);
      const startY = parseFloat(segments[1]!);
      const endX = parseFloat(segments[segments.length - 2]!);
      const endY = parseFloat(segments[segments.length - 1]!);
      return {
        x: startX + (endX - startX) * progress,
        y: startY + (endY - startY) * progress,
      };
    }

    return { x: 0, y: 0 };
  }

  /**
   * Spawn particles on animated connections.
   */
  function spawnParticles() {
    if (!resolvedConfig().particle) {
      particles.value = [];
      return;
    }

    particles.value = [];
    const conns = connections.value;

    for (let i = 0; i < conns.length; i++) {
      const conn = conns[i];
      if (!conn || !conn.animated) continue;

      // 2-3 particles per animated connection, evenly spaced
      const count = 2;
      for (let p = 0; p < count; p++) {
        particles.value.push({
          connectionIndex: i,
          progress: p / count,
          id: `p-${nextParticleId++}`,
        });
      }
    }
  }

  /**
   * Animation tick — advance all particles.
   * Pauses when document is hidden (Page Visibility API) to save resources.
   */
  function tick() {
    // Pause animation when tab/window is hidden — saves CPU/GPU
    if (document.hidden) {
      animFrameId = null;
      return;
    }

    const { particle, particleSpeed } = resolvedConfig();
    if (particle && particles.value.length > 0) {
      for (const p of particles.value) {
        // 取模而非 `>= 1` 时减一：单帧位移 >= 1（或此前累积溢出）时，减一只能回绕一次，
        // 进度会单调突破 1 并永久停在路径终点之外。
        p.progress = (p.progress + particleSpeed) % 1;
      }
    }

    animFrameId = requestAnimationFrame(tick);
  }

  /**
   * Resume animation when page becomes visible again.
   */
  function onVisibilityChange() {
    if (
      !document.hidden &&
      resolvedConfig().particle &&
      particles.value.length > 0 &&
      animFrameId === null
    ) {
      animFrameId = requestAnimationFrame(tick);
    }
  }

  /**
   * Compute connection draw animation clips.
   * Returns a Map of connection ID → dashoffset for draw-in effect.
   */
  function computeDrawClips(elapsed: number): Map<string, number> {
    const result = new Map<string, number>();
    const conns = connections.value;
    const paths = connectionPaths.value;
    const { connectionDrawDuration: drawDuration } = resolvedConfig();

    for (let i = 0; i < conns.length; i++) {
      const pathD = paths[i] ?? "";
      const totalLength = getPathLength(pathD);
      const connId = conns[i]?.id ?? `conn-${i}`;

      // Stagger: each connection starts drawing 50ms after the previous
      const delay = i * 50;
      const adjustedElapsed = Math.max(0, elapsed - delay);
      // 时长为 0 表示「瞬时画完」；不能直接除 —— `0 / 0` 是 NaN，会在首帧产出非法 dashoffset
      const progress = drawDuration > 0 ? Math.min(1, adjustedElapsed / drawDuration) : 1;

      result.set(connId, totalLength * (1 - progress));
    }

    return result;
  }

  /**
   * Particle positions for the current frame — computed to avoid
   * creating new arrays on every render. Only recomputes when particles
   * or connection paths change.
   */
  const particlePositions = computed<ParticlePosition[]>(() => {
    const result: ParticlePosition[] = [];
    const conns = connections.value;
    const { particleSize, particleColor } = resolvedConfig();

    for (const particle of particles.value) {
      const conn = conns[particle.connectionIndex];
      if (!conn) continue;

      const pathD = connectionPaths.value[particle.connectionIndex] ?? "";
      const point = getPointOnPath(null, pathD, particle.progress);
      result.push({
        x: point.x,
        y: point.y,
        connectionId: conn.id,
        size: particleSize,
        color: particleColor,
      });
    }

    return result;
  });

  // ─── Lifecycle ───

  onMounted(() => {
    spawnParticles();
    if (particles.value.length > 0) {
      animFrameId = requestAnimationFrame(tick);
    }
    // Listen for visibility changes to pause/resume animation
    document.addEventListener("visibilitychange", onVisibilityChange);
  });

  onUnmounted(() => {
    if (animFrameId !== null) {
      cancelAnimationFrame(animFrameId);
      animFrameId = null;
    }
    document.removeEventListener("visibilitychange", onVisibilityChange);
  });

  /**
   * Reset and re-spawn particles (call when connections change).
   */
  function reset() {
    spawnParticles();
    if (particles.value.length > 0 && animFrameId === null) {
      animFrameId = requestAnimationFrame(tick);
    } else if (particles.value.length === 0 && animFrameId !== null) {
      cancelAnimationFrame(animFrameId);
      animFrameId = null;
    }
  }

  /**
   * 粒子分布依赖的输入签名：连线集合（id + animated）与粒子开关。
   * 挂载时连线常为空（数据异步加载），仅靠 onMounted 生成会让粒子永远不出现，
   * 故签名变化就重新分布，调用方无需手动 reset。
   */
  const particleSignature = computed(() => {
    if (!resolvedConfig().particle) return "off";
    return connections.value.map((c) => `${c.id}:${c.animated ? 1 : 0}`).join("|");
  });

  watch(particleSignature, () => {
    reset();
  });

  return {
    /** Whether animation is enabled */
    isAnimating: computed(() => resolvedConfig().particle && particles.value.length > 0),
    /** Current particle positions for rendering (cached computed) */
    particlePositions,
    /** Draw progress map for connection draw-in animation */
    drawProgress,
    computeDrawClips,
    /** Reset particles (call when connections change) */
    reset,
    /** 连线描绘动画开关：组件内置连线层不消费，供自定义渲染层门控 `computeDrawClips` */
    connectionDraw: computed(() => resolvedConfig().connectionDraw),
    /** Particle config（响应式：随 animationConfig prop 变更） */
    particleSize: computed(() => resolvedConfig().particleSize),
    particleColor: computed(() => resolvedConfig().particleColor),
  };
}
