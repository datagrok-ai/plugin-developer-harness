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
  brokenImages: [], emptyIcons: [], hardCodedColors: []};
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
  if (hasText && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) &&
      ['hidden', 'clip'].includes(s.overflowX)) {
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
  findings: Object.fromEntries(Object.entries(found).map(([k, v]) => [k, {count: v.length, first: v.slice(0, max)}])),
};
