import { render, screen, fireEvent } from '@testing-library/react';
import SoloPagination from './SoloPagination';

describe('SoloPagination', () => {
  it('does not render when there are no items', () => {
    const { container } = render(
      <SoloPagination
        currentPage={1}
        totalPages={1}
        totalItems={0}
        pageSize={10}
        onPageChange={() => {}}
      />,
    );

    expect(container.firstChild).toBeNull();
  });

  it('renders summary and calls onPageChange for next button', () => {
    const onPageChange = vi.fn();

    render(
      <SoloPagination
        currentPage={1}
        totalPages={3}
        totalItems={25}
        pageSize={10}
        onPageChange={onPageChange}
      />,
    );

    expect(screen.getByText(/Showing/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it('highlights active page and switches to clicked page number', () => {
    const onPageChange = vi.fn();

    render(
      <SoloPagination
        currentPage={2}
        totalPages={5}
        totalItems={50}
        pageSize={10}
        onPageChange={onPageChange}
      />,
    );

    expect(screen.getByRole('button', { name: 'Page 2' })).toHaveAttribute('aria-current', 'page');

    fireEvent.click(screen.getByRole('button', { name: 'Page 4' }));
    expect(onPageChange).toHaveBeenCalledWith(4);
  });
});

