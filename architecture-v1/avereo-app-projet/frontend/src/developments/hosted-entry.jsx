import React from 'react';
import {createRoot} from 'react-dom/client';
import '../../../../avereo-platform/shared/account-menu.js';
import DevelopmentWorkspace from './DevelopmentWorkspace.jsx';

createRoot(document.getElementById('root')).render(<>
  <avereo-account-menu app-name="Projet · Développements" connect-only="" no-missions="" no-save="" />
  <DevelopmentWorkspace hosted />
</>);
