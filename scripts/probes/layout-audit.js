// Measures the layout of a piece of UI on the stand: what is cut off, overflows, overlaps, is too small to use, or
// does not load. Run it after the probe that opens your UI (or put both in one file), then look at the screenshot.
// arg: JSON {"selector": "<CSS selector of your UI's root>", "max": 30}
//   node scripts/stand-eval.mjs <alias> my-probe-then-audit.js --shot ui.png
// Each finding names the element (tag, classes, text) and its box. An empty list does not mean it looks right:
// it means nothing measurable is broken. Read the screenshot too.
const opts = typeof arg === 'string' && arg.trim().startsWith('{') ? JSON.parse(arg) : {selector: arg};
const root = document.querySelector(opts.selector ?? 'body');
if (!root)
  throw new Error(`nothing matches ${opts.selector}`);
const max = opts.max ?? 30;
const visible = (el) => {
  const r = el.getBoundingClientRect();
  const s = getComputedStyle(el);
  return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0;
};
const describe = (el) => {
  const r = el.getBoundingClientRect();
  return {el: `${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ?
    '.' + el.className.trim().split(/\s+/).slice(0, 3).join('.') : ''}`,
    text: (el.innerText ?? el.textContent ?? '').trim().slice(0, 40) || undefined,
    box: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]};
};
const all = [root, ...root.querySelectorAll('*')].filter(visible);
const rootBox = root.getBoundingClientRect();
const found = {cutOffText: [], ellipsized: [], clippedByContainer: [], outsideRoot: [], overlappingSiblings: [], tooSmallToClick: [],
  brokenImages: [], emptyIcons: [], hardCodedColors: [], drawingAtEdge: [], squeezedDrawing: [],
  drawingLargerThanScroller: [], mostlyEmpty: []};
// the box an element can be seen in: the viewport, cut by every ancestor (above the root too) that does not show its
// overflow. Sideways, a scroller counts too: text the user must scroll a panel sideways to read is cut off for them
// (a context panel scrolls); up and down, only hidden or clip do.
function visibleBox(el) {
  let box = {left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight};
  for (let a = el.parentElement; a; a = a.parentElement) {
    const st = getComputedStyle(a);
    const r = a.getBoundingClientRect();
    if (st.overflowX !== 'visible')
      box = {...box, left: Math.max(box.left, r.left), right: Math.min(box.right, r.right)};
    if (['hidden', 'clip'].includes(st.overflowY))
      box = {...box, top: Math.max(box.top, r.top), bottom: Math.min(box.bottom, r.bottom)};
  }
  return box;
}
const rootVisible = visibleBox(root);
const rootRect = root.getBoundingClientRect();
if (rootRect.right > rootVisible.right + 1 || rootRect.left < rootVisible.left - 1)
  found.clippedByContainer.push({...describe(root), visibleWidth: Math.round(rootVisible.right - rootVisible.left),
    note: 'the root is wider than the panel or view it is in: its right part is not seen'});

for (const el of all) {
  const s = getComputedStyle(el);
  const r = el.getBoundingClientRect();
  // text clipped by its own box without a tooltip to read it
  const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  const cutX = el.scrollWidth > el.clientWidth + 1 && ['hidden', 'clip'].includes(s.overflowX);
  const cutY = el.scrollHeight > el.clientHeight + 2 && ['hidden', 'clip'].includes(s.overflowY);
  if (hasText && (cutX || cutY)) {
    // an ellipsis is truncation on purpose: it needs a way to read the whole text (a title or a u2 tooltip)
    if (s.textOverflow === 'ellipsis')
      found.ellipsized.push({...describe(el), note: 'ends in an ellipsis: check that hovering shows the whole text'});
    else if (!el.title)
      found.cutOffText.push(describe(el));
  }
  // text that runs past what the user can see (a narrow panel, a scroller), whatever box it is in
  if (hasText) {
    const vb = visibleBox(el);
    if (r.right > vb.right + 1 && r.left < vb.right) {
      // the ancestor that cuts it: one ending its text in an ellipsis truncates on purpose
      let cutter = el.parentElement;
      while (cutter && !(getComputedStyle(cutter).overflowX !== 'visible' &&
          cutter.getBoundingClientRect().right < r.right - 1))
        cutter = cutter.parentElement;
      if (cutter && getComputedStyle(cutter).textOverflow === 'ellipsis')
        found.ellipsized.push({...describe(cutter), note: 'ends in an ellipsis: check that hovering shows the whole text'});
      else
        found.clippedByContainer.push({...describe(el), hiddenPx: Math.round(r.right - vb.right)});
    }
    if (r.bottom > vb.bottom + 1 && r.top < vb.bottom)
      found.clippedByContainer.push({...describe(el), hiddenPxBelow: Math.round(r.bottom - vb.bottom),
        note: 'the lines run out of the bottom of a box that hides its overflow: they are cut through'});
  }
  // sticking out of the UI's root (and not inside a scroller that clips it)
  if (el !== root && (r.right > rootBox.right + 1 || r.bottom > rootBox.bottom + 1 || r.left < rootBox.left - 1) &&
      !el.closest('[style*="overflow"], .d4-virtual-scroll') && getComputedStyle(root).overflow === 'visible')
    found.outsideRoot.push(describe(el));
  // clickable but smaller than 16 px
  if ((el.onclick || ['button', 'a', 'input', 'select'].includes(el.tagName.toLowerCase()) ||
      s.cursor === 'pointer') && (r.width < 16 || r.height < 16))
    found.tooSmallToClick.push(describe(el));
  if (el.tagName === 'IMG' && (!el.complete || el.naturalWidth === 0))
    found.brokenImages.push({...describe(el), src: el.src.slice(0, 120)});
  // icon fonts and svg icons that drew nothing
  if (/\b(fa|fas|far|fal|grok-icon|svg-icon)\b/.test(String(el.className)) && r.width < 2)
    found.emptyIcons.push(describe(el));
  // inline colours instead of the platform's design tokens
  const inline = el.getAttribute('style') ?? '';
  if (/(^|;)\s*(color|background(-color)?|border(-color)?)\s*:\s*(#|rgb)/i.test(inline))
    found.hardCodedColors.push({...describe(el), style: inline.slice(0, 100)});
}
// boxes that are mostly empty: big, with content (text, pictures) covering a small part of them. A card stretched to
// the viewer, or a part given far more room than its drawing needs.
const contentArea = (el) => {
  let area = 0;
  for (const c of el.querySelectorAll('canvas, img, svg, input, button')) {
    const b = c.getBoundingClientRect();
    area += b.width * b.height;
  }
  const range = document.createRange();
  for (const n of [...el.querySelectorAll('*')].flatMap((e) => [...e.childNodes]).filter((n) => n.nodeType === 3 &&
      n.textContent.trim()).slice(0, 200)) {
    range.selectNodeContents(n);
    const b = range.getBoundingClientRect();
    area += b.width * b.height;
  }
  return area;
};
for (const el of all.filter((e) => e !== root && e.children.length > 0)) {
  const r = el.getBoundingClientRect();
  if (r.width * r.height < 60000 || all.some((o) => o !== el && el.contains(o) && o.children.length > 0 &&
      o.getBoundingClientRect().width * o.getBoundingClientRect().height > 0.9 * r.width * r.height))
    continue; // small, or a wrapper of one box that is checked itself
  const share = contentArea(el) / (r.width * r.height);
  if (share < 0.25)
    found.mostlyEmpty.push({...describe(el), contentShare: Math.round(share * 100) / 100,
      note: 'content covers a small part of this box: size it to its content, or put more in view'});
}
// siblings whose boxes overlap (a common sign of absolute positioning gone wrong)
for (const el of all) {
  const kids = [...el.children].filter(visible).filter((k) => getComputedStyle(k).position !== 'absolute');
  for (let i = 0; i < kids.length; i++)
    for (let j = i + 1; j < kids.length; j++) {
      const a = kids[i].getBoundingClientRect();
      const b = kids[j].getBoundingClientRect();
      const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (w > 2 && h > 2)
        found.overlappingSiblings.push({a: describe(kids[i]), b: describe(kids[j]), overlap: [Math.round(w), Math.round(h)]});
    }
}
// drawings: the margin around what each canvas drew, and ink touching an edge, which is often a drawing cut off by
// a box smaller than the renderer assumed (a molecule, a ring, a second chain, an axis). A line along the whole edge
// is a border or grid line and is not counted. The layout checks above cannot see inside a canvas.
const canvases = [];
for (const c of all.filter((el) => el.tagName === 'CANVAS').slice(0, 60)) {
  const w = c.width, h = c.height;
  if (w < 4 || h < 4 || w * h > 8e6)
    continue;
  let px;
  try {
    const copy = document.createElement('canvas');
    copy.width = w; copy.height = h;
    const g = copy.getContext('2d', {willReadFrequently: true});
    g.drawImage(c, 0, 0);
    px = g.getImageData(0, 0, w, h).data;
  } catch (e) {
    continue; // a canvas with pictures from another origin cannot be read
  }
  const at = (x, y) => (y * w + x) * 4;
  // the background: the commonest colour along the edges
  const counts = new Map();
  const edge = [];
  for (let x = 0; x < w; x++) edge.push(at(x, 0), at(x, h - 1));
  for (let y = 0; y < h; y++) edge.push(at(0, y), at(w - 1, y));
  for (const i of edge) {
    const k = (px[i] << 24 | px[i + 1] << 16 | px[i + 2] << 8 | px[i + 3]) >>> 0;
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const bg = [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
  const bgc = [bg >>> 24, bg >>> 16 & 255, bg >>> 8 & 255, bg & 255];
  const ink = (x, y) => {
    const i = at(x, y);
    return Math.abs(px[i] - bgc[0]) + Math.abs(px[i + 1] - bgc[1]) + Math.abs(px[i + 2] - bgc[2]) +
      Math.abs(px[i + 3] - bgc[3]) > 60;
  };
  let left = w, right = -1, top = h, bottom = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (ink(x, y)) {
        if (x < left) left = x; if (x > right) right = x;
        if (y < top) top = y; if (y > bottom) bottom = y;
      }
  if (right < 0)
    continue; // nothing drawn
  const share = (n, f) => { let k = 0; for (let i = 0; i < n; i++) k += f(i) ? 1 : 0; return k / n; };
  const edges = {top: share(w, (x) => ink(x, 0)), bottom: share(w, (x) => ink(x, h - 1)),
    left: share(h, (y) => ink(0, y)), right: share(h, (y) => ink(w - 1, y))};
  const touches = Object.entries(edges).filter(([, f]) => f > 0.005 && f < 0.9).map(([k]) => k);
  const r = c.getBoundingClientRect();
  const sx = r.width / w, sy = r.height / h; // device pixels to CSS pixels
  const entry = {...describe(c), inkMargins: {top: Math.round(top * sy), right: Math.round((w - 1 - right) * sx),
    bottom: Math.round((h - 1 - bottom) * sy), left: Math.round(left * sx)}, touches: touches.length ? touches : undefined};
  canvases.push(entry);
  // a drawing in a box of the wrong shape: a chart 91 px wide and 548 tall, or too small to read
  if (!c.closest('[class*="scroll"], [class*="range-selector"], [class*="slider"]') &&
      ((r.height > 4 * r.width && r.width < 120) || r.width < 40 || r.height < 24))
    found.squeezedDrawing.push({...entry, note: `${Math.round(r.width)}×${Math.round(r.height)} px: ` +
      'too small or too thin to read; give it a minimum size, hide it, or lay the parts out differently'});
  // a drawing bigger than the scroller showing it: the user can never see it whole (a card wider than a narrow viewer)
  for (let a = c.parentElement; a && a !== document.body; a = a.parentElement) {
    const st = getComputedStyle(a);
    const sx = ['auto', 'scroll'].includes(st.overflowX), sy = ['auto', 'scroll'].includes(st.overflowY);
    if (!sx && !sy)
      continue;
    if ((sx && r.width > a.clientWidth + 2) || (sy && r.height > a.clientHeight + 2))
      found.drawingLargerThanScroller.push({...describe(c), scroller: describe(a).el,
        visible: [a.clientWidth, a.clientHeight], note: 'larger than the box it scrolls in: it is never seen whole'});
    break;
  }
  if (touches.length)
    found.drawingAtEdge.push({...entry, note: `ink reaches the ${touches.join(' and ')} edge: look at the screenshot for a cut drawing`});
}
const fonts = [...new Set(all.map((el) => getComputedStyle(el).fontFamily.split(',')[0].trim()))];
const platformFont = getComputedStyle(document.body).fontFamily.split(',')[0].trim();
// a root with almost nothing visible in it, and no canvas, is a blank area to the user
const drawn = all.some((el) => ['CANVAS', 'SVG', 'IMG'].includes(el.tagName.toUpperCase()));
const textLength = (root.innerText ?? '').trim().length;
return {
  root: describe(root), elements: all.length,
  looksEmpty: all.length < 5 && !drawn && textLength < 5 ?
    'the root shows almost nothing: is the content built, attached and sized?' : undefined,
  fonts: {used: fonts, platform: platformFont},
  canvases: canvases.slice(0, max),
  findings: Object.fromEntries(Object.entries(found).map(([k, v]) => [k, {count: v.length, first: v.slice(0, max)}])),
};
