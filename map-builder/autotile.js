// X Droids Studio — 100% Real 32-Bit GBA PNG Auto-Tiling & Ground Shadows
// Zero code-drawn fillRect curbs, borders, or vector shapes: every edge, corner,
// water shoreline, and soft ground shadow is composited from real pixel-art PNGs.

export function isGrassTile(gId) {
  return gId === "grass" || gId === "grass_tuft" || gId === "grass_flower";
}

export function isPathTile(gId) {
  return gId === "cobble" || gId === "cobble_curb" || gId === "sandstone" || gId === "arena_sand";
}

export function isWaterTile(gId) {
  return gId === "water";
}

function tileAt(ground, x, y, w, h) {
  if (x < 0 || y < 0 || x >= w || y >= h) return null;
  return ground[y][x] || "grass";
}

/**
 * Composite real 32-bit GBA PNG edge & corner overlays for path-to-grass curbs
 * and natural rounded water shorelines.
 */
export function drawGroundAutoTile(ctx, tileset, ground, x, y, w, h, ts) {
  const edges = tileset && tileset.edges;
  if (!edges) return;

  const gId = ground[y][x] || "grass";
  const px = x * ts;
  const py = y * ts;

  const n = tileAt(ground, x, y - 1, w, h);
  const s = tileAt(ground, x, y + 1, w, h);
  const e = tileAt(ground, x + 1, y, w, h);
  const wT = tileAt(ground, x - 1, y, w, h);
  const nw = tileAt(ground, x - 1, y - 1, w, h);
  const ne = tileAt(ground, x + 1, y - 1, w, h);
  const sw = tileAt(ground, x - 1, y + 1, w, h);
  const se = tileAt(ground, x + 1, y + 1, w, h);

  // 1. PATH (COBBLE / SANDSTONE / ARENA SAND) BORDERING GRASS
  if (isPathTile(gId)) {
    const prefix = (gId === "sandstone" || gId === "arena_sand") ? "sand" : "cobble";
    const gN = isGrassTile(n);
    const gS = isGrassTile(s);
    const gE = isGrassTile(e);
    const gW = isGrassTile(wT);

    if (gN) ctx.drawImage(edges[`${prefix}_n`], px, py, ts, ts);
    if (gS) ctx.drawImage(edges[`${prefix}_s`], px, py, ts, ts);
    if (gW) ctx.drawImage(edges[`${prefix}_w`], px, py, ts, ts);
    if (gE) ctx.drawImage(edges[`${prefix}_e`], px, py, ts, ts);

    // Outer organic rounded grass corners
    if (gN && gW) ctx.drawImage(edges[`${prefix}_outer_nw`], px, py, ts, ts);
    if (gN && gE) ctx.drawImage(edges[`${prefix}_outer_ne`], px, py, ts, ts);
    if (gS && gW) ctx.drawImage(edges[`${prefix}_outer_sw`], px, py, ts, ts);
    if (gS && gE) ctx.drawImage(edges[`${prefix}_outer_se`], px, py, ts, ts);

    // Inner stone curb corner caps (e.g. widened plaza crossroads)
    if (!gN && !gW && isGrassTile(nw)) ctx.drawImage(edges[`${prefix}_inner_nw`], px, py, ts, ts);
    if (!gN && !gE && isGrassTile(ne)) ctx.drawImage(edges[`${prefix}_inner_ne`], px, py, ts, ts);
    if (!gS && !gW && isGrassTile(sw)) ctx.drawImage(edges[`${prefix}_inner_sw`], px, py, ts, ts);
    if (!gS && !gE && isGrassTile(se)) ctx.drawImage(edges[`${prefix}_inner_se`], px, py, ts, ts);
  }

  // 2. WATER BORDERING LAND (NATURAL ROUNDED POND SHORELINE PNGs)
  if (isWaterTile(gId)) {
    const lN = n !== null && !isWaterTile(n);
    const lS = s !== null && !isWaterTile(s);
    const lE = e !== null && !isWaterTile(e);
    const lW = wT !== null && !isWaterTile(wT);

    if (lN) ctx.drawImage(edges.water_n, px, py, ts, ts);
    if (lS) ctx.drawImage(edges.water_s, px, py, ts, ts);
    if (lW) ctx.drawImage(edges.water_w, px, py, ts, ts);
    if (lE) ctx.drawImage(edges.water_e, px, py, ts, ts);

    if (lN && lW) ctx.drawImage(edges.water_outer_nw, px, py, ts, ts);
    if (lN && lE) ctx.drawImage(edges.water_outer_ne, px, py, ts, ts);
    if (lS && lW) ctx.drawImage(edges.water_outer_sw, px, py, ts, ts);
    if (lS && lE) ctx.drawImage(edges.water_outer_se, px, py, ts, ts);

    if (!lN && !lW && nw !== null && !isWaterTile(nw)) ctx.drawImage(edges.water_inner_nw, px, py, ts, ts);
    if (!lN && !lE && ne !== null && !isWaterTile(ne)) ctx.drawImage(edges.water_inner_ne, px, py, ts, ts);
    if (!lS && !lW && sw !== null && !isWaterTile(sw)) ctx.drawImage(edges.water_inner_sw, px, py, ts, ts);
    if (!lS && !lE && se !== null && !isWaterTile(se)) ctx.drawImage(edges.water_inner_se, px, py, ts, ts);
  }
}

/**
 * Draw soft warm 32-bit GBA PNG ambient ground shadow under each object / building stamp.
 */
export function drawObjectGroundShadow(ctx, tileset, objId, x, y, meta, ts, z) {
  const edges = tileset && tileset.edges;
  if (!edges) return;
  const px = x * ts;
  const py = y * ts;
  const w = meta.w * ts;
  const h = meta.h * ts;

  if (objId === "lab_building" || objId === "town_house") {
    ctx.drawImage(edges.shadow_rect, px + 1 * z, py + h - 3 * z, w + 1 * z, 6 * z);
  } else if (objId === "arena_arch") {
    ctx.drawImage(edges.shadow_rect, px, py + h - 2.5 * z, ts + 1 * z, 4.5 * z);
    ctx.drawImage(edges.shadow_rect, px + 2 * ts - 1 * z, py + h - 2.5 * z, ts + 1 * z, 4.5 * z);
  } else if (objId === "tree" || objId === "fountain") {
    ctx.drawImage(edges.shadow_ellipse, px + w * 0.08, py + h - 6 * z, w * 0.84, 8 * z);
  } else if (objId === "bush" || objId === "sign" || objId === "lamp") {
    ctx.drawImage(edges.shadow_ellipse, px + w * 0.12, py + h - 4 * z, w * 0.76, 5 * z);
  } else if (objId === "bench" || objId === "brick_wall" || objId === "fence") {
    ctx.drawImage(edges.shadow_rect, px + 0.5 * z, py + h - 2 * z, w - 1 * z, 4 * z);
  }
}

export function drawActorGroundShadow(ctx, tileset, tileX, tileY, ts, z) {
  const edges = tileset && tileset.edges;
  if (!edges) return;
  ctx.drawImage(edges.shadow_ellipse, tileX * ts + ts * 0.14, tileY * ts + ts - 3.5 * z, ts * 0.72, 4.5 * z);
}
