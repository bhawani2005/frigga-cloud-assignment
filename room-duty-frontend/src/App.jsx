import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import Layout from './components/Layout.jsx';
import Welcome from './pages/Welcome.jsx';
import RoomSetup from './pages/RoomSetup.jsx';
import Home from './pages/Home.jsx';
import Roster from './pages/Roster.jsx';
import Menu from './pages/Menu.jsx';
import Money from './pages/Money.jsx';
import Notes from './pages/Notes.jsx';
import Team from './pages/Team.jsx';

export default function App() {
  const { user, room, loading } = useAuth();
  if (loading) return <p className="muted center">Loading...</p>;
  if (!user) return <Welcome />;
  if (!user.roomId || !room) return <RoomSetup />;
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="roster" element={<Roster />} />
        <Route path="menu" element={<Menu />} />
        <Route path="money" element={<Money />} />
        <Route path="notes" element={<Notes />} />
        <Route path="team" element={<Team />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
