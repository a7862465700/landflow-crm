// Pick the vault template card a generator should merge.
// Newest created_at wins. A "revN" in the name breaks a tie only.
// Same rule as the Assignment of DOT picker: rev2.2 > rev2.1 > rev2 > rev1, and rev10 > rev9.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.TemplatePicker = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function selectNewestTemplate(files, namePattern) {
    if (!(namePattern instanceof RegExp)) {
      throw new TypeError('namePattern must be a regular expression');
    }
    const flags = namePattern.flags.replace('g', '');
    const re = new RegExp(namePattern.source, flags);
    const matches = (files || []).filter(function (file) {
      return file && file.cat_id === 'template' && re.test(file.name || '');
    });

    // vault_files has created_at and no updated_at or version column.
    // updated_at is checked first so a row that does carry it still ranks by its latest stamp.
    // A missing or unreadable stamp is 0, so any real timestamp beats it.
    function stamp(file) {
      const raw = file.updated_at || file.created_at || '';
      const t = Date.parse(raw);
      return Number.isFinite(t) ? t : 0;
    }

    // rev2.1 is newer than rev2, and rev10 is newer than rev9. Missing parts are 0.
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

  return { selectNewestTemplate: selectNewestTemplate };
});
