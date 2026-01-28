import api from './api'

export const videoService = {
  // List videos with filters
  async list(params = {}) {
    const response = await api.get('/videos', { params })
    return response.data
  },
  
  // Get single video
  async get(id) {
    const response = await api.get(`/videos/${id}`)
    return response.data
  },
  
  // Upload video
  async upload(file, metadata, onProgress) {
    const formData = new FormData()
    formData.append('video', file)
    formData.append('title', metadata.title)
    if (metadata.description) {
      formData.append('description', metadata.description)
    }
    if (metadata.tags) {
      formData.append('tags', metadata.tags.join(','))
    }
    
    const response = await api.post('/videos', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (progressEvent) => {
        if (onProgress) {
          const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total)
          onProgress(percent)
        }
      }
    })
    
    return response.data
  },
  
  // Update video
  async update(id, data) {
    const response = await api.patch(`/videos/${id}`, data)
    return response.data
  },
  
  // Delete video
  async delete(id) {
    const response = await api.delete(`/videos/${id}`)
    return response.data
  },
  
  // Get processing progress
  async getProgress(id) {
    const response = await api.get(`/videos/${id}/progress`)
    return response.data
  },
  
  // Get stream URL
  getStreamUrl(id) {
    const baseUrl = import.meta.env.VITE_API_URL || ''
    return `${baseUrl}/api/videos/${id}/stream`
  },
  
  // Get thumbnail URL
  getThumbnailUrl(id) {
    const baseUrl = import.meta.env.VITE_API_URL || ''
    return `${baseUrl}/api/videos/${id}/thumbnail`
  }
}

export default videoService
