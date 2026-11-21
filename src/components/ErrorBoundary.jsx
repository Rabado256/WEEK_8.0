import { Component } from 'react';

export class ErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('SkyRoute crashed:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="grid h-full place-items-center bg-slate-50 p-6 text-center text-slate-700">
          <div>
            <p className="text-lg font-semibold">SkyRoute hit a snag.</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-full bg-sky-700 px-5 py-2 text-white"
            >
              Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
