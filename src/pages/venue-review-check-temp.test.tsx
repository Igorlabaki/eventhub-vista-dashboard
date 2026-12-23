import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, test, vi } from 'vitest';
import VenueEventReviews from './VenueEventReviews';

const state = vi.hoisted(() => ({ permissions: new Set<string>() }));
vi.mock('@/components/DashboardLayout', () => ({ DashboardLayout: ({ children }) => <main>{children}</main> }));
vi.mock('@/components/event-review/api', () => ({
  useReviewAccess: () => ({ userId: 'user', permissions: state.permissions, scope: ['user', 'venue'] }),
  reviews: {},
}));

const read = 'VIEW_VENUE_EVENTS';
const manage = 'EDIT_VENUE_INFO';
test.each([
  [[read, manage], '', 'resultados', true],
  [[read, manage], '?aba=configuracao', 'configuracao', true],
  [[read], '?aba=configuracao', 'resultados', false],
  [[manage], '?aba=resultados', 'configuracao', false],
] as const)('%j %s', (permissions, search, active, hasTabs) => {
  state.permissions = new Set(permissions);
  const html = renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[`/venue/venue/avaliacao${search}`]}>
        <Routes><Route path="/venue/:id/avaliacao" element={<VenueEventReviews />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  expect(html).not.toContain('max-w-4xl');
  expect(html).toContain(active === 'configuracao' ? 'Carregando configuração…' : 'Carregando resultados…');
  if (hasTabs) {
    expect(html).toContain('role="tablist"');
    expect(html).toContain('border-violet-500');
    expect(html).toMatch(new RegExp(`role="tab" aria-selected="true" aria-controls="[^"]*-content-${active}"`));
  } else {
    expect(html).not.toContain('role="tablist"');
    expect(html).not.toContain('role="tabpanel"');
  }
});
