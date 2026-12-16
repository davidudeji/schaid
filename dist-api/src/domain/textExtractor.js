import { inflateRawSync } from 'node:zlib';
function countWords(text) {
    const trimmed = text.trim();
    if (!trimmed)
        return 0;
    return trimmed.split(/\s+/).length;
}
function normalizeText(raw) {
    return raw
        .replace(/\r\n/g, '\n')
        .replace(/\r/g, '\n')
        .replace(/[ \t]+\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}
/**
 * Pure-Node fallback to extract text from a DOCX (ZIP) buffer by locating
 * `word/document.xml` and stripping XML tags while preserving paragraph breaks.
 */
function extractDocxFallback(buffer) {
    const eocdSignature = 0x06054b50;
    let eocdOffset = -1;
    for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65557); i--) {
        if (buffer.readUInt32LE(i) === eocdSignature) {
            eocdOffset = i;
            break;
        }
    }
    if (eocdOffset === -1)
        return '';
    const cdOffset = buffer.readUInt32LE(eocdOffset + 16);
    const totalEntries = buffer.readUInt16LE(eocdOffset + 10);
    let ptr = cdOffset;
    for (let entry = 0; entry < totalEntries && ptr + 46 <= buffer.length; entry++) {
        if (buffer.readUInt32LE(ptr) !== 0x02014b50)
            break;
        const compressionMethod = buffer.readUInt16LE(ptr + 10);
        const compressedSize = buffer.readUInt32LE(ptr + 20);
        const fileNameLen = buffer.readUInt16LE(ptr + 28);
        const extraLen = buffer.readUInt16LE(ptr + 30);
        const commentLen = buffer.readUInt16LE(ptr + 32);
        const localHeaderOffset = buffer.readUInt32LE(ptr + 42);
        const fileName = buffer.toString('utf8', ptr + 46, ptr + 46 + fileNameLen);
        ptr += 46 + fileNameLen + extraLen + commentLen;
        if (fileName === 'word/document.xml') {
            const lhFileNameLen = buffer.readUInt16LE(localHeaderOffset + 26);
            const lhExtraLen = buffer.readUInt16LE(localHeaderOffset + 28);
            const dataStart = localHeaderOffset + 30 + lhFileNameLen + lhExtraLen;
            const compressedData = buffer.subarray(dataStart, dataStart + compressedSize);
            const xmlBuf = compressionMethod === 8 ? inflateRawSync(compressedData) : compressedData;
            const xml = xmlBuf.toString('utf8');
            const withBreaks = xml
                .replace(/<\/w:p>/g, '\n\n')
                .replace(/<w:br[^>]*\/>/g, '\n')
                .replace(/<w:tab[^>]*\/>/g, ' ');
            const stripped = withBreaks.replace(/<[^>]+>/g, '');
            return normalizeText(stripped
                .replace(/&amp;/g, '&')
                .replace(/&lt;/g, '<')
                .replace(/&gt;/g, '>')
                .replace(/&quot;/g, '"')
                .replace(/&apos;/g, "'"));
        }
    }
    return '';
}
/**
 * Pure-Node fallback for simple uncompressed or literal-string PDF text objects.
 */
function extractPdfFallback(buffer) {
    const raw = buffer.toString('latin1');
    const chunks = [];
    const tjMatches = raw.matchAll(/\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj/g);
    for (const m of tjMatches) {
        chunks.push(m[1].replace(/\\([()\\])/g, '$1'));
    }
    const tjArrayMatches = raw.matchAll(/\[((?:[^[\]]|\([^)]*\))*)\]\s*TJ/g);
    for (const m of tjArrayMatches) {
        const inner = m[1].matchAll(/\(([^()\\]*(?:\\.[^()\\]*)*)\)/g);
        const line = [];
        for (const part of inner) {
            line.push(part[1].replace(/\\([()\\])/g, '$1'));
        }
        if (line.length > 0)
            chunks.push(line.join(''));
    }
    return normalizeText(chunks.join('\n'));
}
export async function extractTextFromDocument(params) {
    const lower = params.fileName.toLowerCase();
    const mime = (params.mimeType ?? '').toLowerCase();
    if (lower.endsWith('.pdf') || mime === 'application/pdf') {
        let text = '';
        try {
            const pdfParseMod = (await import('pdf-parse'));
            if (typeof pdfParseMod.default === 'function') {
                const parsed = await pdfParseMod.default(params.buffer);
                text = normalizeText(parsed.text ?? '');
            }
            else if (typeof pdfParseMod.PDFParse === 'function') {
                const parser = new pdfParseMod.PDFParse({ data: params.buffer });
                const parsed = await parser.getText();
                text = normalizeText(parsed.text ?? '');
            }
        }
        catch {
            // Fall back to lightweight PDF literal extractor
        }
        if (!text) {
            text = extractPdfFallback(params.buffer);
        }
        return { text, format: 'pdf', wordCount: countWords(text) };
    }
    if (lower.endsWith('.docx') ||
        mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
        let text = '';
        try {
            const mammoth = await import('mammoth');
            const result = await mammoth.extractRawText({ buffer: params.buffer });
            text = normalizeText(result.value ?? '');
        }
        catch {
            // Fall back to pure-Node ZIP+XML extractor
        }
        if (!text) {
            try {
                text = extractDocxFallback(params.buffer);
            }
            catch {
                text = '';
            }
        }
        return { text, format: 'docx', wordCount: countWords(text) };
    }
    const text = normalizeText(params.buffer.toString('utf8'));
    return { text, format: 'txt', wordCount: countWords(text) };
}
