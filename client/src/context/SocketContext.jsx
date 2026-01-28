import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { io } from 'socket.io-client'
import { useAuth } from './AuthContext'

const SocketContext = createContext(null)

export function SocketProvider({ children }) {
  const [socket, setSocket] = useState(null)
  const [connected, setConnected] = useState(false)
  const { accessToken, user } = useAuth()
  
  useEffect(() => {
    if (!accessToken || !user) {
      if (socket) {
        socket.disconnect()
        setSocket(null)
        setConnected(false)
      }
      return
    }
    
    const newSocket = io(import.meta.env.VITE_API_URL || 'http://localhost:5000', {
      auth: { token: accessToken },
      transports: ['websocket', 'polling']
    })
    
    newSocket.on('connect', () => {
      console.log('Socket connected')
      setConnected(true)
    })
    
    newSocket.on('disconnect', () => {
      console.log('Socket disconnected')
      setConnected(false)
    })
    
    newSocket.on('connect_error', (error) => {
      console.error('Socket connection error:', error.message)
    })
    
    setSocket(newSocket)
    
    return () => {
      newSocket.disconnect()
    }
  }, [accessToken, user])
  
  const subscribeToVideo = useCallback((videoId) => {
    if (socket && connected) {
      socket.emit('video:subscribe', { videoId })
    }
  }, [socket, connected])
  
  const unsubscribeFromVideo = useCallback((videoId) => {
    if (socket && connected) {
      socket.emit('video:unsubscribe', { videoId })
    }
  }, [socket, connected])
  
  const onVideoProgress = useCallback((callback) => {
    if (socket) {
      socket.on('video:progress', callback)
      return () => socket.off('video:progress', callback)
    }
    return () => {}
  }, [socket])
  
  const onVideoCompleted = useCallback((callback) => {
    if (socket) {
      socket.on('video:completed', callback)
      return () => socket.off('video:completed', callback)
    }
    return () => {}
  }, [socket])
  
  const onVideoFailed = useCallback((callback) => {
    if (socket) {
      socket.on('video:failed', callback)
      return () => socket.off('video:failed', callback)
    }
    return () => {}
  }, [socket])
  
  const onVideoFlagged = useCallback((callback) => {
    if (socket) {
      socket.on('video:flagged', callback)
      return () => socket.off('video:flagged', callback)
    }
    return () => {}
  }, [socket])
  
  const value = {
    socket,
    connected,
    subscribeToVideo,
    unsubscribeFromVideo,
    onVideoProgress,
    onVideoCompleted,
    onVideoFailed,
    onVideoFlagged
  }
  
  return (
    <SocketContext.Provider value={value}>
      {children}
    </SocketContext.Provider>
  )
}

export function useSocket() {
  const context = useContext(SocketContext)
  if (!context) {
    throw new Error('useSocket must be used within a SocketProvider')
  }
  return context
}
