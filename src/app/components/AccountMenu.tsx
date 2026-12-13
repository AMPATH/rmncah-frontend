import { useEffect, useId, useRef, useState, type ComponentType } from 'react';
import { Modal } from '@carbon/react';
import { ChevronDown, ChevronUp, Logout, UserProfile } from '@carbon/icons-react';
import './AccountMenu.scss';

export interface AccountMenuLink {
  label: string;
  icon: ComponentType<{ size?: number }>;
  onSelect: () => void;
}

interface AccountMenuProps {
  name: string;
  email?: string;
  role?: string;
  // Account pages, shown under "Manage account" when it is opened.
  accountLinks: AccountMenuLink[];
  // Anything else, shown below it.
  links?: AccountMenuLink[];
  onLogOut: () => void;
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase() || '?';
}

// The person's initials at the top right. A click opens their account menu: who they are, their
// account pages, and Log out last, set apart in red and asked about once before it happens.
function AccountMenu({ name, email, role, accountLinks, links = [], onLogOut }: AccountMenuProps) {
  const [open, setOpen] = useState(false);
  const [managing, setManaging] = useState(false);
  const accountId = useId();
  const [confirming, setConfirming] = useState(false);
  const menuId = useId();
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  // A click anywhere else or Escape closes the menu.
  useEffect(() => {
    if (!open) return undefined;
    const onClick = (event: MouseEvent) => {
      if (box.current && !box.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const choose = (action: () => void) => {
    setOpen(false);
    action();
  };

  return (
    <div className="account-menu" ref={box}>
      <button
        ref={button}
        type="button"
        className="account-menu__button"
        aria-label="Account menu"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => {
          setOpen(!open);
          setManaging(false);
        }}
      >
        <span className="account-menu__name">{name}</span>
        <span className="account-menu__initials" aria-hidden="true">
          {initialsOf(name)}
        </span>
      </button>

      {open && (
        <div id={menuId} className="account-menu__panel">
          <div className="account-menu__who">
            <span className="account-menu__initials account-menu__initials--large" aria-hidden="true">
              {initialsOf(name)}
            </span>
            <div>
              <p className="account-menu__who-name">{name}</p>
              {email && <p className="account-menu__who-detail">{email}</p>}
              {role && <p className="account-menu__who-detail">{role}</p>}
            </div>
          </div>
          <ul className="account-menu__list">
            <li>
              <button
                type="button"
                className="account-menu__item"
                aria-expanded={managing}
                aria-controls={accountId}
                onClick={() => setManaging(!managing)}
              >
                <UserProfile size={16} />
                Manage account
                {managing ? (
                  <ChevronUp size={16} className="account-menu__chevron" />
                ) : (
                  <ChevronDown size={16} className="account-menu__chevron" />
                )}
              </button>
              {managing && (
                <ul id={accountId} className="account-menu__sub">
                  {accountLinks.map(({ label, onSelect }) => (
                    <li key={label}>
                      <button type="button" className="account-menu__item account-menu__item--sub" onClick={() => choose(onSelect)}>
                        {label}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </li>
            {links.map(({ label, icon: Icon, onSelect }) => (
              <li key={label}>
                <button type="button" className="account-menu__item" onClick={() => choose(onSelect)}>
                  <Icon size={16} />
                  {label}
                </button>
              </li>
            ))}
          </ul>
          <div className="account-menu__end">
            <button
              type="button"
              className="account-menu__item account-menu__item--danger"
              onClick={() => choose(() => setConfirming(true))}
            >
              <Logout size={16} />
              Log out
            </button>
          </div>
        </div>
      )}

      {confirming && (
        <Modal
          open
          danger
          size="xs"
          modalHeading="Log out?"
          primaryButtonText="Log out"
          secondaryButtonText="Stay signed in"
          onRequestClose={() => setConfirming(false)}
          onRequestSubmit={() => {
            setConfirming(false);
            onLogOut();
          }}
        >
          <p>{name ? `You are signed in as ${name}. ` : ''}You will need to sign in again to continue.</p>
        </Modal>
      )}
    </div>
  );
}

export default AccountMenu;
