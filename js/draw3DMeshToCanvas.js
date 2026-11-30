/* ============================================================================
 * FÁJL ÖSSZEFOGLALÓ (HU):
 * Tartalmazza a `draw3DMeshToCanvas` függvényt, amely a 3D hálót forgatással,
 * perspektivikus vetítéssel és mélységrendezéssel rajzolja vászonra.
 * ============================================================================ */
export function draw3DMeshToCanvas(canvas, mesh, cam, isCoinStyle = false) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  if (!mesh || !mesh.faces || !mesh.faces.length) {
    ctx.fillStyle = '#94a3b8'; ctx.font = '13px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('Tölts be képet a 3D STL mintához', w / 2, h / 2);
    return;
  }

  const cosX = Math.cos(cam.rotX), sinX = Math.sin(cam.rotX);
  const cosY = Math.cos(cam.rotY), sinY = Math.sin(cam.rotY);
  const scale = (Math.min(w, h) * 0.66 * cam.zoom) / mesh.maxDim;
  const fov = 460;

  const project = (pt) => {
    const x1 = pt[0] * cosY + pt[2] * sinY, z1 = -pt[0] * sinY + pt[2] * cosY, y1 = pt[1];
    const y2 = y1 * cosX - z1 * sinX, z2 = y1 * sinX + z1 * cosX;
    const pScale = fov / Math.max(40, fov + z2 * scale * 0.6 + 150);
    return { sx: w / 2 + x1 * scale * pScale, sy: h / 2 - y2 * scale * pScale, depth: z2 };
  };

  const projectedFaces = mesh.faces.map((f) => {
    const p = f.pts.map(project);
    return { p, avgDepth: (p[0].depth + p[1].depth + p[2].depth + p[3].depth) * 0.25, shade: f.shade, rgb: f.rgb };
  });
  projectedFaces.sort((a, b) => a.avgDepth - b.avgDepth);

  ctx.lineJoin = 'round'; ctx.lineWidth = 0.55;
  for (const f of projectedFaces) {
    ctx.beginPath(); ctx.moveTo(f.p[0].sx, f.p[0].sy);
    for (let i = 1; i < f.p.length; i++) ctx.lineTo(f.p[i].sx, f.p[i].sy);
    ctx.closePath();

    const s = Math.max(0.2, Math.min(1.22, f.shade));
    let fill;
    if (mesh.isColor && f.rgb) fill = `rgb(${Math.min(255, Math.round(f.rgb[0] * s))}, ${Math.min(255, Math.round(f.rgb[1] * s))}, ${Math.min(255, Math.round(f.rgb[2] * s))})`;
    else if (isCoinStyle) fill = `rgb(${Math.min(255, Math.round(245 * s))}, ${Math.min(255, Math.round(192 * s))}, ${Math.min(255, Math.round(92 * s))})`;
    else fill = `rgb(${Math.min(255, Math.round(165 * s + 35))}, ${Math.min(255, Math.round(215 * s + 30))}, ${Math.min(255, Math.round(255 * s))})`;

    ctx.fillStyle = fill; ctx.strokeStyle = fill; ctx.fill(); ctx.stroke();
  }
}