import React, { useEffect, useId, useRef, useState } from 'react';
import { AlertCircle, EyeOff, Loader2, Send, X } from 'lucide-react';
import { proxyApi } from '../../services/proxyApi';
import type { CatalogItem, CreatedQuestion } from '../../types/proxy.types';
import { getUserFacingError } from '../../utils/userFacingError';
import styles from './NewQuestionModal.module.css';

export interface NewQuestionModalProps {
  isOpen: boolean;
  categories: CatalogItem[];
  frequencies: CatalogItem[];
  catalogErrorMessage?: string | null;
  onRetryCatalogs?: () => void;
  onClose: () => void;
  onCreated: (question: CreatedQuestion) => void;
}

export const NewQuestionModal: React.FC<NewQuestionModalProps> = ({
  isOpen,
  categories,
  frequencies,
  catalogErrorMessage = null,
  onRetryCatalogs,
  onClose,
  onCreated,
}) => {
  const titleId = useId();
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const [categoryId, setCategoryId] = useState<string>('');
  const [frequencyId, setFrequencyId] = useState<string>('');
  const [questionText, setQuestionText] = useState<string>('');
  const [isAnonymous, setIsAnonymous] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    setErrorMessage(null);
    if (!categoryId && categories.length > 0) {
      setCategoryId(String(categories[0].id));
    }
    if (!frequencyId && frequencies.length > 0) {
      setFrequencyId(String(frequencies[0].id));
    }

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, categories, frequencies, categoryId, frequencyId, isSubmitting, onClose]);

  if (!isOpen) {
    return null;
  }

  const handleBackdropClick = (event: React.MouseEvent<HTMLDivElement>): void => {
    if (event.target === event.currentTarget && !isSubmitting) {
      onClose();
    }
  };

  const resetForm = (): void => {
    setQuestionText('');
    setIsAnonymous(false);
    setErrorMessage(null);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setErrorMessage(null);

    const parsedCategoryId = Number(categoryId);
    const parsedFrequencyId = Number(frequencyId);
    const trimmedQuestion = questionText.trim();

    if (!Number.isInteger(parsedCategoryId) || parsedCategoryId <= 0) {
      setErrorMessage(
        categories.length === 0
          ? 'No pudimos cargar las categorías. Cierra esta ventana e intenta nuevamente.'
          : 'Selecciona una categoría de la lista para poder enviar tu pregunta.',
      );
      return;
    }

    if (!Number.isInteger(parsedFrequencyId) || parsedFrequencyId <= 0) {
      setErrorMessage(
        frequencies.length === 0
          ? 'No pudimos cargar las frecuencias. Cierra esta ventana e intenta nuevamente.'
          : 'Selecciona la frecuencia con la que tienes esta duda.',
      );
      return;
    }

    if (!trimmedQuestion) {
      setErrorMessage('Escribe tu pregunta antes de enviarla.');
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await proxyApi.createQuestion({
        category_id: parsedCategoryId,
        frequency_id: parsedFrequencyId,
        question: trimmedQuestion,
        is_anonymous: isAnonymous,
      });
      resetForm();
      onCreated(created);
      onClose();
    } catch (err) {
      setErrorMessage(
        getUserFacingError(err, 'No pudimos enviar tu pregunta. Intenta nuevamente en unos momentos.'),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={styles.backdrop} onClick={handleBackdropClick} role="presentation">
      <div className={styles.modal} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className={styles.header}>
          <div>
            <span className={styles.eyebrow}>Consulta privada o anónima</span>
            <h2 id={titleId} className={styles.title}>
              Nueva pregunta
            </h2>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            className={styles.closeButton}
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Cerrar formulario"
            title="Cerrar (Esc)"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <hr className={styles.divider} />

        {catalogErrorMessage && (
          <div className={styles.errorAlert} role="alert">
            <AlertCircle size={17} aria-hidden="true" />
            <span>{catalogErrorMessage}</span>
            {onRetryCatalogs && (
              <button
                type="button"
                className={styles.cancelButton}
                style={{ marginLeft: 'auto', flexShrink: 0 }}
                onClick={onRetryCatalogs}
                disabled={isSubmitting}
              >
                Reintentar
              </button>
            )}
          </div>
        )}

        {errorMessage && (
          <div className={styles.errorAlert} role="alert">
            <AlertCircle size={17} aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          <div className={styles.row}>
            <div className={styles.field}>
              <label htmlFor="new-question-category" className={styles.label}>
                Categoría
              </label>
              <select
                id="new-question-category"
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                disabled={isSubmitting || categories.length === 0}
                className={styles.select}
                required
              >
                {categories.length === 0 && <option value="">Cargando categorías...</option>}
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.field}>
              <label htmlFor="new-question-frequency" className={styles.label}>
                Frecuencia de la duda
              </label>
              <select
                id="new-question-frequency"
                value={frequencyId}
                onChange={(e) => {
                  setFrequencyId(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                disabled={isSubmitting || frequencies.length === 0}
                className={styles.select}
                required
              >
                {frequencies.length === 0 && <option value="">Cargando frecuencias...</option>}
                {frequencies.map((freq) => (
                  <option key={freq.id} value={freq.id}>
                    {freq.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className={styles.field}>
            <label htmlFor="new-question-text" className={styles.label}>
              ¿Cuál es tu pregunta?
            </label>
            <textarea
              id="new-question-text"
              rows={5}
              value={questionText}
              onChange={(e) => {
                setQuestionText(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              placeholder="Describe tu inquietud con claridad para que los mentores puedan darte una mejor respuesta..."
              disabled={isSubmitting}
              className={styles.textarea}
              required
            />
          </div>

          <label className={styles.checkboxRow}>
            <input
              type="checkbox"
              checked={isAnonymous}
              onChange={(e) => setIsAnonymous(e.target.checked)}
              disabled={isSubmitting}
              className={styles.checkbox}
            />
            <span className={styles.checkboxContent}>
              <EyeOff size={15} aria-hidden="true" />
              <span>Enviar esta pregunta de forma anónima</span>
            </span>
          </label>

          <footer className={styles.actions}>
            <button
              type="button"
              className={styles.cancelButton}
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancelar
            </button>
            <button type="submit" className={styles.submitButton} disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 size={16} className={styles.spinner} aria-hidden="true" />
                  <span>Enviando...</span>
                </>
              ) : (
                <>
                  <Send size={16} aria-hidden="true" />
                  <span>Enviar pregunta</span>
                </>
              )}
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
};
