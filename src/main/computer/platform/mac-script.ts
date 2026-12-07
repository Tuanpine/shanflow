// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export const MAC_OPS = String.raw`
ObjC.import('Foundation'); ObjC.import('CoreGraphics'); ObjC.import('AppKit');
ObjC.bindFunction('malloc', ['void *', ['unsigned long']]);
ObjC.bindFunction('free', ['void', ['void *']]);
ObjC.bindFunction('CGEventKeyboardSetUnicodeString', ['void', ['void *', 'unsigned long', 'void *']]);
var ws = $.NSWorkspace.sharedWorkspace;
var BUTTONS = { left: { down: 1, up: 2, drag: 6, n: 0 }, right: { down: 3, up: 4, drag: 7, n: 1 }, middle: { down: 25, up: 26, drag: 27, n: 2 } };
var RETURN = 36, TAB = 48;

// NSWorkspace refreshes its app list on the run loop, which this script otherwise never runs.
function pump() { $.NSRunLoop.currentRunLoop.runUntilDate($.NSDate.dateWithTimeIntervalSinceNow(0.01)); }

function appOf(a) {
  if (!a || a.isNil()) return null;
  var name = ObjC.unwrap(a.localizedName) || '';
  return { id: ObjC.unwrap(a.bundleIdentifier) || name, name: name, pid: Number(a.processIdentifier) };
}

function apps() {
  pump();
  return ObjC.unwrap(ws.runningApplications).filter(function (a) { return Number(a.activationPolicy) === 0; }).map(appOf);
}

function frontmost() { pump(); return appOf(ws.frontmostApplication); }

function appAt(a) {
  var list = ObjC.deepUnwrap(ObjC.castRefToObject($.CGWindowListCopyWindowInfo(1 | 16, 0))) || [];
  for (var i = 0; i < list.length; i++) {
    var w = list[i], b = w.kCGWindowBounds;
    if (!b || w.kCGWindowAlpha === 0 || w.kCGWindowLayer < 0) continue;
    if (a.x < b.X || a.y < b.Y || a.x >= b.X + b.Width || a.y >= b.Y + b.Height) continue;
    // The menu bar (layer 24) belongs to the app in front; any other Window Server window (the cursor) is looked through.
    if (w.kCGWindowOwnerName === 'Window Server') { if (w.kCGWindowLayer === 24) return frontmost(); continue; }
    return appOf($.NSRunningApplication.runningApplicationWithProcessIdentifier(w.kCGWindowOwnerPID));
  }
  return null;
}

function mouse(type, x, y, button, clicks) {
  var e = $.CGEventCreateMouseEvent(null, type, $.CGPointMake(x, y), button);
  if (clicks) $.CGEventSetIntegerValueField(e, 1, clicks);
  $.CGEventPost(0, e);
}

function move(a) { mouse(5, a.x, a.y, 0, 0); delay(0.05); }

function click(a) {
  var b = BUTTONS[a.button];
  move(a);
  for (var n = 1; n <= a.clicks; n++) {
    mouse(b.down, a.x, a.y, b.n, n); delay(0.02);
    mouse(b.up, a.x, a.y, b.n, n); delay(0.03);
  }
}

function drag(a) {
  var b = BUTTONS.left, f = a.from, t = a.to;
  move(f);
  mouse(b.down, f.x, f.y, b.n, 1); delay(0.05);
  for (var i = 1; i <= 10; i++) { mouse(b.drag, f.x + (t.x - f.x) * i / 10, f.y + (t.y - f.y) * i / 10, b.n, 0); delay(0.02); }
  mouse(b.up, t.x, t.y, b.n, 1);
}

function scroll(a) {
  move(a);
  var steps = Math.max(Math.abs(a.dx), Math.abs(a.dy));
  for (var i = 0; i < steps; i++) {
    var dy = i < Math.abs(a.dy) ? -Math.sign(a.dy) : 0, dx = i < Math.abs(a.dx) ? -Math.sign(a.dx) : 0;
    var e = $.CGEventCreateScrollWheelEvent2(null, 1, 2, dy, dx, 0);
    $.CGEventSetLocation(e, $.CGPointMake(a.x, a.y));
    $.CGEventPost(0, e); delay(0.02);
  }
}

function keyEvent(code, down, flags) {
  var e = $.CGEventCreateKeyboardEvent(null, code, down);
  $.CGEventSetFlags(e, flags);
  $.CGEventPost(0, e);
}

function key(a) {
  a.modifiers.forEach(function (m) { keyEvent(m, true, a.flags); });
  keyEvent(a.code, true, a.flags); delay(0.01); keyEvent(a.code, false, a.flags);
  a.modifiers.slice().reverse().forEach(function (m) { keyEvent(m, false, 0); });
}

function unicode(text) {
  var s = $(text), d = s.dataUsingEncoding($.NSUTF16LittleEndianStringEncoding), buf = $.malloc(d.length);
  d.getBytesLength(buf, d.length);
  [true, false].forEach(function (down) {
    var e = $.CGEventCreateKeyboardEvent(null, 0, down);
    $.CGEventSetFlags(e, 0);
    $.CGEventKeyboardSetUnicodeString(e, s.length, buf);
    $.CGEventPost(0, e);
  });
  $.free(buf);
}

function type(a) {
  a.parts.forEach(function (p) {
    if (p === '\n') key({ code: RETURN, modifiers: [], flags: 0 });
    else if (p === '\t') key({ code: TAB, modifiers: [], flags: 0 });
    else unicode(p);
    delay(0.01);
  });
}

function appPath(query) {
  var url = ws.URLForApplicationWithBundleIdentifier(query);
  if (!url.isNil()) return ObjC.unwrap(url.path);
  var path = ObjC.unwrap(ws.fullPathForApplication(query));
  if (path) return path;
  var running = apps().filter(function (x) { return x && x.name.toLowerCase() === query.toLowerCase(); })[0];
  return running ? ObjC.unwrap($.NSRunningApplication.runningApplicationWithProcessIdentifier(running.pid).bundleURL.path) : null;
}

function openApp(a) {
  var path = appPath(a.query);
  if (!path) return null;
  var id = ObjC.unwrap($.NSBundle.bundleWithPath(path).bundleIdentifier);
  if (!id || !ws.openURL($.NSURL.fileURLWithPath(path))) return null;
  for (var i = 0; i < 40; i++) {
    pump();
    var hit = ObjC.unwrap($.NSRunningApplication.runningApplicationsWithBundleIdentifier(id))[0];
    if (hit) return appOf(hit);
    delay(0.25);
  }
  return null;
}

var OPS = { apps: apps, frontmost: frontmost, appAt: appAt, click: click, move: move, drag: drag, scroll: scroll, type: type, key: key, openApp: openApp };
`

export const MAC_LOOP = String.raw`
var input = $.NSFileHandle.fileHandleWithStandardInput, output = $.NSFileHandle.fileHandleWithStandardOutput, pending = '';
function reply(obj) {
  var s = JSON.stringify(obj).replace(/[\u007f-\uffff]/g, function (c) { return '\\u' + ('000' + c.charCodeAt(0).toString(16)).slice(-4); });
  output.writeData($(s + '\n').dataUsingEncoding($.NSUTF8StringEncoding));
}
function handle(line) {
  var req;
  try { req = JSON.parse(line); } catch (e) { return; }
  try {
    var result = OPS[req.op](req.args);
    reply({ id: req.id, ok: true, result: result === undefined ? null : result });
  } catch (e) {
    reply({ id: req.id, ok: false, error: String((e && e.message) || e) });
  }
}
for (;;) {
  var data = input.availableData;
  if (Number(data.length) === 0) break;
  pending += ObjC.unwrap($.NSString.alloc.initWithDataEncoding(data, $.NSUTF8StringEncoding));
  for (var nl = pending.indexOf('\n'); nl >= 0; nl = pending.indexOf('\n')) {
    var line = pending.slice(0, nl);
    pending = pending.slice(nl + 1);
    if (line) handle(line);
  }
}
''
`

export const MAC_HELPER_SCRIPT = MAC_OPS + MAC_LOOP
