import { createRequire } from "module";
const require = createRequire(import.meta.url);
const { PDFParse } = require("pdf-parse");
import mammoth from "mammoth";

export interface ParsedDocument {
  text: string;
  fileName: string;
  fileType: string;
  fileSize: number;
}

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

const ALLOWED_EXTENSIONS = [".pdf", ".docx", ".txt"];

export function validateFile(file: { originalname: string; size: number }): string | null {
  if (file.size > MAX_FILE_SIZE) {
    return "File size exceeds 10MB limit";
  }

  const ext = getFileExtension(file.originalname).toLowerCase();
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    return `Unsupported file type. Allowed: ${ALLOWED_EXTENSIONS.join(", ")}`;
  }

  return null;
}

function getFileExtension(filename: string): string {
  const lastDot = filename.lastIndexOf(".");
  return lastDot >= 0 ? filename.substring(lastDot) : "";
}

export async function parseDocument(file: { originalname: string; size: number; buffer: Buffer }): Promise<ParsedDocument> {
  const ext = getFileExtension(file.originalname).toLowerCase();
  let text = "";

  switch (ext) {
    case ".pdf":
      text = await parsePdf(file.buffer);
      break;
    case ".docx":
      text = await parseDocx(file.buffer);
      break;
    case ".txt":
      text = file.buffer.toString("utf-8");
      break;
    default:
      throw new Error(`Unsupported file type: ${ext}`);
  }

  text = text.trim();
  if (text.length < 50) {
    throw new Error("Extracted text is too short (less than 50 characters). The document may be empty or contain only images.");
  }

  return {
    text,
    fileName: file.originalname,
    fileType: ext.replace(".", ""),
    fileSize: file.size,
  };
}

async function parsePdf(buffer: Buffer): Promise<string> {
  const parser = new PDFParse({ data: new Uint8Array(buffer) });
  await parser.load();
  const result = await parser.getText();
  if (typeof result === "string") return result;
  if (result && typeof result === "object" && "text" in result) return (result as any).text || "";
  return "";
}

async function parseDocx(buffer: Buffer): Promise<string> {
  const result = await mammoth.extractRawText({ buffer });
  return result.value || "";
}
