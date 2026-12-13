export type RequirementStatus = "Confirmed" | "Unclear" | "Missing";
export type BriefState = "Ready" | "Needs client input";

export type Requirement = {
  id: string;
  label: string;
  status: RequirementStatus;
  detail: string;
  evidence: string | string[] | null;
};

export type BriefAnalysis = {
  title: string;
  problemStatement: string;
  expectedOutput: string;
  requirements: Requirement[];
  checklist: string[];
  questions: string[];
};

export type Brief = {
  id: string;
  title: string;
  problemStatement: string;
  expectedOutput: string;
  originalRequest: string;
  state: BriefState;
  requirements: Requirement[];
  checklist: string[];
  questions: string[];
  createdAt: string;
  updatedAt: string;
  historyConversationId?: string;
};
