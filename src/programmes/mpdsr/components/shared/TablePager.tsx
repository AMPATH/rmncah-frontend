import PageNav from '../../../../app/components/PageNav';
import type { Pager } from './tablePagerUtils';

interface TablePagerProps {
  total: number;
  pager: Pager;
}

// Page numbers under a long table; the rows per page stay as the table set them.
function TablePager({ total, pager }: TablePagerProps) {
  const pageCount = Math.max(1, Math.ceil(total / pager.pageSize));
  return <PageNav page={pager.page} pageCount={pageCount} onChange={pager.setPage} />;
}

export default TablePager;
