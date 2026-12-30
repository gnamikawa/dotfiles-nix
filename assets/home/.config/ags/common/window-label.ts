export const SOUND_TAG = /\u2064[\u2060-\u2063]+\u2064/;
export const PIP_TITLE = /^Picture-in-Picture(?: — )?/;

const TRAILING_SEGMENT = /^(.*\S)\s+[-–—]\s+(\S.*)$/;
const SHELL_AT_A_PATH = /^[~/]\S*$/;
const TERMINAL_CLASSES = ["kitty"];

export type NamedWindow = { class: string; title: string };

export function withoutUnreadCount(name: string): string {
  return name.replace(/^\(\d+\) /, "");
}

export function isPip(window: NamedWindow): boolean {
  return window.class === "firefox" && PIP_TITLE.test(window.title);
}

function withoutAppName(title: string, appClass: string): string {
  const [, rest, lastSegment] = title.match(TRAILING_SEGMENT) ?? [];
  const appName = appClass.split(".").at(-1)?.toLowerCase();
  if (!rest || !lastSegment || !appName) return title;
  return lastSegment.toLowerCase().includes(appName) ? rest : title;
}

export function windowLabel(window: NamedWindow): string {
  const untagged = window.title.replace(SOUND_TAG, "").trim();
  if (isPip(window)) {
    return withoutUnreadCount(untagged.replace(PIP_TITLE, "")) || untagged;
  }
  const label = withoutUnreadCount(withoutAppName(untagged, window.class));
  if (TERMINAL_CLASSES.includes(window.class) && SHELL_AT_A_PATH.test(label)) {
    return `Shell in ${label}`;
  }
  return label || window.class || "Untitled window";
}

export function windowIconName(
  appClass: string,
  isInstalled: (iconName: string) => boolean,
): string {
  const candidates = [appClass, appClass.toLowerCase()];
  return (
    candidates.find((name) => name !== "" && isInstalled(name)) ??
    "application-x-executable"
  );
}
