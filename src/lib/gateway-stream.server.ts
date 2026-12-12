import { streamResponse, type ResponsesInputItem } from "@lovable.dev/ai-gateway";

export async function readGatewayText(params: {
  model: string;
  instructions?: string;
  input: ResponsesInputItem[];
  maxOutputTokens?: number;
  effort?: "low" | "medium";
}) {
  const payload = {
    input: params.input,
    ...(params.instructions ? { instructions: params.instructions } : {}),
    ...(params.maxOutputTokens ? { max_output_tokens: params.maxOutputTokens } : {}),
    ...(params.effort ? { reasoning: { effort: params.effort } } : {}),
  };
  const openStream = () => {
    switch (params.model) {
      case "openai/gpt-6-astra": return streamResponse({ ...payload, model: "openai/gpt-6-astra" });
      case "openai/gpt-5.4": return streamResponse({ ...payload, model: "openai/gpt-5.4" });
      case "openai/gpt-5.4-mini": return streamResponse({ ...payload, model: "openai/gpt-5.4-mini" });
      case "openai/gpt-5.5": return streamResponse({ ...payload, model: "openai/gpt-5.5" });
      case "openai/gpt-5.6-terra": return streamResponse({ ...payload, model: "openai/gpt-5.6-terra" });
      default: throw new Error("The selected model is not supported on the Responses surface.");
    }
  };
  const stream = await openStream();
  let text = "";
  for await (const event of stream) {
    if (event.type === "response.output_text.delta") text += event.delta;
  }
  if (!text.trim()) throw new Error("The model returned an empty response.");
  return text.trim();
}