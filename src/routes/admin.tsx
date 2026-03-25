import { createFileRoute } from '@tanstack/react-router'
import { useState, useEffect } from 'react'
import { UserPlus, Edit2, Trash2, ToggleLeft, ToggleRight, X, AlertTriangle, CheckCircle, Shield } from 'lucide-react'
import { getUsers, saveUsers, ILOCOS_NORTE_LGUS } from '@/lib/mockData'
import type { User, UserRole } from '@/lib/types'
import { useAuth } from './__root'

export const Route = createFileRoute('/admin')({
  component: AdminPanel,
})

const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrator',
  dilg_monitor: 'DILG Monitor',
  lgu_encoder: 'LGU Encoder',
  viewer: 'Viewer',
}

const ROLE_COLORS: Record<UserRole, string> = {
  admin: 'bg-red-100 text-red-800',
  dilg_monitor: 'bg-blue-100 text-blue-800',
  lgu_encoder: 'bg-green-100 text-green-800',
  viewer: 'bg-gray-100 text-gray-700',
}

interface UserFormData {
  email: string
  name: string
  role: UserRole
  lgu: string
  active: boolean
}

const EMPTY_FORM: UserFormData = {
  email: '',
  name: '',
  role: 'viewer',
  lgu: '',
  active: true,
}

function AdminPanel() {
  const { user: currentUser } = useAuth()
  const [users, setUsers] = useState<User[]>([])
  const [showModal, setShowModal] = useState(false)
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const [form, setForm] = useState<UserFormData>(EMPTY_FORM)
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null)

  useEffect(() => {
    setUsers(getUsers())
  }, [])

  function showToast(msg: string, type: 'success' | 'error' = 'success') {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 3000)
  }

  if (currentUser?.role !== 'admin') {
    return (
      <div className="p-6">
        <div className="bg-red-50 border border-red-200 rounded-xl p-8 text-center max-w-md mx-auto">
          <Shield className="w-10 h-10 text-red-500 mx-auto mb-3" />
          <p className="font-bold text-red-800 text-lg">Access Denied</p>
          <p className="text-sm text-red-600 mt-2">The Admin Panel is restricted to Administrators only.</p>
        </div>
      </div>
    )
  }

  const filtered = users.filter((u) => {
    const q = search.toLowerCase()
    const matchSearch = !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
    const matchRole = !roleFilter || u.role === roleFilter
    return matchSearch && matchRole
  })

  function openAdd() {
    setEditingUser(null)
    setForm(EMPTY_FORM)
    setShowModal(true)
  }

  function openEdit(u: User) {
    setEditingUser(u)
    setForm({ email: u.email, name: u.name, role: u.role, lgu: u.lgu ?? '', active: u.active })
    setShowModal(true)
  }

  function handleSave() {
    if (!form.email.trim() || !form.name.trim()) return showToast('Name and email are required.', 'error')
    if (!form.email.includes('@')) return showToast('Invalid email address.', 'error')
    if ((form.role === 'lgu_encoder') && !form.lgu) return showToast('LGU is required for LGU Encoder role.', 'error')

    let updated: User[]
    if (editingUser) {
      updated = users.map((u) =>
        u.id === editingUser.id
          ? { ...u, email: form.email, name: form.name, role: form.role, lgu: form.lgu || undefined, active: form.active }
          : u,
      )
      showToast('User updated successfully.')
    } else {
      const dupe = users.find((u) => u.email.toLowerCase() === form.email.toLowerCase())
      if (dupe) return showToast('Email already registered.', 'error')
      const newUser: User = {
        id: `u${Date.now()}`,
        email: form.email.toLowerCase().trim(),
        name: form.name.trim(),
        role: form.role,
        lgu: form.lgu || undefined,
        active: form.active,
        createdAt: new Date().toISOString().split('T')[0],
      }
      updated = [...users, newUser]
      showToast('User created successfully.')
    }
    saveUsers(updated)
    setUsers(updated)
    setShowModal(false)
  }

  function handleToggleActive(userId: string) {
    const updated = users.map((u) => (u.id === userId ? { ...u, active: !u.active } : u))
    saveUsers(updated)
    setUsers(updated)
    const u = updated.find((x) => x.id === userId)
    showToast(`Account ${u?.active ? 'activated' : 'deactivated'}.`)
  }

  function handleDelete(userId: string) {
    if (userId === currentUser?.id) return showToast('Cannot delete your own account.', 'error')
    const updated = users.filter((u) => u.id !== userId)
    saveUsers(updated)
    setUsers(updated)
    setDeleteConfirm(null)
    showToast('User deleted.')
  }

  const roleStats = Object.entries(ROLE_LABELS).map(([role, label]) => ({
    role,
    label,
    count: users.filter((u) => u.role === role).length,
    active: users.filter((u) => u.role === role && u.active).length,
  }))

  return (
    <div className="p-4 lg:p-6 space-y-5">
      {/* Toast */}
      {toast && (
        <div className={`fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-xl shadow-lg text-white text-sm font-medium ${toast.type === 'success' ? 'bg-green-600' : 'bg-red-600'}`}>
          {toast.type === 'success' ? <CheckCircle className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
          {toast.msg}
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-gray-900">Admin Panel</h2>
          <p className="text-sm text-gray-500">Manage user accounts and access roles</p>
        </div>
        <button
          onClick={openAdd}
          className="flex items-center gap-2 bg-blue-800 hover:bg-blue-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
        >
          <UserPlus className="w-4 h-4" /> Add User
        </button>
      </div>

      {/* Role Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {roleStats.map((r) => (
          <div key={r.role} className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
            <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${ROLE_COLORS[r.role as UserRole]}`}>{r.label}</span>
            <p className="text-2xl font-bold text-gray-900 mt-2">{r.count}</p>
            <p className="text-xs text-gray-500">{r.active} active</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 flex flex-wrap gap-3">
        <input
          type="text"
          placeholder="Search by name or email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 min-w-[200px] border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">All Roles</option>
          {Object.entries(ROLE_LABELS).map(([r, l]) => <option key={r} value={r}>{l}</option>)}
        </select>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-600 uppercase">Name</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-600 uppercase">Email</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-600 uppercase">Role</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-600 uppercase">LGU</th>
                <th className="text-center px-4 py-3 text-xs font-semibold text-gray-600 uppercase">Status</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-600 uppercase">Created</th>
                <th className="text-center px-4 py-3 text-xs font-semibold text-gray-600 uppercase">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filtered.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-10 text-gray-400">No users found.</td></tr>
              ) : (
                filtered.map((u) => (
                  <tr key={u.id} className={`hover:bg-gray-50 ${!u.active ? 'opacity-60' : ''}`}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center text-sm font-bold text-blue-700 flex-shrink-0">
                          {u.name.charAt(0)}
                        </div>
                        <span className="font-medium text-gray-900">{u.name}</span>
                        {u.id === currentUser?.id && (
                          <span className="text-xs bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded">You</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-gray-600 text-xs">{u.email}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${ROLE_COLORS[u.role]}`}>
                        {ROLE_LABELS[u.role]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-600 text-sm">{u.lgu || '—'}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${u.active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'}`}>
                        {u.active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500">{u.createdAt}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-center gap-1">
                        <button onClick={() => openEdit(u)} className="p-1.5 hover:bg-blue-50 text-blue-600 rounded transition-colors" title="Edit">
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleToggleActive(u.id)}
                          disabled={u.id === currentUser?.id}
                          className="p-1.5 hover:bg-amber-50 text-amber-600 rounded transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                          title={u.active ? 'Deactivate' : 'Activate'}
                        >
                          {u.active ? <ToggleRight className="w-3.5 h-3.5" /> : <ToggleLeft className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          onClick={() => setDeleteConfirm(u.id)}
                          disabled={u.id === currentUser?.id}
                          className="p-1.5 hover:bg-red-50 text-red-500 rounded transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg">
            <div className="bg-blue-800 text-white px-6 py-4 rounded-t-2xl flex justify-between items-center">
              <h3 className="font-bold">{editingUser ? 'Edit User' : 'Add New User'}</h3>
              <button onClick={() => setShowModal(false)} className="text-blue-200 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Full Name <span className="text-red-500">*</span></label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="Juan dela Cruz"
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Email Address <span className="text-red-500">*</span></label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                    placeholder="user@dilg-ilocos.gov.ph"
                    disabled={!!editingUser}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-50 disabled:text-gray-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Role <span className="text-red-500">*</span></label>
                  <select
                    value={form.role}
                    onChange={(e) => setForm((f) => ({ ...f, role: e.target.value as UserRole, lgu: '' }))}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {Object.entries(ROLE_LABELS).map(([r, l]) => <option key={r} value={r}>{l}</option>)}
                  </select>
                </div>
                {form.role === 'lgu_encoder' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">LGU <span className="text-red-500">*</span></label>
                    <select
                      value={form.lgu}
                      onChange={(e) => setForm((f) => ({ ...f, lgu: e.target.value }))}
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">-- Select LGU --</option>
                      {ILOCOS_NORTE_LGUS.map((l) => <option key={l} value={l}>{l}</option>)}
                    </select>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-3">
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.active}
                    onChange={(e) => setForm((f) => ({ ...f, active: e.target.checked }))}
                    className="sr-only peer"
                  />
                  <div className="w-10 h-5 bg-gray-200 peer-focus:ring-2 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600" />
                </label>
                <span className="text-sm text-gray-700">Account Active</span>
              </div>
              <div className="flex gap-3 justify-end pt-2">
                <button onClick={() => setShowModal(false)} className="px-5 py-2 border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50">Cancel</button>
                <button onClick={handleSave} className="px-5 py-2 bg-blue-800 hover:bg-blue-700 text-white rounded-lg text-sm font-medium flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" /> {editingUser ? 'Save Changes' : 'Create User'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 text-center">
            <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Trash2 className="w-6 h-6 text-red-600" />
            </div>
            <h3 className="text-lg font-bold text-gray-900 mb-2">Delete User?</h3>
            <p className="text-sm text-gray-600 mb-6">This action cannot be undone. The user will lose all access.</p>
            <div className="flex gap-3 justify-center">
              <button onClick={() => setDeleteConfirm(null)} className="px-5 py-2 border border-gray-300 text-gray-700 rounded-lg text-sm font-medium">Cancel</button>
              <button onClick={() => handleDelete(deleteConfirm)} className="px-5 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-medium">Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
