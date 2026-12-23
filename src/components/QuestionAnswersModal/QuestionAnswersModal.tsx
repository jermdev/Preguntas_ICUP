import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  Check,
  Edit3,
  EyeOff,
  Hash,
  Loader2,
  MessageSquare,
  MessageSquarePlus,
  Send,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { proxyApi } from '../../services/proxyApi';
import { useAuth } from '../../context/AuthContext';
import type { AnswerItem, ProxyQuestion } from '../../types/proxy.types';
import { formatQuestionDate } from '../../utils/formatDate';
import { getUserFacingError } from '../../utils/userFacingError';
import styles from './QuestionAnswersModal.module.css';

export interface QuestionAnswersModalProps {
  question: ProxyQuestion | null;
  onClose: () => void;
  onAnswersChanged?: (questionId: number, newCount: number) => void;
}

export const QuestionAnswersModal: React.FC<QuestionAnswersModalProps> = ({
  question,
  onClose,
  onAnswersChanged,
}) => {
  const { profile, isMentor, isAdmin } = useAuth();
  const titleId = useId();
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const [answers, setAnswers] = useState<AnswerItem[]>([]);
  const [isLoadingAnswers, setIsLoadingAnswers] = useState(false);
  const [answersError, setAnswersError] = useState<string | null>(null);

  const [showReplyForm, setShowReplyForm] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [isSubmittingReply, setIsSubmittingReply] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);

  const [editingAnswerId, setEditingAnswerId] = useState<number | null>(null);
  const [editingText, setEditingText] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [deletingAnswerId, setDeletingAnswerId] = useState<number | null>(null);

  const loadAnswers = useCallback(async (questionId: number): Promise<void> => {
    setIsLoadingAnswers(true);
    setAnswersError(null);
    try {
      const data = await proxyApi.getAnswersByQuestion(questionId);
      setAnswers(data);
    } catch (err) {
      setAnswersError(
        getUserFacingError(err, 'No pudimos cargar las respuestas. Intenta nuevamente en unos momentos.'),
      );
    } finally {
      setIsLoadingAnswers(false);
    }
  }, []);

  useEffect(() => {
    if (!question) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    setShowReplyForm(false);
    setReplyText('');
    setReplyError(null);
    setEditingAnswerId(null);
    setEditingText('');

    void loadAnswers(question.question_id);

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [question, onClose, loadAnswers]);

  if (!question) {
    return null;
  }

  const handleBackdropClick = (event: React.MouseEvent<HTMLDivElement>): void => {
    if (event.target === event.currentTarget) {
      onClose();
    }
  };

  const handleCreateReply = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setReplyError(null);

    const trimmed = replyText.trim();
    if (!trimmed) {
      setReplyError('Escribe tu respuesta antes de publicarla.');
      return;
    }

    setIsSubmittingReply(true);
    try {
      await proxyApi.createAnswer(question.question_id, trimmed);
      setReplyText('');
      setShowReplyForm(false);
      const updated = await proxyApi.getAnswersByQuestion(question.question_id);
      setAnswers(updated);
      onAnswersChanged?.(question.question_id, updated.length);
    } catch (err) {
      setReplyError(
        getUserFacingError(err, 'No pudimos publicar la respuesta. Intenta nuevamente en unos momentos.'),
      );
    } finally {
      setIsSubmittingReply(false);
    }
  };

  const startEditing = (answer: AnswerItem): void => {
    setEditingAnswerId(answer.answer_id);
    setEditingText(answer.answer);
    setAnswersError(null);
  };

  const handleSaveEdit = async (answerId: number): Promise<void> => {
    const trimmed = editingText.trim();
    if (!trimmed) {
      setAnswersError('La respuesta no puede quedar vacía. Escribe el contenido antes de guardar.');
      return;
    }

    setIsSavingEdit(true);
    setAnswersError(null);
    try {
      await proxyApi.updateAnswer(answerId, trimmed);
      setEditingAnswerId(null);
      setEditingText('');
      const updated = await proxyApi.getAnswersByQuestion(question.question_id);
      setAnswers(updated);
    } catch (err) {
      setAnswersError(
        getUserFacingError(err, 'No pudimos actualizar la respuesta. Intenta nuevamente en unos momentos.'),
      );
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleDeleteAnswer = async (answerId: number): Promise<void> => {
    setDeletingAnswerId(answerId);
    setAnswersError(null);
    try {
      await proxyApi.deleteAnswer(answerId);
      const updated = await proxyApi.getAnswersByQuestion(question.question_id);
      setAnswers(updated);
      onAnswersChanged?.(question.question_id, updated.length);
    } catch (err) {
      setAnswersError(
        getUserFacingError(err, 'No pudimos eliminar la respuesta. Intenta nuevamente en unos momentos.'),
      );
    } finally {
      setDeletingAnswerId(null);
    }
  };

  const statusNormalized = question.status?.toLowerCase() ?? 'pending';
  const isAnswered = statusNormalized === 'answered' || answers.length > 0;

  return (
    <div className={styles.backdrop} onClick={handleBackdropClick} role="presentation">
      <div className={styles.modal} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className={styles.header}>
          <div className={styles.badges}>
            <span className={styles.badgeCategory}>{question.category_name}</span>
            <span className={styles.badgeFrequency}>{question.frequency_name}</span>
            <span className={`${styles.badgeStatus} ${isAnswered ? styles.statusAnswered : styles.statusPending}`}>
              {isAnswered ? 'Respondida' : 'Pendiente'}
            </span>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            className={styles.closeButton}
            onClick={onClose}
            aria-label="Cerrar detalle de la pregunta"
            title="Cerrar (Esc)"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <h2 id={titleId} className={styles.title}>
          {question.question}
        </h2>

        <dl className={styles.metadataGrid}>
          <div className={styles.metadataItem}>
            <dt className={styles.metadataLabel}>
              <CalendarDays size={13} aria-hidden="true" />
              <span>Fecha</span>
            </dt>
            <dd className={styles.metadataValue}>{formatQuestionDate(question.question_date)}</dd>
          </div>

          <div className={styles.metadataItem}>
            <dt className={styles.metadataLabel}>
              {question.is_anonymous ? <EyeOff size={13} aria-hidden="true" /> : <User size={13} aria-hidden="true" />}
              <span>Autor</span>
            </dt>
            <dd className={styles.metadataValue}>
              {question.is_anonymous
                ? 'Anónimo'
                : question.author_display_name || `${profile?.name ?? ''} ${profile?.last_names ?? ''}`.trim() || 'Usuario'}
            </dd>
          </div>

          <div className={styles.metadataItem}>
            <dt className={styles.metadataLabel}>
              <Hash size={13} aria-hidden="true" />
              <span>ID</span>
            </dt>
            <dd className={styles.metadataValue}>#{question.question_id}</dd>
          </div>
        </dl>

        <hr className={styles.divider} />

        <section className={styles.answersSection}>
          <div className={styles.answersHeader}>
            <h3 className={styles.sectionLabel}>
              <MessageSquare size={14} aria-hidden="true" />
              <span>
                Respuestas ({answers.length})
              </span>
            </h3>
          </div>

          {answersError && (
            <div className={styles.errorAlert} role="alert">
              <AlertCircle size={16} aria-hidden="true" />
              <span>{answersError}</span>
              {!isLoadingAnswers && (
                <button
                  type="button"
                  className={styles.secondaryButton}
                  style={{ marginLeft: 'auto', flexShrink: 0 }}
                  onClick={() => void loadAnswers(question.question_id)}
                >
                  Reintentar
                </button>
              )}
            </div>
          )}

          {isLoadingAnswers ? (
            <div className={styles.loadingAnswers}>
              <Loader2 size={18} className={styles.spinner} aria-hidden="true" />
              <span>Cargando respuestas...</span>
            </div>
          ) : answers.length === 0 ? (
            <div className={styles.emptyAnswers}>
              <p>
                {isMentor
                  ? 'Esta pregunta aún no tiene respuestas. Sé el primero en responder.'
                  : 'Esta pregunta aún no ha recibido respuesta de un mentor.'}
              </p>
            </div>
          ) : (
            <ul className={styles.answersList}>
              {answers.map((ans) => {
                const canModify =
                  isMentor && (profile?.user_id === ans.mentor_id || isAdmin);
                const isEditing = editingAnswerId === ans.answer_id;

                return (
                  <li key={ans.answer_id} className={styles.answerCard}>
                    <div className={styles.answerMeta}>
                      <div className={styles.mentorInfo}>
                        <span className={styles.mentorName}>{ans.mentor_name}</span>
                        <span className={styles.mentorTag}>Mentor</span>
                      </div>
                      <span className={styles.answerDate}>
                        {formatQuestionDate(ans.answer_date)}
                      </span>
                    </div>

                    {isEditing ? (
                      <div className={styles.editBlock}>
                        <textarea
                          rows={4}
                          value={editingText}
                          onChange={(e) => {
                            setEditingText(e.target.value);
                            if (answersError) setAnswersError(null);
                          }}
                          className={styles.textarea}
                          disabled={isSavingEdit}
                        />
                        <div className={styles.editActions}>
                          <button
                            type="button"
                            className={styles.secondaryButton}
                            onClick={() => setEditingAnswerId(null)}
                            disabled={isSavingEdit}
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            className={styles.primaryButton}
                            onClick={() => void handleSaveEdit(ans.answer_id)}
                            disabled={isSavingEdit}
                          >
                            {isSavingEdit ? (
                              <Loader2 size={14} className={styles.spinner} />
                            ) : (
                              <Check size={14} />
                            )}
                            <span>Guardar</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className={styles.answerText}>{ans.answer}</p>
                    )}

                    {canModify && !isEditing && (
                      <div className={styles.answerActions}>
                        <button
                          type="button"
                          className={styles.iconActionButton}
                          onClick={() => startEditing(ans)}
                        >
                          <Edit3 size={13} aria-hidden="true" />
                          <span>Editar</span>
                        </button>
                        <button
                          type="button"
                          className={`${styles.iconActionButton} ${styles.dangerAction}`}
                          onClick={() => void handleDeleteAnswer(ans.answer_id)}
                          disabled={deletingAnswerId === ans.answer_id}
                        >
                          {deletingAnswerId === ans.answer_id ? (
                            <Loader2 size={13} className={styles.spinner} aria-hidden="true" />
                          ) : (
                            <Trash2 size={13} aria-hidden="true" />
                          )}
                          <span>Eliminar</span>
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {isMentor && (
          <footer className={styles.mentorFooter}>
            {!showReplyForm ? (
              <button
                type="button"
                className={styles.replyTriggerButton}
                onClick={() => setShowReplyForm(true)}
              >
                <MessageSquarePlus size={17} aria-hidden="true" />
                <span>Responder pregunta</span>
              </button>
            ) : (
              <form className={styles.replyForm} onSubmit={handleCreateReply}>
                <label htmlFor="mentor-reply-textarea" className={styles.sectionLabel}>
                  Tu respuesta como mentor
                </label>

                {replyError && (
                  <div className={styles.errorAlert} role="alert">
                    <AlertCircle size={16} aria-hidden="true" />
                    <span>{replyError}</span>
                  </div>
                )}

                <textarea
                  id="mentor-reply-textarea"
                  rows={4}
                  value={replyText}
                  onChange={(e) => {
                    setReplyText(e.target.value);
                    if (replyError) setReplyError(null);
                  }}
                  placeholder="Redacta una respuesta clara, bíblica y pastoral..."
                  className={styles.textarea}
                  disabled={isSubmittingReply}
                  autoFocus
                />

                <div className={styles.replyActions}>
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    onClick={() => {
                      setShowReplyForm(false);
                      setReplyError(null);
                    }}
                    disabled={isSubmittingReply}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className={styles.primaryButton}
                    disabled={isSubmittingReply}
                  >
                    {isSubmittingReply ? (
                      <>
                        <Loader2 size={15} className={styles.spinner} aria-hidden="true" />
                        <span>Publicando...</span>
                      </>
                    ) : (
                      <>
                        <Send size={15} aria-hidden="true" />
                        <span>Publicar respuesta</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </footer>
        )}
      </div>
    </div>
  );
};
