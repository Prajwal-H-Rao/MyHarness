package contextconn

import (
	"strings"

	"github.com/Prajwal-H-Rao/MyHarness/apps/llm-server/internal/llm"
)

// Context handling: assemble retrieved context into model messages.

// SystemPromptHeader introduces injected context.
const SystemPromptHeader = "Use the following context when it is relevant. Context may be incomplete."

// BuildMessages assembles a system prompt, context items, and user messages.
// Context is added as a system message. Caller order is preserved.
func BuildMessages(systemPrompt string, items []ContextItem, userMessages []llm.Message) []llm.Message {
	var messages []llm.Message

	if systemPrompt != "" {
		messages = append(messages, llm.Message{Role: "system", Content: systemPrompt})
	}
	if len(items) > 0 {
		var b strings.Builder
		if systemPrompt != "" {
			b.WriteString("\n\n")
		}
		b.WriteString(SystemPromptHeader)
		for _, item := range items {
			b.WriteString("\n\n--- source: ")
			b.WriteString(item.Source)
			b.WriteString(" ---\n")
			b.WriteString(item.Content)
		}
		// Attach context to the system message when present, else a separate one.
		if len(messages) > 0 && messages[0].Role == "system" {
			messages[0].Content += b.String()
		} else {
			messages = append(messages, llm.Message{Role: "system", Content: b.String()})
		}
	}

	messages = append(messages, userMessages...)
	return messages
}
