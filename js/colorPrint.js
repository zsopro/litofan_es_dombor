/**
 * js/colorPrint.js
 * Színes nyomtatási kép- és paletta-generátor (Litofán és Dombor módhoz),
 * valamint .3mf archívum export (beágyazott STL-lel és színpalettával).
 */

import { isPointInShape } from "./shapeMask.js";
import { buildSmoothSolidMeshArrays } from "./solidGeometryBuilder.js";

export function analyzeColorPrintData(imgEl, state) {
  const size = 160;
  const workCanvas = document.createElement("canvas");
  workCanvas.width = size;
  workCanvas.height = size;
  const ctx = workCanvas.getContext("2d", { willReadFrequently: true });

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, size, size);

  const pad = Math.max(2, Math.min(size * 0.35, Number(state.innerMarginPx) || 0));
  const innerX = pad;
  const innerY = pad;
  const innerW = Math.max(8, size - pad * 2);
  const innerH = Math.max(8, size - pad * 2);

  const zoom = Math.max(0.5, Math.min(3.0, (Number(state.zoomPct) || 100) / 100));
  const panX = ((Number(state.offsetXPct) || 0) / 100) * innerW;
  const panY = ((Number(state.offsetYPct) || 0) / 100) * innerH;

  const iw = imgEl?.naturalWidth || imgEl?.width || 1;
  const ih = imgEl?.naturalHeight || imgEl?.height || 1;
  const scale = Math.min(innerW / iw, innerH / ih) * zoom;
  const dw = iw * scale;
  const dh = ih * scale;
  const dx = innerX + (innerW - dw) / 2 + panX;
  const dy = innerY + (innerH - dh) / 2 + panY;

  ctx.save();
  if (imgEl) {
    if (state.flipHorizontal) {
      ctx.translate(size, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(imgEl, size - dx - dw, dy, dw, dh);
    } else {
      ctx.drawImage(imgEl, dx, dy, dw, dh);
    }
  }
  ctx.restore();

  const imgData = ctx.getImageData(0, 0, size, size);
  const data = imgData.data;

  const cx = innerX + innerW / 2;
  const cy = innerY + innerH / 2;
  const rx = Math.max(1, innerW / 2);
  const ry = Math.max(1, innerH / 2);
  const shapeId = state.shapeId || "circle";

  const buckets = new Map();
  let insideCount = 0;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x - cx) / rx;
      const ny = (y - cy) / ry;
      const inside = isPointInShape(shapeId, nx, ny);
      const p = (y * size + x) * 4;

      if (!inside) {
        data[p] = 255;
        data[p + 1] = 255;
        data[p + 2] = 255;
        data[p + 3] = 255;
        continue;
      }

      insideCount++;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];

      const qr = Math.min(255, Math.round(r / 32) * 32);
      const qg = Math.min(255, Math.round(g / 32) * 32);
      const qb = Math.min(255, Math.round(b / 32) * 32);
      const key = `${qr},${qg},${qb}`;
      buckets.set(key, (buckets.get(key) || 0) + 1);
    }
  }

  ctx.putImageData(imgData, 0, 0);
  const colorImageDataUrl = workCanvas.toDataURL("image/png");

  // Tükrözött hátoldali kép a kétoldalas / hátoldali színes nyomtatáshoz
  const mirrorCanvas = document.createElement("canvas");
  mirrorCanvas.width = size;
  mirrorCanvas.height = size;
  const mctx = mirrorCanvas.getContext("2d");
  mctx.translate(size, 0);
  mctx.scale(-1, 1);
  mctx.drawImage(workCanvas, 0, 0);
  const mirroredColorDataUrl = mirrorCanvas.toDataURL("image/png");

  const sortedEntries = Array.from(buckets.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  const imageColors = sortedEntries.map(([rgb, count]) => {
    const [r, g, b] = rgb.split(",").map(Number);
    const hex =
      "#" +
      [r, g, b]
        .map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, "0"))
        .join("")
        .toUpperCase();
    const pct = insideCount > 0 ? Math.round((count / insideCount) * 100) : 0;
    return { r, g, b, hex, pct };
  });

  const filaments =
    state.mode === "lithophane"
      ? [
          { key: "fil.white", hex: "#F8FAFC", rgb: [248, 250, 252] },
          { key: "fil.cyan", hex: "#00AEEF", rgb: [0, 174, 239] },
          { key: "fil.magenta", hex: "#EC008C", rgb: [236, 0, 140] },
          { key: "fil.yellow", hex: "#FFF200", rgb: [255, 242, 0] }
        ]
      : [
          { key: "fil.white", hex: "#F8FAFC", rgb: [248, 250, 252] },
          { key: "fil.black", hex: "#1E293B", rgb: [30, 41, 59] },
          { key: "fil.cyan", hex: "#00AEEF", rgb: [0, 174, 239] },
          { key: "fil.magenta", hex: "#EC008C", rgb: [236, 0, 140] },
          { key: "fil.yellow", hex: "#FFF200", rgb: [255, 242, 0] }
        ];

  return {
    colorImageDataUrl,
    mirroredColorDataUrl,
    filaments,
    imageColors
  };
}

export function downloadDataUrlImage(dataUrl, filename) {
  if (!dataUrl) return;
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function printDataUrlImage(dataUrl, title = "Color Print") {
  if (!dataUrl) return;
  const win = window.open("", "_blank", "noopener,noreferrer");
  if (!win) return;
  win.document.write(`
    <!DOCTYPE html>
    <html>
      <head><title>${escapeXml(title)}</title></head>
      <body style="margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#fff;">
        <img src="${dataUrl}" alt="${escapeXml(title)}" style="max-width:100%;max-height:100vh;object-fit:contain;" onload="window.print();window.close();" />
      </body>
    </html>
  `);
  win.document.close();
}

function buildBinarySTLArrayBuffer(positions, indices) {
  const triCount = Math.floor(indices.length / 3);
  const bufLen = 84 + triCount * 50;
  const buffer = new ArrayBuffer(bufLen);
  const view = new DataView(buffer);
  view.setUint32(80, triCount, true);

  let offset = 84;
  for (let i = 0; i < indices.length; i += 3) {
    const i0 = indices[i] * 3;
    const i1 = indices[i + 1] * 3;
    const i2 = indices[i + 2] * 3;

    const ax = positions[i0], ay = positions[i0 + 1], az = positions[i0 + 2];
    const bx = positions[i1], by = positions[i1 + 1], bz = positions[i1 + 2];
    const cx = positions[i2], cy = positions[i2 + 1], cz = positions[i2 + 2];

    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;

    const vals = [nx, ny, nz, ax, ay, az, bx, by, bz, cx, cy, cz];
    for (let k = 0; k < vals.length; k++) {
      view.setFloat32(offset, vals[k], true);
      offset += 4;
    }
    view.setUint16(offset, 0, true);
    offset += 2;
  }
  return buffer;
}

function build3MFModelXml(positions, indices, paletteColors) {
  const safePalette =
    paletteColors && paletteColors.length > 0
      ? paletteColors
      : [{ name: "White", hex: "#F8FAFC" }];

  const baseMaterialsXml = safePalette
    .map((c, idx) => {
      const cleanHex = (c.hex || "#F8FAFC").replace("#", "").slice(0, 6).padEnd(6, "F");
      return `      <base name="${escapeXml(c.name || `Color_${idx + 1}`)}" displaycolor="#${cleanHex}FF"/>`;
    })
    .join("\n");

  const vertLines = [];
  for (let i = 0; i < positions.length; i += 3) {
    vertLines.push(
      `          <vertex x="${positions[i].toFixed(4)}" y="${positions[i + 1].toFixed(4)}" z="${positions[i + 2].toFixed(4)}"/>`
    );
  }

  const triLines = [];
  const matCount = safePalette.length;
  for (let i = 0, tIdx = 0; i < indices.length; i += 3, tIdx++) {
    const pIdx = tIdx % matCount;
    triLines.push(
      `          <triangle v1="${indices[i]}" v2="${indices[i + 1]}" v3="${indices[i + 2]}" pid="1" p1="${pIdx}"/>`
    );
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">
  <resources>
    <basematerials id="1">
${baseMaterialsXml}
    </basematerials>
    <object id="2" type="model">
      <mesh>
        <vertices>
${vertLines.join("\n")}
        </vertices>
        <triangles>
${triLines.join("\n")}
        </triangles>
      </mesh>
    </object>
  </resources>
  <build>
    <item objectid="2"/>
  </build>
</model>`;
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

// CRC-32 tábla és szabványos ZIP (.3mf) csomagoló külső függőség nélkül
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32Bytes(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function createStoredZipBuffer(entries) {
  const encoder = new TextEncoder();
  const prepared = entries.map((entry) => {
    const nameBytes = encoder.encode(entry.name);
    const dataBytes =
      entry.data instanceof Uint8Array
        ? entry.data
        : entry.data instanceof ArrayBuffer
        ? new Uint8Array(entry.data)
        : encoder.encode(String(entry.data));
    const crc = crc32Bytes(dataBytes);
    return { nameBytes, dataBytes, crc };
  });

  let totalLocalSize = 0;
  let totalCentralSize = 0;
  for (const item of prepared) {
    totalLocalSize += 30 + item.nameBytes.length + item.dataBytes.length;
    totalCentralSize += 46 + item.nameBytes.length;
  }

  const out = new Uint8Array(totalLocalSize + totalCentralSize + 22);
  const view = new DataView(out.buffer);

  let localOffset = 0;
  const centralRecords = [];

  for (const item of prepared) {
    const { nameBytes, dataBytes, crc } = item;
    view.setUint32(localOffset, 0x04034b50, true);
    view.setUint16(localOffset + 4, 20, true);
    view.setUint16(localOffset + 6, 0x0800, true); // UTF-8
    view.setUint16(localOffset + 8, 0, true); // STORE (0)
    view.setUint16(localOffset + 10, 0, true);
    view.setUint16(localOffset + 12, 0, true);
    view.setUint32(localOffset + 14, crc, true);
    view.setUint32(localOffset + 18, dataBytes.length, true);
    view.setUint32(localOffset + 22, dataBytes.length, true);
    view.setUint16(localOffset + 26, nameBytes.length, true);
    view.setUint16(localOffset + 28, 0, true);

    out.set(nameBytes, localOffset + 30);
    out.set(dataBytes, localOffset + 30 + nameBytes.length);

    centralRecords.push({ nameBytes, dataBytes, crc, headerOffset: localOffset });
    localOffset += 30 + nameBytes.length + dataBytes.length;
  }

  const centralStart = localOffset;
  let ptr = centralStart;

  for (const rec of centralRecords) {
    view.setUint32(ptr, 0x02014b50, true);
    view.setUint16(ptr + 4, 20, true);
    view.setUint16(ptr + 6, 20, true);
    view.setUint16(ptr + 8, 0x0800, true);
    view.setUint16(ptr + 10, 0, true);
    view.setUint16(ptr + 12, 0, true);
    view.setUint16(ptr + 14, 0, true);
    view.setUint32(ptr + 16, rec.crc, true);
    view.setUint32(ptr + 20, rec.dataBytes.length, true);
    view.setUint32(ptr + 24, rec.dataBytes.length, true);
    view.setUint16(ptr + 28, rec.nameBytes.length, true);
    view.setUint16(ptr + 30, 0, true);
    view.setUint16(ptr + 32, 0, true);
    view.setUint16(ptr + 34, 0, true);
    view.setUint16(ptr + 36, 0, true);
    view.setUint32(ptr + 38, 0, true);
    view.setUint32(ptr + 42, rec.headerOffset, true);

    out.set(rec.nameBytes, ptr + 46);
    ptr += 46 + rec.nameBytes.length;
  }

  const centralSize = ptr - centralStart;
  view.setUint32(ptr, 0x06054b50, true);
  view.setUint16(ptr + 4, 0, true);
  view.setUint16(ptr + 6, 0, true);
  view.setUint16(ptr + 8, centralRecords.length, true);
  view.setUint16(ptr + 10, centralRecords.length, true);
  view.setUint32(ptr + 12, centralSize, true);
  view.setUint32(ptr + 16, centralStart, true);
  view.setUint16(ptr + 20, 0, true);

  return out.buffer;
}

export function exportColorModelTo3MF(modelData, paletteInfo, filename = "model_color.3mf") {
  if (!modelData) return;

  const { positions, indices } = buildSmoothSolidMeshArrays(modelData);
  const stlBuffer = buildBinarySTLArrayBuffer(positions, indices);

  const combinedPalette = [
    ...(paletteInfo?.filaments || []).map((f, i) => ({
      name: f.label || f.key || `Filament_${i + 1}`,
      hex: f.hex,
      type: "filament"
    })),
    ...(paletteInfo?.imageColors || []).map((c, i) => ({
      name: `ImageColor_${i + 1}_${c.hex}`,
      hex: c.hex,
      pct: c.pct,
      type: "image"
    }))
  ];

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>
  <Default Extension="stl" ContentType="application/vnd.ms-pki.stl"/>
  <Default Extension="json" ContentType="application/json"/>
  <Default Extension="txt" ContentType="text/plain"/>
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/reltype/3dmodel"/>
</Relationships>`;

  const modelXml = build3MFModelXml(positions, indices, combinedPalette);

  const paletteJson = JSON.stringify(
    {
      mode: modelData.mode,
      shapeId: modelData.shapeId,
      dimensionsMm: { width: modelData.widthMm, height: modelData.heightMm },
      filaments: combinedPalette.filter((x) => x.type === "filament"),
      imageColors: combinedPalette.filter((x) => x.type === "image")
    },
    null,
    2
  );

  const paletteTxt = [
    `Mode: ${modelData.mode}`,
    `Shape: ${modelData.shapeId}`,
    `Size: ${Math.round(modelData.widthMm)}x${Math.round(modelData.heightMm)} mm`,
    "",
    "Required / Recommended Colors & Filaments:",
    ...combinedPalette.map(
      (c) => `- ${c.name}: ${c.hex}${typeof c.pct === "number" ? ` (${c.pct}%)` : ""}`
    )
  ].join("\n");

  const zipBuf = createStoredZipBuffer([
    { name: "[Content_Types].xml", data: contentTypesXml },
    { name: "_rels/.rels", data: relsXml },
    { name: "3D/3dmodel.model", data: modelXml },
    { name: "Metadata/model.stl", data: stlBuffer },
    { name: "Metadata/color_palette.json", data: paletteJson },
    { name: "Metadata/color_palette.txt", data: paletteTxt }
  ]);

  const blob = new Blob([zipBuf], { type: "application/vnd.ms-package.3dmanufacturing-3dmodel+xml" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
