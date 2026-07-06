import { BisuLoadingSpinner } from "@/components/shared/eclearance/BisuLoadingSpinner";

export default function Loading() {
  return (
    <div className="fixed inset-0 bg-white flex items-center justify-center z-[9999]">
      <BisuLoadingSpinner text="Loading clearance monitoring..." />
    </div>
  );
}
