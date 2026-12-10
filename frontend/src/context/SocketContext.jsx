import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import toast from 'react-hot-toast';
import { useAuth } from './AuthContext';
import { API_URL, notificationsApi } from '../services/api';

const SocketContext = createContext(null);
export const useSocket = () => useContext(SocketContext);

export function SocketProvider({ children }) {
  const { token, user } = useAuth();
  const socketRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unread, setUnread] = useState(0);

  const loadNotifications = useCallback(async () => {
    try {
      const d = await notificationsApi.list({ limit: 20 });
      setNotifications(d.data);
      setUnread(d.unread);
    } catch { /* non-critical */ }
  }, []);

  useEffect(() => {
    if (!token || !user) return undefined;
    loadNotifications();
    // Same JWT as REST; empty URL = same origin (dev proxy), otherwise the Render backend.
    const socket = io(API_URL || undefined, { auth: { token }, transports: ['websocket', 'polling'] });
    socketRef.current = socket;
    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));
    socket.on('notification:new', (n) => {
      setNotifications((list) => [n, ...list].slice(0, 20));
      setUnread((u) => u + 1);
      toast(n.message, { icon: '🔔' });
    });
    return () => { socket.disconnect(); socketRef.current = null; setConnected(false); };
  }, [token, user, loadNotifications]);

  const markRead = async (id) => {
    setNotifications((l) => l.map((n) => (n._id === id ? { ...n, read: true } : n)));
    setUnread((u) => Math.max(0, u - 1));
    notificationsApi.read(id).catch(() => {});
  };
  const markAllRead = async () => {
    setNotifications((l) => l.map((n) => ({ ...n, read: true })));
    setUnread(0);
    notificationsApi.readAll().catch(() => {});
  };

  return (
    <SocketContext.Provider value={{ socketRef, connected, notifications, unread, markRead, markAllRead }}>
      {children}
    </SocketContext.Provider>
  );
}
