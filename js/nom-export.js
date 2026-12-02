/* ============================================================
   CR4 — NOMINATIONS exports
   1. Decisions workbook: every person with the page's computed
      outcome, plus yellow columns for your manual calls. Re-exporting
      keeps decisions already made.
   2. Clean workbook: summary per centre, considered trainers, backup,
      not considered, unassigned, exceptions, data checks.
   ============================================================ */
(function (G) {
  const RC = (G.RC = G.RC || {});
  const short = (k) => (k ? RC.Nom.courseOf(k).short : '');
  const courseName = (k) => (k ? RC.Nom.courseOf(k).name : '');
  const coursesOf = (p) => [...p.codes.map(short), ...p.others].join('; ');
  const flagsOf = (p, sev) => p.flags.filter((f) => !sev || sev.includes(f.sev)).map((f) => f.text).join('; ');

  function decisionsBook(N, lock) {
    const D = RC.NOM.decisions;
    const ed = (n) => Array(n).fill('edit');
    const ph = ['PersonKey', 'Name', 'Mobile', 'SourceCentre', 'SourceTC', 'NominatedCourses', 'TRID', 'NominationStatus', 'ComputedCourse', 'Why', 'Flags',
      'AssignTC', 'AssignCourse', 'Decision', 'TOTStatus', 'TOTDate', 'Notes', 'Eligibility', 'Locked', 'LockedOn', 'FinalTrainerStatus', 'DocumentRemarks'];
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const DV = { Required: 'Considered', Backup: 'Backup', Rejected: 'Not considered' };
    const people = N.people.slice().sort((a, b) => (a.tc || 'ZZ' + a.srcLabel).localeCompare(b.tc || 'ZZ' + b.srcLabel) || (a.course || '').localeCompare(b.course || '') || a.name.localeCompare(b.name));
    const rows = people.map((p) => {
      const d = p.dec || {};
      // CR22: lock = freeze everyone's current outcome (only people with a centre and a status that can be decided)
      const canLock = lock && p.tc && DV[p.status];
      const tc = d.tc || (canLock ? p.tc : ''), crs = d.course ? courseName(d.course) : d.courseRaw || (canLock && p.course ? courseName(p.course) : '');
      const DW = { Required: 'Considered', Backup: 'Backup', Reject: 'Not considered' };
      const dec = (d.decision ? DW[d.decision] : d.decisionRaw) || (canLock ? DV[p.status] : '');
      const locked = canLock || d.locked ? 'Yes' : '', lockedOn = canLock ? today : d.lockedOn || '';
      return [p.key, p.name, p.mobile || p.mobileRaw || '', p.srcLabel, p.srcTC || '', coursesOf(p), p.tr || '', p.nomStatus, short(p.course), p.nomStatus === 'Not considered' ? p.reason || p.why : p.why, flagsOf(p, ['high', 'med']),
        tc, crs, dec, d.tot || d.totRaw || '', d.totDate || '', d.notes || (canLock && p.status === 'Rejected' ? p.reason || '' : ''), d.elig || (p.elig && p.elig.source === 'remark' ? 'Eligible' : ''), locked, lockedOn, p.final || '', p.elig ? p.elig.remark || '' : ''];
    });
    // keep decisions whose person is no longer in the nominations file
    const prev = N.decMap || null;
    if (prev) for (const d of prev.values()) if (!N.by.person.has(d.key)) rows.push([d.key, d.name || '', '', d.centre || '', d.tc || '', '', '', 'Not in current nominations', '', 'Kept from earlier decisions file', '', d.tc || '', d.course ? courseName(d.course) : '', d.decision || '', d.tot || '', d.totDate || '', d.notes || '', d.elig || '', d.locked ? 'Yes' : '', d.lockedOn || '', '', '']);
    const people_sheet = { name: D.peopleSheet, rows: [ph, ...rows], headStyles: [...Array(11).fill(null), ...ed(9), null, null] };
    const ch = ['TCID', 'Centre', 'District', 'CAAFStatus', 'ApproxLatLong', 'BatchesPlanned', 'InspectionStatus', 'InspectionDate', 'BatchesOnboarded', 'Notes', 'Latitude', 'Longitude'];
    const ap = RC.NOM.centreCoords || {};
    const crow = N.centres.map((c) => [c.tc, c.label, c.district, c.caaf, ap[c.tc] ? ap[c.tc].join(', ') : '', c.req, c.inspection === D.defaults.inspection && !c.inspectionDate ? '' : c.inspection, c.inspectionDate || '', c.onboarded || '', c.inspectionNotes || '',
      c.coordExact ? c.latlon[0] : '', c.coordExact ? c.latlon[1] : '']);
    const centres_sheet = { name: D.centresSheet, rows: [ch, ...crow], headStyles: [null, null, null, null, null, null, 'edit', 'edit', 'edit', 'edit', 'edit', 'edit'] };
    const guide = { name: 'Guide', rows: [
      ['Column', 'What to enter'],
      ['Yellow columns', 'Only these are read back. Leave blank to accept the computed outcome.'],
      ['AssignTC', 'TC ID after confirming by phone (needed for Unassigned people, e.g. Belagavi / Chitradurga). Must be a TC in the plan.'],
      ['AssignCourse', 'Course to keep: ' + RC.NOM.courses.map((c) => c.name).join(' | ')],
      ['Decision', 'Considered / Backup / Not considered — Considered counts toward the 1-trainer-per-batch target; blank = automatic. (Older files with Required / Reject are still read.)'],
      ['TOTStatus', 'Normally leave blank — TOT status comes from the TOT workbook. Only to record a result the workbook does not have: Pass / Fail / Absent.'],
      ['TOTDate', 'Date of the TOT result'],
      ['Notes', 'Free text; shown as the reason when Decision = Not considered (e.g. Resigned)'],
      ['Eligibility', 'Eligible / Not eligible — blank = Not reviewed. This is the place to record eligibility; it overrides an Eligibility column in the TOT workbook. On export, people whose document remark is exactly "Ok" are filled in as Eligible — change it if that is wrong. DocumentRemarks and FinalTrainerStatus are for reference only.'],
      ['Locked / LockedOn', 'Yes = this person\'s Decision, AssignCourse and AssignTC are fixed; new files never change them. Written by "Lock allocation" on the Exports page.'],
      ['InspectionStatus', D.inspectionValues.join(' / ') + ' (Centres sheet; blank = ' + D.defaults.inspection + ')'],
      ['BatchesOnboarded', 'Centres sheet: number of this centre\'s batches whose students are onboarded (0 to BatchesPlanned). Feeds the Students onboarded gate.'],
      ['Latitude / Longitude', 'Centres sheet: exact map pin in decimal degrees (e.g. 12.9902, 77.5521), e.g. from the CAAF geo-tagged photo. Blank = approximate town-level pin (ApproxLatLong).'],
      ['PersonKey', 'Do not edit. Mobile number, or N:<name>@<centre> when the mobile is missing. Decisions follow the person across new nomination files.'],
      ['File name', `Keep the name starting with ${RC.brand().filePrefix}_Decisions and save it in the data folder. The newest one is used.`],
    ] };
    const meta = { name: 'Meta', rows: [['Key', 'Value'], ['FileType', 'nomDecisions'], ['Generated', new Date()], ['NominationsFile', N.sources.nominations.name], ['PlanFile', N.sources.plan.name]] };
    return RC.Xlsx.write([people_sheet, centres_sheet, guide, meta]);
  }

  function cleanBook(N) {
    const sum = [['TC ID', 'Centre', 'District', 'CAAF status', 'Inspection', 'Trainers required', 'Nominations received', 'Unique people', 'Considered', 'Gap', 'Backup', 'Not considered', 'Possible unassigned', 'Considered with TR ID', 'TOT passed', 'Status',
      ...RC.NOM.courses.flatMap((c) => [c.short + ' required', c.short + ' considered'])]];
    for (const c of N.centres) sum.push([c.tc, c.label, c.district, c.caaf, c.inspection, c.req, c.rows, c.unique, c.filled, c.gap, c.backup, c.rejected, c.unassignedHere.length, c.withTR, c.tot, c.state,
      ...RC.NOM.courses.flatMap((k) => { const b = c.byCourse.find((x) => x.code === k.code); return b ? [b.req, b.filled] : ['', '']; })]);
    const m = N.m;
    sum.push([]); sum.push(['Total', '', '', '', '', m.required, m.received, m.unique, m.filled, m.gap, m.backup, m.rejected, m.unassigned, m.withTR, m.tot]);
    const ph = ['TC ID', 'Centre', 'Course', 'Name', 'Mobile', 'TR ID', 'Email', 'DOB', 'Qualification', 'Industrial exp (yrs)', 'Teaching exp (yrs)', 'Total exp (yrs)', 'TOT status', 'TOT requested for', 'TOT requested on', 'TR ID in nominations', 'Nomination status', 'Why', 'Eligibility', 'Final trainer status', 'Flags'];
    const prow = (p) => { const d = p.detail || {}; return [p.tc || '', p.centre ? p.centre.label : p.srcLabel, short(p.course), p.name, p.mobile || p.mobileRaw || '', p.tr || '', d.email || '', d.dob || '', d.qual || '', d.indExp ?? '', d.teachExp ?? '', d.totExp ?? '', p.totStatus, p.totReqs.map((t) => (t.code ? RC.Nom.courseOf(t.code).tot : t.qpRaw)).join('; '), p.totReqDate || '', p.trMismatch ? p.trNom : p.trSrc === 'portal' && !p.trNom ? '(missing)' : '', p.nomStatus, p.reason || p.why, p.elig.value, p.final, flagsOf(p)]; };
    const byStatus = (s) => N.people.filter((p) => p.status === s).sort((a, b) => (a.tc || '').localeCompare(b.tc || '') || (a.course || '').localeCompare(b.course || ''));
    const ex = [['Severity', 'Flag', 'Name', 'Mobile', 'Centre', 'Status', 'Detail']];
    for (const p of N.people) for (const f of p.flags) ex.push([f.sev, f.code, p.name, p.mobile || p.mobileRaw || '', p.centre ? p.centre.label : p.srcLabel, p.nomStatus, f.text]);
    const iss = [['Level', 'File', 'Sheet', 'Row', 'Column', 'Issue'], ...N.issues.map((i) => [i.level, i.file || '', i.sheet || '', i.row || '', i.field || '', i.msg])];
    const meta = [['Key', 'Value'], ['Nominations as of', N.asOf], ['Generated', new Date()], ['Plan file', N.sources.plan.name], ['Nominations file', N.sources.nominations.name], ['Decisions file', N.sources.decisions ? N.sources.decisions.name : 'none'], ['TOT request file', N.sources.tot ? N.sources.tot.name : 'none'],
      ['Rule', `1 trainer per batch (target / ${RC.NOM.rules.seatsPerBatch}); extras kept as backup; courses not run at the centre not considered; multi-course person kept on the course with the biggest shortfall`]];
    return RC.Xlsx.write([
      { name: 'Summary', rows: sum }, { name: 'Considered trainers', rows: [ph, ...byStatus('Required').map(prow)] },
      { name: 'Backup', rows: [ph, ...byStatus('Backup').map(prow)] }, { name: 'Not considered', rows: [ph, ...byStatus('Rejected').map(prow)] },
      { name: 'Unassigned', rows: [ph, ...byStatus('Unassigned').concat(byStatus('Not in plan')).map(prow)] },
      { name: 'TOT requests', rows: [['TR ID (portal)', 'Name (portal)', 'Mobile (portal)', 'TOT requested for', 'Requested on', 'Matched person', 'Matched on', 'Status', 'Considered course', 'TOT status', 'TR ID in nominations', 'Check'],
        ...(N.totRows || []).map((t) => { const p = t.person; const ok = p && (p.status === 'Required' || p.status === 'Backup');
          return [t.tr || '', t.name, t.mobile || t.mobileRaw || '', t.code ? RC.Nom.courseOf(t.code).tot : t.qpRaw, t.requested || '', p ? p.name : '', t.how || '', p ? p.nomStatus : 'Not in nominations', ok ? short(p.course) : '', p ? p.totStatus : '', p ? p.trNom || '' : '',
            !p ? 'Not in nominations' : !ok ? 'Person not considered' : !t.code ? 'Not a ' + RC.brand().courseWord : t.code === p.course ? 'OK' : p.totReqOk ? 'Extra request' : 'Wrong course']; })] },
      { name: 'Exceptions', rows: ex }, { name: 'Data checks', rows: iss }, { name: 'Meta', rows: meta },
    ]);
  }

  function download(blob, name) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function run(kind) {
    const N = RC.state.N; if (!N) return;
    const d = RC.fmt.iso(new Date()), asof = RC.fmt.iso(N.asOf);
    if (kind === 'decisions') download(decisionsBook(N), `${RC.brand().filePrefix}_Decisions_${d}.xlsx`);
    if (kind === 'lock') download(decisionsBook(N, true), `${RC.brand().filePrefix}_Decisions_${d}_locked.xlsx`);
    if (kind === 'clean') download(cleanBook(N), `${RC.brand().filePrefix}_Nominations_Clean_asof_${asof}.xlsx`);
  }

  RC.NomExport = { decisionsBook, cleanBook, run };
})(typeof window !== 'undefined' ? window : globalThis);
