/* Minimal static runtime for the .dc.html design screens (renders <x-dc> templates, supports holes, sc-if, sc-for, events, state). */
(function () {
  class DCLogic {
    constructor(props) { this.props = props || {}; this._r = null; }
    setState(p) { const n = typeof p === 'function' ? p(this.state || {}) : p; this.state = Object.assign({}, this.state, n); if (this._r) this._r(); }
    forceUpdate() { if (this._r) this._r(); }
  }
  window.DCLogic = DCLogic;
  const lookup = (path, scope) => {
    path = path.trim();
    if (path === 'true') return true; if (path === 'false') return false; if (path === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(path)) return Number(path);
    return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), scope);
  };
  const WHOLE = /^\s*\{\{([^}]+)\}\}\s*$/;
  const interp = (s, scope) => s.replace(/\{\{([^}]+)\}\}/g, (_, p) => { const v = lookup(p, scope); return v == null ? '' : v; });
  function build(node, scope, out) {
    if (node.nodeType === 3) { out.appendChild(document.createTextNode(interp(node.nodeValue, scope))); return; }
    if (node.nodeType !== 1) return;
    const tag = node.localName;
    if (tag === 'helmet') return;
    if (tag === 'sc-if') { const m = WHOLE.exec(node.getAttribute('value') || ''); const v = m ? lookup(m[1], scope) : false; if (v) kids(node, scope, out); return; }
    if (tag === 'sc-for') {
      const m = WHOLE.exec(node.getAttribute('list') || ''); const list = (m && lookup(m[1], scope)) || []; const as = node.getAttribute('as') || 'item';
      list.forEach((it, i) => kids(node, Object.assign({}, scope, { [as]: it, $index: i }), out)); return;
    }
    const el = document.createElementNS(node.namespaceURI, node.localName);
    for (const a of Array.from(node.attributes)) {
      const n = a.name; if (n.startsWith('hint-')) continue;
      const m = WHOLE.exec(a.value);
      if (m) {
        const v = lookup(m[1], scope);
        if (/^on[A-Z]/.test(n)) { if (typeof v === 'function') { const ev = n.slice(2).toLowerCase(); el.addEventListener(ev, (e) => { if (ev === 'submit') e.preventDefault(); v(e); }); } continue; }
        if (n.startsWith('aria-')) { el.setAttribute(n, String(!!v)); continue; }
        if (typeof v === 'boolean') { if (v) el.setAttribute(n, ''); continue; }
        if (v == null) continue;
        el.setAttribute(n, v); if (n === 'value' && 'value' in el) el.value = v; continue;
      }
      if (/^on[A-Z]/.test(n)) continue;
      el.setAttribute(n, a.value.indexOf('{{') >= 0 ? interp(a.value, scope) : a.value);
    }
    kids(node, scope, el); out.appendChild(el);
  }
  function kids(node, scope, out) { for (const c of Array.from(node.childNodes)) build(c, scope, out); }
  function start() {
    const host = document.querySelector('x-dc'); const sc = document.querySelector('script[data-dc-script]');
    if (!host || !sc) return;
    document.querySelectorAll('x-dc helmet > *').forEach((n) => document.head.appendChild(n.cloneNode(true)));
    let props = {}; try { props = JSON.parse(sc.getAttribute('data-props') || '{}'); } catch (e) {}
    const defaults = {}; Object.keys(props).forEach((k) => { if (props[k] && 'default' in props[k]) defaults[k] = props[k].default; });
    const Comp = new Function('DCLogic', sc.textContent + '\n;return Component;')(DCLogic);
    const inst = new Comp(defaults);
    const tpl = host.cloneNode(true);
    const root = document.createElement('div'); host.style.display = 'none'; host.parentNode.insertBefore(root, host);
    const render = () => { const f = document.createDocumentFragment(); kids(tpl, inst.renderVals(), f); root.replaceChildren(f); };
    inst._r = render; render();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
