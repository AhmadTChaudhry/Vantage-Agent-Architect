import { NextRequest, NextResponse } from "next/server";
import PDFParser from "pdf2json";

type Body = { base64?: string };

function normalizeText(input: string) {
  return input
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function parsePdfToText(pdfBuffer: Buffer): Promise<string> {
  return new Promise((resolve, reject) => {
    const pdfParser = new PDFParser(null, true);

    pdfParser.on("pdfParser_dataError", (errData: unknown) => {
      const err =
        errData instanceof Error ? errData : (errData as any)?.parserError || errData;
      reject(err);
    });

    pdfParser.on("pdfParser_dataReady", () => {
      try {
        const raw = pdfParser.getRawTextContent();
        resolve(normalizeText(raw));
      } catch (err) {
        reject(err);
      }
    });

    pdfParser.parseBuffer(pdfBuffer);
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Body;
    const { base64 } = body || {};

    if (!base64 || typeof base64 !== "string") {
      return NextResponse.json({ error: "No PDF base64 provided" }, { status: 400 });
    }

    const pdfBuffer = Buffer.from(base64, "base64");
    const text = await parsePdfToText(pdfBuffer);

    return NextResponse.json({ text });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

