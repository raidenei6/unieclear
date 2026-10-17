type OfficeStatus = { status: string };

export function summarizeClearanceProgress(students: ReadonlyArray<ReadonlyArray<OfficeStatus>>) {
  return students.reduce((totals, statuses) => {
    const approved = statuses.filter(status => status.status === "cleared").length;
    return {
      students: totals.students + 1,
      cleared: totals.cleared + Number(statuses.length > 0 && approved === statuses.length),
      approvedOffices: totals.approvedOffices + approved,
      totalOffices: totals.totalOffices + statuses.length,
    };
  }, { students: 0, cleared: 0, approvedOffices: 0, totalOffices: 0 });
}

export function officeApprovalPercentage(approvedOffices: number, totalOffices: number) {
  return totalOffices > 0 ? (approvedOffices / totalOffices) * 100 : 0;
}

export function formatApprovalPercentage(percentage: number) {
  if (percentage > 0 && percentage < 0.1) return "<0.1%";
  return `${Math.round(percentage * 10) / 10}%`;
}
