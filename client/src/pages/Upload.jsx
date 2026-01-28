import { useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSocket } from '../context/SocketContext'
import videoService from '../services/videoService'
import { Upload as UploadIcon, X, Film, AlertCircle, CheckCircle } from 'lucide-react'

function Upload() {
  const navigate = useNavigate()
  const { subscribeToVideo, onVideoProgress, onVideoCompleted, onVideoFailed } = useSocket()
  
  const [file, setFile] = useState(null)
  const [dragActive, setDragActive] = useState(false)
  const [metadata, setMetadata] = useState({ title: '', description: '', tags: '' })
  const [uploadProgress, setUploadProgress] = useState(0)
  const [processingProgress, setProcessingProgress] = useState(0)
  const [status, setStatus] = useState('idle') // idle, uploading, processing, complete, error
  const [error, setError] = useState('')
  const [uploadedVideoId, setUploadedVideoId] = useState(null)
  
  const handleDrag = useCallback((e) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true)
    } else if (e.type === 'dragleave') {
      setDragActive(false)
    }
  }, [])
  
  const handleDrop = useCallback((e) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    
    const droppedFile = e.dataTransfer.files[0]
    if (droppedFile && droppedFile.type.startsWith('video/')) {
      setFile(droppedFile)
      if (!metadata.title) {
        setMetadata(prev => ({ 
          ...prev, 
          title: droppedFile.name.replace(/\.[^/.]+$/, '') 
        }))
      }
    }
  }, [metadata.title])
  
  const handleFileSelect = (e) => {
    const selectedFile = e.target.files[0]
    if (selectedFile) {
      setFile(selectedFile)
      if (!metadata.title) {
        setMetadata(prev => ({ 
          ...prev, 
          title: selectedFile.name.replace(/\.[^/.]+$/, '') 
        }))
      }
    }
  }
  
  const handleSubmit = async (e) => {
    e.preventDefault()
    
    if (!file) {
      setError('Please select a video file')
      return
    }
    
    if (!metadata.title.trim()) {
      setError('Please enter a title')
      return
    }
    
    setError('')
    setStatus('uploading')
    setUploadProgress(0)
    
    try {
      const tags = metadata.tags
        .split(',')
        .map(t => t.trim())
        .filter(Boolean)
      
      const response = await videoService.upload(
        file,
        { ...metadata, tags },
        (progress) => setUploadProgress(progress)
      )
      
      const videoId = response.data.id
      setUploadedVideoId(videoId)
      setStatus('processing')
      
      // Subscribe to processing updates
      subscribeToVideo(videoId)
      
      const unsubProgress = onVideoProgress((data) => {
        if (data.videoId === videoId) {
          setProcessingProgress(data.progress)
        }
      })
      
      const unsubComplete = onVideoCompleted((data) => {
        if (data.videoId === videoId) {
          setStatus('complete')
          unsubProgress()
          unsubComplete()
          unsubFailed()
        }
      })
      
      const unsubFailed = onVideoFailed((data) => {
        if (data.videoId === videoId) {
          setStatus('error')
          setError(data.error || 'Processing failed')
          unsubProgress()
          unsubComplete()
          unsubFailed()
        }
      })
      
    } catch (err) {
      setStatus('error')
      setError(err.response?.data?.error?.message || 'Upload failed')
    }
  }
  
  const resetForm = () => {
    setFile(null)
    setMetadata({ title: '', description: '', tags: '' })
    setUploadProgress(0)
    setProcessingProgress(0)
    setStatus('idle')
    setError('')
    setUploadedVideoId(null)
  }
  
  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Upload Video</h1>
      
      {status === 'complete' ? (
        <div className="bg-white rounded-xl shadow-sm p-8 text-center">
          <CheckCircle className="h-16 w-16 text-green-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Upload Complete!</h2>
          <p className="text-gray-600 mb-6">Your video has been processed and is ready to view.</p>
          <div className="flex justify-center gap-4">
            <button
              onClick={() => navigate(`/videos/${uploadedVideoId}`)}
              className="px-6 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
            >
              View Video
            </button>
            <button
              onClick={resetForm}
              className="px-6 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Upload Another
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg flex items-center text-red-700">
              <AlertCircle className="h-5 w-5 mr-2 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}
          
          {/* Drop zone */}
          <div
            className={`
              relative border-2 border-dashed rounded-xl p-8 text-center transition-colors
              ${dragActive ? 'border-primary-500 bg-primary-50' : 'border-gray-300'}
              ${file ? 'bg-gray-50' : 'hover:border-gray-400'}
              ${status !== 'idle' ? 'pointer-events-none opacity-60' : ''}
            `}
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
          >
            {file ? (
              <div className="flex items-center justify-center">
                <Film className="h-10 w-10 text-primary-600 mr-4" />
                <div className="text-left">
                  <p className="font-medium text-gray-900">{file.name}</p>
                  <p className="text-sm text-gray-500">
                    {(file.size / (1024 * 1024)).toFixed(2)} MB
                  </p>
                </div>
                {status === 'idle' && (
                  <button
                    type="button"
                    onClick={() => setFile(null)}
                    className="ml-4 p-1 text-gray-400 hover:text-gray-600"
                  >
                    <X className="h-5 w-5" />
                  </button>
                )}
              </div>
            ) : (
              <>
                <UploadIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600 mb-2">
                  Drag and drop your video here, or{' '}
                  <label className="text-primary-600 hover:text-primary-700 cursor-pointer">
                    browse
                    <input
                      type="file"
                      accept="video/*"
                      onChange={handleFileSelect}
                      className="hidden"
                    />
                  </label>
                </p>
                <p className="text-sm text-gray-400">
                  MP4, WebM, MOV up to 500MB
                </p>
              </>
            )}
          </div>
          
          {/* Progress bars */}
          {status === 'uploading' && (
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Uploading...</span>
                <span className="text-gray-900 font-medium">{uploadProgress}%</span>
              </div>
              <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-primary-600 transition-all duration-300"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}
          
          {status === 'processing' && (
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Processing...</span>
                <span className="text-gray-900 font-medium">{processingProgress}%</span>
              </div>
              <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-green-500 transition-all duration-300"
                  style={{ width: `${processingProgress}%` }}
                />
              </div>
            </div>
          )}
          
          {/* Metadata form */}
          <div className="bg-white rounded-xl shadow-sm p-6 space-y-4">
            <div>
              <label htmlFor="title" className="block text-sm font-medium text-gray-700 mb-2">
                Title *
              </label>
              <input
                id="title"
                type="text"
                value={metadata.title}
                onChange={(e) => setMetadata({ ...metadata, title: e.target.value })}
                disabled={status !== 'idle'}
                className="w-full px-4 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none disabled:bg-gray-100"
                placeholder="Enter video title"
              />
            </div>
            
            <div>
              <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-2">
                Description
              </label>
              <textarea
                id="description"
                value={metadata.description}
                onChange={(e) => setMetadata({ ...metadata, description: e.target.value })}
                disabled={status !== 'idle'}
                rows={3}
                className="w-full px-4 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none resize-none disabled:bg-gray-100"
                placeholder="Add a description"
              />
            </div>
            
            <div>
              <label htmlFor="tags" className="block text-sm font-medium text-gray-700 mb-2">
                Tags
              </label>
              <input
                id="tags"
                type="text"
                value={metadata.tags}
                onChange={(e) => setMetadata({ ...metadata, tags: e.target.value })}
                disabled={status !== 'idle'}
                className="w-full px-4 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none disabled:bg-gray-100"
                placeholder="tag1, tag2, tag3"
              />
              <p className="text-xs text-gray-400 mt-1">Separate tags with commas</p>
            </div>
          </div>
          
          {/* Submit button */}
          <button
            type="submit"
            disabled={!file || !metadata.title.trim() || status !== 'idle'}
            className="w-full py-3 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700 focus:ring-4 focus:ring-primary-200 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {status === 'idle' ? 'Upload Video' : 
             status === 'uploading' ? 'Uploading...' :
             status === 'processing' ? 'Processing...' : 'Upload Video'}
          </button>
        </form>
      )}
    </div>
  )
}

export default Upload
