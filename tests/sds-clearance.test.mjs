import assert from "node:assert/strict";
import test from "node:test";
import { getSdsClearability } from "../lib/sds-clearance.ts";

const offices = [
  { office_id: 1, office_key: "dean", office_name: "CSM Dean" },
  { office_id: 2, office_key: "dean", office_name: "CTE Dean" },
  { office_id: 3, office_key: "student_development_services", office_name: "SDS" },
  { office_id: 4, office_key: "library", office_name: "Library" },
];

for (const type of ["non_graduating", "graduating"]) {
  test(`${type} checks the student's assigned dean, even when another dean is listed first`, () => {
    assert.deepEqual(getSdsClearability(type, offices, [
      { office_id: 2, status: "cleared" }, { office_id: 3, status: "pending" },
    ]), { clearable: true });
    assert.deepEqual(getSdsClearability(type, offices, [
      { office_id: 2, status: "pending" },
    ]), { clearable: false, pendingOffices: ["Dean"] });
  });
}

test("missing dean assignment requires configuration rather than reporting approval", () => {
  assert.deepEqual(getSdsClearability("non_graduating", offices, []), {
    clearable: false, pendingOffices: ["Dean (Not Configured)"],
  });
});

test("internal clearance checks assigned offices and excludes SDS itself", () => {
  assert.deepEqual(getSdsClearability("internal", offices, [
    { office_id: 2, status: "cleared" }, { office_id: 3, status: "pending" },
    { office_id: 4, status: "hold" }, { office_id: 999, status: "pending" },
  ]), { clearable: false, pendingOffices: ["Library"] });
  assert.deepEqual(getSdsClearability("internal", offices, [
    { office_id: 2, status: "cleared" }, { office_id: 3, status: "pending" },
  ]), { clearable: true });
});
