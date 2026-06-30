"use client";

import React from "react";
import { Dialog } from "@/components/shared/eclearance/Dialog";
import { Select } from "@/components/shared/eclearance/Select";
import { Button } from "@/components/shared/eclearance/Button";

interface StudentGovernmentPositionModalProps {
  isOpen: boolean;
  onClose: () => void;
  positionOptions: Array<{ value: string; label: string; key: string }>;
  selectedPosition: string;
  onSelectPosition: (value: string) => void;
  onConfirm: () => void;
  error?: string;
}

export function StudentGovernmentPositionModal({
  isOpen,
  onClose,
  positionOptions,
  selectedPosition,
  onSelectPosition,
  onConfirm,
  error,
}: StudentGovernmentPositionModalProps) {
  return (
    <Dialog isOpen={isOpen} onClose={onClose} title="Select Position in Student Government">
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Please select the position for this sub-user in the Student Government unit.
        </p>
        
        <div>
          <label className="block text-sm font-medium mb-2">
            Position <span className="text-destructive">*</span>
          </label>
          <Select
            value={selectedPosition}
            onChange={(e) => onSelectPosition(e.target.value)}
            className={error ? "border-destructive" : ""}
          >
            <option value="">Select position</option>
            {positionOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
          {error && (
            <p className="text-sm text-destructive mt-1">{error}</p>
          )}
        </div>

        <div className="flex items-center gap-3 pt-4">
          <Button onClick={onConfirm} disabled={!selectedPosition}>
            Confirm Position
          </Button>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
