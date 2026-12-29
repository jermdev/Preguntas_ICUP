import React, { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  User,
} from 'lucide-react';
import { getHomePathForRole, useAuth } from '../../context/AuthContext';
import { proxyApi } from '../../services/proxyApi';
import { getUserFacingError } from '../../utils/userFacingError';
import styles from './Register.module.css';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;

export const Register: React.FC = () => {
  const { isAuthenticated, role } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const inviteFromUrl = searchParams.get('invite') ?? '';

  const [inviteCode, setInviteCode] = useState(inviteFromUrl.trim());
  const [name, setName] = useState('');
  const [lastNames, setLastNames] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [requiresEmailConfirmation, setRequiresEmailConfirmation] = useState(false);

  if (isAuthenticated && role) {
    return <Navigate to={getHomePathForRole(role)} replace />;
  }

  const clearError = (): void => {
    if (errorMessage) {
      setErrorMessage(null);
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    setErrorMessage(null);

    const cleanInviteCode = inviteCode.trim();
    const cleanName = name.trim();
    const cleanLastNames = lastNames.trim();
    const cleanEmail = email.trim();

    if (!cleanInviteCode) {
      setErrorMessage('Ingresa tu código de invitación para continuar.');
      return;
    }
    if (!cleanName) {
      setErrorMessage('Ingresa tu nombre para continuar.');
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
      setErrorMessage('Ingresa una contraseña para continuar.');
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      setErrorMessage(`La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`);
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Las contraseñas no coinciden. Verifica ambos campos.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await proxyApi.register({
        invite_code: cleanInviteCode,
        name: cleanName,
        last_names: cleanLastNames,
        email: cleanEmail,
        password,
      });

      if (response.requiresEmailConfirmation) {
        setRequiresEmailConfirmation(true);
        return;
      }

      navigate('/login', {
        replace: true,
        state: {
          registrationSuccess: true,
          registeredEmail: cleanEmail,
        },
      });
    } catch (err) {
      setErrorMessage(
        getUserFacingError(err, 'No pudimos crear tu cuenta. Intenta nuevamente en unos momentos.'),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className={styles.page}>
      <section className={styles.card} aria-labelledby="register-title">
        <div className={styles.cardHeader}>
          <span className={styles.eyebrow}>Registro por invitación</span>
          <h1 id="register-title" className={styles.title}>
            Crear cuenta
          </h1>
          <p className={styles.subtitle}>
            Usa tu código de invitación para registrarte y acceder a la plataforma ICUP.
          </p>
        </div>

        {requiresEmailConfirmation ? (
          <>
            <div className={styles.successAlert} role="status">
              <CheckCircle2 size={18} aria-hidden="true" />
              <span>
                ¡Tu cuenta fue creada! Revisa tu correo electrónico y confirma tu dirección antes de
                iniciar sesión.
              </span>
            </div>
            <Link to="/login" className={styles.submitButton}>
              Ir a iniciar sesión
            </Link>
          </>
        ) : (
          <>
            {errorMessage && (
              <div className={styles.errorAlert} role="alert">
                <AlertCircle size={18} aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form className={styles.form} onSubmit={handleSubmit} noValidate>
              <div className={styles.field}>
                <label htmlFor="register-invite-code" className={styles.label}>
                  Código de invitación
                </label>
                <div className={styles.inputWrapper}>
                  <KeyRound size={16} className={styles.inputIcon} aria-hidden="true" />
                  <input
                    id="register-invite-code"
                    type="text"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    autoComplete="off"
                    placeholder="Ingresa tu código"
                    value={inviteCode}
                    onChange={(e) => {
                      setInviteCode(e.target.value);
                      clearError();
                    }}
                    disabled={isSubmitting}
                    className={styles.input}
                    required
                  />
                </div>
              </div>

              <div className={styles.row}>
                <div className={styles.field}>
                  <label htmlFor="register-name" className={styles.label}>
                    Nombre
                  </label>
                  <div className={styles.inputWrapper}>
                    <User size={16} className={styles.inputIcon} aria-hidden="true" />
                    <input
                      id="register-name"
                      type="text"
                      autoComplete="given-name"
                      placeholder="Tu nombre"
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        clearError();
                      }}
                      disabled={isSubmitting}
                      className={styles.input}
                      required
                    />
                  </div>
                </div>

                <div className={styles.field}>
                  <label htmlFor="register-last-names" className={styles.label}>
                    Apellidos <span className={styles.optionalHint}>(opcional)</span>
                  </label>
                  <div className={styles.inputWrapper}>
                    <User size={16} className={styles.inputIcon} aria-hidden="true" />
                    <input
                      id="register-last-names"
                      type="text"
                      autoComplete="family-name"
                      placeholder="Tus apellidos"
                      value={lastNames}
                      onChange={(e) => {
                        setLastNames(e.target.value);
                        clearError();
                      }}
                      disabled={isSubmitting}
                      className={styles.input}
                    />
                  </div>
                </div>
              </div>

              <div className={styles.field}>
                <label htmlFor="register-email" className={styles.label}>
                  Correo electrónico
                </label>
                <div className={styles.inputWrapper}>
                  <Mail size={16} className={styles.inputIcon} aria-hidden="true" />
                  <input
                    id="register-email"
                    type="email"
                    autoComplete="email"
                    placeholder="tucorreo@ejemplo.com"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      clearError();
                    }}
                    disabled={isSubmitting}
                    className={styles.input}
                    required
                  />
                </div>
              </div>

              <div className={styles.field}>
                <label htmlFor="register-password" className={styles.label}>
                  Contraseña
                </label>
                <div className={styles.inputWrapper}>
                  <Lock size={16} className={styles.inputIcon} aria-hidden="true" />
                  <input
                    id="register-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Mínimo 8 caracteres"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      clearError();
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

              <div className={styles.field}>
                <label htmlFor="register-confirm-password" className={styles.label}>
                  Confirmar contraseña
                </label>
                <div className={styles.inputWrapper}>
                  <Lock size={16} className={styles.inputIcon} aria-hidden="true" />
                  <input
                    id="register-confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Repite tu contraseña"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      clearError();
                    }}
                    disabled={isSubmitting}
                    className={`${styles.input} ${styles.inputWithAction}`}
                    required
                  />
                  <button
                    type="button"
                    className={styles.togglePassword}
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={showConfirmPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    tabIndex={-1}
                  >
                    {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <button type="submit" className={styles.submitButton} disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Loader2 size={17} className={styles.spinner} aria-hidden="true" />
                    <span>Creando cuenta...</span>
                  </>
                ) : (
                  <span>Crear cuenta</span>
                )}
              </button>
            </form>
          </>
        )}

        <div className={styles.footer}>
          <Link to="/login" className={styles.backLink}>
            ¿Ya tienes cuenta? Inicia sesión
          </Link>
        </div>
      </section>
    </main>
  );
};
