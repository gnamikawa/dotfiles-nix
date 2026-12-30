import type { FirefoxWindow } from "./ask-firefox";

export const PARKING_WORKSPACE = "special:_hidden";

export type BrowserWindow = {
  address: string;
  title: string;
  parked: boolean;
};

export type ParkingMoves = { park: string[]; bringBack: string[] };

export function parkingMoves(
  windows: BrowserWindow[],
  reported: FirefoxWindow[],
): ParkingMoves {
  const moves: ParkingMoves = { park: [], bringBack: [] };
  for (const { address, title, parked } of windows) {
    const answers = new Set(
      reported
        .filter((window) => window.title === title)
        .map((window) => window.onlyPoppedOutVideos),
    );
    if (answers.size !== 1) continue;
    const belongsInParking = answers.has(true);
    if (belongsInParking && !parked) moves.park.push(address);
    if (!belongsInParking && parked) moves.bringBack.push(address);
  }
  return moves;
}
