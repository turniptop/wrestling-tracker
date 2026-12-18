import type { Bout } from "./types";

// Team points a win earns in a dual meet (NFHS scoring). Losses and wins with no method recorded earn 0.
export const WIN_POINTS: Record<string, number> = {
  "Fall (pin)": 6, Forfeit: 6, "Injury default": 6, Disqualification: 6,
  "Tech fall": 5, "Major decision": 4, Decision: 3,
};

// Every bout counts toward team points unless it was marked as an individual event.
export const teamPoints = (b: Pick<Bout, "r" | "how" | "ind">) => (b.ind || b.r !== "W" ? 0 : WIN_POINTS[b.how] ?? 0);
