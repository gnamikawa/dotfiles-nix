import { showsAuthenticationActivity, type Phase } from "./auth-machine";

export const PASSWORD_DOT_COUNT = 8;

export function dotsClassFor(
  fault: string,
  shake: number,
  phase: Phase,
): string {
  if (fault) return `dots no${shake}`;
  if (showsAuthenticationActivity(phase)) return "dots authenticating";
  return "dots";
}

export function dotClassFor(
  index: number,
  fault: string,
  passwordLength: number,
): string {
  if (fault) return "dot";
  return passwordLength > index ? "dot filled" : "dot";
}

export const FAULT_PLACEHOLDER = "authentication failed";

export function faultSlotFor(fault: string): {
  className: string;
  text: string;
} {
  return fault
    ? { className: "fault shown", text: fault }
    : { className: "fault", text: FAULT_PLACEHOLDER };
}
