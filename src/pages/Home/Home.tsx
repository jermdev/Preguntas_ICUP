import React, { useState } from 'react';
import { CheckCircle } from 'lucide-react';
import { ApiErrorDisplay, LoadingSpinner } from '../../components/LoadingState';
import { FilterBar } from '../../components/FilterBar';
import { QuestionList } from '../../components/QuestionList';
import { QuestionDetailModal } from '../../components/QuestionDetailModal';
import { Pagination } from '../../components/Pagination';
import { useQuestions } from '../../hooks/useQuestions';
import { useQuestionFilters } from '../../hooks/useQuestionFilters';
import type { NormalizedQuestion } from '../../api';
import type { LimitPorPagina } from '../../services/preguntasClient';
import type { QuestionFilterType } from '../../types/question.types';
import styles from './Home.module.css';

export const Home: React.FC = () => {
  const [serverPage, setServerPage] = useState<number>(1);
  const [serverLimit, setServerLimit] = useState<LimitPorPagina>(10);
  const [serverTema, setServerTema] = useState<QuestionFilterType>('Todas');
  const [selectedQuestion, setSelectedQuestion] = useState<NormalizedQuestion | null>(null);

  const {
    questions,
    paginacion,
    loadingState,
    isRefreshing,
    error,
    newCount,
    refetch,
  } = useQuestions({
    page: serverPage,
    limit: serverLimit,
    tema: serverTema !== 'Todas' ? serverTema : undefined,
  });

  const {
    searchTerm,
    selectedFrequency,
    setSearchTerm,
    setSelectedFrequency,
    resetFilters: resetLocalFilters,
    filteredQuestions,
    hasActiveFilters: hasLocalFilters,
  } = useQuestionFilters(questions, serverTema);

  const handleTypeChange = (type: QuestionFilterType): void => {
    setServerTema(type);
    setServerPage(1);
  };

  const handlePageSizeChange = (size: number): void => {
    const validLimit: LimitPorPagina = size === 15 || size === 20 ? size : 10;
    setServerLimit(validLimit);
    setServerPage(1);
  };

  const resetFilters = (): void => {
    resetLocalFilters();
    setServerTema('Todas');
    setServerPage(1);
  };

  const totalServerCount = paginacion?.totalRegistros ?? questions.length;
  const totalServerPages = paginacion?.totalPaginas ?? 1;
  const hasActiveFilters = hasLocalFilters || serverTema !== 'Todas';


  console.log(filteredQuestions);
  return (
    <main className={styles.page}>
      <section className={styles.hero}>

        <h1 className={styles.heroTitle}>
          Visualización y Exploración de{' '}
          <span className={styles.gradientText}>Preguntas de ICUP</span>
        </h1>


        {loadingState === 'success' && (
          <div className={styles.statsRow}>
            

            {newCount > 0 && (
              <div className={styles.statCard} style={{ borderColor: 'var(--accent-primary)' }}>
                <div className={styles.statIconWrapper} style={{ color: 'var(--status-success-text)' }}>
                  <CheckCircle size={20} />
                </div>
                <div className={styles.statInfo}>
                  <span className={styles.statValue} style={{ color: 'var(--status-success-text)' }}>
                    +{newCount}
                  </span>
                  <span className={styles.statLabel}>Nuevas añadidas</span>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {loadingState === 'loading' || loadingState === 'idle' ? (
        <LoadingSpinner />
      ) : loadingState === 'error' && error && questions.length === 0 ? (
        <ApiErrorDisplay error={error} onRetry={refetch} />
      ) : (
        <>
          <FilterBar
            searchTerm={searchTerm}
            onSearchChange={setSearchTerm}
            onSearchClear={() => setSearchTerm('')}
            selectedType={serverTema}
            onTypeChange={handleTypeChange}
            selectedFrequency={selectedFrequency}
            onFrequencyChange={setSelectedFrequency}
            onResetFilters={resetFilters}
            totalCount={totalServerCount}
            filteredCount={filteredQuestions.length}
            hasActiveFilters={hasActiveFilters}
            onRefresh={refetch}
            isRefreshing={isRefreshing}
          />

          <QuestionList
            questions={filteredQuestions}
            onSelectQuestion={setSelectedQuestion}
            onResetFilters={resetFilters}
          />

          <QuestionDetailModal
            question={selectedQuestion}
            onClose={() => setSelectedQuestion(null)}
          />

          {totalServerCount > 0 && (
            <Pagination
              currentPage={serverPage}
              totalPages={Math.max(1, totalServerPages)}
              pageSize={serverLimit}
              totalItems={totalServerCount}
              pageSizeOptions={[10, 15, 20]}
              onPageChange={setServerPage}
              onPageSizeChange={handlePageSizeChange}
            />
          )}
        </>
      )}
    </main>
  );
};