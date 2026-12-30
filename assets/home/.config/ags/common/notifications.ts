import { createComputed, createState } from "ags";
import GLib from "gi://GLib?version=2.0";

export const SHOWN_MS = 5000;
export const MOST_SHOWN_AT_ONCE = 5;
export const MOST_REMEMBERED = 50;
export const CARD_GAP_PX = 8;

export type Urgency = "low" | "normal" | "critical";

export interface NotificationMessage {
  id: number;
  summary: string;
  body: string;
  urgency: Urgency;
  arrivedAt: number;
  transient: boolean;
}

export interface NotificationSender {
  expired: (id: number) => void;
  dismissed: (id: number) => void;
}

const [newestFirst, setNewestFirst] = createState<NotificationMessage[]>([]);

export const notificationStack = createComputed(() =>
  newestFirst().slice(0, MOST_SHOWN_AT_ONCE),
);
export const notificationStackOpen = createComputed(
  () => newestFirst().length > 0,
);

const [remembered, setRemembered] = createState<NotificationMessage[]>([]);
export const notificationHistory = remembered;

function remember(next: NotificationMessage): void {
  if (next.transient) return;
  setRemembered((all) =>
    [next, ...all.filter((message) => message.id !== next.id)].slice(
      0,
      MOST_REMEMBERED,
    ),
  );
}

export type HistoryStep = { towards: "newer" | "older" };

const [historyStep, setHistoryStep] = createState<HistoryStep | null>(null);
export const lastHistoryStep = historyStep;

export function scrollHistory(towards: HistoryStep["towards"]): void {
  setHistoryStep({ towards });
}

const senders = new Map<number, NotificationSender>();
const timers = new Map<number, number>();

function stopTimer(id: number): void {
  const timer = timers.get(id);
  if (timer !== undefined) GLib.source_remove(timer);
  timers.delete(id);
}

export function removeNotification(id: number): void {
  stopTimer(id);
  senders.delete(id);
  setNewestFirst((all) => all.filter((message) => message.id !== id));
}

function startTimer(id: number): void {
  const timer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, SHOWN_MS, () => {
    timers.delete(id);
    const sender = senders.get(id);
    removeNotification(id);
    sender?.expired(id);
    return GLib.SOURCE_REMOVE;
  });
  timers.set(id, timer);
}

export function showNotification(
  next: NotificationMessage,
  sender: NotificationSender,
): void {
  remember(next);
  stopTimer(next.id);
  senders.set(next.id, sender);
  setNewestFirst((all) =>
    all.some((message) => message.id === next.id)
      ? all.map((message) => (message.id === next.id ? next : message))
      : [next, ...all],
  );
  if (next.urgency !== "critical") startTimer(next.id);
}

export function dismissNotification(id: number): void {
  const sender = senders.get(id);
  removeNotification(id);
  sender?.dismissed(id);
}

export function dismissEveryNotification(): void {
  for (const { id } of newestFirst.peek()) dismissNotification(id);
}

const CHARACTER_FOR_ENTITY: Record<string, string> = {
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&apos;": "'",
  "&#39;": "'",
  "&amp;": "&",
};

export function withoutMarkup(text: string): string {
  return text
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/?(?:b|i|u|a|img)(?:\s[^>]*)?\/?>/gi, "")
    .replace(
      /&(?:lt|gt|quot|apos|#39|amp);/g,
      (entity) => CHARACTER_FOR_ENTITY[entity] ?? entity,
    )
    .trim();
}
