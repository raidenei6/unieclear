"use client";

import { useState } from "react";
import { Plus, X, UserPlus } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/shared/eclearance/Card";
import { Button } from "@/components/shared/eclearance/Button";
import { Input } from "@/components/shared/eclearance/Input";
import { Badge } from "@/components/shared/eclearance/Badge";
import {
  addCountersigner,
  removeCountersigner,
  getOfficeCountersigners,
} from "@/lib/actions/admin-countersigner-actions";

interface Countersigner {
  id: number;
  office_id: number;
  staff_ismis_id: number;
  staff_users: {
    ismis_id: number;
    first_name: string;
    last_name: string;
    middle_name: string | null;
    office: string | null;
  };
  assigned_at: string;
}

interface AdminCountersignerPanelProps {
  officeId: number;
  officeName: string;
  initialCountersigners?: Countersigner[];
  availableStaff?: Array<{
    ismis_id: number;
    first_name: string;
    last_name: string;
    middle_name: string | null;
    office: string | null;
  }>;
}

export function AdminCountersignerPanel({
  officeId,
  officeName,
  initialCountersigners = [],
  availableStaff = [],
}: AdminCountersignerPanelProps) {
  const [countersigners, setCountersigners] = useState<Countersigner[]>(initialCountersigners);
  const [showAdd, setShowAdd] = useState(false);
  const [selectedStaffId, setSelectedStaffId] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleAddCountersigner = async () => {
    if (!selectedStaffId) return;
    setIsSubmitting(true);
    try {
      await addCountersigner({
        office_id: officeId,
        staff_ismis_id: selectedStaffId,
      });
      
      // Refresh the list
      const updated = await getOfficeCountersigners(officeId);
      setCountersigners(updated as Countersigner[]);
      
      setSelectedStaffId(null);
      setShowAdd(false);
    } catch (error) {
      console.error("Failed to add countersigner:", error);
      alert(error instanceof Error ? error.message : "Failed to add countersigner");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRemoveCountersigner = async (id: number) => {
    setIsSubmitting(true);
    try {
      await removeCountersigner({ id });
      setCountersigners((prev) => prev.filter((c) => c.id !== id));
    } catch (error) {
      console.error("Failed to remove countersigner:", error);
      alert(error instanceof Error ? error.message : "Failed to remove countersigner");
    } finally {
      setIsSubmitting(false);
    }
  };

  const getStaffName = (staff: Countersigner["staff_users"]) => {
    return `${staff.first_name} ${staff.middle_name ? staff.middle_name + " " : ""}${staff.last_name}`;
  };

  // Filter out staff who are already countersigners
  const availableToAdd = availableStaff.filter(
    (staff) => !countersigners.some((c) => c.staff_ismis_id === staff.ismis_id)
  );

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <UserPlus className="w-5 h-5" />
            Countersigners - {officeName}
          </CardTitle>
          <Button size="sm" onClick={() => setShowAdd(!showAdd)} className="flex items-center gap-2">
            <Plus className="w-4 h-4" /> Add Countersigner
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {showAdd && (
          <div className="mb-6 p-4 border rounded-lg space-y-4">
            <h3 className="font-semibold">Add Countersigner</h3>
            <div>
              <label className="block text-sm mb-2">Select Staff Member</label>
              <select
                value={selectedStaffId || ""}
                onChange={(e) => setSelectedStaffId(Number(e.target.value))}
                className="w-full border rounded px-3 py-2"
                disabled={isSubmitting}
              >
                <option value="">Select a staff member...</option>
                {availableToAdd.map((staff) => (
                  <option key={staff.ismis_id} value={staff.ismis_id}>
                    {staff.first_name} {staff.middle_name ? staff.middle_name + " " : ""}{staff.last_name}
                    {staff.office && ` (${staff.office})`}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex gap-2">
              <Button
                onClick={handleAddCountersigner}
                disabled={!selectedStaffId || isSubmitting}
              >
                {isSubmitting ? "Adding..." : "Add"}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setShowAdd(false);
                  setSelectedStaffId(null);
                }}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
            </div>
          </div>
        )}

        {countersigners.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4">
            No countersigners assigned. Countersigners must approve before the office head can clear students.
          </p>
        ) : (
          <div className="space-y-2">
            {countersigners.map((countersigner) => (
              <div
                key={countersigner.id}
                className="flex items-center justify-between p-3 border rounded-lg"
              >
                <div>
                  <div className="font-medium">
                    {getStaffName(countersigner.staff_users)}
                  </div>
                  {countersigner.staff_users.office && (
                    <div className="text-sm text-muted-foreground">
                      {countersigner.staff_users.office}
                    </div>
                  )}
                  <div className="text-xs text-muted-foreground mt-1">
                    Assigned: {new Date(countersigner.assigned_at).toLocaleDateString()}
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => handleRemoveCountersigner(countersigner.id)}
                  disabled={isSubmitting}
                  className="flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5" /> Remove
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
