import { useState, useEffect } from 'react'
import api from '../services/api'
import { Save, AlertCircle, CheckCircle } from 'lucide-react'

function Settings() {
  const [settings, setSettings] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState({ type: '', text: '' })
  
  useEffect(() => {
    fetchSettings()
  }, [])
  
  const fetchSettings = async () => {
    try {
      const response = await api.get('/organization')
      setSettings(response.data.data)
    } catch (error) {
      console.error('Failed to fetch settings:', error)
    } finally {
      setLoading(false)
    }
  }
  
  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setMessage({ type: '', text: '' })
    
    try {
      await api.patch('/organization', {
        name: settings.name,
        settings: {
          maxUploadSize: settings.settings.maxUploadSize,
          retentionDays: settings.settings.retentionDays
        }
      })
      setMessage({ type: 'success', text: 'Settings saved successfully' })
    } catch (err) {
      setMessage({ 
        type: 'error', 
        text: err.response?.data?.error?.message || 'Failed to save settings' 
      })
    } finally {
      setSaving(false)
    }
  }
  
  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    )
  }
  
  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Organization Settings</h1>
      
      {message.text && (
        <div className={`p-4 rounded-lg flex items-center ${
          message.type === 'success' 
            ? 'bg-green-50 border border-green-200 text-green-700'
            : 'bg-red-50 border border-red-200 text-red-700'
        }`}>
          {message.type === 'success' 
            ? <CheckCircle className="h-5 w-5 mr-2" />
            : <AlertCircle className="h-5 w-5 mr-2" />
          }
          {message.text}
        </div>
      )}
      
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="bg-white rounded-xl shadow-sm p-6 space-y-4">
          <h2 className="text-lg font-medium text-gray-900 mb-4">General</h2>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Organization Name
            </label>
            <input
              type="text"
              value={settings.name}
              onChange={(e) => setSettings({ ...settings, name: e.target.value })}
              className="w-full px-4 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Organization Slug
            </label>
            <input
              type="text"
              value={settings.slug}
              disabled
              className="w-full px-4 py-2 rounded-lg border border-gray-200 bg-gray-50 text-gray-500"
            />
            <p className="text-xs text-gray-400 mt-1">This cannot be changed</p>
          </div>
        </div>
        
        <div className="bg-white rounded-xl shadow-sm p-6 space-y-4">
          <h2 className="text-lg font-medium text-gray-900 mb-4">Upload Settings</h2>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Max Upload Size
            </label>
            <select
              value={settings.settings.maxUploadSize}
              onChange={(e) => setSettings({
                ...settings,
                settings: { ...settings.settings, maxUploadSize: parseInt(e.target.value) }
              })}
              className="w-full px-4 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none"
            >
              <option value={104857600}>100 MB</option>
              <option value={262144000}>250 MB</option>
              <option value={524288000}>500 MB</option>
              <option value={1073741824}>1 GB</option>
              <option value={2147483648}>2 GB</option>
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Content Retention (days)
            </label>
            <input
              type="number"
              min="30"
              max="3650"
              value={settings.settings.retentionDays}
              onChange={(e) => setSettings({
                ...settings,
                settings: { ...settings.settings, retentionDays: parseInt(e.target.value) }
              })}
              className="w-full px-4 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none"
            />
            <p className="text-xs text-gray-400 mt-1">
              Videos will be automatically deleted after this period
            </p>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Allowed Formats
            </label>
            <div className="flex flex-wrap gap-2">
              {settings.settings.allowedFormats.map(format => (
                <span 
                  key={format}
                  className="px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-sm"
                >
                  .{format}
                </span>
              ))}
            </div>
          </div>
        </div>
        
        <button
          type="submit"
          disabled={saving}
          className="w-full py-3 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700 focus:ring-4 focus:ring-primary-200 transition-all disabled:opacity-50 flex items-center justify-center"
        >
          <Save className="h-5 w-5 mr-2" />
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </form>
    </div>
  )
}

export default Settings
