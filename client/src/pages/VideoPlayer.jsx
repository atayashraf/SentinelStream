import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useSocket } from '../context/SocketContext'
import videoService from '../services/videoService'
import { 
  ArrowLeft, 
  Edit, 
  Trash2, 
  AlertTriangle,
  Clock,
  Eye,
  Calendar,
  HardDrive,
  Save,
  X
} from 'lucide-react'

function VideoPlayer() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user, isAdmin } = useAuth()
  const { subscribeToVideo, unsubscribeFromVideo, onVideoProgress, onVideoCompleted, onVideoFailed } = useSocket()
  
  const videoRef = useRef(null)
  const [video, setVideo] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [editing, setEditing] = useState(false)
  const [editData, setEditData] = useState({ title: '', description: '', tags: [] })
  const [processing, setProcessing] = useState({ progress: 0, stage: '' })
  const [deleting, setDeleting] = useState(false)
  
  useEffect(() => {
    fetchVideo()
    subscribeToVideo(id)
    
    return () => {
      unsubscribeFromVideo(id)
    }
  }, [id])
  
  useEffect(() => {
    const unsubProgress = onVideoProgress((data) => {
      if (data.videoId === id) {
        setProcessing({ progress: data.progress, stage: data.stage })
      }
    })
    
    const unsubComplete = onVideoCompleted((data) => {
      if (data.videoId === id) {
        fetchVideo()
      }
    })
    
    const unsubFailed = onVideoFailed((data) => {
      if (data.videoId === id) {
        fetchVideo()
      }
    })
    
    return () => {
      unsubProgress()
      unsubComplete()
      unsubFailed()
    }
  }, [id, onVideoProgress, onVideoCompleted, onVideoFailed])
  
  const fetchVideo = async () => {
    try {
      const response = await videoService.get(id)
      setVideo(response.data)
      setEditData({
        title: response.data.title,
        description: response.data.description || '',
        tags: response.data.tags || []
      })
      setProcessing({
        progress: response.data.processingProgress || 0,
        stage: response.data.processingStage || ''
      })
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to load video')
    } finally {
      setLoading(false)
    }
  }
  
  const handleSave = async () => {
    try {
      await videoService.update(id, editData)
      setVideo({ ...video, ...editData })
      setEditing(false)
    } catch (err) {
      alert(err.response?.data?.error?.message || 'Failed to update video')
    }
  }
  
  const handleDelete = async () => {
    if (!confirm('Are you sure you want to delete this video? This cannot be undone.')) {
      return
    }
    
    setDeleting(true)
    try {
      await videoService.delete(id)
      navigate('/videos')
    } catch (err) {
      alert(err.response?.data?.error?.message || 'Failed to delete video')
      setDeleting(false)
    }
  }
  
  const canEdit = video && (video.uploadedBy?.id === user?.id || isAdmin)
  
  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    )
  }
  
  if (error) {
    return (
      <div className="text-center py-12">
        <p className="text-red-600 mb-4">{error}</p>
        <Link to="/videos" className="text-primary-600 hover:text-primary-700">
          ← Back to videos
        </Link>
      </div>
    )
  }
  
  return (
    <div className="space-y-6">
      {/* Back button */}
      <Link 
        to="/videos" 
        className="inline-flex items-center text-gray-600 hover:text-gray-900"
      >
        <ArrowLeft className="h-5 w-5 mr-2" />
        Back to videos
      </Link>
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Video player */}
        <div className="lg:col-span-2">
          <div className="bg-black rounded-xl overflow-hidden aspect-video">
            {video.status === 'completed' ? (
              <video
                ref={videoRef}
                className="w-full h-full"
                controls
                preload="metadata"
                src={videoService.getStreamUrl(id)}
              >
                Your browser does not support video playback.
              </video>
            ) : video.status === 'processing' ? (
              <div className="w-full h-full flex flex-col items-center justify-center text-white">
                <Clock className="h-16 w-16 mb-4 animate-pulse" />
                <p className="text-lg mb-2">Processing video...</p>
                <div className="w-64 h-2 bg-gray-700 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-primary-500 transition-all duration-300"
                    style={{ width: `${processing.progress}%` }}
                  />
                </div>
                <p className="text-sm text-gray-400 mt-2">
                  {processing.progress}% - {processing.stage}
                </p>
              </div>
            ) : video.status === 'failed' ? (
              <div className="w-full h-full flex flex-col items-center justify-center text-white">
                <AlertTriangle className="h-16 w-16 mb-4 text-red-500" />
                <p className="text-lg">Processing failed</p>
                <p className="text-sm text-gray-400 mt-2">{video.processingError}</p>
              </div>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-white">
                <Clock className="h-16 w-16 mb-4" />
                <p className="text-lg">Waiting for processing...</p>
              </div>
            )}
          </div>
          
          {/* Flagged warning */}
          {video.sensitivity?.status === 'flagged' && (
            <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg flex items-start">
              <AlertTriangle className="h-5 w-5 text-red-600 mt-0.5 mr-3 flex-shrink-0" />
              <div>
                <p className="font-medium text-red-800">Content Flagged</p>
                <p className="text-sm text-red-600 mt-1">
                  This video has been flagged for: {video.sensitivity.flags.join(', ')}
                </p>
              </div>
            </div>
          )}
        </div>
        
        {/* Video info */}
        <div className="space-y-6">
          <div className="bg-white rounded-xl shadow-sm p-6">
            {editing ? (
              <div className="space-y-4">
                <input
                  type="text"
                  value={editData.title}
                  onChange={(e) => setEditData({ ...editData, title: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none"
                  placeholder="Title"
                />
                <textarea
                  value={editData.description}
                  onChange={(e) => setEditData({ ...editData, description: e.target.value })}
                  rows={4}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none resize-none"
                  placeholder="Description"
                />
                <input
                  type="text"
                  value={editData.tags.join(', ')}
                  onChange={(e) => setEditData({ 
                    ...editData, 
                    tags: e.target.value.split(',').map(t => t.trim()).filter(Boolean)
                  })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none"
                  placeholder="Tags (comma separated)"
                />
                <div className="flex gap-2">
                  <button
                    onClick={handleSave}
                    className="flex-1 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors flex items-center justify-center"
                  >
                    <Save className="h-4 w-4 mr-2" />
                    Save
                  </button>
                  <button
                    onClick={() => setEditing(false)}
                    className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-start justify-between">
                  <h1 className="text-xl font-bold text-gray-900">{video.title}</h1>
                  {canEdit && (
                    <button
                      onClick={() => setEditing(true)}
                      className="p-2 text-gray-400 hover:text-gray-600 transition-colors"
                    >
                      <Edit className="h-5 w-5" />
                    </button>
                  )}
                </div>
                
                {video.description && (
                  <p className="text-gray-600 mt-2">{video.description}</p>
                )}
                
                {video.tags?.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-4">
                    {video.tags.map(tag => (
                      <span 
                        key={tag}
                        className="px-2 py-1 bg-gray-100 text-gray-600 text-sm rounded-md"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
          
          {/* Metadata */}
          <div className="bg-white rounded-xl shadow-sm p-6 space-y-4">
            <h3 className="font-medium text-gray-900">Details</h3>
            
            <div className="space-y-3 text-sm">
              <div className="flex items-center text-gray-600">
                <Eye className="h-4 w-4 mr-3" />
                {video.viewCount} views
              </div>
              <div className="flex items-center text-gray-600">
                <Calendar className="h-4 w-4 mr-3" />
                {new Date(video.createdAt).toLocaleDateString()}
              </div>
              <div className="flex items-center text-gray-600">
                <HardDrive className="h-4 w-4 mr-3" />
                {formatBytes(video.fileSize)}
              </div>
              {video.duration > 0 && (
                <div className="flex items-center text-gray-600">
                  <Clock className="h-4 w-4 mr-3" />
                  {formatDuration(video.duration)}
                </div>
              )}
              {video.resolution?.width > 0 && (
                <div className="text-gray-600 ml-7">
                  {video.resolution.width}x{video.resolution.height}
                </div>
              )}
            </div>
            
            <div className="pt-4 border-t">
              <p className="text-sm text-gray-500">Uploaded by</p>
              <p className="font-medium text-gray-900">
                {video.uploadedBy?.firstName} {video.uploadedBy?.lastName}
              </p>
            </div>
          </div>
          
          {/* Actions */}
          {canEdit && (
            <button
              onClick={handleDelete}
              disabled={deleting}
              className="w-full py-3 border border-red-300 text-red-600 rounded-lg hover:bg-red-50 transition-colors flex items-center justify-center disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4 mr-2" />
              {deleting ? 'Deleting...' : 'Delete Video'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function formatBytes(bytes) {
  if (!bytes) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

function formatDuration(seconds) {
  const hours = Math.floor(seconds / 3600)
  const mins = Math.floor((seconds % 3600) / 60)
  const secs = Math.floor(seconds % 60)
  
  if (hours > 0) {
    return `${hours}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

export default VideoPlayer
