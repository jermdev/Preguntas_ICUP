import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Header } from './components/Header';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { AdminUsers } from './pages/AdminUsers';
import { Home } from './pages/Home';
import { Login } from './pages/Login';
import { MentorQuestions } from './pages/MentorQuestions';
import { MyQuestions } from './pages/MyQuestions';
import { NotFound } from './pages/NotFound';
import { Profile } from './pages/Profile';

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Header />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />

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

          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
