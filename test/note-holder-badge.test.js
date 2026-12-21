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
  assert.equal((html.match(/Held by Hickory Street/g) || []).length, 2);
  assert.equal(html.includes('title="Note sold — outside lender assigned"'), true);
  assert.equal(html.includes('title="Held in-house by Hickory Street Finance"'), true);
  assert.equal(html.includes("(l.nb_email && l.nb_email.trim())"), false);
  assert.match(html, /if \(l\.investor\) return '<span class="badge badge-assigned">Assigned<\/span>';/);
  assert.match(html, /label:'Missing Assignment Documents'/);
  assert.match(html, /id="f-sold"/);
});
