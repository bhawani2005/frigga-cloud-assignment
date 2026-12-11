import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getToken, setToken } from '../api/client.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [room, setRoom] = useState(null);
  const [loading, setLoading] = useState(!!getToken());

  const refreshMe = useCallback(async () => {
    if (!getToken()) {
      setUser(null);
      setRoom(null);
      return null;
    }
    const res = await api.get('/auth/me');
    setUser(res.user);
    setRoom(res.room);
    return res;
  }, []);

  useEffect(() => {
    if (!getToken()) return;
    refreshMe()
      .catch(() => {
        setToken(null);
        setUser(null);
        setRoom(null);
      })
      .finally(() => setLoading(false));
  }, [refreshMe]);

  const finish = ({ token, user: u, room: r }) => {
    if (token !== undefined) setToken(token);
    setUser(u);
    setRoom(r ?? null);
  };

  const register = (name, email, password) =>
    api.post('/auth/register', { name, email, password }).then(finish);
  const login = (email, password) =>
    api.post('/auth/login', { email, password }).then(finish);
  const createRoom = (payload) => api.post('/rooms', payload).then(finish);
  const joinRoom = (code) => api.post('/rooms/join', { code }).then(finish);
  const updateDuties = (payload) =>
    api.put('/rooms/me/duties', payload).then((r) => {
      setRoom(r);
      return r;
    });
  const leaveRoom = () => api.post('/rooms/leave').then(finish);
  const logout = () => {
    setToken(null);
    setUser(null);
    setRoom(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        room,
        setRoom,
        loading,
        register,
        login,
        createRoom,
        joinRoom,
        updateDuties,
        leaveRoom,
        refreshMe,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
