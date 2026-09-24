import { ref, watch, type Ref } from "vue";

/**
 * Creates a local ref initialized from a prop getter, and keeps it in sync
 * when the prop changes. This eliminates the repetitive pattern:
 * ```
 * const internalX = ref(props.x);
 * watch(() => props.x, (val) => { internalX.value = val; });
 * ```
 *
 * @param source - A getter function returning the prop value (e.g. `() => props.theme`)
 * @param guard  - Optional guard function to conditionally accept prop changes.
 *                 Returns `true` to accept the new value, `false` to skip it.
 *                 Examples:
 *                   `(v) => v !== undefined` — skip undefined values
 *                   `(v) => v !== ''` — skip empty strings
 *                 Note: Do NOT use `Boolean` as guard — Boolean(false) === false
 *                 will reject `false` and `0`. Use `(v) => v !== undefined` instead.
 * @returns A writable ref that stays in sync with the source prop.
 */
export function useSyncedProp<T>(source: () => T, guard?: (val: T) => boolean): Ref<T> {
  const internal = ref(source()) as Ref<T>;

  watch(source, (val) => {
    if (!guard || guard(val as T)) {
      internal.value = val as T;
    }
  });

  return internal;
}
