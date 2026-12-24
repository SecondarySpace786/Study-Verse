import Anthropic from "@anthropic-ai/sdk";
import { buildMessages, TUTOR_SYSTEM, TutorRequest } from "@/lib/tutor";
import { isStudent } from "@/services/server-auth";

const reply = (status: number, message: string) => new Response(message, { status });

export async function POST(request: Request) {
  if (!process.env.ANTHROPIC_API_KEY) return reply(503, "The AI tutor is not set up. Add ANTHROPIC_API_KEY to .env.local.");
  // Every request costs money, so only signed-in students are answered.
  if (!(await isStudent(request))) return reply(401, "Sign in to use the AI tutor.");
  const body = TutorRequest.safeParse(await request.json().catch(() => null));
  if (!body.success) return reply(400, "The request is not valid.");

  const stream = new Anthropic().beta.messages.stream({
    model: "claude-opus-5-6",
    max_tokens: 16000,
    thinking: { type: "adaptive" },
    output_config: { effort: "medium" },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: TUTOR_SYSTEM,
    messages: buildMessages(body.data),
  });

  const encoder = new TextEncoder();
  return new Response(
    new ReadableStream({
      async start(controller) {
        try {
          stream.on("text", (text) => controller.enqueue(encoder.encode(text)));
          const message = await stream.finalMessage();
          if (message.stop_reason === "refusal") controller.enqueue(encoder.encode("\n\nThe tutor could not answer this question."));
        } catch (error) {
          console.error("Tutor request failed.", error);
          controller.enqueue(encoder.encode("\n\nThe tutor is unavailable right now. Try again."));
        }
        controller.close();
      },
      cancel: () => stream.abort(),
    }),
    { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } },
  );
}
