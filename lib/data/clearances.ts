import { getOfficeLabel, OFFICE_DEPARTMENTS } from "@/lib/constants";
import { listRosterForClearance } from "@/lib/data/student-roster";
import type { ClearanceCycle, EvaluationStudent } from "@/types/eclearance";

type CreateClearanceData = {
  schoolYear: string;
  semester: string;
  campus: string;
};

type ClearanceOfficeSlot = {
  officeId: number;
  clearanceId: number;
  officeKey: string;
  officeName: string;
};

type OfficeEvaluationRecord = {
  id: number;
  clearanceId: number;
  officeKey: string;
  studentId: string;
  name: string;
  course: string;
  year: string;
  status: string;
  remarks: string;
};

const cycles: ClearanceCycle[] = [];

const officeSlots: ClearanceOfficeSlot[] = [];
const evaluations: OfficeEvaluationRecord[] = [];

let nextCycleId = 1;
let nextOfficeId = 1;
let nextEvaluationId = 1;

function syncCycleStats(clearanceId: number) {
  const cycle = cycles.find((c) => c.id === clearanceId);
  if (!cycle) return;

  const cycleEvals = evaluations.filter((e) => e.clearanceId === clearanceId);
  const studentIds = [...new Set(cycleEvals.map((e) => e.studentId))];

  let fullyCleared = 0;
  for (const studentId of studentIds) {
    const studentEvals = cycleEvals.filter((e) => e.studentId === studentId);
    if (
      studentEvals.length > 0 &&
      studentEvals.every((e) => e.status === "Cleared")
    ) {
      fullyCleared++;
    }
  }

  cycle.students = studentIds.length;
  cycle.cleared = fullyCleared;
}

async function enrollStudentsForClearance(
  clearanceId: number,
  campus: string
) {
  const students = await listRosterForClearance(campus);
  const slots = officeSlots.filter((s) => s.clearanceId === clearanceId);

  for (const student of students) {
    for (const slot of slots) {
      evaluations.push({
        id: nextEvaluationId++,
        clearanceId,
        officeKey: slot.officeKey,
        studentId: student.studentId,
        name: student.name,
        course: student.course,
        year: student.year,
        status: "Pending",
        remarks: "",
      });
    }
  }

  syncCycleStats(clearanceId);
}

// Clearances are created by registrars; roster must be uploaded by admin first.

export function listClearancesByCampus(campus: string): ClearanceCycle[] {
  return cycles
    .filter((c) => c.campus === campus)
    .sort((a, b) => b.id - a.id);
}

export function getActiveClearance(campus: string): ClearanceCycle | null {
  return (
    cycles.find((c) => c.campus === campus && c.status === "Active") ?? null
  );
}

export function getClearanceByPeriod(
  campus: string,
  schoolYear: string,
  semester: string
): ClearanceCycle | null {
  return (
    cycles.find(
      (c) =>
        c.campus === campus &&
        c.schoolYear === schoolYear &&
        c.semester === semester
    ) ?? null
  );
}

export function getClearanceById(
  campus: string,
  clearanceId: number
): ClearanceCycle | null {
  return (
    cycles.find((c) => c.campus === campus && c.id === clearanceId) ?? null
  );
}

function assertNoDuplicatePeriod(
  campus: string,
  schoolYear: string,
  semester: string,
  excludeId?: number
): void {
  const duplicate = cycles.find(
    (c) =>
      c.campus === campus &&
      c.schoolYear === schoolYear &&
      c.semester === semester &&
      c.id !== excludeId
  );
  if (duplicate) {
    throw new Error(
      "A clearance for this school year and semester already exists."
    );
  }
}

function deactivateOtherActiveClearances(campus: string, exceptId?: number) {
  for (const cycle of cycles) {
    if (
      cycle.campus === campus &&
      cycle.status === "Active" &&
      cycle.id !== exceptId
    ) {
      cycle.status = "Inactive";
    }
  }
}

function removeClearanceData(clearanceId: number) {
  for (let i = evaluations.length - 1; i >= 0; i--) {
    if (evaluations[i].clearanceId === clearanceId) {
      evaluations.splice(i, 1);
    }
  }
  for (let i = officeSlots.length - 1; i >= 0; i--) {
    if (officeSlots[i].clearanceId === clearanceId) {
      officeSlots.splice(i, 1);
    }
  }
}

async function rosterAsEvaluationStudents(
  campus: string
): Promise<EvaluationStudent[]> {
  const roster = await listRosterForClearance(campus);
  return roster.map((s, index) => ({
    id: -(index + 1),
    studentId: s.studentId,
    name: s.name,
    course: s.course,
    year: s.year,
    status: "Pending",
    remarks: "",
  }));
}

export async function createClearance(
  input: CreateClearanceData
): Promise<ClearanceCycle> {
  assertNoDuplicatePeriod(input.campus, input.schoolYear, input.semester);
  deactivateOtherActiveClearances(input.campus);

  const cycle: ClearanceCycle = {
    id: nextCycleId++,
    schoolYear: input.schoolYear,
    semester: input.semester,
    campus: input.campus,
    status: "Active",
    students: 0,
    cleared: 0,
  };
  cycles.unshift(cycle);

  for (const office of OFFICE_DEPARTMENTS) {
    officeSlots.push({
      officeId: nextOfficeId++,
      clearanceId: cycle.id,
      officeKey: office.value,
      officeName: getOfficeLabel(office.value),
    });
  }

  await enrollStudentsForClearance(cycle.id, input.campus);
  return cycle;
}

export function updateClearance(
  campus: string,
  clearanceId: number,
  input: Pick<CreateClearanceData, "schoolYear" | "semester">
): ClearanceCycle {
  const cycle = getClearanceById(campus, clearanceId);
  if (!cycle) {
    throw new Error("Clearance not found.");
  }

  assertNoDuplicatePeriod(
    campus,
    input.schoolYear,
    input.semester,
    clearanceId
  );

  cycle.schoolYear = input.schoolYear;
  cycle.semester = input.semester;
  return cycle;
}

export function setClearanceStatus(
  campus: string,
  clearanceId: number,
  active: boolean
): ClearanceCycle {
  const cycle = getClearanceById(campus, clearanceId);
  if (!cycle) {
    throw new Error("Clearance not found.");
  }

  if (active) {
    deactivateOtherActiveClearances(campus, clearanceId);
    cycle.status = "Active";
  } else {
    cycle.status = "Inactive";
  }

  return cycle;
}

export function deleteClearance(campus: string, clearanceId: number): void {
  const index = cycles.findIndex(
    (c) => c.campus === campus && c.id === clearanceId
  );
  if (index < 0) {
    throw new Error("Clearance not found.");
  }

  cycles.splice(index, 1);
  removeClearanceData(clearanceId);
}

export async function listOfficeEvaluations(
  campus: string,
  officeKey: string,
  filters?: { schoolYear?: string; semester?: string }
): Promise<{
  clearance: ClearanceCycle | null;
  students: EvaluationStudent[];
  activeClearance: ClearanceCycle | null;
  periods: ClearanceCycle[];
  canEdit: boolean;
  isRosterPreview: boolean;
}> {
  const periods = listClearancesByCampus(campus);
  const activeClearance = getActiveClearance(campus);

  const schoolYear = filters?.schoolYear;
  const semester = filters?.semester;

  let clearance: ClearanceCycle | null = null;
  if (schoolYear && semester) {
    clearance = getClearanceByPeriod(campus, schoolYear, semester);
  } else if (activeClearance) {
    clearance = activeClearance;
  }

  if (!clearance) {
    const rosterStudents = await rosterAsEvaluationStudents(campus);
    const hasRosterPreview =
      Boolean(schoolYear && semester) && rosterStudents.length > 0;

    return {
      clearance: null,
      students: hasRosterPreview ? rosterStudents : [],
      activeClearance,
      periods,
      canEdit: false,
      isRosterPreview: hasRosterPreview,
    };
  }

  const students = evaluations
    .filter(
      (e) => e.clearanceId === clearance.id && e.officeKey === officeKey
    )
    .map((e) => ({
      id: e.id,
      studentId: e.studentId,
      name: e.name,
      course: e.course,
      year: e.year,
      status: e.status,
      remarks: e.remarks,
    }));

  const canEdit =
    activeClearance !== null &&
    clearance.id === activeClearance.id &&
    clearance.status === "Active";

  return {
    clearance,
    students,
    activeClearance,
    periods,
    canEdit,
    isRosterPreview: false,
  };
}

export function updateOfficeEvaluation(
  evaluationId: number,
  officeKey: string,
  campus: string,
  status: string,
  remarks: string
): void {
  const clearance = getActiveClearance(campus);
  if (!clearance) {
    throw new Error("No active clearance for your campus.");
  }

  const record = evaluations.find((e) => e.id === evaluationId);
  if (!record || record.clearanceId !== clearance.id) {
    throw new Error("Evaluation not found.");
  }
  if (record.officeKey !== officeKey) {
    throw new Error("You can only evaluate students for your office.");
  }

  record.status = status;
  record.remarks = remarks;
  syncCycleStats(clearance.id);
}
