import { Component } from 'react';

/** Page-level boundary: one broken page must not white-screen the app. */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Page error:', error, info?.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div role="alert" className="max-w-md mx-auto text-center py-20 px-4">
        <h1 className="text-lg font-semibold text-notion-text mb-2">Something went wrong</h1>
        <p className="text-sm text-notion-muted mb-6">
          This page hit an unexpected error. Reloading usually fixes it — your data is safe.
        </p>
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => this.setState({ error: null })}
          >
            Try again
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => window.location.reload()}
          >
            Reload page
          </button>
        </div>
      </div>
    );
  }
}
