import assert from "node:assert/strict";
import test from "node:test";
import { summarizeClearanceProgress, officeApprovalPercentage, formatApprovalPercentage } from "../lib/clearance-progress.ts";

test("one office approval among 25 students shows progress without counting a fully cleared student", () => {
  const students = Array.from({ length: 25 }, (_, student) =>
    Array.from({ length: 4 }, (_, office) => ({ status: student === 0 && office === 0 ? "cleared" : "pending" })));
  const summary = summarizeClearanceProgress(students);
  assert.deepEqual(summary, { students: 25, cleared: 0, approvedOffices: 1, totalOffices: 100 });
  assert.equal(formatApprovalPercentage(officeApprovalPercentage(summary.approvedOffices, summary.totalOffices)), "1%");
});

test("count assigned offices per student and require every assigned office for full clearance", () => {
  assert.deepEqual(summarizeClearanceProgress([
    [{ status: "cleared" }, { status: "cleared" }],
    [{ status: "hold" }, { status: "not_cleared" }, { status: "pending" }],
    [],
  ]), { students: 3, cleared: 1, approvedOffices: 2, totalOffices: 5 });
  assert.deepEqual(summarizeClearanceProgress([]), { students: 0, cleared: 0, approvedOffices: 0, totalOffices: 0 });
  assert.equal(officeApprovalPercentage(0, 0), 0);
  assert.equal(officeApprovalPercentage(4, 4), 100);
});

test("small amounts of progress remain visible", () => {
  assert.equal(formatApprovalPercentage(officeApprovalPercentage(1, 300)), "0.3%");
  assert.equal(formatApprovalPercentage(officeApprovalPercentage(1, 10000)), "<0.1%");
});
