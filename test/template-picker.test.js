const test = require("node:test");
const assert = require("node:assert/strict");
const picker = require("../landflow/template-picker");

const PURCHASE = /purchase.*(agreement|contract)/i;
const SAME = "2026-12-01T12:00:00.000Z";

function card(name, createdAt, extra) {
  return Object.assign({
    cat_id: "template",
    name: name,
    created_at: createdAt,
  }, extra || {});
}

test("a later created_at wins even when the older card is first and has a higher rev", () => {
  const older = card("Purchase_Agreement_rev9.docx", "2026-11-01T00:00:00.000Z");
  const newer = card("Purchase_Contract_rev1.docx", "2026-12-01T00:00:00.000Z");
  assert.equal(picker.selectNewestTemplate([older, newer], PURCHASE).name, newer.name);
  assert.equal(picker.selectNewestTemplate([newer, older], PURCHASE).name, newer.name);
});

test("the same created_at ranks rev2.2 above rev2.1 above rev2 above rev1", () => {
  const names = ["rev1", "rev2", "rev2.1", "rev2.2"].map(function (rev) {
    return "Purchase_Agreement_" + rev + ".docx";
  });
  const files = names.map(function (name) { return card(name, SAME); });
  assert.equal(picker.selectNewestTemplate(files, PURCHASE).name, "Purchase_Agreement_rev2.2.docx");
  assert.equal(
    picker.selectNewestTemplate(files.slice().reverse(), PURCHASE).name,
    "Purchase_Agreement_rev2.2.docx"
  );
});

test("rev10 ranks above rev9 when created_at matches", () => {
  const picked = picker.selectNewestTemplate([
    card("Purchase_Agreement_rev9.docx", SAME),
    card("Purchase_Agreement_rev10.docx", SAME),
  ], PURCHASE);
  assert.equal(picked.name, "Purchase_Agreement_rev10.docx");
});

test("a newer created_at beats a higher rev", () => {
  const picked = picker.selectNewestTemplate([
    card("Purchase_Agreement_rev2.docx", "2026-12-01T16:00:00.000Z"),
    card("Purchase_Agreement_rev1.docx", "2026-12-01T18:00:00.000Z"),
  ], PURCHASE);
  assert.equal(picked.name, "Purchase_Agreement_rev1.docx");
});

test("a missing or unreadable created_at loses to any real timestamp", () => {
  const dated = card("Purchase_Agreement.docx", "2026-12-01T00:00:00.000Z");
  const undated = card("Purchase_Agreement_rev9.docx", "");
  const garbage = card("Purchase_Contract_rev9.docx", "not-a-date");
  assert.equal(picker.selectNewestTemplate([undated, dated], PURCHASE).name, dated.name);
  assert.equal(picker.selectNewestTemplate([garbage, dated], PURCHASE).name, dated.name);
  delete undated.created_at;
  assert.equal(picker.selectNewestTemplate([undated, dated], PURCHASE).name, dated.name);
});

test("two missing timestamps fall through to the rev tie-break", () => {
  const picked = picker.selectNewestTemplate([
    card("Purchase_Agreement_rev1.docx", ""),
    card("Purchase_Contract_rev2.docx", null),
  ], PURCHASE);
  assert.equal(picked.name, "Purchase_Contract_rev2.docx");
});

test("a full tie keeps the earlier card", () => {
  const first = card("Purchase_Agreement.docx", SAME, { id: "first" });
  const second = card("Purchase_Contract.docx", SAME, { id: "second" });
  assert.equal(picker.selectNewestTemplate([first, second], PURCHASE).id, "first");
  assert.equal(picker.selectNewestTemplate([second, first], PURCHASE).id, "second");
});

test("updated_at is used when created_at would pick the other card", () => {
  const picked = picker.selectNewestTemplate([
    card("Purchase_Agreement_old.docx", "2026-12-02T00:00:00.000Z", { updated_at: "2026-12-01T00:00:00.000Z" }),
    card("Purchase_Agreement_new.docx", "2026-12-01T00:00:00.000Z", { updated_at: "2026-12-03T00:00:00.000Z" }),
  ], PURCHASE);
  assert.equal(picked.name, "Purchase_Agreement_new.docx");
});

test("only template cards whose names match are eligible", () => {
  const picked = picker.selectNewestTemplate([
    card("Assignment_of_DOT_rev9.docx", "2026-12-03T00:00:00.000Z"),
    { cat_id: "generated", name: "Purchase_Agreement_rev9.docx", created_at: "2026-12-03T00:00:00.000Z" },
    card("Warranty_Deed_rev9.docx", "2026-12-03T00:00:00.000Z"),
    card("Purchase_Agreement_rev1.docx", "2026-12-01T00:00:00.000Z"),
  ], PURCHASE);
  assert.equal(picked.name, "Purchase_Agreement_rev1.docx");
  assert.equal(picker.selectNewestTemplate([], PURCHASE), null);
  assert.equal(picker.selectNewestTemplate(null, PURCHASE), null);
});

test("revision words and separators rank the same way", () => {
  const picked = picker.selectNewestTemplate([
    card("Purchase Agreement revision 2.docx", SAME),
    card("Purchase-Contract-rev2.1.docx", SAME),
  ], PURCHASE);
  assert.equal(picked.name, "Purchase-Contract-rev2.1.docx");
});
