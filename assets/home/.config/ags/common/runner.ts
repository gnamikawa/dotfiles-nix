import { createState } from "ags";

const [state, set] = createState(false);
export const runnerOpen = state;
export const setRunnerOpen = set;
