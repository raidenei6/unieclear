import assert from "node:assert/strict";
import test from "node:test";
import { expandCollegeDeanRoles, matchesCollege } from "../lib/college-clearance.ts";

const cte = { id: 42, college_key: "cte", title: "College of Teacher Education" };
const csm = { id: 73, college_key: "csm", title: "College of Science and Management" };

test("CTE students match their dean using a college key or full title", () => {
  for (const value of ["CTE", " cTe ", "College of Teacher Education"]) {
    assert.equal(matchesCollege(value, cte), true);
    assert.equal(matchesCollege(value, csm), false);
  }
  for (const value of [null, undefined, "", "CSM", "Unknown College"]) {
    assert.equal(matchesCollege(value, cte), false);
  }
  assert.equal(matchesCollege("CTE", undefined), false);
});

test("registrar dean slots retain each account's identity and college", () => {
  const slots = expandCollegeDeanRoles([
    { officeKey: "dean", title: "College Dean" },
    { officeKey: "library", title: "Library" },
  ], [
    { ismis_id: 546586, first_name: "Aimee", last_name: "Tubo", college_id: cte.id },
    // Matching names must not cause a slot to use the other dean's account.
    { ismis_id: 999999, first_name: "Aimee", last_name: "Tubo", college_id: csm.id },
    { ismis_id: 888888, first_name: "Unassigned", last_name: "Dean", college_id: null },
  ]);
  assert.deepEqual(slots.map(slot => [slot.officeKey, slot.collegeId, slot.staffIsmisId]), [
    ["dean", 42, 546586], ["dean", 73, 999999], ["library", null, null],
  ]);
  const students = [{ college: "CTE", course: "BEED" }, { college: "CSM", course: "BSCS" }];
  assert.deepEqual(students.filter(student => matchesCollege(student.college, cte)).map(s => s.course), ["BEED"]);
});
