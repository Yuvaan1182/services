import type { FixedWindowConfig } from "../algorithms/fixed-window-counter.algo";

export type FixedWindowPolicyConfig = FixedWindowConfig & {
  algorithm: "fixed-window";
};

export type PolicyConfig = FixedWindowPolicyConfig;
