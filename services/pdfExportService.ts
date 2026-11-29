import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';

/**
 * Generates a direct, paginated A4 PDF download from any DOM container.
 * Uses html-to-image so Devanagari (Hindi), KaTeX math formulas, tables, and inline SVG charts
 * render with 100% pixel-accurate fidelity.
 */
export async function downloadElementAsPdf(
  element: HTMLElement | null,
  fileNameBase: string
): Promise<void> {
  if (!element) {
    throw new Error('Printable content element not found.');
  }

  const safeName =
    fileNameBase
      .replace(/[^\p{L}\p{N}\s_-]+/gu, '')
      .trim()
      .replace(/\s+/g, '-')
      .slice(0, 72) || 'EduSphere-Study-Export';

  const dataUrl = await toPng(element, {
    cacheBust: true,
    pixelRatio: 2,
    backgroundColor: '#ffffff',
    filter: (node) => {
      if (node instanceof HTMLElement && node.dataset.noPdf === 'true') {
        return false;
      }
      return true;
    },
  });

  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Failed to render content image for PDF.'));
    img.src = dataUrl;
  });

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 10;
  const usableWidth = pageWidth - margin * 2;
  const usableHeight = pageHeight - margin * 2 - 8;

  const imgHeightMm = (img.height * usableWidth) / img.width;
  let heightLeft = imgHeightMm;
  let yOffset = margin;
  let pageNumber = 1;

  // Render first page
  pdf.addImage(dataUrl, 'PNG', margin, yOffset, usableWidth, imgHeightMm, undefined, 'FAST');
  pdf.setFontSize(8);
  pdf.setTextColor(120, 120, 130);
  pdf.text(`EduSphere AI · Page ${pageNumber}`, pageWidth - margin, pageHeight - 5, {
    align: 'right',
  });

  heightLeft -= usableHeight;

  while (heightLeft > 2) {
    pageNumber += 1;
    pdf.addPage();
    yOffset = margin - (imgHeightMm - heightLeft);
    pdf.addImage(dataUrl, 'PNG', margin, yOffset, usableWidth, imgHeightMm, undefined, 'FAST');
    // Mask header/footer margins cleanly
    pdf.setFillColor(255, 255, 255);
    pdf.rect(0, 0, pageWidth, margin, 'F');
    pdf.rect(0, pageHeight - margin - 6, pageWidth, margin + 6, 'F');
    pdf.setFontSize(8);
    pdf.setTextColor(120, 120, 130);
    pdf.text(`EduSphere AI · Page ${pageNumber}`, pageWidth - margin, pageHeight - 5, {
      align: 'right',
    });
    heightLeft -= usableHeight;
  }

  pdf.save(`${safeName}.pdf`);
}

/**
 * Triggers clean Print-to-PDF mode using browser native print stylesheet.
 * Avoids window.open (safe inside iframes) and isolates the print target cleanly.
 */
export function printStudyDocument(): void {
  window.print();
}
