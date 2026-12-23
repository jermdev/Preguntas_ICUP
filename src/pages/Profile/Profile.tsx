import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Hash,
  Loader2,
  Mail,
  Save,
  Shield,
  Users,
} from 'lucide-react';
import { getRoleLabel, useAuth } from '../../context/AuthContext';
import { proxyApi } from '../../services/proxyApi';
import { getUserFacingError } from '../../utils/userFacingError';
import styles from './Profile.module.css';

export const Profile: React.FC = () => {
  const { profile, updateLocalProfile } = useAuth();

  const [name, setName] = useState(profile?.name ?? '');
  const [lastNames, setLastNames] = useState(profile?.last_names ?? '');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setName(profile.name);
      setLastNames(profile.last_names);
    }
  }, [profile]);

  if (!profile) {
    return null;
  }

  const isDirty = name.trim() !== profile.name || lastNames.trim() !== profile.last_names;

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const trimmedName = name.trim();
    const trimmedLastNames = lastNames.trim();

    if (!trimmedName) {
      setErrorMessage('Escribe tu nombre antes de guardar los cambios.');
      return;
    }

    setIsSaving(true);
    try {
      const updated = await proxyApi.updateProfile({
        name: trimmedName,
        last_names: trimmedLastNames,
      });
      updateLocalProfile({
        name: updated.name,
        last_names: updated.last_names,
        email: updated.email,
        role_name: updated.role_name,
      });
      setSuccessMessage('Tus datos personales se actualizaron correctamente.');
    } catch (err) {
      setErrorMessage(
        getUserFacingError(err, 'No pudimos guardar los cambios. Intenta nuevamente en unos momentos.'),
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <main className={styles.page}>
      <header className={styles.pageHeader}>
        <span className={styles.eyebrow}>Configuración de cuenta</span>
        <h1 className={styles.title}>Mi perfil</h1>
        <p className={styles.subtitle}>
          Consulta tu información personal y mantén tus datos actualizados.
        </p>
      </header>

      <div className={styles.grid}>
        <section className={styles.summaryCard} aria-label="Información de cuenta">
          <div className={styles.avatar}>
            {(profile.name?.[0] ?? profile.email?.[0] ?? 'U').toUpperCase()}
          </div>
          <h2 className={styles.fullName}>
            {`${profile.name} ${profile.last_names}`.trim() || 'Usuario'}
          </h2>
          <span className={styles.roleBadge}>{getRoleLabel(profile.role_name)}</span>

          <dl className={styles.metaList}>
            <div className={styles.metaItem}>
              <dt className={styles.metaLabel}>
                <Mail size={14} aria-hidden="true" />
                <span>Correo</span>
              </dt>
              <dd className={styles.metaValue}>{profile.email}</dd>
            </div>

            <div className={styles.metaItem}>
              <dt className={styles.metaLabel}>
                <Shield size={14} aria-hidden="true" />
                <span>Rol</span>
              </dt>
              <dd className={styles.metaValue}>{getRoleLabel(profile.role_name)}</dd>
            </div>

            <div className={styles.metaItem}>
              <dt className={styles.metaLabel}>
                <Hash size={14} aria-hidden="true" />
                <span>ID de usuario</span>
              </dt>
              <dd className={styles.metaValue}>#{profile.user_id}</dd>
            </div>

            {profile.family_group_name && (
              <div className={styles.metaItem}>
                <dt className={styles.metaLabel}>
                  <Users size={14} aria-hidden="true" />
                  <span>Grupo familiar</span>
                </dt>
                <dd className={styles.metaValue}>{profile.family_group_name}</dd>
              </div>
            )}
          </dl>
        </section>

        <section className={styles.formCard} aria-labelledby="edit-profile-title">
          <h2 id="edit-profile-title" className={styles.sectionTitle}>
            Editar datos personales
          </h2>
          <p className={styles.sectionSubtitle}>
            Puedes modificar tu nombre y apellidos. El correo y rol son gestionados por la
            administración.
          </p>

          {errorMessage && (
            <div className={styles.errorAlert} role="alert">
              <AlertCircle size={17} aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div className={styles.successAlert} role="status">
              <CheckCircle2 size={17} aria-hidden="true" />
              <span>{successMessage}</span>
            </div>
          )}

          <form className={styles.form} onSubmit={handleSubmit} noValidate>
            <div className={styles.field}>
              <label htmlFor="profile-name" className={styles.label}>
                Nombre
              </label>
              <input
                id="profile-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setSuccessMessage(null);
                  if (errorMessage) setErrorMessage(null);
                }}
                disabled={isSaving}
                className={styles.input}
                required
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="profile-last-names" className={styles.label}>
                Apellidos
              </label>
              <input
                id="profile-last-names"
                type="text"
                value={lastNames}
                onChange={(e) => {
                  setLastNames(e.target.value);
                  setSuccessMessage(null);
                  if (errorMessage) setErrorMessage(null);
                }}
                disabled={isSaving}
                className={styles.input}
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="profile-email" className={styles.label}>
                Correo electrónico
              </label>
              <input
                id="profile-email"
                type="email"
                value={profile.email}
                disabled
                className={`${styles.input} ${styles.inputDisabled}`}
              />
            </div>

            <div className={styles.actions}>
              <button
                type="submit"
                className={styles.saveButton}
                disabled={isSaving || !isDirty}
              >
                {isSaving ? (
                  <>
                    <Loader2 size={16} className={styles.spinner} aria-hidden="true" />
                    <span>Guardando...</span>
                  </>
                ) : (
                  <>
                    <Save size={16} aria-hidden="true" />
                    <span>Guardar cambios</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
};
