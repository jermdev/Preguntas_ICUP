import React from 'react';
import { CalendarDays } from 'lucide-react';
import type { NormalizedQuestion } from '../../api';
import { Badge } from '../Badge';
import { formatQuestionDate } from '../../utils/formatDate';
import styles from './QuestionCard.module.css';

export interface QuestionCardProps {
  question: NormalizedQuestion;
  onSelect?: (question: NormalizedQuestion) => void;
  style?: React.CSSProperties;
  className?: string;
}

/**
 * QuestionCard memoizado: si la referencia de `question` no cambia,
 * React evita volver a renderizar el componente.
 */
export const QuestionCard = React.memo<QuestionCardProps>(
  ({ question, onSelect, style, className = '' }) => {
    const handleClick = (): void => {
      onSelect?.(question);
    };

    const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>): void => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        onSelect?.(question);
      }
    };

    const badgeTypes =
      question.types && question.types.length > 0 ? question.types : [question.type];

    return (
      <article
        className={`${styles.card} ${className}`}
        style={style}
        role="button"
        tabIndex={0}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        aria-label={`Ver detalle de la pregunta: ${question.question}`}
      >
        <div className={styles.topBlock}>
          <div className={styles.header}>
            <div className={styles.badgesGroup}>
              {badgeTypes.map((badgeType) => (
                <Badge key={badgeType} variant="type" value={badgeType} size="sm" />
              ))}
            </div>
            <Badge variant="frequency" value={question.frequency} size="sm" />
          </div>

          <div className={styles.questionBody}>
            <h3 className={styles.questionText}>{question.question}</h3>
          </div>
        </div>

        <footer className={styles.footer}>
          <span className={styles.dateTag}>
            <CalendarDays size={12} aria-hidden="true" />
            <span>{formatQuestionDate(question.fecha)}</span>
          </span>
          <span className={styles.readMore} aria-hidden="true">
            Leer detalle →
          </span>
        </footer>
      </article>
    );
  },
);

QuestionCard.displayName = 'QuestionCard';
