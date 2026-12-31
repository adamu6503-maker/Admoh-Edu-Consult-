import type {
  MockConfig,
  MockGradeBand,
  MockScoreRecord,
  StudentRecord,
} from '../../types/auth';

export function isBasic9ClassName(className: string): boolean {
  const trimmed = (className || '').trim();
  return /^basic\s*9(\b|\s|-)/i.test(trimmed) || /^jhs\s*3(\b|\s|-)/i.test(trimmed);
}

export function slugifySchoolName(name: string): string {
  return (
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'school'
  );
}

export function computeBeceGrade(
  mark: number,
  grading: MockGradeBand[],
): { grade: number; remark: string } {
  const rounded = Math.round(mark);
  const match = grading.find((b) => rounded >= b.minScore && rounded <= b.maxScore);
  if (match) return { grade: match.grade, remark: match.remark };
  const sorted = [...grading].sort((a, b) => b.minScore - a.minScore);
  if (sorted.length > 0) {
    if (rounded >= sorted[0].minScore) {
      return { grade: sorted[0].grade, remark: sorted[0].remark };
    }
    const last = sorted[sorted.length - 1];
    return { grade: last.grade, remark: last.remark };
  }
  return { grade: 9, remark: 'Lowest' };
}

export function ordinalRank(rank: number): string {
  const mod100 = rank % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${rank}th`;
  switch (rank % 10) {
    case 1:
      return `${rank}st`;
    case 2:
      return `${rank}nd`;
    case 3:
      return `${rank}rd`;
    default:
      return `${rank}th`;
  }
}

export interface CompiledMockRow {
  student: StudentRecord;
  subjectResults: Record<string, { mark: number; grade: number; remark: string } | null>;
  coreSum: number;
  coreScoredCount: number;
  coreTotalCount: number;
  bestElectives: Array<{ subjectName: string; mark: number; grade: number }>;
  bestTwoElectivesSum: number;
  totalAggregate: number | null; // null if incomplete (<4 core or <2 electives scored)
  partialAggregate: number;
  sixSubjectsRawTotal: number;
  complete: boolean;
  positionLabel: string;
}

/**
 * Compiles the Basic 9 BECE Master List using all 4 core subjects + best 2 electives
 * (lowest numeric grades; ties broken by highest raw mark).
 */
export function compileMockMasterList(
  students: StudentRecord[],
  mockConfig: MockConfig,
  mockScores: MockScoreRecord[],
): CompiledMockRow[] {
  const basic9Students = students
    .filter((s) => isBasic9ClassName(s.className))
    .sort((a, b) => a.name.localeCompare(b.name));

  const coreSubjects = mockConfig.subjects.filter((s) => s.category === 'core');
  const electiveSubjects = mockConfig.subjects.filter((s) => s.category === 'elective');

  const rows: CompiledMockRow[] = basic9Students.map((student) => {
    const stuScores = mockScores.filter((sc) => sc.studentRecordId === student.id);
    const subjectResults: Record<string, { mark: number; grade: number; remark: string } | null> =
      {};

    for (const sub of mockConfig.subjects) {
      const found = stuScores.find(
        (sc) => sc.subjectName.toLowerCase() === sub.name.toLowerCase(),
      );
      if (found) {
        const graded = computeBeceGrade(found.mark, mockConfig.grading);
        subjectResults[sub.name] = {
          mark: found.mark,
          grade: graded.grade,
          remark: graded.remark,
        };
      } else {
        subjectResults[sub.name] = null;
      }
    }

    let coreSum = 0;
    let coreScoredCount = 0;
    let coreRawTotal = 0;
    for (const core of coreSubjects) {
      const res = subjectResults[core.name];
      if (res) {
        coreSum += res.grade;
        coreRawTotal += res.mark;
        coreScoredCount += 1;
      }
    }

    const scoredElectives = electiveSubjects
      .map((el) => {
        const res = subjectResults[el.name];
        return res
          ? { subjectName: el.name, mark: res.mark, grade: res.grade }
          : null;
      })
      .filter((x): x is { subjectName: string; mark: number; grade: number } => Boolean(x))
      .sort((a, b) => (a.grade !== b.grade ? a.grade - b.grade : b.mark - a.mark));

    const bestElectives = scoredElectives.slice(0, 2);
    const bestTwoElectivesSum = bestElectives.reduce((sum, item) => sum + item.grade, 0);
    const electivesRawTotal = bestElectives.reduce((sum, item) => sum + item.mark, 0);

    const requiredCoreCount = Math.min(4, coreSubjects.length);
    const complete =
      coreScoredCount >= requiredCoreCount &&
      requiredCoreCount > 0 &&
      bestElectives.length === 2;

    const partialAggregate = coreSum + bestTwoElectivesSum;

    return {
      student,
      subjectResults,
      coreSum,
      coreScoredCount,
      coreTotalCount: requiredCoreCount,
      bestElectives,
      bestTwoElectivesSum,
      totalAggregate: complete ? partialAggregate : null,
      partialAggregate,
      sixSubjectsRawTotal: Math.round((coreRawTotal + electivesRawTotal) * 10) / 10,
      complete,
      positionLabel: '—',
    };
  });

  // Sort: complete students first by lowest aggregate, then highest 6-subject raw mark
  rows.sort((a, b) => {
    if (a.complete && !b.complete) return -1;
    if (!a.complete && b.complete) return 1;
    if (a.complete && b.complete) {
      if ((a.totalAggregate ?? 99) !== (b.totalAggregate ?? 99)) {
        return (a.totalAggregate ?? 99) - (b.totalAggregate ?? 99);
      }
      if (a.sixSubjectsRawTotal !== b.sixSubjectsRawTotal) {
        return b.sixSubjectsRawTotal - a.sixSubjectsRawTotal;
      }
    }
    return a.student.name.localeCompare(b.student.name);
  });

  // Assign competition ranks for complete rows
  let rank = 0;
  let prevAgg: number | null = null;
  let prevRaw: number | null = null;
  rows.forEach((row, idx) => {
    if (!row.complete || row.totalAggregate === null) {
      row.positionLabel = '—';
      return;
    }
    if (row.totalAggregate !== prevAgg || row.sixSubjectsRawTotal !== prevRaw) {
      rank = idx + 1;
      prevAgg = row.totalAggregate;
      prevRaw = row.sixSubjectsRawTotal;
    }
    row.positionLabel = ordinalRank(rank);
  });

  return rows;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  // Neutralize Excel formula injection if a user-controlled text begins with = + - @
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function downloadMockMasterCsv(
  schoolName: string,
  mockConfig: MockConfig,
  rows: CompiledMockRow[],
): void {
  const headers: string[] = ['Position', 'Student Name', 'Student ID', 'Class'];
  for (const sub of mockConfig.subjects) {
    headers.push(`${sub.name} Mark`);
    headers.push(`${sub.name} Grade`);
  }
  headers.push('Core 4 Sum', 'Best 2 Electives', 'Total Aggregate', 'Status');

  const lines: string[] = [headers.map(escapeCsvCell).join(',')];

  for (const row of rows) {
    const cells: Array<string | number> = [
      row.positionLabel,
      row.student.name,
      row.student.studentId || '',
      row.student.className,
    ];
    for (const sub of mockConfig.subjects) {
      const res = row.subjectResults[sub.name];
      cells.push(res ? res.mark : '');
      cells.push(res ? res.grade : '');
    }
    const bestElLabel = row.bestElectives
      .map((e) => `${e.subjectName} (${e.grade})`)
      .join(' + ');
    cells.push(
      row.coreScoredCount > 0 ? row.coreSum : '',
      bestElLabel,
      row.totalAggregate !== null ? row.totalAggregate : '',
      row.complete ? 'Complete' : 'Incomplete',
    );
    lines.push(cells.map(escapeCsvCell).join(','));
  }

  // UTF-8 BOM ensures Excel opens names/symbols cleanly
  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const slug = slugifySchoolName(schoolName);
  const titleSlug = slugifySchoolName(mockConfig.title);
  link.href = url;
  link.download = `${slug}-${titleSlug}-master-list.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
