import { until } from "./helpers";

/** Warnings, errors and unhandled rejections of the page, so that a failing test can say what went wrong. */
export const logged: string[] = [];

const describe = (value: unknown): string => {
  if (value instanceof Error) return `${value.name}: ${value.message} [${(value.stack ?? "").split("\n").slice(1, 6).map((line) => line.trim().replace(/https?:\/\/[^/]+\/dist\//, "")).join(" < ")}]`;
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
};

for (const level of ["warn", "error"] as const) {
  const original = console[level].bind(console);
  console[level] = (...args: unknown[]) => {
    let text = args.map(describe).join(" ");
    if (text.includes("Unable to find")) text += ` [${(new Error().stack ?? "").split("\n").slice(2, 9).map((line) => line.trim().replace(/https?:\/\/[^/]+\/dist\//, "")).join(" < ")}]`;
    logged.push(text);
    original(...args);
  };
}
window.addEventListener("error", (event) => logged.push(`error: ${event.message}`));
window.addEventListener("unhandledrejection", (event) => logged.push(`unhandled rejection: ${describe(event.reason)}`));

/** `until`, with the last messages of the console in the error. */
export async function untilLogged(condition: () => unknown, what: string, ms?: number): Promise<void> {
  try {
    await until(condition, what, ms);
  } catch (error) {
    throw new Error(`${(error as Error).message}; console: ${logged.slice(-6).join(" | ") || "nothing"}`);
  }
}
