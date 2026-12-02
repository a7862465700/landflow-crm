const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const dup = require("../landflow/payment-duplicate");

const html = fs.readFileSync(path.join(__dirname, "../landflow/index.html"), "utf8");

function row(overrides) {
  return Object.assign({
    loan_id: "loan-1",
    date: "2026-12-02",
    amount: 218.65,
    source: "landflow",
  }, overrides || {});
}

test("a first payment this month is inserted", () => {
  assert.equal(dup.decide([], row(), Date.now()).action, "insert");
});

test("a LandFlow partial of the same amount asks instead of skipping the remainder", () => {
  const decision = dup.decide([
    row({ source: "landflow", date: "2026-12-01", amount: 218.65, created_at: "2026-12-01T15:00:00.000Z" }),
  ], row({ date: "2026-12-02", amount: 218.65 }), Date.parse("2026-12-02T16:00:00.000Z"));
  assert.equal(decision.action, "confirm");
  assert.equal(decision.match.sourceLabel, "LandFlow");
  assert.equal(
    dup.confirmMessage(decision.match),
    "A $218.65 payment was already posted this month on Dec 1, 2026 from LandFlow. Post another?"
  );
});

test("a Hickory payment of the same amount asks and names Hickory", () => {
  const decision = dup.decide([
    row({
      source: "hsf-admin",
      date: "2026-12-01",
      amount: 333.83,
      created_at: "2026-12-01T12:00:00.000Z",
    }),
  ], row({ date: "2026-12-02", amount: 333.83 }), Date.parse("2026-12-02T18:00:00.000Z"));
  assert.equal(decision.action, "confirm");
  assert.equal(decision.match.sourceLabel, "Hickory");
  assert.match(dup.confirmMessage(decision.match), /from Hickory\. Post another\?$/);
});

test("the same loan, amount, date, and source inside 15 seconds is a retry and is skipped", () => {
  const now = Date.parse("2026-12-02T18:00:10.000Z");
  const decision = dup.decide([
    row({ source: "landflow", date: "2026-12-02", amount: 218.65, created_at: "2026-12-02T18:00:00.000Z" }),
  ], row(), now);
  assert.equal(decision.action, "skip");
  assert.equal(dup.RETRY_MS, 15000);
});

test("the same source outside the retry window still asks", () => {
  const decision = dup.decide([
    row({ source: "landflow", date: "2026-12-02", amount: 218.65, created_at: "2026-12-02T17:00:00.000Z" }),
  ], row(), Date.parse("2026-12-02T18:00:00.000Z"));
  assert.equal(decision.action, "confirm");
});

test("a different amount in the same month is not a duplicate", () => {
  const decision = dup.decide([
    row({ amount: 100, date: "2026-12-01", source: "landflow" }),
  ], row({ amount: 218.65 }), Date.now());
  assert.equal(decision.action, "insert");
});

test("the page uses the confirm and no longer skips every same-month amount", () => {
  assert.match(html, /<script src="payment-duplicate\.js"><\/script>/);
  assert.match(html, /id="duplicatePaymentModal"/);
  assert.match(html, /PaymentDuplicate\.decide/);
  assert.match(html, /PaymentDuplicate\.confirmMessage/);
  assert.equal(html.includes("skipped to avoid a duplicate"), false);
});
