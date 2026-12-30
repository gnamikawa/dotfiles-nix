export const SOUND_TAG = /\u2064[\u2060-\u2063]+\u2064/;
export const PIP_TITLE = /^Picture-in-Picture(?: — )?/;

const TRAILING_SEGMENT = /^(.*\S)\s+[-–—]\s+(\S.*)$/;
const PATH_ONLY = /^[~/]\S*$/;
const TERMINAL_CLASSES = ["kitty"];
const LONGEST_DETAIL_CHARS = 28;

export type NamedWindow = { class: string; title: string };
export type WindowLabel = { name: string; detail: string };

export function withoutUnreadCount(name: string): string {
  return name.replace(/^\(\d+\) /, "");
}

export function isPip(window: NamedWindow): boolean {
  return window.class === "firefox" && PIP_TITLE.test(window.title);
}

export function isTerminal(window: NamedWindow): boolean {
  return TERMINAL_CLASSES.includes(window.class);
}

function withoutAppName(title: string, appClass: string): string {
  const [, rest, lastSegment] = title.match(TRAILING_SEGMENT) ?? [];
  const appName = appClass.split(".").at(-1)?.toLowerCase();
  if (!rest || !lastSegment || !appName) return title;
  return lastSegment.toLowerCase().includes(appName) ? rest : title;
}

function terminalLabel(title: string, place: string | null): WindowLabel {
  if (PATH_ONLY.test(title)) return { name: "Shell", detail: place ?? title };
  return { name: title, detail: place ?? "" };
}

function withoutRepeatedFolder(title: string, folder: string): string {
  return title.endsWith(`: ${folder}`)
    ? title.slice(0, -`: ${folder}`.length)
    : title;
}

function splitOffSite(title: string): WindowLabel {
  const [, name, detail] = title.match(TRAILING_SEGMENT) ?? [];
  return name && detail && detail.length <= LONGEST_DETAIL_CHARS
    ? { name, detail }
    : { name: title, detail: "" };
}

export function windowLabel(
  window: NamedWindow,
  place: string | null = null,
  homeFolder = "",
): WindowLabel {
  const untagged = window.title.replace(SOUND_TAG, "").trim();
  if (isPip(window)) {
    const video = withoutUnreadCount(untagged.replace(PIP_TITLE, ""));
    return splitOffSite(video || untagged);
  }
  const title = withoutUnreadCount(withoutAppName(untagged, window.class));
  if (title === "") {
    return { name: window.class || "Untitled window", detail: "" };
  }
  if (!isTerminal(window)) return splitOffSite(title);
  const folder = place === "~" ? homeFolder : (place?.split("/").at(-1) ?? "");
  return terminalLabel(
    folder ? withoutRepeatedFolder(title, folder) : title,
    place,
  );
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
