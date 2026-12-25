import type { SiteContent } from '@/content/schema';
import type { Zoom } from '@/scene/ride';
import { useMark } from './edit-context';

/** How much larger or smaller one press makes the planet. */
const STEP = 1.8;

interface Props extends Pick<SiteContent, 'ui'> {
  zoom: Zoom;
  onZoom(times: number): void;
}

/** The styles show them close by. Before that they only come up for the keyboard, which has no other way in. */
export function ZoomButtons({ ui, zoom, onZoom }: Props) {
  const mark = useMark();
  // A button at its end stays in place, so it does not lose the keyboard focus halfway.
  return (
    <div className="zoom">
      <button
        type="button"
        aria-label={ui.zoomIn}
        title={ui.zoomIn}
        aria-disabled={zoom === 'closest'}
        onClick={() => onZoom(STEP)}
        {...mark('ui.zoomIn')}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </button>
      <button
        type="button"
        aria-label={ui.zoomOut}
        title={ui.zoomOut}
        aria-disabled={zoom === 'whole'}
        onClick={() => onZoom(1 / STEP)}
        {...mark('ui.zoomOut')}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 12h14" />
        </svg>
      </button>
    </div>
  );
}
