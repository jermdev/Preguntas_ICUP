import React, { useEffect, useId, useRef } from 'react';
import { BookOpen, CalendarDays, Hash, Tag, X } from 'lucide-react';
import type { NormalizedQuestion } from '../../api';
import { Badge } from '../Badge';
import { formatQuestionDate } from '../../utils/formatDate';
import styles from './QuestionDetailModal.module.css';

export interface QuestionDetailModalProps {
  question: NormalizedQuestion | null;
  onClose: () => void;
}

export const QuestionDetailModal: React.FC<QuestionDetailModalProps> = ({
  question,
  onClose,
}) => {
  const titleId = useId();
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!question) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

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
  }, [question, onClose]);

  if (!question) {
    return null;
  }

  const handleBackdropClick = (event: React.MouseEvent<HTMLDivElement>): void => {
    if (event.target === event.currentTarget) {
      onClose();
    }
  };

  const referencesList = Array.isArray(question.biblicalReferences)
    ? question.biblicalReferences.filter((ref) => ref.trim().length > 0)
    : question.biblicalReferences?.trim()
      ? [question.biblicalReferences.trim()]
      : [];

  const customCategory = question.customCategory?.trim() || null;

  const badgeTypes =
    question.types && question.types.length > 0 ? question.types : [question.type];

  const hasEditorialSections = Boolean(
    question.answer?.trim() ||
      question.context?.trim() ||
      referencesList.length > 0 ||
      question.notes?.trim(),
  );

  return (
    <div
      className={styles.backdrop}
      onClick={handleBackdropClick}
      role="presentation"
    >
      <div
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className={styles.header}>
          <div className={styles.badges}>
            {badgeTypes.map((badgeType) => (
              <Badge
                key={badgeType}
                variant="type"
                value={badgeType}
                size="md"
              />
            ))}
            <Badge variant="frequency" value={question.frequency} size="md" />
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

        <hr className={styles.divider} />

        <div className={styles.content}>
          {question.answer?.trim() && (
            <section className={styles.section}>
              <h3 className={styles.sectionLabel}>Respuesta</h3>
              <p className={styles.readingText}>{question.answer}</p>
            </section>
          )}

          {question.context?.trim() && (
            <section className={styles.section}>
              <h3 className={styles.sectionLabel}>Contexto</h3>
              <p className={styles.readingText}>{question.context}</p>
            </section>
          )}

          {referencesList.length > 0 && (
            <section className={styles.section}>
              <h3 className={styles.sectionLabel}>Referencias bíblicas</h3>
              <ul className={styles.referenceList}>
                {referencesList.map((reference) => (
                  <li key={reference} className={styles.referenceItem}>
                    <BookOpen size={15} aria-hidden="true" />
                    <span>{reference}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {question.notes?.trim() && (
            <section className={styles.section}>
              <h3 className={styles.sectionLabel}>Notas adicionales</h3>
              <p className={styles.readingText}>{question.notes}</p>
            </section>
          )}

          {!hasEditorialSections && (
            <section className={styles.section}>
              <h3 className={styles.sectionLabel}>Detalle de la consulta</h3>
              <p className={styles.readingText}>
                Esta inquietud fue registrada en la categoría{' '}
                <strong>{question.type}</strong>
                {customCategory && (
                  <>
                    {' '}
                    con la categoría específica <strong>{customCategory}</strong>
                  </>
                )}{' '}
                y una frecuencia indicada de{' '}
                <strong>{question.frequency.toLowerCase()}</strong>.
              </p>
            </section>
          )}

          <dl className={styles.metadataGrid}>
            {customCategory && (
              <div className={styles.metadataItem}>
                <dt className={styles.metadataLabel}>
                  <Tag size={13} aria-hidden="true" />
                  <span>Categoría específica</span>
                </dt>
                <dd className={styles.metadataValue}>{customCategory}</dd>
              </div>
            )}

            <div className={styles.metadataItem}>
              <dt className={styles.metadataLabel}>
                <CalendarDays size={13} aria-hidden="true" />
                <span>Fecha de registro</span>
              </dt>
              <dd className={styles.metadataValue}>
                {formatQuestionDate(question.fecha)}
              </dd>
            </div>

            <div className={styles.metadataItem}>
              <dt className={styles.metadataLabel}>
                <Hash size={13} aria-hidden="true" />
                <span>Identificador</span>
              </dt>
              <dd className={styles.metadataValue}>{question.id}</dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
};
