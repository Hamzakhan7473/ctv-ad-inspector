import { parseVastXml } from "./parseVast.js";
import { detectDocumentKind, parseVmapXml } from "./parseVmap.js";
import { validateXml } from "./xml.js";
import type { ParsedDocument } from "./types.js";

export class XmlParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "XmlParseError";
  }
}

export function parseAdDocument(xml: string): ParsedDocument {
  const trimmed = xml.trim();
  if (!trimmed) {
    throw new XmlParseError("The response body was empty.");
  }

  const validationError = validateXml(trimmed);
  if (validationError) {
    throw new XmlParseError(validationError);
  }

  const kind = detectDocumentKind(trimmed);
  if (kind === "vmap") {
    return parseVmapXml(trimmed);
  }

  if (kind === "vast") {
    return parseVastXml(trimmed);
  }

  throw new XmlParseError("The XML is neither a VAST nor a VMAP document.");
}
