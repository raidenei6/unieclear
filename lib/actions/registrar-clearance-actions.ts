"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import {
  createClearance,
  deleteClearance,
  setClearanceStatus,
  updateClearance,
} from "@/lib/data/clearances";
import { requireRole } from "@/lib/middleware/auth";
import { ROLES } from "@/lib/constants";
import { logServerError } from "@/lib/logging";
import {
  CreateClearanceSchema,
  UpdateClearanceSchema,
} from "@/lib/validators/clearance";
import type {
  ClearanceCycle,
  CreateClearanceInput,
  UpdateClearanceInput,
} from "@/types/eclearance";

function revalidateClearancePaths() {
  revalidatePath("/registrar/dashboard");
  revalidatePath("/office/dashboard");
  revalidatePath("/registrar/monitoring");
}

async function requireRegistrarCampus(): Promise<string> {
  await requireRole(ROLES.REGISTRAR);
  const session = await getSession();
  const campus = session?.campus;
  if (!campus) {
    throw new Error("Your account has no assigned campus.");
  }
  return campus;
}

export async function createClearanceCycle(
  data: CreateClearanceInput
): Promise<ClearanceCycle> {
  const campus = await requireRegistrarCampus();
  const validated = CreateClearanceSchema.parse({
    ...data,
    campus,
  });

  try {
    const cycle = await createClearance(validated);
    revalidateClearancePaths();
    return cycle;
  } catch (error) {
    logServerError("registrar.clearances.create", error);
    throw error;
  }
}

export async function updateClearanceCycle(
  data: UpdateClearanceInput
): Promise<ClearanceCycle> {
  const campus = await requireRegistrarCampus();
  const validated = UpdateClearanceSchema.parse({
    ...data,
    campus,
  });

  try {
    const cycle = updateClearance(campus, validated.id, {
      schoolYear: validated.schoolYear,
      semester: validated.semester,
    });
    revalidateClearancePaths();
    return cycle;
  } catch (error) {
    logServerError("registrar.clearances.update", error);
    throw error;
  }
}

export async function setClearanceCycleStatus(
  clearanceId: number,
  active: boolean
): Promise<ClearanceCycle> {
  const campus = await requireRegistrarCampus();

  try {
    const cycle = setClearanceStatus(campus, clearanceId, active);
    revalidateClearancePaths();
    return cycle;
  } catch (error) {
    logServerError("registrar.clearances.status", error);
    throw error;
  }
}

export async function deleteClearanceCycle(clearanceId: number): Promise<void> {
  const campus = await requireRegistrarCampus();

  try {
    deleteClearance(campus, clearanceId);
    revalidateClearancePaths();
  } catch (error) {
    logServerError("registrar.clearances.delete", error);
    throw error;
  }
}
