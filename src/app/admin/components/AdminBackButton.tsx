import { useLocation, useNavigate } from 'react-router';
import { Button } from '@carbon/react';
import { ArrowLeft } from '@carbon/icons-react';

interface Props {
  // Where to go when the page was opened directly (a bookmark, a new tab) and there is no page to return to.
  fallback: string;
}

// Back to the page the person came from: MPDSR users, EmONC roles, the Overview and so on.
function AdminBackButton({ fallback }: Props) {
  const navigate = useNavigate();
  const location = useLocation();
  // The first page the app opened on has the key "default"; anything later can go back.
  const canGoBack = location.key !== 'default';

  return (
    <Button className="admin-back" kind="ghost" size="sm" onClick={() => (canGoBack ? navigate(-1) : navigate(fallback))}>
      <ArrowLeft size={16} aria-hidden="true" />
      Back
    </Button>
  );
}

export default AdminBackButton;
