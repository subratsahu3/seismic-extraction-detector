import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
  moduleName?: string;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected numerical or rendering error.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(`[ErrorBoundary:${this.props.moduleName ?? 'App'}]`, error, info.componentStack);
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
    this.props.onReset?.();
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="error-boundary-card" role="alert">
          <div className="error-boundary-header">
            <AlertTriangle size={22} />
            <h3>
              {this.props.moduleName
                ? `${this.props.moduleName} encountered a safe fault`
                : 'Application Fault Caught'}
            </h3>
          </div>
          <p className="error-boundary-msg">{this.state.errorMessage}</p>
          <button type="button" className="btn btn-primary" onClick={this.handleReset}>
            <RotateCcw size={15} />
            Reset Laboratory State
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
