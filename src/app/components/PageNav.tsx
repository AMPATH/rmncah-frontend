import { PaginationNav } from '@carbon/react';

interface PageNavProps {
  // The current page, counted from 1.
  page: number;
  pageCount: number;
  onChange: (page: number) => void;
}

// Page numbers under a long list. Hidden when everything fits on one page.
function PageNav({ page, pageCount, onChange }: PageNavProps) {
  if (pageCount <= 1) return null;
  return (
    <div className="page-nav" style={{ width: '800px', maxWidth: '100%' }}>
      <PaginationNav
        itemsShown={10}
        page={Math.min(page, pageCount) - 1}
        size="lg"
        totalItems={pageCount}
        onChange={(index: number) => onChange(index + 1)}
      />
    </div>
  );
}

export default PageNav;
