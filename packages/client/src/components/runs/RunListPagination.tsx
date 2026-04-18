import { useTranslation } from "react-i18next";
import styles from "./RunListPagination.module.css";

export interface RunListPaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

/** Page navigation with prev/next buttons and page indicator. */
export function RunListPagination({
  currentPage,
  totalPages,
  onPageChange,
}: RunListPaginationProps): JSX.Element {
  const { t } = useTranslation();

  return (
    <div className={styles.pagination}>
      <button
        className={styles.button}
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage <= 1}
        type="button"
        aria-label="Previous page"
      >
        {t("runs.prev")}
      </button>
      <span className={styles.indicator}>
        {currentPage} / {totalPages}
      </span>
      <button
        className={styles.button}
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage >= totalPages}
        type="button"
        aria-label="Next page"
      >
        {t("runs.next")}
      </button>
    </div>
  );
}
