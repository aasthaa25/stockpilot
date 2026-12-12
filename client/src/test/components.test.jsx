import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import ProtectedRoute from '../components/layout/ProtectedRoute';
import { LoginPage } from '../pages/AuthPages';
import { StockStatusBadge } from '../components/ui/Badge';
import api from '../lib/api';

const renderWithProviders = (ui, { route = '/' } = {}) =>
  render(
    <MemoryRouter initialEntries={[route]}>
      <ToastProvider>
        <AuthProvider>{ui}</AuthProvider>
      </ToastProvider>
    </MemoryRouter>
  );

describe('StockStatusBadge', () => {
  it('always pairs colour with a text label', () => {
    render(<><StockStatusBadge status="low_stock" /><StockStatusBadge status="out_of_stock" /><StockStatusBadge status="in_stock" /></>);
    expect(screen.getByText('Low stock')).toBeInTheDocument();
    expect(screen.getByText('Out of stock')).toBeInTheDocument();
    expect(screen.getByText('In stock')).toBeInTheDocument();
  });
});

describe('ProtectedRoute', () => {
  it('redirects anonymous users to the login page', () => {
    renderWithProviders(
      <Routes>
        <Route path="/login" element={<p>Login screen</p>} />
        <Route path="/" element={<ProtectedRoute><p>Secret dashboard</p></ProtectedRoute>} />
      </Routes>
    );
    expect(screen.getByText('Login screen')).toBeInTheDocument();
    expect(screen.queryByText('Secret dashboard')).not.toBeInTheDocument();
  });

  it('blocks a signed-in user whose role is not allowed', async () => {
    localStorage.setItem('stockpilot_token', 'fake');
    vi.spyOn(api, 'get').mockResolvedValueOnce({ data: { data: { user: { _id: '1', name: 'Sam Staff', role: 'staff' } } } });
    renderWithProviders(
      <Routes>
        <Route path="/" element={<ProtectedRoute roles={['admin']}><p>Admin area</p></ProtectedRoute>} />
      </Routes>
    );
    expect(await screen.findByText(/don’t have access/i)).toBeInTheDocument();
    expect(screen.queryByText('Admin area')).not.toBeInTheDocument();
  });
});

describe('LoginPage', () => {
  it('shows inline validation errors without calling the API', async () => {
    const post = vi.spyOn(api, 'post');
    renderWithProviders(<LoginPage />, { route: '/login' });
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(screen.getByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('surfaces the server error on bad credentials', async () => {
    vi.spyOn(api, 'post').mockRejectedValueOnce({ response: { status: 401, data: { error: { message: 'Invalid email or password' } } } });
    renderWithProviders(<LoginPage />, { route: '/login' });
    await userEvent.type(screen.getByLabelText('Email'), 'someone@test.dev');
    await userEvent.type(screen.getByLabelText('Password'), 'wrongpass1');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Invalid email or password')).toBeInTheDocument();
  });
});
