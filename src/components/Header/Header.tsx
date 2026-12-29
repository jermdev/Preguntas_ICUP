import React from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  HelpCircle,
  Link2,
  LogIn,
  LogOut,
  MessageSquare,
  ShieldCheck,
  User,
  Users,
} from 'lucide-react';
import { ThemeToggle } from '../ThemeToggle';
import { getHomePathForRole, getRoleLabel, useAuth } from '../../context/AuthContext';
import styles from './Header.module.css';

export const Header: React.FC = () => {
  const { isAuthenticated, profile, role, isMentor, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = (): void => {
    logout();
    navigate('/login', { replace: true });
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }): string =>
    `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`;

  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link
          to={isAuthenticated ? getHomePathForRole(role) : '/'}
          className={styles.brand}
          aria-label="Ir a la página principal"
        >
          <div className={styles.logoIconWrapper}>
            <HelpCircle className={styles.logoIcon} aria-hidden="true" />
          </div>
          <div className={styles.brandInfo}>
            <h1 className={styles.brandTitle}>
              <span>Preguntas ICUP</span>
              {isAuthenticated ? (
                <span className={styles.badgeRole}>{getRoleLabel(role)}</span>
              ) : (
                <span className={styles.badgeReadOnly}>Lectura</span>
              )}
            </h1>
            <p className={styles.brandSubtitle}>
              {isAuthenticated
                ? 'Plataforma de consultas y mentoría'
                : 'Visualizador interactivo y dinámico de consultas'}
            </p>
          </div>
        </Link>

        {isAuthenticated && (
          <nav className={styles.nav} aria-label="Navegación principal">
            {isMentor ? (
              <NavLink to="/preguntas" className={navLinkClass}>
                <MessageSquare size={15} aria-hidden="true" />
                <span>Preguntas</span>
              </NavLink>
            ) : (
              <NavLink to="/mis-preguntas" className={navLinkClass}>
                <MessageSquare size={15} aria-hidden="true" />
                <span>Mis preguntas</span>
              </NavLink>
            )}

            {isAdmin && (
              <>
                <NavLink to="/admin/usuarios" className={navLinkClass}>
                  <ShieldCheck size={15} aria-hidden="true" />
                  <span>Roles y Staff</span>
                </NavLink>
                <NavLink to="/admin/invitaciones" className={navLinkClass}>
                  <Link2 size={15} aria-hidden="true" />
                  <span>Invitaciones</span>
                </NavLink>
              </>
            )}

            <NavLink to="/perfil" className={navLinkClass}>
              <User size={15} aria-hidden="true" />
              <span>Perfil</span>
            </NavLink>
          </nav>
        )}

        <div className={styles.actions}>
          {isAuthenticated && profile ? (
            <>
              <Link to="/perfil" className={styles.userChip} title={`${profile.name} ${profile.last_names}`}>
                <Users size={14} aria-hidden="true" />
                <span className={styles.userChipName}>{profile.name || profile.email}</span>
              </Link>
              <button
                type="button"
                className={styles.logoutButton}
                onClick={handleLogout}
                title="Cerrar sesión"
                aria-label="Cerrar sesión"
              >
                <LogOut size={16} aria-hidden="true" />
                <span className={styles.actionText}>Salir</span>
              </button>
            </>
          ) : (
            <Link to="/login" className={styles.loginButton}>
              <LogIn size={15} aria-hidden="true" />
              <span>Iniciar sesión</span>
            </Link>
          )}
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
};
