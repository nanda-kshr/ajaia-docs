import { describe, expect, it } from "vitest";
import { MAX_UPLOAD_BYTES } from "./constants";
import { convertUploadedFileToHtml } from "./import-service";

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i]!;
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Builds a minimal uncompressed (STORE) ZIP archive in memory so we can test
 * real .docx parsing with mammoth without adding extra test dependencies.
 */
function buildStoredZip(files: Array<{ name: string; data: string }>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const f of files) {
    const nameBuf = Buffer.from(f.name, "utf8");
    const dataBuf = Buffer.from(f.data, "utf8");
    const crc = crc32(dataBuf);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0, 6);
    localHeader.writeUInt16LE(0, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(dataBuf.length, 18);
    localHeader.writeUInt32LE(dataBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, dataBuf);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0, 8);
    centralHeader.writeUInt16LE(0, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(dataBuf.length, 20);
    centralHeader.writeUInt32LE(dataBuf.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + dataBuf.length;
  }

  const centralSize = centralParts.reduce((acc, b) => acc + b.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, ...centralParts, eocd]);
}

function buildMinimalDocxBuffer(paragraphText: string): Buffer {
  return buildStoredZip([
    {
      name: "[Content_Types].xml",
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`,
    },
    {
      name: "_rels/.rels",
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`,
    },
    {
      name: "word/document.xml",
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p><w:r><w:t>${paragraphText}</w:t></w:r></w:p>
  </w:body>
</w:document>`,
    },
  ]);
}

describe("file import conversion and validation", () => {
  it("converts .txt files into sanitized paragraphs and escapes HTML", async () => {
    const buffer = Buffer.from("Hello <script>alert(1)</script>\n\nSecond paragraph");
    const result = await convertUploadedFileToHtml({
      filename: "meeting-notes.txt",
      size: buffer.byteLength,
      buffer,
    });

    expect(result.title).toBe("meeting-notes");
    expect(result.content).toContain("<p>Hello &lt;script&gt;alert(1)&lt;/script&gt;</p>");
    expect(result.content).toContain("<p>Second paragraph</p>");
  });

  it("converts .md files into rich HTML and strips unsafe tags", async () => {
    const md = `# Weekly Update\n\n- **Done** item\n- *Pending* item\n\n<script>alert("xss")</script>`;
    const buffer = Buffer.from(md, "utf8");
    const result = await convertUploadedFileToHtml({
      filename: "weekly.md",
      size: buffer.byteLength,
      buffer,
    });

    expect(result.title).toBe("weekly");
    expect(result.content).toContain("<h1>Weekly Update</h1>");
    expect(result.content).toContain("<strong>Done</strong>");
    expect(result.content).toContain("<em>Pending</em>");
    expect(result.content).not.toContain("<script>");
  });

  it("converts valid .docx files into editable sanitized HTML", async () => {
    const buffer = buildMinimalDocxBuffer("Imported from Word");
    const result = await convertUploadedFileToHtml({
      filename: "proposal.docx",
      size: buffer.byteLength,
      buffer,
    });

    expect(result.title).toBe("proposal");
    expect(result.content).toContain("<p>Imported from Word</p>");
  });

  it("rejects corrupt .docx files with a clear 400 error", async () => {
    const buffer = Buffer.from("not-a-zip-archive", "utf8");
    await expect(
      convertUploadedFileToHtml({
        filename: "broken.docx",
        size: buffer.byteLength,
        buffer,
      }),
    ).rejects.toMatchObject({
      status: 400,
      code: "CORRUPT_DOCX",
    });
  });

  it("rejects unsupported file extensions, empty files, and oversized files", async () => {
    await expect(
      convertUploadedFileToHtml({
        filename: "archive.pdf",
        size: 10,
        buffer: Buffer.from("1234567890"),
      }),
    ).rejects.toMatchObject({ status: 400, code: "UNSUPPORTED_FILE_TYPE" });

    await expect(
      convertUploadedFileToHtml({
        filename: "empty.txt",
        size: 0,
        buffer: Buffer.alloc(0),
      }),
    ).rejects.toMatchObject({ status: 400, code: "EMPTY_FILE" });

    const tooBig = Buffer.alloc(MAX_UPLOAD_BYTES + 1, "a");
    await expect(
      convertUploadedFileToHtml({
        filename: "huge.txt",
        size: tooBig.byteLength,
        buffer: tooBig,
      }),
    ).rejects.toMatchObject({ status: 413, code: "FILE_TOO_LARGE" });
  });
});
