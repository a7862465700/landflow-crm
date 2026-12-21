const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const html = fs.readFileSync(path.join(__dirname, "../landflow/index.html"), "utf8");

function extractFn(name) {
  const start = html.indexOf("function " + name + "(");
  assert.notEqual(start, -1, name + " should exist in landflow/index.html");
  const brace = html.indexOf("{", start);
  let depth = 0;
  for (let i = brace; i < html.length; i++) {
    if (html[i] === "{") depth++;
    else if (html[i] === "}") {
      depth--;
      if (depth === 0) return html.slice(start, i + 1);
    }
  }
  throw new Error("unterminated " + name);
}

const isHickoryHeld = new Function(extractFn("isHickoryHeld") + "; return isHickoryHeld;")();
const isNoteSold = new Function(
  extractFn("isHickoryHeld") + "\n" + extractFn("isNoteSold") + "; return isNoteSold;"
)();
const getBadge = new Function(
  "liveLoanStatus",
  "balloonDate",
  extractFn("isHickoryHeld") + "\n" + extractFn("getBadge") + "; return getBadge;"
)(() => "current", () => null);

function assignmentFilter() {
  const match = html.match(
    /label:'Missing Assignment Documents'[\s\S]*?filter:(\(l\) =>[\s\S]*?)\s*\},/
  );
  assert.ok(match, "Missing Assignment Documents filter should exist");
  return new Function(
    "vaultFiles",
    extractFn("isHickoryHeld") + "\nreturn " + match[1] + ";"
  )([]);
}

test("Hickory-held notes with placeholder email are in-house, not sold", () => {
  const loan = {
    investor: "Hickory Street Finance LLC",
    nb_business: "Hickory Street Finance LLC",
    nb_name: "",
    nb_email: "notes@placeholder.invalid",
  };
  assert.equal(isHickoryHeld(loan), true);
  assert.equal(isNoteSold(loan), false);
});

test("outside-holder notes with empty nb_email are sold", () => {
  const loan = {
    investor: "Jane Outside LLC",
    nb_business: "Jane Outside LLC",
    nb_name: "Jane Outside",
    nb_email: "",
  };
  assert.equal(isHickoryHeld(loan), false);
  assert.equal(isNoteSold(loan), true);
});

test("outside-holder notes with nb_email are sold", () => {
  const loan = {
    investor: "Acme Notes Inc",
    nb_business: "Acme Notes Inc",
    nb_name: "Pat Buyer",
    nb_email: "pat@acmenotes.example",
  };
  assert.equal(isHickoryHeld(loan), false);
  assert.equal(isNoteSold(loan), true);
});

test("unassigned loans are neither Hickory-held nor sold", () => {
  const loan = { investor: "", nb_business: "", nb_name: "", nb_email: "" };
  assert.equal(isHickoryHeld(loan), false);
  assert.equal(isNoteSold(loan), false);
});

test("loan cards and Buyers view badge sold vs Hickory-held from holder fields", () => {
  assert.match(html, /function isHickoryHeld\(l\)/);
  assert.match(html, /function isNoteSold\(l\)/);
  assert.equal((html.match(/isNoteSold\(l\)/g) || []).length >= 2, true);
  assert.equal((html.match(/Held by Hickory Street/g) || []).length >= 3, true);
  assert.equal(html.includes('title="Note sold — outside lender assigned"'), true);
  assert.equal(html.includes('title="Held in-house by Hickory Street Finance"'), true);
  assert.equal(html.includes("(l.nb_email && l.nb_email.trim())"), false);
  assert.match(html, /id="f-sold"/);
  assert.match(
    html,
    /label:'Not Posted on Paperstac',\s+severity:'amber', type:'custom', filter:\(l\) => !l\.paperstac_posted && \(!l\.nb_email \|\| !l\.nb_email\.trim\(\)\)/
  );
});

test("getBadge shows Held by Hickory Street for Hickory-held notes, never Assigned or Sold", () => {
  const badge = getBadge({
    investor: "Hickory Street Finance LLC",
    nb_business: "Hickory Street Finance LLC",
    nb_name: "",
  });
  assert.match(badge, /Held by Hickory Street/);
  assert.equal(badge.includes("Assigned"), false);
  assert.equal(badge.includes("Sold"), false);
});

test("getBadge keeps Assigned for outside-holder notes", () => {
  const badge = getBadge({
    investor: "Jane Outside LLC",
    nb_business: "Jane Outside LLC",
    nb_name: "Jane Outside",
  });
  assert.match(badge, /Assigned/);
  assert.equal(badge.includes("Held by Hickory Street"), false);
});

test("Missing Assignment Documents excludes Hickory-held notes and still flags outside holders", () => {
  const filter = assignmentFilter();
  assert.equal(
    filter({
      id: "hickory-1",
      investor: "Hickory Street Finance LLC",
      nb_business: "Hickory Street Finance LLC",
      nb_name: "",
    }),
    false
  );
  assert.equal(
    filter({
      id: "outside-1",
      investor: "Jane Outside LLC",
      nb_business: "Jane Outside LLC",
      nb_name: "Jane Outside",
    }),
    true
  );
  assert.equal(!!filter({ id: "open-1", investor: "", nb_business: "", nb_name: "" }), false);
});
