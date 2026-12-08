import {
  EmployeeStatus,
  PerformanceEvaluationStatus,
  PerformanceEvaluationType,
  ReportingLineType,
} from '@prisma/client';
import { reassignReportsIfLeaderVacant } from './leader-succession';

type EmployeeRow = {
  id: string;
  companyId: string;
  positionId: string | null;
  status: EmployeeStatus;
  deletedAt: Date | null;
};

type LineRow = {
  id: string;
  companyId: string;
  employeeId: string;
  managerEmployeeId: string;
  type: ReportingLineType;
};

type EvaluationRow = {
  companyId: string;
  employeeId: string;
  type: PerformanceEvaluationType;
  evaluatorEmployeeId: string;
  status: PerformanceEvaluationStatus;
};

function isNotFilter(value: unknown): value is { not: unknown } {
  return Boolean(value) && typeof value === 'object' && 'not' in value;
}

function matches(row: Record<string, unknown>, where: Record<string, unknown>) {
  return Object.entries(where).every(([key, value]) => {
    if (isNotFilter(value)) return row[key] !== value.not;
    return row[key] === value;
  });
}

function fakeDb(seed: {
  employees: EmployeeRow[];
  lines: LineRow[];
  evaluations: EvaluationRow[];
}) {
  return {
    employee: {
      findFirst: ({ where }: { where: Record<string, unknown> }) =>
        Promise.resolve(
          seed.employees.find((row) => matches(row, where)) ?? null,
        ),
    },
    employeeReportingLine: {
      findFirst: ({ where }: { where: Record<string, unknown> }) =>
        Promise.resolve(seed.lines.find((row) => matches(row, where)) ?? null),
      findMany: ({ where }: { where: Record<string, unknown> }) =>
        Promise.resolve(seed.lines.filter((row) => matches(row, where))),
      delete: ({ where }: { where: { id: string } }) => {
        const index = seed.lines.findIndex((row) => row.id === where.id);
        if (index >= 0) seed.lines.splice(index, 1);
        return Promise.resolve();
      },
      create: ({ data }: { data: Omit<LineRow, 'id'> }) => {
        seed.lines.push({ ...data, id: `line-${seed.lines.length + 1}` });
        return Promise.resolve();
      },
    },
    performanceEvaluation: {
      updateMany: ({
        where,
        data,
      }: {
        where: Record<string, unknown>;
        data: { evaluatorEmployeeId: string };
      }) => {
        for (const row of seed.evaluations) {
          if (matches(row, where)) {
            row.evaluatorEmployeeId = data.evaluatorEmployeeId;
          }
        }
        return Promise.resolve();
      },
    },
  };
}

describe('reassignReportsIfLeaderVacant', () => {
  it('moves direct reports and open manager evaluations to the superior', async () => {
    const lines: LineRow[] = [
      {
        id: 'up',
        companyId: 'co',
        employeeId: 'leader',
        managerEmployeeId: 'boss',
        type: ReportingLineType.DIRECT,
      },
      {
        id: 'down-1',
        companyId: 'co',
        employeeId: 'report-1',
        managerEmployeeId: 'leader',
        type: ReportingLineType.DIRECT,
      },
      {
        id: 'down-2',
        companyId: 'co',
        employeeId: 'report-2',
        managerEmployeeId: 'leader',
        type: ReportingLineType.DIRECT,
      },
    ];
    const evaluations: EvaluationRow[] = [
      {
        companyId: 'co',
        employeeId: 'report-1',
        type: PerformanceEvaluationType.MANAGER,
        evaluatorEmployeeId: 'leader',
        status: PerformanceEvaluationStatus.PENDING,
      },
      {
        companyId: 'co',
        employeeId: 'report-2',
        type: PerformanceEvaluationType.MANAGER,
        evaluatorEmployeeId: 'leader',
        status: PerformanceEvaluationStatus.SUBMITTED,
      },
    ];
    const db = fakeDb({
      employees: [
        {
          id: 'leader',
          companyId: 'co',
          positionId: 'pos',
          status: EmployeeStatus.INACTIVE,
          deletedAt: null,
        },
      ],
      lines,
      evaluations,
    });

    const moved = await reassignReportsIfLeaderVacant(
      db as never,
      'co',
      'leader',
    );

    expect(moved).toBe(2);
    expect(
      lines
        .filter(
          (row) =>
            row.employeeId === 'report-1' || row.employeeId === 'report-2',
        )
        .map((row) => row.managerEmployeeId),
    ).toEqual(['boss', 'boss']);
    expect(evaluations[0]?.evaluatorEmployeeId).toBe('boss');
    expect(evaluations[1]?.evaluatorEmployeeId).toBe('leader');
  });

  it('does nothing while another person still occupies the position', async () => {
    const lines: LineRow[] = [
      {
        id: 'down',
        companyId: 'co',
        employeeId: 'report-1',
        managerEmployeeId: 'leader',
        type: ReportingLineType.DIRECT,
      },
    ];
    const db = fakeDb({
      employees: [
        {
          id: 'leader',
          companyId: 'co',
          positionId: 'pos',
          status: EmployeeStatus.INACTIVE,
          deletedAt: null,
        },
        {
          id: 'replacement',
          companyId: 'co',
          positionId: 'pos',
          status: EmployeeStatus.ACTIVE,
          deletedAt: null,
        },
      ],
      lines,
      evaluations: [],
    });

    const moved = await reassignReportsIfLeaderVacant(
      db as never,
      'co',
      'leader',
    );

    expect(moved).toBe(0);
    expect(lines[0]?.managerEmployeeId).toBe('leader');
  });
});
