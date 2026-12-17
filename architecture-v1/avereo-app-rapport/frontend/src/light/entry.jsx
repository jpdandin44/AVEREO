import React from 'react';
import { createRoot } from 'react-dom/client';
import ReportModes from '../ReportModes.jsx';
import '../styles.css';

// Same generator, dedicated boot path. Do not initialize the Full editor or its offline storage.
createRoot(document.getElementById('root')).render(<ReportModes hosted />);
