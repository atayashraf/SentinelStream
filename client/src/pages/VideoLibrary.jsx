import { useState, useEffect } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useSocket } from '../context/SocketContext'
import videoService from '../services/videoService'
import { 
  Search, 
  Filter, 
  Grid, 
  List, 
  Play,
  Clock,
  AlertTriangle,
  CheckCircle,
  XCircle
} from 'lucide-react'

function VideoLibrary() {
  const { isAdmin } = useAuth()
  const { onVideoCompleted, onVideoFailed, onVideoFlagged } = useSocket()
  const [searchParams, setSearchParams] = useSearchParams()
  
  const [videos, setVideos] = useState([])
  const [loading, setLoading] = useState(true)
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 })
  const [viewMode, setViewMode] = useState('grid')
  
  const [filters, setFilters] = useState({
    search: searchParams.get('search') || '',
    status: searchParams.get('status') || '',
    sensitivity: searchParams.get('sensitivity') || ''
  })
  
  useEffect(() => {
    fetchVideos()
  }, [searchParams])
  
  useEffect(() => {
    // Listen for real-time updates
    const unsubComplete = onVideoCompleted(handleVideoUpdate)
    const unsubFailed = onVideoFailed(handleVideoUpdate)
    const unsubFlagged = onVideoFlagged(handleVideoUpdate)
    
    return () => {
      unsubComplete()
      unsubFailed()
      unsubFlagged()
    }
  }, [onVideoCompleted, onVideoFailed, onVideoFlagged])
  
  const handleVideoUpdate = (data) => {
    setVideos(prev => prev.map(v => 
      v.id === data.videoId 
        ? { ...v, status: data.status || v.status, sensitivity: data.sensitivity || v.sensitivity }
        : v
    ))
  }
  
  const fetchVideos = async () => {
    setLoading(true)
    try {
      const params = {
        page: searchParams.get('page') || 1,
        limit: 12,
        search: searchParams.get('search') || undefined,
        status: searchParams.get('status') || undefined,
        sensitivity: searchParams.get('sensitivity') || undefined
      }
      
      const response = await videoService.list(params)
      setVideos(response.data)
      setPagination({
        page: response.meta.page,
        totalPages: response.meta.totalPages,
        total: response.meta.total
      })
    } catch (error) {
      console.error('Failed to fetch videos:', error)
    } finally {
      setLoading(false)
    }
  }
  
  const applyFilters = () => {
    const params = new URLSearchParams()
    if (filters.search) params.set('search', filters.search)
    if (filters.status) params.set('status', filters.status)
    if (filters.sensitivity) params.set('sensitivity', filters.sensitivity)
    params.set('page', '1')
    setSearchParams(params)
  }
  
  const clearFilters = () => {
    setFilters({ search: '', status: '', sensitivity: '' })
    setSearchParams({})
  }
  
  const goToPage = (page) => {
    const params = new URLSearchParams(searchParams)
    params.set('page', page.toString())
    setSearchParams(params)
  }
  
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Video Library</h1>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setViewMode('grid')}
            className={`p-2 rounded-lg ${viewMode === 'grid' ? 'bg-primary-100 text-primary-600' : 'text-gray-400 hover:text-gray-600'}`}
          >
            <Grid className="h-5 w-5" />
          </button>
          <button
            onClick={() => setViewMode('list')}
            className={`p-2 rounded-lg ${viewMode === 'list' ? 'bg-primary-100 text-primary-600' : 'text-gray-400 hover:text-gray-600'}`}
          >
            <List className="h-5 w-5" />
          </button>
        </div>
      </div>
      
      {/* Filters */}
      <div className="bg-white rounded-xl shadow-sm p-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex-1 min-w-[200px]">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Search videos..."
                value={filters.search}
                onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
                className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none"
              />
            </div>
          </div>
          
          <select
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value })}
            className="px-4 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none"
          >
            <option value="">All Status</option>
            <option value="uploaded">Uploaded</option>
            <option value="processing">Processing</option>
            <option value="completed">Completed</option>
            <option value="failed">Failed</option>
          </select>
          
          {isAdmin && (
            <select
              value={filters.sensitivity}
              onChange={(e) => setFilters({ ...filters, sensitivity: e.target.value })}
              className="px-4 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none"
            >
              <option value="">All Content</option>
              <option value="safe">Safe</option>
              <option value="flagged">Flagged</option>
              <option value="pending">Pending Review</option>
            </select>
          )}
          
          <button
            onClick={applyFilters}
            className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
          >
            Apply
          </button>
          
          <button
            onClick={clearFilters}
            className="px-4 py-2 text-gray-600 hover:text-gray-900 transition-colors"
          >
            Clear
          </button>
        </div>
      </div>
      
      {/* Results */}
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
        </div>
      ) : videos.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm p-12 text-center">
          <Play className="h-12 w-12 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-500">No videos found</p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {videos.map(video => (
            <VideoCard key={video.id} video={video} />
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm divide-y">
          {videos.map(video => (
            <VideoRow key={video.id} video={video} />
          ))}
        </div>
      )}
      
      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            onClick={() => goToPage(pagination.page - 1)}
            disabled={pagination.page === 1}
            className="px-4 py-2 rounded-lg border border-gray-300 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
          >
            Previous
          </button>
          <span className="px-4 py-2 text-gray-600">
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <button
            onClick={() => goToPage(pagination.page + 1)}
            disabled={pagination.page === pagination.totalPages}
            className="px-4 py-2 rounded-lg border border-gray-300 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
          >
            Next
          </button>
        </div>
      )}
    </div>
  )
}

function VideoCard({ video }) {
  return (
    <Link 
      to={`/videos/${video.id}`}
      className="bg-white rounded-xl shadow-sm overflow-hidden hover:shadow-md transition-shadow"
    >
      <div className="aspect-video bg-gray-200 relative">
        <img 
          src={video.thumbnailUrl}
          alt={video.title}
          className="w-full h-full object-cover"
          onError={(e) => e.target.style.display = 'none'}
        />
        {video.duration > 0 && (
          <span className="absolute bottom-2 right-2 bg-black/70 text-white text-xs px-2 py-1 rounded">
            {formatDuration(video.duration)}
          </span>
        )}
        <StatusIcon status={video.status} sensitivity={video.sensitivity?.status} />
      </div>
      <div className="p-4">
        <h3 className="font-medium text-gray-900 truncate">{video.title}</h3>
        <p className="text-sm text-gray-500 mt-1">
          {video.uploadedBy?.firstName} {video.uploadedBy?.lastName}
        </p>
        <p className="text-xs text-gray-400 mt-1">
          {new Date(video.createdAt).toLocaleDateString()}
        </p>
      </div>
    </Link>
  )
}

function VideoRow({ video }) {
  return (
    <Link 
      to={`/videos/${video.id}`}
      className="flex items-center p-4 hover:bg-gray-50 transition-colors"
    >
      <div className="w-32 h-20 bg-gray-200 rounded-md overflow-hidden flex-shrink-0 relative">
        <img 
          src={video.thumbnailUrl}
          alt={video.title}
          className="w-full h-full object-cover"
          onError={(e) => e.target.style.display = 'none'}
        />
        <StatusIcon status={video.status} sensitivity={video.sensitivity?.status} small />
      </div>
      <div className="ml-4 flex-1 min-w-0">
        <h3 className="font-medium text-gray-900 truncate">{video.title}</h3>
        <p className="text-sm text-gray-500">
          {video.uploadedBy?.firstName} {video.uploadedBy?.lastName} • {formatDuration(video.duration)}
        </p>
      </div>
      <div className="ml-4 text-right">
        <StatusBadge status={video.status} sensitivity={video.sensitivity?.status} />
        <p className="text-xs text-gray-400 mt-1">
          {new Date(video.createdAt).toLocaleDateString()}
        </p>
      </div>
    </Link>
  )
}

function StatusIcon({ status, sensitivity, small = false }) {
  const size = small ? 'h-4 w-4' : 'h-5 w-5'
  const padding = small ? 'p-1' : 'p-1.5'
  
  if (sensitivity === 'flagged') {
    return (
      <div className={`absolute top-2 left-2 bg-red-500 text-white rounded-full ${padding}`}>
        <AlertTriangle className={size} />
      </div>
    )
  }
  
  if (status === 'processing') {
    return (
      <div className={`absolute top-2 left-2 bg-yellow-500 text-white rounded-full ${padding}`}>
        <Clock className={size} />
      </div>
    )
  }
  
  if (status === 'failed') {
    return (
      <div className={`absolute top-2 left-2 bg-red-500 text-white rounded-full ${padding}`}>
        <XCircle className={size} />
      </div>
    )
  }
  
  return null
}

function StatusBadge({ status, sensitivity }) {
  if (sensitivity === 'flagged') {
    return (
      <span className="px-3 py-1 rounded-full text-xs font-medium bg-red-100 text-red-700">
        Flagged
      </span>
    )
  }
  
  const statusStyles = {
    uploaded: 'bg-gray-100 text-gray-700',
    processing: 'bg-yellow-100 text-yellow-700',
    completed: 'bg-green-100 text-green-700',
    failed: 'bg-red-100 text-red-700'
  }
  
  return (
    <span className={`px-3 py-1 rounded-full text-xs font-medium capitalize ${statusStyles[status]}`}>
      {status}
    </span>
  )
}

function formatDuration(seconds) {
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

export default VideoLibrary
