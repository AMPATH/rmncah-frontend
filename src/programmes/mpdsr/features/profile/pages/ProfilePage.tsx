import { Link, useLocation } from 'react-router';
import { InlineNotification, Tag } from '@carbon/react';
import { ArrowRight } from '@carbon/icons-react';
import { useCurrentUser } from '../../../context/currentUserContext';
import LoadingCards from '../../../components/shared/LoadingCards';
import { WITHOUT_PLACE_ID } from '../../../auth/backendIdentity';
import { initialsOf } from '../utils/profileFigures';
import './ProfilePage.scss';

const levelLabels: Record<string, string> = {
  community: 'Community unit',
  facility: 'Facility',
  'sub-county': 'Sub-county',
  county: 'County',
};

// The person's own page: a blue banner with who they are, their details beside the places they hold
// a role at (switching between them here too), and links to the account pages.
function ProfilePage() {
  const { currentUser, ready, placeChoice } = useCurrentUser();
  const { pathname } = useLocation();

  if (ready && !currentUser) {
    return (
      <div className="page">
        <InlineNotification
          kind="info"
          lowContrast
          hideCloseButton
          title="Not signed in"
          subtitle='Open the profile icon (top right) and pick a user under "Acting as".'
        />
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="page">
        <LoadingCards count={1} />
      </div>
    );
  }

  const chosenId = placeChoice.chosen?.organizationAssignmentId;
  const roleHere = currentUser.roleName ?? placeChoice.chosen?.roleName ?? '';
  const back = { state: { from: pathname } };

  return (
    <div className="page profile">
      <h1 className="cds--visually-hidden">My profile</h1>

      <section className="profile__banner" aria-label="Who you are">
        <div className="profile__band" />
        <div className="profile__identity">
          <span className="profile__avatar" aria-hidden="true">
            {initialsOf(currentUser.fullName)}
          </span>
          <div className="profile__who">
            <h2 className="profile__name">{currentUser.fullName}</h2>
            {currentUser.email && <p className="profile__email">{currentUser.email}</p>}
          </div>
          {roleHere && (
            <Tag type="blue" size="md" className="profile__role">
              {roleHere}
            </Tag>
          )}
        </div>
      </section>

      <div className="profile__grid">
        <section className="profile__card" aria-labelledby="profile-details">
          <h3 id="profile-details" className="profile__heading">
            Details
          </h3>
          <dl className="profile__list">
            <dt>Email</dt>
            <dd>{currentUser.email || '—'}</dd>
            <dt>Cadre</dt>
            <dd>{currentUser.cadre || '—'}</dd>
            <dt>Role here</dt>
            <dd>{roleHere || '—'}</dd>
          </dl>
          <p className="profile__note">To change your name, email or cadre, contact your system administrator.</p>
        </section>

        <section className="profile__card" aria-labelledby="profile-places">
          <h3 id="profile-places" className="profile__heading">
            My places and roles
          </h3>
          {placeChoice.places.length === 0 ? (
            <p className="profile__note">{currentUser.assignedLocations.join(', ') || 'No places yet.'}</p>
          ) : (
            <ul className="profile__places">
              {placeChoice.places.map((place) => {
                const here = place.organizationAssignmentId === chosenId;
                const kind =
                  place.organizationAssignmentId === WITHOUT_PLACE_ID ? 'No place' : (levelLabels[place.level] ?? place.level);
                return (
                  <li key={place.organizationAssignmentId}>
                    <div className="profile__place">
                      <span className="profile__place-name">{place.placeName}</span>
                      <span className="profile__place-detail">
                        {kind} · {place.roleName}
                      </span>
                    </div>
                    {here ? (
                      <Tag type="green" size="sm">
                        Working here now
                      </Tag>
                    ) : (
                      <button
                        type="button"
                        className="profile__switch"
                        onClick={() => placeChoice.choose(place.organizationAssignmentId)}
                      >
                        Switch here
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <section className="profile__account" aria-label="Account">
        <span className="profile__heading">Account</span>
        <span className="profile__links">
          <Link to="/change-password" state={back.state}>
            Change password <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <Link to="/sessions" state={back.state}>
            Signed-in devices <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </span>
      </section>
    </div>
  );
}

export default ProfilePage;
