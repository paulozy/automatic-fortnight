import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ProtectedRoute } from './components/ProtectedRoute';

import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { Onboarding } from './pages/Onboarding';
import { Dashboard } from './pages/Dashboard';
import { Team } from './pages/Team';
import { League } from './pages/League';
import { Match } from './pages/Match';
import { Market } from './pages/Market';
import { Tournament } from './pages/Tournament';
import { SeasonEnd } from './pages/SeasonEnd';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Rotas publicas */}
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* Rotas protegidas (com Topbar) */}
        <Route element={<ProtectedRoute />}>
          <Route path="/onboarding" element={<Onboarding />} />
          <Route path="/" element={<Dashboard />} />
          <Route path="/team" element={<Team />} />
          <Route path="/league" element={<League />} />
          <Route path="/match/:id" element={<Match />} />
          <Route path="/market" element={<Market />} />
          <Route path="/tournament/:id" element={<Tournament />} />
          <Route path="/season-end" element={<SeasonEnd />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
