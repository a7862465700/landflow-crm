// Assignment of Deed of Trust merge fields.
// Pure helpers so the document values can be tested without the page.
// The browser loads this file before the main script and reads AssignmentMerge.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.AssignmentMerge = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const STATE_BY_NAME = {
    alabama: 'AL', alaska: 'AK', arizona: 'AZ', arkansas: 'AR', california: 'CA',
    colorado: 'CO', connecticut: 'CT', delaware: 'DE', florida: 'FL', georgia: 'GA',
    hawaii: 'HI', idaho: 'ID', illinois: 'IL', indiana: 'IN', iowa: 'IA',
    kansas: 'KS', kentucky: 'KY', louisiana: 'LA', maine: 'ME', maryland: 'MD',
    massachusetts: 'MA', michigan: 'MI', minnesota: 'MN', mississippi: 'MS', missouri: 'MO',
    montana: 'MT', nebraska: 'NE', nevada: 'NV', 'new hampshire': 'NH', 'new jersey': 'NJ',
    'new mexico': 'NM', 'new york': 'NY', 'north carolina': 'NC', 'north dakota': 'ND',
    ohio: 'OH', oklahoma: 'OK', oregon: 'OR', pennsylvania: 'PA', 'rhode island': 'RI',
    'south carolina': 'SC', 'south dakota': 'SD', tennessee: 'TN', texas: 'TX', utah: 'UT',
    vermont: 'VT', virginia: 'VA', washington: 'WA', 'west virginia': 'WV',
    wisconsin: 'WI', wyoming: 'WY', 'district of columbia': 'DC',
  };

  // vault_files has created_at and no updated_at or version column.
  // Newest created_at wins. A "revN" in the name breaks a tie only.
  const ASSIGNMENT_TEMPLATE = /assignment[_\s-]*of[_\s-]*dot/i;

  function text(value) {
    return String(value == null ? '' : value).trim();
  }

  function isRealYmd(value) {
    return !!parseYmd(value);
  }

  function parseYmd(value) {
    if (value instanceof Date) {
      if (isNaN(value.getTime())) return null;
      return { y: value.getFullYear(), m: value.getMonth() + 1, d: value.getDate() };
    }
    const s = text(value);
    if (!s || s === '—' || s === '-' || s === '–' || /^invalid date$/i.test(s)) return null;
    const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return null;
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    const dt = new Date(y, mo - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
    return { y: y, m: mo, d: d };
  }

  // Short date, or blank. Empty and unreadable values must not become a dash.
  function formatMergeDate(value) {
    const p = parseYmd(value);
    if (!p) return '';
    return MONTHS[p.m - 1] + ' ' + p.d + ', ' + p.y;
  }

  function ordinal(n) {
    const s = ['th', 'st', 'nd', 'rd'];
    const v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  }

  function formatNotaryDay(value) {
    const p = parseYmd(value);
    return p ? ordinal(p.d) : '';
  }

  function formatNotaryMonthYear(value) {
    const p = parseYmd(value);
    return p ? MONTHS_LONG[p.m - 1] + ', ' + p.y : '';
  }

  function formatCurrencyCents(value) {
    if (value == null || value === '') return '';
    const n = typeof value === 'number' ? value : Number(String(value).replace(/[$,]/g, ''));
    if (!Number.isFinite(n)) return '';
    const sign = n < 0 ? '-' : '';
    const parts = Math.abs(n).toFixed(2).split('.');
    const whole = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return sign + '$' + whole + '.' + parts[1];
  }

  const STATE_CODES = {};
  Object.keys(STATE_BY_NAME).forEach(function (name) { STATE_CODES[STATE_BY_NAME[name]] = true; });

  // Parse from the right: ZIP, then state, then the last comma part is the city.
  // Everything before that city is the street, so a suite stays on line 1.
  // A split counts only when street, city, state, and ZIP are all found.
  // Otherwise the whole line stays in line1 and city/state/ZIP stay blank.
  function splitPostalAddress(oneLine) {
    const raw = text(oneLine).replace(/\s+/g, ' ');
    const failed = { line1: raw, city: '', state: '', zip: '', csz: '' };
    if (!raw) return { line1: '', city: '', state: '', zip: '', csz: '' };

    const zipMatch = raw.match(/^(.*?)(?:[,\s]+)(\d{5}(?:-\d{4})?)$/);
    if (!zipMatch || !text(zipMatch[1])) return failed;
    let rest = zipMatch[1].replace(/[,\s]+$/, '');
    const zip = zipMatch[2];

    let state = '';
    const two = rest.match(/^(.*?)(?:,\s*|\s+)([A-Za-z]{2})\.?$/);
    if (two && text(two[1]) && STATE_CODES[two[2].toUpperCase()]) {
      rest = two[1].replace(/[,\s]+$/, '');
      state = two[2].toUpperCase();
    } else {
      const nameMatch = rest.match(/^(.*?)(?:,\s*|\s+)([A-Za-z][A-Za-z .]+?)\.?$/);
      if (nameMatch && text(nameMatch[1])) {
        const key = nameMatch[2].toLowerCase().replace(/\./g, '').replace(/\s+/g, ' ').trim();
        if (STATE_BY_NAME[key]) {
          rest = nameMatch[1].replace(/[,\s]+$/, '');
          state = STATE_BY_NAME[key];
        }
      }
    }
    if (!state || !rest) return failed;

    let city = '';
    let line1 = '';
    const comma = rest.lastIndexOf(',');
    if (comma > 0) {
      line1 = rest.slice(0, comma).trim();
      city = rest.slice(comma + 1).trim();
    } else if (rest.includes(' ')) {
      const parts = rest.split(' ');
      city = parts.pop();
      line1 = parts.join(' ');
    }
    if (!city || !line1) return failed;

    return {
      line1: line1,
      city: city,
      state: state,
      zip: zip,
      csz: city + ', ' + state + ' ' + zip,
    };
  }

  function recordingCounty(county) {
    const c = text(county);
    if (!c) return '';
    return c.replace(/^salin$/i, 'Saline').toUpperCase();
  }

  // Empty book and page print an underscore line. A stored value replaces it.
  const BLANK_LINE = '____________________';
  function bookOrPage(value) {
    return text(value) || BLANK_LINE;
  }

  function paragraphText(para) {
    return para
      .replace(/<[^>]+>/g, '')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/\s+/g, '');
  }

  // Drop a paragraph whose only text is {dot_full_legal} or {{dot_full_legal}}
  // when that value is empty, so the short legal description has no blank line under it.
  function omitEmptyDotFullLegal(zip, data) {
    if (!zip || text(data && data.dot_full_legal)) return false;
    const entry = zip.file('word/document.xml');
    if (!entry || !entry.asText) return false;
    const xml = entry.asText();
    const next = xml.replace(/<w:p\b[^>]*>[\s\S]*?<\/w:p>/g, function (para) {
      return /^\{\{?dot_full_legal\}?\}$/.test(paragraphText(para)) ? '' : para;
    });
    if (next === xml) return false;
    zip.file('word/document.xml', next);
    return true;
  }

  // Rev2.1 templates use {{field}}. Older LandFlow templates use {field}.
  function templateDelimiters(xml) {
    if (/\{\{[A-Za-z0-9_]+\}\}/.test(xml || '')) return { start: '{{', end: '}}' };
    return { start: '{', end: '}' };
  }

  // PostgREST / Postgres names the missing column when a migration has not run.
  function unknownColumnName(error) {
    const msg = [error && error.message, error && error.details, error && error.hint]
      .filter(Boolean).join(' ');
    let match = msg.match(/Could not find the '([^']+)' column/i);
    if (match) return match[1];
    match = msg.match(/column "?([a-zA-Z0-9_]+)"? (?:of relation|does not exist)/i);
    if (match) return match[1];
    return '';
  }

  function cleanLegalDescription(legalDesc, parcel, acreage) {
    let body = String(legalDesc == null ? '' : legalDesc).replace(/\r/g, '').trim();
    body = body.replace(/^[^A-Za-z0-9]+/, '');
    body = body.replace(/^county\s+of\s+.+?,\s*state\s+of\s+[^:]+:\s*(?:parcel\s*(?:no\.?|number|#)?\s*)?[A-Za-z0-9-]+\s*/i, '');
    body = body.replace(/^[^A-Za-z0-9]+/, '').trim();
    const parcelText = text(parcel);
    const withoutLabel = body.replace(/^parcel\s*(?:no\.?|number|#)?\s*/i, '').trim();
    if (!body || (parcelText && (body === parcelText || withoutLabel === parcelText))) return '';
    // "Acreage: 0" is a placeholder on the COSL line. Drop that zero. Keep a
    // real figure such as "Acreage: 0.27". Also drop a bare "Acreage:" when
    // the loan has no acreage.
    body = body.replace(/\bAcreage:\s*0(?:\.0+)?(?!\d)(?!\.\d)\s*/gi, '');
    const acres = Number(acreage);
    const acreageMissing = acreage == null || acreage === '' || !Number.isFinite(acres) || acres === 0;
    if (acreageMissing) body = body.replace(/\bAcreage:\s*(?=\s|$)/gi, '');
    return body.replace(/[ \t]{2,}/g, ' ').replace(/[ \t]+\n/g, '\n').trim();
  }

  function sameParty(a, b) {
    const key = (name) => text(name)
      .toLowerCase()
      .replace(/[.,]/g, '')
      .replace(/\b(l\.?l\.?c|inc|incorporated|corp|corporation|co|company|ltd)\b/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    const left = key(a);
    const right = key(b);
    if (!left || !right) return false;
    return left === right;
  }

  // Warns only. The borrower / DOT grantor is left exactly as stored.
  function titleMismatchWarning(loan) {
    if (text(loan && loan.dot_grantor_name)) return '';
    const buyer = text(loan && loan.borrower);
    const company = text(loan && loan.buyer_company);
    const titled = text(loan && loan.titled_owner);
    if (buyer && company && !sameParty(buyer, company)) {
      return 'DOT grantor not set. Borrower is ' + buyer + '; buyer company is ' + company + '. Confirm who signed the deed of trust.';
    }
    if (buyer && titled && !sameParty(buyer, titled)) {
      return 'DOT grantor not set. Borrower is ' + buyer + '; titled owner is ' + titled + '. Confirm who signed the deed of trust.';
    }
    return '';
  }

  function selectNewestAssignmentTemplate(files) {
    const matches = (files || []).filter(function (file) {
      return file && file.cat_id === 'template' && ASSIGNMENT_TEMPLATE.test(file.name || '');
    });
    function stamp(file) {
      const raw = file.updated_at || file.created_at || '';
      const t = Date.parse(raw);
      return Number.isFinite(t) ? t : 0;
    }
    // rev2.1 is newer than rev2, and rev10 is newer than rev2. Missing parts are 0.
    function revParts(file) {
      const match = /(?:^|[_\s-])rev(?:ision)?[_\s-]*(\d+(?:\.\d+)*)/i.exec(file.name || '');
      if (!match) return [0];
      return match[1].split('.').map(function (part) { return Number(part) || 0; });
    }
    function compareRev(a, b) {
      const left = revParts(a);
      const right = revParts(b);
      const width = Math.max(left.length, right.length);
      for (let i = 0; i < width; i++) {
        const diff = (right[i] || 0) - (left[i] || 0);
        if (diff) return diff;
      }
      return 0;
    }
    matches.sort(function (a, b) {
      const byDate = stamp(b) - stamp(a);
      if (byDate) return byDate;
      return compareRev(a, b);
    });
    return matches[0] || null;
  }

  function limitText(value, max) {
    const s = text(value);
    if (s.length > max) return { error: 'Keep this to ' + max + ' characters.' };
    return { value: s };
  }

  function assignmentInputError(fields) {
    const src = fields || {};
    const dates = [
      ['dot_date', 'DOT date'],
      ['note_date', 'Note date'],
      ['recording_date', 'Recording date'],
      ['notary_date', 'Notary date'],
      ['notary_commission_expires', 'Notary commission expiration'],
    ];
    for (let i = 0; i < dates.length; i++) {
      const value = text(src[dates[i][0]]);
      if (value && !isRealYmd(value)) return dates[i][1] + ' must be a real date.';
    }
    const instrument = text(src.instrument_number);
    if (instrument && !/^[A-Za-z0-9-]{1,40}$/.test(instrument)) {
      return 'Instrument number can only use letters, numbers, and hyphens (40 characters max).';
    }
    const book = text(src.recording_book);
    const page = text(src.recording_page);
    if (book && !/^[A-Za-z0-9./\-\s]{1,40}$/.test(book)) return 'Book can only use letters, numbers, spaces, and . / -.';
    if (page && !/^[A-Za-z0-9./\-\s]{1,40}$/.test(page)) return 'Page can only use letters, numbers, spaces, and . / -.';
    const capped = [
      ['notary_state', 40], ['notary_county', 40], ['notary_name', 120],
      ['notary_commission_number', 40], ['notary_commission_county', 80],
      ['titled_owner', 200], ['signer_title', 80], ['assignor_name', 200],
      ['assignor_entity_type', 160], ['assignor_address_line1', 200],
      ['assignor_city_state', 80], ['assignor_zip', 20],
      ['default_assignor_name', 200], ['default_assignor_entity_type', 160],
      ['default_assignor_address_line1', 200], ['default_assignor_city_state', 80],
      ['default_assignor_zip', 20], ['default_signer_title', 80],
      ['dot_beneficiary_name', 200], ['dot_grantor_name', 200],
      ['first_name', 80], ['last_name', 80], ['dot_trustee_name', 200],
      ['dot_full_legal', 8000],
    ];
    for (let j = 0; j < capped.length; j++) {
      if (text(src[capped[j][0]]).length > capped[j][1]) {
        return capped[j][0].replace(/_/g, ' ') + ' must be ' + capped[j][1] + ' characters or fewer.';
      }
    }
    return '';
  }

  // When a value is missing, the generator leaves the template's own tag in place.
  // These are never copied from company_name or company_address.
  const LEFT_IN_TEMPLATE = [
    'assignor_name', 'assignor_entity_type', 'assignor_address',
    'assignor_address_line1', 'assignor_city_state', 'assignor_zip',
    'signer_title', 'original_beneficiary_name',
  ];

  // Per-loan value, then the default-assignor setting. Blank means omit the key.
  function preferLoanOrDefault(loanValue, defaultValue) {
    return text(loanValue) || text(defaultValue);
  }

  // Case- and whitespace-insensitive, and commas and periods do not count.
  function assignorBeneficiaryKey(name) {
    return String(name == null ? '' : name)
      .toLowerCase()
      .replace(/[.,]/g, '')
      .replace(/\s+/g, '');
  }

  // Empty beneficiary: no warning. A mismatch does not change either name.
  function beneficiaryAssignorWarning(loan, settings) {
    const beneficiary = text(loan && loan.dot_beneficiary_name);
    if (!beneficiary) return '';
    const assignor = preferLoanOrDefault(loan && loan.assignor_name, settings && settings.default_assignor_name);
    if (assignorBeneficiaryKey(beneficiary) === assignorBeneficiaryKey(assignor)) return '';
    return 'Assignor is not the DOT beneficiary of record — a prior assignment may be needed.';
  }

  function cityState(parts) {
    if (parts.city && parts.state) return parts.city + ', ' + parts.state;
    return parts.city || parts.state || '';
  }

  // note_date and dot_date are the instrument dates. orig_date is only the day
  // the purchase package was generated, so neither date may fall back to it.
  function buildAssignmentFields(loan, settings, options) {
    const row = loan || {};
    const company = settings || {};
    const today = (options && options.today) || new Date();
    const preparer = splitPostalAddress(company.company_address);
    const assigneeAddress = splitPostalAddress(row.nb_address);
    const property = splitPostalAddress(row.address);
    const signer = [company.first_name, company.last_name].map(text).filter(Boolean).join(' ');
    const legal = cleanLegalDescription(row.legal_desc, row.parcel, row.acreage);
    const principal = formatCurrencyCents(row.loan_amount || 0);
    const parcel = text(row.parcel);
    const assigneeName = text(row.investor) || text(row.nb_business) || text(row.nb_name);
    // loans.investor is who the note is assigned to, not which entity currently
    // holds it. There is no holder column, so the default assignor applies to
    // every loan unless that loan stores its own assignor values.
    const assignor = {
      assignor_name: preferLoanOrDefault(row.assignor_name, company.default_assignor_name),
      assignor_entity_type: preferLoanOrDefault(row.assignor_entity_type, company.default_assignor_entity_type),
      assignor_address_line1: preferLoanOrDefault(row.assignor_address_line1, company.default_assignor_address_line1),
      assignor_city_state: preferLoanOrDefault(row.assignor_city_state, company.default_assignor_city_state),
      assignor_zip: preferLoanOrDefault(row.assignor_zip, company.default_assignor_zip),
      signer_title: preferLoanOrDefault(row.signer_title, company.default_signer_title),
    };
    const beneficiary = text(row.dot_beneficiary_name);
    const fields = {
      preparer_name: text(company.company_name),
      preparer_address_line1: preparer.line1 || text(company.company_address),
      preparer_city_state: cityState(preparer),
      preparer_zip: preparer.zip,
      // Older assignment templates used one combined city/state/ZIP field.
      preparer_city_state_zip: preparer.csz,
      return_to_name: assigneeName,
      return_to_address_line1: assigneeAddress.line1 || text(row.nb_address),
      return_to_city_state: cityState(assigneeAddress),
      return_to_zip: assigneeAddress.zip,
      return_to_city_state_zip: assigneeAddress.csz,
      loan_number: parcel,
      parcel_number: parcel,
      effective_date: formatMergeDate(row.inv_date),
      prepared_date: formatMergeDate(today),
      assignee_name: assigneeName,
      assignee_address_line1: assigneeAddress.line1 || text(row.nb_address),
      assignee_city_state: cityState(assigneeAddress),
      assignee_zip: assigneeAddress.zip,
      // Older templates put the whole assignee address in one field.
      assignee_address: text(row.nb_address),
      dot_date: formatMergeDate(row.dot_date),
      note_date: formatMergeDate(row.note_date),
      dot_trustee_name: text(row.dot_trustee_name),
      dot_full_legal: text(row.dot_full_legal),
      original_principal_amount: principal,
      original_borrower_name: text(row.dot_grantor_name) || text(row.borrower),
      recording_date: formatMergeDate(row.recording_date),
      instrument_number: text(row.instrument_number),
      recording_book: bookOrPage(row.recording_book),
      recording_page: bookOrPage(row.recording_page),
      recording_county: recordingCounty(row.county),
      property_address: text(row.address),
      property_city: property.city,
      property_zip: property.zip,
      legal_description: legal,
      signer_name: signer,
      notary_state: text(row.notary_state),
      notary_county: text(row.notary_county),
      notary_day: formatNotaryDay(row.notary_date),
      notary_month_year: formatNotaryMonthYear(row.notary_date),
      notary_name: text(row.notary_name),
      notary_commission_number: text(row.notary_commission_number),
      notary_commission_county: text(row.notary_commission_county),
      notary_commission_expires: formatMergeDate(row.notary_commission_expires),
    };
    Object.keys(assignor).forEach(function (key) {
      if (assignor[key]) fields[key] = assignor[key];
    });
    const assignorLine = [assignor.assignor_address_line1, [assignor.assignor_city_state, assignor.assignor_zip].filter(Boolean).join(' ')].filter(Boolean).join(', ');
    if (assignorLine) fields.assignor_address = assignorLine;
    if (beneficiary) fields.original_beneficiary_name = beneficiary;
    return fields;
  }

  // Names in the rev2.1 template, in document order. Unconfirmed ones are listed
  // in LEFT_IN_TEMPLATE and are not given a value.
  const REV21_FIELDS = [
    'preparer_name', 'preparer_address_line1', 'preparer_city_state', 'preparer_zip',
    'return_to_name', 'return_to_address_line1', 'return_to_city_state', 'return_to_zip',
    'loan_number', 'parcel_number', 'effective_date', 'prepared_date',
    'assignor_name', 'assignor_entity_type', 'assignor_address_line1', 'assignor_city_state', 'assignor_zip',
    'assignee_name', 'assignee_address_line1', 'assignee_city_state', 'assignee_zip',
    'dot_date', 'original_borrower_name', 'dot_trustee_name', 'original_beneficiary_name',
    'recording_date', 'instrument_number', 'recording_book', 'recording_page', 'recording_county',
    'note_date', 'original_principal_amount', 'legal_description', 'dot_full_legal', 'property_address',
    'signer_name', 'signer_title',
    'notary_state', 'notary_county', 'notary_day', 'notary_month_year', 'notary_name',
    'notary_commission_number', 'notary_commission_county', 'notary_commission_expires',
  ];

  return {
    REV21_FIELDS: REV21_FIELDS,
    BLANK_LINE: BLANK_LINE,
    LEFT_IN_TEMPLATE: LEFT_IN_TEMPLATE,
    omitEmptyDotFullLegal: omitEmptyDotFullLegal,
    templateDelimiters: templateDelimiters,
    unknownColumnName: unknownColumnName,
    formatMergeDate: formatMergeDate,
    formatCurrencyCents: formatCurrencyCents,
    formatNotaryDay: formatNotaryDay,
    formatNotaryMonthYear: formatNotaryMonthYear,
    splitPostalAddress: splitPostalAddress,
    cleanLegalDescription: cleanLegalDescription,
    recordingCounty: recordingCounty,
    titleMismatchWarning: titleMismatchWarning,
    beneficiaryAssignorWarning: beneficiaryAssignorWarning,
    selectNewestAssignmentTemplate: selectNewestAssignmentTemplate,
    assignmentInputError: assignmentInputError,
    buildAssignmentFields: buildAssignmentFields,
    isRealYmd: isRealYmd,
    limitText: limitText,
  };
});
