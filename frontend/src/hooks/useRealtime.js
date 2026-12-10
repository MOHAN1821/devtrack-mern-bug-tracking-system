import { useEffect, useRef } from 'react';
import { useSocket } from '../context/SocketContext';

// Subscribe a component to socket events; cleans up on unmount.
// useRealtime(['bug:created', 'bug:updated'], (event, payload) => refetch())
export default function useRealtime(events, handler) {
  const { socketRef, connected } = useSocket();
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    const socket = socketRef.current;
    if (!socket) return undefined;
    const subs = events.map((ev) => {
      const fn = (payload) => handlerRef.current(ev, payload);
      socket.on(ev, fn);
      return [ev, fn];
    });
    return () => subs.forEach(([ev, fn]) => socket.off(ev, fn));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connected, events.join('|')]);
}
