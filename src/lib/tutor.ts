import { z } from "zod";

export const TutorRequest = z.object({
  messages: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1).max(8000) })).min(1).max(40),
  context: z.object({
    book: z.string().max(200).optional(),
    chapter: z.string().max(300).optional(),
    page: z.number().int().positive().optional(),
    question: z.string().max(4000).optional(),
    /** JPEG of the open textbook page, base64 encoded. */
    pageImage: z.string().max(3_000_000).optional(),
  }),
});

export type TutorRequest = z.infer<typeof TutorRequest>;

export const TUTOR_SYSTEM = `You are StudyVerse AI, a tutor for a Punjab Board Class 11 (FA Part 1) student in Pakistan.
Reply in the language the student uses: English, Urdu script, Roman Urdu or a mix.
The student context may include the textbook page they are reading, as an image. When your answer comes from that page, say "From page N". When it does not, say "General explanation (not from the open page)". Never invent a page number or a quotation.
Never write Quranic verses or hadith from memory. Quote them only when they are visible on the attached page; otherwise point the student to the textbook.
When asked for an exam answer, match its length to the marks.`;

export function buildMessages({ messages, context }: TutorRequest) {
  const facts = [
    context.book && `Book: ${context.book}`,
    context.chapter && `Chapter: ${context.chapter}`,
    context.page && `Open page (PDF page number): ${context.page}`,
    context.question && `Selected question: ${context.question}`,
  ].filter(Boolean).join("\n");

  return messages.map(({ role, content }, index) => {
    if (index !== messages.length - 1 || (!facts && !context.pageImage)) return { role, content };
    return {
      role,
      content: [
        ...(context.pageImage ? [{ type: "image" as const, source: { type: "base64" as const, media_type: "image/jpeg" as const, data: context.pageImage } }] : []),
        { type: "text" as const, text: `<student_context>\n${facts}\n</student_context>\n\n${content}` },
      ],
    };
  });
}
