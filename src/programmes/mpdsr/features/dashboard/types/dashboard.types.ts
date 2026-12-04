// Places are backend IDs; an empty value means "all".
export interface DashboardFilterValues {
  county: string;
  subCounty: string;
  facility: string;
  caseType: string;
  status: string;
  period: string;
}

export interface StatRow {
  label: string;
  value: string | number;
}
