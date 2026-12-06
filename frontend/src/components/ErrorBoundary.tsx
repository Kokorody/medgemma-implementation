/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Component, ErrorInfo, ReactNode, lazy, Suspense } from 'react';

const ErrorPage = lazy(() => import('./ErrorPage'));

interface Props {
  children: ReactNode;
  fallbackStatusCode?: number;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught an unhandled error:', error, errorInfo);
    this.setState({ errorInfo });
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    window.location.href = '/';
  };

  private handleRetry = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <Suspense
          fallback={
            <div
              className="min-h-[100dvh] flex items-center justify-center text-[14px]"
              style={{ backgroundColor: 'var(--paper)', color: 'var(--muted)' }}
            >
              Memulihkan tampilan...
            </div>
          }
        >
          <ErrorPage
            statusCode={this.props.fallbackStatusCode || 500}
            customTitle="Tampilan halaman sempat terganggu"
            customMessage="Terjadi kendala tak terduga saat menampilkan ruang konsultasi. Mommy dapat memuat ulang atau kembali ke beranda."
            errorDetail={
              this.state.error
                ? `${this.state.error.name}: ${this.state.error.message}\n${this.state.errorInfo?.componentStack || ''}`
                : undefined
            }
            onReset={this.handleReset}
            onRetry={this.handleRetry}
          />
        </Suspense>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
