import { Link } from 'react-router';
import { ArrowRight } from '@carbon/icons-react';
import type { ActionKey } from '../utils/overviewFigures';

interface ActionTilesProps {
  tiles: { key: ActionKey; label: string; count: number }[];
}

// What needs doing now, each opening the recommendations list showing just those.
function ActionTiles({ tiles }: ActionTilesProps) {
  return (
    <section className="action-tiles" aria-labelledby="needsActionTitle">
      <h2 id="needsActionTitle" className="action-tiles__title">
        Needs action
      </h2>
      <div className="action-tiles__grid">
        {tiles.map((tile) => (
          <Link
            key={tile.key}
            to={`/recommendations?focus=${tile.key}`}
            className={tile.key === 'overdue' && tile.count > 0 ? 'action-tile action-tile--alert' : 'action-tile'}
          >
            <span className="action-tile__count">{tile.count}</span>
            <span className="action-tile__label">{tile.label}</span>
            <span className="action-tile__open">
              Open the list <ArrowRight size={14} aria-hidden="true" />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export default ActionTiles;
