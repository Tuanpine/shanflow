// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export const DETAIL_ATTRIBUTES = ['data-testid', 'data-test-id', 'aria-label', 'name', 'type', 'href', 'role', 'placeholder', 'title', 'alt', 'src', 'for']

export const DETAIL_STYLES = [
  'display',
  'position',
  'flex-direction',
  'justify-content',
  'align-items',
  'width',
  'height',
  'padding',
  'margin',
  'background-color',
  'color',
  'font-size',
  'font-weight',
  'border-radius',
  'border-width',
  'border-style',
  'border-color'
]

export const READ_DETAIL = `function (secret, keys, props) {
  var el = this
  var cap = function (s, n) { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n) + '…' : s }
  var attempt = function (fn) { try { return fn() } catch (e) { return undefined } }
  var attributes = {}
  keys.forEach(function (k) { var v = el.getAttribute(k); if (v) attributes[k] = cap(v, 200) })
  var classes = (el.getAttribute('class') || '').split(/\\s+/).filter(Boolean).slice(0, 20)
  var path = []
  for (var p = el.parentElement, i = 0; p && p !== document.body && p !== document.documentElement && i < 4; p = p.parentElement, i++) {
    path.unshift(p.tagName.toLowerCase() + (p.id ? '#' + p.id : p.classList.length ? '.' + p.classList[0] : ''))
  }
  var styles = {}
  attempt(function () { var cs = getComputedStyle(el); props.forEach(function (k) { var v = cs.getPropertyValue(k); if (v) styles[k] = v }) })
  var html = secret || el.isContentEditable ? undefined : attempt(function () {
    var clone = el.cloneNode(true)
    clone.querySelectorAll('script, style, template').forEach(function (n) { n.remove() })
    ;[clone].concat(Array.prototype.slice.call(clone.querySelectorAll('*'))).forEach(function (n) {
      if (n.tagName === 'INPUT') n.removeAttribute('value')
      if (n.tagName === 'TEXTAREA') n.textContent = ''
      var ce = n.getAttribute('contenteditable')
      if (ce !== null && ce !== 'false') n.textContent = ''
    })
    return cap(clone.outerHTML, 2000)
  })
  var siblings = el.parentElement ? attempt(function () {
    return cap(Array.prototype.slice.call(el.parentElement.children, 0, 40).map(function (c) {
      var cls = (c.getAttribute('class') || '').split(/\\s+/).filter(Boolean).slice(0, 3).join(' ')
      var line = '<' + c.tagName.toLowerCase() + (c.id ? ' id="' + c.id + '"' : '') + (cls ? ' class="' + cls + '"' : '') + ' />'
      return c === el ? '<!-- PICKED --> ' + line : line
    }).join('\\n'), 2000)
  }) : undefined
  return { id: el.id || undefined, classes: classes, attributes: attributes, path: path.join(' > ') || undefined, styles: styles, html: html, siblings: siblings, component: attempt(function () { return component(el) }) }

  function named(t) { return t ? t.displayName || t.name || t.__name || '' : '' }
  function inner(t) { return t && typeof t === 'object' ? t.render || t.type || t : t }
  function local(url) {
    if (!url || /node_modules|\\/\\.vite\\/deps\\/|\\/_next\\/static\\//.test(url)) return undefined
    url = url.replace(/^webpack-internal:\\/\\/\\/(\\([^)]*\\)\\/)?/, '')
    return attempt(function () { var u = new URL(url); return u.protocol === 'file:' || u.origin === location.origin ? decodeURIComponent(u.pathname) : undefined }) || url.split('?')[0]
  }
  function stackFile(stack) {
    var lines = String(stack || '').split('\\n')
    for (var i = 0; i < lines.length; i++) {
      var m = lines[i].match(/(?:\\(|at )([^()\\s]+?)(?:\\?[^:()\\s]*)?:\\d+:\\d+\\)?\\s*$/)
      var file = m && local(m[1])
      if (file && !/react[-_]dom|jsx-dev-runtime|react\\.development/.test(file)) return file
    }
    return undefined
  }
  function react(n) {
    for (var d = 0; n && d < 15; n = n.parentElement, d++) {
      var key = Object.keys(n).find(function (k) { return k.indexOf('__reactFiber$') === 0 || k.indexOf('__reactInternalInstance$') === 0 })
      if (!key) continue
      var host = n[key]
      var src = host._debugSource
      var file = src && src.fileName ? src.fileName + (src.lineNumber ? ':' + src.lineNumber : '') : stackFile(host._debugStack && host._debugStack.stack)
      for (var f = host.return; f; f = f.return) {
        if (typeof f.type !== 'function' && !(f.type && typeof f.type === 'object')) continue
        var name = named(inner(inner(f.type))) || named(f.type)
        if (!name) continue
        var owners = []
        for (var o = f._debugOwner; o && owners.length < 5; o = o._debugOwner) { var on = named(inner(inner(o.type))); if (on) owners.push(on) }
        return { framework: 'react', name: name, file: file, owners: owners }
      }
      return undefined
    }
    return undefined
  }
  function vue(n) {
    for (var d = 0; n && d < 15; n = n.parentElement, d++) {
      var i = n.__vueParentComponent
      if (i) {
        var owners = []
        for (var o = i.parent; o && owners.length < 5; o = o.parent) { var on = named(o.type); if (on) owners.push(on) }
        return { framework: 'vue', name: named(i.type) || base(i.type.__file) || 'Anonymous', file: i.type.__file, owners: owners }
      }
      var vm = n.__vue__
      if (vm) return { framework: 'vue', name: vm.$options.name || vm.$options._componentTag || base(vm.$options.__file) || 'Anonymous', file: vm.$options.__file }
    }
    return undefined
  }
  function svelte(n) {
    for (var d = 0; n && d < 15; n = n.parentElement, d++) {
      var loc = n.__svelte_meta && n.__svelte_meta.loc
      if (loc && loc.file) return { framework: 'svelte', name: base(loc.file), file: loc.file }
    }
    return undefined
  }
  function angular(n) {
    var ng = window.ng
    var c = ng && (ng.getComponent(n) || ng.getOwningComponent(n))
    return c ? { framework: 'angular', name: c.constructor.name } : undefined
  }
  function base(file) { return file ? String(file).split('/').pop().replace(/\\.[^.]+$/, '') : '' }
  function component(n) { return attempt(function () { return react(n) }) || attempt(function () { return vue(n) }) || attempt(function () { return svelte(n) }) || attempt(function () { return angular(n) }) }
}`
