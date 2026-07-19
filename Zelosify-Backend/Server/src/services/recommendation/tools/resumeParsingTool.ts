import os from "os";
import path from "path";
import fs from "fs/promises";
import { Readable } from "stream";
import { createStorageService } from "../../storage/storageFactory.js";

/**
 * Resume Parsing Tool (checklist section 6).
 *
 * Securely retrieves a candidate file from S3 (backend only — never a direct
 * frontend→S3 read) and extracts its raw text. Supports PDF and PPTX.
 *
 * This tool does NOT call the LLM and does NOT sanitize — it only turns a stored
 * file into text. Sanitization (prompt-injection mitigation) is applied by the
 * LLM core on this tool's output before the text ever enters a prompt. The
 * intelligent structuring of this text into experienceYears/skills/etc. is done
 * by the agent (not regex), satisfying the "resume parsing via agent" rule.
 */
export interface ResumeParseResult {
  rawText: string;
  sourceFormat: "pdf" | "pptx";
  extractionSucceeded: boolean;
}

async function streamToBuffer(stream: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

/** Extract text from a PDF buffer using the pdf-extraction library. */
async function extractPdf(buffer: Buffer): Promise<string> {
  const mod = await import("pdf-extraction");
  const pdf = (mod as any).default ?? (mod as any);
  const data = await pdf(buffer);
  return String(data?.text ?? "").trim();
}

/**
 * Extract text from a PPTX buffer. node-pptx-parser reads from a file path, so
 * we write the buffer to a temp file, parse, and always clean it up.
 */
async function extractPptx(buffer: Buffer): Promise<string> {
  const tmpPath = path.join(
    os.tmpdir(),
    `resume_${Date.now()}_${Math.random().toString(36).slice(2)}.pptx`
  );
  await fs.writeFile(tmpPath, buffer);
  try {
    const mod = await import("node-pptx-parser");
    const PptxParser = (mod as any).default ?? (mod as any);
    const parser = new PptxParser(tmpPath);
    const slides = await parser.extractText();
    return slides
      .flatMap((slide: { text: string[] }) => slide.text)
      .join("\n")
      .trim();
  } finally {
    await fs.unlink(tmpPath).catch(() => {
      /* best-effort cleanup */
    });
  }
}

export async function resumeParsingTool(
  s3Key: string
): Promise<ResumeParseResult> {
  const ext = s3Key.toLowerCase().split(".").pop();
  const storage = createStorageService();
  const stream = await storage.getObjectStream(s3Key);
  const buffer = await streamToBuffer(stream);

  if (ext === "pdf") {
    const rawText = await extractPdf(buffer);
    return { rawText, sourceFormat: "pdf", extractionSucceeded: rawText.length > 0 };
  }

  if (ext === "pptx") {
    const rawText = await extractPptx(buffer);
    return { rawText, sourceFormat: "pptx", extractionSucceeded: rawText.length > 0 };
  }

  throw new Error(
    `Unsupported resume format for key "${s3Key}" (only .pdf and .pptx are supported)`
  );
}
