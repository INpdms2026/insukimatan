import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useState, useEffect } from 'react'
import { CheckCircle, Upload, AlertTriangle, FileText, Camera, X } from 'lucide-react'
import { getProjects, addProjectUpdate, ILOCOS_NORTE_LGUS } from '@/lib/mockData'
import type { Project } from '@/lib/types'
import { useAuth } from './__root'

export const Route = createFileRoute('/project-update')({
  component: ProjectUpdatePage,
})

interface UploadedFile {
  name: string
  size: number
  type: string
  category: 'photo' | 'document' | 'pdf'
}

const ALLOWED_PHOTO_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
const ALLOWED_DOC_TYPES = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
const ALLOWED_REPORT_TYPES = ['application/pdf']
const MAX_FILE_SIZE_MB = 10

function ProjectUpdatePage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [projects, setProjects] = useState<Project[]>([])
  const [selectedProjectId, setSelectedProjectId] = useState('')
  const [selectedProject, setSelectedProject] = useState<Project | null>(null)
  const [form, setForm] = useState({
    physicalProgress: '',
    financialProgress: '',
    date: new Date().toISOString().split('T')[0],
    issues: '',
    actions: '',
    remarks: '',
  })
  const [files, setFiles] = useState<UploadedFile[]>([])
  const [fileErrors, setFileErrors] = useState<string[]>([])
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const canAccess = user?.role === 'admin' || user?.role === 'lgu_encoder'

  useEffect(() => {
    const all = getProjects()
    setProjects(user?.role === 'lgu_encoder' ? all.filter((p) => p.lgu === user.lgu) : all)
  }, [user])

  useEffect(() => {
    if (selectedProjectId) {
      const p = projects.find((proj) => proj.id === selectedProjectId)
      if (p) {
        setSelectedProject(p)
        setForm((prev) => ({
          ...prev,
          physicalProgress: String(p.physicalProgress),
          financialProgress: String(p.financialProgress),
        }))
      }
    } else {
      setSelectedProject(null)
    }
  }, [selectedProjectId, projects])

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>, category: 'photo' | 'document' | 'pdf') {
    const fileList = Array.from(e.target.files ?? [])
    const errors: string[] = []
    const valid: UploadedFile[] = []

    fileList.forEach((f) => {
      if (f.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
        errors.push(`${f.name}: exceeds ${MAX_FILE_SIZE_MB}MB limit.`)
        return
      }
      const allowed = category === 'photo' ? ALLOWED_PHOTO_TYPES : category === 'document' ? [...ALLOWED_DOC_TYPES, ...ALLOWED_PHOTO_TYPES] : ALLOWED_REPORT_TYPES
      if (!allowed.includes(f.type)) {
        errors.push(`${f.name}: invalid file type for this category.`)
        return
      }
      valid.push({ name: f.name, size: f.size, type: f.type, category })
    })

    setFileErrors(errors)
    setFiles((prev) => [...prev, ...valid])
    e.target.value = ''
  }

  function removeFile(idx: number) {
    setFiles((prev) => prev.filter((_, i) => i !== idx))
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!selectedProject) return
    const phys = parseFloat(form.physicalProgress)
    const fin = parseFloat(form.financialProgress)
    if (isNaN(phys) || phys < 0 || phys > 100) return alert('Physical progress must be 0-100.')
    if (isNaN(fin) || fin < 0 || fin > 100) return alert('Financial progress must be 0-100.')
    if (phys < selectedProject.physicalProgress) {
      if (!confirm(`Physical progress (${phys}%) is lower than the current value (${selectedProject.physicalProgress}%). Continue?`)) return
    }
    setSubmitting(true)
    setTimeout(() => {
      addProjectUpdate(selectedProjectId, {
        id: `upd-${selectedProjectId}-${Date.now()}`,
        projectId: selectedProjectId,
        date: form.date,
        physicalProgress: phys,
        financialProgress: fin,
        issues: form.issues,
        actions: form.actions,
        remarks: form.remarks,
        submittedBy: user?.name ?? 'Unknown',
      })
      setSubmitting(false)
      setSubmitted(true)
    }, 800)
  }

  if (!canAccess) {
    return (
      <div className="p-6">
        <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center">
          <AlertTriangle className="w-8 h-8 text-red-500 mx-auto mb-2" />
          <p className="font-semibold text-red-800">Access Denied</p>
          <p className="text-sm text-red-600 mt-1">Only Admin and LGU Encoders can submit project updates.</p>
        </div>
      </div>
    )
  }

  if (submitted) {
    return (
      <div className="p-6 max-w-2xl mx-auto">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-10 text-center">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-9 h-9 text-green-600" />
          </div>
          <h3 className="text-xl font-bold text-gray-900">Update Submitted!</h3>
          <p className="text-gray-500 text-sm mt-2">
            Project update for <span className="font-medium">{selectedProject?.name}</span> has been saved successfully.
          </p>
          <div className="mt-6 flex gap-3 justify-center flex-wrap">
            <button
              onClick={() => { setSubmitted(false); setSelectedProjectId(''); setFiles([]) }}
              className="bg-blue-800 hover:bg-blue-700 text-white font-medium px-6 py-2.5 rounded-lg text-sm transition-colors"
            >
              Submit Another Update
            </button>
            <button
              onClick={() => navigate({ to: '/projects' })}
              className="bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium px-6 py-2.5 rounded-lg text-sm transition-colors"
            >
              View Projects
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="p-4 lg:p-6">
      <div className="max-w-4xl mx-auto">
        <div className="mb-5">
          <h2 className="text-lg font-bold text-gray-900">Project Update Submission</h2>
          <p className="text-sm text-gray-500">Submit physical and financial progress updates for your project.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Project Selection */}
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-4 pb-2 border-b border-gray-100">Project Selection</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {user?.role !== 'lgu_encoder' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Filter by LGU</label>
                  <select
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    onChange={() => {
                      setSelectedProjectId('')
                    }}
                  >
                    <option value="">All LGUs</option>
                    {ILOCOS_NORTE_LGUS.map((l) => <option key={l} value={l}>{l}</option>)}
                  </select>
                </div>
              )}
              <div className={user?.role !== 'lgu_encoder' ? '' : 'sm:col-span-2'}>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Select Project <span className="text-red-500">*</span>
                </label>
                <select
                  value={selectedProjectId}
                  onChange={(e) => setSelectedProjectId(e.target.value)}
                  required
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">-- Select a project --</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      [{p.id}] {p.name} ({p.lgu})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {selectedProject && (
              <div className="mt-4 p-4 bg-blue-50 rounded-lg border border-blue-100">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-blue-600">LGU</p>
                    <p className="font-semibold text-gray-900">{selectedProject.lgu}</p>
                  </div>
                  <div>
                    <p className="text-xs text-blue-600">Fund Source</p>
                    <p className="font-semibold text-gray-900">{selectedProject.fundSource}</p>
                  </div>
                  <div>
                    <p className="text-xs text-blue-600">Current Physical</p>
                    <p className="font-semibold text-gray-900">{selectedProject.physicalProgress}%</p>
                  </div>
                  <div>
                    <p className="text-xs text-blue-600">Current Financial</p>
                    <p className="font-semibold text-gray-900">{selectedProject.financialProgress}%</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Progress Update */}
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-4 pb-2 border-b border-gray-100">Progress Update</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Physical Progress (%) <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  value={form.physicalProgress}
                  onChange={(e) => setForm((prev) => ({ ...prev, physicalProgress: e.target.value }))}
                  required
                  placeholder="0–100"
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Financial Progress (%) <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  value={form.financialProgress}
                  onChange={(e) => setForm((prev) => ({ ...prev, financialProgress: e.target.value }))}
                  required
                  placeholder="0–100"
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Update Date <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  value={form.date}
                  onChange={(e) => setForm((prev) => ({ ...prev, date: e.target.value }))}
                  required
                  max={new Date().toISOString().split('T')[0]}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>

          {/* Narrative */}
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-4 pb-2 border-b border-gray-100">Implementation Report</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Implementation Issues / Problems Encountered</label>
                <textarea
                  value={form.issues}
                  onChange={(e) => setForm((prev) => ({ ...prev, issues: e.target.value }))}
                  rows={3}
                  placeholder="Describe any issues, delays, or problems encountered during implementation..."
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Corrective Actions Taken</label>
                <textarea
                  value={form.actions}
                  onChange={(e) => setForm((prev) => ({ ...prev, actions: e.target.value }))}
                  rows={3}
                  placeholder="Describe the actions taken or planned to address the issues..."
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Additional Remarks</label>
                <textarea
                  value={form.remarks}
                  onChange={(e) => setForm((prev) => ({ ...prev, remarks: e.target.value }))}
                  rows={3}
                  placeholder="Any other observations, next steps, or remarks..."
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                />
              </div>
            </div>
          </div>

          {/* File Uploads */}
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-4 pb-2 border-b border-gray-100">Document Uploads</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                { category: 'photo' as const, label: 'Geo-tagged Photos', icon: Camera, accept: 'image/*', hint: 'JPG, PNG, WEBP up to 10MB' },
                { category: 'document' as const, label: 'Supporting Documents', icon: FileText, accept: '.pdf,.doc,.docx,image/*', hint: 'PDF, Word, Images up to 10MB' },
                { category: 'pdf' as const, label: 'PDF Reports', icon: FileText, accept: '.pdf', hint: 'PDF only, up to 10MB' },
              ].map(({ category, label, icon: Icon, accept, hint }) => (
                <div key={category} className="border-2 border-dashed border-gray-200 rounded-lg p-4 text-center hover:border-blue-300 transition-colors">
                  <Icon className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                  <p className="text-sm font-medium text-gray-700 mb-1">{label}</p>
                  <p className="text-xs text-gray-400 mb-3">{hint}</p>
                  <label className="cursor-pointer bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-medium px-3 py-1.5 rounded-lg transition-colors">
                    <Upload className="w-3.5 h-3.5 inline mr-1" />
                    Choose Files
                    <input
                      type="file"
                      accept={accept}
                      multiple
                      className="hidden"
                      onChange={(e) => handleFileUpload(e, category)}
                    />
                  </label>
                </div>
              ))}
            </div>

            {fileErrors.length > 0 && (
              <div className="mt-3 bg-red-50 border border-red-200 rounded-lg p-3">
                {fileErrors.map((err, i) => (
                  <p key={i} className="text-xs text-red-600 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" /> {err}
                  </p>
                ))}
              </div>
            )}

            {files.length > 0 && (
              <div className="mt-4">
                <p className="text-xs font-semibold text-gray-600 mb-2">Uploaded Files ({files.length})</p>
                <div className="space-y-2">
                  {files.map((f, i) => (
                    <div key={i} className="flex items-center justify-between bg-gray-50 rounded-lg px-3 py-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="w-4 h-4 text-blue-500 flex-shrink-0" />
                        <span className="text-xs text-gray-700 truncate">{f.name}</span>
                        <span className="text-xs text-gray-400">({(f.size / 1024).toFixed(0)}KB)</span>
                        <span className={`text-xs px-1.5 py-0.5 rounded ${f.category === 'photo' ? 'bg-green-100 text-green-700' : f.category === 'pdf' ? 'bg-red-100 text-red-700' : 'bg-blue-100 text-blue-700'}`}>
                          {f.category}
                        </span>
                      </div>
                      <button type="button" onClick={() => removeFile(i)} className="text-gray-400 hover:text-red-500 ml-2">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Submit */}
          <div className="flex gap-3 justify-end">
            <button
              type="button"
              onClick={() => navigate({ to: '/projects' })}
              className="px-6 py-2.5 border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!selectedProjectId || submitting}
              className="px-6 py-2.5 bg-blue-800 hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
            >
              {submitting ? (
                <><span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Submitting...</>
              ) : (
                <><CheckCircle className="w-4 h-4" /> Submit Update</>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
