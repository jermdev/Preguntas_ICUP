import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Ban,
  Check,
  CheckCircle2,
  Copy,
  Link2,
  Loader2,
  RefreshCw,
  Ticket,
} from 'lucide-react';
import { proxyApi } from '../../services/proxyApi';
import type { CreatedInvitation, InvitationItem } from '../../types/proxy.types';
import { getUserFacingError } from '../../utils/userFacingError';
import styles from './AdminInvitations.module.css';

type InvitationStatus = 'Activa' | 'Revocada' | 'Agotada' | 'Expirada';

function toLocalDateTimeInputValue(date: Date): string {
  const pad = (n: number): string => String(n).padStart(2, '0');
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

function addDaysToLocalInput(days: number): string {
  const target = new Date();
  target.setDate(target.getDate() + days);
  return toLocalDateTimeInputValue(target);
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleString('es-ES', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function getInvitationStatus(item: InvitationItem, nowMs: number): InvitationStatus {
  if (!item.is_active) {
    return 'Revocada';
  }
  if (item.uses_count >= item.max_uses) {
    return 'Agotada';
  }
  const expiresMs = new Date(item.expires_at).getTime();
  if (Number.isFinite(expiresMs) && expiresMs <= nowMs) {
    return 'Expirada';
  }
  return 'Activa';
}

function getStatusBadgeClass(status: InvitationStatus): string {
  switch (status) {
    case 'Activa':
      return styles.badgeActive;
    case 'Revocada':
      return styles.badgeRevoked;
    case 'Agotada':
      return styles.badgeExhausted;
    case 'Expirada':
      return styles.badgeExpired;
  }
}

export const AdminInvitations: React.FC = () => {
  const [maxUses, setMaxUses] = useState('1');
  const [expiresAt, setExpiresAt] = useState(() => addDaysToLocalInput(7));
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createdInvitation, setCreatedInvitation] = useState<CreatedInvitation | null>(null);
  const [copied, setCopied] = useState(false);
  const generatedInputRef = useRef<HTMLInputElement>(null);

  const [invitations, setInvitations] = useState<InvitationItem[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<number | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const loadInvitations = useCallback(async (): Promise<void> => {
    setIsLoadingList(true);
    setListError(null);
    try {
      const data = await proxyApi.getInvitations();
      setInvitations(data);
    } catch (err) {
      setListError(
        getUserFacingError(
          err,
          'No pudimos cargar las invitaciones. Intenta nuevamente en unos momentos.',
        ),
      );
    } finally {
      setIsLoadingList(false);
    }
  }, []);

  useEffect(() => {
    void loadInvitations();
  }, [loadInvitations]);

  const invitationUrl = createdInvitation
    ? `${window.location.origin}/register?invite=${encodeURIComponent(createdInvitation.code)}`
    : '';

  const handleCreate = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (isCreating) {
      return;
    }

    setCreateError(null);
    setActionMessage(null);
    setCopied(false);

    const parsedMaxUses = /^\d+$/.test(maxUses.trim()) ? Number(maxUses.trim()) : NaN;
    if (!Number.isInteger(parsedMaxUses) || parsedMaxUses <= 0) {
      setCreateError('El límite de usos debe ser un número entero mayor que 0.');
      return;
    }

    if (!expiresAt.trim()) {
      setCreateError('Selecciona una fecha y hora de expiración.');
      return;
    }

    const parsedDate = new Date(expiresAt);
    if (Number.isNaN(parsedDate.getTime())) {
      setCreateError('Ingresa una fecha de expiración válida.');
      return;
    }

    if (parsedDate.getTime() <= Date.now()) {
      setCreateError('La fecha de expiración debe ser futura.');
      return;
    }

    setIsCreating(true);
    try {
      const created = await proxyApi.createInvitation({
        max_uses: parsedMaxUses,
        expires_at: parsedDate.toISOString(),
      });
      setCreatedInvitation(created);
      await loadInvitations();
    } catch (err) {
      setCreateError(
        getUserFacingError(
          err,
          'No pudimos generar la invitación. Intenta nuevamente en unos momentos.',
        ),
      );
    } finally {
      setIsCreating(false);
    }
  };

  const handleCopyLink = async (): Promise<void> => {
    if (!invitationUrl) {
      return;
    }

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(invitationUrl);
      } else {
        const input = generatedInputRef.current;
        if (!input) {
          return;
        }
        input.focus();
        input.select();
        document.execCommand('copy');
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 3000);
    } catch {
      const input = generatedInputRef.current;
      if (input) {
        input.focus();
        input.select();
        document.execCommand('copy');
        setCopied(true);
        window.setTimeout(() => setCopied(false), 3000);
      }
    }
  };

  const handleRevoke = async (invitationId: number): Promise<void> => {
    const confirmed = window.confirm(
      `¿Seguro que deseas revocar la invitación #${invitationId}? Dejará de aceptar registros inmediatamente.`,
    );
    if (!confirmed) {
      return;
    }

    setRevokingId(invitationId);
    setListError(null);
    setActionMessage(null);
    try {
      await proxyApi.revokeInvitation(invitationId);
      setActionMessage(`Invitación #${invitationId} revocada correctamente.`);
      await loadInvitations();
    } catch (err) {
      setListError(
        getUserFacingError(
          err,
          'No pudimos revocar la invitación. Intenta nuevamente en unos momentos.',
        ),
      );
    } finally {
      setRevokingId(null);
    }
  };

  const nowMs = Date.now();

  return (
    <main className={styles.page}>
      <header className={styles.pageHeader}>
        <span className={styles.eyebrow}>Administración</span>
        <h1 className={styles.title}>Enlaces de invitación</h1>
        <p className={styles.subtitle}>
          Genera enlaces temporales para registrar nuevos consultantes, consulta el estado de las
          invitaciones y revoca las que ya no deban usarse.
        </p>
      </header>

      <div className={styles.grid}>
        <section className={styles.card} aria-labelledby="create-invitation-title">
          <div className={styles.cardHeaderMain}>
            <div className={styles.iconBadge}>
              <Link2 size={20} aria-hidden="true" />
            </div>
            <div>
              <h2 id="create-invitation-title" className={styles.cardTitle}>
                Generar enlace
              </h2>
              <p className={styles.cardSubtitle}>
                Define cuántos usos permite y cuándo vence el enlace.
              </p>
            </div>
          </div>

          {createError && (
            <div className={styles.errorAlert} role="alert">
              <AlertCircle size={18} aria-hidden="true" />
              <span>{createError}</span>
            </div>
          )}

          <form className={styles.form} onSubmit={handleCreate} noValidate>
            <div className={styles.field}>
              <label htmlFor="invite-max-uses" className={styles.label}>
                Límite de usos
              </label>
              <input
                id="invite-max-uses"
                type="number"
                min={1}
                step={1}
                value={maxUses}
                onChange={(e) => {
                  setMaxUses(e.target.value);
                  if (createError) setCreateError(null);
                }}
                disabled={isCreating}
                className={styles.input}
                required
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="invite-expires-at" className={styles.label}>
                Fecha y hora de expiración
              </label>
              <input
                id="invite-expires-at"
                type="datetime-local"
                value={expiresAt}
                onChange={(e) => {
                  setExpiresAt(e.target.value);
                  if (createError) setCreateError(null);
                }}
                disabled={isCreating}
                className={styles.input}
                required
              />
              <div className={styles.quickButtons}>
                <button
                  type="button"
                  className={styles.quickButton}
                  onClick={() => setExpiresAt(addDaysToLocalInput(1))}
                  disabled={isCreating}
                >
                  +1 día
                </button>
                <button
                  type="button"
                  className={styles.quickButton}
                  onClick={() => setExpiresAt(addDaysToLocalInput(7))}
                  disabled={isCreating}
                >
                  +7 días
                </button>
                <button
                  type="button"
                  className={styles.quickButton}
                  onClick={() => setExpiresAt(addDaysToLocalInput(30))}
                  disabled={isCreating}
                >
                  +30 días
                </button>
              </div>
            </div>

            <button type="submit" className={styles.primaryButton} disabled={isCreating}>
              {isCreating ? (
                <>
                  <Loader2 size={16} className={styles.spinner} aria-hidden="true" />
                  <span>Generando...</span>
                </>
              ) : (
                <>
                  <Ticket size={16} aria-hidden="true" />
                  <span>Generar enlace</span>
                </>
              )}
            </button>
          </form>

          {createdInvitation && (
            <div className={styles.generatedBox} aria-live="polite">
              <div className={styles.warningBanner}>
                <AlertCircle size={18} aria-hidden="true" />
                <span>
                  Este enlace solo se muestra una vez. Si lo pierdes, genera uno nuevo.
                </span>
              </div>

              <div className={styles.field}>
                <label htmlFor="generated-invitation-url" className={styles.label}>
                  Enlace de invitación #{createdInvitation.invitation_id}
                </label>
                <div className={styles.generatedLinkRow}>
                  <input
                    ref={generatedInputRef}
                    id="generated-invitation-url"
                    type="text"
                    readOnly
                    value={invitationUrl}
                    className={styles.input}
                    onFocus={(e) => e.currentTarget.select()}
                  />
                  <button
                    type="button"
                    className={styles.copyButton}
                    onClick={() => void handleCopyLink()}
                  >
                    {copied ? (
                      <>
                        <Check size={16} aria-hidden="true" />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy size={16} aria-hidden="true" />
                        <span>Copiar enlace</span>
                      </>
                    )}
                  </button>
                </div>
                {copied && <span className={styles.copiedText}>Enlace copiado al portapapeles.</span>}
              </div>
            </div>
          )}
        </section>

        <section className={styles.card} aria-labelledby="list-invitations-title">
          <div className={styles.cardHeader}>
            <div className={styles.cardHeaderMain}>
              <div className={styles.iconBadge}>
                <Ticket size={20} aria-hidden="true" />
              </div>
              <div>
                <h2 id="list-invitations-title" className={styles.cardTitle}>
                  Invitaciones existentes
                </h2>
                <p className={styles.cardSubtitle}>
                  El código original nunca se almacena en texto plano.
                </p>
              </div>
            </div>

            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => void loadInvitations()}
              disabled={isLoadingList}
            >
              <RefreshCw
                size={14}
                className={isLoadingList ? styles.spinner : undefined}
                aria-hidden="true"
              />
              <span>Actualizar</span>
            </button>
          </div>

          {actionMessage && (
            <div className={styles.successAlert} role="status">
              <CheckCircle2 size={18} aria-hidden="true" />
              <span>{actionMessage}</span>
            </div>
          )}

          {listError && (
            <div className={styles.errorAlert} role="alert">
              <AlertCircle size={18} aria-hidden="true" />
              <span>{listError}</span>
            </div>
          )}

          {isLoadingList ? (
            <div className={styles.loadingState}>
              <Loader2 size={22} className={styles.spinner} aria-hidden="true" />
              <span>Cargando invitaciones...</span>
            </div>
          ) : invitations.length === 0 ? (
            <div className={styles.emptyState}>
              <span>Aún no hay invitaciones registradas.</span>
            </div>
          ) : (
            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Usos</th>
                    <th>Expiración</th>
                    <th>Estado</th>
                    <th>Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {invitations.map((item) => {
                    const status = getInvitationStatus(item, nowMs);
                    const isRevoking = revokingId === item.invitation_id;
                    return (
                      <tr key={item.invitation_id}>
                        <td>#{item.invitation_id}</td>
                        <td>
                          {item.uses_count} / {item.max_uses}
                        </td>
                        <td>{formatDateTime(item.expires_at)}</td>
                        <td>
                          <span className={`${styles.badge} ${getStatusBadgeClass(status)}`}>
                            {status}
                          </span>
                        </td>
                        <td>
                          {status === 'Activa' ? (
                            <button
                              type="button"
                              className={styles.revokeButton}
                              onClick={() => void handleRevoke(item.invitation_id)}
                              disabled={isRevoking}
                            >
                              {isRevoking ? (
                                <>
                                  <Loader2 size={13} className={styles.spinner} aria-hidden="true" />
                                  <span>Revocando...</span>
                                </>
                              ) : (
                                <>
                                  <Ban size={13} aria-hidden="true" />
                                  <span>Revocar</span>
                                </>
                              )}
                            </button>
                          ) : (
                            <span>—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
};
