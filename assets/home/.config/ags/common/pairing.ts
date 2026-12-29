import { createState } from "ags";

export type PairingKind =
  | "confirm-code"
  | "allow-pairing"
  | "allow-connection"
  | "enter-pin"
  | "show-code";

export interface PairingRequest {
  kind: PairingKind;
  device: string;
  code?: string;
}

export interface PairingAnswers {
  accept: (pin: string) => void;
  decline: () => void;
}

export interface PairingWording {
  detail: string;
  accept: string | null;
  decline: string;
}

const [open, setOpen] = createState(false);
const [request, setRequest] = createState<PairingRequest | null>(null);

export const pairingCardOpen = open;
export const pairingRequest = request;

let unanswered: PairingAnswers | null = null;
let typedPin = "";

function takeAnswersAndClose(): PairingAnswers | null {
  const answers = unanswered;
  unanswered = null;
  typedPin = "";
  setOpen(false);
  return answers;
}

export function openPairingCard(
  next: PairingRequest,
  answers: PairingAnswers | null,
): void {
  takeAnswersAndClose()?.decline();
  unanswered = answers;
  setRequest(next);
  setOpen(true);
}

export function typePairingPin(pin: string): void {
  typedPin = pin;
}

export function acceptPairing(): void {
  if (!unanswered) return;
  if (request.peek()?.kind === "enter-pin" && typedPin === "") return;
  const pin = typedPin;
  takeAnswersAndClose()?.accept(pin);
}

export function declinePairing(): void {
  takeAnswersAndClose()?.decline();
}

export function pairingWording(kind: PairingKind): PairingWording {
  switch (kind) {
    case "confirm-code":
      return {
        detail: "wants to pair. Does it show this code?",
        accept: "Pair",
        decline: "Decline",
      };
    case "allow-pairing":
      return {
        detail: "wants to pair with this computer.",
        accept: "Pair",
        decline: "Decline",
      };
    case "allow-connection":
      return {
        detail: "is paired and wants to connect.",
        accept: "Always allow",
        decline: "Decline",
      };
    case "enter-pin":
      return {
        detail: "needs its PIN. Try 0000 if it came without one.",
        accept: "Pair",
        decline: "Decline",
      };
    case "show-code":
      return {
        detail: "is pairing. Type this code on it, then press Enter.",
        accept: null,
        decline: "Hide",
      };
  }
}
