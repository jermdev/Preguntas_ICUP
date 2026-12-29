import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react';
import { LoadingSpinner } from '../../components/LoadingState';
import { NewQuestionModal } from '../../components/NewQuestionModal';
import { ProxyQuestionCard } from '../../components/ProxyQuestionCard';
import { QuestionAnswersModal } from '../../components/QuestionAnswersModal';
import { proxyApi } from '../../services/proxyApi';
import type { CatalogItem, ProxyQuestion } from '../../types/proxy.types';
import { getUserFacingError } from '../../utils/userFacingError';
import styles from '../../styles/QuestionsBoard.module.css';

export const MyQuestions: React.FC = () => {
  const [questions, setQuestions] = useState<ProxyQuestion[]>([]);
  const [categories, setCategories] = useState<CatalogItem[]>([]);
  const [frequencies, setFrequencies] = useState<CatalogItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [catalogErrorMessage, setCatalogErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [frequencyFilter, setFrequencyFilter] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState<string>('');

  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [selectedQuestion, setSelectedQuestion] = useState<ProxyQuestion | null>(null);
  const latestRequestIdRef = useRef(0);

  const loadCatalogs = useCallback(async (): Promise<void> => {
    setCatalogErrorMessage(null);
    try {
      const [cats, freqs] = await Promise.all([
        proxyApi.getCategories(),
        proxyApi.getFrequencies(),
      ]);
      setCategories(cats);
      setFrequencies(freqs);
    } catch (err) {
      setCatalogErrorMessage(
        getUserFacingError(
          err,
          'No pudimos cargar las categorías y frecuencias. Intenta nuevamente en unos momentos.',
        ),
      );
    }
  }, []);

  const loadQuestions = useCallback(
    async (asRefresh = false): Promise<void> => {
      const requestId = ++latestRequestIdRef.current;
      if (asRefresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setErrorMessage(null);

      try {
        const parsedCategoryId = categoryFilter ? Number(categoryFilter) : null;
        const parsedFrequencyId = frequencyFilter ? Number(frequencyFilter) : null;
        const data = await proxyApi.getMyQuestions({
          status: statusFilter || null,
          categoryId: parsedCategoryId && parsedCategoryId > 0 ? parsedCategoryId : null,
          frequencyId: parsedFrequencyId && parsedFrequencyId > 0 ? parsedFrequencyId : null,
        });
        if (requestId === latestRequestIdRef.current) {
          setQuestions(data);
        }
      } catch (err) {
        if (requestId === latestRequestIdRef.current) {
          setErrorMessage(
            getUserFacingError(
              err,
              'No pudimos cargar tus preguntas. Intenta nuevamente en unos momentos.',
            ),
          );
        }
      } finally {
        if (requestId === latestRequestIdRef.current) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [statusFilter, categoryFilter, frequencyFilter],
  );

  useEffect(() => {
    void loadCatalogs();
  }, [loadCatalogs]);

  useEffect(() => {
    void loadQuestions(false);
  }, [loadQuestions]);

  const filteredQuestions = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    const parsedCategoryId = categoryFilter ? Number(categoryFilter) : null;
    const parsedFrequencyId = frequencyFilter ? Number(frequencyFilter) : null;
    const normalizedStatus = statusFilter.trim().toLowerCase();

    return questions.filter((q) => {
      if (parsedCategoryId && Number(q.category_id) !== parsedCategoryId) {
        return false;
      }

      if (parsedFrequencyId && Number(q.frequency_id) !== parsedFrequencyId) {
        return false;
      }

      if (normalizedStatus) {
        const isAnswered =
          q.status?.toLowerCase() === 'answered' || Number(q.answers_count) > 0;
        if (normalizedStatus === 'answered' && !isAnswered) {
          return false;
        }
        if (normalizedStatus === 'pending' && isAnswered) {
          return false;
        }
      }

      if (query) {
        return (
          q.question.toLowerCase().includes(query) ||
          q.category_name.toLowerCase().includes(query) ||
          q.frequency_name.toLowerCase().includes(query)
        );
      }

      return true;
    });
  }, [questions, searchTerm, categoryFilter, frequencyFilter, statusFilter]);

  const answeredCount = useMemo(
    () =>
      questions.filter(
        (q) => q.status?.toLowerCase() === 'answered' || q.answers_count > 0,
      ).length,
    [questions],
  );

  const pendingCount = Math.max(0, questions.length - answeredCount);

  const handleQuestionCreated = (): void => {
    setSuccessMessage('Tu pregunta fue enviada correctamente. Pronto un mentor te responderá.');
    void loadQuestions(true);
    window.setTimeout(() => setSuccessMessage(null), 5000);
  };

  return (
    <main className={styles.page}>
      <header className={styles.pageHeader}>
        <div className={styles.headerText}>
          <span className={styles.eyebrow}>Espacio personal</span>
          <h1 className={styles.title}>Mis preguntas</h1>
          <p className={styles.subtitle}>
            Consulta el estado de tus inquietudes y revisa las respuestas enviadas por los mentores.
          </p>
        </div>

        <button
          type="button"
          className={styles.newQuestionButton}
          onClick={() => setIsNewModalOpen(true)}
        >
          <Plus size={18} aria-hidden="true" />
          <span>Nueva Pregunta</span>
        </button>
      </header>

      <div className={styles.statsRow}>
        <div className={styles.statCard}>
          <span className={styles.statValue}>{questions.length}</span>
          <span className={styles.statLabel}>Total enviadas</span>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statValue} style={{ color: 'var(--status-success-text)' }}>
            {answeredCount}
          </span>
          <span className={styles.statLabel}>Respondidas</span>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statValue} style={{ color: 'var(--accent-secondary)' }}>
            {pendingCount}
          </span>
          <span className={styles.statLabel}>Pendientes</span>
        </div>
      </div>

      {successMessage && (
        <div className={styles.successAlert} role="status">
          <CheckCircle2 size={17} aria-hidden="true" />
          <span>{successMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className={styles.errorAlert} role="alert">
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <AlertCircle size={17} aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            className={styles.refreshButton}
            onClick={() => void loadQuestions(true)}
          >
            Reintentar
          </button>
        </div>
      )}

      <section className={styles.filterBar} aria-label="Filtros de preguntas">
        <div className={styles.searchWrapper}>
          <Search size={15} className={styles.searchIcon} aria-hidden="true" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar en tus preguntas..."
            className={styles.searchInput}
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className={styles.filterSelect}
          aria-label="Filtrar por categoría"
        >
          <option value="">Todas las categorías</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </select>

        <select
          value={frequencyFilter}
          onChange={(e) => setFrequencyFilter(e.target.value)}
          className={styles.filterSelect}
          aria-label="Filtrar por frecuencia"
        >
          <option value="">Todas las frecuencias</option>
          {frequencies.map((freq) => (
            <option key={freq.id} value={freq.id}>
              {freq.name}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={styles.filterSelect}
          aria-label="Filtrar por estado"
        >
          <option value="">Todos los estados</option>
          <option value="pending">Pendientes</option>
          <option value="answered">Respondidas</option>
        </select>

        <button
          type="button"
          className={styles.refreshButton}
          onClick={() => void loadQuestions(true)}
          disabled={isRefreshing || isLoading}
        >
          <RefreshCw size={15} className={isRefreshing ? styles.spinner : ''} aria-hidden="true" />
          <span>Actualizar</span>
        </button>
      </section>

      {isLoading ? (
        <LoadingSpinner />
      ) : filteredQuestions.length === 0 ? (
        <div className={styles.emptyCard}>
          <MessageSquare size={32} className={styles.emptyIcon} aria-hidden="true" />
          <h2 className={styles.emptyTitle}>Aún no tienes preguntas registradas</h2>
          <p className={styles.emptyText}>
            {searchTerm || categoryFilter || frequencyFilter || statusFilter
              ? 'No hay resultados con los filtros seleccionados. Prueba limpiarlos.'
              : 'Haz clic en "Nueva Pregunta" para enviar tu primera consulta.'}
          </p>
          {!searchTerm && !categoryFilter && !frequencyFilter && !statusFilter && (
            <button
              type="button"
              className={styles.newQuestionButton}
              onClick={() => setIsNewModalOpen(true)}
            >
              <Plus size={16} aria-hidden="true" />
              <span>Nueva Pregunta</span>
            </button>
          )}
        </div>
      ) : (
        <section className={styles.grid} aria-label="Listado de mis preguntas">
          {filteredQuestions.map((question) => (
            <ProxyQuestionCard
              key={question.question_id}
              question={question}
              onSelect={setSelectedQuestion}
            />
          ))}
        </section>
      )}

      <NewQuestionModal
        isOpen={isNewModalOpen}
        categories={categories}
        frequencies={frequencies}
        catalogErrorMessage={catalogErrorMessage}
        onRetryCatalogs={() => void loadCatalogs()}
        onClose={() => setIsNewModalOpen(false)}
        onCreated={handleQuestionCreated}
      />

      <QuestionAnswersModal
        question={selectedQuestion}
        onClose={() => setSelectedQuestion(null)}
      />
    </main>
  );
};
