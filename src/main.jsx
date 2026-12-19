import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource/figtree/400.css';
import '@fontsource/figtree/500.css';
import '@fontsource/figtree/600.css';
import '@fontsource/figtree/700.css';
import '@fontsource/bricolage-grotesque/600.css';
import '@fontsource/bricolage-grotesque/700.css';
import 'katex/dist/katex.min.css';
import 'highlight.js/styles/github.min.css';
import './styles.css';
import App from './App.jsx';

// Global error handlers for debugging
window.addEventListener('error', (e) => {
  console.error('Global error:', e.message, e.filename, e.lineno, e.colno, e.error);
});
window.addEventListener('unhandledrejection', (e) => {
  console.error('Unhandled rejection:', e.reason);
});
console.log('NORTH main.jsx loaded, React version:', React.version);

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, errorInfo) {
    console.error('NORTH App Error:', error, errorInfo);
    this.setState({ errorInfo });
  }
  render() {
    if (this.state.hasError) {
      const err = this.state.error;
      const msg = err?.message || String(err);
      const stack = this.state.errorInfo?.componentStack || '';
      return (
        <div style={{
          padding: '24px',
          fontFamily: 'system-ui, sans-serif',
          color: '#1f2937',
          background: '#f9fafb',
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center'
        }}>
          <h2 style={{margin: '0 0 12px', fontSize: '20px'}}>NORTH gagal dimuat</h2>
          <pre style={{
            margin: 0, padding: '16px', background: '#fff',
            border: '1px solid #e5e7eb', borderRadius: '8px',
            maxWidth: '90vw', overflow: 'auto', textAlign: 'left',
            fontSize: '12px', whiteSpace: 'pre-wrap', wordBreak: 'break-word'
          }}>{msg}\n\n{stack}</pre>
          <button onClick={() => window.location.reload()} style={{
            marginTop: '16px', padding: '10px 20px',
            background: '#2563eb', color: '#fff', border: 'none',
            borderRadius: '6px', cursor: 'pointer', fontSize: '14px'
          }}>Coba Muat Ulang</button>
        </div>
      );
    }
    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);
