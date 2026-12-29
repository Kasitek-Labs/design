import type { ChatAttachment } from "@kasitek/design/chat";

/** A local Design Hub example. No product session or external calls. */
export type Scenario = "auto" | "approval" | "failure" | "interrupted";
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
  path: "chat" | "reports" | "calendar" | "handoff";
  reply: string;
  phase: Phase;
  resumeFrom?: "writing" | "searching";
  text: string;
}

const handoff =
  "The three reports agree on **Friday**. I’ve prepared the handoff with a checklist for release day.";

/** Route local examples only. Real hosts provide messages and tool events. */
export function startTurn(
  id: string,
  prompt: string,
  attachments: ChatAttachment[],
  scenario: Scenario,
): Turn {
  const base = { id, prompt, attachments, scenario, text: "" };
  if (scenario === "interrupted") {
    return {
      ...base,
      path: "reports",
      phase: "searching",
      reply:
        "The reports point to **Friday**. They include a checklist for release day.",
    };
  }
  if (
    scenario !== "auto" ||
    /\b(handoff|create a note|prepare a note)\b/i.test(prompt)
  ) {
    return { ...base, path: "handoff", phase: "searching", reply: handoff };
  }
  if (/\b(calendar|availability|free time)\b/i.test(prompt)) {
    return {
      ...base,
      path: "calendar",
      phase: "searching",
      reply:
        "Friday is open on the sample calendar. Thursday is reserved for the final review.",
    };
  }
  if (/\b(reports?|research|release|summari[sz]e)\b/i.test(prompt)) {
    return {
      ...base,
      path: "reports",
      phase: "searching",
      reply:
        "All three sample reports point to **Friday** for release. The only remaining task is the handoff.",
    };
  }
  return {
    ...base,
    path: "chat",
    phase: "writing",
    reply: attachments.length
      ? "I can show the attached files here. This local demo doesn’t read their contents."
      : /^(hi|hey|hello)\b/i.test(prompt)
        ? "Hi! Would you like to check the release calendar or review the reports?"
        : "This is a local chat demo. Try “Summarize the reports”, “Check the calendar” or “Prepare a handoff”.",
  };
}

export function advance(turn: Turn): Turn {
  if (turn.phase === "searching") {
    const phase =
      turn.scenario === "failure"
        ? "failed"
        : turn.path === "handoff"
          ? "approval"
          : "writing";
    return { ...turn, phase };
  }
  if (turn.phase !== "writing") return turn;
  const answer = turn.reply;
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
      phase: turn.resumeFrom ?? "writing",
    };
  return turn;
}
