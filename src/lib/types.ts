export type UserRole = 'admin' | 'dilg_monitor' | 'lgu_encoder' | 'viewer'
export type ProjectStatus = 'ongoing' | 'completed' | 'delayed' | 'suspended'
export type AIStatus = 'green' | 'yellow' | 'red'
export type FundSource = 'SEF' | 'IRA' | 'LDRRMF' | 'PDAF' | 'DPWH' | 'DILG' | 'DSWD' | 'GAA' | 'Other'

export interface User {
  id: string
  email: string
  name: string
  role: UserRole
  lgu?: string
  active: boolean
  createdAt: string
}

export type ComplianceDocType =
  | 'program_of_works'
  | 'project_brief'
  | 'geo_photos'
  | 'financial_report'
  | 'completion_report'

export interface ComplianceDoc {
  type: ComplianceDocType
  label: string
  uploaded: boolean
  uploadDate?: string
  fileName?: string
}

export interface ProjectUpdate {
  id: string
  projectId: string
  date: string
  physicalProgress: number
  financialProgress: number
  issues: string
  actions: string
  remarks: string
  submittedBy: string
}

export interface Project {
  id: string
  name: string
  lgu: string
  barangay: string
  fundSource: FundSource
  cost: number
  contractor: string
  startDate: string
  targetCompletion: string
  physicalProgress: number
  financialProgress: number
  status: ProjectStatus
  lastUpdate: string
  remarks: string
  complianceDocs: ComplianceDoc[]
  aiStatus: AIStatus
  aiRemarks: string
  updates: ProjectUpdate[]
}

export interface AuthUser {
  id: string
  email: string
  name: string
  role: UserRole
  lgu?: string
}
