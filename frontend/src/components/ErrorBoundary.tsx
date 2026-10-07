/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * ArisMom AI - React Error Boundary
 * Catches unhandled client-side runtime and render errors,
 * preventing white screen crashes and rendering the friendly ErrorPage.
 */

import React, { Component, ErrorInfo, ReactNode, lazy, Suspense } from 'react';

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
    errorInfo: null
  };

  public static getDerivedStateFromError(error: Error): State {
    // Update state so next render will show fallback UI.
    return { hasError: true, error, errorInfo: null };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("ErrorBoundary caught an unhandled error:", error, errorInfo);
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
        <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-brand-pink-50/50"><div className="w-8 h-8 rounded-full border-2 border-brand-pink-600 border-t-transparent animate-spin" /></div>}>
          <ErrorPage
            statusCode={this.props.fallbackStatusCode || 500}
            customTitle="Aplikasi Mengalami Gangguan Tampilan"
            customMessage="Terjadi kendala tak terduga saat memproses tampilan konsultasi. Sesi Mommy dapat dipulihkan dengan aman."
            errorDetail={this.state.error ? `${this.state.error.name}: ${this.state.error.message}\n${this.state.errorInfo?.componentStack || ''}` : undefined}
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
