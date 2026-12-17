/**
 * Centralized haptic feedback — one place so every touchpoint feels consistent.
 * Android fires navigator.vibrate; iOS Safari ignores it (no-op, harmless),
 * so call sites never need to check support.
 */
export const haptic = {
  /** tiny tick — taps, tab switches, chip presses */
  light: () => navigator.vibrate?.(8),
  /** standard press — toggles, long-press pickup */
  tap: () => navigator.vibrate?.(14),
  /** short double pulse — success: copy, upload finished, sent */
  success: () => navigator.vibrate?.([12, 40, 18]),
  /** heavier triple pulse — destructive or error */
  warn: () => navigator.vibrate?.([30, 40, 30]),
};
