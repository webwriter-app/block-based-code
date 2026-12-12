/**
 * The language of the Scratch blocks follows the widget's language. Block texts come from scratch-l10n
 * (through scratch-blocks); the texts of the Pen and Music extensions from `extension-messages.json`, a part of
 * scratch-l10n that `scripts/extension-messages.mjs` writes.
 */
import type VirtualMachine from "scratch-vm";
import extensionMessages from "./extension-messages.json";
import { ScratchBlocks } from "./blocks";

const CHINESE: Record<string, string> = { "zh-hans": "zh-cn", "zh-sg": "zh-cn", "zh-hant": "zh-tw", "zh-hk": "zh-tw", "zh-mo": "zh-tw", zh: "zh-cn" };

/** The scratch-l10n locale for a language tag of the widget, such as `de-AT` → `de`, `zh-Hant` → `zh-tw`; `en` if there is none. */
export function scratchLocale(tag: string | null | undefined): string {
  const locales = ScratchBlocks.ScratchMsgs.locales;
  const lower = (tag || "en").toLowerCase().replace(/_/g, "-");
  const parts = lower.split("-");
  const candidates = [
    lower,
    CHINESE[lower] ?? "",
    parts[0] === "zh" ? (CHINESE[`zh-${parts[1]}`] ?? CHINESE[`zh-${parts[2]}`] ?? "zh-cn") : "",
    parts[0] === "pt" && parts[1] === "br" ? "pt-br" : "",
    parts[0] === "es" && parts[1] && parts[1] !== "es" ? "es-419" : "",
    parts[0] === "nb" || parts[0] === "no" ? "nb" : "",
    parts[0],
  ];
  return candidates.find((candidate) => candidate && Object.prototype.hasOwnProperty.call(locales, candidate)) ?? "en";
}

/** Sets the language of the VM's extension blocks, such as Pen and Music. */
export async function setVmLocale(vm: VirtualMachine, locale: string): Promise<void> {
  const messages = (extensionMessages as Record<string, Record<string, string>>)[locale] ?? {};
  try {
    await vm.setLocale(locale, messages);
  } catch (error) {
    console.warn("<webwriter-block-based-code>: the language of the extension blocks could not be set.", error);
  }
}

/** A text of the Scratch block messages in the current block language. */
export function blockMessage(key: string, fallback: string): string {
  const value = (ScratchBlocks.Msg as Record<string, string | undefined>)[key];
  return typeof value === "string" && value ? value : fallback;
}

/** A text of the Pen or Music extension in a scratch-l10n locale. */
export function extensionMessage(key: string, locale: string, fallback: string): string {
  return (extensionMessages as Record<string, Record<string, string>>)[locale]?.[key] ?? fallback;
}

/** The name of the Pen or Music extension in a scratch-l10n locale. */
export function extensionName(id: string, locale: string, fallback: string): string {
  return extensionMessage(`${id}.categoryName`, locale, fallback);
}
