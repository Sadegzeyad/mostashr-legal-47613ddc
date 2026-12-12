export type AdvisorBlock =
  | { type: "heading"; text: string }
  | { type: "quote"; lines: string[] }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "notice"; text: string }
  | { type: "paragraph"; text: string };

export interface InlineSegment {
  text: string;
  bold: boolean;
}

/**
 * تفكيك النصوص المضمنة بين **...** بشكل آمن بالكامل دون حقن HTML.
 */
export function parseInlineBoldSegments(input: string): InlineSegment[] {
  const segments: InlineSegment[] = [];
  const re = /\*\*([^*]+)\*\*/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null = re.exec(input);

  while (match !== null) {
    if (match.index > lastIndex) {
      segments.push({ text: input.slice(lastIndex, match.index), bold: false });
    }
    if (match[1]) {
      segments.push({ text: match[1], bold: true });
    }
    lastIndex = match.index + match[0].length;
    match = re.exec(input);
  }

  if (lastIndex < input.length) {
    segments.push({ text: input.slice(lastIndex), bold: false });
  }

  return segments.length > 0 ? segments : [{ text: input, bold: false }];
}

/**
 * تحويل إجابة المستشار القانوني إلى كتل منظمة (عناوين، اقتباسات نص المادة، قوائم، تنبيهات، فقرات)
 * لعرضها بتنسيق قانوني احترافي آمن بالكامل في React.
 */
export function parseAdvisorMessageBlocks(raw: string): AdvisorBlock[] {
  const normalized = (raw || "").replace(/\r\n?/g, "\n").trim();
  if (!normalized) return [];

  const lines = normalized.split("\n");
  const blocks: AdvisorBlock[] = [];

  let i = 0;
  while (i < lines.length) {
    const rawLine = lines[i] ?? "";
    const line = rawLine.trim();

    if (!line) {
      i += 1;
      continue;
    }

    // 1. عناوين الأقسام القانونية (## / ### / ####)
    const headingMatch = line.match(/^#{2,4}\s+(.+)$/);
    if (headingMatch?.[1]) {
      blocks.push({ type: "heading", text: headingMatch[1].replace(/\*\*/g, "").trim() });
      i += 1;
      continue;
    }

    // 2. تنبيه الدقة المرجعية
    if (line.startsWith("⚠️")) {
      blocks.push({ type: "notice", text: line });
      i += 1;
      continue;
    }

    // 3. اقتباس نص المادة القانونية (> ...)
    if (/^>\s*/.test(line)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^>\s*/.test((lines[i] ?? "").trim())) {
        const cleaned = (lines[i] ?? "").trim().replace(/^>\s*/, "").trim();
        if (cleaned) quoteLines.push(cleaned);
        i += 1;
      }
      if (quoteLines.length > 0) {
        blocks.push({ type: "quote", lines: quoteLines });
      }
      continue;
    }

    // 4. قوائم نقطية (- / • / *)
    if (/^(?:[-•*]|\u2022)\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^(?:[-•*]|\u2022)\s+/.test((lines[i] ?? "").trim())) {
        const itemText = (lines[i] ?? "")
          .trim()
          .replace(/^(?:[-•*]|\u2022)\s+/, "")
          .trim();
        if (itemText) items.push(itemText);
        i += 1;
      }
      if (items.length > 0) {
        blocks.push({ type: "ul", items });
      }
      continue;
    }

    // 5. قوائم مرقمة (1. / 1) / ١. )
    if (/^(?:\d+|[٠-٩]+)[.)]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^(?:\d+|[٠-٩]+)[.)]\s+/.test((lines[i] ?? "").trim())) {
        const itemText = (lines[i] ?? "")
          .trim()
          .replace(/^(?:\d+|[٠-٩]+)[.)]\s+/, "")
          .trim();
        if (itemText) items.push(itemText);
        i += 1;
      }
      if (items.length > 0) {
        blocks.push({ type: "ol", items });
      }
      continue;
    }

    // 6. فقرة عادية (دمج الأسطر المتتابعة غير الخاصة)
    const paraLines: string[] = [line];
    i += 1;
    while (i < lines.length) {
      const next = (lines[i] ?? "").trim();
      if (
        !next ||
        /^#{2,4}\s+/.test(next) ||
        next.startsWith("⚠️") ||
        /^>\s*/.test(next) ||
        /^(?:[-•*]|\u2022)\s+/.test(next) ||
        /^(?:\d+|[٠-٩]+)[.)]\s+/.test(next)
      ) {
        break;
      }
      paraLines.push(next);
      i += 1;
    }
    blocks.push({ type: "paragraph", text: paraLines.join("\n") });
  }

  return blocks;
}
