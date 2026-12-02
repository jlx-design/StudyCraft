import { HashRouter } from 'react-router-dom';
import App from './App';
import ErrorBoundary from './components/ErrorBoundary';
import './medmind.css';

// HashRouter keeps deep links working on static hosting with no server rewrites.
export default function MedMindApp() {
  return <ErrorBoundary><HashRouter><App /></HashRouter></ErrorBoundary>;
}
