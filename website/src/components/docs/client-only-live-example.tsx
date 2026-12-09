import BrowserOnly from '@docusaurus/BrowserOnly';
import React, {type CSSProperties, type ReactNode, useState} from 'react';
import {create} from 'zustand';

export type ClientOnlyLiveExampleProps = {
  children: ReactNode;
  height?: CSSProperties['height'];
  activationLabel?: string;
  description?: string;
};

// Click-to-run previews share one rendering canvas. Release the previous preview on activation.
const useActivePreview = create<{preview: symbol | null}>(() => ({preview: null}));

function ActivatedLiveExample({
  activationLabel,
  children,
  description,
  height
}: Required<Pick<ClientOnlyLiveExampleProps, 'activationLabel' | 'height'>> &
  Pick<ClientOnlyLiveExampleProps, 'children' | 'description'>): ReactNode {
  const [preview] = useState(() => Symbol());
  const isActive = useActivePreview(state => state.preview === preview);
  if (isActive) {
    return <>{children}</>;
  }
  return (
    <div className="docs-live-example-activation" style={{minHeight: height}}>
      <div>
        {description ? <p>{description}</p> : null}
        <button type="button" onClick={() => useActivePreview.setState({preview})}>
          {activationLabel}
        </button>
      </div>
    </div>
  );
}

/** Defers examples until hydration and, when requested, explicit reader activation. */
export function ClientOnlyLiveExample({
  children,
  height = 560,
  activationLabel,
  description
}: ClientOnlyLiveExampleProps): ReactNode {
  return (
    <BrowserOnly
      fallback={
        <div
          className="docs-embedded-example"
          style={{
            alignItems: 'center',
            display: 'flex',
            height,
            justifyContent: 'center'
          }}
        >
          Loading interactive example…
        </div>
      }
    >
      {() =>
        activationLabel ? (
          <ActivatedLiveExample
            activationLabel={activationLabel}
            description={description}
            height={height}
          >
            {children}
          </ActivatedLiveExample>
        ) : (
          children
        )
      }
    </BrowserOnly>
  );
}
