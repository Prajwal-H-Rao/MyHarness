// Context handling. Assemble retrieved context into model messages.

import type { Message } from "../llm/provider.js";
import type { ContextItem } from "./connector.js";

/** Introduces injected context. */
export const SYSTEM_PROMPT_HEADER =
  "Use the following context when it is relevant. Context may be incomplete.";

/** Build messages from a system prompt, context items, and user messages. Order is preserved. */
export function buildMessages(
  systemPrompt: string,
  items: ContextItem[],
  userMessages: Message[],
): Message[] {
  const messages: Message[] = [];

  if (systemPrompt !== "") {
    messages.push({ role: "system", content: systemPrompt });
  }

  if (items.length > 0) {
    let block = "";
    if (systemPrompt !== "") {
      block += "\n\n";
    }
    block += SYSTEM_PROMPT_HEADER;
    for (const item of items) {
      block += `\n\n--- source: ${item.source} ---\n${item.content}`;
    }
    const first = messages[0];
    if (first !== undefined && first.role === "system") {
      messages[0] = { role: "system", content: first.content + block };
    } else {
      messages.unshift({ role: "system", content: block });
    }
  }

  messages.push(...userMessages);
  return messages;
}
