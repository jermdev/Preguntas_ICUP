import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Info,
  Loader2,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { proxyApi } from '../../services/proxyApi';
import type { StaffRole, UserRole } from '../../types/proxy.types';
import { getUserFacingError } from '../../utils/userFacingError';
import styles from './AdminUsers.module.css';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const AdminUsers: React.FC = () => {
  // Change role form state (PUT /api/users/:id/role)
  const [targetUserId, setTargetUserId] = useState('');
  const [selectedRole, setSelectedRole] = useState<UserRole>('mentor');
  const [isUpdatingRole, setIsUpdatingRole] = useState(false);
  const [roleError, setRoleError] = useState<string | null>(null);
  const [roleSuccess, setRoleSuccess] = useState<string | null>(null);

  // Invite staff form state (POST /api/admin/staff)
  const [staffEmail, setStaffEmail] = useState('');
  const [staffName, setStaffName] = useState('');
  const [staffLastNames, setStaffLastNames] = useState('');
  const [staffRole, setStaffRole] = useState<StaffRole>('mentor');
  const [isInviting, setIsInviting] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteSuccess, setInviteSuccess] = useState<string | null>(null);

  const handleRoleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setRoleError(null);
    setRoleSuccess(null);

    const parsedId = Number(targetUserId.trim());
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
      setRoleError('Ingresa un ID de usuario válido (número entero positivo, por ejemplo: 12).');
      return;
    }

    setIsUpdatingRole(true);
    try {
      const result = await proxyApi.setUserRole(parsedId, selectedRole);
      setRoleSuccess(
        `El rol del usuario #${result.user_id} se actualizó a "${result.role_name}".`,
      );
      setTargetUserId('');
    } catch (err) {
      setRoleError(
        getUserFacingError(err, 'No pudimos actualizar el rol del usuario. Intenta nuevamente en unos momentos.'),
      );
    } finally {
      setIsUpdatingRole(false);
    }
  };

  const handleInviteSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setInviteError(null);
    setInviteSuccess(null);

    const cleanEmail = staffEmail.trim();
    const cleanName = staffName.trim();
    const cleanLastNames = staffLastNames.trim();

    if (!cleanEmail) {
      setInviteError('Ingresa el correo electrónico del miembro del equipo.');
      return;
    }
    if (!EMAIL_REGEX.test(cleanEmail)) {
      setInviteError('Ingresa un correo electrónico válido (por ejemplo, mentor@icup.org).');
      return;
    }
    if (!cleanName) {
      setInviteError('Escribe el nombre del miembro del equipo.');
      return;
    }

    setIsInviting(true);
    try {
      await proxyApi.inviteStaff({
        email: cleanEmail,
        name: cleanName,
        last_names: cleanLastNames,
        role: staffRole,
      });
      setInviteSuccess(
        `Invitación enviada correctamente a ${cleanEmail} con rol "${staffRole}".`,
      );
      setStaffEmail('');
      setStaffName('');
      setStaffLastNames('');
      setStaffRole('mentor');
    } catch (err) {
      setInviteError(
        getUserFacingError(err, 'No pudimos enviar la invitación. Intenta nuevamente en unos momentos.'),
      );
    } finally {
      setIsInviting(false);
    }
  };

  return (
    <main className={styles.page}>
      <header className={styles.pageHeader}>
        <span className={styles.eyebrow}>Solo administradores</span>
        <h1 className={styles.title}>Gestión de roles y equipo</h1>
        <p className={styles.subtitle}>
          Asigna o cambia roles de usuarios existentes e invita nuevos mentores o administradores a
          la plataforma.
        </p>
      </header>

      <div className={styles.noticeBanner} role="note">
        <Info size={18} aria-hidden="true" />
        <span>
          <strong>Nota para el siguiente sprint:</strong> actualmente no existe un endpoint{' '}
          <code>GET /api/users</code> en el proxy para listar usuarios registrados. Mientras tanto,
          puedes asignar roles ingresando el <strong>ID numérico</strong> del usuario o invitar
          nuevo staff directamente.
        </span>
      </div>

      <div className={styles.grid}>
        <section className={styles.card} aria-labelledby="change-role-title">
          <div className={styles.cardHeader}>
            <div className={styles.iconBadge}>
              <ShieldCheck size={20} aria-hidden="true" />
            </div>
            <div>
              <h2 id="change-role-title" className={styles.cardTitle}>
                Cambiar rol de usuario
              </h2>
              <p className={styles.cardSubtitle}>
                Actualiza los permisos de un usuario mediante su ID.
              </p>
            </div>
          </div>

          {roleError && (
            <div className={styles.errorAlert} role="alert">
              <AlertCircle size={17} aria-hidden="true" />
              <span>{roleError}</span>
            </div>
          )}

          {roleSuccess && (
            <div className={styles.successAlert} role="status">
              <CheckCircle2 size={17} aria-hidden="true" />
              <span>{roleSuccess}</span>
            </div>
          )}

          <form className={styles.form} onSubmit={handleRoleSubmit} noValidate>
            <div className={styles.field}>
              <label htmlFor="admin-user-id" className={styles.label}>
                ID del usuario
              </label>
              <input
                id="admin-user-id"
                type="number"
                min={1}
                step={1}
                placeholder="Ej. 12"
                value={targetUserId}
                onChange={(e) => {
                  setTargetUserId(e.target.value);
                  if (roleError) setRoleError(null);
                }}
                disabled={isUpdatingRole}
                className={styles.input}
                required
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="admin-user-role" className={styles.label}>
                Nuevo rol
              </label>
              <select
                id="admin-user-role"
                value={selectedRole}
                onChange={(e) => {
                  setSelectedRole(e.target.value as UserRole);
                  if (roleError) setRoleError(null);
                }}
                disabled={isUpdatingRole}
                className={styles.select}
              >
                <option value="consultant">Usuario (consultant)</option>
                <option value="mentor">Mentor (mentor)</option>
                <option value="admin">Administrador (admin)</option>
              </select>
            </div>

            <button type="submit" className={styles.primaryButton} disabled={isUpdatingRole}>
              {isUpdatingRole ? (
                <>
                  <Loader2 size={16} className={styles.spinner} aria-hidden="true" />
                  <span>Actualizando...</span>
                </>
              ) : (
                <>
                  <ShieldCheck size={16} aria-hidden="true" />
                  <span>Asignar rol</span>
                </>
              )}
            </button>
          </form>
        </section>

        <section className={styles.card} aria-labelledby="invite-staff-title">
          <div className={styles.cardHeader}>
            <div className={styles.iconBadge}>
              <UserPlus size={20} aria-hidden="true" />
            </div>
            <div>
              <h2 id="invite-staff-title" className={styles.cardTitle}>
                Invitar nuevo staff
              </h2>
              <p className={styles.cardSubtitle}>
                Envía una invitación para crear una cuenta de mentor o administrador.
              </p>
            </div>
          </div>

          {inviteError && (
            <div className={styles.errorAlert} role="alert">
              <AlertCircle size={17} aria-hidden="true" />
              <span>{inviteError}</span>
            </div>
          )}

          {inviteSuccess && (
            <div className={styles.successAlert} role="status">
              <CheckCircle2 size={17} aria-hidden="true" />
              <span>{inviteSuccess}</span>
            </div>
          )}

          <form className={styles.form} onSubmit={handleInviteSubmit} noValidate>
            <div className={styles.field}>
              <label htmlFor="staff-email" className={styles.label}>
                Correo electrónico
              </label>
              <input
                id="staff-email"
                type="email"
                placeholder="mentor@icup.org"
                value={staffEmail}
                onChange={(e) => {
                  setStaffEmail(e.target.value);
                  if (inviteError) setInviteError(null);
                }}
                disabled={isInviting}
                className={styles.input}
                required
              />
            </div>

            <div className={styles.row}>
              <div className={styles.field}>
                <label htmlFor="staff-name" className={styles.label}>
                  Nombre
                </label>
                <input
                  id="staff-name"
                  type="text"
                  placeholder="Nombre"
                  value={staffName}
                  onChange={(e) => {
                    setStaffName(e.target.value);
                    if (inviteError) setInviteError(null);
                  }}
                  disabled={isInviting}
                  className={styles.input}
                  required
                />
              </div>

              <div className={styles.field}>
                <label htmlFor="staff-last-names" className={styles.label}>
                  Apellidos
                </label>
                <input
                  id="staff-last-names"
                  type="text"
                  placeholder="Apellidos"
                  value={staffLastNames}
                  onChange={(e) => {
                    setStaffLastNames(e.target.value);
                    if (inviteError) setInviteError(null);
                  }}
                  disabled={isInviting}
                  className={styles.input}
                />
              </div>
            </div>

            <div className={styles.field}>
              <label htmlFor="staff-role" className={styles.label}>
                Rol asignado
              </label>
              <select
                id="staff-role"
                value={staffRole}
                onChange={(e) => {
                  setStaffRole(e.target.value as StaffRole);
                  if (inviteError) setInviteError(null);
                }}
                disabled={isInviting}
                className={styles.select}
              >
                <option value="mentor">Mentor</option>
                <option value="admin">Administrador</option>
              </select>
            </div>

            <button type="submit" className={styles.primaryButton} disabled={isInviting}>
              {isInviting ? (
                <>
                  <Loader2 size={16} className={styles.spinner} aria-hidden="true" />
                  <span>Enviando invitación...</span>
                </>
              ) : (
                <>
                  <UserPlus size={16} aria-hidden="true" />
                  <span>Invitar staff</span>
                </>
              )}
            </button>
          </form>
        </section>
      </div>
    </main>
  );
};
