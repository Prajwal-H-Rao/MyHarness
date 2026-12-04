package llm

// Local LLM connector logic.
// A local model endpoint speaks the OpenAI-compatible API.
// Common local servers: Ollama, LM Studio, vLLM, llama.cpp server.
// Examples:
//   Ollama    http://localhost:11434/v1
//   LM Studio http://localhost:1234/v1
//   vLLM      http://localhost:8000/v1

// LocalLLMProvider connects to a local model endpoint. API key is optional.
// features.md: per-agent local-model override with an editable endpoint;
// keep API keys off the browser; local endpoint must be reachable from this runtime.
type LocalLLMProvider struct {
	*OpenAICompatible
}

// NewLocalLLMProvider returns a local connector.
// baseURL is the local server root. apiKey is optional. empty ok.
func NewLocalLLMProvider(baseURL, apiKey string) *LocalLLMProvider {
	return &LocalLLMProvider{OpenAICompatible: NewOpenAICompatible("local", baseURL, apiKey)}
}
