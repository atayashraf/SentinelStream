import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import api from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [accessToken, setAccessToken] = useState(null)
  
  // Initialize auth state
  useEffect(() => {
    const storedToken = localStorage.getItem('accessToken')
    if (storedToken) {
      setAccessToken(storedToken)
      fetchUser(storedToken)
    } else {
      setLoading(false)
    }
  }, [])
  
  const fetchUser = async (token) => {
    try {
      api.defaults.headers.common['Authorization'] = `Bearer ${token}`
      const response = await api.get('/users/me')
      setUser(response.data.data)
    } catch (error) {
      localStorage.removeItem('accessToken')
      setAccessToken(null)
    } finally {
      setLoading(false)
    }
  }
  
  const login = async (email, password) => {
    const response = await api.post('/auth/login', { email, password })
    const { user: userData, accessToken: token } = response.data.data
    
    localStorage.setItem('accessToken', token)
    api.defaults.headers.common['Authorization'] = `Bearer ${token}`
    setAccessToken(token)
    setUser(userData)
    
    return userData
  }
  
  const register = async (data) => {
    const response = await api.post('/auth/register', data)
    const { user: userData, accessToken: token } = response.data.data
    
    localStorage.setItem('accessToken', token)
    api.defaults.headers.common['Authorization'] = `Bearer ${token}`
    setAccessToken(token)
    setUser(userData)
    
    return userData
  }
  
  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout')
    } catch (error) {
      // Ignore errors on logout
    } finally {
      localStorage.removeItem('accessToken')
      delete api.defaults.headers.common['Authorization']
      setAccessToken(null)
      setUser(null)
    }
  }, [])
  
  const refreshToken = async () => {
    try {
      const response = await api.post('/auth/refresh')
      const { accessToken: token } = response.data.data
      
      localStorage.setItem('accessToken', token)
      api.defaults.headers.common['Authorization'] = `Bearer ${token}`
      setAccessToken(token)
      
      return token
    } catch (error) {
      logout()
      throw error
    }
  }
  
  const value = {
    user,
    accessToken,
    loading,
    login,
    register,
    logout,
    refreshToken,
    isAdmin: user?.role === 'admin',
    isEditor: user?.role === 'editor' || user?.role === 'admin',
    isViewer: !!user
  }
  
  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
