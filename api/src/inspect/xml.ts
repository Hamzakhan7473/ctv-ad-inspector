import { XMLParser, XMLValidator } from "fast-xml-parser";

const ARRAY_TAGS = new Set([
  "Ad",
  "Creative",
  "MediaFile",
  "Mezzanine",
  "InteractiveCreativeFile",
  "Tracking",
  "Impression",
  "Error",
  "AdBreak",
  "ClickTracking",
]);

export const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  textNodeName: "#text",
  trimValues: true,
  cdataPropName: "#text",
  removeNSPrefix: true,
  isArray: (tagName) => ARRAY_TAGS.has(tagName),
});

export function validateXml(xml: string): string | null {
  const result = XMLValidator.validate(xml, { allowBooleanAttributes: true });
  if (result === true) {
    return null;
  }

  return result.err.msg;
}

export function asArray<T>(value: T | T[] | undefined | null): T[] {
  if (value == null) {
    return [];
  }

  return Array.isArray(value) ? value : [value];
}

export function textOf(value: unknown): string | null {
  if (value == null) {
    return null;
  }

  if (typeof value === "string" || typeof value === "number") {
    const text = String(value).trim();
    return text.length > 0 ? text : null;
  }

  if (Array.isArray(value)) {
    for (const entry of value) {
      const text = textOf(entry);
      if (text) {
        return text;
      }
    }
    return null;
  }

  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    if ("#text" in record) {
      return textOf(record["#text"]);
    }
  }

  return null;
}

export function attr(node: unknown, name: string): string | null {
  if (!node || typeof node !== "object") {
    return null;
  }

  const value = (node as Record<string, unknown>)[`@_${name}`];
  return textOf(value);
}

export function numberAttr(node: unknown, name: string): number | null {
  const value = attr(node, name);
  if (value == null) {
    return null;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function collectUrls(value: unknown): string[] {
  if (value == null) {
    return [];
  }

  if (Array.isArray(value)) {
    return value.flatMap((entry) => collectUrls(entry));
  }

  const text = textOf(value);
  return text ? [text] : [];
}
