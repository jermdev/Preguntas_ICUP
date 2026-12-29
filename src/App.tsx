import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Header } from './components/Header';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { AdminInvitations } from './pages/AdminInvitations';
import { AdminUsers } from './pages/AdminUsers';
import { Login } from './pages/Login';
import { MentorQuestions } from './pages/MentorQuestions';
import { MyQuestions } from './pages/MyQuestions';
import { NotFound } from './pages/NotFound';
import { Profile } from './pages/Profile';
import { Register } from './pages/Register';

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Header />
        <Routes>
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          <Route
            path="/mis-preguntas"
            element={
              <ProtectedRoute allowedRoles={['consultant', 'mentor', 'admin']}>
                <MyQuestions />
              </ProtectedRoute>
            }
          />

          <Route
            path="/preguntas"
            element={
              <ProtectedRoute allowedRoles={['mentor', 'admin']}>
                <MentorQuestions />
              </ProtectedRoute>
            }
          />

          <Route
            path="/perfil"
            element={
              <ProtectedRoute allowedRoles={['consultant', 'mentor', 'admin']}>
                <Profile />
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin/usuarios"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminUsers />
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin/invitaciones"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminInvitations />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
