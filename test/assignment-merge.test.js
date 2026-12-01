const test = require("node:test");
const assert = require("node:assert/strict");

const merge = require("../landflow/assignment-merge.js");

const COSL = ". Section: 21 Township: 01S Range: 18W Acreage: 0 Lot: 2 Block: 3 City: RURAL Addition: PINOCHA SD: 180";

test("effective date is a short date or blank, never a dash or Invalid Date", () => {
  assert.equal(merge.formatMergeDate(""), "");
  assert.equal(merge.formatMergeDate(null), "");
  assert.equal(merge.formatMergeDate("—"), "");
  assert.equal(merge.formatMergeDate("-"), "");
  assert.equal(merge.formatMergeDate("not-a-date"), "");
  assert.equal(merge.formatMergeDate("Invalid Date"), "");
  assert.equal(merge.formatMergeDate("2026-13-40"), "");
  assert.equal(merge.formatMergeDate("2026-02-31"), "");
  assert.equal(merge.formatMergeDate("2026-12-01"), "Dec 1, 2026");
  assert.equal(merge.formatMergeDate("  2026-12-01T00:00:00.000Z  "), "Dec 1, 2026");
});

test("principal amount is currency with cents", () => {
  assert.equal(merge.formatCurrencyCents(12345), "$12,345.00");
  assert.equal(merge.formatCurrencyCents(11550), "$11,550.00");
  assert.equal(merge.formatCurrencyCents("11550.5"), "$11,550.50");
  assert.equal(merge.formatCurrencyCents(""), "");
  assert.equal(merge.formatCurrencyCents("nope"), "");
});

test("legal description drops the leading period, a parcel-only lead-in, and Acreage: 0", () => {
  assert.equal(
    merge.cleanLegalDescription(COSL, "57479", null),
    "Section: 21 Township: 01S Range: 18W Lot: 2 Block: 3 City: RURAL Addition: PINOCHA SD: 180"
  );
  assert.equal(
    merge.cleanLegalDescription(COSL, "57479", 0),
    "Section: 21 Township: 01S Range: 18W Lot: 2 Block: 3 City: RURAL Addition: PINOCHA SD: 180"
  );
  assert.equal(
    merge.cleanLegalDescription(COSL, "57479", 0.25),
    "Section: 21 Township: 01S Range: 18W Lot: 2 Block: 3 City: RURAL Addition: PINOCHA SD: 180"
  );
  assert.equal(
    merge.cleanLegalDescription("Section: 08 Township: 01S Range: 18W Acreage: 0.27 Lot: 21", "1", 0.27),
    "Section: 08 Township: 01S Range: 18W Acreage: 0.27 Lot: 21"
  );
  const stuffed = "County of GARLAND, State of Arkansas: PARCEL 71867\n\nLot 35, Block 2, CIFUENTES Subdivision";
  assert.equal(
    merge.cleanLegalDescription(stuffed, "71867", null),
    "Lot 35, Block 2, CIFUENTES Subdivision"
  );
  assert.equal(merge.cleanLegalDescription("57479", "57479", null), "");
  assert.equal(merge.cleanLegalDescription("...  Section: 08 Acreage: Lot: 1", "1", null), "Section: 08 Lot: 1");
});

test("address splits keep ZIP+4, a 5-digit ZIP, and give up on a line with no city", () => {
  const plus4 = merge.splitPostalAddress("43260 GARFIELD RD STE 280, CLINTON TWP, MI 48038-7415");
  assert.equal(plus4.line1, "43260 GARFIELD RD STE 280");
  assert.equal(plus4.city, "CLINTON TWP");
  assert.equal(plus4.state, "MI");
  assert.equal(plus4.zip, "48038-7415");
  assert.equal(plus4.csz, "CLINTON TWP, MI 48038-7415");

  const broadway = merge.splitPostalAddress("970 W Broadway, Suite E324, Jackson, WY 83001-6402");
  assert.equal(broadway.line1, "970 W Broadway, Suite E324");
  assert.equal(broadway.city, "Jackson");
  assert.equal(broadway.state, "WY");
  assert.equal(broadway.zip, "83001-6402");
  assert.equal(broadway.csz, "Jackson, WY 83001-6402");

  const hash = merge.splitPostalAddress("970 W Broadway # E324, Jackson, WY 83001-6402");
  assert.equal(hash.line1, "970 W Broadway # E324");
  assert.equal(hash.city, "Jackson");
  assert.equal(hash.state, "WY");
  assert.equal(hash.zip, "83001-6402");

  const five = merge.splitPostalAddress("Lot 19 Halago Ln, Hot Springs Village, AR 71909");
  assert.equal(five.line1, "Lot 19 Halago Ln");
  assert.equal(five.city, "Hot Springs Village");
  assert.equal(five.state, "AR");
  assert.equal(five.zip, "71909");
  assert.equal(five.csz, "Hot Springs Village, AR 71909");

  const raw = "970 W Broadway Suite E324";
  const failed = merge.splitPostalAddress(raw);
  assert.equal(failed.line1, raw);
  assert.equal(failed.city, "");
  assert.equal(failed.state, "");
  assert.equal(failed.zip, "");
  assert.equal(failed.csz, "");

  const fields = merge.buildAssignmentFields({
    nb_address: raw,
    investor: "Paper Buyer LLC",
  }, {
    company_address: raw,
    company_name: "Hickory Street Finance LLC",
    assignor_entity_type: "a Wyoming limited liability company",
  });
  assert.equal(fields.preparer_address_line1, raw);
  assert.equal(fields.preparer_city_state, "");
  assert.equal(fields.preparer_zip, "");
  assert.equal(fields.return_to_address_line1, raw);
  assert.equal(fields.return_to_city_state, "");
  assert.equal(fields.return_to_zip, "");
  assert.equal(fields.assignee_address_line1, raw);
  assert.equal(fields.assignee_city_state, "");
  assert.equal(fields.assignee_zip, "");
  for (const name of ["assignor_name", "assignor_entity_type", "assignor_address_line1", "assignor_city_state", "assignor_zip"]) {
    assert.equal(fields[name], undefined, name);
  }
});

test("addresses split without dropping the combined line", () => {
  const company = merge.splitPostalAddress("970 W Broadway E324 Jackson Wy 83002");
  assert.equal(company.line1, "970 W Broadway E324");
  assert.equal(company.city, "Jackson");
  assert.equal(company.state, "WY");
  assert.equal(company.zip, "83002");
  assert.equal(company.csz, "Jackson, WY 83002");

  const property = merge.splitPostalAddress("Lot 19 Halago Ln, Hot Springs Village, AR, 71909");
  assert.equal(property.city, "Hot Springs Village");
  assert.equal(property.state, "AR");
  assert.equal(property.zip, "71909");
  assert.equal(property.line1, "Lot 19 Halago Ln");

  const buyer = merge.splitPostalAddress("201 RUE BEAUREGARD, STE 202, LAFAYETTE, LA 70508");
  assert.equal(buyer.line1, "201 RUE BEAUREGARD, STE 202");
  assert.equal(buyer.city, "LAFAYETTE");
  assert.equal(buyer.csz, "LAFAYETTE, LA 70508");
});

test("rev1 fields come from stored data and do not rename the borrower or the assignor", () => {
  const fields = merge.buildAssignmentFields({
    borrower: "Michael Lazar",
    buyer_company: "Terra Equity Holdings LLC",
    investor: "Paper Buyer LLC",
    nb_business: "Paper Buyer LLC",
    nb_name: "Jane Doe",
    nb_address: "201 RUE BEAUREGARD, STE 202, LAFAYETTE, LA 70508",
    parcel: "57479",
    county: "Salin",
    address: "Block 3 Lot 2 Pinocha Ln, Hot Springs Village, AR 71909",
    legal_desc: COSL,
    acreage: null,
    loan_amount: 11550,
    inv_date: null,
    orig_date: "2026-09-18",
    dot_date: "2026-07-30",
    note_date: "",
    dot_trustee_name: "",
    dot_full_legal: "",
    recording_date: "bad",
    instrument_number: "202600018461",
    recording_book: "",
    recording_page: "12",
    notary_date: "2026-12-01",
    notary_name: "Ada Notary",
    notary_state: "Arkansas",
    notary_county: "Garland",
    notary_commission_number: "123",
    notary_commission_county: "Garland",
    notary_commission_expires: "2030-01-15",
  }, {
    company_name: "Hickory Street Finance LLC",
    company_address: "970 W Broadway E324 Jackson Wy 83002",
    first_name: "Richard",
    last_name: "Alberty",
    signer_title: "Sole member",
    assignor_entity_type: "a Wyoming limited liability company",
  }, { today: new Date(2026, 11, 1) });

  assert.equal(merge.REV21_FIELDS.length, 45);
  for (const name of merge.REV21_FIELDS) {
    const filled = Object.prototype.hasOwnProperty.call(fields, name);
    const held = merge.LEFT_IN_TEMPLATE.indexOf(name) !== -1;
    assert.equal(filled || held, true, name);
    assert.equal(filled && held, false, name);
  }
  for (const name of merge.LEFT_IN_TEMPLATE) assert.equal(fields[name], undefined, name);
  assert.equal(fields.preparer_city_state, "Jackson, WY");
  assert.equal(fields.preparer_zip, "83002");
  assert.equal(fields.preparer_city_state_zip, "Jackson, WY 83002");
  assert.equal(fields.return_to_city_state, "LAFAYETTE, LA");
  assert.equal(fields.return_to_zip, "70508");
  assert.equal(fields.return_to_city_state_zip, "LAFAYETTE, LA 70508");
  assert.equal(fields.assignee_address_line1, "201 RUE BEAUREGARD, STE 202");
  assert.equal(fields.assignee_city_state, "LAFAYETTE, LA");
  assert.equal(fields.assignee_zip, "70508");
  assert.equal(fields.assignee_address, "201 RUE BEAUREGARD, STE 202, LAFAYETTE, LA 70508");
  assert.notEqual(fields.assignor_name, "Hickory Street Finance LLC");
  assert.notEqual(fields.original_beneficiary_name, "Hickory Street Finance LLC");

  assert.equal(fields.effective_date, "");
  assert.equal(fields.prepared_date, "Dec 1, 2026");
  assert.equal(fields.original_principal_amount, "$11,550.00");
  assert.equal(fields.original_borrower_name, "Michael Lazar");
  assert.equal(fields.note_date, "");
  assert.equal(fields.dot_trustee_name, "");
  assert.equal(fields.dot_full_legal, "");
  assert.equal(fields.assignee_name, "Paper Buyer LLC");
  assert.equal(fields.return_to_name, "Paper Buyer LLC");
  assert.equal(fields.return_to_city_state_zip, "LAFAYETTE, LA 70508");
  assert.equal(fields.preparer_city_state_zip, "Jackson, WY 83002");
  assert.equal(fields.loan_number, "57479");
  assert.equal(fields.parcel_number, "57479");
  assert.equal(fields.recording_county, "SALINE");
  assert.equal(fields.property_address, "Block 3 Lot 2 Pinocha Ln, Hot Springs Village, AR 71909");
  assert.equal(fields.property_city, "Hot Springs Village");
  assert.equal(fields.property_zip, "71909");
  assert.equal(fields.legal_description.startsWith("Section: 21"), true);
  assert.equal(fields.legal_description.includes("Acreage"), false);
  assert.equal(fields.legal_description.includes("57479"), false);
  assert.equal(fields.dot_date, "Jul 30, 2026");
  assert.equal(fields.recording_date, "");
  assert.equal(fields.instrument_number, "202600018461");
  assert.equal(fields.recording_book, merge.BLANK_LINE);
  assert.equal(fields.recording_page, "12");
  assert.equal(fields.signer_name, "Richard Alberty");
  assert.equal(fields.notary_day, "1st");
  assert.equal(fields.notary_month_year, "December, 2026");
  assert.equal(fields.notary_commission_expires, "Jan 15, 2030");
  assert.equal(fields.notary_name, "Ada Notary");
});

test("Assign DOT chooses the newest template and does not drop the older one", () => {
  const older = { cat_id: "template", name: "Assignment_of_DOT_DRAFT.docx", created_at: "2026-12-01T16:20:51.712Z" };
  const newer = { cat_id: "template", name: "Assignment_of_DOT_DRAFT_rev1.docx", created_at: "2026-12-01T16:26:07.703Z" };
  const generated = { cat_id: "generated", name: "Assignment_of_DOT_DRAFT_rev9.docx", created_at: "2026-12-02T00:00:00.000Z" };
  const picked = merge.selectNewestAssignmentTemplate([older, generated, newer]);
  assert.equal(picked, newer);
  assert.equal(merge.selectNewestAssignmentTemplate([newer, older]).name, newer.name);
  const tied = merge.selectNewestAssignmentTemplate([
    { cat_id: "template", name: "Assignment_of_DOT_rev1.docx", created_at: "2026-12-01T00:00:00.000Z" },
    { cat_id: "template", name: "Assignment_of_DOT_rev2.docx", created_at: "2026-12-01T00:00:00.000Z" },
  ]);
  assert.equal(tied.name, "Assignment_of_DOT_rev2.docx");
  const drafts = merge.selectNewestAssignmentTemplate([
    { cat_id: "template", name: "Assignment_of_DOT_DRAFT_rev1.docx", created_at: "2026-12-01T16:26:07.703Z" },
    { cat_id: "template", name: "Assignment_of_DOT_DRAFT_rev2.docx", created_at: "2026-12-01T16:26:07.703Z" },
  ]);
  assert.equal(drafts.name, "Assignment_of_DOT_DRAFT_rev2.docx");
  const newerRev1 = merge.selectNewestAssignmentTemplate([
    { cat_id: "template", name: "Assignment_of_DOT_DRAFT_rev2.docx", created_at: "2026-12-01T16:00:00.000Z" },
    { cat_id: "template", name: "Assignment_of_DOT_DRAFT_rev1.docx", created_at: "2026-12-01T18:00:00.000Z" },
  ]);
  assert.equal(newerRev1.name, "Assignment_of_DOT_DRAFT_rev1.docx");
  const dotted = merge.selectNewestAssignmentTemplate([
    { cat_id: "template", name: "Assignment_of_DOT_DRAFT_rev2.docx", created_at: "2026-12-01T16:26:07.703Z" },
    { cat_id: "template", name: "Assignment_of_DOT_DRAFT_rev2.1.docx", created_at: "2026-12-01T16:26:07.703Z" },
  ]);
  assert.equal(dotted.name, "Assignment_of_DOT_DRAFT_rev2.1.docx");
  const sameTime = "2026-12-01T16:26:07.703Z";
  const card = (rev) => ({
    cat_id: "template",
    name: "Assignment_of_DOT_DRAFT_" + rev + ".docx",
    created_at: sameTime,
  });
  assert.equal(
    merge.selectNewestAssignmentTemplate([card("rev1"), card("rev2"), card("rev2.1")]).name,
    "Assignment_of_DOT_DRAFT_rev2.1.docx"
  );
  assert.equal(
    merge.selectNewestAssignmentTemplate([card("rev2"), card("rev1")]).name,
    "Assignment_of_DOT_DRAFT_rev2.docx"
  );
  assert.equal(
    merge.selectNewestAssignmentTemplate([
      { cat_id: "template", name: "Assignment_of_DOT_rev2.docx", created_at: sameTime },
      { cat_id: "template", name: "Assignment_of_DOT_rev10.docx", created_at: sameTime },
    ]).name,
    "Assignment_of_DOT_rev10.docx"
  );
  assert.equal(merge.selectNewestAssignmentTemplate([]), null);
});

test("dotted revision numbers rank numerically", () => {
  const sameTime = "2026-12-01T16:26:07.703Z";
  const card = (name) => ({ cat_id: "template", name: name, created_at: sameTime });
  assert.equal(
    merge.selectNewestAssignmentTemplate([
      card("Assignment_of_DOT_DRAFT_rev2.1.docx"),
      card("Assignment_of_DOT_DRAFT_rev2.docx"),
      card("Assignment_of_DOT_DRAFT_rev2.2.docx"),
    ]).name,
    "Assignment_of_DOT_DRAFT_rev2.2.docx"
  );
  assert.equal(
    merge.selectNewestAssignmentTemplate([
      card("Assignment_of_DOT_DRAFT_rev2.docx"),
      card("Assignment_of_DOT_DRAFT_rev2.1.docx"),
    ]).name,
    "Assignment_of_DOT_DRAFT_rev2.1.docx"
  );
  assert.equal(
    merge.selectNewestAssignmentTemplate([
      card("Assignment_of_DOT_DRAFT_rev9.docx"),
      card("Assignment_of_DOT_DRAFT_rev10.docx"),
    ]).name,
    "Assignment_of_DOT_DRAFT_rev10.docx"
  );
});

test("assignor uses the loan, then the setting, and never the company", () => {
  const company = {
    company_name: "Some Other Company LLC",
    company_address: "1 Main St, Denver, CO 80202",
    default_assignor_name: "Default Holder LLC",
    default_assignor_entity_type: "Wyoming limited liability company",
    default_assignor_address_line1: "100 Default St",
    default_assignor_city_state: "Jackson, WY",
    default_assignor_zip: "83001-6402",
    default_signer_title: "Manager",
  };
  const fromDefault = merge.buildAssignmentFields({ investor: "Buyer LLC" }, company);
  assert.equal(fromDefault.assignor_name, "Default Holder LLC");
  assert.equal(fromDefault.assignor_entity_type, "Wyoming limited liability company");
  assert.equal(fromDefault.assignor_address_line1, "100 Default St");
  assert.equal(fromDefault.assignor_city_state, "Jackson, WY");
  assert.equal(fromDefault.assignor_zip, "83001-6402");
  assert.equal(fromDefault.signer_title, "Manager");
  assert.equal(fromDefault.assignor_address, "100 Default St, Jackson, WY 83001-6402");
  assert.notEqual(fromDefault.assignor_name, company.company_name);
  assert.equal(fromDefault.original_beneficiary_name, undefined);

  const loan = {
    assignor_name: "This Note Holder LLC",
    assignor_zip: "11111",
    signer_title: "Sole Member",
    dot_beneficiary_name: "This Note Holder, LLC.",
  };
  const fromLoan = merge.buildAssignmentFields(loan, company);
  assert.equal(fromLoan.assignor_name, "This Note Holder LLC");
  assert.equal(fromLoan.assignor_zip, "11111");
  assert.equal(fromLoan.assignor_address_line1, "100 Default St");
  assert.equal(fromLoan.signer_title, "Sole Member");
  assert.equal(fromLoan.original_beneficiary_name, "This Note Holder, LLC.");
  assert.equal(merge.beneficiaryAssignorWarning(loan, company), "");
  assert.equal(loan.assignor_name, "This Note Holder LLC");
  assert.equal(loan.dot_beneficiary_name, "This Note Holder, LLC.");

  const mismatchLoan = { dot_beneficiary_name: "Other Beneficiary LLC", assignor_name: "" };
  const warning = merge.beneficiaryAssignorWarning(mismatchLoan, company);
  assert.equal(warning, "Assignor is not the DOT beneficiary of record — a prior assignment may be needed.");
  assert.equal(mismatchLoan.dot_beneficiary_name, "Other Beneficiary LLC");
  assert.equal(mismatchLoan.assignor_name, "");
  assert.equal(merge.beneficiaryAssignorWarning({ dot_beneficiary_name: "" }, company), "");
  assert.equal(merge.beneficiaryAssignorWarning({}, { company_name: "Some Other Company LLC" }), "");
});

test("note and DOT dates do not fall back to the package generation date", () => {
  const fields = merge.buildAssignmentFields({
    orig_date: "2026-09-18",
    dot_date: null,
    note_date: "2026-08-02",
    dot_trustee_name: "First Trustee Co",
    dot_full_legal: "The full legal description.",
  }, { company_name: "Hickory Street Finance LLC", signer_title: "Sole member" });
  assert.equal(fields.dot_date, "");
  assert.equal(fields.note_date, "Aug 2, 2026");
  assert.equal(fields.dot_trustee_name, "First Trustee Co");
  assert.equal(fields.dot_full_legal, "The full legal description.");
  assert.equal(fields.original_beneficiary_name, undefined);
  assert.equal(fields.signer_title, undefined);
  assert.equal(fields.assignor_name, undefined);
});

test("an empty full legal description removes its paragraph and leaves the short one", () => {
  function zipWith(xml) {
    let current = xml;
    return {
      file(name, content) {
        if (arguments.length === 1) return name === "word/document.xml" ? { asText: () => current } : null;
        current = content;
      },
      xml: () => current,
    };
  }
  const xml = "<w:document>" +
    "<w:p><w:r><w:t>{{legal_description}}</w:t></w:r></w:p>" +
    "<w:p><w:r><w:t>{{dot_</w:t></w:r><w:r><w:t>full_legal}}</w:t></w:r></w:p>" +
    "<w:p><w:r><w:t>Commonly known as</w:t></w:r></w:p>" +
    "</w:document>";
  const empty = zipWith(xml);
  assert.equal(merge.omitEmptyDotFullLegal(empty, { dot_full_legal: "" }), true);
  assert.equal(empty.xml().includes("dot_full_legal"), false);
  assert.equal(empty.xml().includes("{{legal_description}}"), true);
  assert.equal(merge.templateDelimiters(xml).start, "{{");
  assert.equal(merge.templateDelimiters("<w:t>{borrower}</w:t>").start, "{");
  assert.equal(empty.xml().includes("Commonly known as"), true);
  assert.equal((empty.xml().match(/<w:p\b/g) || []).length, 2);
  const kept = zipWith(xml);
  assert.equal(merge.omitEmptyDotFullLegal(kept, { dot_full_legal: "Lot 2, Block 3." }), false);
  assert.equal(kept.xml(), xml);
});

test("a missing database column can be identified and skipped", () => {
  assert.equal(merge.unknownColumnName({
    message: "Could not find the 'dot_trustee_name' column of 'loans' in the schema cache",
    code: "PGRST204",
  }), "dot_trustee_name");
  assert.equal(merge.unknownColumnName({
    message: 'column "note_date" of relation "loans" does not exist',
  }), "note_date");
  assert.equal(merge.unknownColumnName({ message: "permission denied" }), "");
});

test("the recorded DOT grantor is used when set and the buyer name is not renamed", () => {
  const unset = {
    borrower: "Michael Lazar",
    buyer_company: "Terra Equity Holdings LLC",
    dot_grantor_name: "",
  };
  const unsetFields = merge.buildAssignmentFields(unset, {});
  assert.equal(unsetFields.original_borrower_name, "Michael Lazar");
  assert.equal(unset.borrower, "Michael Lazar");
  assert.equal(
    merge.titleMismatchWarning(unset),
    "DOT grantor not set. Borrower is Michael Lazar; buyer company is Terra Equity Holdings LLC. Confirm who signed the deed of trust."
  );

  const set = {
    borrower: "Michael Lazar",
    buyer_company: "Terra Equity Holdings LLC",
    dot_grantor_name: "Terra Equity Holdings LLC",
  };
  assert.equal(merge.buildAssignmentFields(set, {}).original_borrower_name, "Terra Equity Holdings LLC");
  assert.equal(set.borrower, "Michael Lazar");
  assert.equal(merge.titleMismatchWarning(set), "");
  assert.equal(merge.titleMismatchWarning({ borrower: "Terra Equity Holdings LLC", buyer_company: "Terra Equity Holdings, LLC" }), "");
  assert.equal(merge.titleMismatchWarning({ borrower: "Michael Lazar", buyer_company: "" }), "");
  const titled = merge.titleMismatchWarning({
    borrower: "Michael Lazar",
    buyer_company: "Michael Lazar",
    titled_owner: "Terra Equity Holdings LLC",
  });
  assert.equal(titled, "DOT grantor not set. Borrower is Michael Lazar; titled owner is Terra Equity Holdings LLC. Confirm who signed the deed of trust.");
});

test("new assignment inputs are rejected when they are not a date or a short instrument number", () => {
  assert.equal(merge.assignmentInputError({ dot_date: "2026-07-30", note_date: "2026-08-02", instrument_number: "2026-007770" }), "");
  assert.match(merge.assignmentInputError({ note_date: "July 30" }), /Note date/);
  assert.match(merge.assignmentInputError({ recording_date: "July 30" }), /Recording date/);
  assert.match(merge.assignmentInputError({ instrument_number: "2026 007770" }), /Instrument number/);
  assert.match(merge.assignmentInputError({ signer_title: "x".repeat(81) }), /signer title/);
  assert.equal(merge.assignmentInputError({}), "");
});
