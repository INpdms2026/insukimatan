import type { User, Project, ComplianceDoc, ProjectUpdate, AIStatus } from './types'

export const ILOCOS_NORTE_LGUS = [
  'Laoag City',
  'Batac City',
  'Adams',
  'Bacarra',
  'Bangui',
  'Burgos',
  'Currimao',
  'Dingras',
  'Dumalneg',
  'Marcos',
  'Nueva Era',
  'Pagudpud',
  'Paoay',
  'Pasuquin',
  'Piddig',
  'Pinili',
  'San Nicolas',
  'Sarrat',
  'Solsona',
  'Vintar',
]

export const MOCK_USERS: User[] = [
  {
    id: 'u1',
    email: 'admin@dilg-ilocos.gov.ph',
    name: 'Maria Santos',
    role: 'admin',
    active: true,
    createdAt: '2024-01-01',
  },
  {
    id: 'u2',
    email: 'monitor@dilg-ilocos.gov.ph',
    name: 'Juan dela Cruz',
    role: 'dilg_monitor',
    active: true,
    createdAt: '2024-01-15',
  },
  {
    id: 'u3',
    email: 'encoder.laoag@lgu.gov.ph',
    name: 'Pedro Reyes',
    role: 'lgu_encoder',
    lgu: 'Laoag City',
    active: true,
    createdAt: '2024-02-01',
  },
  {
    id: 'u4',
    email: 'encoder.batac@lgu.gov.ph',
    name: 'Ana Torres',
    role: 'lgu_encoder',
    lgu: 'Batac City',
    active: true,
    createdAt: '2024-02-01',
  },
  {
    id: 'u5',
    email: 'encoder.laoag2@lgu.gov.ph',
    name: 'Rosa Garcia',
    role: 'lgu_encoder',
    lgu: 'Laoag City',
    active: true,
    createdAt: '2024-03-01',
  },
  {
    id: 'u6',
    email: 'viewer@dilg-ilocos.gov.ph',
    name: 'Carlos Mendoza',
    role: 'viewer',
    active: true,
    createdAt: '2024-03-15',
  },
  {
    id: 'u7',
    email: 'encoder.pagudpud@lgu.gov.ph',
    name: 'Luisa Fernandez',
    role: 'lgu_encoder',
    lgu: 'Pagudpud',
    active: true,
    createdAt: '2024-04-01',
  },
  {
    id: 'u8',
    email: 'encoder.bangui@lgu.gov.ph',
    name: 'Ramon Villanueva',
    role: 'lgu_encoder',
    lgu: 'Bangui',
    active: false,
    createdAt: '2024-04-10',
  },
]

function makeComplianceDocs(overrides: Partial<Record<string, boolean>> = {}): ComplianceDoc[] {
  return [
    {
      type: 'program_of_works',
      label: 'Program of Works',
      uploaded: overrides['program_of_works'] ?? true,
      uploadDate: overrides['program_of_works'] !== false ? '2024-01-15' : undefined,
    },
    {
      type: 'project_brief',
      label: 'Project Brief',
      uploaded: overrides['project_brief'] ?? true,
      uploadDate: overrides['project_brief'] !== false ? '2024-01-20' : undefined,
    },
    {
      type: 'geo_photos',
      label: 'Geo-tagged Photos',
      uploaded: overrides['geo_photos'] ?? false,
    },
    {
      type: 'financial_report',
      label: 'Financial Reports',
      uploaded: overrides['financial_report'] ?? false,
    },
    {
      type: 'completion_report',
      label: 'Completion Report',
      uploaded: overrides['completion_report'] ?? false,
    },
  ]
}

function computeAIStatus(project: Omit<Project, 'aiStatus' | 'aiRemarks'>): { aiStatus: AIStatus; aiRemarks: string } {
  const now = new Date('2025-03-25')
  const lastUpdate = new Date(project.lastUpdate)
  const start = new Date(project.startDate)
  const end = new Date(project.targetCompletion)
  const daysSinceUpdate = Math.floor((now.getTime() - lastUpdate.getTime()) / (1000 * 60 * 60 * 24))

  const totalDuration = end.getTime() - start.getTime()
  const elapsed = now.getTime() - start.getTime()
  const expectedProgress = Math.min(100, Math.max(0, (elapsed / totalDuration) * 100))
  const physicalDelay = expectedProgress - project.physicalProgress
  const financialDelay = expectedProgress - project.financialProgress

  const missingDocs = project.complianceDocs.filter((d) => !d.uploaded).length
  const remarks: string[] = []

  if (project.status === 'completed') {
    return { aiStatus: 'green', aiRemarks: 'Project completed. No monitoring required.' }
  }

  if (daysSinceUpdate > 30) remarks.push(`No update for ${daysSinceUpdate} days.`)
  if (physicalDelay > 15) remarks.push(`Physical progress delayed by ${physicalDelay.toFixed(1)}%.`)
  if (financialDelay > 20) remarks.push(`Financial disbursement delayed by ${financialDelay.toFixed(1)}%.`)
  if (missingDocs > 0) remarks.push(`${missingDocs} compliance document(s) missing.`)

  if (physicalDelay > 15 || financialDelay > 20 || daysSinceUpdate > 45) {
    return { aiStatus: 'red', aiRemarks: remarks.join(' ') || 'Critical attention required.' }
  }
  if (daysSinceUpdate > 30 || physicalDelay > 5 || financialDelay > 10 || missingDocs > 0) {
    return { aiStatus: 'yellow', aiRemarks: remarks.join(' ') || 'Requires monitoring.' }
  }
  return { aiStatus: 'green', aiRemarks: 'Project is on track.' }
}

const RAW_PROJECTS: Omit<Project, 'aiStatus' | 'aiRemarks'>[] = [
  {
    id: 'P-2024-001',
    name: 'Construction of Barangay Hall - Brgy. 23',
    lgu: 'Laoag City',
    barangay: 'Barangay 23',
    fundSource: 'IRA',
    cost: 2500000,
    contractor: 'RNJ Construction',
    startDate: '2024-01-10',
    targetCompletion: '2024-12-31',
    physicalProgress: 72,
    financialProgress: 68,
    status: 'ongoing',
    lastUpdate: '2025-03-10',
    remarks: 'Delayed due to material shortage. Corrective action: expedited procurement.',
    complianceDocs: makeComplianceDocs({ geo_photos: true, financial_report: true }),
    updates: [
      {
        id: 'upd-001-1',
        projectId: 'P-2024-001',
        date: '2025-03-10',
        physicalProgress: 72,
        financialProgress: 68,
        issues: 'Material shortage for roofing',
        actions: 'Expedited procurement of GI sheets',
        remarks: 'Expected to resume full operations by April',
        submittedBy: 'Pedro Reyes',
      },
    ],
  },
  {
    id: 'P-2024-002',
    name: 'Road Concreting - Brgy. San Lorenzo to Brgy. Gabu',
    lgu: 'Laoag City',
    barangay: 'San Lorenzo',
    fundSource: 'DPWH',
    cost: 8500000,
    contractor: 'ABC Infrastructure Inc.',
    startDate: '2024-02-01',
    targetCompletion: '2024-11-30',
    physicalProgress: 45,
    financialProgress: 40,
    status: 'delayed',
    lastUpdate: '2025-02-20',
    remarks: 'Contractor experiencing cash flow issues. DILG intervention requested.',
    complianceDocs: makeComplianceDocs({ program_of_works: true, project_brief: true }),
    updates: [
      {
        id: 'upd-002-1',
        projectId: 'P-2024-002',
        date: '2025-02-20',
        physicalProgress: 45,
        financialProgress: 40,
        issues: 'Contractor cash flow issues, delayed labor mobilization',
        actions: 'Notice sent to contractor. DILG mediation scheduled.',
        remarks: 'Target completion revised to Q2 2025.',
        submittedBy: 'Pedro Reyes',
      },
    ],
  },
  {
    id: 'P-2024-003',
    name: 'Water Supply System Improvement - Centro',
    lgu: 'Laoag City',
    barangay: 'Centro',
    fundSource: 'DILG',
    cost: 3200000,
    contractor: 'DEF Water Systems',
    startDate: '2024-03-15',
    targetCompletion: '2025-03-14',
    physicalProgress: 88,
    financialProgress: 85,
    status: 'ongoing',
    lastUpdate: '2025-03-20',
    remarks: 'Final testing and commissioning ongoing.',
    complianceDocs: makeComplianceDocs({ geo_photos: true, financial_report: true, program_of_works: true, project_brief: true }),
    updates: [],
  },
  {
    id: 'P-2024-004',
    name: 'Construction of Multi-Purpose Building',
    lgu: 'Batac City',
    barangay: 'Barangay 1',
    fundSource: 'GAA',
    cost: 5000000,
    contractor: 'GHI Builders Corp.',
    startDate: '2024-01-20',
    targetCompletion: '2024-10-31',
    physicalProgress: 100,
    financialProgress: 100,
    status: 'completed',
    lastUpdate: '2024-10-25',
    remarks: 'Completed and turned over to LGU.',
    complianceDocs: makeComplianceDocs({ geo_photos: true, financial_report: true, program_of_works: true, project_brief: true, completion_report: true }),
    updates: [],
  },
  {
    id: 'P-2024-005',
    name: 'Flood Control Drainage System',
    lgu: 'Batac City',
    barangay: 'Payac',
    fundSource: 'LDRRMF',
    cost: 4200000,
    contractor: 'JKL Construction',
    startDate: '2024-04-01',
    targetCompletion: '2025-04-30',
    physicalProgress: 55,
    financialProgress: 48,
    status: 'ongoing',
    lastUpdate: '2025-03-15',
    remarks: 'On track. Minor delays due to rainy season.',
    complianceDocs: makeComplianceDocs({ program_of_works: true, project_brief: true, geo_photos: true }),
    updates: [],
  },
  {
    id: 'P-2024-006',
    name: 'Solar Street Lighting Project',
    lgu: 'Pagudpud',
    barangay: 'Poblacion',
    fundSource: 'SEF',
    cost: 1800000,
    contractor: 'MNO Solar Solutions',
    startDate: '2024-05-01',
    targetCompletion: '2024-12-31',
    physicalProgress: 30,
    financialProgress: 25,
    status: 'delayed',
    lastUpdate: '2025-01-15',
    remarks: 'Stalled due to permit issues. LGU working with DENR.',
    complianceDocs: makeComplianceDocs({ program_of_works: true }),
    updates: [
      {
        id: 'upd-006-1',
        projectId: 'P-2024-006',
        date: '2025-01-15',
        physicalProgress: 30,
        financialProgress: 25,
        issues: 'DENR permit for electrical installation delayed',
        actions: 'Coordinating with DENR Regional Office',
        remarks: 'Expecting permit release by end of January',
        submittedBy: 'Luisa Fernandez',
      },
    ],
  },
  {
    id: 'P-2024-007',
    name: 'Health Center Renovation',
    lgu: 'Pagudpud',
    barangay: 'Caparispisan',
    fundSource: 'IRA',
    cost: 2100000,
    contractor: 'PQR Contractors',
    startDate: '2024-06-01',
    targetCompletion: '2025-05-31',
    physicalProgress: 65,
    financialProgress: 60,
    status: 'ongoing',
    lastUpdate: '2025-03-05',
    remarks: 'Medical equipment procurement in progress.',
    complianceDocs: makeComplianceDocs({ program_of_works: true, project_brief: true, geo_photos: true, financial_report: true }),
    updates: [],
  },
  {
    id: 'P-2024-008',
    name: 'Seawall Construction - Bangui Bay',
    lgu: 'Bangui',
    barangay: 'Barangay 1',
    fundSource: 'DPWH',
    cost: 12000000,
    contractor: 'STU Marine Works',
    startDate: '2024-02-15',
    targetCompletion: '2025-08-31',
    physicalProgress: 40,
    financialProgress: 35,
    status: 'ongoing',
    lastUpdate: '2025-03-18',
    remarks: 'Foundation works completed. Superstructure underway.',
    complianceDocs: makeComplianceDocs({ program_of_works: true, project_brief: true }),
    updates: [],
  },
  {
    id: 'P-2024-009',
    name: 'School Building Construction - Vintar NHS',
    lgu: 'Vintar',
    barangay: 'Poblacion',
    fundSource: 'GAA',
    cost: 7500000,
    contractor: 'VWX Education Builders',
    startDate: '2024-03-01',
    targetCompletion: '2025-02-28',
    physicalProgress: 20,
    financialProgress: 15,
    status: 'delayed',
    lastUpdate: '2025-01-05',
    remarks: 'Significant delay due to change orders and design revisions.',
    complianceDocs: makeComplianceDocs({ program_of_works: true }),
    updates: [],
  },
  {
    id: 'P-2024-010',
    name: 'Irrigation Canal Rehabilitation',
    lgu: 'Dingras',
    barangay: 'Capasan',
    fundSource: 'DILG',
    cost: 3800000,
    contractor: 'YZA Agricultural Works',
    startDate: '2024-07-01',
    targetCompletion: '2025-06-30',
    physicalProgress: 78,
    financialProgress: 72,
    status: 'ongoing',
    lastUpdate: '2025-03-22',
    remarks: 'Ahead of schedule. Quality monitoring ongoing.',
    complianceDocs: makeComplianceDocs({ program_of_works: true, project_brief: true, geo_photos: true, financial_report: true }),
    updates: [],
  },
  {
    id: 'P-2024-011',
    name: 'Public Market Renovation',
    lgu: 'Paoay',
    barangay: 'Poblacion',
    fundSource: 'SEF',
    cost: 6200000,
    contractor: 'BCD Commerce Builders',
    startDate: '2024-08-01',
    targetCompletion: '2025-07-31',
    physicalProgress: 35,
    financialProgress: 30,
    status: 'ongoing',
    lastUpdate: '2025-03-12',
    remarks: 'Phase 1 completed. Phase 2 ongoing.',
    complianceDocs: makeComplianceDocs({ program_of_works: true, project_brief: true }),
    updates: [],
  },
  {
    id: 'P-2024-012',
    name: 'Day Care Center Construction',
    lgu: 'Burgos',
    barangay: 'Nagsurot',
    fundSource: 'DSWD',
    cost: 1500000,
    contractor: 'EFG Social Builders',
    startDate: '2024-09-01',
    targetCompletion: '2025-03-31',
    physicalProgress: 92,
    financialProgress: 90,
    status: 'ongoing',
    lastUpdate: '2025-03-20',
    remarks: 'Near completion. Final inspection scheduled.',
    complianceDocs: makeComplianceDocs({ program_of_works: true, project_brief: true, geo_photos: true, financial_report: true }),
    updates: [],
  },
  {
    id: 'P-2024-013',
    name: 'Farm-to-Market Road Concreting',
    lgu: 'Sarrat',
    barangay: 'Daramuangan',
    fundSource: 'PDAF',
    cost: 9500000,
    contractor: 'HIJ Roads Corp.',
    startDate: '2024-04-15',
    targetCompletion: '2025-04-14',
    physicalProgress: 60,
    financialProgress: 55,
    status: 'ongoing',
    lastUpdate: '2025-03-08',
    remarks: 'On schedule. Asphalt overlay in progress.',
    complianceDocs: makeComplianceDocs({ program_of_works: true, project_brief: true, geo_photos: true }),
    updates: [],
  },
  {
    id: 'P-2024-014',
    name: 'Slaughterhouse Upgrade',
    lgu: 'San Nicolas',
    barangay: 'Poblacion',
    fundSource: 'IRA',
    cost: 2800000,
    contractor: 'KLM Food Infra',
    startDate: '2024-10-01',
    targetCompletion: '2025-09-30',
    physicalProgress: 15,
    financialProgress: 10,
    status: 'ongoing',
    lastUpdate: '2025-03-01',
    remarks: 'Early stages. Ground breaking completed.',
    complianceDocs: makeComplianceDocs({ program_of_works: true }),
    updates: [],
  },
  {
    id: 'P-2024-015',
    name: 'Evacuation Center Construction',
    lgu: 'Currimao',
    barangay: 'Pancian',
    fundSource: 'LDRRMF',
    cost: 4500000,
    contractor: 'NOP Disaster Builders',
    startDate: '2024-11-01',
    targetCompletion: '2025-10-31',
    physicalProgress: 10,
    financialProgress: 8,
    status: 'ongoing',
    lastUpdate: '2025-02-28',
    remarks: 'Site preparation and excavation completed.',
    complianceDocs: makeComplianceDocs({ program_of_works: true, project_brief: true }),
    updates: [],
  },
]

// Compute AI status for all projects
export const MOCK_PROJECTS: Project[] = RAW_PROJECTS.map((p) => {
  const { aiStatus, aiRemarks } = computeAIStatus(p)
  return { ...p, aiStatus, aiRemarks }
})

const STORAGE_KEY_PROJECTS = 'sukimatan_projects'
const STORAGE_KEY_USERS = 'sukimatan_users'

function isBrowser() {
  return typeof window !== 'undefined'
}

export function initializeData() {
  if (!isBrowser()) return
  if (!localStorage.getItem(STORAGE_KEY_PROJECTS)) {
    localStorage.setItem(STORAGE_KEY_PROJECTS, JSON.stringify(MOCK_PROJECTS))
  }
  if (!localStorage.getItem(STORAGE_KEY_USERS)) {
    localStorage.setItem(STORAGE_KEY_USERS, JSON.stringify(MOCK_USERS))
  }
}

export function getProjects(): Project[] {
  if (!isBrowser()) return MOCK_PROJECTS
  const data = localStorage.getItem(STORAGE_KEY_PROJECTS)
  return data ? JSON.parse(data) : MOCK_PROJECTS
}

export function saveProjects(projects: Project[]) {
  if (!isBrowser()) return
  localStorage.setItem(STORAGE_KEY_PROJECTS, JSON.stringify(projects))
}

export function getProject(id: string): Project | undefined {
  return getProjects().find((p) => p.id === id)
}

export function updateProject(updated: Project) {
  const projects = getProjects()
  const idx = projects.findIndex((p) => p.id === updated.id)
  if (idx >= 0) {
    projects[idx] = updated
    saveProjects(projects)
  }
}

export function addProjectUpdate(projectId: string, update: ProjectUpdate) {
  const projects = getProjects()
  const project = projects.find((p) => p.id === projectId)
  if (project) {
    project.updates = [update, ...project.updates]
    project.physicalProgress = update.physicalProgress
    project.financialProgress = update.financialProgress
    project.lastUpdate = update.date
    project.remarks = update.remarks
    const { aiStatus, aiRemarks } = computeAIStatus(project)
    project.aiStatus = aiStatus
    project.aiRemarks = aiRemarks
    saveProjects(projects)
  }
}

export function getUsers(): User[] {
  if (!isBrowser()) return MOCK_USERS
  const data = localStorage.getItem(STORAGE_KEY_USERS)
  return data ? JSON.parse(data) : MOCK_USERS
}

export function saveUsers(users: User[]) {
  if (!isBrowser()) return
  localStorage.setItem(STORAGE_KEY_USERS, JSON.stringify(users))
}

export function findUserByEmail(email: string): User | undefined {
  return getUsers().find((u) => u.email.toLowerCase() === email.toLowerCase())
}

export function addUser(user: User) {
  const users = getUsers()
  users.push(user)
  saveUsers(users)
}

export function getComplianceScore(docs: ComplianceDoc[]): number {
  if (docs.length === 0) return 0
  const uploaded = docs.filter((d) => d.uploaded).length
  return Math.round((uploaded / docs.length) * 100)
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 }).format(amount)
}

export function formatDate(dateStr: string): string {
  if (!dateStr) return '—'
  return new Date(dateStr).toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' })
}
