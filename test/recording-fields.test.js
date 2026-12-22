const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const fields = require("../landflow/recording-fields");

const ROOT = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(ROOT, "landflow/index.html"), "utf8");
const sql = fs.readFileSync(path.join(ROOT, "supabase-setup.sql"), "utf8");

// Same formatter the page uses for {inv_date}. Copied here so a date with a
// value can be compared, and so an empty value can be shown to differ.
function parseLocalDate(s) {
  if (s instanceof Date) return s;
  const [y, m, d] = (s || "").split(/[-T]/);
  return new Date(Number(y), Number(m) - 1, Number(d));
}
const fmtDate = (d) => d
  ? parseLocalDate(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
  : "—";

test("dates use the inv_date formatter and empty values stay blank", () => {
  const loan = {
    dot_date: "2024-06-15",
    recording_date: "2024-07-02",
    inv_date: "2024-06-15",
    orig_date: "2019-01-30",
    book_page: "12/34",
    instrument_number: "  2024-100  ",
    recording_book: " N/A ",
    recording_page: "   ",
  };
  const merged = fields.mergeFields(loan, fmtDate);
  assert.equal(merged.dot_date, fmtDate(loan.inv_date));
  assert.equal(merged.recording_date, fmtDate("2024-07-02"));
  assert.equal(merged.instrument_number, "2024-100");
  assert.equal(merged.recording_book, "N/A");
  assert.equal(merged.recording_page, "");
  assert.equal(fmtDate(""), "—");
  assert.equal(fmtDate(null), "—");
});

test("an empty dot_date stays blank even when orig_date and book_page are set", () => {
  const merged = fields.mergeFields({
    orig_date: "2020-03-01",
    book_page: "Book 9 Page 9",
    dot_date: "",
    recording_date: null,
    instrument_number: undefined,
  }, fmtDate);
  assert.deepEqual(merged, {
    dot_date: "",
    recording_date: "",
    instrument_number: "",
    recording_book: "",
    recording_page: "",
  });
});

test("text columns are trimmed and capped", () => {
  const saved = fields.columnsFromForm({
    dot_date: "",
    recording_date: " 2024-03-01 ",
    instrument_number: "  " + "1".repeat(80),
    recording_book: "  N/A  ",
    recording_page: "p".repeat(40),
  });
  assert.deepEqual(saved, {
    dot_date: null,
    recording_date: "2024-03-01",
    instrument_number: "1".repeat(fields.INSTRUMENT_MAX),
    recording_book: "N/A",
    recording_page: "p".repeat(fields.PAGE_MAX),
  });
  assert.equal(fields.INSTRUMENT_MAX, 64);
  assert.ok(fields.INSTRUMENT_MAX >= 50);
  assert.equal(fields.BOOK_MAX, 32);
  assert.equal(fields.PAGE_MAX, 32);
});

test("a long instrument number round-trips through save, load, and buildMergeData unchanged", () => {
  const instrument = "Instr. No. 2024R-012345 / Saline Co. Ref. No. 0012345";
  assert.ok(instrument.length >= 50);
  assert.ok(instrument.length <= fields.INSTRUMENT_MAX);

  const saved = fields.columnsFromForm({
    dot_date: "2024-06-15",
    recording_date: "2024-07-02",
    instrument_number: instrument,
    recording_book: "N/A",
    recording_page: "12/A",
  });
  assert.equal(saved.instrument_number, instrument);

  // The editor copies the stored column into the input with no second cap.
  assert.match(html, /getElementById\('f-instrument-number'\)\.value = l\.instrument_number\|\|''/);
  const loaded = { instrument_number: saved.instrument_number || "" };
  assert.equal(loaded.instrument_number, instrument);

  const mergeStart = html.indexOf("function buildMergeData");
  const mergeEnd = html.indexOf("async function getTemplateBytes");
  assert.ok(mergeStart > 0 && mergeEnd > mergeStart);
  const buildMergeData = new Function(
    "APP",
    "calcPayment",
    "calcRealBalance",
    "parseLocalDate",
    "firstPaymentDate",
    "fmtDate",
    "fmt",
    "fmtD",
    "fmtPhone",
    "numberToWords",
    "writtenDate",
    "RecordingFields",
    html.slice(mergeStart, mergeEnd) + "\nreturn buildMergeData;"
  )(
    { settings: {} },
    function () { return 0; },
    function () { return { balance: 0 }; },
    parseLocalDate,
    function (d) { return d; },
    fmtDate,
    function () { return ""; },
    function () { return ""; },
    function (p) { return p || ""; },
    function () { return ""; },
    function () { return ""; },
    fields
  );
  const merged = buildMergeData({
    id: "loan-1",
    loan_amount: 12500,
    rate: 10,
    term: 30,
    orig_date: "2019-01-30",
    book_page: "12/34",
    dot_date: saved.dot_date,
    recording_date: saved.recording_date,
    instrument_number: loaded.instrument_number,
    recording_book: saved.recording_book,
    recording_page: saved.recording_page,
  });
  assert.equal(merged.instrument_number, instrument);
  assert.equal(merged.recording_book, "N/A");
  assert.equal(merged.recording_page, "12/A");
});

test("the loan form labels, date inputs, and length caps match the save path", () => {
  function field(id) {
    const match = html.match(new RegExp(`<input[^>]*id="${id}"[^>]*>`));
    assert.ok(match, id);
    return match[0];
  }
  assert.match(html, /<label class="form-label">DOT Date<\/label><input class="form-input" id="f-dot-date" type="date">/);
  assert.match(html, /<label class="form-label">Recording Date<\/label><input class="form-input" id="f-recording-date" type="date">/);
  assert.match(html, /<div class="form-group form-full"><label class="form-label">Instrument Number<\/label><input class="form-input" id="f-instrument-number" maxlength="64"/);
  assert.match(html, /<label class="form-label">Book<\/label><input class="form-input" id="f-recording-book" maxlength="32"/);
  assert.match(html, /<label class="form-label">Page<\/label><input class="form-input" id="f-recording-page" maxlength="32"/);
  assert.match(field("f-dot-date"), /type="date"/);
  assert.match(field("f-recording-date"), /type="date"/);
  assert.match(field("f-instrument-number"), /maxlength="64"/);
  assert.match(field("f-recording-book"), /maxlength="32"/);
  assert.match(field("f-recording-page"), /maxlength="32"/);
  assert.match(html, /f-dot-date'\)\.value = l\.dot_date/);
  assert.match(html, /f-recording-page'\)\.value = l\.recording_page/);
  assert.match(html, /'f-dot-date','f-recording-date','f-instrument-number','f-recording-book','f-recording-page'/);
  assert.match(html, /dot_date: recording\.dot_date/);
  assert.match(html, /recording_page: recording\.recording_page/);
  assert.match(html, /RecordingFields\.columnsFromForm\(/);
  assert.match(html, /<script src="recording-fields\.js"><\/script>/);
});

test("buildMergeData supplies the five assignment-card keys through fmtDate", () => {
  const start = html.indexOf("function buildMergeData");
  const end = html.indexOf("function getTemplateBytes");
  assert.ok(start > 0 && end > start);
  const body = html.slice(start, end);
  assert.match(body, /const recording = RecordingFields\.mergeFields\(loan, fmtDate\)/);
  assert.match(body, /dot_date: recording\.dot_date/);
  assert.match(body, /recording_date: recording\.recording_date/);
  assert.match(body, /instrument_number: recording\.instrument_number/);
  assert.match(body, /recording_book: recording\.recording_book/);
  assert.match(body, /recording_page: recording\.recording_page/);
  const keys = body.slice(body.indexOf("dot_date: recording.dot_date"), body.indexOf("nb_name:"));
  assert.equal(keys.includes("orig_date"), false);
  assert.equal(keys.includes("book_page"), false);
  assert.match(html, /\{dot_date\}/);
  assert.match(html, /\{recording_date\}/);
  assert.match(html, /\{instrument_number\}/);
  assert.match(html, /\{recording_book\}/);
  assert.match(html, /\{recording_page\}/);
});

test("the migration adds only the five nullable loan columns and leaves loan policies in place", () => {
  const alters = [
    "ALTER TABLE loans ADD COLUMN IF NOT EXISTS dot_date date;",
    "ALTER TABLE loans ADD COLUMN IF NOT EXISTS recording_date date;",
    "ALTER TABLE loans ADD COLUMN IF NOT EXISTS instrument_number text;",
    "ALTER TABLE loans ADD COLUMN IF NOT EXISTS recording_book text;",
    "ALTER TABLE loans ADD COLUMN IF NOT EXISTS recording_page text;",
  ];
  for (const statement of alters) assert.equal(sql.includes(statement), true);
  const policies = [
    'create policy "Users see own loans" on loans for select using (auth.uid() = user_id);',
    'create policy "Users insert own loans" on loans for insert with check (auth.uid() = user_id);',
    'create policy "Users update own loans" on loans for update using (auth.uid() = user_id);',
    'create policy "Users delete own loans" on loans for delete using (auth.uid() = user_id);',
  ];
  for (const policy of policies) assert.equal(sql.includes(policy), true);
  assert.equal(sql.includes("alter table loans enable row level security;"), true);
  const forbidden = [
    "note_date",
    "dot_trustee_name",
    "dot_full_legal",
    "notary_",
    "titled_owner",
    "signer_title",
    "assignor_entity_type",
    "user_settings",
  ];
  for (const name of forbidden) assert.equal(sql.includes(name), false, name);
  assert.equal(html.includes("dot_trustee_name"), false);
  assert.equal(html.includes("dot_full_legal"), false);
  assert.equal(html.includes("notary_commission"), false);
});
