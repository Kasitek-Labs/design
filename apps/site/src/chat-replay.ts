import type { ChatAttachment } from "@kasitek/design/chat";

/** A local Design Hub example. No product session or external calls. */
export type Scenario = "approval" | "failure" | "interrupted";
export type Phase =
  | "searching"
  | "approval"
  | "failed"
  | "writing"
  | "stopped"
  | "done"
  | "denied";
export interface Turn {
  id: string;
  prompt: string;
  attachments: ChatAttachment[];
  scenario: Scenario;
  phase: Phase;
  text: string;
}

export const answer =
  "The three reports agree on **Friday**. I’ve prepared the handoff with a checklist for release day.";

export function advance(turn: Turn): Turn {
  if (turn.phase === "searching") {
    const phase =
      turn.scenario === "failure"
        ? "failed"
        : turn.scenario === "approval"
          ? "approval"
          : "writing";
    return { ...turn, phase };
  }
  if (turn.phase !== "writing") return turn;
  const text = answer.slice(0, turn.text.length + 4);
  const phase =
    text === answer
      ? "done"
      : turn.scenario === "interrupted" && text.length >= 24
        ? "stopped"
        : "writing";
  return { ...turn, phase, text };
}

export function retry(turn: Turn): Turn {
  if (turn.phase === "failed")
    return { ...turn, scenario: "approval", phase: "searching" };
  if (turn.phase === "stopped")
    return {
      ...turn,
      scenario: "approval",
      phase: turn.text ? "writing" : "searching",
    };
  return turn;
}
