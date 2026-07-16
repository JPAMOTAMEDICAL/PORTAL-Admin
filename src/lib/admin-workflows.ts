"use client";

export function buildReference(prefix: string) {
  return `${prefix}-${Date.now().toString().slice(-6)}`;
}

export function formatRoleLabel(value?: string | null) {
  if (!value) {
    return "N/A";
  }

  return value
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

export function parseCoordinates(value?: string | null) {
  if (!value) {
    return null;
  }

  const [latRaw, lngRaw] = value.split(",").map((item) => item.trim());
  const lat = Number(latRaw);
  const lng = Number(lngRaw);

  if (Number.isNaN(lat) || Number.isNaN(lng)) {
    return null;
  }

  return { lat, lng };
}

export function distanceKmBetween(first?: string | null, second?: string | null) {
  const left = parseCoordinates(first);
  const right = parseCoordinates(second);

  if (!left || !right) {
    return 0;
  }

  const toRadians = (value: number) => (value * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRadians(right.lat - left.lat);
  const dLon = toRadians(right.lng - left.lng);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(left.lat)) *
      Math.cos(toRadians(right.lat)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadiusKm * c;
}

export function buildGoogleMapsUrl(points: Array<string | null | undefined>) {
  const validPoints = points.filter((value): value is string => Boolean(value));

  if (!validPoints.length) {
    return "";
  }

  if (validPoints.length === 1) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(validPoints[0])}`;
  }

  const origin = encodeURIComponent(validPoints[0]);
  const destination = encodeURIComponent(validPoints[validPoints.length - 1]);
  const waypointItems = validPoints.slice(1, -1);
  const waypoints = waypointItems.length
    ? `&waypoints=${encodeURIComponent(waypointItems.join("|"))}`
    : "";

  return `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}${waypoints}&travelmode=driving`;
}

export function smartFacilitySearch<T extends { name?: string; code?: string; contactPerson?: string }>(
  facilities: T[],
  query: string,
) {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) {
    return facilities;
  }

  const directMatches = facilities.filter((facility) =>
    [facility.name, facility.code, facility.contactPerson]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(normalizedQuery),
  );

  if (directMatches.length > 0) {
    return directMatches;
  }

  return [...facilities]
    .map((facility) => ({
      facility,
      score: Math.min(
        levenshtein(normalizedQuery, facility.name?.toLowerCase() ?? ""),
        levenshtein(normalizedQuery, facility.code?.toLowerCase() ?? ""),
        levenshtein(normalizedQuery, facility.contactPerson?.toLowerCase() ?? ""),
      ),
    }))
    .filter((entry) => entry.score <= Math.max(3, Math.floor(normalizedQuery.length / 2)))
    .sort((left, right) => left.score - right.score)
    .map((entry) => entry.facility);
}

function levenshtein(source: string, target: string) {
  if (!source.length) {
    return target.length;
  }

  if (!target.length) {
    return source.length;
  }

  const matrix = Array.from({ length: target.length + 1 }, (_, row) =>
    Array.from({ length: source.length + 1 }, (_, column) => {
      if (row === 0) {
        return column;
      }

      if (column === 0) {
        return row;
      }

      return 0;
    }),
  );

  for (let row = 1; row <= target.length; row += 1) {
    for (let column = 1; column <= source.length; column += 1) {
      const cost = target[row - 1] === source[column - 1] ? 0 : 1;
      matrix[row][column] = Math.min(
        matrix[row - 1][column] + 1,
        matrix[row][column - 1] + 1,
        matrix[row - 1][column - 1] + cost,
      );
    }
  }

  return matrix[target.length][source.length];
}

export async function fileToDataUrl(file?: File | null) {
  if (!file) {
    return null;
  }

  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export function printHtmlDocument(title: string, html: string) {
  const printWindow = window.open("", "_blank", "noopener,noreferrer,width=1100,height=900");
  if (!printWindow) {
    return;
  }

  printWindow.document.write(`<!doctype html>
    <html>
      <head>
        <title>${escapeHtml(title)}</title>
        <style>
          body { font-family: Arial, sans-serif; color: #111827; margin: 32px; }
          h1,h2,h3 { margin: 0 0 12px; }
          .muted { color: #6b7280; }
          .grid { display: grid; gap: 16px; grid-template-columns: repeat(2, minmax(0, 1fr)); margin: 16px 0; }
          .card { border: 1px solid #e5e7eb; border-radius: 16px; padding: 16px; }
          table { width: 100%; border-collapse: collapse; margin-top: 16px; }
          th, td { border: 1px solid #e5e7eb; padding: 8px; text-align: left; }
          th { background: #f9fafb; }
        </style>
      </head>
      <body>${html}</body>
    </html>`);
  printWindow.document.close();
  printWindow.focus();
  printWindow.print();
}

export function downloadSimplePdf(title: string, lines: string[], fileName: string) {
  const text = lines.join("\n").replace(/[()\\]/g, "\\$&");
  const titleEscaped = title.replace(/[()\\]/g, "\\$&");
  const stream = `BT /F1 18 Tf 50 780 Td (${titleEscaped}) Tj 0 -28 Td /F1 11 Tf (${text.replace(/\n/g, ") Tj 0 -16 Td (")}) Tj ET`;
  const pdf = `%PDF-1.4
1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj
2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj
3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >> endobj
4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj
5 0 obj << /Length ${stream.length} >> stream
${stream}
endstream
endobj
xref
0 6
0000000000 65535 f 
0000000010 00000 n 
0000000063 00000 n 
0000000122 00000 n 
0000000246 00000 n 
0000000316 00000 n 
trailer << /Size 6 /Root 1 0 R >>
startxref
${316 + stream.length + 38}
%%EOF`;

  const blob = new Blob([pdf], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function downloadCsv(fileName: string, rows: string[][]) {
  const content = rows
    .map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(","))
    .join("\n");
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

export async function downloadWorkbook(
  fileName: string,
  sheetName: string,
  rows: string[][],
) {
  const XLSX = await import("xlsx");
  const worksheet = XLSX.utils.aoa_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  XLSX.writeFile(workbook, fileName);
}

export function sendMail(subject: string, body: string) {
  window.location.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
