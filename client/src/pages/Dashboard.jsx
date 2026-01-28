import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useSocket } from '../context/SocketContext'
import api from '../services/api'
import { 
  Video, 
  Upload, 
  Clock, 
  AlertTriangle,
  HardDrive,
  Users,
  TrendingUp
} from 'lucide-react'

function Dashboard() {
  const { user, isAdmin, isEditor } = useAuth()
  const { connected } = useSocket()
  const [stats, setStats] = useState(null)
  const [recentVideos, setRecentVideos] = useState([])
  const [loading, setLoading] = useState(true)
  
  useEffect(() => {
    fetchDashboardData()
  }, [])
  
  const fetchDashboardData = async () => {
    try {
      const [videosRes, statsRes] = await Promise.all([
        api.get('/videos', { params: { limit: 5, sortBy: 'createdAt', sortOrder: 'desc' } }),
        isAdmin ? api.get('/organization/stats') : Promise.resolve(null)
      ])
      
      setRecentVideos(videosRes.data.data)
      if (statsRes) {
        setStats(statsRes.data.data)
      }
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error)
    } finally {
      setLoading(false)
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
    <div className="space-y-6">
      {/* Welcome header */}
      <div className="bg-white rounded-xl shadow-sm p-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Welcome back, {user?.firstName}!
            </h1>
            <p className="text-gray-500 mt-1">
              Here's what's happening with your videos today.
            </p>
          </div>
          <div className={`flex items-center ${connected ? 'text-green-600' : 'text-gray-400'}`}>
            <div className={`w-2 h-2 rounded-full mr-2 ${connected ? 'bg-green-500' : 'bg-gray-400'}`}></div>
            <span className="text-sm">{connected ? 'Live' : 'Connecting...'}</span>
          </div>
        </div>
      </div>
      
      {/* Stats grid (admin only) */}
      {isAdmin && stats && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <StatCard
            icon={Video}
            label="Total Videos"
            value={stats.videos.total}
            subtext={`${stats.videos.completed} completed`}
            color="blue"
          />
          <StatCard
            icon={Clock}
            label="Processing"
            value={stats.videos.processing}
            subtext="In queue"
            color="yellow"
          />
          <StatCard
            icon={AlertTriangle}
            label="Flagged"
            value={stats.videos.flagged}
            subtext="Need review"
            color="red"
          />
          <StatCard
            icon={HardDrive}
            label="Storage Used"
            value={stats.storage.usedFormatted}
            subtext={stats.content.totalDurationFormatted + ' of content'}
            color="green"
          />
        </div>
      )}
      
      {/* Quick actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Link 
          to="/videos" 
          className="bg-white rounded-xl shadow-sm p-6 hover:shadow-md transition-shadow"
        >
          <Video className="h-10 w-10 text-primary-600 mb-4" />
          <h3 className="font-semibold text-gray-900">Browse Videos</h3>
          <p className="text-gray-500 text-sm mt-1">View and manage your video library</p>
        </Link>
        
        {isEditor && (
          <Link 
            to="/upload" 
            className="bg-white rounded-xl shadow-sm p-6 hover:shadow-md transition-shadow"
          >
            <Upload className="h-10 w-10 text-green-600 mb-4" />
            <h3 className="font-semibold text-gray-900">Upload Video</h3>
            <p className="text-gray-500 text-sm mt-1">Add new content to your library</p>
          </Link>
        )}
        
        {isAdmin && (
          <Link 
            to="/users" 
            className="bg-white rounded-xl shadow-sm p-6 hover:shadow-md transition-shadow"
          >
            <Users className="h-10 w-10 text-purple-600 mb-4" />
            <h3 className="font-semibold text-gray-900">Manage Users</h3>
            <p className="text-gray-500 text-sm mt-1">Add or manage team members</p>
          </Link>
        )}
      </div>
      
      {/* Recent videos */}
      <div className="bg-white rounded-xl shadow-sm p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold text-gray-900">Recent Videos</h2>
          <Link to="/videos" className="text-primary-600 hover:text-primary-700 text-sm font-medium">
            View all →
          </Link>
        </div>
        
        {recentVideos.length === 0 ? (
          <p className="text-gray-500 text-center py-8">No videos yet. Upload your first video!</p>
        ) : (
          <div className="space-y-4">
            {recentVideos.map(video => (
              <Link 
                key={video.id} 
                to={`/videos/${video.id}`}
                className="flex items-center p-4 rounded-lg hover:bg-gray-50 transition-colors"
              >
                <div className="w-24 h-14 bg-gray-200 rounded-md overflow-hidden flex-shrink-0">
                  <img 
                    src={video.thumbnailUrl}
                    alt={video.title}
                    className="w-full h-full object-cover"
                    onError={(e) => e.target.style.display = 'none'}
                  />
                </div>
                <div className="ml-4 flex-1 min-w-0">
                  <h3 className="font-medium text-gray-900 truncate">{video.title}</h3>
                  <p className="text-sm text-gray-500">
                    {video.uploadedBy?.firstName} {video.uploadedBy?.lastName} • {' '}
                    {new Date(video.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <StatusBadge status={video.status} sensitivity={video.sensitivity?.status} />
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function StatCard({ icon: Icon, label, value, subtext, color }) {
  const colors = {
    blue: 'bg-blue-50 text-blue-600',
    yellow: 'bg-yellow-50 text-yellow-600',
    red: 'bg-red-50 text-red-600',
    green: 'bg-green-50 text-green-600'
  }
  
  return (
    <div className="bg-white rounded-xl shadow-sm p-6">
      <div className={`w-12 h-12 rounded-lg ${colors[color]} flex items-center justify-center mb-4`}>
        <Icon className="h-6 w-6" />
      </div>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
      <p className="text-gray-500 text-sm">{label}</p>
      <p className="text-gray-400 text-xs mt-1">{subtext}</p>
    </div>
  )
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
    <span className={`px-3 py-1 rounded-full text-xs font-medium ${statusStyles[status]}`}>
      {status}
    </span>
  )
}

export default Dashboard
