import { createState } from "ags";

const [state, set] = createState(false);
export const runnerOpen = state;
export const setRunnerOpen = set;

export const MAX_RUNNER_RESULTS = 10;

export function launchCommandFor(
  chosen: { executable?: string | null } | undefined,
  typedText: string,
): string | null {
  if (chosen) {
    const withoutFieldCodes = (chosen.executable || "")
      .replace(/\s%[fFuU]/g, "")
      .trim();
    return withoutFieldCodes || null;
  }
  const raw = typedText.trim();
  return raw || null;
}

export function clampSelection(selected: number, resultCount: number): number {
  return resultCount === 0 ? 0 : Math.min(selected, resultCount - 1);
}

export function selectionBelow(selected: number, resultCount: number): number {
  const max = resultCount - 1;
  return max < 0 ? 0 : Math.min(max, selected + 1);
}

export function selectionAbove(selected: number): number {
  return Math.max(0, selected - 1);
}
