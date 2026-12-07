import React from 'react';
import ReactDOM from 'react-dom/client';

import { Reader } from '../src/email-builder';

import { HOSTILE_DOCUMENT } from './fixtures/security-templates';
import { installHostBar } from './test-host-bar';

installHostBar();

// ?raw=1 mounts the Reader with the dangerous opt-out, as a host would inside
// its own sandboxed iframe. The spec only uses it to prove the opt-out works.
const raw = new URLSearchParams(location.search).get('raw') === '1';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <div style={{ width: 600, margin: '0 auto' }}>
    <Reader
      document={HOSTILE_DOCUMENT as React.ComponentProps<typeof Reader>['document']}
      rootBlockId="root"
      dangerouslyRenderUnsanitizedHtml={raw}
    />
  </div>
);
