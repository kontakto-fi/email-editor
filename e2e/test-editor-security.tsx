import React from 'react';
import ReactDOM from 'react-dom/client';

import EmailEditor from '../src/app';
import theme from '../src/theme';

import { HOSTILE_DOCUMENT } from './fixtures/security-templates';
import { installHostBar } from './test-host-bar';

installHostBar();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <EmailEditor
    theme={theme}
    initialTemplate={HOSTILE_DOCUMENT as React.ComponentProps<typeof EmailEditor>['initialTemplate']}
    minHeight="100vh"
    samplesDrawerEnabled={false}
  />
);
