import type { SelectOption } from "@/components/ui/CustomSelect";

export const MODEL_OPTIONS_BY_PROVIDER: Record<string, SelectOption[]> = {
  gemini: [
    { value: "gemini-3.5-flash-lite", label: "gemini-3.5-flash-lite", sublabel: "Fast, multimodal, recommended" },
    { value: "gemini-2.5-pro", label: "gemini-2.5-pro", sublabel: "Complex reasoning & coding" },
    { value: "gemini-2.0-flash", label: "gemini-2.0-flash", sublabel: "Low latency workhorse" },
    { value: "gemini-2.0-flash-lite", label: "gemini-2.0-flash-lite", sublabel: "Ultra-fast & lightweight" },
  ],
  "openai-compatible": [
    { value: "gpt-4o-mini", label: "gpt-4o-mini", sublabel: "OpenAI fast & cost-effective" },
    { value: "gpt-4o", label: "gpt-4o", sublabel: "OpenAI flagship" },
    { value: "o3-mini", label: "o3-mini", sublabel: "OpenAI reasoning" },
    { value: "llama-3.3-70b-versatile", label: "llama-3.3-70b-versatile", sublabel: "Groq / Meta Llama 3.3" },
    { value: "grok-3-mini", label: "grok-3-mini", sublabel: "xAI Grok fast reasoning" },
    { value: "grok-3", label: "grok-3", sublabel: "xAI Grok flagship" },
    { value: "deepseek-chat", label: "deepseek-chat", sublabel: "DeepSeek V3 fast & capable" },
    { value: "deepseek-reasoner", label: "deepseek-reasoner", sublabel: "DeepSeek R1 reasoning" },
    { value: "google/gemini-2.5-flash", label: "google/gemini-2.5-flash", sublabel: "OpenRouter Gemini" },
    { value: "llama3.2", label: "llama3.2", sublabel: "Ollama Local" },
  ],
  anthropic: [
    { value: "claude-3-5-sonnet-latest", label: "claude-3-5-sonnet-latest", sublabel: "Best balance of speed & intelligence" },
    { value: "claude-3-5-haiku-latest", label: "claude-3-5-haiku-latest", sublabel: "Fastest Claude model" },
    { value: "claude-3-7-sonnet-latest", label: "claude-3-7-sonnet-latest", sublabel: "Extended thinking" },
  ],
  mock: [
    { value: "flowforge-sim-1", label: "flowforge-sim-1", sublabel: "Zero-key local simulator" },
  ],
};

export const ALL_MODEL_OPTIONS: SelectOption[] = [
  ...MODEL_OPTIONS_BY_PROVIDER.gemini,
  ...MODEL_OPTIONS_BY_PROVIDER["openai-compatible"],
  ...MODEL_OPTIONS_BY_PROVIDER.anthropic,
  ...MODEL_OPTIONS_BY_PROVIDER.mock,
];

export function getModelsForProvider(provider?: string): SelectOption[] {
  if (provider && MODEL_OPTIONS_BY_PROVIDER[provider]) {
    return MODEL_OPTIONS_BY_PROVIDER[provider];
  }
  return ALL_MODEL_OPTIONS;
}
