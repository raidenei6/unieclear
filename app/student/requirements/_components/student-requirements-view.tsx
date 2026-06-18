import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/shared/eclearance/Card";
import { Badge } from "@/components/shared/eclearance/Badge";
import { CheckCircle2, ClipboardList } from "lucide-react";
import type { OfficeRequirement } from "@/types/eclearance";

interface StudentRequirementsViewProps {
  requirements: OfficeRequirement[];
}

export function StudentRequirementsView({
  requirements,
}: StudentRequirementsViewProps) {
  // Group requirements by office so students see them office-by-office.
  // An office's requirements count as "complied" once that office has cleared
  // the student.
  const groups = new Map<
    string,
    { complied: boolean; requirements: OfficeRequirement[] }
  >();
  for (const req of requirements) {
    const group = groups.get(req.officeName) ?? {
      complied: req.complied ?? false,
      requirements: [],
    };
    group.requirements.push(req);
    group.complied = req.complied ?? false;
    groups.set(req.officeName, group);
  }
  const officeGroups = Array.from(groups.entries());

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="mb-6 lg:mb-8">
        <p className="text-sm text-[#4a4452]">
          Requirements you need to comply with to complete your clearance.
        </p>
      </div>

      {officeGroups.length === 0 ? (
        <Card className="rounded-xl shadow-sm border border-[#7b7483] overflow-hidden">
          <CardContent className="py-12 flex flex-col items-center text-center gap-3">
            <ClipboardList className="w-10 h-10 text-[#7b7483]" />
            <p className="text-[#4a4452] font-medium">
              No requirements yet.
            </p>
            <p className="text-sm text-[#7b7483]">
              Offices will post requirements here when there is something for you
              to comply with.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {officeGroups.map(([officeName, group]) => (
            <Card
              key={officeName}
              className="rounded-xl shadow-sm border border-[#7b7483] overflow-hidden"
            >
              <CardHeader className="bg-[#ffebce] border-b border-[#ffdea7]">
                <CardTitle className="text-[#271900] flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2">
                    <ClipboardList className="w-5 h-5 text-[#4b1d8f]" />
                    {officeName}
                  </span>
                  {group.complied ? (
                    <Badge
                      variant="cleared"
                      className="flex items-center gap-1 px-2 py-1 bg-green-100 text-green-700 border border-green-200 rounded text-[10px] font-bold uppercase shrink-0"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Complied
                    </Badge>
                  ) : (
                    <Badge
                      variant="not-cleared"
                      className="px-2 py-1 bg-[#F4B942]/10 text-[#271900] border border-[#F4B942]/30 rounded text-[10px] font-bold uppercase shrink-0"
                    >
                      Pending
                    </Badge>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <ul className="divide-y divide-[#ffdea7]">
                  {group.requirements.map((req) => (
                    <li key={req.id} className="p-4 sm:p-6">
                      <div className="flex items-start justify-between gap-3">
                        <p
                          className={
                            group.complied
                              ? "font-bold text-[#271900] line-through decoration-green-600/60"
                              : "font-bold text-[#271900]"
                          }
                        >
                          {req.title}
                        </p>
                        {group.complied && (
                          <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0 mt-1" />
                        )}
                      </div>
                      {req.description && (
                        <p className="text-sm text-[#4a4452] mt-2 whitespace-pre-wrap">
                          {req.description}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
