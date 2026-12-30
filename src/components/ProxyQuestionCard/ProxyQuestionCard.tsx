import React from 'react';
import { CalendarDays, EyeOff, MessageSquare, User } from 'lucide-react';
import type { ProxyQuestion } from '../../types/proxy.types';
import { formatQuestionDate } from '../../utils/formatDate';
import { esPreguntaRespondida } from '../../../shared/estadosPregunta';
import styles from './ProxyQuestionCard.module.css';

export interface ProxyQuestionCardProps {
  question: ProxyQuestion;
  showAuthor?: boolean;
  onSelect: (question: ProxyQuestion) => void;
}

export const ProxyQuestionCard = React.memo<ProxyQuestionCardProps>(
  ({ question, showAuthor = false, onSelect }) => {
    const isAnswered = esPreguntaRespondida(question);

    const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>): void => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        onSelect(question);
      }
    };

    return (
      <article
        className={styles.card}
        role="button"
        tabIndex={0}
        onClick={() => onSelect(question)}
        onKeyDown={handleKeyDown}
        aria-label={`Ver detalle de la pregunta: ${question.question}`}
      >
        <div className={styles.topBlock}>
          <div className={styles.header}>
            <div className={styles.badgesGroup}>
              <span className={styles.badgeCategory}>{question.category_name}</span>
              <span
                className={`${styles.badgeStatus} ${
                  isAnswered ? styles.statusAnswered : styles.statusPending
                }`}
              >
                {isAnswered ? 'Respondida' : 'Pendiente'}
              </span>
            </div>
            <span className={styles.badgeFrequency}>{question.frequency_name}</span>
          </div>

          <h3 className={styles.questionText}>{question.question}</h3>
        </div>

        <footer className={styles.footer}>
          <div className={styles.metaGroup}>
            <span className={styles.metaTag}>
              <CalendarDays size={12} aria-hidden="true" />
              <span>{formatQuestionDate(question.question_date)}</span>
            </span>

            {showAuthor && (
              <span className={styles.metaTag}>
                {question.is_anonymous ? (
                  <>
                    <EyeOff size={12} aria-hidden="true" />
                    <span>Anónimo</span>
                  </>
                ) : (
                  <>
                    <User size={12} aria-hidden="true" />
                    <span>{question.author_display_name || 'Usuario'}</span>
                  </>
                )}
              </span>
            )}
          </div>

          <span className={styles.answersTag}>
            <MessageSquare size={13} aria-hidden="true" />
            <span>{question.answers_count}</span>
          </span>
        </footer>
      </article>
    );
  },
);

ProxyQuestionCard.displayName = 'ProxyQuestionCard';
