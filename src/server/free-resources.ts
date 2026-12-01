import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import { freeResources, type FreeResourceId } from "@/lib/free-resources";

const navy = rgb(0.06, 0.14, 0.37);
const blue = rgb(0.09, 0.25, 0.77);
const muted = rgb(0.34, 0.41, 0.53);
const rule = rgb(0.84, 0.88, 0.93);

export async function createFreeResourcePdf(id: FreeResourceId) {
  const resource = freeResources[id];
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([612, 792]);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const left = 52;
  const width = 508;

  page.drawRectangle({ x: 0, y: 740, width: 612, height: 52, color: blue });
  page.drawText("RELIEFPOINT PHARMACY  |  FREE HEALTH RESOURCE", {
    x: left,
    y: 759,
    size: 12,
    font: bold,
    color: rgb(1, 1, 1),
  });
  page.drawText(resource.title, { x: left, y: 700, size: 25, font: bold, color: navy });

  let y = 670;
  const introLines = wrap(resource.introduction, regular, 11, width);
  for (const line of introLines) {
    page.drawText(line, { x: left, y, size: 11, font: regular, color: muted });
    y -= 16;
  }
  y -= 14;

  for (const section of resource.sections) {
    page.drawText(section.title, { x: left, y, size: 14, font: bold, color: navy });
    y -= 21;
    for (const line of section.lines) {
      page.drawRectangle({
        x: left,
        y: y - 1,
        width: 9,
        height: 9,
        borderColor: blue,
        borderWidth: 1,
      });
      if (line) page.drawText(line, { x: left + 17, y, size: 10.5, font: regular, color: navy });
      page.drawLine({
        start: {
          x: left + (line ? Math.min(290, regular.widthOfTextAtSize(line, 10.5) + 26) : 17),
          y: y - 4,
        },
        end: { x: left + width, y: y - 4 },
        thickness: 0.7,
        color: rule,
      });
      y -= 23;
    }
    y -= 7;
  }

  const noteLines = wrap(resource.note, regular, 9, width);
  page.drawLine({
    start: { x: left, y: 118 },
    end: { x: left + width, y: 118 },
    thickness: 1,
    color: rule,
  });
  let noteY = 101;
  for (const line of noteLines) {
    page.drawText(line, { x: left, y: noteY, size: 9, font: regular, color: muted });
    noteY -= 13;
  }
  page.drawText("reliefpointpharmacy.com", { x: left, y: 42, size: 9, font: bold, color: blue });
  return Buffer.from(await pdf.save());
}

function wrap(text: string, font: PDFFont, size: number, maxWidth: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && font.widthOfTextAtSize(candidate, size) > maxWidth) {
      lines.push(line);
      line = word;
    } else line = candidate;
  }
  if (line) lines.push(line);
  return lines;
}
