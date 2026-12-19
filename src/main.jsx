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

class RootErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: 32, fontFamily: 'system-ui, sans-serif', maxWidth: 640, margin: '48px auto', color: '#0f172a' }}>
          <h2 style={{ marginTop: 0 }}>NORTH mengalami kendala tampilan</h2>
          <pre style={{ background: '#f1f5f9', padding: 14, borderRadius: 12, overflow: 'auto', fontSize: 13 }}>
            {String(this.state.error?.stack || this.state.error?.message || this.state.error)}
          </pre>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{ marginTop: 12, padding: '10px 18px', borderRadius: 10, border: 'none', background: '#0f172a', color: '#fff', cursor: 'pointer' }}
          >
            Muat Ulang NORTH
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <RootErrorBoundary>
      <App />
    </RootErrorBoundary>
  </React.StrictMode>
);
