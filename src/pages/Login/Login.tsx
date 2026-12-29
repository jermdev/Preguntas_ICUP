import React, { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react';
import { getHomePathForRole, useAuth } from '../../context/AuthContext';
import { getUserFacingError } from '../../utils/userFacingError';
import styles from './Login.module.css';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface LoginLocationState {
  registrationSuccess?: boolean;
  registeredEmail?: string;
}

export const Login: React.FC = () => {
  const { isAuthenticated, role, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const locationState = (location.state as LoginLocationState | null) ?? null;

  const [email, setEmail] = useState(locationState?.registeredEmail ?? '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [registrationSuccess] = useState(Boolean(locationState?.registrationSuccess));

  if (isAuthenticated && role) {
    return <Navigate to={getHomePathForRole(role)} replace />;
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setErrorMessage(null);

    const cleanEmail = email.trim();
    if (!cleanEmail && !password) {
      setErrorMessage('Ingresa tu correo electrónico y tu contraseña para continuar.');
      return;
    }
    if (!cleanEmail) {
      setErrorMessage('Ingresa tu correo electrónico para continuar.');
      return;
    }
    if (!EMAIL_REGEX.test(cleanEmail)) {
      setErrorMessage('Ingresa un correo electrónico válido (por ejemplo, nombre@dominio.com).');
      return;
    }
    if (!password) {
      setErrorMessage('Ingresa tu contraseña para continuar.');
      return;
    }

    setIsSubmitting(true);
    try {
      const userProfile = await login({ email: cleanEmail, password });
      navigate(getHomePathForRole(userProfile.role_name), { replace: true });
    } catch (err) {
      setErrorMessage(
        getUserFacingError(err, 'No pudimos iniciar sesión. Intenta nuevamente en unos momentos.'),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className={styles.page}>
      <section className={styles.card} aria-labelledby="login-title">
        <div className={styles.cardHeader}>
          <span className={styles.eyebrow}>Acceso a la plataforma</span>
          <h1 id="login-title" className={styles.title}>
            Iniciar sesión
          </h1>
          <p className={styles.subtitle}>
            Ingresa con tu cuenta para consultar, enviar o responder preguntas en ICUP.
          </p>
        </div>

        {registrationSuccess && !errorMessage && (
          <div className={styles.successAlert} role="status">
            <CheckCircle2 size={18} aria-hidden="true" />
            <span>Tu cuenta fue creada correctamente. Ya puedes iniciar sesión.</span>
          </div>
        )}

        {errorMessage && (
          <div className={styles.errorAlert} role="alert">
            <AlertCircle size={18} aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          <div className={styles.field}>
            <label htmlFor="login-email" className={styles.label}>
              Correo electrónico
            </label>
            <div className={styles.inputWrapper}>
              <Mail size={16} className={styles.inputIcon} aria-hidden="true" />
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder="tucorreo@ejemplo.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                disabled={isSubmitting}
                className={styles.input}
                required
              />
            </div>
          </div>

          <div className={styles.field}>
            <label htmlFor="login-password" className={styles.label}>
              Contraseña
            </label>
            <div className={styles.inputWrapper}>
              <Lock size={16} className={styles.inputIcon} aria-hidden="true" />
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                disabled={isSubmitting}
                className={`${styles.input} ${styles.inputWithAction}`}
                required
              />
              <button
                type="button"
                className={styles.togglePassword}
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                tabIndex={-1}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <button type="submit" className={styles.submitButton} disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 size={17} className={styles.spinner} aria-hidden="true" />
                <span>Verificando...</span>
              </>
            ) : (
              <span>Ingresar</span>
            )}
          </button>
        </form>

        <div className={styles.footer}>
          <Link to="/register" className={styles.backLink}>
            ¿Tienes un código de invitación? Crear cuenta
          </Link>
        </div>
      </section>
    </main>
  );
};
